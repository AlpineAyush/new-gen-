import { HOSPITAL } from '../data/site.js';
import { PageHero } from '../components/ui.jsx';
import CallbackForm from '../components/CallbackForm.jsx';
import MapBlock from '../components/MapBlock.jsx';

export default function Contact() {
  return (
    <>
      <PageHero label="Feature 04 & 09 · Contact, call back, map" lines={['Talk to', <em key="e">a person.</em>]}
        lede={`Front desk ${HOSPITAL.phone} · ${HOSPITAL.email}. Or leave your number and we'll call.`} />
      <section className="section--tight">
        <div className="wrap two-col">
          <div><span className="label">Request a call back</span><h2 className="display d-m" style={{ marginTop: 20 }}>Within 30 minutes, <em>8 AM – 10 PM.</em></h2></div>
          <div className="panel"><CallbackForm /></div>
        </div>
      </section>
      <MapBlock />
    </>
  );
}
