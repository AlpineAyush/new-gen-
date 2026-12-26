import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DOCTORS, DEPARTMENTS, SERVICES, PACKAGES, EMERGENCY, deptName } from '../data/site.js';

/* Quick search: Ctrl+K (⌘K on Mac) or the search button in the header.
   Finds doctors, treatments, services, health check-ups, emergency numbers and pages. */

const PAGES = [
  { title: 'Book an appointment', sub: 'Choose a doctor and a time', to: '/appointment', words: 'book visit opd consult slot' },
  { title: 'Lab reports', sub: 'Download with your mobile number', to: '/reports', words: 'report result test pdf download' },
  { title: 'Which doctor do I need?', sub: 'Answer a few questions', to: '/which-doctor', words: 'symptom guide help unsure' },
  { title: 'Live status', sub: 'Beds, OPD wait, ambulances, blood stock', to: '/live', words: 'beds icu wait queue blood' },
  { title: 'International patients', sub: 'Visa letters, passport login', to: '/international', words: 'visa passport foreign abroad nri' },
  { title: 'Patients & visitors', sub: 'Visiting hours, parking, insurance', to: '/patients-visitors', words: 'visiting hours parking insurance cashless tpa' },
  { title: 'Contact & directions', sub: 'Map and phone numbers', to: '/contact', words: 'address map location directions phone' },
  { title: 'My account', sub: 'Appointments and reports', to: '/portal', words: 'login portal profile account' },
];

const GROUPS = { emergency: 'Emergency', doctor: 'Doctors', dept: 'Treatments', service: 'Services', pkg: 'Health check-ups', page: 'Pages' };

function buildIndex() {
  return [
    ...EMERGENCY.map((e) => ({ kind: 'emergency', title: `Emergency · ${e.area}`, sub: `${e.phone} · ${e.note}`, href: `tel:${e.phone}`, words: 'emergency ambulance sos urgent accident call' })),
    ...DOCTORS.map((d) => ({ kind: 'doctor', title: d.name, sub: `${deptName(d.dept)} · ${d.years} yrs`, to: `/doctors/${d.id}`, words: `${d.title ?? ''} ${(d.qual ?? []).join(' ')}` })),
    ...DEPARTMENTS.map((d) => ({ kind: 'dept', title: d.name, sub: d.short, to: `/treatments/${d.slug}`, words: `${(d.conditions ?? []).join(' ')} ${(d.procedures ?? []).join(' ')}` })),
    ...SERVICES.map((s) => ({ kind: 'service', title: s.title, sub: s.short, to: `/services/${s.slug}`, words: (s.points ?? []).join(' ') })),
    ...PACKAGES.map((p) => ({ kind: 'pkg', title: p.name, sub: `₹${p.price.toLocaleString('en-IN')} · ${p.tests} parameters`, to: '/health-checkups', words: `${p.for ?? ''} ${(p.items ?? []).join(' ')}` })),
    ...PAGES.map((p) => ({ kind: 'page', ...p })),
  ];
}

// Every word typed must appear somewhere; matches in the title rank higher.
function score(item, terms) {
  const title = item.title.toLowerCase();
  const all = `${title} ${item.sub ?? ''} ${item.words ?? ''}`.toLowerCase();
  let s = 0;
  for (const t of terms) {
    if (!all.includes(t)) return 0;
    s += title.startsWith(t) ? 6 : title.includes(t) ? 4 : 1;
  }
  return s;
}

const START = ['emergency', 'page'];
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const QUICK_KEY = isMac ? '⌘K' : 'Ctrl K';

export function openQuickSearch() { window.dispatchEvent(new Event('quicksearch:open')); }

export default function QuickSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef(null);
  const list = useRef(null);
  const back = useRef(null);
  const nav = useNavigate();
  const index = useMemo(buildIndex, [open]); // rebuilt on open, so staff edits to doctors show

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === '/' && !open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) { e.preventDefault(); setOpen(true); }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('quicksearch:open', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('quicksearch:open', onOpen); };
  }, [open]);

  useEffect(() => {
    if (open) {
      back.current = document.activeElement;
      setQ(''); setSel(0);
      document.documentElement.style.overflow = 'hidden';
      requestAnimationFrame(() => input.current?.focus());
    } else {
      document.documentElement.style.overflow = '';
      back.current?.focus?.();
    }
    return () => { document.documentElement.style.overflow = ''; };
  }, [open]);

  const results = useMemo(() => {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return index.filter((i) => START.includes(i.kind)).slice(0, 13);
    return index.map((i) => [i, score(i, terms)]).filter(([, s]) => s).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([i]) => i);
  }, [q, index]);

  // keep results grouped, in group order, but ranked inside each group
  const grouped = useMemo(() => {
    const order = Object.keys(GROUPS);
    return [...results].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  }, [results]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [sel]);

  const go = (item) => {
    setOpen(false);
    if (item.href) window.location.href = item.href;
    else nav(item.to);
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(grouped.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === 'Enter' && grouped[sel]) { e.preventDefault(); go(grouped[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (e.key === 'Tab') e.preventDefault(); // keep focus inside the dialog
  };

  if (!open) return null;
  let last = '';
  return (
    <div className="qs" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="qs__box" role="dialog" aria-modal="true" aria-label="Quick search">
        <div className="qs__bar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input
            ref={input} className="qs__in" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
            placeholder="Search doctors, treatments, tests, emergency…" aria-label="Search the site"
            role="combobox" aria-expanded="true" aria-controls="qs-list" aria-activedescendant={grouped[sel] ? `qs-${sel}` : undefined}
            autoComplete="off" spellCheck="false"
          />
          <button className="qs__esc" onClick={() => setOpen(false)} aria-label="Close search">Esc</button>
        </div>
        <ul className="qs__list" id="qs-list" role="listbox" ref={list}>
          {grouped.map((item, i) => {
            const head = item.kind !== last ? GROUPS[item.kind] : null;
            last = item.kind;
            return [
              head && <li key={`h-${item.kind}`} className="qs__group" role="presentation">{head}</li>,
              <li
                key={`${item.kind}-${item.title}-${i}`} id={`qs-${i}`} role="option" aria-selected={i === sel}
                className={`qs__item qs__item--${item.kind}`} onMouseMove={() => sel !== i && setSel(i)} onClick={() => go(item)}
              >
                <span className="qs__t">{item.title}</span>
                <span className="qs__s">{item.sub}</span>
                <span className="qs__go" aria-hidden="true">{item.href ? 'Call' : '↵'}</span>
              </li>,
            ];
          })}
          {!grouped.length && (
            <li className="qs__empty" role="presentation">
              Nothing found for “{q}”. Try a symptom like “knee pain”, or <button className="link-u" onClick={() => go({ to: '/which-doctor' })}>let us suggest a doctor</button>.
            </li>
          )}
        </ul>
        <div className="qs__foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Esc</kbd> close</span><span className="qs__sos">Emergency? Call <a href={`tel:${EMERGENCY[0].phone}`}>{EMERGENCY[0].phone}</a></span></div>
      </div>
    </div>
  );
}
