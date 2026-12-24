import { useEffect, useState } from 'react';
import CallbackForm from './CallbackForm.jsx';

export const openCallback = () => window.dispatchEvent(new Event('alpine:callback'));

export default function CallbackDrawer() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('alpine:callback', on);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('alpine:callback', on); window.removeEventListener('keydown', esc); };
  }, []);

  return (
    <div className={`side ${open ? 'is-open' : ''}`} inert={!open}>
      <div className="side__scrim" onClick={() => setOpen(false)} />
      <aside className="side__panel" role="dialog" aria-label="Request a call back">
        <div className="row between">
          <span className="label">Feature · Call back</span>
          <button className="mono" onClick={() => setOpen(false)}>Close ✕</button>
        </div>
        <h2 className="display d-m" style={{ margin: '28px 0 12px' }}>We'll call <em>you.</em></h2>
        <p className="muted" style={{ marginBottom: 32 }}>Leave your details and a care coordinator calls back within 30 minutes (8 AM – 10 PM).</p>
        {open && <CallbackForm onDone={() => setTimeout(() => setOpen(false), 2600)} />}
      </aside>
    </div>
  );
}
