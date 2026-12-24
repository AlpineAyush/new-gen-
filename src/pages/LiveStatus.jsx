import { useEffect, useState } from 'react';
import { DEPARTMENTS, DOCTORS, DEFAULT_BEDS } from '../data/site.js';
import { useStore } from '../lib/store.js';
import { PageHero, Reveal } from '../components/ui.jsx';
import { useNow } from '../lib/hooks.js';

// Phase 1: simulated numbers that drift. Phase 2: WebSocket from the queue system.
const seed = DOCTORS.filter((d) => d.days.length > 2).slice(0, 8).map((d, i) => ({ ...d, current: 6 + i * 3, waiting: 4 + (i % 5) * 2 }));

export default function LiveStatus() {
  const now = useNow(1000);
  const [rows, setRows] = useState(seed);
  const [token, setToken] = useState('');
  useEffect(() => {
    const id = setInterval(() => setRows((r) => r.map((x) => (Math.random() < 0.3 ? { ...x, current: x.current + 1, waiting: Math.max(0, x.waiting - 1 + (Math.random() < 0.4 ? 1 : 0)) } : x))), 5000);
    return () => clearInterval(id);
  }, []);
  const [bedList] = useStore('beds', DEFAULT_BEDS); // edited by staff in /admin
  const beds = bedList.map((b) => [b.name, b.free, b.total]);

  return (
    <>
      <PageHero label="Live status" index={<span className="num">{now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>}
        lines={['Right now,', <em key="e">at Alpine.</em>]}
        lede="Track your OPD token from home and arrive when you're close to the front of the queue." />
      <section className="section--tight">
        <div className="wrap">
          <div className="row between" style={{ marginBottom: 24 }}>
            <span className="label">OPD queue · refreshes every 5s</span>
            <label className="row"><span className="mono muted">My token</span><input className="input" style={{ width: 120, height: 40 }} inputMode="numeric" value={token} onChange={(e) => setToken(e.target.value.replace(/\D/g, ''))} placeholder="#" /></label>
          </div>
          <div className="queue">
            <div className="queue__h mono muted"><span>Doctor</span><span>Department</span><span>Now serving</span><span>Waiting</span><span>Est. wait</span></div>
            {rows.map((r) => {
              const ahead = token ? +token - r.current : null;
              return (
                <div key={r.id} className={`queue__r ${ahead !== null && ahead >= 0 && ahead <= 3 ? 'is-near' : ''}`}>
                  <b>{r.name}</b>
                  <span className="muted">{DEPARTMENTS.find((d) => d.slug === r.dept).name}</span>
                  <span className="display d-s num queue__now" key={r.current}>#{r.current}</span>
                  <span className="num">{r.waiting}</span>
                  <span className="num">{ahead !== null && ahead >= 0 ? `${ahead} ahead · ~${ahead * 8} min` : `~${r.waiting * 8} min`}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <section className="section section--ink">
        <div className="wrap">
          <div className="sec-head"><div className="sec-head__meta"><span className="label">Bed availability</span></div><h2 className="display d-l">Beds, <em>free now.</em></h2></div>
          <div className="beds">
            {beds.map(([n, free, total], i) => (
              <Reveal key={n} delay={i * 60} className="bed">
                <span className="mono muted">{n}</span>
                <p className="display d-xl num">{free}</p>
                <div className="bed__bar"><span style={{ width: `${(1 - free / total) * 100}%` }} /></div>
                <span className="mono muted">{total - free} / {total} occupied</span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
