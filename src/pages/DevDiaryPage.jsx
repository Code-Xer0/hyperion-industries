import { Link } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import RoomShell from '../components/portal/RoomShell';
import HoverEditor from '../components/ui/HoverEditor';
import content from '../../site-content/collections/content.json';
import './SubPage.css';

const entries = [
  { tag: 'Preview', title: 'Tal.OS Desktop', desc: 'A 48-second recording follows a workstation through the launcher, Command, cooling controls, Signals and the lock screen.', path: '/talos' },
  { tag: 'Building', title: 'Pandora Sensor Platform', desc: 'A dedicated panel brings temperature and component load to Forge workstations and Rackworks installations.', path: '/pandora/sensors' },
  { tag: 'Testing', title: 'Cerberus', desc: 'The touch console brings processor temperature, cooling, uplink history and alerts together on one screen.', path: '/cerberus' },
];

const stations = [
  { id: 'current', label: 'Current' },
  { id: 'shipped', label: 'Featured' },
  { id: 'next', label: 'Next' },
  { id: 'gaps', label: 'Known Gaps' },
];

export default function DevDiaryPage() {
  const panels = {
    current: <div className="room-note-grid">{entries.map((entry, index) => <DiaryEntry key={entry.title} entry={entry} index={index} />)}</div>,
    shipped: <DiaryFocus entry={entries[0]} label="Featured preview" />,
    next: (
      <HoverEditor model="content">
        <div className="room-panel-grid">
          <div className="room-panel-copy">
            <span className="sp-label">What comes next</span>
            <h2>{content.devdiary.roadmap.title}</h2>
            <p>{content.devdiary.roadmap.desc}</p>
          </div>
          <div className="sp-panel">
            <div className="sp-chips">{['Room navigation', 'Public proof', 'Responsive QA', 'Operator handoff'].map((item) => <span key={item} className="sp-chip">{item}</span>)}</div>
          </div>
        </div>
      </HoverEditor>
    ),
    gaps: (
      <div className="room-panel-copy">
        <h2>Known gaps stay visible.</h2>
        <p>Some product captures remain withheld until private state can be removed. Store and newsletter lanes remain staged. No public checkout, account system, or command surface is implied.</p>
        <div className="room-action-row"><Link to="/intake" className="btn btn-gold">Start an Assessment</Link></div>
      </div>
    ),
  };

  return (
    <PageShell>
      <RoomShell eyebrow="Public Record / Development Diary" title="Development Diary" summary={content.devdiary.hero.lead} status="PUBLIC NOTES" tone="map" stations={stations} panels={panels} defaultStation="current" />
    </PageShell>
  );
}

function DiaryEntry({ entry, index }) {
  return (
    <article className="room-note">
      <span>{String(index + 1).padStart(2, '0')} · {entry.tag}</span>
      <h3>{entry.title}</h3>
      <p>{entry.desc}</p>{entry.path && <Link to={entry.path}>View preview ↗</Link>}
    </article>
  );
}

function DiaryFocus({ entry, label }) {
  return (
    <div className="room-panel-grid">
      <div className="room-panel-copy"><span className="sp-label">{label}</span><h2>{entry.title}</h2><p>{entry.desc}</p>{entry.path && <Link to={entry.path}>View preview ↗</Link>}</div>
      <div className="sp-panel"><div className="sp-status">{entry.tag}</div><p>Public notes describe shipping posture only. Internal source, client state, and operator controls remain outside this room.</p></div>
    </div>
  );
}
