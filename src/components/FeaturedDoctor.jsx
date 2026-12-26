import { Link } from 'react-router-dom';
import { deptName } from '../data/site.js';
import { Portrait, Arrow, Reveal } from './ui.jsx';
import TiltedCard from './bits/TiltedCard.jsx';

/** Large spotlight card for a featured doctor (top of the doctors page). */
export default function FeaturedDoctor({ doc }) {
  return (
    <Reveal as="article" className="feat">
      <Link to={`/doctors/${doc.id}`} className="feat__img feat__img--tilt" aria-label={`${doc.name}: full profile`}>
        <TiltedCard containerHeight="100%" containerWidth="100%" imageWidth="100%" imageHeight="100%" radius={28}
          rotateAmplitude={7} scaleOnHover={1.02} glare={0.25} shadow={0.35} showTooltip={false}
          flipOnClick={false} gyroscope={false} intro={false}>
          <Portrait doctor={doc} />
        </TiltedCard>
      </Link>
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
