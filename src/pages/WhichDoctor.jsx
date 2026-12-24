import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DOCTORS, EMERGENCY, deptName } from '../data/site.js';
import { PageHero, Portrait, Arrow, Btn, Reveal } from '../components/ui.jsx';
import { useLang } from '../lib/i18n.jsx';

// Symptom → department rules. `red: true` marks warning signs that need the
// emergency department, not an OPD booking. Content to be reviewed by the
// hospital's medical director before launch.
const AREAS = [
  { k: 'head', icon: '🧠', en: 'Head & brain', items: [
    { en: 'Sudden, very severe headache', hi: 'अचानक बहुत तेज़ सिरदर्द', red: true },
    { en: 'Face drooping, weakness on one side or slurred speech', hi: 'चेहरा टेढ़ा होना, एक तरफ़ कमज़ोरी या बोलने में दिक्कत', red: true },
    { en: 'Fit / seizure', hi: 'दौरा पड़ना', red: true },
    { en: 'Headaches that keep coming back', hi: 'बार-बार सिरदर्द', dept: 'neurosciences', why: 'Recurring headaches and migraine are assessed by a neurologist.' },
    { en: 'Dizziness, numbness or tingling', hi: 'चक्कर, सुन्नपन या झनझनाहट', dept: 'neurosciences', why: 'Nerve-related symptoms need a neurological examination.' },
    { en: 'Memory problems', hi: 'याददाश्त की समस्या', dept: 'neurosciences', why: 'Memory changes are evaluated by a neurologist, often with simple tests and a scan.' },
  ] },
  { k: 'chest', icon: '❤️', en: 'Chest & heart', items: [
    { en: 'Chest pain or pressure, may spread to arm or jaw', hi: 'छाती में दर्द या दबाव, जो बांह या जबड़े तक जाए', red: true },
    { en: 'Breathless even at rest', hi: 'आराम करते हुए भी सांस फूलना', red: true },
    { en: 'Racing or uneven heartbeat', hi: 'धड़कन तेज़ या अनियमित', dept: 'heart-vascular', why: 'Palpitations are checked with an ECG and, if needed, a Holter test.' },
    { en: 'Breathless on stairs or walking', hi: 'सीढ़ियां चढ़ने या चलने पर सांस फूलना', dept: 'heart-vascular', why: 'Breathlessness on effort can be an early heart sign. A cardiologist may order an echo or TMT.' },
    { en: 'High blood pressure', hi: 'हाई ब्लड प्रेशर', dept: 'heart-vascular', why: 'Uncontrolled BP needs a heart-risk check and the right medicines.' },
    { en: 'Swelling in feet or legs', hi: 'पैरों में सूजन', dept: 'heart-vascular', why: 'Leg swelling can come from the heart, veins or kidneys. A cardiologist starts the work-up.' },
  ] },
  { k: 'stomach', icon: '🫄', en: 'Stomach & digestion', items: [
    { en: 'Vomiting blood or black stools', hi: 'खून की उल्टी या काला मल', red: true },
    { en: 'Severe stomach pain that won\u2019t settle', hi: 'पेट में तेज़ दर्द जो ठीक न हो', red: true },
    { en: 'Acidity, gas or indigestion', hi: 'एसिडिटी, गैस या अपच', dept: 'internal-medicine', why: 'A physician can treat most digestive problems and refer you if a scope is needed.' },
    { en: 'Loose motions or constipation', hi: 'दस्त या कब्ज़', dept: 'internal-medicine', why: 'Usually managed by a physician, with stool or blood tests if needed.' },
    { en: 'Yellow eyes or skin', hi: 'आंखें या त्वचा पीली होना', dept: 'internal-medicine', why: 'Jaundice needs liver tests. Start with a physician the same week.' },
  ] },
  { k: 'bone', icon: '🦴', en: 'Bones, joints & back', items: [
    { en: 'Possible broken bone after a fall or accident', hi: 'गिरने या दुर्घटना के बाद हड्डी टूटने का शक', red: true },
    { en: 'Knee or hip pain', hi: 'घुटने या कूल्हे में दर्द', dept: 'bone-joint', why: 'An orthopaedic surgeon checks the joint, usually with an X-ray first.' },
    { en: 'Back or neck pain', hi: 'कमर या गर्दन में दर्द', dept: 'bone-joint', why: 'Our spine specialists sit in Bone & Joint.' },
    { en: 'Sports injury or sprain', hi: 'खेल में चोट या मोच', dept: 'bone-joint', why: 'Sports injuries are treated by orthopaedics and physiotherapy together.' },
    { en: 'Joint pain with swelling in many joints', hi: 'कई जोड़ों में दर्द और सूजन', dept: 'internal-medicine', why: 'Pain in many joints may be arthritis of the immune kind. A physician runs the blood tests first.' },
  ] },
  { k: 'urine', icon: '💧', en: 'Urine & kidney', items: [
    { en: 'Unable to pass urine at all', hi: 'पेशाब बिल्कुल न आना', red: true },
    { en: 'Burning while passing urine', hi: 'पेशाब में जलन', dept: 'urology', why: 'Often an infection. A urine test confirms it.' },
    { en: 'Pain in the side or kidney stone', hi: 'बगल में दर्द या पथरी', dept: 'urology', why: 'Stones are treated by urologists, many without open surgery.' },
    { en: 'Waking up at night to pass urine', hi: 'रात में बार-बार पेशाब के लिए उठना', dept: 'urology', why: 'In men over 50 this is often the prostate. A urologist can check it simply.' },
    { en: 'Blood in urine', hi: 'पेशाब में खून', dept: 'urology', why: 'Blood in urine always needs a urologist\u2019s check, even if it stops.' },
  ] },
  { k: 'body', icon: '🌡️', en: 'Whole body / fever', items: [
    { en: 'Fever with rash, bleeding gums or drowsiness', hi: 'बुखार के साथ दाने, मसूड़ों से खून या बेहोशी जैसी हालत', red: true },
    { en: 'Fever for a few days', hi: 'कुछ दिनों से बुखार', dept: 'internal-medicine', why: 'A physician checks for dengue, typhoid and other infections common in the season.' },
    { en: 'Diabetes or thyroid not in control', hi: 'डायबिटीज़ या थायराइड कंट्रोल में नहीं', dept: 'internal-medicine', why: 'Our physicians run the diabetes and thyroid clinics.' },
    { en: 'Always tired, weak or low', hi: 'हमेशा थकान या कमज़ोरी', dept: 'internal-medicine', why: 'Common causes are anaemia, thyroid and vitamin deficiency, which a physician tests for.' },
    { en: 'Cough for more than 3 weeks', hi: '3 हफ़्ते से ज़्यादा खांसी', dept: 'internal-medicine', why: 'A long cough needs a chest X-ray and a TB check.' },
  ] },
  { k: 'women', icon: '🤰', en: 'Women\u2019s health & pregnancy', items: [
    { en: 'Bleeding or severe pain in pregnancy', hi: 'गर्भावस्था में खून आना या तेज़ दर्द', red: true },
    { en: 'Pregnancy check-up', hi: 'गर्भावस्था जांच', dept: 'mother-child', why: 'Our obstetricians follow you from the first scan to delivery.' },
    { en: 'Irregular or painful periods', hi: 'अनियमित या दर्दनाक माहवारी', dept: 'mother-child', why: 'A gynaecologist checks for PCOS, thyroid and other causes.' },
    { en: 'Lump in the breast', hi: 'स्तन में गांठ', dept: 'cancer-care', why: 'Most breast lumps are not cancer, but each one should be checked by a breast specialist.' },
  ] },
  { k: 'lump', icon: '🔍', en: 'Lump, weight loss or long illness', items: [
    { en: 'A lump anywhere that is growing', hi: 'कहीं भी बढ़ती हुई गांठ', dept: 'cancer-care', why: 'A growing lump should be examined, and often biopsied, by a specialist.' },
    { en: 'Losing weight without trying', hi: 'बिना कोशिश के वज़न घटना', dept: 'internal-medicine', why: 'A physician looks for the cause first: thyroid, diabetes, infection or other conditions.' },
    { en: 'A wound or ulcer that won\u2019t heal', hi: 'घाव या छाला जो भरता नहीं', dept: 'cancer-care', why: 'A non-healing ulcer, especially in the mouth, needs a specialist\u2019s look.' },
    { en: 'Second opinion on a cancer diagnosis', hi: 'कैंसर निदान पर दूसरी राय', dept: 'cancer-care', why: 'Our tumour board reviews your reports and gives a written plan.' },
  ] },
];

const AREA_HI = {
  head: 'सिर और दिमाग', chest: 'छाती और दिल', stomach: 'पेट और पाचन', bone: 'हड्डी, जोड़ और कमर',
  urine: 'पेशाब और किडनी', body: 'पूरा शरीर / बुखार', women: 'महिला स्वास्थ्य और गर्भावस्था', lump: 'गांठ, वज़न घटना या लंबी बीमारी',
};

export default function WhichDoctor() {
  const { lang, t } = useLang();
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
