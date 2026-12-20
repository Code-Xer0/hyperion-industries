import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Maximize2, X } from 'lucide-react';
import { cityRoutes } from '../data/publicCity';
import { Film } from './Cinema';

const screens = {
  talos: {
    film: 'desktop',
    title: 'Operator Red Mono',
    views: [
      ['Desktop', 'desktop-home', 'The top bar keeps the system load, clock and audio controls in view.'],
      ['Launcher', 'desktop-launcher', 'Find Settings from the keyboard or browse the pinned applications.'],
      ['Command', 'desktop-command', 'Check power draw, processor load and memory without leaving the workspace.'],
      ['Cooling', 'desktop-cooling', 'Inspect the cooling layout from the hardware drawer in Command.'],
      ['Signals', 'desktop-signals', 'Redaction mode replaces private messages with sample notifications.'],
      ['Lock', 'desktop-lock', 'The lock screen preview shows the workstation layout and current temperatures.'],
    ],
    note: 'This recording follows a running Linux workstation. Operator Red Mono carries through the dock, app launcher, system controls and lock screen. Ask about a guided tour or a Tal.OS installation on a Forge build.',
  },
  sensors: {
    film: 'sensors',
    title: 'From load to component',
    views: [
      ['Reactor', 'sensors-reactor', 'Compare processor and graphics load with the temperature of each component.'],
      ['CPU', 'sensors-processor', 'The processor view pairs the installed CPU with package temperature and load.'],
      ['GPU', 'sensors-graphics', 'See the installed graphics card and its current temperature and compute load.'],
      ['Memory', 'sensors-memory', 'Check how much system memory is in use.'],
      ['Activity', 'sensors-activity', 'Follow the processor readings as the workload changes.'],
    ],
    note: 'These readings come from a running workstation. For a new build or a Rackworks installation, we check which parts expose readings and where the panel will be easiest to see.',
  },
  cerberus: {
    film: 'cerberus',
    title: 'From the Pi to the portal',
    views: [
      ['Touchscreen', 'cerberus-edge', 'The Pi display shows temperature, memory, fan speed and uplink activity. The network name is hidden.'],
      ['Web portal', 'cerberus-portal', 'Follow the same Pi from a browser. The system view tracks processor, memory and storage use.'],
    ],
    note: 'Check the appliance at a glance on the touchscreen. Open the authenticated portal for a closer look at device activity, traffic history and findings.',
  },
  pandora: {
    title: 'From site to rack',
    views: [
      ['Rack design', 'infrastructure', 'Plan the rack around available power, cooling and space for servicing equipment.'],
      ['Compute', 'systems', 'Size accelerator capacity around model memory, concurrency and storage.'],
      ['Monitoring', 'sensors-reactor', 'Add the Pandora Sensor Platform to review temperatures and component load at the rack.'],
    ],
    note: 'Rackworks starts with a site review. We check the workload, power and cooling requirements before proposing equipment. The first two images illustrate the planning process. The third shows the optional sensor panel on a working system.',
  },
};

export function ProductShelf({ exclude }) {
  const products = [
    ['talos', 'Tal.OS Desktop', 'Linux workspace', 'desktop-home'],
    ['forge', 'Forge', 'Custom workstations', '/assets/forge/media-v1/stills/kuda-white-build-blue.jpg'],
    ['pandora', 'Pandora Rackworks', 'Local compute planning', 'infrastructure'],
    ['sensors', 'Pandora Sensor Platform', 'Add-on for Forge and Rackworks', 'sensors-graphics'],
    ['cerberus', 'Cerberus Edge', 'Network appliance', 'cerberus-edge'],
    ['chronos', 'CHR0N.OS', 'Archive intelligence', 'chronos-atlas'],
    ['mnemos', 'Mnem.OS', 'Memory and continuity', 'mnemos-cockpit'],
    ['card-studio', 'Card Studio', 'Digital and NFC identity', 'identity'],
  ];
  return (
    <div className="product-shelf">
      {products.filter(([id]) => id !== exclude).map(([id, name, role, image]) => (
        <Link key={id} to={id === 'sensors' ? '/pandora/sensors' : '/' + id}>
          <img loading="lazy" alt="" src={image.startsWith('/') ? image : '/assets/screening/' + image + '.webp'} />
          <div><small>{role}</small><strong>{name}</strong></div>
          <ArrowUpRight />
        </Link>
      ))}
    </div>
  );
}

function ScreenGallery({ views, product }) {
  const [index, select] = useState(0);
  const modal = useRef(null);
  const [name, still, copy] = views[index];
  const src = '/assets/screening/' + still + '.webp';
  const alt = product + ' · ' + name;
  return (
    <figure>
      <button className="studio-display" onClick={() => modal.current.showModal()} aria-label={'Enlarge ' + alt}>
        <img key={still} src={src} alt={alt} fetchPriority="high" />
        <Maximize2 size={17} aria-hidden="true" />
      </button>
      {views.length > 1 && (
        <div className="studio-tour" role="group" aria-label="Explore views">
          {views.map(([label], i) => (
            <button key={label} type="button" aria-pressed={i === index} onClick={() => select(i)}>{label}</button>
          ))}
        </div>
      )}
      <figcaption aria-live="polite">{copy}</figcaption>
      <dialog className="studio-enlarged" ref={modal} aria-label={alt} onClick={e => {
        if (e.target === modal.current) modal.current.close();
      }}>
        <header>{alt}<button onClick={() => modal.current.close()} aria-label="Close image"><X /></button></header>
        <img src={src} alt={alt} />
      </dialog>
    </figure>
  );
}

export default function Showroom({ id }) {
  const product = cityRoutes.find(item => item.id === id);
  const { views, note, film, title } = screens[id];
  return (
    <main className={'showroom show-' + id}>
      <section className="showroom-lead">
        <div className="showroom-copy">
          <div className="studio-label">{product.status}</div>
          <h1>{product.title}</h1>
          <p>{product.summary}</p>
          <div className="studio-actions">
            {film && <Film id={film} />}
            <Link className="studio-link" to={product.primaryCta.path}>
              {product.primaryCta.label} <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <ScreenGallery views={views} product={product.title} />
      </section>
      <section className="studio-method">
        <div><div className="studio-label">Project details</div><h2>{title}</h2></div>
        <div>
          <p>{note}</p>
          <div className="studio-actions">
            <Link className="studio-link" to={id === 'sensors' ? '/pandora/configurator?source=pandora_sensors' : product.secondaryCta.path}>
              {product.secondaryCta.label} <ArrowUpRight size={16} />
            </Link>
            {id === 'sensors' && <Link to="/forge/configurator?source=pandora_sensors">Plan a Forge build ↗</Link>}
            {id === 'pandora' && <Link to="/pandora/sensors">Explore the Sensor Platform ↗</Link>}
          </div>
        </div>
      </section>
      <h2>More from the studio</h2>
      <ProductShelf exclude={id} />
    </main>
  );
}
