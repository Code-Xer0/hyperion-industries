import {
  compileDigitalProduct,
  DigitalProductValidationError,
  type ProductConfiguration,
} from './digital-products';
import { HttpError, jsonResponse, readJsonBody, requireObject, rejectUnknownFields } from './http';
import { sha256 } from './operator-auth';
import { capturePayPalOrder, paypalConfigurationPosture } from './paypal';
import { createPaymentCheckout, type PaymentProvider } from './payments';
import { client, stripeConfigurationPosture } from './stripe';
import type { Env, RuntimeDependencies } from './types';

interface Purchase {
  id: string;
  owner_hash: string;
  product: string;
  configuration: string;
  price: number;
  tax: number;
  calculation: string;
  provider: PaymentProvider;
  state: string;
  checkout_ref: string;
  payment_ref: string;
  checkout_url: string;
  created_at: string;
}

export function digitalReadiness(env: Env) {
  const stripe = stripeConfigurationPosture(env);
  const paypal = paypalConfigurationPosture(env);
  const enabled = Boolean(
    env.DIGITAL_SANDBOX_ENABLED === 'true' &&
    env.DB &&
    env.HYPRM_PUBLIC_SERVICE_TOKEN &&
    env.HYPRM_PUBLIC_ORIGIN?.startsWith('https://') &&
    /^txcd_\d{8}$/.test(env.DIGITAL_TAX_CODE || '') &&
    stripe.configured &&
    !stripe.liveEnabled &&
    /^whsec_[A-Za-z0-9]{16,}$/.test(env.STRIPE_WEBHOOK_SECRET || ''),
  );
  const providers = enabled ? ['stripe'] : [];
  if (enabled && paypal.configured && !paypal.liveEnabled && (env.PAYPAL_WEBHOOK_ID?.length ?? 0) >= 8)
    providers.push('paypal');
  return { enabled, providers, mode: 'sandbox' };
}

async function identity(request: Request, env: Env, deps: RuntimeDependencies) {
  const session = /(?:^|;\s*)hyperion_session=([a-zA-Z0-9_-]{32,256})(?:;|$)/.exec(
    request.headers.get('cookie') || '',
  )?.[1];
  const unauthorized = new HttpError(401, 'buyer_required', 'Sign in with a verified client account first.');
  if (!session || !env.HYPRM_PUBLIC_SERVICE_TOKEN || !env.HYPRM_PUBLIC_ORIGIN) throw unauthorized;
  const url = new URL('/public/v1/client-account', env.HYPRM_PUBLIC_ORIGIN);
  if (url.protocol !== 'https:') throw unauthorized;
  const result = await deps.fetcher(url.toString(), {
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    headers: { Authorization: 'Bearer ' + session, 'X-Hyperion-Service-Token': env.HYPRM_PUBLIC_SERVICE_TOKEN },
  });
  if (!result.ok) throw unauthorized;
  const { account, session: active } = (await result.json()) as {
    account?: { crm_account_ref: string; display_name: string; verified_email: string };
    session?: { expires_at: string };
  };
  if (
    !active ||
    !(Date.parse(active.expires_at) > deps.now().getTime()) ||
    !account?.crm_account_ref ||
    !account.display_name ||
    !account.verified_email ||
    !/^\S+@\S+\.\S+$/.test(account.verified_email)
  )
    throw unauthorized;
  return {
    owner: await sha256(account.crm_account_ref),
    name: account.display_name,
    verifiedEmail: account.verified_email,
  };
}

export function paymentMatches(expected: number, amount: unknown, currency: unknown) {
  return (
    Number.isSafeInteger(amount) &&
    expected > 0 &&
    amount === expected &&
    String(currency).toUpperCase() === 'USD'
  );
}

export function paypalAmount(value: unknown) {
  const money = value as { value?: string; currency_code?: string } | undefined;
  return {
    amount: money?.value && /^\d{1,8}\.\d{2}$/.test(money.value) ? Number(money.value.replace('.', '')) : -1,
    currency: money?.currency_code,
  };
}

export async function digitalEvent(
  db: D1Database,
  deps: RuntimeDependencies,
  event: {
    provider: PaymentProvider;
    id: string;
    purchase: string | null;
    checkout: string | null;
    payment: string | null;
    state: 'paid' | 'refunded' | 'disputed' | 'cancelled';
    amount: unknown;
    currency: unknown;
  },
) {
  const row = event.purchase?.startsWith('pur_')
    ? await db
        .prepare('SELECT * FROM digital_purchases WHERE id=? AND provider=?')
        .bind(event.purchase, event.provider)
        .first<Purchase>()
    : event.payment && ['refunded', 'disputed'].includes(event.state)
      ? await db
          .prepare('SELECT * FROM digital_purchases WHERE payment_ref=? AND provider=?')
          .bind(event.payment, event.provider)
          .first<Purchase>()
      : null;
  if (!row) return null;
  const settle = event.state === 'paid';
  if (
    settle &&
    (!event.payment ||
      !event.checkout ||
      event.checkout !== row.checkout_ref ||
      !paymentMatches(row.price + row.tax, event.amount, event.currency))
  ) {
    throw new HttpError(409, 'capture_mismatch', 'Payment evidence does not match the order.');
  }
  if (event.state === 'cancelled' && row.checkout_ref !== event.checkout) return null;
  if (['refunded', 'disputed'].includes(event.state) && row.payment_ref && row.payment_ref !== event.payment)
    return null;
  const now = deps.now().toISOString();
  await db.batch([
    db
      .prepare('INSERT OR IGNORE INTO digital_receipts VALUES (?,?,?,?,?)')
      .bind(event.provider, event.id, row.id, event.state, now),
    db
      .prepare(
        `UPDATE digital_purchases SET state=?, payment_ref=coalesce(payment_ref,?), paid_at=CASE WHEN ?='paid' THEN ? ELSE paid_at END
      WHERE id=? AND (state='checkout_pending' OR (state='paid' AND ? IN ('refunded','disputed')) OR (state='disputed' AND ?='refunded'))
      AND EXISTS (SELECT 1 FROM digital_receipts WHERE provider=? AND event_id=? AND purchase_id=? AND state=?)`,
      )
      .bind(
        event.state,
        event.payment,
        event.state,
        now,
        row.id,
        event.state,
        event.state,
        event.provider,
        event.id,
        row.id,
        event.state,
      ),
  ]);
  return jsonResponse({ ok: true });
}

export async function purchaseRoute(request: Request, env: Env, deps: RuntimeDependencies) {
  const db = env.DB;
  const url = new URL(request.url);
  const route = url.pathname.split('/').pop();
  const readiness = digitalReadiness(env);
  if (!db || !readiness.enabled)
    throw new HttpError(503, 'purchase_disabled', 'Sandbox checkout is unavailable.');
  const buyer = await identity(request, env, deps);
  const now = deps.now();
  const origin = new URL(env.SITE_ORIGIN || 'https://hyperion-industries.dev').origin;
  const reply = (value: unknown) => jsonResponse(value, 200, { 'cache-control': 'private, no-store' });
  if (route === 'history') {
    const history = await db
      .prepare(
        `SELECT id, product, price, tax, provider, state, created_at FROM digital_purchases
      WHERE owner_hash=? AND state NOT IN ('prepared','reserved') ORDER BY created_at DESC LIMIT 100`,
      )
      .bind(buyer.owner)
      .all();
    return reply({ purchases: history.results });
  }
  const body: Record<string, unknown> =
    route === 'return'
      ? { id: url.searchParams.get('purchase') }
      : requireObject(await readJsonBody(request, 16000));
  const assemble = async (
    product: string,
    config: { configuration: ProductConfiguration; projections?: string[] },
    id: string,
  ) => {
    try {
      return await compileDigitalProduct({
        product_id: product,
        ...config,
        buyer: { name: buyer.name, verifiedEmail: buyer.verifiedEmail, licenseId: 'lic_' + id.slice(4) },
      });
    } catch (e) {
      if (e instanceof DigitalProductValidationError) throw new HttpError(422, e.code, e.issues.join(' '));
      throw e;
    }
  };
  if (route === 'quote') {
    rejectUnknownFields(body, ['product_id', 'configuration', 'projections', 'provider', 'address']);
    const address = requireObject(body.address);
    const provider = String(body.provider);
    if (
      !readiness.providers.includes(provider) ||
      address.country !== 'US' ||
      !/^\d{5}(-\d{4})?$/.test(String(address.postal_code)) ||
      !/^[A-Z]{2}$/.test(String(address.state)) ||
      !['line1', 'city'].every(
        (key) => typeof address[key] === 'string' && String(address[key]).trim().length > 1,
      )
    )
      throw new HttpError(
        422,
        'address_invalid',
        'Provide a complete US billing address and an available provider.',
      );
    const id = 'pur_' + deps.randomUUID().replaceAll('-', '');
    const config = {
      configuration: requireObject(body.configuration) as ProductConfiguration,
      ...(Array.isArray(body.projections) ? { projections: body.projections.map(String) } : {}),
    };
    const product = await assemble(String(body.product_id), config, id);
    const price = product.manifest.price_minor;
    const calc = await client(env, deps).tax.calculations.create({
      currency: 'usd',
      customer_details: {
        address_source: 'billing',
        address: {
          country: 'US',
          line1: String(address.line1),
          city: String(address.city),
          state: String(address.state),
          postal_code: String(address.postal_code),
        },
      },
      line_items: [
        { amount: price, reference: id, tax_behavior: 'exclusive', tax_code: env.DIGITAL_TAX_CODE! },
      ],
    });
    const tax = calc.amount_total - price;
    if (tax < 0 || calc.currency !== 'usd')
      throw new HttpError(409, 'tax_invalid', 'Tax calculation unavailable.');
    await db
      .prepare(
        `INSERT INTO digital_purchases (id,owner_hash,product,configuration,price,tax,calculation,provider,state,created_at)
      VALUES (?,?,?,?,?,?,?,?,'prepared',?)`,
      )
      .bind(
        id,
        buyer.owner,
        product.product_id,
        JSON.stringify(config),
        price,
        tax,
        calc.id,
        provider,
        now.toISOString(),
      )
      .run();
    return reply({
      id,
      provider,
      price,
      tax,
      total: price + tax,
      files: Object.keys(product.files),
      watermark: product.manifest.buyer,
    });
  }
  rejectUnknownFields(body, ['id']);
  const row = await db
    .prepare('SELECT * FROM digital_purchases WHERE id=? AND owner_hash=?')
    .bind(String(body.id), buyer.owner)
    .first<Purchase>();
  if (!row) throw new HttpError(404, 'purchase_missing', 'Purchase unavailable.');
  if (route === 'download') {
    if (row.state !== 'paid') throw new HttpError(403, 'license_inactive', 'An active license is required.');
    const product = await assemble(row.product, JSON.parse(row.configuration), row.id);
    return new Response(JSON.stringify(product.files, null, 2), {
      headers: {
        'content-type': 'application/json',
        'content-disposition': 'attachment; filename="hyperion-' + row.product + '.json"',
        'cache-control': 'private, no-store',
      },
    });
  }
  if (!readiness.providers.includes(row.provider))
    throw new HttpError(503, 'provider_unavailable', 'Provider unavailable.');
  if (route === 'return') {
    if (
      row.provider !== 'paypal' ||
      row.checkout_ref !== url.searchParams.get('token') ||
      row.state !== 'checkout_pending'
    )
      throw new HttpError(409, 'return_invalid', 'Check the order in your account.');
    const capture = await capturePayPalOrder(env, deps, row.checkout_ref, 'capture:' + row.id);
    const record = (
      capture.purchase_units as { payments: { captures: { id: string; amount: unknown; status: string }[] } }[]
    )?.[0]?.payments?.captures?.[0];
    if (capture.id !== row.checkout_ref || !record || record.status !== 'COMPLETED')
      throw new HttpError(409, 'capture_pending', 'Capture is pending.');
    await digitalEvent(db, deps, {
      id: record.id,
      provider: 'paypal',
      purchase: row.id,
      checkout: row.checkout_ref,
      payment: record.id,
      state: 'paid',
      ...paypalAmount(record.amount),
    });
    return Response.redirect(origin + '/account', 303);
  }
  if (row.state === 'checkout_pending') return reply({ url: row.checkout_url });
  if (route !== 'checkout' || row.state !== 'prepared' || now.getTime() - Date.parse(row.created_at) > 900000)
    throw new HttpError(409, 'quote_expired', 'Request a new quote or check your account.');
  const reserved = await db
    .prepare("UPDATE OR IGNORE digital_purchases SET state='reserved' WHERE id=? AND state='prepared'")
    .bind(row.id)
    .run();
  if (reserved.meta.changes !== 1)
    throw new HttpError(409, 'purchase_busy', 'This product already has an order. Check your account.');
  const checkout = await createPaymentCheckout(env, deps, {
    provider: row.provider,
    referenceId: row.id,
    description: 'Hyperion ' + row.product + ' v1 including calculated tax',
    amountMinor: row.price + row.tax,
    currency: 'USD',
    idempotencyKey: row.id,
    successUrl:
      origin +
      (row.provider === 'paypal'
        ? '/api/commerce/products/return?purchase=' + row.id
        : '/account?payment=processing'),
    cancelUrl: origin + '/account?payment=cancelled',
  });
  await db
    .prepare(
      "UPDATE digital_purchases SET checkout_ref=?, checkout_url=?, state='checkout_pending' WHERE id=? AND state='reserved'",
    )
    .bind(checkout.checkoutId, checkout.checkoutUrl, row.id)
    .run();
  return reply({ url: checkout.checkoutUrl });
}
