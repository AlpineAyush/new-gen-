import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SERVICES, DEPARTMENTS, DOCTORS, STATS, EMERGENCY, PACKAGES, PHOTOS, img, deptName } from '../data/site.js';
import { Arrow, Btn, Reveal, SplitHeading, Counter, Portrait, Photo } from '../components/ui.jsx';
import { useNow } from '../lib/hooks.js';
import { openCallback } from '../components/CallbackDrawer.jsx';
import MapBlock from '../components/MapBlock.jsx';
import { useT, useLang } from '../lib/i18n.jsx';
import GuideBand from '../components/GuideBand.jsx';
import { useStore } from '../lib/store.js';
import { DEFAULT_BEDS, DEFAULT_OPS } from '../data/site.js';

function HeroSearch() {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const t = useT();
  return (
    <form className="hs" role="search" onSubmit={(e) => { e.preventDefault(); nav(`/doctors${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`); }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      <input className="hs__in" aria-label="Search doctors, specialities or symptoms" placeholder={t('Search knee pain, cardiology, Dr. Negi…')} value={q} onChange={(e) => setQ(e.target.value)} />
      <button className="btn btn--sm" type="submit"><span>{t('Search')}</span><Arrow /></button>
    </form>
  );
}

const TILES = [
  { to: '/services/ambulance', title: 'Ambulance', sub: '15 min average response' },
  { to: '/services/blood-test-at-home', title: 'Tests at home', sub: 'Sample collected at your door' },
  { to: '/services/blood-bank', title: 'Blood bank', sub: 'Live stock by blood group' },
];

function LiveStrip() {
  const now = useNow(30000);
  const t = useT();
  const [ops] = useStore('ops', DEFAULT_OPS);
  const [beds] = useStore('beds', DEFAULT_BEDS);
  const icu = beds.find((b) => b.name === 'ICU');
  const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  return (
    <Link to="/live" className="live-strip">
      <span className="live-strip__dot" aria-hidden="true" />
      <span className="mono">Live · {time} IST</span>
      <span><b className="num">{ops.opdWait} min</b> {t('avg OPD wait')}</span>
      <span><b className="num">{icu?.free ?? 0}</b> {t('ICU beds free')}</span>
      <span><b className="num">{ops.ambulances}</b> {t('ambulances on standby')}</span>
      <span className="mono live-strip__go">Live status <Arrow size={12} /></span>
    </Link>
  );
}

export default function Home() {
  const [hoverSvc, setHoverSvc] = useState(0);
  const t = useT();
  const { lang } = useLang();
  const featured = DEPARTMENTS.map((d) => DOCTORS.find((doc) => doc.dept === d.slug));

  return (
    <>
      {/* ---------------- HERO ---------------- */}
      <section className="hero2">
        <div className="wrap hero2__grid">
          <div className="hero2__copy">
            <span className="label">{t('Multi-speciality hospital · Dehradun')}</span>
            <SplitHeading className="display d-xxl" key={t('sooner.')} lines={[t('Feel better,'), <em key="e">{t('sooner.')}</em>]} />
            <Reveal as="p" className="lede" delay={150}>{t('Book a doctor, get tests at home and see your reports on your phone, for yourself or someone you care for.')}</Reveal>
            <Reveal delay={250} className="hero2__search"><HeroSearch /></Reveal>
            <Reveal delay={350} className="hero2__who">
              <span className="muted">{t('Book a visit for')}</span>
              <Link className="chip" to="/appointment?for=self">{t('Myself')}</Link>
              <Link className="chip" to="/appointment?for=other">{t('Someone else')}</Link>
            </Reveal>
            <Reveal delay={420} className="hero2__who">
              <a href="#guide" className="hero2__guide" onClick={(e) => { e.preventDefault(); document.getElementById('guide')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                <span className="hero2__guide-mic" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="2" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span>
                {lang === 'hi' ? 'समझ नहीं आ रहा किस डॉक्टर को दिखाएं? गाइड को बताइए' : 'Not sure which doctor? Tell our symptom guide'} <Arrow size={14} />
              </a>
            </Reveal>
          </div>
          <div className="hero2__visual">
            <Photo id={PHOTOS.heroConsult} alt="Doctor talking with a patient on the ward" ratio="1 / 1" sizes="(max-width: 960px) 100vw, 45vw" eager />
            <div className="float float--a"><span className="float__dot" aria-hidden="true" />Next OPD slot <b>10:20 today</b></div>
            <div className="float float--b"><b>120+</b> specialists · 8 departments</div>
            <a href={`tel:${EMERGENCY[0].phone}`} className="float float--c">24×7 emergency <b className="num">{EMERGENCY[0].phone}</b></a>
          </div>
        </div>
        <div className="wrap">
          <div className="tiles">
            {TILES.map((x) => (
              <Link key={x.to} to={x.to} className="tile"><b>{t(x.title)}</b><span>{t(x.sub)}</span><Arrow /></Link>
            ))}
            <Link to="/emergency" className="tile tile--sos"><b>{t('Emergency')}</b><span>{t('5 lines across the city')}</span><Arrow /></Link>
          </div>
          <LiveStrip />
        </div>
      </section>

      {/* ---------------- SYMPTOM GUIDE ---------------- */}
      <GuideBand lang={lang} />

      {/* ---------------- MARQUEE ---------------- */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee__track">
          {[...DEPARTMENTS, ...DEPARTMENTS].map((d, i) => <span key={i}>{d.name}</span>)}
        </div>
      </div>

      {/* ---------------- SERVICES ---------------- */}
      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-head__meta"><span className="label">01 — Services</span></div>
            <SplitHeading as="h2" className="display d-l" lines={['Hospital-grade care,', <em key="e">wherever you are.</em>]} />
          </div>
          <div className="svc">
            <ul className="svc__list" onMouseLeave={() => {}}>
              {SERVICES.map((s, i) => (
                <li key={s.slug} onMouseEnter={() => setHoverSvc(i)} className={hoverSvc === i ? 'is-active' : ''}>
                  <Link to={`/services/${s.slug}`}>
                    <img className="svc__thumb" src={img(s.image, 640, 800)} alt="" loading="lazy" />{/* phones only: swipe cards */}
                    <span className="num muted">{s.no}</span>
                    <span className="svc__t">{s.title}</span>
                    <span className="svc__s">{s.short}</span>
                    <span className="svc__pts">{s.points.slice(0, 2).map((pt) => <span key={pt}>{pt}</span>)}</span>
                    <span className="svc__a"><Arrow dir="ne" size={20} /></span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="svc__hint mono" aria-hidden="true">Swipe to see all {SERVICES.length} services →</p>
            <aside className="svc__card" aria-hidden="true">
              {SERVICES.map((s, i) => (
                <img key={s.slug} className={`svc__card-img ${i === hoverSvc ? 'is-on' : ''}`} src={img(s.image, 720, 900)} alt="" loading="lazy" />
              ))}
              <div className="svc__card-in" key={hoverSvc}>
                <span className="num svc__card-no">{SERVICES[hoverSvc].no}</span>
                <p className="display d-m">{SERVICES[hoverSvc].title}</p>
                <ul>{SERVICES[hoverSvc].points.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ---------------- STATS ---------------- */}
      <section className="section section--ink">
        <div className="wrap">
          <div className="stats">
            {STATS.map((s, i) => (
              <Reveal key={s.label} delay={i * 90} className="stats__i">
                <p className="display d-xl"><Counter value={s.value} suffix={s.suffix} /></p>
                <p className="mono muted">{s.label}</p>
              </Reveal>
            ))}
          </div>
          <hr className="rule" style={{ margin: 'clamp(48px,6vw,96px) 0' }} />
          <div className="grid">
            <Reveal className="stats__quote">
              <p className="display d-m">“The mountains taught us patience. <em>Medicine taught us speed.</em> Our emergency team works with both.”</p>
              <p className="mono muted" style={{ marginTop: 24 }}>Medical Director, Alpine Hospital</p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------------- TREATMENTS ---------------- */}
      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-head__meta"><span className="label">02 — Treatments</span><Link to="/treatments" className="link-u mono">All treatments →</Link></div>
            <SplitHeading as="h2" className="display d-l" lines={['Centres of', <em key="e">excellence.</em>]} />
          </div>
          <div className="depts">
            {DEPARTMENTS.map((d, i) => (
              <Reveal key={d.slug} delay={(i % 4) * 70}>
                <Link to={`/treatments/${d.slug}`} className="dept">
                  <img className="dept__img" src={img(d.image, 600, 700)} alt="" loading="lazy" />
                  <span className="num muted">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="display d-s">{d.name}</h3>
                  <p className="muted">{d.short}</p>
                  <span className="dept__more mono">Explore <Arrow size={12} /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- DOCTORS ---------------- */}
      <section className="section section--paper2">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-head__meta"><span className="label">03 — Doctors</span><Link to="/doctors" className="link-u mono">All {DOCTORS.length} doctors →</Link></div>
            <SplitHeading as="h2" className="display d-l" lines={['People you', <em key="e">can talk to.</em>]} />
          </div>
        </div>
        <div className="doc-rail">
          {featured.map((doc, i) => (
            <Reveal key={doc.id} delay={i * 60} className="doc-card">
              <Link to={`/doctors/${doc.id}`}>
                <Portrait doctor={doc} />
                <div className="doc-card__b">
                  <span className="mono muted">{deptName(doc.dept)}</span>
                  <h3 className="d-s display">{doc.name}</h3>
                  <p className="muted">{doc.title} · <span className="num">{doc.years}</span> yrs</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- BOOKING HOW ---------------- */}
      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-head__meta"><span className="label">04 — Appointments</span></div>
            <SplitHeading as="h2" className="display d-l" lines={['Booked in', <em key="e">under a minute.</em>]} />
          </div>
          <div className="how">
            {[
              ['Log in with OTP', 'Your mobile number is your account. No passwords to forget.'],
              ['Choose who it’s for', 'Book for yourself, or add a parent, child or friend as a patient.'],
              ['Pick doctor & slot', 'See real availability, fees and the doctor’s languages before you book.'],
              ['Walk in on time', 'Get a token on WhatsApp and track the live queue from home.'],
            ].map(([t, s], i) => (
              <Reveal key={t} delay={i * 90} className="how__i">
                <span className="display d-l num-d">{i + 1}</span>
                <h3 className="d-s display">{t}</h3>
                <p className="muted">{s}</p>
              </Reveal>
            ))}
          </div>
          <div className="row" style={{ marginTop: 56 }}>
            <Btn to="/appointment">Book an appointment</Btn>
            <button className="btn btn--ghost" onClick={openCallback}><span>Or request a call back</span><Arrow /></button>
          </div>
        </div>
      </section>

      {/* ---------------- EMERGENCY ---------------- */}
      <section className="section em-block">
        <div className="wrap">
          <div className="em-block__grid">
            <div>
              <span className="label">05 — Emergency, 24×7</span>
              <SplitHeading as="h2" className="display d-xl" lines={['Every second', <em key="e">counts.</em>]} />
              <p className="lede" style={{ marginTop: 24 }}>Five ambulance points across Dehradun. Call the one nearest to you — or tap SOS and we'll route it.</p>
            </div>
            <ul className="em-list">
              {EMERGENCY.map((e) => (
                <li key={e.phone}>
                  <a href={`tel:${e.phone}`}>
                    <span className="em-list__a">{e.area}</span>
                    <span className="num em-list__p">{e.phone}</span>
                    <Arrow dir="ne" size={22} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------------- PACKAGES ---------------- */}
      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-head__meta"><span className="label">06 — Preventive care</span><Link to="/health-checkups" className="link-u mono">Compare packages →</Link></div>
            <SplitHeading as="h2" className="display d-l" lines={['Know before', <em key="e">it hurts.</em>]} />
          </div>
          <div className="pk-row">
            {PACKAGES.map((p, i) => (
              <Reveal key={p.name} delay={i * 80}>
                <Link to="/health-checkups" className="pk">
                  <span className="mono muted">{p.for}</span>
                  <h3 className="display d-m">{p.name}</h3>
                  <p className="num pk__price">₹{p.price.toLocaleString('en-IN')}</p>
                  <p className="mono muted">{p.tests} tests · home sample available</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- INTERNATIONAL ---------------- */}
      <section className="section section--ink intl-teaser">
        <div className="wrap grid">
          <div className="intl-teaser__l">
            <span className="label">07 — International patients</span>
            <SplitHeading as="h2" className="display d-l" lines={['Coming from', <em key="e">abroad?</em>]} />
            <Photo id={PHOTOS.mountains} alt="Snow peaks of the Himalaya" ratio="16 / 10" sizes="(max-width: 900px) 100vw, 50vw" tone="warm" />
          </div>
          <div className="intl-teaser__r stack-m">
            <p className="lede">Log in with your passport number, get your OTP on WhatsApp, and a dedicated coordinator handles the visa letter, airport pickup, interpreter and stay.</p>
            <ul className="intl-teaser__list mono">
              <li>Medical visa invitation letter</li><li>Airport pickup from Jolly Grant (DED)</li><li>Interpreters: Nepali, Arabic, Russian, English</li><li>Cost estimate within 48 hours</li>
            </ul>
            <Btn to="/international" variant="light">International desk</Btn>
          </div>
        </div>
      </section>

      {/* ---------------- MAP ---------------- */}
      <MapBlock index="08" />
    </>
  );
}
