import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DOCTORS, DEPARTMENTS, deptName } from '../data/site.js';
import { PageHero } from '../components/ui.jsx';
import { DoctorCard } from './DepartmentDetail.jsx';
import FeaturedDoctor from '../components/FeaturedDoctor.jsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Doctors() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [dept, setDept] = useState(params.get('dept') ?? 'all');
  const [day, setDay] = useState('any');
  const [lang, setLang] = useState('any');
  const [sort, setSort] = useState('exp');

  const langs = [...new Set(DOCTORS.flatMap((d) => d.langs))];

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return DOCTORS.filter((d) => {
      const dep = DEPARTMENTS.find((x) => x.slug === d.dept);
      const hay = [d.name, d.title, dep.name, ...dep.conditions, ...dep.procedures].join(' ').toLowerCase();
      return (!term || term.split(/\s+/).every((t) => hay.includes(t)))
        && (dept === 'all' || d.dept === dept)
        && (day === 'any' || d.days.includes(day))
        && (lang === 'any' || d.langs.includes(lang));
    }).sort((a, b) => (!!b.featured - !!a.featured) || (sort === 'exp' ? b.years - a.years : sort === 'fee' ? a.fee - b.fee : a.name.localeCompare(b.name)));
  }, [q, dept, day, lang, sort]);
  // featured doctor gets the big spotlight card; the grid shows everyone else
  const spotlight = list.find((d) => d.featured);
  const rest = list.filter((d) => d !== spotlight);

  return (
    <>
      <PageHero label="Feature 07 · Doctors available" index={`${DOCTORS.length} specialists`} lines={['Find your', <em key="e">doctor.</em>]}
        lede="Search by name, speciality — or just the problem. “Knee pain” works. So does “stone”." />
      <section className="section--tight">
        <div className="wrap">
          <div className="filters">
            <input className="input filters__q" placeholder="Search doctor, speciality or condition…" value={q}
              onChange={(e) => { setQ(e.target.value); setParams(e.target.value ? { q: e.target.value } : {}, { replace: true }); }} aria-label="Search doctors" />
            <div className="filters__row">
              <div className="row">
                <button className="chip" aria-pressed={dept === 'all'} onClick={() => setDept('all')}>All</button>
                {DEPARTMENTS.map((d) => <button key={d.slug} className="chip" aria-pressed={dept === d.slug} onClick={() => setDept(d.slug)}>{d.name}</button>)}
              </div>
              <div className="filters__selects">
                <label className="field"><span>OPD day</span><select className="input" value={day} onChange={(e) => setDay(e.target.value)}><option value="any">Any day</option>{DAYS.map((x) => <option key={x}>{x}</option>)}</select></label>
                <label className="field"><span>Language</span><select className="input" value={lang} onChange={(e) => setLang(e.target.value)}><option value="any">Any</option>{langs.map((x) => <option key={x}>{x}</option>)}</select></label>
                <label className="field"><span>Sort</span><select className="input" value={sort} onChange={(e) => setSort(e.target.value)}><option value="exp">Most experienced</option><option value="fee">Lowest fee</option><option value="name">A–Z</option></select></label>
              </div>
            </div>
          </div>
          <p className="mono muted" style={{ margin: '32px 0 24px' }}>{list.length} result{list.length !== 1 && 's'}</p>
          {list.length ? (
            <>
              {spotlight && <FeaturedDoctor doc={spotlight} />}
              <div className="doc-grid">{rest.map((d) => <DoctorCard key={d.id} doc={d} showDept={deptName(d.dept)} />)}</div>
            </>
          ) : (
            <p className="display d-m muted" style={{ padding: '60px 0' }}>No match. Try a broader term — or <em>request a call back</em> and we'll find the right doctor.</p>
          )}
        </div>
      </section>
    </>
  );
}
