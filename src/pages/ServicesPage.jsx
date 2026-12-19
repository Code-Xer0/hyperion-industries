import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import PageShell from '../components/layout/PageShell';
import { LIVE_SITE_SERIES } from '../data/commercialOffers';
import './CommercialPage.css';

export default function ServicesPage() {
  return (
    <PageShell>
      <Helmet>
        <title>Software, AI and Integration Services | Hyperion Industries</title>
        <meta
          name="description"
          content="Explore custom software, local AI planning, workstation integration and the Live Site Series from Hyperion Industries."
        />
        <link rel="canonical" href="https://hyperion-industries.dev/services" />
      </Helmet>
      <main className="commercial-page" style={{ '--commercial-accent': '#ffc72c' }}>
        <section
          className="commercial-hero"
          style={{ '--commercial-hero-image': "url('/assets/cinematic-v2/live-site-studio.webp')" }}
        >
          <div className="commercial-hero-copy">
            <p className="commercial-kicker">HYPERION SERVICES</p>
            <h1>
              Software, AI and
              <br />
              <em>integration.</em>
            </h1>
            <p>
              We build websites, connect business software and bring AI workloads onto hardware you control.
              Start with one task you want to improve.
            </p>
            <div className="commercial-actions">
              <Link className="btn btn-gold" to="/intake/general?source=services">
                Describe a project <ArrowRight size={15} />
              </Link>
              <Link className="btn btn-ghost" to="/gallery">
                See our work
              </Link>
            </div>
          </div>
          <aside className="commercial-rail">
            <header>
              <span className="commercial-status">HOW IT WORKS</span>
              <strong>From brief to handoff</strong>
            </header>
            {[
              'Describe the workflow',
              'Choose a first deliverable',
              'Test it with your team',
              'Document the handoff',
            ].map((item, index) => (
              <article key={item}>
                <span>0{index + 1}</span>
                <strong>{item}</strong>
              </article>
            ))}
          </aside>
        </section>
        <section className="commercial-section">
          <div className="commercial-grid">
            {[
              [
                'Custom software',
                'Connect your existing tools and automate the steps your team repeats by hand.',
                '/intake/general',
              ],
              [
                'Local AI',
                'Plan a private model workflow around your data, memory requirements and hardware.',
                '/pandora',
              ],
              [
                'Hardware integration',
                'Match the workstation, desktop and sensor panel to the room and the workload.',
                '/forge',
              ],
            ].map(([label, copy, path]) => (
              <article key={label} className="commercial-card">
                <h2>{label}</h2>
                <p>{copy}</p>
                <Link to={path}>
                  Explore {label.toLowerCase()} <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        </section>
        <section className="commercial-section" aria-labelledby="live-series-title">
          <div className="commercial-section-heading">
            <div>
              <span>01 · CHOOSE THE DEPTH</span>
              <h2 id="live-series-title">Website design and development</h2>
            </div>
            <p>
              Compare starting prices for the Live Site Series. We confirm scope, timing and price in a
              proposal.
            </p>
          </div>
          <div className="commercial-grid">
            {LIVE_SITE_SERIES.map((offer) => (
              <article className="commercial-card" key={offer.id}>
                <span>LIVE SITE SERIES</span>
                <h3>{offer.name}</h3>
                <div className="commercial-price">{offer.price}</div>
                <p>{offer.summary}</p>
                <ul>
                  <li>Content planning</li>
                  <li>Responsive, accessible implementation</li>
                  <li>Launch notes and documentation</li>
                </ul>
                <Link to={`/intake/live-sites?service=${offer.id}&source=services`}>
                  Scope this project <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        </section>
        <section className="commercial-section is-tinted">
          <div className="commercial-final">
            <div>
              <span className="commercial-kicker">02 · AFTER LAUNCH</span>
              <h2>Connect your site to the team behind it.</h2>
            </div>
            <div>
              <p>
                We can connect incoming requests to your existing tools and show your team how to follow up.
              </p>
              <div className="commercial-actions">
                <Link className="btn btn-gold" to="/intake/live-sites?source=services">
                  Start a website project
                </Link>
                <Link className="btn btn-ghost" to="/contact">
                  Ask a question
                </Link>
              </div>
              <div className="commercial-boundary">
                Submission held for review · proposal required · no automatic order
              </div>
            </div>
          </div>
        </section>
      </main>
    </PageShell>
  );
}
