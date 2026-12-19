import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cityRoutes } from '../data/publicCity';
import { Film } from './Cinema';

const screens = {
  talos: {
    film: 'desktop',
    views: [
      [
        'Desktop',
        'desktop-954',
        'The launcher sits between Signals and Command. The dock keeps frequently used applications within reach.',
      ],
      [
        'Launcher',
        'desktop-319',
        'Type a few letters to find an application. The preview highlights Settings alongside the terminal, editor and file manager.',
      ],
      [
        'Signals',
        'desktop-460',
        'Check recent messages, build notifications and pending updates in one stack.',
      ],
      ['Command', 'desktop-676', 'Review performance profiles and system controls from the desktop.'],
      ['Lock screen', 'desktop-45', 'The clock, keypad and on-screen keyboard share the desktop theme.'],
    ],
    note: 'This film shows the native Linux theme preview with demo data. Ask about a guided demonstration or a Tal.OS setup for a Forge build. Tal.OS Control Tower, a separate project for compute workload management, is in development.',
  },
  sensors: {
    film: 'sensors',
    views: [
      [
        'Overview',
        'sensors-85',
        'Compare processor load, memory use and cooling readings on a dedicated panel.',
      ],
      ['GPU', 'sensors-256', 'Inspect graphics temperature and compute utilization together.'],
      ['CPU', 'sensors-410', 'Switch to the processor channel for a closer look at the readings.'],
    ],
    note: 'Available to discuss as an add-on to a Forge build or a Rackworks plan. We check sensor support, placement and display connections against the proposed hardware. The film uses simulated readings.',
  },
  cerberus: {
    film: 'cerberus',
    views: [
      [
        'Console',
        'cerberus-85',
        'The overview puts temperature, memory and fan speed beside the network and alert panels.',
      ],
      ['Traffic', 'cerberus-256', 'Follow the uplink and compare incoming and outgoing traffic over time.'],
      ['Alerts', 'cerberus-410', 'Check for open alerts while keeping the system readings in view.'],
    ],
    note: 'This preview runs the console overview with a simulated network and hardware readings. Ask about a guided demonstration for your environment.',
  },
  pandora: {
    views: [
      [
        'Rack design',
        'infrastructure',
        'Start with the space, circuits, cooling and network available at the site. Those limits shape the rack layout.',
      ],
      [
        'Compute',
        'systems',
        'Size local accelerator capacity around model memory, concurrency and storage. Plan how parts can take on lighter work as needs change.',
      ],
      [
        'Monitoring',
        'sensors-85',
        'Add the Pandora Sensor Platform to review temperatures, load and cooling at the rack.',
      ],
    ],
    note: 'Rackworks is a planning service. We review each site before proposing equipment or installation. The studio scenes are concept art. The optional panel shows demo data.',
  },
};

export function ProductShelf({ exclude }) {
  const products = [
    ['talos', 'Tal.OS Desktop', 'Linux workspace', 'desktop-954'],
    ['forge', 'Forge', 'Custom workstations', '/assets/forge/media-v1/stills/kuda-white-build-blue.jpg'],
    ['pandora', 'Pandora Rackworks', 'Local compute planning', 'infrastructure'],
    ['sensors', 'Pandora Sensor Platform', 'Add-on for Forge and Rackworks', 'sensors-85'],
    ['cerberus', 'Cerberus', 'Touch console', 'cerberus-85'],
    ['chronos', 'CHR0N.OS', 'Archive intelligence', 'systems'],
    ['card-studio', 'Card Studio', 'Digital and NFC identity', 'identity'],
  ];
  return (
    <div className="product-shelf">
      {products
        .filter(([id]) => id !== exclude)
        .map(([id, name, role, image]) => (
          <Link key={id} to={id === 'sensors' ? '/pandora/sensors' : '/' + id}>
            <img
              loading="lazy"
              alt=""
              src={image.startsWith('/') ? image : '/assets/screening/' + image + '.webp'}
            />
            <div>
              <small>{role}</small>
              <strong>{name}</strong>
            </div>
            <ArrowUpRight />
          </Link>
        ))}
    </div>
  );
}

export default function Showroom({ id }) {
  const [index, select] = useState(0);
  const product = cityRoutes.find((item) => item.id === id);
  const { views, note, film } = screens[id];
  const [name, still, copy] = views[index];
  return (
    <main className={'showroom show-' + id}>
      <section className="showroom-lead">
        <div>
          <div className="studio-label">{product.status}</div>
          <h1>{product.title}</h1>
          <p>{product.summary}</p>
          <div className="studio-actions">
            <Link className="studio-link" to={product.primaryCta.path}>
              {product.primaryCta.label} <ArrowUpRight size={16} />
            </Link>
            {film && <Film id={film} />}
          </div>
        </div>
        <figure>
          <img key={still} src={'/assets/screening/' + still + '.webp'} alt={product.title + ' · ' + name} />
          <div className="studio-tour" role="group" aria-label="Explore views">
            {views.map(([label], i) => (
              <button key={label} type="button" aria-pressed={i === index} onClick={() => select(i)}>
                {label}
              </button>
            ))}
          </div>
          <figcaption aria-live="polite">{copy}</figcaption>
        </figure>
      </section>
      <section className="studio-method">
        <div>
          <div className="studio-label">Project details</div>
          <h2>{id === 'pandora' ? 'From site to rack' : 'Inside the preview'}</h2>
        </div>
        <div>
          <p>{note}</p>
          <div className="studio-actions">
            <Link
              className="studio-link"
              to={id === 'sensors' ? '/pandora/configurator?source=pandora_sensors' : product.secondaryCta.path}
            >
              {product.secondaryCta.label} <ArrowUpRight size={16} />
            </Link>
            {id === 'sensors' && (
              <Link to="/forge/configurator?source=pandora_sensors">Plan a Forge build ↗</Link>
            )}
            {id === 'pandora' && <Link to="/pandora/sensors">Explore the Sensor Platform ↗</Link>}
          </div>
        </div>
      </section>
      <ProductShelf exclude={id} />
    </main>
  );
}
