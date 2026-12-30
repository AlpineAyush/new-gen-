import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHero, Field, Btn, Captcha, OtpInput, Steps, Consent, CONSENT_ERR } from '../components/ui.jsx';
import { useCountdown } from '../lib/hooks.js';
import { DEMO, request, downloadPdf } from '../lib/authApi.js';

// Demo mode only (no API server): sample reports, any 6-digit code works.
const DEMO_REPORTS = [
  { id: 'LR-18204', test: 'Complete Blood Count (CBC)', category: 'Pathology', date: '2026-12-20', status: 'Ready' },
  { id: 'LR-18205', test: 'HbA1c', category: 'Pathology', date: '2026-12-20', status: 'Ready' },
  { id: 'LR-31877', test: 'X-Ray Chest PA view', category: 'Radiology', date: '2026-12-19', status: 'Ready' },
  { id: 'LR-18311', test: 'Thyroid Profile (T3, T4, TSH)', category: 'Pathology', date: '2026-12-22', status: 'Processing' },
];

export default function Reports() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: '', phone: '', reportNo: '' });
  const [captchaOk, setCaptchaOk] = useState(false);
  const [captcha, setCaptcha] = useState({});
  const [captchaKey, setCaptchaKey] = useState(0);
  const [agree, setAgree] = useState(false);
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [requestId, setRequestId] = useState(null);
  const [reports, setReports] = useState([]);
  const [pass, setPass] = useState(null); // viewing pass from the server, 10 minutes, kept only in memory
  const [dl, setDl] = useState('');
  const [left, restart] = useCountdown(30);
  const [filter, setFilter] = useState('All');

  const sendCode = async () => {
    setBusy(true); setErr('');
    try {
      if (DEMO) { setRequestId('demo'); restart(30); }
      else {
        const r = await request('POST', '/reports/otp/send', { number: f.phone, captchaToken: captcha.token, captchaAnswer: captcha.answer });
        setRequestId(r.requestId); restart(r.resendAfter);
      }
      setOtp(''); setStep(1);
    } catch (e) { setErr(e.message); setCaptchaKey((k) => k + 1); } finally { setBusy(false); }
  };

  const submit = (e) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return setErr('Enter the patient name as registered');
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setErr('Enter the registered 10-digit mobile number');
    if (!captchaOk) return setErr(DEMO ? 'Captcha does not match — try again or tap “New”' : 'Solve the sum in the captcha');
    if (!agree) return setErr(CONSENT_ERR);
    sendCode();
  };

  const verify = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) return setErr('Enter the 6-digit OTP');
    setBusy(true); setErr('');
    try {
      if (DEMO) setReports(DEMO_REPORTS);
      else {
        const r = await request('POST', '/reports/verify', { requestId, code: otp });
        setReports(r.reports); setPass(r.pass);
      }
      setStep(2);
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  const download = async (r) => {
    if (DEMO) return alert('Demo mode: with the API server running, this downloads the report PDF.');
    setDl(r.id); setErr('');
    try { await downloadPdf(`/reports/${encodeURIComponent(r.id)}/pdf`, pass); }
    catch (e) {
      if (e.status === 401) { setPass(null); setReports([]); setOtp(''); setStep(0); }
      setErr(e.message);
    } finally { setDl(''); }
  };

  const cats = ['All', ...new Set(reports.map((r) => r.category))];
  const wanted = f.reportNo.trim().toUpperCase().replace(/\s/g, '');
  const list = reports.filter((r) => (filter === 'All' || r.category === filter) && (!wanted || r.id.includes(wanted)));

  return (
    <>
      <PageHero label="Feature 03 · Patient reports" index="Secure · OTP verified" lines={['Your reports,', <em key="e">on your phone.</em>]}
        lede="Enter the details you registered with. We'll send a one-time code to that number — reports are only shown after it's verified." />
      <section className="section--tight">
        <div className="wrap narrow-l">
          <Link to="/understand-report" className="rh-promo">
            <svg className="rh-promo__ic" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" stroke="currentColor" strokeWidth="1.6" /><path d="M14 3v5h5M9 13h6M9 17h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <span className="rh-promo__tx"><b>Understand a report with AI</b><span>Upload a blood test, scan or doctor&apos;s note for a plain-language explanation and the right specialist.</span></span>
            <span className="rh-promo__arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          </Link>
          <Steps steps={['Patient details', 'Verify OTP', 'Download']} current={step} />

          {step === 0 && (
            <form className="panel form-grid" onSubmit={submit} noValidate>
              <Field label="Patient name" required><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="Registered mobile number" required>
                <div className="input-prefix"><span className="num">+91</span><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></div>
              </Field>
              <Field label="Report number (optional)" className="full"><input className="input" placeholder="e.g. LR-18204 — leave empty to see all" value={f.reportNo} onChange={(e) => setF({ ...f, reportNo: e.target.value })} /></Field>
              <div className="full field"><span>Captcha <i>*</i></span><Captcha onValid={setCaptchaOk} onChange={setCaptcha} reload={captchaKey} /></div>
              <Consent checked={agree} onChange={setAgree} forOther />
              {err && <p className="field__err full">{err}</p>}
              <div className="full"><Btn type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send OTP'}</Btn></div>
            </form>
          )}

          {step === 1 && (
            <form className="panel stack-m" onSubmit={verify} noValidate>
              <p className="display d-s">OTP sent to <span className="num">+91 {f.phone.slice(0, 2)}••••••{f.phone.slice(-2)}</span></p>
              <OtpInput value={otp} onChange={setOtp} />
              {DEMO && <p className="mono muted" style={{ fontSize: 11.5 }}>Demo mode — any 6 digits will work.</p>}
              {err && <p className="field__err">{err}</p>}
              <div className="row between">
                <Btn type="submit" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</Btn>
                <button type="button" className="mono link-u" disabled={left > 0 || busy} onClick={DEMO ? sendCode : () => { setStep(0); setCaptchaKey((k) => k + 1); setErr('Solve the new sum to get a fresh code.'); }}>{left ? `Resend in ${left}s` : 'Resend OTP'}</button>
              </div>
              <button type="button" className="link-u" style={{ alignSelf: 'start' }} onClick={() => { setStep(0); setErr(''); setCaptchaKey((k) => k + 1); }}>← Change number</button>
            </form>
          )}

          {step === 2 && (
            <div className="stack-m">
              <div className="row between">
                <p className="display d-m">Hello, <em>{f.name.trim().split(' ')[0]}.</em></p>
                {cats.length > 2 && <div className="row">{cats.map((t) => <button key={t} className="chip" aria-pressed={filter === t} onClick={() => setFilter(t)}>{t}</button>)}</div>}
              </div>
              {reports.length === 0 && (
                <p className="notice">No reports are linked to <span className="num">+91 {f.phone}</span> yet. Reports appear here as soon as the lab publishes them. If you expected one, please call the lab desk.</p>
              )}
              {reports.length > 0 && list.length === 0 && <p className="notice">No report matches “{f.reportNo}”. <button className="link-u" onClick={() => setF({ ...f, reportNo: '' })}>Show all my reports</button></p>}
              <ul className="report-list">
                {list.map((r) => (
                  <li key={r.id}>
                    <span className="mono muted">{r.id}</span>
                    <b>{r.test}{r.patient && <small className="muted" style={{ display: 'block', fontWeight: 400 }}>for {r.patient}</small>}</b>
                    <span className="mono muted">{r.category} · {new Date(r.date + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                    {r.status === 'Ready'
                      ? <button className="btn btn--sm btn--ghost" onClick={() => download(r)} disabled={dl === r.id}><span>{dl === r.id ? 'Downloading…' : 'Download PDF'}</span></button>
                      : <span className="mono status-pending">Processing</span>}
                  </li>
                ))}
              </ul>
              {err && <p className="field__err">{err}</p>}
              {!DEMO && reports.length > 0 && <p className="muted" style={{ fontSize: 14 }}>For your privacy, this page stays open for 10 minutes. After that, verify your number again.</p>}
              <p className="muted" style={{ fontSize: 14 }}>For radiology images (DICOM), ask the front desk for a viewer link.</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
