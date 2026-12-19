import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const money = (minor) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(minor / 100);

async function request(path, data) {
  const response = await fetch('/api/commerce/products/' + path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...(data
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }
      : {}),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw Error(body?.error?.message || 'The order service is unavailable.');
  return body;
}

export function Checkout({ configuration, productId, projections }) {
  const [providers, setProviders] = useState([]);
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/commerce/readiness', { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.json())
      .then(({ digital_checkout: settings }) => {
        if (settings?.enabled && settings.mode === 'sandbox') setProviders(settings.providers);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  if (!providers.length)
    return (
      <div className="product-config-terms">
        <strong>Free preview</strong>
        <p>
          Checkout is closed. You can still check the file list for your configuration.{' '}
          <Link to="/contact">Contact the studio</Link> for availability.
        </p>
      </div>
    );

  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      if (!quote) {
        const { provider, ...address } = Object.fromEntries(data);
        setQuote(
          await request('quote', {
            product_id: productId,
            configuration,
            provider,
            address: { ...address, country: 'US' },
            ...(productId === 'agent-policy' ? { projections } : {}),
          }),
        );
      } else {
        const checkout = await request('checkout', { id: quote.id });
        const url = new URL(checkout.url);
        if (!['https://checkout.stripe.com', 'https://www.sandbox.paypal.com'].includes(url.origin))
          throw Error('Unexpected provider URL.');
        window.location.assign(url);
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="product-config-form test-checkout" onSubmit={submit}>
      <strong>Sandbox checkout</strong>
      <p>
        Use a verified <Link to="/account">test account</Link> and a US test billing address. No real charges.
      </p>
      {!quote ? (
        <>
          {['line1', 'city', 'state', 'postal_code'].map((key, index) => (
            <label key={key}>
              {['Street address', 'City', 'State code', 'ZIP code'][index]}
              <input
                name={key}
                required
                maxLength={key === 'state' ? 2 : 100}
                pattern={key === 'state' ? '[A-Z]{2}' : undefined}
              />
            </label>
          ))}
          <label>
            Payment provider
            <select name="provider">
              {providers.map((provider) => (
                <option key={provider} value={provider}>
                  {provider === 'stripe' ? 'Stripe' : 'PayPal'}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <>
          <p>
            Package {money(quote.price)} · Tax {money(quote.tax)} · Total {money(quote.total)}
          </p>
          <p>
            Files include the buyer watermark for {quote.watermark.name} ({quote.watermark.verifiedEmail}). The
            proposed v1 license covers your business’s own projects.
          </p>
          <button className="btn btn-ghost" type="button" onClick={() => setQuote(null)}>
            Change details
          </button>
        </>
      )}
      <button type="submit" className="btn btn-gold" disabled={busy}>
        {busy ? 'Checking…' : quote ? 'Continue to ' + quote.provider : 'Calculate test total'}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}

export function PurchaseHistory() {
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let current = true;
    request('history')
      .then((result) => {
        if (current) setOrders(result.purchases || []);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  async function download(id) {
    try {
      const files = await request('download', { id });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(files, null, 2)], { type: 'application/json' }));
      link.download = 'hyperion-' + id + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (error) {
      setMessage(error.message);
    }
  }
  if (!orders.length) return null;
  return (
    <section className="client-room-entry">
      <div>
        <h2>Digital orders</h2>
        {orders.map((order) => (
          <article key={order.id}>
            <h3>
              {order.product} · {money(order.price + order.tax)}
            </h3>
            <p>
              {new Date(order.created_at).toLocaleDateString()} · {order.provider} ·{' '}
              {order.state.replaceAll('_', ' ')}
            </p>
            {order.state === 'paid' && (
              <button className="btn btn-gold" onClick={() => download(order.id)}>
                Download files as JSON
              </button>
            )}
          </article>
        ))}
        <p role="status">{message}</p>
      </div>
    </section>
  );
}
