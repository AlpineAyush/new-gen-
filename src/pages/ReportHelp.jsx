import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DOCTORS, EMERGENCY, deptName } from '../data/site.js';
import { DEMO, request, uploadReport } from '../lib/authApi.js';
import { useLang } from '../lib/i18n.jsx';
import { Portrait, Arrow } from '../components/ui.jsx';

/* Understand your report: a patient uploads a photo or PDF of a medical report; the AI explains it
   in plain words, flags values outside the usual range, and suggests the right specialist. It never
   diagnoses or prescribes (server/guide.js enforces this). The file is sent once and not stored. */

const MAX_MB = 8;

const T = {
  en: {
    tag: 'Report helper · Beta', title: 'Understand your report',
    sub: 'Upload a photo or PDF of a medical report — a blood test, a scan, a biopsy or a doctor\u2019s note. We\u2019ll explain it in simple words and point you to the right specialist.',
    notice: 'This gives general information, not a diagnosis or treatment, and can be wrong. Always confirm with a doctor. In an emergency, call',
    privacy: 'Your report is sent to an AI service to explain it, and is not saved by the hospital.',
    agree: 'I understand, and I agree to send this report to an AI service for an explanation.',
    drop: 'Tap to choose, or drop a file here', formats: 'JPG, PNG, WebP or PDF · up to 8 MB',
    change: 'Choose a different file', noteLabel: 'Anything to add? (optional)', notePlaceholder: 'e.g. I\u2019ve had a fever for 3 days, this is for my mother',
    submit: 'Explain my report', reading: 'Reading your report\u2026', another: 'Upload another report',
    off: 'The report helper isn\u2019t switched on yet. Please bring your report to the hospital, or use the symptom guide.',
    tooBig: 'That file is larger than 8 MB. Please upload a smaller photo or PDF.',
    badType: 'Please choose a photo (JPG, PNG or WebP) or a PDF.',
    errGeneric: 'Something went wrong. Please try again.',
    reportType: 'Report', whatItMeans: 'What it means', suggest: 'Who to see', steps: 'What to do next',
    doctors: 'Doctors you can book', book: 'Book appointment', unreadable: 'We couldn\u2019t read a report in that file. Please upload a clearer photo or a PDF.',
    disclaimer: 'This is general information from an AI, not a diagnosis. Only a doctor who examines you and your full report can confirm what it means.',
    urg: { emergency: 'Emergency: call now', today: 'See a doctor today', soon: 'See a doctor in the next few days', routine: 'Book a regular visit' },
    flags: { high: 'High', low: 'Low', abnormal: 'Outside usual range', normal: 'Within usual range', unclear: 'Couldn\u2019t read clearly' },
    call: 'Call', allNumbers: 'All emergency numbers', helpline: 'Mental health helpline (free, 24\u00d77)',
  },
  hi: {
    tag: 'रिपोर्ट सहायक · बीटा', title: 'अपनी रिपोर्ट समझें',
    sub: 'किसी मेडिकल रिपोर्ट की फ़ोटो या PDF अपलोड करें — ब्लड टेस्ट, स्कैन, बायोप्सी या डॉक्टर की पर्ची। हम इसे आसान शब्दों में समझाएंगे और सही विशेषज्ञ बताएंगे।',
    notice: 'यह सामान्य जानकारी देता है, निदान या इलाज नहीं, और गलत भी हो सकता है। हमेशा डॉक्टर से पुष्टि करें। इमरजेंसी में कॉल करें',
    privacy: 'आपकी रिपोर्ट समझाने के लिए एक AI सेवा को भेजी जाती है, और अस्पताल इसे सेव नहीं करता।',
    agree: 'मैं समझता/समझती हूं, और इस रिपोर्ट को समझने के लिए AI सेवा को भेजने के लिए सहमत हूं।',
    drop: 'चुनने के लिए टैप करें, या फ़ाइल यहां छोड़ें', formats: 'JPG, PNG, WebP या PDF · 8 MB तक',
    change: 'दूसरी फ़ाइल चुनें', noteLabel: 'कुछ और बताना है? (वैकल्पिक)', notePlaceholder: 'जैसे: 3 दिन से बुखार है, यह मेरी मां के लिए है',
    submit: 'मेरी रिपोर्ट समझाएं', reading: 'आपकी रिपोर्ट पढ़ रहे हैं\u2026', another: 'दूसरी रिपोर्ट अपलोड करें',
    off: 'रिपोर्ट सहायक अभी चालू नहीं है। कृपया रिपोर्ट अस्पताल लाएं, या लक्षण गाइड का उपयोग करें।',
    tooBig: 'यह फ़ाइल 8 MB से बड़ी है। कृपया छोटी फ़ोटो या PDF अपलोड करें।',
    badType: 'कृपया फ़ोटो (JPG, PNG या WebP) या PDF चुनें।',
    errGeneric: 'कुछ गड़बड़ हुई। कृपया फिर से कोशिश करें।',
    reportType: 'रिपोर्ट', whatItMeans: 'इसका मतलब', suggest: 'किससे मिलें', steps: 'आगे क्या करें',
    doctors: 'डॉक्टर जिनसे मिल सकते हैं', book: 'अपॉइंटमेंट बुक करें', unreadable: 'हम उस फ़ाइल में रिपोर्ट नहीं पढ़ पाए। कृपया साफ़ फ़ोटो या PDF अपलोड करें।',
    disclaimer: 'यह AI से मिली सामान्य जानकारी है, निदान नहीं। केवल जांच करने वाला डॉक्टर ही बता सकता है कि इसका असल मतलब क्या है।',
    urg: { emergency: 'इमरजेंसी: अभी कॉल करें', today: 'आज ही डॉक्टर को दिखाएं', soon: 'अगले कुछ दिनों में डॉक्टर को दिखाएं', routine: 'सामान्य अपॉइंटमेंट बुक करें' },
    flags: { high: 'ज़्यादा', low: 'कम', abnormal: 'सामान्य से बाहर', normal: 'सामान्य सीमा में', unclear: 'साफ़ नहीं पढ़ा' },
    call: 'कॉल करें', allNumbers: 'सभी इमरजेंसी नंबर', helpline: 'मानसिक स्वास्थ्य हेल्पलाइन (मुफ़्त, 24\u00d77)',
  },
};

const fmtSize = (b) => (b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);

export default function ReportHelp() {
  const { lang } = useLang();
  const t = T[lang] ?? T.en;
  const [status, setStatus] = useState(DEMO ? 'off' : 'checking');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [note, setNote] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (DEMO) return;
    request('GET', '/guide/status').then((s) => setStatus(s.ready ? 'ready' : 'off')).catch(() => setStatus('off'));
  }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(f) {
    setErr('');
    if (!f) return;
    const okType = /^image\/(jpeg|png|webp)$/.test(f.type) || f.type === 'application/pdf';
    if (!okType) { setErr(t.badType); return; }
    if (f.size > MAX_MB * 1024 * 1024) { setErr(t.tooBig); return; }
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : '');
    setRes(null);
  }

  async function submit() {
    if (!file || busy || !agreed) return;
    setBusy(true); setErr('');
    try {
      const r = await uploadReport(file, { lang, note: note.trim() });
      setRes(r.answer);
    } catch (e) {
      if (e.status === 503 && /switched on|not available/i.test(e.message)) setStatus('off');
      setErr(e.message || t.errGeneric);
    } finally { setBusy(false); }
  }

  function reset() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null); setPreview(''); setNote(''); setRes(null); setErr('');
  }

  return (
    <div className="wrap rh">
      <header className="rh__head">
        <span className="label">{t.tag}</span>
        <h1 className="display">{t.title}</h1>
        <p className="muted">{t.sub}</p>
      </header>

      <p className="sc__notice" role="note">{t.notice} <a href={`tel:${EMERGENCY[0].phone}`}>{EMERGENCY[0].phone}</a>.</p>

      {status === 'off' && <p className="sc__off">{t.off}</p>}

      {status === 'ready' && !res && (
        <div className="rh__form">
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden
            onChange={(e) => pick(e.target.files?.[0])} />
          <button type="button"
            className={`rh__drop ${drag ? 'is-drag' : ''} ${file ? 'has-file' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
          >
            {file ? (
              <span className="rh__file">
                {preview
                  ? <img src={preview} alt="" className="rh__thumb" />
                  : <span className="rh__pdf" aria-hidden="true">PDF</span>}
                <span className="rh__fileinfo"><b>{file.name}</b><span>{fmtSize(file.size)} · {t.change}</span></span>
              </span>
            ) : (
              <span className="rh__prompt">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 16V5m0 0L8 9m4-4 4 4M5 19h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <b>{t.drop}</b><span>{t.formats}</span>
              </span>
            )}
          </button>

          <label className="rh__note">
            <span className="label">{t.noteLabel}</span>
            <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.notePlaceholder} />
          </label>

          <p className="rh__privacy">{t.privacy}</p>
          <label className="row sc__agree">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>{t.agree}</span>
          </label>

          {err && <p className="sc__err" role="alert">{err}</p>}

          <button className="btn" disabled={!file || !agreed || busy} onClick={submit}>
            <span>{busy ? t.reading : t.submit}</span>{!busy && <Arrow />}
          </button>
          {busy && <p className="rh__busy"><span className="sc__typing"><span /><span /><span /></span> {t.reading}</p>}
        </div>
      )}

      {res && <Result a={res} t={t} onReset={reset} />}
    </div>
  );
}

function Result({ a, t, onReset }) {
  if (a.urgency === 'emergency') {
    return (
      <div className="rh__result">
        <div className="sc__msg sc__msg--ai sc__emg">
          <b>⚠ {t.urg.emergency}</b>
          <p>{a.reply}</p>
          <a href={`tel:${EMERGENCY[0].phone}`} className="btn btn--signal"><span>{t.call} {EMERGENCY[0].phone}</span><Arrow /></a>
          {a.helpline && <a href={`tel:${a.helpline}`} className="btn btn--ghost"><span>{t.helpline}: {a.helpline}</span></a>}
          <Link to="/emergency" className="link-u">{t.allNumbers}</Link>
        </div>
        <button type="button" className="link-u rh__again" onClick={onReset}>{t.another}</button>
      </div>
    );
  }
  if (!a.readable) {
    return (
      <div className="rh__result">
        <p className="sc__off">{a.reply || t.unreadable}</p>
        <button type="button" className="btn" onClick={onReset}><span>{t.another}</span></button>
      </div>
    );
  }
  const docs = (a.departments || []).flatMap((d) => DOCTORS.filter((x) => x.dept === d && !x.paused).slice(0, 2));
  return (
    <div className="rh__result">
      {a.reportType && <span className="rh__type">{t.reportType}: {a.reportType}</span>}
      <p className="rh__reply">{a.reply}</p>
      {a.urgency !== 'unknown' && <span className={`sc__urg sc__urg--${a.urgency}`}>{t.urg[a.urgency]}</span>}

      {a.findings?.length > 0 && (
        <div className="rh__block">
          <span className="label">{t.whatItMeans}</span>
          <ul className="rh__finds">
            {a.findings.map((f, i) => (
              <li key={i} className={`rh__find rh__find--${f.flag}`}>
                <span className="rh__dot" aria-hidden="true" />
                <span className="rh__ftext"><b>{f.label}</b>{f.detail && <span> — {f.detail}</span>}</span>
                <span className="rh__flag">{t.flags[f.flag] ?? f.flag}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.nextSteps?.length > 0 && (
        <div className="rh__block"><span className="label">{t.steps}</span><ul className="rh__steps">{a.nextSteps.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
      )}

      {a.departments?.length > 0 && (
        <div className="rh__block"><span className="label">{t.suggest}</span><p className="display d-s">{a.departments.map(deptName).join(' · ')}</p></div>
      )}

      {docs.length > 0 && (
        <div className="sc__docs">
          <span className="label">{t.doctors}</span>
          {docs.map((d) => (
            <Link key={d.id} to={`/appointment?doctor=${d.id}`} className="doc-mini">
              <Portrait doctor={d} />
              <span><b>{d.name}</b><span>{deptName(d.dept)} · {d.years} yrs</span></span>
            </Link>
          ))}
          <Link to={`/appointment?doctor=${docs[0].id}`} className="btn btn--block"><span>{t.book}</span><Arrow /></Link>
        </div>
      )}

      <p className="rh__disc">{t.disclaimer}</p>
      <button type="button" className="link-u rh__again" onClick={onReset}>{t.another}</button>
    </div>
  );
}
