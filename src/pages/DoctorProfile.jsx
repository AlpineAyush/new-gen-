import { Link, useParams } from 'react-router-dom';
import { DOCTORS, deptName } from '../data/site.js';
import { Portrait, Btn, Reveal, SplitHeading, Arrow } from '../components/ui.jsx';
import { DoctorCard } from './DepartmentDetail.jsx';
import NotFound from './NotFound.jsx';

export default function DoctorProfile() {
  const { id } = useParams();
  const d = DOCTORS.find((x) => x.id === id);
  if (!d) return <NotFound />;
  const peers = DOCTORS.filter((x) => x.dept === d.dept && x.id !== d.id);
  const [first, ...rest] = d.name.replace('Dr. ', '').split(' ');

  return (
    <>
      <section className="section--tight">
        <div className="wrap prof">
          <div className="prof__img"><Portrait doctor={d} /></div>
          <div className="prof__b">
            <div className="row between"><Link to={`/treatments/${d.dept}`} className="label">{deptName(d.dept)}</Link><Link to="/doctors" className="mono link-u">← All doctors</Link></div>
            <SplitHeading className="display d-xl" lines={[<>Dr. {first}</>, <em key="e">{rest.join(' ')}</em>]} />
            <p className="lede">{d.title}</p>
            {d.stats && (
              <dl className="feat__stats">
                {d.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd className="num">{s.value}</dd></div>)}
              </dl>
            )}

            <dl className="prof__facts">
              {!d.stats && <div><dt className="mono muted">Experience</dt><dd className="display d-m num">{d.years}<small> yrs</small></dd></div>}
              <div><dt className="mono muted">Consultation</dt><dd className="display d-m num">₹{d.fee}</dd></div>
              <div><dt className="mono muted">OPD days</dt><dd>{d.days.join(' · ')}</dd></div>
              <div><dt className="mono muted">Languages</dt><dd>{d.langs.join(', ')}</dd></div>
            </dl>
            <div className="row">
              <Btn to={`/appointment?doctor=${d.id}`}>Book with {d.name}</Btn>
              <Btn to={`/appointment?doctor=${d.id}&mode=video`} variant="ghost">Video consult</Btn>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap prof-sections">
          <Reveal className="prof-s"><span className="label">Introduction</span><p className="display d-s">{d.intro}</p></Reveal>
          <Reveal className="prof-s"><span className="label">Qualifications</span><ul className="rows">{d.qual.map((q) => <li key={q}>{q}</li>)}</ul></Reveal>
          <Reveal className="prof-s"><span className="label">Achievements</span><ul className="rows">{d.achievements.map((q) => <li key={q}>{q}</li>)}</ul></Reveal>
          <Reveal className="prof-s"><span className="label">Experience</span><ul className="rows">
            <li><span className="num">{new Date().getFullYear() - 4}–now</span> · {d.title}, Alpine Hospital</li>
            <li><span className="num">{new Date().getFullYear() - d.years}–{new Date().getFullYear() - 4}</span> · Previous appointments (to be added)</li>
          </ul></Reveal>
        </div>
      </section>

      {peers.length > 0 && (
        <section className="section section--paper2">
          <div className="wrap">
            <div className="sec-head"><div className="sec-head__meta"><span className="label">Same department</span></div><h2 className="display d-l">Also in <em>{deptName(d.dept)}</em></h2></div>
            <div className="doc-grid">{peers.map((p) => <DoctorCard key={p.id} doc={p} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}
