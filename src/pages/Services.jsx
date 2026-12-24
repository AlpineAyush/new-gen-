import { Link } from 'react-router-dom';
import { SERVICES, img } from '../data/site.js';
import { PageHero, Reveal, Arrow } from '../components/ui.jsx';

export default function Services() {
  return (
    <>
      <PageHero label="Feature 01 · Services" index={`${SERVICES.length} services`} lines={['Care that', <em key="e">travels.</em>]}
        lede="Ambulances on the road, nurses at the bedside, phlebotomists at the door. Pick what you need." />
      <section className="section--tight">
        <div className="wrap">
          <ul className="svc-index">
            {SERVICES.map((s, i) => (
              <Reveal as="li" key={s.slug} delay={i * 50}>
                <Link to={`/services/${s.slug}`}>
                  <span className="svc-index__thumb"><img src={img(s.image, 400, 300)} alt="" loading="lazy" /></span>
                  <span className="num muted">{s.no}</span>
                  <h2 className="display d-m">{s.title}</h2>
                  <p className="muted">{s.short}</p>
                  <span className="svc-index__cta mono">{s.cta} <Arrow size={12} /></span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
