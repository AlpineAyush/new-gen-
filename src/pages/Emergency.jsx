import { Link } from 'react-router-dom';
import { EMERGENCY } from '../data/site.js';
import { PageHero, Reveal, Arrow } from '../components/ui.jsx';

const FIRST_AID = [
  ['Chest pain', 'Keep the person seated and calm. If not allergic, give 300 mg aspirin to chew. Call us — do not drive them yourself if you can avoid it.'],
  ['Stroke — think FAST', 'Face drooping, Arm weakness, Speech difficulty: Time to call. Note the time symptoms started; it decides the treatment.'],
  ['Heavy bleeding', 'Press firmly on the wound with a clean cloth. Do not remove it if soaked — add more on top. Raise the limb if possible.'],
  ['Unconscious but breathing', 'Turn them on their side (recovery position), tilt the head back, and stay with them until help arrives.'],
];

export default function Emergency() {
  return (
    <>
      <PageHero tone="is-signal" label="Feature 05 · Emergency" index="24×7 · 365 days" lines={['Call. We\u2019re', <em key="e">already moving.</em>]}
        lede="Five ambulance points across Dehradun. Call the nearest number below — every line reaches the same trauma team." />
      <section className="section--tight">
        <div className="wrap">
          <ul className="em-index">
            {EMERGENCY.map((e, i) => (
              <Reveal as="li" key={e.phone} delay={i * 60}>
                <a href={`tel:${e.phone}`}>
                  <span className="num muted">{String(i + 1).padStart(2, '0')}</span>
                  <span><b className="display d-m">{e.area}</b><small className="muted">{e.note}</small></span>
                  <span className="display d-l num em-index__p">{e.phone}</span>
                  <span className="em-index__call mono">Call <Arrow size={12} /></span>
                </a>
              </Reveal>
            ))}
          </ul>
          <div className="row" style={{ marginTop: 40 }}>
            <Link to="/services/ambulance" className="btn btn--signal"><span>Send ambulance to my location</span><Arrow /></Link>
            <Link to="/services/air-ambulance" className="btn btn--ghost"><span>Air ambulance</span><Arrow /></Link>
          </div>
        </div>
      </section>
      <section className="section section--paper2">
        <div className="wrap">
          <div className="sec-head"><div className="sec-head__meta"><span className="label">While you wait</span></div><h2 className="display d-l">First aid, <em>in plain words.</em></h2></div>
          <div className="aid">
            {FIRST_AID.map(([t, s], i) => (
              <Reveal key={t} delay={i * 60} className="aid__i"><span className="num muted">{String(i + 1).padStart(2, '0')}</span><h3 className="display d-s">{t}</h3><p>{s}</p></Reveal>
            ))}
          </div>
          <p className="muted mono" style={{ marginTop: 40, fontSize: 11.5 }}>General guidance only — always follow the instructions of the emergency team on the phone.</p>
        </div>
      </section>
    </>
  );
}
