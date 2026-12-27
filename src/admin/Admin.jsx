import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Routes, Route, NavLink, Link, Navigate, useNavigate } from 'react-router-dom';
import { DOCTORS, DEPARTMENTS, DEFAULT_BEDS, DEFAULT_OPS, BLOOD_STOCK, deptName, saveDoctorOverride } from '../data/site.js';
import { useStore } from '../lib/store.js';
import { syncLiveStatus } from '../lib/liveSync.js';
import { Portrait, OtpInput } from '../components/ui.jsx';
import { seedDemoData, clearDemoData } from './seed.js';
import { FEEDBACK_TOPICS, topicOf } from '../data/feedback.js';
import { LIVE, staffApi, staffLogin, loadStaff, storeStaff, uploadReportFile, uploadDoctorPhoto } from './api.js';
import './admin.css';

// ------------------------------------------------------------------
// Staff panel.
// LIVE (API server running): real staff accounts with passwords, every
//   role checked on the server, data from the database, audit log.
// DEMO (no server): any staff ID and 6-digit code, data in this browser.
// ------------------------------------------------------------------

// Settings holds "change password" for everyone in LIVE mode; staff accounts are admin-only.
const ROLES = {
  admin: { label: 'Administrator', tabs: ['dashboard', 'appointments', 'requests', 'feedback', 'doctors', 'live', 'reports', ...(LIVE ? ['messages'] : []), 'settings'] },
  reception: { label: 'Front desk', tabs: ['dashboard', 'appointments', 'requests', 'live', ...(LIVE ? ['messages', 'settings'] : [])] },
  doctor: { label: 'Doctor', tabs: ['dashboard', 'appointments', ...(LIVE ? ['settings'] : [])] },
  lab: { label: 'Lab & blood bank', tabs: ['dashboard', 'reports', 'live', ...(LIVE ? ['settings'] : [])] },
};

/* ================= data: database in LIVE mode, this browser in DEMO ================= */
const DataCtx = createContext(null);
const useData = () => useContext(DataCtx);

function useAdminData(staff, onExpired) {
  const [demoAppts, setDemoAppts] = useStore('appointments', []);
  const [demoReqs, setDemoReqs] = useStore('requests', []);
  const [demoFb, setDemoFb] = useStore('feedback', []);
  const [beds, setBeds] = useStore('beds', DEFAULT_BEDS);       // LIVE: filled by syncLiveStatus()
  const [ops, setOpsStore] = useStore('ops', DEFAULT_OPS);
  const [blood, setBloodStore] = useStore('bloodStock', BLOOD_STOCK);
  const [live, setLive] = useState({ appts: [], reqs: [], fb: [], loaded: !LIVE, error: '' });
  const role = staff?.role;

  const fail = useCallback((e) => { if (e?.status === 401) onExpired(); else window.alert(e?.message || 'Something went wrong.'); }, [onExpired]);

  const load = useCallback(async () => {
    if (!LIVE || !staff) return;
    try {
      const [a, r, f] = await Promise.all([
        ['admin', 'reception', 'doctor'].includes(role) ? staffApi('GET', '/appointments') : { appointments: [] },
        ['admin', 'reception'].includes(role) ? staffApi('GET', '/requests') : { requests: [] },
        role === 'admin' ? staffApi('GET', '/feedback') : { feedback: [] },
        syncLiveStatus(),
      ]);
      setLive({ appts: a.appointments, reqs: r.requests, fb: f.feedback, loaded: true, error: '' });
    } catch (e) {
      if (e.status === 401) onExpired();
      else setLive((l) => ({ ...l, loaded: true, error: e.message }));
    }
  }, [staff?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  // refresh every 30 s so new bookings and requests appear without reloading
  useEffect(() => {
    if (!LIVE || !staff) return;
    load();
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30_000);
    return () => clearInterval(id);
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (call) => { try { await call(); } catch (e) { fail(e); } await load(); };
  // live numbers: show the change at once, save it, and re-read the truth only if saving failed
  const quiet = (call) => call().catch((e) => { fail(e); syncLiveStatus(); });

  return {
    appts: LIVE ? live.appts : demoAppts,
    reqs: LIVE ? live.reqs : demoReqs,
    fb: LIVE ? live.fb : demoFb,
    beds, ops, blood, loaded: live.loaded, error: live.error, reload: load,
    setApptStatus: (id, s) => (LIVE
      ? act(() => staffApi('POST', `/appointments/${encodeURIComponent(id)}/status`, { status: s }))
      : setDemoAppts((all) => all.map((a) => (a.id === id ? { ...a, status: s } : a)))),
    setReqStatus: (id, s) => (LIVE
      ? act(() => staffApi('PATCH', `/requests/${encodeURIComponent(id)}`, { status: s }))
      : setDemoReqs((all) => all.map((r) => (r.id === id ? { ...r, status: s } : r)))),
    updateFeedback: (id, patch) => (LIVE
      ? act(() => staffApi('PATCH', `/feedback/${encodeURIComponent(id)}`, patch))
      : setDemoFb((all) => all.map((x) => (x.id === id ? { ...x, ...patch } : x)))),
    setBed: (name, free) => { setBeds(beds.map((b) => (b.name === name ? { ...b, free } : b))); if (LIVE) quiet(() => staffApi('PATCH', '/beds', { ward: name, free })); },
    setOps: (patch) => { setOpsStore({ ...ops, ...patch }); if (LIVE) quiet(() => staffApi('PATCH', '/ops', patch)); },
    setBlood: (group, units) => { setBloodStore(blood.map((b) => (b.group === group ? { ...b, units } : b))); if (LIVE) quiet(() => staffApi('PATCH', '/blood', { group, units })); },
    saveDoctor: async (id, patch) => {
      if (LIVE) { try { await staffApi('PATCH', `/doctors/${id}`, patch); } catch (e) { fail(e); return false; } }
      saveDoctorOverride(id, patch);
      return true;
    },
  };
}
const TABS = {
  dashboard: ['Dashboard', '▦'], appointments: ['Appointments', '◷'], requests: ['Requests', '✉'], feedback: ['Feedback', '★'],
  doctors: ['Doctors', '✚'], live: ['Live status', '◉'], reports: ['Lab reports', '▤'], messages: ['Messages', '✆'], settings: ['Settings', '⚙'],
};
const STATUS_TONE = { Resolved: 'ok', sent: 'ok', queued: 'new', sending: 'warn', failed: 'off', cancelled: 'off', not_sent: 'warn', New: 'new', Booked: 'new', 'In progress': 'warn', Arrived: 'warn', Done: 'ok', Completed: 'ok', Cancelled: 'off', 'No show': 'off', Ready: 'ok', Processing: 'warn', Active: 'ok', Off: 'off' };

const today = () => new Date().toLocaleDateString('en-CA');
const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
const fmtDate = (ymd) => new Date(ymd + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const Pill = ({ s, label }) => <span className={`apill apill--${STATUS_TONE[s] ?? 'new'}`}>{label ?? s}</span>;

/* ================= login ================= */
function StaffLogin({ onIn }) {
  return LIVE ? <PasswordLogin onIn={onIn} /> : <DemoLogin onIn={onIn} />;
}

function PasswordLogin({ onIn }) {
  const [f, setF] = useState({ id: '', pw: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!/^[A-Z]{2,4}\d{2,5}$/i.test(f.id.trim())) return setErr('Enter your staff ID, for example ADM001');
    if (!f.pw) return setErr('Enter your password');
    setBusy(true); setErr('');
    try {
      const r = await staffLogin(f.id.trim(), f.pw);
      const staff = { ...r.staff, token: r.token, mustChange: r.mustChangePassword };
      storeStaff(staff);
      onIn(staff);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };
  return (
    <div className="alog">
      <div className="alog__card">
        <Link to="/" className="alog__brand"><span className="alog__mark">A</span>Alpine Hospital<small>Staff panel</small></Link>
        <form onSubmit={submit} className="aform" noValidate>
          <h1>Staff sign in</h1>
          <label><span>Staff ID</span><input className="ainput" value={f.id} onChange={(e) => setF({ ...f, id: e.target.value })} placeholder="ADM001" autoComplete="username" autoCapitalize="characters" /></label>
          <label><span>Password</span>
            <span className="apw">
              <input className="ainput" type={show ? 'text' : 'password'} value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} autoComplete="current-password" />
              <button type="button" className="alink" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </span>
          </label>
          {err && <p className="aerr">{err}</p>}
          <button className="abtn abtn--block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="ahint">Forgot your password? Ask an administrator to reset it. After 5 wrong tries the account locks for 15 minutes.</p>
        </form>
      </div>
    </div>
  );
}

function DemoLogin({ onIn }) {
  const [f, setF] = useState({ id: '', role: 'admin', doctor: DOCTORS[0].id });
  const [step, setStep] = useState(0);
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const send = (e) => {
    e.preventDefault();
    if (!/^[A-Z]{2,4}\d{2,5}$/i.test(f.id.trim())) return setErr('Enter your staff ID, for example ADM001');
    setErr(''); setStep(1);
  };
  const verify = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) return setErr('Enter the 6-digit code');
    const staff = { id: f.id.toUpperCase(), role: f.role, doctor: f.role === 'doctor' ? f.doctor : null,
      name: f.role === 'doctor' ? DOCTORS.find((d) => d.id === f.doctor).name : ROLES[f.role].label };
    sessionStorage.setItem('alpine.staff', JSON.stringify(staff));
    onIn(staff);
  };
  return (
    <div className="alog">
      <div className="alog__card">
        <Link to="/" className="alog__brand"><span className="alog__mark">A</span>Alpine Hospital<small>Staff panel</small></Link>
        {step === 0 ? (
          <form onSubmit={send} className="aform" noValidate>
            <h1>Staff sign in</h1>
            <label><span>Staff ID</span><input className="ainput" value={f.id} onChange={(e) => setF({ ...f, id: e.target.value })} placeholder="ADM001" autoComplete="username" /></label>
            <label><span>Role</span>
              <select className="ainput" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
              </select>
            </label>
            {f.role === 'doctor' && (
              <label><span>Doctor</span>
                <select className="ainput" value={f.doctor} onChange={(e) => setF({ ...f, doctor: e.target.value })}>
                  {DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
            )}
            {err && <p className="aerr">{err}</p>}
            <button className="abtn abtn--block">Send code to registered phone</button>
            <p className="ahint">Demo build: any staff ID like ADM001 and any 6-digit code works. Real staff accounts arrive in Phase 2.</p>
          </form>
        ) : (
          <form onSubmit={verify} className="aform" noValidate>
            <h1>Enter code</h1>
            <p className="amuted">We sent a 6-digit code to the phone registered for <b>{f.id.toUpperCase()}</b>.</p>
            <OtpInput value={otp} onChange={setOtp} />
            {err && <p className="aerr">{err}</p>}
            <button className="abtn abtn--block">Sign in</button>
            <button type="button" className="alink" onClick={() => { setStep(0); setOtp(''); }}>Change staff ID</button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ================= dashboard ================= */
function Dashboard({ staff }) {
  const { appts, reqs, beds, ops } = useData();
  const mine = staff.doctor ? appts.filter((a) => a.doctor === staff.doctor) : appts;
  const todays = mine.filter((a) => a.date === today() && a.status !== 'Cancelled');
  const newReqs = reqs.filter((r) => r.status === 'New');
  const icu = beds.find((b) => b.name === 'ICU');
  const byType = Object.entries(reqs.reduce((m, r) => ({ ...m, [r.type]: (m[r.type] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...byType.map(([, n]) => n));
  const urgent = reqs.filter((r) => r.status === 'New' && /ambulance|blood request/i.test(r.type));

  return (
    <>
      <header className="ahead"><div><h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {staff.name.replace(/^Dr\. /, 'Dr ')}</h1><p className="amuted">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div></header>
      {urgent.length > 0 && !staff.doctor && (
        <Link to="/admin/requests" className="aalert"><b>{urgent.length} urgent</b> {urgent.map((u) => `${u.type} · ${u.data.Name ?? u.data.Patient}`).join(' · ')} <span>Open →</span></Link>
      )}
      <div className="akpis">
        <div className="akpi"><span>Today’s appointments</span><b>{todays.length}</b><small>{todays.filter((a) => a.status === 'Arrived').length} arrived</small></div>
        {!staff.doctor && <div className="akpi"><span>New requests</span><b>{newReqs.length}</b><small>{reqs.length} in total</small></div>}
        <div className="akpi"><span>ICU beds free</span><b>{icu?.free ?? 0}</b><small>of {icu?.total ?? 0}</small></div>
        <div className="akpi"><span>Avg OPD wait</span><b>{ops.opdWait}<i> min</i></b><small>{ops.ambulances} ambulances on standby</small></div>
      </div>
      <div className="agrid2">
        <section className="acard">
          <div className="acard__h"><h2>Today’s OPD</h2><Link to="/admin/appointments" className="alink">All appointments →</Link></div>
          {todays.length ? (
            <ul className="alist">
              {todays.sort((a, b) => a.slot.localeCompare(b.slot)).slice(0, 8).map((a) => (
                <li key={a.id}><span className="anum">{a.slot}</span><span><b>{a.patient?.name}</b><small>{staff.doctor ? a.reason : `${a.doctorName} · ${deptName(a.dept)}`}</small></span><Pill s={a.status} /></li>
              ))}
            </ul>
          ) : <p className="aempty">No appointments today.</p>}
        </section>
        {!staff.doctor ? (
          <section className="acard">
            <div className="acard__h"><h2>Requests by type</h2><Link to="/admin/requests" className="alink">Inbox →</Link></div>
            <ul className="abars">
              {byType.map(([t, n]) => <li key={t}><span>{t}</span><i style={{ width: `${(n / max) * 100}%` }} /><b>{n}</b></li>)}
            </ul>
            <h3 className="asub">Latest</h3>
            <ul className="alist">
              {reqs.slice(0, 4).map((r) => <li key={r.id}><span className="anum">{ago(r.at)}</span><span><b>{r.type}</b><small>{r.data.Name ?? r.data.Patient}</small></span><Pill s={r.status} /></li>)}
            </ul>
          </section>
        ) : (
          <section className="acard">
            <div className="acard__h"><h2>Your week</h2></div>
            <ul className="alist">
              {[...new Set(mine.map((a) => a.date))].sort().slice(0, 6).map((d) => (
                <li key={d}><span className="anum">{fmtDate(d)}</span><span><b>{mine.filter((a) => a.date === d && a.status !== 'Cancelled').length} patients</b></span></li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/* ================= appointments ================= */
function Appointments({ staff }) {
  const { appts, setApptStatus } = useData();
  const [when, setWhen] = useState('today');
  const [status, setStatus] = useState('all');
  const [dept, setDept] = useState('all');
  const [q, setQ] = useState('');
  const tomorrow = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('en-CA'); })();
  const list = appts
    .filter((a) => !staff.doctor || a.doctor === staff.doctor)
    .filter((a) => when === 'all' || (when === 'today' ? a.date === today() : when === 'tomorrow' ? a.date === tomorrow : a.date > tomorrow))
    .filter((a) => status === 'all' || a.status === status)
    .filter((a) => dept === 'all' || a.dept === dept)
    .filter((a) => !q || `${a.id} ${a.patient?.name} ${a.doctorName} ${a.bookedBy}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));
  const set = (id, s) => { if (s !== 'Cancelled' || window.confirm('Cancel this appointment? The slot opens up for other patients.')) setApptStatus(id, s); };
  const canCancel = staff.role !== 'doctor';

  return (
    <>
      <header className="ahead"><div><h1>Appointments</h1><p className="amuted">{list.length} shown{LIVE && ' · updates every 30 seconds'}</p></div></header>
      <div className="afilters">
        <div className="aseg">{[['today', 'Today'], ['tomorrow', 'Tomorrow'], ['later', 'Later'], ['all', 'All']].map(([k, l]) => <button key={k} aria-pressed={when === k} onClick={() => setWhen(k)}>{l}</button>)}</div>
        <select className="ainput" value={status} onChange={(e) => setStatus(e.target.value)}>{['all', 'Booked', 'Arrived', 'Completed', 'No show', 'Cancelled'].map((s) => <option key={s} value={s}>{s === 'all' ? 'Any status' : s}</option>)}</select>
        {!staff.doctor && <select className="ainput" value={dept} onChange={(e) => setDept(e.target.value)}><option value="all">All departments</option>{DEPARTMENTS.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select>}
        <input className="ainput" placeholder="Search patient, ID, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="acard atable-wrap">
        <table className="atable">
          <thead><tr><th>Time</th><th>Patient</th>{!staff.doctor && <th>Doctor</th>}<th>Reason</th><th>Type</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id}>
                <td><b className="anum">{a.slot}</b><small>{fmtDate(a.date)}</small></td>
                <td><b>{a.patient?.name}</b><small>{a.patient?.age ? `${a.patient.age} y · ${a.patient.gender ?? ''}` : ''} · {a.id}</small></td>
                {!staff.doctor && <td>{a.doctorName ?? a.doctor}<small>{deptName(a.dept)}</small></td>}
                <td>{a.reason || '—'}</td>
                <td>{a.mode === 'video' ? (a.videoUrl ? <a className="alink" href={a.videoUrl} target="_blank" rel="noopener noreferrer">Start video ↗</a> : 'Video') : 'In person'}</td>
                <td><Pill s={a.status} /></td>
                <td className="aact">
                  {a.status === 'Booked' && <button className="abtn abtn--sm" onClick={() => set(a.id, 'Arrived')}>Mark arrived</button>}
                  {a.status === 'Arrived' && <button className="abtn abtn--sm" onClick={() => set(a.id, 'Completed')}>Complete</button>}
                  {LIVE && a.status === 'Booked' && a.date <= today() && <button className="abtn abtn--sm abtn--ghost" onClick={() => set(a.id, 'No show')}>No show</button>}
                  {canCancel && ['Booked', 'Arrived'].includes(a.status) && <button className="abtn abtn--sm abtn--ghost" onClick={() => set(a.id, 'Cancelled')}>Cancel</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="aempty">Nothing matches these filters.</p>}
      </div>
    </>
  );
}

/* ================= requests inbox ================= */
function Requests() {
  const { reqs, setReqStatus } = useData();
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('open');
  const types = [...new Set(reqs.map((r) => r.type))];
  const list = reqs.filter((r) => (type === 'all' || r.type === type) && (status === 'all' || (status === 'open' ? r.status !== 'Done' : r.status === 'Done')));
  const set = setReqStatus;

  return (
    <>
      <header className="ahead"><div><h1>Requests</h1><p className="amuted">Everything patients send from the website: call backs, ambulances, home services, blood and donors.</p></div></header>
      <div className="afilters">
        <div className="aseg">{[['open', 'Open'], ['all', 'All'], ['done', 'Done']].map(([k, l]) => <button key={k} aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>)}</div>
        <select className="ainput" value={type} onChange={(e) => setType(e.target.value)}><option value="all">All types ({reqs.length})</option>{types.map((t) => <option key={t} value={t}>{t} ({reqs.filter((r) => r.type === t).length})</option>)}</select>
      </div>
      <div className="areqs">
        {list.map((r) => {
          const phone = r.data.Phone;
          const urgent = /ambulance|blood request/i.test(r.type) && r.status === 'New';
          return (
            <article key={r.id} className={`acard areq ${urgent ? 'is-urgent' : ''}`}>
              <div className="areq__h"><b>{r.type}</b><Pill s={r.status} /></div>
              <dl>{Object.entries(r.data).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <div className="areq__f">
                <span className="amuted">{r.id} · {ago(r.at)}</span>
                <span className="aact">
                  {phone && <a className="abtn abtn--sm abtn--ghost" href={`tel:${phone}`}>Call</a>}
                  {r.status === 'New' && <button className="abtn abtn--sm" onClick={() => set(r.id, 'In progress')}>Take it</button>}
                  {r.status !== 'Done' && <button className="abtn abtn--sm" onClick={() => set(r.id, 'Done')}>Mark done</button>}
                  {r.status === 'Done' && <button className="abtn abtn--sm abtn--ghost" onClick={() => set(r.id, 'New')}>Reopen</button>}
                </span>
              </div>
            </article>
          );
        })}
        {!list.length && <p className="aempty">Inbox clear.</p>}
      </div>
    </>
  );
}

/* ================= feedback ================= */
function FbStars({ n }) {
  if (!n) return <span className="amuted">No rating</span>;
  return <span className="afb__stars" aria-label={`${n} of 5 stars`}>{'★★★★★'.slice(0, n)}<i>{'★★★★★'.slice(n)}</i></span>;
}
function FbCard({ x, onUpdate }) {
  const [note, setNote] = useState(x.note ?? '');
  const t = topicOf(x.topic);
  const set = (status) => onUpdate(x.id, { status });
  return (
    <article className={`acard areq afb ${x.serious && x.status !== 'Resolved' ? 'is-serious' : ''}`}>
      <div className="areq__h">
        <b>{t?.label ?? x.topicLabel ?? x.topic}{x.serious && <span className="afb__flag">Serious</span>}</b>
        <Pill s={x.status} />
      </div>
      <FbStars n={x.rating} />
      <p className="afb__msg">{x.message}</p>
      <dl>
        {x.about && <div><dt>About</dt><dd>{x.about}</dd></div>}
        {x.visitDate && <div><dt>Visit date</dt><dd>{fmtDate(x.visitDate)}</dd></div>}
        <div><dt>From</dt><dd>{x.anonymous ? 'Anonymous' : [x.name, x.phone].filter(Boolean).join(' · ') || 'No name given'}{x.wantsReply && <span className="afb__reply">Wants a call back</span>}</dd></div>
        {x.page && <div><dt>Sent from</dt><dd className="amuted">{x.page}</dd></div>}
      </dl>
      <label className="afb__note">
        <span>Staff note (only staff see this)</span>
        <textarea className="ainput" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was done, who called back…" />
      </label>
      <div className="areq__f">
        <span className="amuted">{x.id} · {ago(x.at)}</span>
        <span className="aact">
          {note !== (x.note ?? '') && <button className="abtn abtn--sm abtn--ghost" onClick={() => onUpdate(x.id, { note })}>Save note</button>}
          {x.phone && !x.anonymous && <a className="abtn abtn--sm abtn--ghost" href={`tel:${x.phone}`}>Call</a>}
          {x.status === 'New' && <button className="abtn abtn--sm" onClick={() => set('In progress')}>Take it</button>}
          {x.status !== 'Resolved' && <button className="abtn abtn--sm" onClick={() => set('Resolved')}>Resolve</button>}
          {x.status === 'Resolved' && <button className="abtn abtn--sm abtn--ghost" onClick={() => set('New')}>Reopen</button>}
        </span>
      </div>
    </article>
  );
}
function Feedback() {
  const { fb, updateFeedback } = useData();
  const [status, setStatus] = useState('open');
  const [topic, setTopic] = useState('all');
  const rated = fb.filter((x) => x.rating);
  const avg = rated.length ? (rated.reduce((s, x) => s + x.rating, 0) / rated.length).toFixed(1) : '–';
  const month = fb.filter((x) => new Date(x.at) > new Date(Date.now() - 30 * 864e5)).length;
  const seriousOpen = fb.filter((x) => x.serious && x.status !== 'Resolved').length;
  const list = fb
    .filter((x) => (topic === 'all' || x.topic === topic) && (status === 'all' || (status === 'open' ? x.status !== 'Resolved' : x.status === 'Resolved')))
    .sort((a, b) => (b.serious && b.status !== 'Resolved') - (a.serious && a.status !== 'Resolved') || new Date(b.at) - new Date(a.at));
  return (
    <>
      <header className="ahead"><div><h1>Feedback</h1><p className="amuted">What patients and visitors send with the Feedback button on the website. Only administrators see this page. Serious reports (misbehaviour, safety) come first.</p></div></header>
      <div className="akpis">
        <div className="akpi"><span>Average rating</span><b>{avg}<i> / 5</i></b><small>{rated.length} rated</small></div>
        <div className="akpi"><span>Last 30 days</span><b>{month}</b><small>{fb.length} in total</small></div>
        <div className="akpi"><span>Open</span><b>{fb.filter((x) => x.status !== 'Resolved').length}</b><small>{fb.filter((x) => x.wantsReply && x.status !== 'Resolved').length} want a call back</small></div>
        <div className={`akpi ${seriousOpen ? 'akpi--alert' : ''}`}><span>Serious, open</span><b>{seriousOpen}</b><small>misbehaviour, safety</small></div>
      </div>
      <div className="afilters">
        <div className="aseg">{[['open', 'Open'], ['all', 'All'], ['done', 'Resolved']].map(([k, l]) => <button key={k} aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>)}</div>
        <select className="ainput" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="all">All topics ({fb.length})</option>
          {FEEDBACK_TOPICS.map((tp) => <option key={tp.key} value={tp.key}>{tp.label} ({fb.filter((x) => x.topic === tp.key).length})</option>)}
        </select>
      </div>
      <div className="areqs">
        {list.map((x) => <FbCard key={x.id + (x.note ?? '')} x={x} onUpdate={updateFeedback} />)}
        {!list.length && <p className="aempty">{fb.length ? 'Nothing here.' : 'No feedback yet. It appears here as soon as someone uses the Feedback button on the website.'}</p>}
      </div>
    </>
  );
}

/* ================= doctors ================= */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function Doctors() {
  const { saveDoctor } = useData();
  const [, force] = useState(0);
  const [q, setQ] = useState('');
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(null);
  const save = async (id, patch) => {
    if (!(await saveDoctor(id, patch))) return force((n) => n + 1);
    force((n) => n + 1); setSaved(id); setTimeout(() => setSaved(null), 1400);
  };
  const list = DOCTORS.filter((d) => !q || `${d.name} ${deptName(d.dept)}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <header className="ahead"><div><h1>Doctors</h1><p className="amuted">Changes show on the website straight away{LIVE ? ', on every device within a minute' : ''}. Use “Edit profile” for the photo, title, qualifications, achievements and about text.</p></div></header>
      <div className="afilters"><input className="ainput" placeholder="Search doctor or department…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="acard atable-wrap">
        <table className="atable">
          <thead><tr><th>Doctor</th><th>OPD days</th><th>Fee (₹)</th><th>Online booking</th><th /></tr></thead>
          <tbody>
            {list.map((d) => [
              <tr key={d.id} className={d.paused ? 'is-dim' : ''}>
                <td><div className="adoc"><Portrait doctor={d} /><span><b>{d.name}</b><small>{deptName(d.dept)} · {d.years} yrs</small></span></div></td>
                <td><div className="adays">{DAYS.map((day) => (
                  <button key={day} aria-pressed={d.days.includes(day)} onClick={() => save(d.id, { days: d.days.includes(day) ? d.days.filter((x) => x !== day) : DAYS.filter((x) => x === day || d.days.includes(x)) })}>{day[0]}</button>
                ))}</div></td>
                <td><input className="ainput ainput--sm" type="number" min="0" step="50" defaultValue={d.fee} onBlur={(e) => +e.target.value !== d.fee && save(d.id, { fee: +e.target.value })} /></td>
                <td><label className="aswitch"><input type="checkbox" checked={!d.paused} onChange={(e) => save(d.id, { paused: !e.target.checked })} /><span />{d.paused ? 'Paused' : 'Open'}</label></td>
                <td className="aact">
                  {saved === d.id ? <span className="aok">Saved ✓</span> : <Link to={`/doctors/${d.id}`} target="_blank" className="alink">View ↗</Link>}
                  {LIVE && <button className="abtn abtn--sm abtn--ghost" onClick={() => setEditing(editing === d.id ? null : d.id)}>{editing === d.id ? 'Close' : 'Edit profile'}</button>}
                </td>
              </tr>,
              editing === d.id && <tr key={`${d.id}-edit`} className="aedit-row"><td colSpan={5}><DoctorEditor d={d} onSaved={() => { force((n) => n + 1); setSaved(d.id); setTimeout(() => setSaved(null), 1400); }} /></td></tr>,
            ])}
          </tbody>
        </table>
      </div>
    </>
  );
}

const lines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);
function DoctorEditor({ d, onSaved }) {
  const { saveDoctor } = useData();
  const [f, setF] = useState({
    title: d.title ?? '', years: d.years ?? 0, qual: (d.qual ?? []).join('\n'), langs: (d.langs ?? []).join(', '),
    achievements: (d.achievements ?? []).join('\n'), intro: d.intro ?? '',
  });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(d.photo);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pick = (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setErr('Use a JPG, PNG or WebP photo.');
    if (file.size > 3 * 1024 * 1024) return setErr('The photo is larger than 3 MB.');
    setErr(''); setPhoto(file); setPreview(URL.createObjectURL(file));
  };
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try {
      if (photo) {
        setBusy('Uploading photo…');
        const r = await uploadDoctorPhoto(d.id, photo);
        saveDoctorOverride(d.id, { photo: r.doctor.photo });
      }
      setBusy('Saving…');
      const ok = await saveDoctor(d.id, {
        title: f.title, years: Number(f.years), qual: lines(f.qual), langs: f.langs.split(',').map((x) => x.trim()).filter(Boolean),
        achievements: lines(f.achievements), intro: f.intro,
      });
      if (ok) onSaved(); else setErr('Could not save. Check the fields and try again.');
    } catch (e2) { setErr(e2.message); } finally { setBusy(''); }
  };
  return (
    <form className="aedit" onSubmit={submit} noValidate>
      <div className="aedit__photo">
        {preview ? <img src={preview} alt={`Portrait of ${d.name}`} /> : <span className="amuted">No photo</span>}
        <label className="abtn abtn--sm abtn--ghost" style={{ cursor: 'pointer' }}>Change photo<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files[0])} /></label>
        <small>JPG, PNG or WebP, up to 3 MB. A portrait (taller than wide) looks best.</small>
      </div>
      <div className="aedit__fields">
        <label><span>Title</span><input className="ainput" value={f.title} onChange={set('title')} placeholder="e.g. Senior Consultant, Cardiology" /></label>
        <label><span>Years of experience</span><input className="ainput" type="number" min="0" max="70" value={f.years} onChange={set('years')} /></label>
        <label><span>Languages <i className="amuted" style={{ fontStyle: 'normal', fontWeight: 400 }}>(comma separated)</i></span><input className="ainput" value={f.langs} onChange={set('langs')} placeholder="Hindi, English, Garhwali" /></label>
        <label><span>Qualifications <i className="amuted" style={{ fontStyle: 'normal', fontWeight: 400 }}>(one per line)</i></span><textarea className="ainput" rows={4} value={f.qual} onChange={set('qual')} /></label>
        <label className="aedit__wide"><span>Achievements <i className="amuted" style={{ fontStyle: 'normal', fontWeight: 400 }}>(one per line, up to 8)</i></span><textarea className="ainput" rows={5} value={f.achievements} onChange={set('achievements')} /></label>
        <label className="aedit__wide"><span>About <i className="amuted" style={{ fontStyle: 'normal', fontWeight: 400 }}>({f.intro.length}/900)</i></span><textarea className="ainput" rows={4} maxLength={900} value={f.intro} onChange={set('intro')} /></label>
        {err && <p className="aerr aedit__wide">{err}</p>}
        <div className="aedit__wide"><button className="abtn" disabled={!!busy}>{busy || 'Save profile'}</button></div>
      </div>
    </form>
  );
}

/* ================= live status ================= */
function Stepper({ value, onChange, min = 0, max = 999 }) {
  return (
    <span className="astep">
      <button onClick={() => onChange(Math.max(min, value - 1))} aria-label="Decrease">−</button>
      <b className="anum">{value}</b>
      <button onClick={() => onChange(Math.min(max, value + 1))} aria-label="Increase">+</button>
    </span>
  );
}
function Live({ staff }) {
  const { beds, ops, blood, setBed, setOps, setBlood } = useData();
  const showBeds = staff.role !== 'lab';
  return (
    <>
      <header className="ahead"><div><h1>Live status</h1><p className="amuted">These numbers feed the public Live page, the home page strip and the blood bank page.</p></div><Link to={staff.role === 'lab' ? '/services/blood-bank' : '/live'} target="_blank" className="alink">See public page ↗</Link></header>
      {showBeds && (
        <div className="agrid2">
          <section className="acard">
            <div className="acard__h"><h2>Beds free</h2></div>
            <ul className="arows">
              {beds.map((b) => (
                <li key={b.name}><span>{b.name}<small>{b.total} total</small></span>
                  <Stepper value={b.free} max={b.total} onChange={(v) => setBed(b.name, v)} /></li>
              ))}
            </ul>
          </section>
          <section className="acard">
            <div className="acard__h"><h2>OPD and ambulances</h2></div>
            <ul className="arows">
              <li><span>Average OPD wait<small>minutes</small></span><Stepper value={ops.opdWait} onChange={(v) => setOps({ opdWait: v })} /></li>
              <li><span>Ambulances on standby<small>ready to dispatch</small></span><Stepper value={ops.ambulances} max={20} onChange={(v) => setOps({ ambulances: v })} /></li>
            </ul>
          </section>
        </div>
      )}
      <section className="acard" style={{ marginTop: 20 }}>
        <div className="acard__h"><h2>Blood bank stock</h2><span className="amuted">units · below 8 shows as “Low”</span></div>
        <div className="ablood">
          {blood.map((b) => (
            <div key={b.group} className={b.units === 0 ? 'is-out' : b.units < 8 ? 'is-low' : ''}>
              <b>{b.group}</b>
              <Stepper value={b.units} onChange={(v) => setBlood(b.group, v)} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/* ================= patient messages ================= */
const MSG_STATUS = { sent: 'Sent', queued: 'Scheduled', sending: 'Sending', failed: 'Failed', cancelled: 'Cancelled', not_sent: 'Not sent' };
const CH = { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email' };
const fmtWhen = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Messages() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('All');
  const [open, setOpen] = useState(null);
  const load = useCallback(() => staffApi('GET', '/messages').then(setD).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  const retry = async (m) => {
    try { await staffApi('POST', `/messages/${m.id}/retry`); setTimeout(load, 1500); } catch (e) { setErr(e.message); }
  };
  const list = (d?.messages ?? []).filter((m) => filter === 'All' || MSG_STATUS[m.status] === filter);
  const counts = (d?.messages ?? []).reduce((a, m) => ({ ...a, [m.status]: (a[m.status] ?? 0) + 1 }), {});
  return (
    <>
      <header className="ahead"><div><h1>Messages</h1><p className="amuted">Every WhatsApp, SMS and email the hospital sends to patients: confirmations, reminders, cancellations, reports and request receipts.</p></div></header>
      {d && !d.mode.channel && (
        <p className="aalert aalert--info"><span className="aalert__text">
          <b>No message provider connected yet.</b> Messages are created and listed here as “Not sent”, but nothing reaches patients.
          Connect WhatsApp Cloud API or MSG91 SMS in the server settings (see README), then use “Send again” for any you still need.
        </span></p>
      )}
      {d?.mode.channel && <p className="aalert aalert--info"><span className="aalert__text">Sending by <b>{CH[d.mode.channel]}</b>{d.mode.email ? ' and email' : ''}.</span></p>}
      {err && <p className="aerr">{err}</p>}
      <div className="afilters">
        {['All', 'Sent', 'Scheduled', 'Not sent', 'Failed', 'Cancelled'].map((f) => (
          <button key={f} className={`achip ${filter === f ? 'is-on' : ''}`} onClick={() => setFilter(f)}>
            {f}{f !== 'All' && counts[Object.keys(MSG_STATUS).find((k) => MSG_STATUS[k] === f)] ? ` · ${counts[Object.keys(MSG_STATUS).find((k) => MSG_STATUS[k] === f)]}` : ''}
          </button>
        ))}
      </div>
      <section className="acard atable-wrap">
        {!d ? <p className="aempty">Loading…</p> : (
          <table className="atable atable--compact">
            <thead><tr><th>Message</th><th>To</th><th>When</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id}>
                  <td>
                    <button className="alink" onClick={() => setOpen(open === m.id ? null : m.id)}><b>{m.template}</b></button>
                    <small>{m.ref} · {CH[m.channel]}</small>
                    {open === m.id && <p className="amsg">{m.body}</p>}
                  </td>
                  <td className="anum">{m.to}</td>
                  <td>{m.status === 'queued' ? <>at {fmtWhen(m.sendAfter)}</> : fmtWhen(m.sentAt ?? m.at)}</td>
                  <td><Pill s={m.status} label={MSG_STATUS[m.status]} />{m.error && <small title={m.error}>{m.error.length > 60 ? m.error.slice(0, 60) + '…' : m.error}</small>}</td>
                  <td className="aact">{['failed', 'not_sent'].includes(m.status) && <button className="abtn abtn--sm abtn--ghost" onClick={() => retry(m)}>Send again</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {d && !list.length && <p className="aempty">No messages{filter !== 'All' ? ` marked ${filter.toLowerCase()}` : ' yet'}.</p>}
      </section>
    </>
  );
}

/* ================= lab reports ================= */
const TESTS = ['Complete blood count', 'Lipid profile', 'HbA1c', 'Thyroid profile (T3, T4, TSH)', 'Liver function test', 'Kidney function test', 'Vitamin D', 'Urine routine', 'Chest X-ray', 'ECG'];
const CATS = ['Pathology', 'Radiology', 'Cardiology', 'Other'];
const guessCat = (t) => (/x-?ray|mri|ct\b|ultrasound|usg|scan|mammo/i.test(t) ? 'Radiology' : /ecg|echo|tmt|holter/i.test(t) ? 'Cardiology' : 'Pathology');
const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Reports() {
  return LIVE ? <LiveReports /> : <DemoReports />;
}

function LiveReports() {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ patient: '', phone: '', test: '', category: 'Pathology', file: null });
  const [formKey, setFormKey] = useState(0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState('');
  const [q, setQ] = useState('');
  const load = () => staffApi('GET', '/reports').then((r) => setList(r.reports)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const pickFile = (file) => {
    if (file && file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) { setErr('Choose a PDF file.'); return setF({ ...f, file: null }); }
    if (file && file.size > 10 * 1024 * 1024) { setErr('The PDF is larger than 10 MB.'); return setF({ ...f, file: null }); }
    setErr(''); setF({ ...f, file });
  };

  const add = async (e) => {
    e.preventDefault();
    if (f.patient.trim().length < 2 || f.test.trim().length < 2) return setErr('Patient name and test are required');
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setErr('Enter the patient\u2019s 10-digit mobile number');
    setErr(''); setDone('');
    let code;
    try {
      setBusy('Saving…');
      code = (await staffApi('POST', '/reports', { patient: f.patient, phone: f.phone, test: f.test, category: f.category })).report.id;
      if (f.file) { setBusy('Uploading PDF…'); await uploadReportFile(code, f.file); }
      setDone(f.file ? `${code} is ready. The patient can now download it from their account or the Reports page.` : `${code} saved as Processing. Attach the PDF when the result is ready.`);
      setF({ patient: '', phone: '', test: '', category: 'Pathology', file: null }); setFormKey((k) => k + 1);
    } catch (e2) {
      setErr(code ? `${code} was created, but the PDF did not upload: ${e2.message} Use “Attach PDF” in the list to try again.` : e2.message);
    } finally { setBusy(''); load(); }
  };

  const attach = async (r, file) => {
    if (!file) return;
    setBusy(`Uploading ${r.id}…`); setErr(''); setDone('');
    try { await uploadReportFile(r.id, file); setDone(`${r.id} is ready.`); } catch (e2) { setErr(e2.message); } finally { setBusy(''); load(); }
  };
  const withdraw = async (r) => {
    if (!window.confirm(`Withdraw ${r.id} (${r.test} for ${r.patient})? The PDF is deleted and the patient can no longer see it.`)) return;
    try { await staffApi('DELETE', `/reports/${r.id}`); setDone(`${r.id} withdrawn.`); } catch (e2) { setErr(e2.message); } finally { load(); }
  };

  const shown = (list ?? []).filter((r) => !q || `${r.id} ${r.patient} ${r.phone} ${r.test}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <header className="ahead"><div><h1>Lab reports</h1><p className="amuted">Attach the finished PDF and the patient can download it after verifying their mobile number. Files are stored privately.</p></div></header>
      <div className="agrid2 agrid2--wide">
        <section className="acard">
          <div className="acard__h"><h2>New report</h2></div>
          <form className="aform" onSubmit={add} noValidate key={formKey}>
            <label><span>Patient name</span><input className="ainput" value={f.patient} onChange={(e) => setF({ ...f, patient: e.target.value })} /></label>
            <label><span>Mobile number</span><input className="ainput" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></label>
            <label><span>Test</span><input className="ainput" list="tests" value={f.test} onChange={(e) => setF({ ...f, test: e.target.value, category: guessCat(e.target.value) })} placeholder="e.g. Lipid profile" /></label>
            <datalist id="tests">{TESTS.map((t) => <option key={t} value={t} />)}</datalist>
            <label><span>Type</span><select className="ainput" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label><span>Report PDF <i className="amuted" style={{ fontStyle: 'normal', fontWeight: 400 }}>(leave empty if the result is not ready yet)</i></span>
              <input className="ainput" type="file" accept="application/pdf,.pdf" onChange={(e) => pickFile(e.target.files[0] ?? null)} /></label>
            {err && <p className="aerr">{err}</p>}
            {done && <p className="aok">{done}</p>}
            <button className="abtn abtn--block" disabled={!!busy}>{busy || (f.file ? 'Publish report' : 'Save as processing')}</button>
            <p className="ahint">Check the mobile number twice: the report goes to whoever verifies that number. Patients are not sent an SMS yet; that comes with notifications.</p>
          </form>
        </section>
        <section className="acard atable-wrap">
          <div className="afilters" style={{ padding: '8px 4px 0' }}><input className="ainput" placeholder="Search name, mobile, report no…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {list === null ? <p className="aempty">Loading…</p> : (
            <table className="atable atable--compact">
              <thead><tr><th>Report</th><th>Patient</th><th>Date</th><th>Status</th><th /></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.test}</b><small>{r.id} · {r.category}{r.size ? ` · ${kb(r.size)}` : ''}</small></td>
                    <td>{r.patient}<small>{r.phone.replace(/^(\d{2})\d{5}/, '$1•••••')}</small></td>
                    <td>{fmtDate(r.date)}</td>
                    <td><Pill s={r.status} /></td>
                    <td className="aact">
                      <label className="abtn abtn--sm abtn--ghost" style={{ cursor: 'pointer' }}>
                        {r.file ? 'Replace PDF' : 'Attach PDF'}
                        <input type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { attach(r, e.target.files[0]); e.target.value = ''; }} />
                      </label>
                      <button className="abtn abtn--sm abtn--ghost" onClick={() => withdraw(r)}>Withdraw</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {list && !shown.length && <p className="aempty">{q ? 'Nothing matches.' : 'No reports yet.'}</p>}
        </section>
      </div>
    </>
  );
}

function DemoReports() {
  const [list, setList] = useStore('labReports', []);
  const [f, setF] = useState({ patient: '', phone: '', test: '', file: null });
  const [err, setErr] = useState('');
  const add = (e) => {
    e.preventDefault();
    if (!f.patient.trim() || !f.test.trim()) return setErr('Patient name and test are required');
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setErr('Enter the patient’s 10-digit mobile number');
    if (!f.file) return setErr('Attach the report PDF');
    setErr('');
    setList([{ id: 'LR-' + Math.floor(20000 + Math.random() * 9999), patient: f.patient, phone: f.phone, test: f.test, file: f.file.name, date: today(), status: 'Ready' }, ...list]);
    setF({ patient: '', phone: '', test: '', file: null });
    e.target.reset();
  };
  const set = (id, s) => setList(list.map((r) => (r.id === id ? { ...r, status: s } : r)));
  return (
    <>
      <header className="ahead"><div><h1>Lab reports</h1><p className="amuted">Demo mode. Patients open reports on the Reports page with an OTP.</p></div></header>
      <div className="agrid2 agrid2--wide">
        <section className="acard">
          <div className="acard__h"><h2>Upload report</h2></div>
          <form className="aform" onSubmit={add} noValidate>
            <label><span>Patient name</span><input className="ainput" value={f.patient} onChange={(e) => setF({ ...f, patient: e.target.value })} /></label>
            <label><span>Mobile number</span><input className="ainput" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></label>
            <label><span>Test</span><input className="ainput" list="tests" value={f.test} onChange={(e) => setF({ ...f, test: e.target.value })} placeholder="e.g. Lipid profile" /></label>
            <datalist id="tests">{['Complete blood count', 'Lipid profile', 'HbA1c', 'Thyroid profile (T3, T4, TSH)', 'Liver function test', 'Kidney function test', 'Vitamin D', 'Urine routine', 'Chest X-ray', 'ECG'].map((t) => <option key={t} value={t} />)}</datalist>
            <label><span>Report PDF</span><input className="ainput" type="file" accept="application/pdf" onChange={(e) => setF({ ...f, file: e.target.files[0] ?? null })} /></label>
            {err && <p className="aerr">{err}</p>}
            <button className="abtn abtn--block">Publish and notify patient</button>
            <p className="ahint">Demo build: the file is not stored. Phase 2 saves it to secure storage.</p>
          </form>
        </section>
        <section className="acard atable-wrap">
          <table className="atable">
            <thead><tr><th>Report</th><th>Patient</th><th>Date</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.test}</b><small>{r.id}{r.file ? ` · ${r.file}` : ''}</small></td>
                  <td>{r.patient}<small>{r.phone.replace(/^(\d{2})\d{5}/, '$1•••••')}</small></td>
                  <td>{fmtDate(r.date)}</td>
                  <td><Pill s={r.status} /></td>
                  <td className="aact">{r.status === 'Processing' && <button className="abtn abtn--sm" onClick={() => set(r.id, 'Ready')}>Mark ready</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}

/* ================= settings ================= */
function Settings({ staff, onPasswordChanged }) {
  if (LIVE) {
    return (
      <>
        <header className="ahead"><div><h1>Settings</h1><p className="amuted">Signed in as {staff.name} · {staff.id}</p></div></header>
        <ChangePassword staff={staff} onChanged={onPasswordChanged} />
        {staff.role === 'admin' && <StaffAccounts me={staff} />}
      </>
    );
  }
  return <DemoSettings />;
}

function ChangePassword({ staff, onChanged }) {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (f.next !== f.again) return setMsg({ err: 'The two new passwords do not match.' });
    setBusy(true); setMsg({});
    try {
      await staffApi('POST', '/password', { current: f.current, next: f.next });
      setF({ current: '', next: '', again: '' });
      setMsg({ ok: 'Password changed. Other devices signed in with your account have been signed out.' });
      onChanged();
    } catch (e2) { setMsg({ err: e2.message }); } finally { setBusy(false); }
  };
  return (
    <section className="acard" style={{ maxWidth: 640 }} id="password">
      <h2>{staff.mustChange ? 'Choose your own password' : 'Change password'}</h2>
      {staff.mustChange && <p className="amuted" style={{ margin: '8px 0 0' }}>You signed in with a temporary password. Pick one only you know.</p>}
      <form className="aform" onSubmit={submit} noValidate style={{ marginTop: 16 }}>
        <label><span>Current password</span><input className="ainput" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></label>
        <label><span>New password</span><input className="ainput" type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></label>
        <label><span>New password again</span><input className="ainput" type="password" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} /></label>
        <p className="ahint">At least 10 characters, with letters and a number. A short sentence is easy to remember and hard to guess.</p>
        {msg.err && <p className="aerr">{msg.err}</p>}
        {msg.ok && <p className="aok">{msg.ok}</p>}
        <button className="abtn" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </section>
  );
}

const ROLE_HELP = { admin: 'Everything, including staff accounts', reception: 'Appointments, requests, beds and OPD', doctor: 'Their own appointments only', lab: 'Lab reports and blood stock' };
function StaffAccounts({ me }) {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ name: '', role: 'reception', doctorId: DOCTORS[0].id, phone: '' });
  const [err, setErr] = useState('');
  const [reveal, setReveal] = useState(null); // { id, name, password }: shown once
  const load = () => staffApi('GET', '/accounts').then((r) => setList(r.staff)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const add = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const r = await staffApi('POST', '/accounts', { ...f, phone: f.phone || undefined });
      setReveal({ id: r.staff.id, name: r.staff.name, password: r.tempPassword });
      setF({ ...f, name: '', phone: '' }); load();
    } catch (e2) { setErr(e2.message); }
  };
  const reset = async (s) => {
    if (!window.confirm(`Give ${s.name} (${s.id}) a new temporary password? They will be signed out everywhere.`)) return;
    try { const r = await staffApi('POST', `/accounts/${s.id}/reset`, {}); setReveal({ id: s.id, name: s.name, password: r.tempPassword }); load(); } catch (e2) { setErr(e2.message); }
  };
  const toggle = async (s) => {
    if (s.active && !window.confirm(`Switch off ${s.name}'s account? They are signed out at once and cannot sign in until switched back on.`)) return;
    try { await staffApi('PATCH', `/accounts/${s.id}`, { active: !s.active }); load(); } catch (e2) { setErr(e2.message); }
  };
  const docName = (id) => DOCTORS.find((d) => d.id === id)?.name;
  return (
    <section className="acard" style={{ marginTop: 20 }}>
      <div className="acard__h"><h2>Staff accounts</h2><span className="amuted">{list ? `${list.filter((s) => s.active).length} active` : 'Loading…'}</span></div>
      {reveal && (
        <div className="areveal" role="status">
          <b>Temporary password for {reveal.name} ({reveal.id})</b>
          <code>{reveal.password}</code>
          <p>Give it to them in person or by phone. It is shown only now. They will be asked to choose their own after signing in.</p>
          <button className="alink" onClick={() => setReveal(null)}>Done, hide it</button>
        </div>
      )}
      {list && (
        <div className="atable-wrap">
          <table className="atable atable--compact">
            <thead><tr><th>Staff</th><th>Role</th><th>Signed in</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'is-dim'}>
                  <td><b>{s.name}</b><small>{s.id}{s.phone ? ` · ${s.phone}` : ''}</small></td>
                  <td>{ROLES[s.role]?.label}{s.doctor && <small>{docName(s.doctor)}</small>}</td>
                  <td>{s.lastLogin ? ago(s.lastLogin) : 'Never'}</td>
                  <td><Pill s={s.active ? 'Active' : 'Off'} /></td>
                  <td className="aact">
                    <button className="abtn abtn--sm abtn--ghost" onClick={() => reset(s)} title="Give a new temporary password">Reset</button>
                    {s.id !== me.id && <button className="abtn abtn--sm abtn--ghost" onClick={() => toggle(s)}>{s.active ? 'Switch off' : 'Switch on'}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h3 className="asub">Add a staff member</h3>
      <form className="aform aform--row" onSubmit={add} noValidate>
        <label><span>Full name</span><input className="ainput" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label><span>Role</span>
          <select className="ainput" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
          </select>
        </label>
        {f.role === 'doctor' && (
          <label><span>Doctor</span>
            <select className="ainput" value={f.doctorId} onChange={(e) => setF({ ...f, doctorId: e.target.value })}>
              {DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        )}
        <label><span>Mobile (optional)</span><input className="ainput" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></label>
        <p className="ahint">Can see: {ROLE_HELP[f.role]}.</p>
        {err && <p className="aerr">{err}</p>}
        <button className="abtn">Create account</button>
      </form>
    </section>
  );
}

function DemoSettings() {
  const [done, setDone] = useState(false);
  return (
    <>
      <header className="ahead"><div><h1>Settings</h1></div></header>
      <section className="acard" style={{ maxWidth: 640 }}>
        <h2>Demo data</h2>
        <p className="amuted" style={{ margin: '8px 0 16px' }}>Everything in this panel is stored in this browser only. Resetting removes test bookings and requests and puts the sample data back.</p>
        <button className="abtn abtn--ghost" onClick={() => { clearDemoData(); seedDemoData(); setDone(true); setTimeout(() => window.location.reload(), 600); }}>{done ? 'Reset ✓' : 'Reset demo data'}</button>
      </section>
      <section className="acard" style={{ maxWidth: 640, marginTop: 20 }}>
        <h2>Coming in Phase 2</h2>
        <ul className="aplain">
          <li>Real staff accounts, with roles checked on the server</li>
          <li>Audit log of every change (who, what, when)</li>
          <li>Add and edit doctors, services, packages and emergency numbers</li>
          <li>SMS and WhatsApp notifications to patients</li>
          <li>Exports for MIS reports</li>
        </ul>
      </section>
    </>
  );
}

/* ================= shell ================= */
export default function Admin() {
  const [staff, setStaff] = useState(() => { const s = loadStaff(); return LIVE && !s?.token ? null : s; });
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const expired = useCallback(() => { storeStaff(null); setStaff(null); }, []);
  const data = useAdminData(staff, expired);
  useEffect(() => {
    if (!LIVE) seedDemoData();
    document.title = 'Staff panel · Alpine Hospital';
    return () => { document.title = 'Alpine Hospital — Dehradun'; };
  }, []);
  // LIVE: confirm the saved session is still valid (and the role unchanged) on load
  useEffect(() => {
    if (!LIVE || !staff?.token) return;
    staffApi('GET', '/me').then((r) => {
      const s = { ...r.staff, token: staff.token, mustChange: r.mustChangePassword };
      storeStaff(s); setStaff(s);
    }).catch((e) => { if (e.status === 401) expired(); });
  }, [staff?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!staff) return <StaffLogin onIn={setStaff} />;
  const tabs = ROLES[staff.role].tabs;
  const newCount = data.reqs.filter((r) => r.status === 'New').length;
  const newFb = data.fb.filter((x) => x.status === 'New').length;
  const logout = () => { if (LIVE) staffApi('POST', '/logout', {}).catch(() => {}); storeStaff(null); setStaff(null); nav('/admin'); };
  const passwordChanged = () => { const s = { ...staff, mustChange: false }; storeStaff(s); setStaff(s); };
  const page = (k, el) => (tabs.includes(k) ? el : <Navigate to="/admin" replace />);

  return (
    <DataCtx.Provider value={data}>
    <div className="adm">
      <aside className={`aside ${menu ? 'is-open' : ''}`}>
        <Link to="/admin" className="alog__brand alog__brand--side"><span className="alog__mark">A</span>Alpine<small>Staff panel</small></Link>
        <nav onClick={() => setMenu(false)}>
          {tabs.map((k) => (
            <NavLink key={k} to={k === 'dashboard' ? '/admin' : `/admin/${k}`} end className="aside__a">
              <i aria-hidden="true">{TABS[k][1]}</i>{TABS[k][0]}{k === 'requests' && newCount > 0 && <em>{newCount}</em>}{k === 'feedback' && newFb > 0 && <em>{newFb}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="aside__me">
          <b>{staff.name}</b><small>{ROLES[staff.role].label} · {staff.id}</small>
          <div className="aside__links"><Link to="/" target="_blank">Website ↗</Link><button onClick={logout}>Sign out</button></div>
        </div>
      </aside>
      <button className="aburger" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}>☰</button>
      <main className="amain">
        {staff.mustChange && (
          <Link to="/admin/settings#password" className="aalert aalert--info"><b>Temporary password.</b> Choose your own password before you carry on. <span>Settings →</span></Link>
        )}
        {data.error && <p className="aalert aalert--info" role="alert"><b>Could not load the latest data.</b> {data.error} <button className="alink" onClick={data.reload}>Try again</button></p>}
        <Routes>
          <Route index element={<Dashboard staff={staff} />} />
          <Route path="appointments" element={page('appointments', <Appointments staff={staff} />)} />
          <Route path="requests" element={page('requests', <Requests />)} />
          <Route path="feedback" element={page('feedback', <Feedback />)} />
          <Route path="doctors" element={page('doctors', <Doctors />)} />
          <Route path="live" element={page('live', <Live staff={staff} />)} />
          <Route path="reports" element={page('reports', <Reports />)} />
          <Route path="messages" element={page('messages', <Messages />)} />
          <Route path="settings" element={page('settings', <Settings staff={staff} onPasswordChanged={passwordChanged} />)} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
    </DataCtx.Provider>
  );
}
