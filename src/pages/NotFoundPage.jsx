import { Link } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';

export default function NotFoundPage() {
  return (
    <PageShell>
      <div className="shell" style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <section>
          <p className="eyebrow">PUBLIC ROUTE / 404</p>
          <h1>Page not found</h1>
          <p>Check the address or browse the studio’s current work.</p>
          <div className="room-action-row" style={{ justifyContent: 'center' }}>
            <Link className="btn btn-gold" to="/">Return home</Link>
            <Link className="btn btn-ghost" to="/gallery">See our work</Link>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
