import { HOSPITAL } from '../data/site.js';
import { SplitHeading } from './ui.jsx';

export default function MapBlock({ index = '' }) {
  const q = encodeURIComponent(HOSPITAL.mapQuery);
  return (
    <section className="section map-block">
      <div className="wrap">
        <div className="sec-head">
          <div className="sec-head__meta"><span className="label">{index && `${index} — `}Find us</span></div>
          <SplitHeading as="h2" className="display d-l" lines={['GMS Road,', <em key="e">Dehradun.</em>]} />
        </div>
        <div className="map-block__grid">
          <div className="map-block__frame">
            <iframe
              title="Alpine Hospital on Google Maps"
              src={`https://www.google.com/maps?q=${q}&z=15&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <dl className="map-block__info">
            <div><dt className="mono muted">Address</dt><dd>{HOSPITAL.address}</dd></div>
            <div><dt className="mono muted">From ISBT</dt><dd><span className="num">4.2 km</span> · ~12 min</dd></div>
            <div><dt className="mono muted">From Railway Station</dt><dd><span className="num">3.1 km</span> · ~10 min</dd></div>
            <div><dt className="mono muted">From Jolly Grant Airport</dt><dd><span className="num">27 km</span> · ~45 min</dd></div>
            <div><dt className="mono muted">Parking</dt><dd>Free, 200 cars · Valet at main gate</dd></div>
            <a className="btn btn--ghost btn--sm" href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noreferrer"><span>Get directions</span></a>
          </dl>
        </div>
      </div>
    </section>
  );
}
