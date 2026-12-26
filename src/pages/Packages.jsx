import { useState } from 'react';
import { PACKAGES } from '../data/site.js';
import { PageHero, Reveal, Btn } from '../components/ui.jsx';
import SpotlightCard from '../components/bits/SpotlightCard.jsx';

export default function Packages() {
  const [home, setHome] = useState(false);
  return (
    <>
      <PageHero label="Preventive health" index={`${PACKAGES.length} packages`} lines={['Health', <em key="e">checkups.</em>]}
        lede="Done in one morning, results by evening, reviewed with a doctor. Add home sample collection for blood tests.">
        <label className="row toggle"><input type="checkbox" checked={home} onChange={(e) => setHome(e.target.checked)} /><span>Sample collection at home (+₹0)</span></label>
      </PageHero>
      <section className="section--tight">
        <div className="wrap pk-grid">
          {PACKAGES.map((p, i) => (
            <Reveal key={p.name} delay={i * 70} className={`pk-card-wrap`}>
              <SpotlightCard theme={i === 1 ? 'dark' : 'light'} spotlightColor={i === 1 ? '#7ee2cf' : '#2bb3a0'} intensity={i === 1 ? 0.18 : 0.5} className={`pk-card ${i === 1 ? 'is-feature' : ''}`}>
              <div className="row between"><span className="mono muted">{p.for}</span>{i === 1 && <span className="mono pk-card__tag">Most booked</span>}</div>
              <h2 className="display d-l">{p.name}</h2>
              <p className="display d-m num">₹{p.price.toLocaleString('en-IN')}</p>
              <p className="mono muted">{p.tests} parameters{home && ' · home collection'}</p>
              <ul className="rows">{p.items.map((it) => <li key={it}>{it}</li>)}</ul>
              <Btn to={home ? '/services/blood-test-at-home' : '/appointment?dept=internal-medicine'} variant={i === 1 ? 'light' : ''} block>Book {p.name}</Btn>
            </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
