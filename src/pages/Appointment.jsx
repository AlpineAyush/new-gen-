import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { DEPARTMENTS, DOCTORS, deptName } from '../data/site.js';
import { SLOT_TIMES, BOOKING_DAYS, DAY_KEYS } from '../data/slots.js';
import { PageHero, Steps, Field, Btn, Portrait, Arrow } from '../components/ui.jsx';
import OtpLogin from '../components/OtpLogin.jsx';
import { addAppointment, useStore } from '../lib/store.js';
import { takenSlots } from '../lib/authApi.js';

const STEPS = ['Patient', 'Doctor', 'Date & time', 'Confirm'];

function nextDays(n = BOOKING_DAYS) {
  const out = []; const d = new Date();
  for (let i = 0; i < n; i++) { const x = new Date(d); x.setDate(d.getDate() + i); out.push(x); }
  return out;
}
const ymd = (d) => d.toLocaleDateString('en-CA'); // local YYYY-MM-DD (avoids UTC day shift)
// demo mode: deterministic pseudo-availability so the UI looks real without a server
const demoTaken = (doc, date) => SLOT_TIMES.filter((t, i) => { const seed = doc.id.length + date.getDate(); return (i * 7 + seed) % 5 === 0 || (i + seed) % 7 === 0; });

export default function Appointment() {
  const { user, live, book } = useAuth();
  const [messaging] = useStore('messaging', null);
  const [params] = useSearchParams();
  const preDoc = DOCTORS.find((d) => d.id === params.get('doctor') && !d.paused);

  const [step, setStep] = useState(0);
  const [who, setWho] = useState(params.get('for') === 'other' ? 'other' : 'self');
  const [other, setOther] = useState({ name: '', relation: 'Parent', age: '', gender: 'Female', phone: '' });
  const [savedIdx, setSavedIdx] = useState(null);
  const [dept, setDept] = useState(preDoc?.dept ?? params.get('dept') ?? '');
  const [doc, setDoc] = useState(preDoc ?? null);
  const [mode, setMode] = useState(params.get('mode') === 'video' ? 'video' : 'in-person');
  const [date, setDate] = useState(null);
  const [slot, setSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [booked, setBooked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [taken, setTaken] = useState({ key: '', list: [] });

  const days = useMemo(() => nextDays(), []);
  const slotKey = doc && date ? `${doc.id}|${ymd(date)}` : '';

  // which times are already booked (from the database when live)
  useEffect(() => {
    if (!slotKey) return;
    if (!live) { setTaken({ key: slotKey, list: demoTaken(doc, date) }); return; }
    let on = true;
    setTaken({ key: '', list: [] });
    takenSlots(doc.id, ymd(date)).then((r) => on && setTaken({ key: slotKey, list: r.taken })).catch(() => on && setTaken({ key: slotKey, list: [] }));
    return () => { on = false; };
  }, [slotKey, live]); // eslint-disable-line react-hooks/exhaustive-deps

  const slotsLoading = !!slotKey && taken.key !== slotKey;
  const nowHm = new Date().toTimeString().slice(0, 5);
  const isToday = date && ymd(date) === ymd(new Date());
  const slotList = SLOT_TIMES.map((t) => ({ t, taken: taken.list.includes(t) || (isToday && t <= nowHm) }));

  /* ---------- gate: login first ---------- */
  if (!user) {
    return (
      <>
        <PageHero label="Feature 02 · Book appointment" index="Step 0 · Log in" lines={['First,', <em key="e">who are you?</em>]}
          lede="Log in with your mobile number to book. Your appointments, reports and bills live in one place after that." />
        <section className="section--tight"><div className="wrap narrow"><div className="panel"><OtpLogin /></div>
          <p className="muted" style={{ marginTop: 20 }}>Coming from outside India? <Link to="/international" className="link-u">Log in with your passport →</Link></p></div></section>
      </>
    );
  }

  const patient = who === 'self'
    ? { name: user.name, relation: 'Self', phone: user.phone }
    : savedIdx !== null ? user.family[savedIdx] : other;

  const next = () => {
    setErr('');
    if (step === 0 && who === 'other' && savedIdx === null) {
      if (other.name.trim().length < 2) return setErr('Enter the patient\u2019s name');
      if (!other.age || +other.age < 0 || +other.age > 120) return setErr('Enter a valid age');
    }
    if (step === 1 && !doc) return setErr('Choose a doctor');
    if (step === 2 && (!date || !slot)) return setErr('Choose a date and a time slot');
    setStep(step + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirm = async () => {
    setBusy(true); setErr('');
    try {
      const appt = await book({
        doctorId: doc.id, date: ymd(date), slot, mode, reason,
        familyIndex: who === 'other' ? savedIdx : null,
        newMember: who === 'other' && savedIdx === null ? { ...other, age: Number(other.age) } : undefined,
      });
      // the admin panel still reads this browser's demo store until it moves to the database (next step)
      addAppointment({ ...appt, patient, bookedBy: user.phone, doctorName: doc.name, dept: doc.dept });
      setBooked({ ...appt, patient: appt.patient ?? patient });
    } catch (e) {
      setErr(e.message);
      if (/slot|time/i.test(e.message)) { setStep(2); setSlot(null); setTaken({ key: '', list: [] }); } // refresh the taken slots
    } finally { setBusy(false); }
  };

  if (booked) {
    return (
      <section className="section">
        <div className="wrap narrow">
          <div className="done">
            <span className="done__tick">✓</span>
            <span className="label">Booking confirmed · {booked.id}</span>
            <h1 className="display d-l" style={{ margin: '20px 0' }}>See you on <em>{new Date(booked.date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}.</em></h1>
            <div className="ticket">
              <div><span className="mono muted">Patient</span><b>{booked.patient.name}</b></div>
              <div><span className="mono muted">Doctor</span><b>{doc.name}</b></div>
              <div><span className="mono muted">Time</span><b className="num">{booked.slot}</b></div>
              <div><span className="mono muted">Token</span><b className="num">#{booked.token}</b></div>
              <div><span className="mono muted">Mode</span><b>{booked.mode === 'video' ? 'Video consult' : 'In person · OPD Block A'}</b></div>
              <div><span className="mono muted">Fee</span><b className="num">₹{doc.fee} · pay at counter or online</b></div>
            </div>
            <p className="muted" style={{ margin: '24px 0' }}>
              Your booking is saved in your account.{messaging?.channel && <> We’ve sent the details by {messaging.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} and will remind you before the visit.</>} Note your booking ID <span className="num">{booked.id}</span> and arrive 15 minutes early with a photo ID.
            </p>
            <div className="row"><Btn to="/portal">Go to my account</Btn><Btn to="/live" variant="ghost">Track live queue</Btn></div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <PageHero label="Feature 02 · Book appointment" index={`Logged in as ${user.name}`} lines={['Book a', <em key="e">visit.</em>]} />
      <section className="section--tight">
        <div className="wrap">
          <Steps steps={STEPS} current={step} />
          <div className="appt">
            <div className="appt__main">
              {step === 0 && (
                <div className="stack-l">
                  <div>
                    <h2 className="display d-m" style={{ marginBottom: 24 }}>Who is this appointment for?</h2>
                    <div className="choice">
                      <button aria-pressed={who === 'self'} onClick={() => { setWho('self'); setSavedIdx(null); }}><small className="mono">Myself</small><b>{user.name}</b><small className="num">{user.phone}</small></button>
                      <button aria-pressed={who === 'other'} onClick={() => setWho('other')}><small className="mono">Someone else</small><b>Family member or friend</b><small>Parent, child, spouse, anyone</small></button>
                    </div>
                  </div>
                  {who === 'other' && (
                    <div className="stack-m">
                      {user.family?.length > 0 && (
                        <div>
                          <span className="label">Saved patients</span>
                          <div className="row" style={{ marginTop: 14 }}>
                            {user.family.map((m, i) => <button key={i} className="chip" aria-pressed={savedIdx === i} onClick={() => setSavedIdx(i)}>{m.name} · {m.relation}</button>)}
                            <button className="chip" aria-pressed={savedIdx === null} onClick={() => setSavedIdx(null)}>+ New patient</button>
                          </div>
                        </div>
                      )}
                      {savedIdx === null && (
                        <div className="form-grid">
                          <Field label="Patient's full name" required><input className="input" value={other.name} onChange={(e) => setOther({ ...other, name: e.target.value })} /></Field>
                          <Field label="Relation to you"><select className="input" value={other.relation} onChange={(e) => setOther({ ...other, relation: e.target.value })}>{['Parent', 'Child', 'Spouse', 'Sibling', 'Grandparent', 'Friend', 'Other'].map((r) => <option key={r}>{r}</option>)}</select></Field>
                          <Field label="Age" required><input className="input" type="number" min="0" max="120" value={other.age} onChange={(e) => setOther({ ...other, age: e.target.value })} /></Field>
                          <Field label="Gender"><select className="input" value={other.gender} onChange={(e) => setOther({ ...other, gender: e.target.value })}><option>Female</option><option>Male</option><option>Other</option></select></Field>
                          <Field label="Patient's mobile (optional)" className="full"><input className="input" inputMode="numeric" maxLength={10} value={other.phone} onChange={(e) => setOther({ ...other, phone: e.target.value.replace(/\D/g, '') })} /></Field>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {step === 1 && (
                <div className="stack-l">
                  <div>
                    <h2 className="display d-m" style={{ marginBottom: 24 }}>Choose a department</h2>
                    <div className="row">
                      {DEPARTMENTS.map((d) => <button key={d.slug} className="chip" aria-pressed={dept === d.slug} onClick={() => { setDept(d.slug); setDoc(null); }}>{d.name}</button>)}
                    </div>
                  </div>
                  {dept && (
                    <div>
                      <h2 className="display d-m" style={{ marginBottom: 24 }}>…and a doctor</h2>
                      <div className="pick-docs">
                        {DOCTORS.filter((d) => d.dept === dept && !d.paused).map((d) => (
                          <button key={d.id} className="pick-doc" aria-pressed={doc?.id === d.id} onClick={() => setDoc(d)}>
                            <Portrait doctor={d} />
                            <span><b>{d.name}</b><small>{d.title}</small><small className="num">{d.years} yrs · ₹{d.fee} · {d.days.join(' ')}</small></span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <span className="label">Consultation type</span>
                    <div className="row" style={{ marginTop: 14 }}>
                      <button className="chip" aria-pressed={mode === 'in-person'} onClick={() => setMode('in-person')}>In person (OPD)</button>
                      <button className="chip" aria-pressed={mode === 'video'} onClick={() => setMode('video')}>Video consult</button>
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && doc && (
                <div className="stack-l">
                  <div>
                    <h2 className="display d-m" style={{ marginBottom: 24 }}>Pick a day</h2>
                    <div className="days">
                      {days.map((d) => {
                        const avail = doc.days.includes(DAY_KEYS[d.getDay()]);
                        const sel = date && d.toDateString() === date.toDateString();
                        return (
                          <button key={d.toISOString()} disabled={!avail} aria-pressed={sel} onClick={() => { setDate(d); setSlot(null); }} className="day">
                            <span className="mono">{DAY_KEYS[d.getDay()]}</span>
                            <span className="display d-s num">{d.getDate()}</span>
                            <span className="mono">{d.toLocaleString('en-IN', { month: 'short' })}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {date && (
                    <div>
                      <h2 className="display d-m" style={{ marginBottom: 24 }}>…and a time</h2>
                      {slotsLoading ? <p className="muted">Checking free times…</p> : (
                        <div className="slots">
                          {slotList.map((s) => (
                            <button key={s.t} disabled={s.taken} className="chip num" aria-pressed={slot === s.t} onClick={() => setSlot(s.t)}>{s.t}</button>
                          ))}
                        </div>
                      )}
                      {!slotsLoading && slotList.every((s) => s.taken) && <p className="muted" style={{ marginTop: 12 }}>No free times left on this day. Please pick another day.</p>}
                    </div>
                  )}
                  <Field label="Reason for visit (optional)"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Helps the doctor prepare" /></Field>
                </div>
              )}

              {step === 3 && (
                <div className="stack-m">
                  <h2 className="display d-m">Check and confirm.</h2>
                  <div className="ticket">
                    <div><span className="mono muted">Patient</span><b>{patient.name} {patient.relation !== 'Self' && <small className="muted">({patient.relation})</small>}</b></div>
                    <div><span className="mono muted">Doctor</span><b>{doc.name}</b></div>
                    <div><span className="mono muted">Department</span><b>{deptName(doc.dept)}</b></div>
                    <div><span className="mono muted">When</span><b className="num">{date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {slot}</b></div>
                    <div><span className="mono muted">Mode</span><b>{mode === 'video' ? 'Video consult' : 'In person'}</b></div>
                    <div><span className="mono muted">Fee</span><b className="num">₹{doc.fee}</b></div>
                  </div>
                  <p className="muted" style={{ fontSize: 14 }}>Free cancellation up to 2 hours before the slot. Payment at the counter or online from your account.</p>
                </div>
              )}

              {err && <p className="field__err" style={{ marginTop: 24 }}>{err}</p>}
              <div className="row between appt__nav">
                {step > 0 ? <button className="mono link-u" onClick={() => setStep(step - 1)}>← Back</button> : <span />}
                {step < 3 ? <Btn onClick={next}>Continue</Btn> : <Btn variant="signal" onClick={confirm} disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</Btn>}
              </div>
            </div>

            <aside className="appt__aside">
              <span className="label">Summary</span>
              <dl>
                <div><dt className="mono muted">For</dt><dd>{who === 'self' ? `${user.name} (you)` : patient?.name || '—'}</dd></div>
                <div><dt className="mono muted">Doctor</dt><dd>{doc?.name ?? '—'}</dd></div>
                <div><dt className="mono muted">When</dt><dd className="num">{date ? `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}${slot ? ` · ${slot}` : ''}` : '—'}</dd></div>
                <div><dt className="mono muted">Fee</dt><dd className="num">{doc ? `₹${doc.fee}` : '—'}</dd></div>
              </dl>
              <Link to="/live" className="mono link-u">Check live OPD wait times <Arrow size={12} /></Link>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
