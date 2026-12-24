import { useState } from 'react';
import { Field, Btn, Consent, CONSENT_ERR } from './ui.jsx';
import { addRequest } from '../lib/store.js';
import { useT } from '../lib/i18n.jsx';

const PURPOSES = ['Book an appointment', 'Health checkup package', 'Treatment cost estimate', 'Insurance / billing', 'Home care services', 'Something else'];
const TIMES = ['As soon as possible', 'Morning (8–12)', 'Afternoon (12–4)', 'Evening (4–10)'];

export default function CallbackForm({ onDone }) {
  const t = useT();
  const [f, setF] = useState({ name: '', phone: '', purpose: PURPOSES[0], time: TIMES[0] });
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState({});
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = t('Please enter your name');
    if (!/^[6-9]\d{9}$/.test(f.phone)) er.phone = t('Enter a valid 10-digit mobile number');
    if (!agree) er.agree = t(CONSENT_ERR);
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await addRequest('Call back', { Name: f.name, Phone: f.phone, Purpose: f.purpose, 'Preferred time': f.time });
      setSent(true);
      onDone?.();
    } catch (e2) { setErr({ send: e2.message }); } finally { setBusy(false); }
  };

  if (sent) return (
    <div className="done">
      <span className="done__tick" aria-hidden="true">✓</span>
      <p className="display d-s">{t('Thanks')}, {f.name.split(' ')[0]}.</p>
      <p className="muted">{t("We'll call you shortly on")} <span className="num">{f.phone}</span>.</p>
    </div>
  );

  return (
    <form onSubmit={submit} className="stack-m" noValidate>
      <Field label={t('Full name')} required error={err.name}><input className="input" value={f.name} onChange={set('name')} autoComplete="name" /></Field>
      <Field label={t('Mobile number')} required error={err.phone}>
        <div className="input-prefix"><span className="num">+91</span><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} autoComplete="tel-national" /></div>
      </Field>
      <Field label={t('Purpose of call')} required><select className="input" value={f.purpose} onChange={set('purpose')}>{PURPOSES.map((p) => <option key={p} value={p}>{t(p)}</option>)}</select></Field>
      <Field label={t('Preferred time')}><select className="input" value={f.time} onChange={set('time')}>{TIMES.map((p) => <option key={p} value={p}>{t(p)}</option>)}</select></Field>
      <Consent checked={agree} onChange={setAgree} error={err.agree} />
      {err.send && <p className="field__err">{err.send}</p>}
      <Btn type="submit" block disabled={busy}>{busy ? t('Sending…') : t('Request call back')}</Btn>
    </form>
  );
}
