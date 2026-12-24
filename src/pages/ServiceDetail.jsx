import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SERVICES, BLOOD_STOCK, EMERGENCY } from '../data/site.js';
import { PageHero, Reveal, Field, Btn, Arrow, Photo, Consent, CONSENT_ERR } from '../components/ui.jsx';
import { addRequest, useStore } from '../lib/store.js';
import NotFound from './NotFound.jsx';

const phoneOk = (p) => /^[6-9]\d{9}$/.test(p);
const formValues = (form) => Object.fromEntries([...new FormData(form).entries()].filter(([, v]) => String(v).trim()));

/** Uncontrolled form helper: checks phone + consent, then saves the request for the admin inbox. */
function useSimpleForm(type) {
  const [phone, setPhone] = useState('');
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!e.currentTarget.checkValidity()) er.form = 'Fill in the required fields';
    if (!phoneOk(phone)) er.phone = 'Enter a valid mobile number';
    if (!agree) er.agree = CONSENT_ERR;
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await addRequest(type, { ...formValues(e.currentTarget), Phone: phone }); setDone(true); }
    catch (e2) { setErr({ form: sendError(e2) }); } finally { setBusy(false); }
  };
  return { phone, setPhone, agree, setAgree, err, done, busy, onSubmit };
}
const sendError = (e) => `${e.message} If it is urgent, call ${EMERGENCY[0].phone}.`;

function Done({ title, children }) {
  return (
    <div className="done">
      <span className="done__tick" aria-hidden="true">✓</span>
      <p className="display d-m">{title}</p>
      <p className="muted" style={{ marginTop: 8 }}>{children}</p>
    </div>
  );
}

function PhoneField({ value, onChange, error }) {
  return (
    <Field label="Mobile number" required error={error}>
      <div className="input-prefix"><span className="num">+91</span><input className="input" inputMode="numeric" maxLength={10} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} /></div>
    </Field>
  );
}

/* ---------- Ambulance: with geolocation ---------- */
function AmbulanceForm({ air }) {
  const [f, setF] = useState({ name: '', phone: '', type: air ? 'Helicopter' : 'ALS (critical)', address: '', condition: '' });
  const [loc, setLoc] = useState(null);
  const [err, setErr] = useState({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const locate = () => {
    if (!navigator.geolocation) return setLoc({ error: 'Location not supported on this device' });
    setLoc({ loading: true });
    navigator.geolocation.getCurrentPosition(
      (p) => setLoc({ lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5) }),
      () => setLoc({ error: 'Permission denied — type the address instead' }),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!f.name.trim()) er.name = 'Required';
    if (!phoneOk(f.phone)) er.phone = 'Enter a valid mobile number';
    if (!f.address.trim() && !loc?.lat) er.address = 'Share location or type the pickup address';
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await addRequest(air ? 'Air ambulance' : 'Ambulance', {
        Name: f.name, Phone: f.phone, Type: f.type, Pickup: f.address || '—',
        ...(loc?.lat ? { Location: `${loc.lat}, ${loc.lng}` } : {}), ...(f.condition ? { Condition: f.condition } : {}),
      });
      setDone(true);
    } catch (e2) { setErr({ send: sendError(e2) }); } finally { setBusy(false); }
  };
  if (done) return <Done title={air ? 'Transfer desk notified.' : 'Request sent to the ambulance desk.'}>{air ? 'A transfer coordinator will call to confirm the medical summary and flight plan.' : <>Our ambulance desk will call you on <span className="num">{f.phone}</span> right away to confirm the pickup. If the patient gets worse, call <a className="num link-u" href={`tel:${EMERGENCY[0].phone}`}>{EMERGENCY[0].phone}</a> now.</>}</Done>;
  return (
    <form onSubmit={submit} className="form-grid" noValidate>
      <div className="notice full">For a life-threatening emergency, <b>call {EMERGENCY[0].phone}</b> first — it is faster than any form.</div>
      <Field label="Patient / caller name" required error={err.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <PhoneField value={f.phone} onChange={(phone) => setF({ ...f, phone })} error={err.phone} />
      <div className="full">
        <span className="field"><span>Type</span></span>
        <div className="row" style={{ marginTop: 12 }}>
          {(air ? ['Helicopter', 'Fixed-wing', 'Not sure'] : ['ALS (critical)', 'BLS (stable)', 'Patient transfer']).map((t) => (
            <button type="button" key={t} className="chip" aria-pressed={f.type === t} onClick={() => setF({ ...f, type: t })}>{t}</button>
          ))}
        </div>
      </div>
      <div className="full">
        <button type="button" className="btn btn--ghost btn--sm" onClick={locate}><span>{loc?.loading ? 'Locating…' : 'Use my current location'}</span><Arrow /></button>
        {loc?.lat && <p className="mono" style={{ marginTop: 10 }}>Location captured · {loc.lat}, {loc.lng}</p>}
        {loc?.error && <p className="field__err" style={{ marginTop: 10 }}>{loc.error}</p>}
      </div>
      <Field label={air ? 'Pickup city / district' : 'Pickup address / landmark'} className="full" error={err.address}><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
      <Field label="What happened? (optional)" className="full"><textarea className="input" value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })} placeholder="e.g. chest pain, road accident, unconscious" /></Field>
      <p className="full muted" style={{ fontSize: 13.5 }}>By sending this you agree we may use these details to reach you and the patient (<Link to="/privacy" className="link-u" target="_blank">privacy policy</Link>). In an emergency we never wait for paperwork.</p>
      {err.send && <p className="field__err full">{err.send}</p>}
      <div className="full"><Btn type="submit" variant="signal" disabled={busy}>{busy ? 'Sending…' : air ? 'Request air transfer' : 'Request ambulance'}</Btn></div>
    </form>
  );
}

/* ---------- Generic home-service booking ---------- */
function HomeServiceForm({ kind }) {
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ name: '', phone: '', date: today, slot: '', address: '', notes: '', shift: '12-hour' });
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const slots = kind === 'blood-test-at-home' ? ['06:30', '07:30', '08:30', '09:30', '11:00', '16:00'] : ['Morning', 'Afternoon', 'Evening'];
  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!f.name.trim()) er.name = 'Required';
    if (!phoneOk(f.phone)) er.phone = 'Enter a valid mobile number';
    if (!f.slot) er.slot = 'Pick a slot';
    if (f.address.trim().length < 8) er.address = 'Enter the full address';
    if (!agree) er.agree = CONSENT_ERR;
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await addRequest(SERVICES.find((s) => s.slug === kind)?.title ?? 'Home service', {
        Patient: f.name, Phone: f.phone, Date: f.date, Slot: f.slot, Address: f.address,
        ...(kind === 'nursing-care' ? { Shift: f.shift } : {}), ...(f.notes ? { Notes: f.notes } : {}),
      });
      setDone(true);
    } catch (e2) { setErr({ send: sendError(e2) }); } finally { setBusy(false); }
  };
  if (done) return <Done title="Request received.">You asked for {f.date} · {f.slot}. Our team will call <span className="num">{f.phone}</span> to confirm the visit and tell you who is coming.</Done>;
  return (
    <form onSubmit={submit} className="form-grid" noValidate>
      <Field label="Patient name" required error={err.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <PhoneField value={f.phone} onChange={(phone) => setF({ ...f, phone })} error={err.phone} />
      <Field label="Date" required><input type="date" className="input" min={today} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      {kind === 'nursing-care' ? (
        <Field label="Shift"><select className="input" value={f.shift} onChange={(e) => setF({ ...f, shift: e.target.value })}><option>12-hour</option><option>24-hour</option><option>Visit only (per procedure)</option></select></Field>
      ) : kind === 'doctor-home-visit' ? (
        <Field label="Doctor type"><select className="input"><option>General physician</option><option>Cardiologist</option><option>Orthopaedic</option><option>Paediatrician</option><option>Geriatric specialist</option></select></Field>
      ) : <div />}
      <div className="full">
        <span className="field"><span>Slot <i style={{ color: 'var(--signal)', fontStyle: 'normal' }}>*</i></span></span>
        <div className="row" style={{ marginTop: 12 }}>
          {slots.map((s) => <button type="button" key={s} className="chip num" aria-pressed={f.slot === s} onClick={() => setF({ ...f, slot: s })}>{s}</button>)}
        </div>
        {err.slot && <p className="field__err" style={{ marginTop: 8 }}>{err.slot}</p>}
      </div>
      <Field label="Full address" required className="full" error={err.address}><textarea className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
      {kind === 'blood-test-at-home' && <Field label="Tests (or upload prescription later)" className="full"><input className="input" placeholder="e.g. CBC, HbA1c, Thyroid profile" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>}
      {kind !== 'blood-test-at-home' && <Field label="Care needs / notes" className="full"><input className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>}
      <Consent checked={agree} onChange={setAgree} error={err.agree} forOther />
      {err.send && <p className="field__err full">{err.send}</p>}
      <div className="full"><Btn type="submit" disabled={busy}>{busy ? 'Sending…' : 'Confirm booking'}</Btn></div>
    </form>
  );
}

/* ---------- Blood bank ---------- */
function BloodBank() {
  const [group, setGroup] = useState(null);
  const [stock] = useStore('bloodStock', BLOOD_STOCK);
  const level = (u) => (u === 0 ? 'out' : u < 8 ? 'low' : 'ok');
  return (
    <div className="stack-l">
      <div>
        <div className="row between" style={{ marginBottom: 20 }}>
          <span className="label">Live stock · whole blood + PRBC (units)</span>
          <span className="mono muted">Updated by the blood bank</span>
        </div>
        <div className="blood-grid">
          {stock.map((b) => (
            <button key={b.group} className={`blood ${level(b.units)} ${group === b.group ? 'is-sel' : ''}`} onClick={() => setGroup(b.group)}>
              <span className="display d-m">{b.group}</span>
              <span className="num">{b.units} units</span>
              <span className="mono blood__s">{level(b.units) === 'ok' ? 'Available' : level(b.units) === 'low' ? 'Low' : 'Out of stock'}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="panel">
        <p className="display d-s" style={{ marginBottom: 24 }}>Request blood{group && <> · <em>{group}</em></>}</p>
        <HospitalRequest group={group} />
      </div>
    </div>
  );
}
function HospitalRequest({ group }) {
  const s = useSimpleForm('Blood request');
  if (s.done) return <Done title="Request logged.">The blood bank will call to confirm the requisition form and cross-match sample.</Done>;
  return (
    <form className="form-grid" onSubmit={s.onSubmit} noValidate>
      <Field label="Patient name" required><input name="Patient" className="input" required /></Field>
      <Field label="Blood group" required><select name="Group" className="input" defaultValue={group ?? ''} key={group} required>{['', ...BLOOD_STOCK.map((b) => b.group)].map((g) => <option key={g} value={g}>{g || 'Select'}</option>)}</select></Field>
      <Field label="Component"><select name="Component" className="input"><option>Whole blood</option><option>PRBC</option><option>Platelets (RDP)</option><option>Platelets (SDP / apheresis)</option><option>Fresh frozen plasma</option></select></Field>
      <Field label="Units"><input name="Units" type="number" min="1" max="10" defaultValue="1" className="input" /></Field>
      <Field label="Hospital / ward"><input name="Hospital" className="input" placeholder="If admitted elsewhere" /></Field>
      <PhoneField value={s.phone} onChange={s.setPhone} error={s.err.phone} />
      <Consent checked={s.agree} onChange={s.setAgree} error={s.err.agree} forOther />
      {s.err.form && <p className="field__err full">{s.err.form}</p>}
      <div className="full"><Btn type="submit" disabled={s.busy}>{s.busy ? 'Sending…' : 'Send request'}</Btn></div>
    </form>
  );
}

/* ---------- Blood donation (eligibility + form) ---------- */
function Donate() {
  const Q = [
    ['Are you between 18 and 65 years old?', true],
    ['Do you weigh at least 45 kg?', true],
    ['Has it been 3+ months since your last donation?', true],
    ['Have you had a tattoo or piercing in the last 12 months?', false],
    ['Are you currently on antibiotics or unwell?', false],
  ];
  const [ans, setAns] = useState({});
  const s = useSimpleForm('Donor registration');
  const done = s.done;
  const answered = Object.keys(ans).length === Q.length;
  const eligible = answered && Q.every(([, ok], i) => ans[i] === ok);
  if (done) return <Done title="You're a donor now.">Our blood bank team will call to confirm your slot, and you'll get your donor card after donating. Thank you.</Done>;
  return (
    <div className="stack-l">
      <div>
        <span className="label">Step 1 · Eligibility check</span>
        <ol className="elig">
          {Q.map(([q], i) => (
            <li key={i}>
              <span className="num muted">{String(i + 1).padStart(2, '0')}</span>
              <span>{q}</span>
              <span className="row">
                <button type="button" className="chip" aria-pressed={ans[i] === true} onClick={() => setAns({ ...ans, [i]: true })}>Yes</button>
                <button type="button" className="chip" aria-pressed={ans[i] === false} onClick={() => setAns({ ...ans, [i]: false })}>No</button>
              </span>
            </li>
          ))}
        </ol>
        {answered && !eligible && <p className="notice" style={{ marginTop: 20 }}>Based on your answers you may not be able to donate right now. Our blood bank team can advise — call <a className="num link-u" href={`tel:${EMERGENCY[0].phone}`}>{EMERGENCY[0].phone}</a>.</p>}
      </div>
      {eligible && (
        <Reveal className="panel">
          <span className="label">Step 2 · Donor registration</span>
          <form className="form-grid" style={{ marginTop: 24 }} onSubmit={s.onSubmit} noValidate>
            <Field label="Full name" required><input name="Name" className="input" required /></Field>
            <PhoneField value={s.phone} onChange={s.setPhone} error={s.err.phone} />
            <Field label="Blood group"><select name="Group" className="input"><option>Don't know</option>{BLOOD_STOCK.map((b) => <option key={b.group}>{b.group}</option>)}</select></Field>
            <Field label="Date of birth" required><input name="Date of birth" type="date" className="input" required /></Field>
            <Field label="Preferred donation date"><input name="Preferred date" type="date" className="input" /></Field>
            <Field label="Gender"><select name="Gender" className="input"><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option></select></Field>
            <label className="full row" style={{ fontSize: 14.5 }}><input name="SMS alerts" value="Yes" type="checkbox" defaultChecked /> Alert me by SMS when my blood group is urgently needed</label>
            <Consent checked={s.agree} onChange={s.setAgree} error={s.err.agree} />
            {s.err.form && <p className="field__err full">{s.err.form}</p>}
            <div className="full"><Btn type="submit" disabled={s.busy}>{s.busy ? 'Sending…' : 'Register as donor'}</Btn></div>
          </form>
        </Reveal>
      )}
    </div>
  );
}

export default function ServiceDetail() {
  const { slug } = useParams();
  const s = SERVICES.find((x) => x.slug === slug);
  if (!s) return <NotFound />;
  const idx = SERVICES.indexOf(s);
  const next = SERVICES[(idx + 1) % SERVICES.length];

  let form;
  if (slug === 'ambulance') form = <AmbulanceForm />;
  else if (slug === 'air-ambulance') form = <AmbulanceForm air />;
  else if (slug === 'blood-bank') form = <BloodBank />;
  else if (slug === 'donate-blood') form = <Donate />;
  else form = <HomeServiceForm kind={slug} />;

  return (
    <>
      <PageHero label={`Service ${s.no}`} index={<Link to="/services" className="link-u">← All services</Link>} lines={[s.title]} lede={s.body}
        tone={slug.includes('ambulance') ? 'is-signal' : ''} />
      <section className="section--tight">
        <div className="wrap svc-detail">
          <aside className="svc-detail__aside">
            <Photo id={s.image} alt={s.title} ratio="4 / 3" sizes="(max-width: 900px) 100vw, 30vw" eager className="svc-detail__img" />
            <span className="label">What's included</span>
            <ul className="rows" style={{ marginTop: 20 }}>
              {s.points.map((p) => <li key={p} style={{ padding: '14px 0' }}>{p}</li>)}
            </ul>
            <p className="muted" style={{ marginTop: 28, fontSize: 14 }}>Questions? Call <a className="num link-u" href={`tel:${EMERGENCY[0].phone}`}>{EMERGENCY[0].phone}</a></p>
          </aside>
          <div className="svc-detail__main">
            <span className="label" style={{ marginBottom: 28, display: 'flex' }}>{s.cta}</span>
            {form}
          </div>
        </div>
      </section>
      <Link to={`/services/${next.slug}`} className="next-link">
        <div className="wrap row between">
          <span className="mono muted">Next service</span>
          <span className="display d-l">{next.title} <Arrow size={36} /></span>
        </div>
      </Link>
    </>
  );
}
