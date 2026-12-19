import { describe, it, expect } from 'vitest';
import Stripe from 'stripe';
import { baseEnv, executionContext, MockD1 } from './helpers';
import { createWorker } from '../src/index';
import { resolveInstallment } from '../src/commerce';
import { paymentMatches, paypalAmount, digitalReadiness } from '../src/purchases';

const endpoint = 'https://hyperion-industries.dev/api/commerce/';
const key = 'sk_test_' + 'x'.repeat(32);
const secret = 'whsec_' + 't'.repeat(32);
const purchase = 'pur_abcdefghijklmnopqrst';
const stripe = new Stripe(key);

async function webhook(status: string, total: number, valid = true) {
  const db = new MockD1();
  const env = baseEnv({
    DB: db as unknown as D1Database,
    STRIPE_SECRET_KEY: key,
    STRIPE_WEBHOOK_SECRET: secret,
  });
  const payload = JSON.stringify({
    id: 'evt_1234567890',
    type: 'checkout.session.completed',
    livemode: false,
    data: {
      object: {
        id: 'cs_123',
        mode: 'payment',
        payment_status: status,
        client_reference_id: purchase,
        payment_intent: 'pi_test',
        amount_total: total,
        currency: 'usd',
      },
    },
  });
  const signature = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
  db.firstResults.push({
    id: purchase,
    state: 'checkout_pending',
    provider: 'stripe',
    checkout_ref: 'cs_123',
    price: 1900,
    tax: 120,
  });
  const response = await createWorker().fetch(
    new Request(endpoint + 'webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': valid ? signature : 'invalid' },
      body: payload,
    }),
    env,
    executionContext().ctx,
  );
  return { db, response };
}

describe('payments and digital access', () => {
  it('does not offer live keys as sandbox checkout', () => {
    expect(
      digitalReadiness(
        baseEnv({
          DIGITAL_SANDBOX_ENABLED: 'true',
          STRIPE_SECRET_KEY: key.replace('test', 'live'),
          STRIPE_LIVE_PAYMENTS_ENABLED: 'true',
          STRIPE_WEBHOOK_SECRET: secret,
          HYPRM_PUBLIC_SERVICE_TOKEN: 'test',
          HYPRM_PUBLIC_ORIGIN: 'https://example.invalid',
          DIGITAL_TAX_CODE: 'txcd_12345678',
          DB: new MockD1() as unknown as D1Database,
        }),
      ).enabled,
    ).toBe(false);
  });
  it('requires a complete PayPal amount in USD', () => {
    expect(paypalAmount({ value: '10.52', currency_code: 'USD' }).amount).toBe(1052);
    expect(paypalAmount({ value: '10.523' }).amount).toBe(-1);
    expect(paymentMatches(1052, 1052, 'EUR')).toBe(false);
    expect(paymentMatches(1052, '1052', 'USD')).toBe(false);
  });
  it('rejects invalid Stripe signatures', async () => {
    const { db, response } = await webhook('paid', 2020, false);
    expect(response.status).toBe(401);
    expect(db.batches).toHaveLength(0);
  });
  it('does not fulfill checkout completion while unpaid', async () => {
    const { db, response } = await webhook('unpaid', 2020);
    expect(response.status).toBe(200);
    expect(db.batches).toHaveLength(0);
  });
  it('requires the exact tax-inclusive total even when signed', async () => {
    const { db, response } = await webhook('paid', 1900);
    expect(response.status).toBe(409);
    expect(db.batches).toHaveLength(0);
  });
  it('records verified paid evidence and updates access together', async () => {
    const { db, response } = await webhook('paid', 2020);
    expect(response.status).toBe(200);
    expect(db.batches[0]).toHaveLength(2);
    expect(db.batches[0]?.[1]?.values[0]).toBe('paid');
  });
  it('requires a paid deposit and blocks overcharging a balance', async () => {
    const db = new MockD1();
    const binding = db as unknown as D1Database;
    const order = {
      contract_version: 'commerce-checkout-command/2',
      source_type: 'forge',
      provider: 'stripe',
      source_ref: 'source_1234567890',
      proposal_ref: 'proposal_1234567890',
      revision_hash: 'a'.repeat(64),
      currency: 'USD',
      amount_minor: 7000,
      action: 'stage_checkout',
      description: 'System',
      idempotency_key: 'a'.repeat(30),
      installment: { phase: 'balance', total_minor: 10000 },
    } as const;
    await expect(resolveInstallment(binding, order)).rejects.toThrow();
    db.firstResults.push(
      { amount_minor: 4000, total_minor: 10000 },
      { amount_minor: 3000, total_minor: 10000 },
    );
    await expect(resolveInstallment(binding, order)).rejects.toThrow();
    expect((await resolveInstallment(binding, order)).source_ref).toBe('balance_source_1234567890');
    await expect(resolveInstallment(binding, { ...order, source_type: 'card_studio' })).rejects.toThrow();
  });
});
