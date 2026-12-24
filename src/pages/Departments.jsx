import { Link } from 'react-router-dom';
import { DEPARTMENTS, DOCTORS, img } from '../data/site.js';
import { PageHero, Reveal, Arrow } from '../components/ui.jsx';

export default function Departments() {
  return (
    <>
      <PageHero label="Feature 06 · Treatments available" index={`${DEPARTMENTS.length} centres`} lines={['What we', <em key="e">treat.</em>]}
        lede="Each centre runs its own OPD, ICU protocols and tumour or case board — and shares one patient record with every other." />
      <section className="section--tight">
        <div className="wrap">
          <ul className="dept-index">
            {DEPARTMENTS.map((d, i) => (
              <Reveal as="li" key={d.slug} delay={i * 40}>
                <Link to={`/treatments/${d.slug}`}>
                  <span className="num muted">{String(i + 1).padStart(2, '0')}</span>
                  <h2 className="display d-l">{d.name}</h2>
                  <img className="dept-index__float" src={img(d.image, 480, 360)} alt="" loading="lazy" />
                  <div className="dept-index__r">
                    <p className="muted">{d.short}</p>
                    <p className="mono">{DOCTORS.filter((x) => x.dept === d.slug).length} doctors · {d.procedures.length}+ procedures <Arrow size={12} /></p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
