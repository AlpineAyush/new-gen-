import { useEffect, useState } from 'react';

/* A short logo reveal shown once per visit when the site opens: the Alpine Hospital mark
   (caring hands + heart) scales in with a single heartbeat, the wordmark fades up, then the
   whole overlay fades away to reveal the site. Skipped entirely for repeat visits in the same
   session and for anyone who prefers reduced motion. No video, no network cost. */

const SEEN = 'alpine.intro.v1';

export default function IntroReveal() {
  const [show, setShow] = useState(() => {
    try {
      if (sessionStorage.getItem(SEEN)) return false;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    } catch { return false; }
    return true;
  });
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!show) return undefined;
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* private mode: still show once */ }
    document.body.classList.add('intro-lock');
    const t = setTimeout(() => setClosing(true), 2100);
    return () => { clearTimeout(t); document.body.classList.remove('intro-lock'); };
  }, [show]);

  useEffect(() => {
    if (!closing) return undefined;
    const t = setTimeout(() => { document.body.classList.remove('intro-lock'); setShow(false); }, 550);
    return () => clearTimeout(t);
  }, [closing]);

  if (!show) return null;

  return (
    <div className={`intro${closing ? ' intro--out' : ''}`} role="dialog" aria-label="Alpine Hospital">
      <svg className="intro__mark" viewBox="0 0 32 32" width="108" height="108" aria-hidden="true">
        <path d="M16 25 C5 17 3 9.5 8 6 C11.5 3.5 14.5 6 16 9 C17.5 6 20.5 3.5 24 6 C29 9.5 27 17 16 25 Z" fill="#f2766a" />
        <path d="M4 21 C6 27 10.5 30 16 30 C21.5 30 26 27 28 21 C25.5 24 21 25.5 16 25.5 C11 25.5 6.5 24 4 21 Z" fill="#8a2f4a" />
      </svg>
      <div className="intro__word">Alpine <em>Hospital</em></div>
      <button type="button" className="intro__skip" onClick={() => setClosing(true)}>Skip</button>
    </div>
  );
}
