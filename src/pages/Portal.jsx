import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { DOCTORS, PACKAGES, EMERGENCY, deptName } from '../data/site.js';
import { Btn, Field, Portrait, Arrow } from '../components/ui.jsx';
import { openCallback } from '../components/CallbackDrawer.jsx';
import { useStore } from '../lib/store.js';
import { useNow } from '../lib/hooks.js';
import { request, downloadPdf } from '../lib/authApi.js';

const BLOOD = ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Not sure'];
const PROFILE_FIELDS = ['name', 'email', 'dob', 'gender', 'blood', 'allergies', 'ecName', 'ecPhone', 'address', 'abha', 'notify'];

export const fmtPhone = (u) => {
  if (!u?.phone) return '';
  if (u.type === 'international') return u.phone;
  const p = String(u.phone).replace(/^\+?91(?=\d{10}$)/, '');
  return `+91 ${p.slice(0, 5)} ${p.slice(5)}`;
};
// Stable, readable patient ID from the phone number (Phase 2: real UHID from the hospital system)
const uhid = (u) => 'AH-' + String(u.passport || u.phone || '0').replace(/\D/g, '').slice(-6).padStart(6, '0');
const apptTime = (a) => new Date(`${a.date}T${a.slot}:00`);
const greet = (h) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');

const ACTIONS = [
  { to: '/appointment', t: 'Book appointment', s: 'In person or video', i: '📅' },
  { to: '/services/blood-test-at-home', t: 'Tests at home', s: 'Sample from your door', i: '🧪' },
  { to: '/reports', t: 'Lab reports', s: 'Download with OTP', i: '📄' },
  { to: '/which-doctor', t: 'Which doctor?', s: 'Symptom guide', i: '🩺' },
  { to: '/health-checkups', t: 'Health check-ups', s: 'Packages from ₹1,499', i: '❤️' },
  { cb: true, t: 'Call me back', s: 'Within 30 minutes', i: '📞' },
];

export default function Portal() {
  const { user, live, logout, saveProfile, cancel: cancelAppt } = useAuth();
  const [tab, setTab] = useState('appointments');
  const [labReports] = useStore('labReports', []); // demo mode only
  const [liveReports, setLiveReports] = useState([]);
  const [dl, setDl] = useState('');
  useEffect(() => {
    if (!live) return;
    request('GET', '/me/reports', undefined, user.token).then((r) => setLiveReports(r.reports)).catch(() => {});
  }, [live, user?.token]); // eslint-disable-line react-hooks/exhaustive-deps
  const downloadReport = async (r) => {
    setDl(r.id);
    try { await downloadPdf(`/me/reports/${encodeURIComponent(r.id)}/pdf`, user.token); }
    catch (e) { window.alert(e.message); } finally { setDl(''); }
  };
  const [, setAllAppts] = useStore('appointments', []);
  const now = useNow(60000);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [form, setForm] = useState(() => ({
    name: user?.name ?? '', email: user?.email ?? '', dob: user?.dob ?? '', gender: user?.gender ?? '', blood: user?.blood ?? '',
    allergies: user?.allergies ?? '', ecName: user?.ecName ?? '', ecPhone: user?.ecPhone ?? '', address: user?.address ?? '', abha: user?.abha ?? '',
    notify: user?.notify !== false,
  }));
  // the database copy can arrive after first paint: follow it until the patient starts editing
  const dirty = useRef(false);
  const profileKey = PROFILE_FIELDS.map((k) => user?.[k] ?? '').join('|');
  useEffect(() => { if (user && !dirty.current) setForm(Object.fromEntries(PROFILE_FIELDS.map((k) => [k, k === 'notify' ? user.notify !== false : user[k] ?? '']))); }, [profileKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const appts = useMemo(() => [...(user?.appointments ?? [])].sort((a, b) => apptTime(a) - apptTime(b)), [user?.appointments]);
  if (!user) return <Navigate to="/login" replace />;

  const first = (user.name || 'there').split(' ')[0];
  const upcoming = appts.filter((a) => apptTime(a) >= new Date(now.getTime() - 30 * 60000));
  const past = appts.filter((a) => !upcoming.includes(a)).reverse();
  const next = upcoming[0];
  const nextDoc = next && DOCTORS.find((d) => d.id === next.doctor);
  const myPhone = String(user.phone || '').replace(/\D/g, '').slice(-10);
  const myReports = live ? liveReports : labReports.filter((r) => String(r.phone).slice(-10) === myPhone);

  // profile completeness
  const checks = [
    ['Mobile verified', !!user.phone],
    ['Name', !!user.name && user.name !== 'Patient'],
    ['Email', !!user.email],
    ['Date of birth', !!user.dob],
    ['Blood group', !!user.blood],
    ['Emergency contact', !!user.ecPhone],
    ['ABHA ID', !!user.abha],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  const pct = Math.round((done / checks.length) * 100);

  const cancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      await cancelAppt(id);
      setAllAppts((all) => all.map((a) => (a.id === id ? { ...a, status: 'Cancelled' } : a))); // admin demo store (until admin moves to the database)
    } catch (e) { window.alert(e.message); }
  };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setFormErr('');
    try {
      await saveProfile({ ...form, name: form.name.trim() || user.name });
      dirty.current = false;
      setSaved(true); setTimeout(() => setSaved(false), 1800);
    } catch (e2) { setFormErr(e2.message); } finally { setSaving(false); }
  };
  const setF = (k) => (e) => { dirty.current = true; setForm({ ...form, [k]: e.target.value }); };
  const mins = next ? Math.round((apptTime(next) - now) / 60000) : 0;
  const until = mins <= 0 ? 'Now' : mins < 60 ? `in ${mins} min` : mins < 1440 ? `in ${Math.round(mins / 60)} h` : `in ${Math.round(mins / 1440)} days`;
  const TABS = [['appointments', 'Appointments', upcoming.length], ['records', 'Reports', myReports.length], ['family', 'Family', user.family?.length || 0], ['profile', 'Profile', 0]];

  return (
    <section className="section--tight pd">
      <div className="wrap">
        {/* ---------- header ---------- */}
        <header className="pd__head">
          <div className="pd__who">
            {user.picture ? <img className="pd__avatar" src={user.picture} alt="" referrerPolicy="no-referrer" /> : <span className="pd__avatar" aria-hidden="true">{first[0]?.toUpperCase()}</span>}
            <div>
              <p className="muted">{greet(now.getHours())}</p>
              <h1 className="display d-l">Hello, <em>{first}.</em></h1>
              <div className="pd__meta">
                <span>{user.type === 'international' ? `Passport ${user.passport}` : fmtPhone(user)} <i className="pd__ok">✓ verified</i></span>
                <span>Patient ID <b className="num">{uhid(user)}</b></span>
                {user.abha ? <span>ABHA linked ✓</span> : <button className="link-u" onClick={() => setTab('profile')}>Link ABHA</button>}
              </div>
            </div>
          </div>
          <div className="row"><Btn to="/appointment">New appointment</Btn><button className="link-u" onClick={logout}>Log out</button></div>
        </header>

        {/* ---------- quick actions ---------- */}
        <nav className="pd__actions" aria-label="Quick actions">
          {ACTIONS.map((a) => {
            const inner = <><i aria-hidden="true">{a.i}</i><b>{a.t}</b><span>{a.s}</span></>;
            return a.cb
              ? <button key={a.t} className="pd__act" onClick={openCallback}>{inner}</button>
              : <Link key={a.t} to={a.to} className="pd__act">{inner}</Link>;
          })}
        </nav>

        <div className="pd__grid">
          {/* ---------- main column ---------- */}
          <div className="pd__main">
            {next ? (
              <article className="pd__next">
                <div className="pd__next-top"><span className="label">Next appointment</span><span className="pd__until">{until}</span></div>
                <div className="pd__next-body">
                  {nextDoc && <Portrait doctor={nextDoc} />}
                  <div>
                    <p className="display d-s">{nextDoc?.name}</p>
                    <p className="muted">{deptName(nextDoc?.dept)} · for {next.patient?.name ?? first}</p>
                    <dl className="pd__facts">
                      <div><dt>Date</dt><dd>{apptTime(next).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</dd></div>
                      <div><dt>Time</dt><dd className="num">{next.slot}</dd></div>
                      <div><dt>Token</dt><dd className="num">#{next.token}</dd></div>
                      <div><dt>Type</dt><dd>{next.mode === 'video' ? 'Video' : 'In person'}</dd></div>
                    </dl>
                  </div>
                </div>
                <div className="row">
                  {next.mode === 'video'
                    ? <VideoJoin a={next} now={now} />
                    : <Link to="/contact" className="btn btn--sm"><span>Get directions</span><Arrow /></Link>}
                  <Link to="/live" className="btn btn--sm btn--ghost"><span>Track OPD queue</span></Link>
                  <button className="link-u" onClick={() => cancel(next.id)}>Cancel</button>
                </div>
                <p className="pd__tip">Arrive 15 minutes early and bring old reports and a photo ID.</p>
              </article>
            ) : (
              <article className="pd__next pd__next--empty">
                <span className="label">No upcoming visits</span>
                <p className="display d-s">Feeling unwell, or due for a check-up?</p>
                <p className="muted">Book in under a minute, or let our symptom guide suggest the right doctor.</p>
                <div className="row"><Btn to="/appointment">Book appointment</Btn><Link to="/which-doctor" className="link-u">Not sure which doctor?</Link></div>
              </article>
            )}

            <div className="pd__tabs" role="tablist">
              {TABS.map(([k, l, n]) => (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{n > 0 && <em>{n}</em>}</button>
              ))}
            </div>

            {tab === 'appointments' && (
              appts.length ? (
                <div className="pd__list">
                  {upcoming.length > 0 && <h3 className="pd__sub">Upcoming</h3>}
                  {upcoming.map((a) => <ApptRow key={a.id} a={a} onCancel={cancel} />)}
                  {past.length > 0 && <h3 className="pd__sub">Past visits</h3>}
                  {past.map((a) => <ApptRow key={a.id} a={a} past />)}
                </div>
              ) : <Empty title="No appointments yet." text="Your bookings, tokens and visit history will show here." cta={<Btn to="/appointment">Book your first</Btn>} />
            )}

            {tab === 'records' && (
              myReports.length ? (
                <div className="pd__list">
                  {myReports.map((r) => (
                    <div key={r.id} className="pd__row">
                      <span className="pd__ico" aria-hidden="true">📄</span>
                      <span><b>{r.test}</b><small>{r.id} · {new Date(r.date + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{r.patient && r.patient !== user.name ? ` · for ${r.patient}` : ''}</small></span>
                      <span className={`pd__pill ${r.status === 'Ready' ? 'is-ok' : ''}`}>{r.status}</span>
                      {r.status !== 'Ready' ? <span className="muted pd__small">Processing</span>
                        : live ? <button className="btn btn--sm btn--ghost" onClick={() => downloadReport(r)} disabled={dl === r.id}><span>{dl === r.id ? 'Opening…' : 'Download'}</span></button>
                          : <Link to="/reports" className="btn btn--sm btn--ghost"><span>Download</span></Link>}
                    </div>
                  ))}
                </div>
              ) : <Empty title="No reports yet." text="Lab and radiology reports linked to your mobile number appear here as soon as the lab publishes them." cta={<Btn to="/services/blood-test-at-home" variant="ghost">Book a test at home</Btn>} />
            )}

            {tab === 'family' && (
              user.family?.length ? (
                <div className="pd__list">
                  {user.family.map((m, i) => (
                    <div key={i} className="pd__row">
                      <span className="pd__avatar pd__avatar--sm" aria-hidden="true">{m.name[0]}</span>
                      <span><b>{m.name}</b><small>{m.relation} · {m.age} yrs · {m.gender}</small></span>
                      <span />
                      <Link className="btn btn--sm btn--ghost" to="/appointment?for=other"><span>Book for {m.name.split(' ')[0]}</span></Link>
                    </div>
                  ))}
                </div>
              ) : <Empty title="Add your family." text="Book for parents, children or your partner. Everyone you book for is saved here, so next time it’s one tap." cta={<Btn to="/appointment?for=other" variant="ghost">Book for someone else</Btn>} />
            )}

            {tab === 'profile' && (
              <form className="pd__form form-grid" onSubmit={save}>
                <Field label="Full name"><input className="input" value={form.name} onChange={setF('name')} autoComplete="name" /></Field>
                <Field label="Mobile (verified)"><input className="input" value={user.type === 'international' ? user.phone : fmtPhone(user)} disabled /></Field>
                <Field label="Email"><input className="input" type="email" value={form.email} onChange={setF('email')} autoComplete="email" /></Field>
                <Field label="Date of birth"><input className="input" type="date" value={form.dob} onChange={setF('dob')} max={new Date().toLocaleDateString('en-CA')} /></Field>
                <Field label="Gender"><select className="input" value={form.gender} onChange={setF('gender')}><option value="">Select</option><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option></select></Field>
                <Field label="Blood group"><select className="input" value={form.blood} onChange={setF('blood')}><option value="">Select</option>{BLOOD.map((b) => <option key={b}>{b}</option>)}</select></Field>
                <Field label="Allergies (medicines, food)" className="full"><input className="input" placeholder="e.g. Penicillin, peanuts. Leave empty if none" value={form.allergies} onChange={setF('allergies')} /></Field>
                <Field label="Emergency contact name"><input className="input" value={form.ecName} onChange={setF('ecName')} /></Field>
                <Field label="Emergency contact mobile"><div className="input-prefix"><span className="num">+91</span><input className="input" inputMode="numeric" maxLength={10} value={form.ecPhone} onChange={(e) => setForm({ ...form, ecPhone: e.target.value.replace(/\D/g, '') })} /></div></Field>
                <Field label="Address" className="full"><textarea className="input" value={form.address} onChange={setF('address')} /></Field>
                <Field label="ABHA (Ayushman Bharat Health Account) ID" className="full"><input className="input" placeholder="14-digit ABHA number" value={form.abha} onChange={setF('abha')} /></Field>
                {live && (
                  <div className="consent full"><label>
                    <input type="checkbox" checked={form.notify} onChange={(e) => { dirty.current = true; setForm({ ...form, notify: e.target.checked }); }} />
                    <span>Send me appointment reminders. Booking confirmations, cancellations and “report ready” messages are always sent, because they are about your care.</span>
                  </label></div>
                )}
                {formErr && <p className="field__err full">{formErr}</p>}
                <div className="full row"><Btn type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</Btn>{saved && <span className="pd__ok">Saved ✓</span>}</div>
              </form>
            )}
          </div>

          {/* ---------- side column ---------- */}
          <aside className="pd__side">
            <section className="pd__card">
              <div className="row between"><b>Your profile</b><span className="num pd__pct">{pct}%</span></div>
              <div className="pd__bar"><span style={{ width: `${pct}%` }} /></div>
              <ul className="pd__checks">
                {checks.map(([l, ok]) => <li key={l} className={ok ? 'is-ok' : ''}>{ok ? '✓' : '○'} {l}</li>)}
              </ul>
              {pct < 100 && <button className="link-u" onClick={() => setTab('profile')}>Complete profile →</button>}
            </section>

            <section className="pd__card">
              <b>Health card</b>
              <dl className="pd__health">
                <div><dt>Blood group</dt><dd>{user.blood || '—'}</dd></div>
                <div><dt>Age</dt><dd>{user.dob ? Math.floor((now - new Date(user.dob)) / 3.15576e10) + ' yrs' : '—'}</dd></div>
                <div className="full"><dt>Allergies</dt><dd>{user.allergies || 'None recorded'}</dd></div>
                <div className="full"><dt>Emergency contact</dt><dd>{user.ecPhone ? `${user.ecName || 'Contact'} · +91 ${user.ecPhone}` : 'Not added'}</dd></div>
              </dl>
            </section>

            <section className="pd__card pd__card--promo">
              <span className="label">Recommended</span>
              <b>{PACKAGES[1].name} health check</b>
              <p>{PACKAGES[1].tests} tests including ECG, thyroid and vitamin levels. Sample collection from home.</p>
              <div className="row between"><span className="num pd__price">₹{PACKAGES[1].price.toLocaleString('en-IN')}</span><Link to="/health-checkups" className="btn btn--sm"><span>View</span><Arrow /></Link></div>
            </section>

            <section className="pd__card pd__card--sos">
              <b>In an emergency</b>
              <p>Don’t book online. Call us, 24×7.</p>
              <a href={`tel:${EMERGENCY[0].phone}`} className="btn btn--signal btn--block"><span>Call {EMERGENCY[0].phone}</span></a>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
}

// The video room opens 15 minutes before the slot and stays open for an hour after it starts.
const videoOpen = (a, now) => !!a.videoUrl && now >= apptTime(a).getTime() - 15 * 60000 && now <= apptTime(a).getTime() + 60 * 60000;

function VideoJoin({ a, now }) {
  const t = typeof now === 'number' ? now : (now?.getTime?.() ?? Date.now());
  if (!a.videoUrl) return <span className="muted pd__small">The video link appears here once your booking is confirmed.</span>;
  if (videoOpen(a, t)) return <a className="btn btn--sm" href={a.videoUrl} target="_blank" rel="noopener noreferrer"><span>Join video call</span><Arrow /></a>;
  return <button className="btn btn--sm" disabled title="Opens 15 minutes before your slot"><span>Video call opens 15 min before</span></button>;
}

function ApptRow({ a, past, onCancel }) {
  const d = DOCTORS.find((x) => x.id === a.doctor);
  const t = apptTime(a);
  return (
    <div className={`pd__row ${past ? 'is-past' : ''}`}>
      <span className="pd__date"><b className="num">{t.getDate()}</b><small>{t.toLocaleDateString('en-IN', { month: 'short' })}</small></span>
      <span><b>{d?.name}</b><small>{deptName(d?.dept)} · {a.slot} · for {a.patient?.name}{!past && ` · token #${a.token}`}</small></span>
      <span className={`pd__pill ${past ? '' : 'is-ok'}`}>{past ? 'Completed' : a.mode === 'video' ? 'Video' : 'Booked'}</span>
      {!past && a.mode === 'video' && videoOpen(a, Date.now()) && <a className="btn btn--sm" href={a.videoUrl} target="_blank" rel="noopener noreferrer"><span>Join</span></a>}
      {past
        ? <Link to={`/appointment?doctor=${a.doctor}`} className="btn btn--sm btn--ghost"><span>Book again</span></Link>
        : <button className="link-u pd__small" onClick={() => onCancel(a.id)}>Cancel</button>}
    </div>
  );
}

const Empty = ({ title, text, cta }) => (
  <div className="pd__empty"><p className="display d-s">{title}</p><p className="muted">{text}</p>{cta}</div>
);
