import { useEffect, useState } from 'react';

/* A short logo reveal shown once per visit when the site opens, in a "focus frame" style:
   four corner brackets snap into place around the Alpine Hospital mark (caring hands + heart),
   the mark pops in, and the wordmark reveals — then the overlay fades to the site. Skipped for
   repeat visits in the same session and for anyone who prefers reduced motion. No video. */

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
      <svg className="intro__logo" viewBox="0 0 120 120" aria-hidden="true">
        <path className="intro__br intro__br--tl" d="M26 44 L26 26 L44 26" />
        <path className="intro__br intro__br--tr" d="M76 26 L94 26 L94 44" />
        <path className="intro__br intro__br--bl" d="M26 76 L26 94 L44 94" />
        <path className="intro__br intro__br--br" d="M76 94 L94 94 L94 76" />
        <g transform="translate(32 30) scale(1.75)">
          <g className="intro__heart">
            <path d="M16 25 C5 17 3 9.5 8 6 C11.5 3.5 14.5 6 16 9 C17.5 6 20.5 3.5 24 6 C29 9.5 27 17 16 25 Z" fill="#f2766a" />
            <path d="M4 21 C6 27 10.5 30 16 30 C21.5 30 26 27 28 21 C25.5 24 21 25.5 16 25.5 C11 25.5 6.5 24 4 21 Z" fill="#8a2f4a" />
          </g>
        </g>
      </svg>
      <div className="intro__word">Alpine <em>Hospital</em></div>
      <button type="button" className="intro__skip" onClick={() => setClosing(true)}>Skip</button>
    </div>
  );
}
