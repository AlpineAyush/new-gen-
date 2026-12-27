import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DOCTORS, EMERGENCY, deptName } from '../data/site.js';
import { DEMO, request } from '../lib/authApi.js';
import { Portrait, Arrow } from './ui.jsx';

/* Talking symptom guide (beta). Voice uses the browser's own speech recognition and voice,
   which are free. The answer comes from server/guide.js, which checks emergency words itself
   before it asks the AI. Nothing is saved: the conversation lives only in this page. */

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

const T = {
  en: {
    title: 'Tell us what\u2019s wrong', sub: 'Speak or type, in English or Hindi. The guide asks a few questions, then suggests the right department.',
    beta: 'Beta', notice: 'This guide gives general information, not a diagnosis or treatment. It can be wrong. Always consult a doctor. In an emergency, call',
    agree: 'I understand. My words are sent to an AI service to get an answer, and are not saved by the hospital.',
    start: 'Start', placeholder: 'e.g. My knee hurts when I climb stairs', send: 'Send', listen: 'Speak', stop: 'Stop',
    listening: 'Listening… speak now', read: 'Read answers aloud', restart: 'Start over', thinking: 'Thinking…',
    suggest: 'We suggest', possible: 'Often linked to', care: 'Meanwhile', doctors: 'Doctors you can book', book: 'Book appointment', checked: 'Checked live for you',
    urg: { emergency: 'Emergency: call now', today: 'See a doctor today', soon: 'See a doctor in the next few days', routine: 'Book a regular visit' },
    disclaimer: 'Possible reasons are not a diagnosis. Only a doctor who examines you can say what it is.',
    call: 'Call', allNumbers: 'All emergency numbers', helpline: 'Mental health helpline (free, 24×7)',
    off: 'The talking guide isn\u2019t switched on yet. Use the list below to find the right doctor.',
    noVoice: 'Voice input isn\u2019t supported in this browser. You can type instead.',
    micBlocked: 'Microphone access was blocked. Allow it in the browser, or type instead.',
    limit: 'This conversation is long. Start over, or book a visit with a physician.',
  },
  hi: {
    title: 'अपनी तकलीफ़ बताइए', sub: 'बोलकर या लिखकर, हिंदी या अंग्रेज़ी में। गाइड कुछ सवाल पूछेगा, फिर सही विभाग सुझाएगा।',
    beta: 'बीटा', notice: 'यह गाइड सामान्य जानकारी देता है, निदान या इलाज नहीं। यह गलत भी हो सकता है। हमेशा डॉक्टर से सलाह लें। इमरजेंसी में कॉल करें',
    agree: 'मैं समझता/समझती हूं। जवाब पाने के लिए मेरी बातें एक AI सेवा को भेजी जाती हैं, और अस्पताल इन्हें सेव नहीं करता।',
    start: 'शुरू करें', placeholder: 'जैसे: सीढ़ियां चढ़ते समय घुटने में दर्द होता है', send: 'भेजें', listen: 'बोलें', stop: 'रोकें',
    listening: 'सुन रहे हैं… अब बोलिए', read: 'जवाब सुनाएं', restart: 'फिर से शुरू करें', thinking: 'सोच रहे हैं…',
    suggest: 'हमारा सुझाव', possible: 'अक्सर इनसे जुड़ा होता है', care: 'तब तक', doctors: 'डॉक्टर जिनसे मिल सकते हैं', book: 'अपॉइंटमेंट बुक करें', checked: 'आपके लिए अभी देखा',
    urg: { emergency: 'इमरजेंसी: अभी कॉल करें', today: 'आज ही डॉक्टर को दिखाएं', soon: 'अगले कुछ दिनों में डॉक्टर को दिखाएं', routine: 'सामान्य अपॉइंटमेंट बुक करें' },
    disclaimer: 'संभावित कारण निदान नहीं हैं। जांच करने वाला डॉक्टर ही बता सकता है कि असल में क्या है।',
    call: 'कॉल करें', allNumbers: 'सभी इमरजेंसी नंबर', helpline: 'मानसिक स्वास्थ्य हेल्पलाइन (मुफ़्त, 24×7)',
    off: 'बोलने वाला गाइड अभी चालू नहीं है। सही डॉक्टर चुनने के लिए नीचे की सूची का उपयोग करें।',
    noVoice: 'इस ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है। आप टाइप कर सकते हैं।',
    micBlocked: 'माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र में अनुमति दें, या टाइप करें।',
    limit: 'बातचीत लंबी हो गई है। फिर से शुरू करें, या फ़िज़िशियन से अपॉइंटमेंट लें।',
  },
};

function speak(text, lang) {
  if (!canSpeak || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.replace('_', '-').startsWith(u.lang.slice(0, 2)));
  if (voice) u.voice = voice;
  u.rate = 0.98;
  window.speechSynthesis.speak(u);
}

export default function SymptomChat({ lang = 'en', initial = '' }) {
  const t = T[lang] ?? T.en;
  const [status, setStatus] = useState(DEMO ? 'off' : 'checking'); // checking | ready | off
  const [agreed, setAgreed] = useState(false);
  const [started, setStarted] = useState(false);
  const [msgs, setMsgs] = useState([]); // { role, text, answer? }
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [listening, setListening] = useState(false);
  const [aloud, setAloud] = useState(false);
  const rec = useRef(null);
  const log = useRef(null);
  const input = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    if (DEMO) return;
    request('GET', '/guide/status').then((s) => setStatus(s.ready ? 'ready' : 'off')).catch(() => setStatus('off'));
  }, []);
  // arriving from the home page with words already typed: bring the guide into view
  useEffect(() => { if (initial && status !== 'checking') box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy]);
  useEffect(() => () => { rec.current?.abort?.(); if (canSpeak) window.speechSynthesis.cancel(); }, []);

  const last = [...msgs].reverse().find((m) => m.answer)?.answer;
  const emergency = last?.urgency === 'emergency';

  async function send(content) {
    const words = (content ?? text).trim();
    if (!words || busy) return;
    setErr(''); setText('');
    const next = [...msgs, { role: 'user', text: words }];
    setMsgs(next); setBusy(true);
    try {
      const r = await request('POST', '/guide/chat', {
        consent: true,
        messages: next.map((m) => ({ role: m.role, text: m.text })),
      });
      setMsgs([...next, { role: 'assistant', text: r.answer.reply, answer: { ...r.answer, tools: r.tools ?? [], booking: r.booking ?? null } }]);
      if (aloud) speak(r.answer.reply, r.answer.language);
    } catch (e) {
      setMsgs(msgs); setText(words); // give the words back so nothing is lost
      if (e.status === 503 && /switched on|not available/i.test(e.message)) setStatus('off');
      setErr(e.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
      requestAnimationFrame(() => input.current?.focus());
    }
  }

  function toggleMic() {
    if (!SR) return setErr(t.noVoice);
    if (listening) { rec.current?.stop(); return; }
    setErr('');
    if (canSpeak) window.speechSynthesis.cancel();
    const r = new SR();
    r.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = true;
    r.continuous = false;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setText((finalText + interim).trim());
    };
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setErr(t.micBlocked); };
    r.onend = () => { setListening(false); if (finalText.trim()) send(finalText); };
    rec.current = r;
    setListening(true);
    r.start();
  }

  const restart = () => { setMsgs([]); setText(''); setErr(''); if (canSpeak) window.speechSynthesis.cancel(); requestAnimationFrame(() => input.current?.focus()); };

  if (status === 'checking') return null;

  return (
    <section id="guide" ref={box} className={`sc ${emergency ? 'is-red' : ''}`} aria-labelledby="sc-title">
      <header className="sc__head">
        <div>
          <span className="label">{t.beta}</span>
          <h2 id="sc-title" className="display d-m">{t.title}</h2>
          <p className="muted">{t.sub}</p>
        </div>
      </header>

      <p className="sc__notice" role="note">
        {t.notice} <a href={`tel:${EMERGENCY[0].phone}`}>{EMERGENCY[0].phone}</a>.
      </p>

      {status === 'off' && <p className="sc__off">{t.off}</p>}

      {status === 'ready' && !started && (
        <div className="sc__consent">
          {text.trim() && <p className="sc__yours">“{text.trim()}”</p>}
          <label className="row sc__agree">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>{t.agree}</span>
          </label>
          <button className="btn" disabled={!agreed} onClick={() => { setStarted(true); if (text.trim()) send(); else requestAnimationFrame(() => input.current?.focus()); }}>
            <span>{t.start}</span><Arrow />
          </button>
        </div>
      )}

      {status === 'ready' && started && (
        <>
          <div className="sc__log" ref={log} aria-live="polite">
            {msgs.map((m, i) => (m.role === 'user'
              ? <p key={i} className="sc__msg sc__msg--me">{m.text}</p>
              : <Answer key={i} a={m.answer} t={t} />))}
            {busy && <p className="sc__msg sc__msg--ai sc__typing"><span /><span /><span /><i className="sr-only">{t.thinking}</i></p>}
          </div>

          {err && <p className="sc__err" role="alert">{err}</p>}

          <form className="sc__bar" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <button type="button" className={`sc__mic ${listening ? 'is-on' : ''}`} onClick={toggleMic} aria-pressed={listening} aria-label={listening ? t.stop : t.listen} title={SR ? '' : t.noVoice}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
            <input
              ref={input} className="sc__in" value={text} maxLength={600}
              onChange={(e) => setText(e.target.value)}
              placeholder={listening ? t.listening : t.placeholder} aria-label={t.placeholder} disabled={busy}
            />
            <button className="btn btn--sm" disabled={busy || !text.trim()}><span>{t.send}</span></button>
          </form>

          <div className="sc__tools">
            {canSpeak && <label className="row"><input type="checkbox" checked={aloud} onChange={(e) => { setAloud(e.target.checked); if (!e.target.checked) window.speechSynthesis.cancel(); }} /><span>{t.read}</span></label>}
            {msgs.length > 0 && <button type="button" className="link-u" onClick={restart}>{t.restart}</button>}
          </div>
        </>
      )}
    </section>
  );
}

// "Checked live for you" — the live lookups the agent made before answering (server/guide.js tools)
function Checked({ a, t }) {
  if (!a.tools?.length) return null;
  return (
    <ul className="sc__checked" aria-label={t.checked}>
      <li className="sc__checked-h">{t.checked}</li>
      {a.tools.map((x, i) => (
        <li key={i}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 6 9 17l-5-5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <b>{x.label}</b>{x.detail && <span> · {x.detail}</span>}
        </li>
      ))}
    </ul>
  );
}

function Answer({ a, t }) {
  if (!a) return null;
  if (a.urgency === 'emergency') {
    return (
      <div className="sc__msg sc__msg--ai sc__emg">
        <b>⚠ {t.urg.emergency}</b>
        <p>{a.reply}</p>
        <a href={`tel:${EMERGENCY[0].phone}`} className="btn btn--signal"><span>{t.call} {EMERGENCY[0].phone}</span><Arrow /></a>
        {a.helpline && <a href={`tel:${a.helpline}`} className="btn btn--ghost"><span>{t.helpline}: {a.helpline}</span></a>}
        <Link to="/emergency" className="link-u">{t.allNumbers}</Link>
      </div>
    );
  }
  if (a.stage !== 'advice') return (
    <div className="sc__msg sc__msg--ai">
      <p>{a.reply}</p>
      <Checked a={a} t={t} />
    </div>
  );
  const docs = a.departments.flatMap((d) => DOCTORS.filter((x) => x.dept === d && !x.paused).slice(0, 2));
  return (
    <div className="sc__msg sc__msg--ai sc__adv">
      <p>{a.reply}</p>
      <Checked a={a} t={t} />
      {a.urgency !== 'unknown' && <span className={`sc__urg sc__urg--${a.urgency}`}>{t.urg[a.urgency]}</span>}
      {a.departments.length > 0 && (
        <div><span className="label">{t.suggest}</span><p className="display d-s">{a.departments.map(deptName).join(' · ')}</p></div>
      )}
      {a.possibilities.length > 0 && (
        <div><span className="label">{t.possible}</span><ul>{a.possibilities.map((p) => <li key={p}>{p}</li>)}</ul><p className="sc__small">{t.disclaimer}</p></div>
      )}
      {a.selfCare.length > 0 && <div><span className="label">{t.care}</span><ul>{a.selfCare.map((p) => <li key={p}>{p}</li>)}</ul></div>}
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
    </div>
  );
}
