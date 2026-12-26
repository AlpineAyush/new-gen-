import { useEffect, useRef, useState, Fragment } from 'react';
import { Link } from 'react-router-dom';
import { useReveal, useCountUp } from '../lib/hooks.js';
import { useT } from '../lib/i18n.jsx';
import { DEMO, request } from '../lib/authApi.js';
import CodeSlots from './bits/CodeSlots.jsx';

export const Arrow = ({ size = 16, dir = 'right' }) => {
  const rot = { right: 0, down: 90, left: 180, up: -90, ne: -45 }[dir];
  return (
    <svg className="arrow" width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ transform: `rotate(${rot}deg)` }} aria-hidden="true">
      <path d="M1 8h13M9 3l5 5-5 5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
};

export function Btn({ to, href, children, variant = '', size = '', block, ...rest }) {
  const cls = ['btn', variant && `btn--${variant}`, size && `btn--${size}`, block && 'btn--block'].filter(Boolean).join(' ');
  const inner = <><span>{children}</span><Arrow /></>;
  if (to) return <Link to={to} className={cls} {...rest}>{inner}</Link>;
  if (href) return <a href={href} className={cls} {...rest}>{inner}</a>;
  return <button className={cls} {...rest}>{inner}</button>;
}

export function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useReveal();
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/** Headline whose lines slide up from a mask. Pass lines as array. */
export function SplitHeading({ as: Tag = 'h1', lines, className = '' }) {
  const ref = useReveal();
  return (
    <Tag ref={ref} className={className}>
      {lines.map((l, i) => (
        <Fragment key={i}>
          {i > 0 && ' ' /* lines are blocks visually; the space keeps words apart for screen readers, titles and copy-paste */}
          <span className="split-line">
            <span style={{ transitionDelay: `${i * 90}ms` }}>{l}</span>
          </span>
        </Fragment>
      ))}
    </Tag>
  );
}

export function Counter({ value, suffix = '' }) {
  const [ref, v] = useCountUp(value);
  return <span ref={ref} className="num">{v}{suffix}</span>;
}

export function PageHero({ index, label, lines, lede, children, tone = '' }) {
  return (
    <section className={`page-hero ${tone}`}>
      <div className="wrap">
        <div className="page-hero__top">
          <span className="label">{label}</span>
          {index && <span className="mono muted">{index}</span>}
        </div>
        <SplitHeading className="display d-xl" lines={lines} />
        {(lede || children) && (
          <div className="page-hero__foot">
            {lede && <Reveal as="p" className="lede" delay={200}>{lede}</Reveal>}
            {children && <Reveal delay={300} className="page-hero__actions">{children}</Reveal>}
          </div>
        )}
      </div>
    </section>
  );
}

/** Placeholder portrait until real photos arrive. Drop a file in
 *  /public/doctors/<id>.jpg and set `photo` on the doctor to use it. */
export function Portrait({ doctor, className = '' }) {
  const [failed, setFailed] = useState(false);
  const initials = doctor.name.replace('Dr. ', '').split(' ').map((p) => p[0]).join('');
  const hues = ['#cfe3df', '#e1dbcc', '#d9d3e4', '#e6d6c8', '#d3dccb'];
  const bg = hues[doctor.id.length % hues.length];
  if (doctor.photo && !failed) return (
    <img className={`portrait ${className}`} src={doctor.photo} alt={`Portrait of ${doctor.name}`} loading="lazy" decoding="async"
      style={{ background: bg }} onError={() => setFailed(true)} />
  );
  return (
    <div className={`portrait portrait--ph ${className}`} style={{ background: bg }} role="img" aria-label={`${doctor.name} — photo coming soon`}>
      <svg viewBox="0 0 200 250" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <circle cx="100" cy="92" r="42" fill="rgba(18,32,26,.13)" />
        <path d="M22 250c4-62 38-96 78-96s74 34 78 96z" fill="rgba(18,32,26,.13)" />
      </svg>
      <span className="portrait__init">{initials}</span>
    </div>
  );
}

/** Editorial photo: clip-path wipe on scroll, slight zoom settle, responsive srcset.
 *  `id` is an Unsplash photo id from data/site.js. */
export function Photo({ id, alt, ratio = '4 / 3', className = '', sizes = '100vw', tone, eager }) {
  const ref = useReveal({ threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
  if (!id) return null;
  const src = (w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=72&w=${w}`;
  return (
    <figure ref={ref} className={`photo ${tone ? `photo--${tone}` : ''} ${className}`} style={{ aspectRatio: ratio }}>
      <img src={src(1200)} srcSet={[480, 800, 1200, 1800].map((w) => `${src(w)} ${w}w`).join(', ')} sizes={sizes}
        alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
    </figure>
  );
}

/** Required consent checkbox (DPDP Act). `forOther` adds the third-party line. */
export function Consent({ checked, onChange, error, forOther }) {
  const t = useT();
  return (
    <div className="consent full">
      <label>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span>
          {t('I agree to the')} <Link to="/privacy" target="_blank" className="link-u">{t('privacy policy')}</Link> {t('and allow Alpine Hospital to use these details to contact me about this request.')}
          {forOther && <> {t('If I am sharing someone else\u2019s details, I have their permission.')}</>}
        </span>
      </label>
      {error && <em className="field__err">{t(error)}</em>}
    </div>
  );
}
export const CONSENT_ERR = 'Please tick the box to agree before continuing';

export function Field({ label, required, error, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span>{label}{required && <i> *</i>}</span>
      {children}
      {error && <em className="field__err">{error}</em>}
    </label>
  );
}

/** OTP: one real input (works with typing, paste and SMS autofill) drawn as 6 boxes. */
// One-time code boxes (React Bits "CodeSlots", coloured to match the site). Same props as before.
export function OtpInput({ length = 6, value, onChange }) {
  return (
    <CodeSlots
      className="otp-slots" length={length} value={value} onChange={(code) => onChange(code)}
      accentColor="#2bb3a0" inkColor="#0f3d38" slotColor="#f2f8f7" digitColor="#0f3d38" dangerColor="#e5533d"
      slotSize={52} gap={10} radius={14} ariaLabel={`${length}-digit code`}
    />
  );
}

/** Visual captcha for Phase 1. Phase 2: swap for server-issued challenge
 *  (or Cloudflare Turnstile / hCaptcha) and verify on the backend. */
// Demo: drawn in the browser. Live: the server draws a sum and checks the answer (see server/captcha.js);
// onChange gets { token, answer } to send along, and `reload` (any changing value) fetches a new one.
export function Captcha({ onValid, onChange, reload }) {
  return DEMO ? <LocalCaptcha onValid={onValid} /> : <ServerCaptcha onValid={onValid} onChange={onChange} reload={reload} />;
}

function ServerCaptcha({ onValid, onChange, reload }) {
  const [c, setC] = useState(null);
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const load = () => {
    setVal(''); setErr(''); setC(null);
    request('GET', '/captcha').then(setC).catch(() => setErr('Could not load the captcha. Check your connection and tap New.'));
  };
  useEffect(load, [reload]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onValid?.(!!c && /^\d{1,2}$/.test(val.trim())); onChange?.({ token: c?.token, answer: val.trim() }); }, [val, c]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="captcha">
      <div className="captcha__img">
        {c ? <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c.svg)} alt="A small sum to solve" width="150" height="52" /> : <span className="mono muted" style={{ fontSize: 12 }}>{err || 'Loading…'}</span>}
      </div>
      <button type="button" className="captcha__refresh mono" onClick={load}>↻ New</button>
      <input className="input" inputMode="numeric" maxLength={2} placeholder="Answer to the sum" value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, ''))} aria-label="Captcha answer: add the two numbers" />
    </div>
  );
}

function LocalCaptcha({ onValid }) {
  const make = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
  const [code, setCode] = useState(make);
  const [val, setVal] = useState('');
  useEffect(() => { onValid(val.toUpperCase() === code); }, [val, code]);
  return (
    <div className="captcha">
      <div className="captcha__img" aria-label={`Captcha: ${code.split('').join(' ')}`}>
        <svg viewBox="0 0 150 52" aria-hidden="true">
          <path d="M0 30 C 30 10, 60 50, 150 20" stroke="rgba(18,32,26,.35)" fill="none" />
          <path d="M0 15 C 50 45, 90 5, 150 40" stroke="rgba(229,72,45,.4)" fill="none" />
          {code.split('').map((c, i) => (
            <text key={i} x={14 + i * 26} y={36} fontSize="26" fontFamily="Fraunces, serif" fontStyle={i % 2 ? 'italic' : 'normal'}
              transform={`rotate(${(i % 2 ? 1 : -1) * (6 + i * 2)} ${24 + i * 26} 28)`} fill="#12201a">{c}</text>
          ))}
        </svg>
      </div>
      <button type="button" className="captcha__refresh mono" onClick={() => { setCode(make()); setVal(''); }}>↻ New</button>
      <input className="input" placeholder="Type the characters" value={val} onChange={(e) => setVal(e.target.value)} aria-label="Captcha answer" />
    </div>
  );
}

export function Steps({ steps, current }) {
  return (
    <ol className="steps">
      {steps.map((s, i) => (
        <li key={s} className={i === current ? 'is-current' : i < current ? 'is-done' : ''}>
          <span className="num">{String(i + 1).padStart(2, '0')}</span>{s}
        </li>
      ))}
    </ol>
  );
}

export function Ridge({ className = '' }) {
  // Hand-drawn style Himalayan ridge — the "Alpine" motif.
  return (
    <svg className={`ridge ${className}`} viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 220 L0 150 L90 118 L160 140 L250 70 L310 104 L380 52 L450 96 L520 80 L600 20 L660 64 L720 44 L800 100 L880 76 L960 128 L1030 84 L1110 110 L1180 60 L1260 96 L1340 74 L1440 120 L1440 220 Z" fill="currentColor" opacity=".18" />
      <path d="M0 220 L0 176 L120 150 L220 168 L330 120 L430 150 L540 112 L640 140 L760 98 L860 136 L980 116 L1100 150 L1210 124 L1320 146 L1440 132 L1440 220 Z" fill="currentColor" opacity=".35" />
    </svg>
  );
}
