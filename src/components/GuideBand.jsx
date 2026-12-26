import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EMERGENCY } from '../data/site.js';
import { Arrow } from './ui.jsx';

/* Home page band for the talking symptom guide. Nothing is sent to the AI from here:
   the words are handed to /which-doctor, where the patient agrees to the notice first. */

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

const T = {
  en: {
    label: 'New · Symptom guide (beta)', h1: 'Not sure what\u2019s wrong?', h2: 'Just tell us.',
    lede: 'Speak or type in English or Hindi. Our guide asks a few simple questions, then tells you which doctor to see and how soon.',
    ph: 'Describe how you feel…', listening: 'Listening… speak now', ask: 'Ask the guide', mic: 'Speak your symptoms', stop: 'Stop listening',
    try: 'Try', notice: 'Guidance, not a diagnosis. Always consult a doctor. Emergency?',
    samples: ['Knee hurts on stairs', 'बुखार और बदन दर्द', 'Child has a cough', 'Back pain for a week'],
    demo: [
      { me: 'My knee hurts when I climb stairs', ai: 'How long has it hurt, and is it swollen?', dept: null },
      { me: '3 weeks, a little swollen', ai: 'Best seen by a bone & joint specialist in the next few days.', dept: 'Bone & Joint', when: 'In a few days' },
      { me: 'मुझे 4 दिन से बुखार है', ai: 'इंटरनल मेडिसिन में डॉक्टर को दिखाएं। तब तक आराम करें और पानी पिएं।', dept: 'Internal Medicine', when: 'जल्द' },
    ],
    noVoice: 'Voice isn\u2019t supported in this browser. Please type instead.',
    you: 'You', guide: 'Guide', step: ['Describe', 'Answer a few questions', 'Get the right doctor'],
  },
  hi: {
    label: 'नया · लक्षण गाइड (बीटा)', h1: 'समझ नहीं आ रहा क्या हुआ है?', h2: 'बस हमें बताइए।',
    lede: 'हिंदी या अंग्रेज़ी में बोलिए या लिखिए। गाइड कुछ आसान सवाल पूछेगा, फिर बताएगा किस डॉक्टर को और कितनी जल्दी दिखाना है।',
    ph: 'बताइए आपको कैसा लग रहा है…', listening: 'सुन रहे हैं… अब बोलिए', ask: 'गाइड से पूछें', mic: 'बोलकर बताएं', stop: 'सुनना बंद करें',
    try: 'उदाहरण', notice: 'यह सलाह है, निदान नहीं। हमेशा डॉक्टर से मिलें। इमरजेंसी?',
    samples: ['घुटने में दर्द', 'बुखार और बदन दर्द', 'बच्चे को खांसी', 'एक हफ़्ते से कमर दर्द'],
    demo: [
      { me: 'सीढ़ियां चढ़ते समय घुटने में दर्द होता है', ai: 'कब से दर्द है, और क्या सूजन है?', dept: null },
      { me: '3 हफ़्ते से, थोड़ी सूजन है', ai: 'अगले कुछ दिनों में हड्डी व जोड़ विशेषज्ञ को दिखाएं।', dept: 'Bone & Joint', when: 'कुछ दिनों में' },
      { me: 'Fever for 4 days and body ache', ai: 'Please see a doctor in Internal Medicine. Rest and drink fluids meanwhile.', dept: 'Internal Medicine', when: 'Soon' },
    ],
    noVoice: 'इस ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है। कृपया टाइप करें।',
    you: 'आप', guide: 'गाइड', step: ['बताइए', 'कुछ सवालों के जवाब दें', 'सही डॉक्टर पाएं'],
  },
};

export default function GuideBand({ lang = 'en' }) {
  const t = T[lang] ?? T.en;
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState('');
  const [step, setStep] = useState(0);
  const rec = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setStep((s) => (s + 1) % t.demo.length), 3800);
    return () => clearInterval(id);
  }, [t.demo.length]);
  useEffect(() => () => rec.current?.abort?.(), []);

  const go = (words) => {
    const q = (words ?? text).trim();
    nav(q ? `/which-doctor?q=${encodeURIComponent(q.slice(0, 600))}#guide` : '/which-doctor#guide');
  };

  function toggleMic() {
    if (!SR) return setErr(t.noVoice);
    if (listening) return rec.current?.stop();
    setErr('');
    const r = new SR();
    r.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = true;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setText((finalText + interim).trim());
    };
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setErr(t.noVoice); };
    r.onend = () => { setListening(false); if (finalText.trim()) go(finalText); };
    rec.current = r;
    setListening(true);
    r.start();
  }

  const shown = t.demo.slice(0, step + 1).slice(-2);

  return (
    <section className="gb" id="guide" aria-labelledby="gb-title">
      <div className="wrap">
        <div className="gb__card">
          <div className="gb__copy">
            <span className="label">{t.label}</span>
            <h2 id="gb-title" className="display d-l">{t.h1} <em>{t.h2}</em></h2>
            <p className="gb__lede">{t.lede}</p>

            <form className={`gb__bar ${listening ? 'is-listening' : ''}`} onSubmit={(e) => { e.preventDefault(); go(); }}>
              <button type="button" className="gb__mic" onClick={toggleMic} aria-pressed={listening} aria-label={listening ? t.stop : t.mic}>
                <span className="gb__mic-ring" aria-hidden="true" />
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
              <input className="gb__in" value={text} maxLength={600} onChange={(e) => setText(e.target.value)} placeholder={listening ? t.listening : t.ph} aria-label={t.ph} />
              <button className="btn gb__go"><span>{t.ask}</span><Arrow /></button>
            </form>
            {err && <p className="gb__err" role="alert">{err}</p>}

            <div className="gb__samples">
              <span>{t.try}</span>
              {t.samples.map((s) => <button key={s} type="button" className="gb__chip" onClick={() => go(s)}>{s}</button>)}
            </div>

            <p className="gb__notice">{t.notice} <a href={`tel:${EMERGENCY[0].phone}`}>{EMERGENCY[0].phone}</a></p>
          </div>

          <div className="gb__visual" aria-hidden="true">
            <div className="gb__orb">
              <span className="gb__ring gb__ring--1" /><span className="gb__ring gb__ring--2" /><span className="gb__ring gb__ring--3" />
              <div className="gb__wave">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</div>
            </div>
            <div className="gb__chat">
              {shown.map((d) => (
                <div className="gb__turn" key={d.me}>
                  <p className="gb__b gb__b--me"><small>{t.you}</small>{d.me}</p>
                  <p className="gb__b gb__b--ai"><small>{t.guide}</small>{d.ai}
                    {d.dept && <span className="gb__tag">→ {d.dept} · {d.when}</span>}
                  </p>
                </div>
              ))}
            </div>
            <ol className="gb__steps">{t.step.map((s, i) => <li key={s}><b>{i + 1}</b>{s}</li>)}</ol>
          </div>
        </div>
      </div>
    </section>
  );
}
