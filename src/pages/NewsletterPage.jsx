import { Link } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import RoomShell from '../components/portal/RoomShell';
import content from '../../site-content/collections/content.json';
import './SubPage.css';

export default function NewsletterPage() {
  const panels = {
    status: <PosturePanel title={content.newsletter.title} text={content.newsletter.desc} action={<Link to="/dev-diary" className="btn btn-gold">Read the diary</Link>} />,
    diary: <PosturePanel title="Read the public build record." text="Read about software releases, hardware builds and work in progress." action={<Link to="/dev-diary" className="btn btn-gold">Open Dev Diary</Link>} />,
    contact: <PosturePanel title="Have a question?" text="Ask the team about a product, a build or a possible collaboration." action={<Link to="/contact" className="btn btn-gold">Contact Hyperion</Link>} />,
  };
  return <PageShell><RoomShell eyebrow="Public Utility / Newsletter" title="Newsletter" summary="Email subscriptions are closed. Follow the Development Diary for updates." status="UPDATES" tone="concept" stations={[{ id: 'status', label: 'Status' }, { id: 'diary', label: 'Diary' }, { id: 'contact', label: 'Contact' }]} panels={panels} defaultStation="status" /></PageShell>;
}

function PosturePanel({ title, text, action }) {
  return <div className="room-panel-grid"><div className="room-panel-copy"><span className="sp-label">Studio news</span><h2>{title}</h2><p>{text}</p>{action && <div className="room-action-row">{action}</div>}</div></div>;
}
