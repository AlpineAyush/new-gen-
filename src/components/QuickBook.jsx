import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEPARTMENTS } from '../data/site.js';
import { useT } from '../lib/i18n.jsx';

// Small booking card that floats on the home hero photo (design B). It only picks
// who / speciality / visit type and opens the booking page with them filled in.
export default function QuickBook({ nextSlot }) {
  const t = useT();
  const nav = useNavigate();
  const [who, setWho] = useState('self');
  const [dept, setDept] = useState('');
  const [mode, setMode] = useState('in-person');

  const go = (e) => {
    e.preventDefault();
    const q = new URLSearchParams({ for: who });
    if (dept) q.set('dept', dept);
    if (mode === 'video') q.set('mode', 'video');
    nav(`/appointment?${q}`);
  };

  return (
    <form className="qbook" onSubmit={go} aria-labelledby="qbook-h">
      <div className="qbook__head">
        <h2 id="qbook-h">{t('Quick booking')}</h2>
        {nextSlot && <span className="qbook__slot"><i aria-hidden="true" />{t('Next slot')} <b>{nextSlot}</b></span>}
      </div>

      <div className="qbook__seg" role="group" aria-label={t('Who is the visit for?')}>
        {[['self', 'Myself'], ['other', 'Someone else']].map(([v, l]) => (
          <button key={v} type="button" aria-pressed={who === v} onClick={() => setWho(v)}>{t(l)}</button>
        ))}
      </div>

      <label className="qbook__field">
        <span>{t('Speciality')}</span>
        <select value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">{t('Not sure yet')}</option>
          {DEPARTMENTS.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
        </select>
      </label>

      <div className="qbook__seg qbook__seg--sm" role="group" aria-label={t('Visit type')}>
        {[['in-person', 'At hospital'], ['video', 'Video call']].map(([v, l]) => (
          <button key={v} type="button" aria-pressed={mode === v} onClick={() => setMode(v)}>{t(l)}</button>
        ))}
      </div>

      <button type="submit" className="qbook__go">
        <span>{t('Find slots')}</span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" /></svg>
      </button>
    </form>
  );
}
