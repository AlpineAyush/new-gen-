import { Link, useParams } from 'react-router-dom';
import { DEPARTMENTS, DOCTORS } from '../data/site.js';
import { PageHero, Reveal, Btn, Portrait, Arrow, Photo } from '../components/ui.jsx';
import { openCallback } from '../components/CallbackDrawer.jsx';
import NotFound from './NotFound.jsx';

export default function DepartmentDetail() {
  const { slug } = useParams();
  const d = DEPARTMENTS.find((x) => x.slug === slug);
  if (!d) return <NotFound />;
  const docs = DOCTORS.filter((x) => x.dept === slug);
  const i = DEPARTMENTS.indexOf(d);
  const next = DEPARTMENTS[(i + 1) % DEPARTMENTS.length];

  return (
    <>
      <PageHero label={`Treatment ${String(i + 1).padStart(2, '0')}`} index={<Link to="/treatments" className="link-u">← All treatments</Link>}
        lines={d.name.split(' & ').length > 1 ? [d.name.split(' & ')[0] + ' &', <em key="e">{d.name.split(' & ')[1]}</em>] : [d.name]}
        lede={d.short}>
        <Btn to={`/appointment?dept=${d.slug}`}>Book in {d.name}</Btn>
        <button className="btn btn--ghost" onClick={openCallback}><span>Get a cost estimate</span><Arrow /></button>
      </PageHero>

      <div className="wrap dept-hero-img">
        <Photo id={d.image} alt={d.name} ratio="21 / 9" sizes="100vw" eager />
      </div>

      <section className="section">
        <div className="wrap two-col">
          <Reveal>
            <span className="label">Conditions we treat</span>
            <ul className="big-list">{d.conditions.map((c) => <li key={c} className="display d-s">{c}</li>)}</ul>
          </Reveal>
          <Reveal delay={120}>
            <span className="label">Procedures & technology</span>
            <ul className="big-list">{d.procedures.map((c) => <li key={c} className="display d-s">{c}</li>)}</ul>
          </Reveal>
        </div>
      </section>

      <section className="section section--paper2">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-head__meta"><span className="label">Specialists</span></div>
            <h2 className="display d-l">Your <em>team.</em></h2>
          </div>
          <div className="doc-grid">
            {docs.map((doc) => <DoctorCard key={doc.id} doc={doc} />)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap two-col">
          <div>
            <span className="label">Second opinion</span>
            <h2 className="display d-m" style={{ marginTop: 20 }}>Already diagnosed elsewhere?</h2>
          </div>
          <div className="stack-m">
            <p className="lede">Upload your reports and get a written second opinion from our {d.name.toLowerCase()} board within 72 hours — online, no visit needed.</p>
            <Btn to="/appointment?mode=second-opinion" variant="ghost">Request second opinion</Btn>
          </div>
        </div>
      </section>

      <Link to={`/treatments/${next.slug}`} className="next-link">
        <div className="wrap row between">
          <span className="mono muted">Next centre</span>
          <span className="display d-l">{next.name} <Arrow size={36} /></span>
        </div>
      </Link>
    </>
  );
}

export function DoctorCard({ doc, showDept }) {
  return (
    <article className="doc-tile">
      <Link to={`/doctors/${doc.id}`} className="doc-tile__img"><Portrait doctor={doc} /></Link>
      <div className="doc-tile__b">
        {showDept && <span className="mono muted">{showDept}</span>}
        <h3 className="display d-s"><Link to={`/doctors/${doc.id}`}>{doc.name}</Link></h3>
        <p className="muted">{doc.title}</p>
        <dl className="doc-tile__meta mono">
          <div><dt>Exp.</dt><dd className="num">{doc.years} yrs</dd></div>
          <div><dt>Fee</dt><dd className="num">₹{doc.fee}</dd></div>
          <div><dt>OPD</dt><dd>{doc.days.join(' ')}</dd></div>
        </dl>
        <div className="row">
          <Link to={`/appointment?doctor=${doc.id}`} className="btn btn--sm"><span>Book</span><Arrow /></Link>
          <Link to={`/doctors/${doc.id}`} className="link-u mono">Profile</Link>
        </div>
      </div>
    </article>
  );
}
