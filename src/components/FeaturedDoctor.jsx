import { Link } from 'react-router-dom';
import { deptName } from '../data/site.js';
import { Portrait, Arrow, Reveal } from './ui.jsx';

/** Large spotlight card for a featured doctor (top of the doctors page). */
export default function FeaturedDoctor({ doc }) {
  return (
    <Reveal as="article" className="feat">
      <Link to={`/doctors/${doc.id}`} className="feat__img"><Portrait doctor={doc} /></Link>
      <div className="feat__b">
        <div className="row">
          <span className="feat__badge">Featured specialist</span>
          <span className="mono muted">{deptName(doc.dept)}</span>
        </div>
        <h2 className="display d-l"><Link to={`/doctors/${doc.id}`}>{doc.name}</Link></h2>
        <p className="feat__title">{doc.title}</p>
        <p className="feat__intro">{doc.intro}</p>
        {doc.stats && (
          <dl className="feat__stats">
            {doc.stats.map((s) => (
              <div key={s.label}><dt>{s.label}</dt><dd className="num">{s.value}</dd></div>
            ))}
          </dl>
        )}
        <ul className="feat__qual">{doc.qual.map((q) => <li key={q}>{q}</li>)}</ul>
        <div className="row">
          <Link to={`/appointment?doctor=${doc.id}`} className="btn"><span>Book with {doc.name.replace('Dr. ', 'Dr ')}</span><Arrow /></Link>
          <Link to={`/doctors/${doc.id}`} className="btn btn--ghost"><span>Full profile</span><Arrow /></Link>
          <span className="mono muted">OPD {doc.days.join(' · ')} · ₹{doc.fee}</span>
        </div>
      </div>
    </Reveal>
  );
}
