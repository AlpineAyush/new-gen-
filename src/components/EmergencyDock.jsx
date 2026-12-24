import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EMERGENCY, HOSPITAL } from '../data/site.js';

/** Floating SOS button → sheet with all five emergency lines + ambulance + WhatsApp. */
export default function EmergencyDock() {
  const [open, setOpen] = useState(false);
  return (
    <div className={`sos ${open ? 'is-open' : ''}`}>
      <div className="sos__sheet" role="dialog" aria-label="Emergency contacts" inert={!open}>
        <div className="sos__head">
          <span className="label">Emergency · tap to call</span>
          <button onClick={() => setOpen(false)} aria-label="Close" className="mono">Close ✕</button>
        </div>
        <ul>
          {EMERGENCY.map((e) => (
            <li key={e.phone}>
              <a href={`tel:${e.phone}`}>
                <span><b>{e.area}</b><small>{e.note}</small></span>
                <span className="num">{e.phone}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="sos__actions">
          <Link to="/services/ambulance" onClick={() => setOpen(false)} className="btn btn--signal btn--sm btn--block"><span>Send ambulance to my location</span></Link>
          <a href={`https://wa.me/${HOSPITAL.whatsapp}`} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm btn--block"><span>WhatsApp emergency desk</span></a>
        </div>
      </div>
      <button className="sos__btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="pulse" aria-hidden="true" />
        <span>{open ? 'Close' : 'SOS'}</span>
      </button>
    </div>
  );
}
