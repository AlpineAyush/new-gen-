import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DOCTORS, EMERGENCY, deptName } from '../data/site.js';
import { PageHero, Portrait, Arrow, Btn, Reveal } from '../components/ui.jsx';
import { useLang } from '../lib/i18n.jsx';
import { AREAS, AREA_HI } from '../data/symptoms.js';
import SymptomChat from '../components/SymptomChat.jsx';

export default function WhichDoctor() {
  const { lang, t } = useLang();
  const initialQ = new URLSearchParams(useLocation().search).get('q')?.slice(0, 600) || '';
  const L = (o) => (lang === 'hi' && o.hi) || o.en;
  const [who, setWho] = useState('adult');
  const [area, setArea] = useState(null);
  const [sym, setSym] = useState(null);
  const [dur, setDur] = useState(null);

  const A = AREAS.find((a) => a.k === area);
  const S = A?.items[sym];
  // children see paediatrics for everything except cancer and injuries
  const dept = S && !S.red ? (who === 'child' && !['cancer-care', 'bone-joint'].includes(S.dept) ? 'mother-child' : S.dept) : null;
  const docs = dept ? DOCTORS.filter((d) => d.dept === dept).slice(0, 3) : [];
  const reset = () => { setArea(null); setSym(null); setDur(null); };

  return (
    <>
      <PageHero label={t('Symptom guide')} index="3 steps · 30 seconds" lines={[t('Which doctor'), <em key="e">{t('should I see?')}</em>]}
        lede={t('Pick what\u2019s bothering you. We\u2019ll suggest the right department and the doctors available. This is guidance, not a diagnosis.')} />
      <section className="section--tight">
        <div className="wrap"><SymptomChat lang={lang} initial={initialQ} /></div>
      </section>
      <section className="section--tight">
        <div className="wrap sym">
          <div className="sym__q">
            <div className="sym__step">
              <span className="label">01 · {t('Who is it for?')}</span>
              <div className="row">
                {[['adult', 'Adult'], ['child', 'Child (under 14)'], ['pregnant', 'Pregnant']].map(([k, l]) => (
                  <button key={k} type="button" className="chip" aria-pressed={who === k} onClick={() => { setWho(k); if (k === 'pregnant') { setArea('women'); setSym(null); } }}>{t(l)}</button>
                ))}
              </div>
            </div>

            <div className="sym__step">
              <span className="label">02 · {t('Where is the problem?')}</span>
              <div className="sym__grid">
                {AREAS.map((a) => (
                  <button key={a.k} type="button" className="sym__opt" aria-pressed={area === a.k} onClick={() => { setArea(a.k); setSym(null); setDur(null); }}>
                    <i aria-hidden="true">{a.icon}</i>{lang === 'hi' ? AREA_HI[a.k] : a.en}
                  </button>
                ))}
              </div>
            </div>

            {A && (
              <Reveal className="sym__step" key={area}>
                <span className="label">03 · {t('What are you feeling?')}</span>
                <div className="sym__grid">
                  {A.items.map((s, i) => (
                    <button key={s.en} type="button" className="sym__opt" aria-pressed={sym === i} onClick={() => setSym(i)}>{L(s)}</button>
                  ))}
                </div>
              </Reveal>
            )}

            {S && !S.red && (
              <Reveal className="sym__step">
                <span className="label">04 · {t('How long has it been?')}</span>
                <div className="row">
                  {['Today', 'A few days', 'Weeks or longer'].map((d) => (
                    <button key={d} type="button" className="chip" aria-pressed={dur === d} onClick={() => setDur(d)}>{t(d)}</button>
                  ))}
                </div>
              </Reveal>
            )}
          </div>

          <aside className={`sym__res ${S?.red ? 'is-red' : ''}`} aria-live="polite">
            {!S && <p className="sym__empty">{lang === 'hi' ? 'बाईं ओर से चुनें, सुझाव यहां दिखेगा।' : 'Choose on the left and your suggestion appears here.'}</p>}

            {S?.red && (
              <>
                <span className="label">⚠ {t('Emergency')}</span>
                <p className="display d-s">{t('This could be an emergency.')}</p>
                <p>{t('Don\u2019t wait for an appointment. Call now or go to the nearest emergency department.')}</p>
                <a href={`tel:${EMERGENCY[0].phone}`} className="btn btn--signal btn--block"><span>{t('Call')} {EMERGENCY[0].phone}</span><Arrow /></a>
                <Link to="/emergency" className="link-u">{lang === 'hi' ? 'सभी इमरजेंसी नंबर' : 'All emergency numbers'}</Link>
              </>
            )}

            {dept && (
              <>
                <span className="label">{t('We suggest')}</span>
                <p className="display d-s">{t(deptName(dept))}</p>
                {who === 'child' && dept === 'mother-child' && <p className="muted">{lang === 'hi' ? 'बच्चों के लिए पहले शिशु रोग विशेषज्ञ (पीडियाट्रिशियन) को दिखाएं।' : 'For children, a paediatrician is the right first stop.'}</p>}
                {!(who === 'child' && dept === 'mother-child') && <p className="muted"><b>{t('Why')}:</b> {S.why}</p>}
                {dur === 'Weeks or longer' && <p className="notice">{lang === 'hi' ? 'पुरानी समस्या के लिए अपनी पिछली रिपोर्ट और दवाइयां साथ लाएं।' : 'For a long-standing problem, bring your old reports and medicines to the visit.'}</p>}
                {dur === 'Today' && <p className="notice">{lang === 'hi' ? 'अगर तकलीफ़ अचानक बढ़ जाए तो इमरजेंसी में आएं।' : 'If it suddenly gets worse, come to the emergency department.'}</p>}
                <span className="label" style={{ marginTop: 6 }}>{t('Doctors available')}</span>
                {docs.map((d) => (
                  <Link key={d.id} to={`/appointment?doctor=${d.id}`} className="doc-mini">
                    <Portrait doctor={d} />
                    <span><b>{d.name}</b><span>{d.years} yrs · OPD {d.days.slice(0, 3).join(', ')}…</span></span>
                  </Link>
                ))}
                <Btn to={`/appointment?doctor=${docs[0]?.id ?? ''}${who === 'adult' || who === 'pregnant' ? '' : '&for=other'}`} block>{t('Book appointment')}</Btn>
              </>
            )}

            {S && <button type="button" className="link-u" style={{ alignSelf: 'flex-start' }} onClick={reset}>{t('Start over')}</button>}
          </aside>
        </div>
      </section>
    </>
  );
}
