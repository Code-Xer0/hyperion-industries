import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { Film } from '../city/Cinema';
import { ProductShelf } from '../city/Showroom';

export default function HomePage() {
  return (
    <main className="hi-home">
      <section className="city-gate">
        <div className="city-intro">
          <div className="studio-label">
            Systems engineering studio <i /> Minneapolis, MN
          </div>
          <h1>
            Hyperion
            <br />
            <em>Industries</em>
          </h1>
          <p>
            We build custom workstations, local AI systems and the software that connects them to your work.
          </p>
          <div className="studio-actions">
            <a className="studio-link" href="#work">
              See the work <ArrowDown size={17} />
            </a>
            <Film id="reel">Play reel</Film>
          </div>
        </div>
        <nav className="gate-index" aria-label="Explore the studio">
          <Link to="/systems">
            <small>01</small> Products <ArrowUpRight />
          </Link>
          <Link to="/services">
            <small>02</small> Services <ArrowUpRight />
          </Link>
          <Link to="/intake">
            <small>03</small> Start a project <ArrowUpRight />
          </Link>
        </nav>
      </section>
      <div className="studio-floor" id="work">
        <div className="studio-label">01 / Current work</div>
        <section className="studio-feature">
          <div>
            <h2>
              Tal.OS
              <br />
              Desktop
            </h2>
            <p>
              Launch an application, check what changed and adjust the workstation without losing your place.
              Watch Operator Red Mono run on a Linux workstation.
            </p>
            <div className="studio-actions">
              <Link className="studio-link" to="/talos">
                Explore Tal.OS <ArrowUpRight size={18} />
              </Link>
              <Film id="desktop" />
            </div>
          </div>
          <Link to="/talos" className="studio-preview">
            <img
              loading="lazy"
              src="/assets/screening/desktop-cooling.webp"
              alt="Tal.OS Command showing the cooling layout on a running desktop"
            />
          </Link>
        </section>
        <ProductShelf exclude="talos" />
        <section className="studio-method">
          <div>
            <div className="studio-label">02 / How we work</div>
            <h2>Stratified Systems</h2>
          </div>
          <div>
            <p>
              Start with a task that takes too long, a system you can’t maintain or data that needs to stay
              local. We map the workflow, decide what belongs in software and size the hardware around the work.
            </p>
            <Link className="studio-link" to="/services">
              Explore our services <ArrowUpRight size={18} />
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
