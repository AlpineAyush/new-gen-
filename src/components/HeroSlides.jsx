import { useEffect, useState } from 'react';
import { HERO_SLIDES } from '../data/site.js';

// Crossfading photo slideshow for the home hero. Changes every 2 s; pauses while
// the tab is hidden, on hover/focus, and for people who ask for reduced motion.
const src = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=72&w=${w}&h=${w}`;

export default function HeroSlides({ interval = 2000 }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loaded, setLoaded] = useState(1); // load the other photos only after the first has shown

  useEffect(() => {
    const t = setTimeout(() => setLoaded(HERO_SLIDES.length), 600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => { if (!document.hidden) setI((n) => (n + 1) % HERO_SLIDES.length); }, interval);
    return () => clearInterval(id);
  }, [paused, interval]);

  return (
    <figure className="photo hero-slides is-in" aria-roledescription="carousel" aria-label="Photos of care at Alpine Hospital"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {HERO_SLIDES.slice(0, loaded).map((s, n) => (
        <img key={s.id} className={n === i ? 'is-on' : ''} alt={n === i ? s.alt : ''} aria-hidden={n !== i}
          src={src(s.id, 1000)} srcSet={[600, 1000, 1400].map((w) => `${src(s.id, w)} ${w}w`).join(', ')}
          sizes="(max-width: 960px) 100vw, 45vw" loading={n === 0 ? 'eager' : 'lazy'} decoding="async" />
      ))}
      <div className="hero-slides__dots">
        {HERO_SLIDES.map((s, n) => (
          <button key={s.id} type="button" className={n === i ? 'is-on' : ''} aria-label={`Show photo ${n + 1} of ${HERO_SLIDES.length}`}
            aria-current={n === i} onClick={() => setI(n)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} />
        ))}
      </div>
    </figure>
  );
}
