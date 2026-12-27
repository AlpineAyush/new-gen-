// Phase 3: API test suite. Run with the API server running:  npm run server  (then)  npm test
//
// - Makes its own temporary staff and patients straight in the database and removes everything
//   it created at the end (also when a test fails).
// - Never sends a real login code: code sending is only tried with a wrong captcha.
// - Does not call the AI unless TEST_AI=1 (each call uses the Gemini quota).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('..', import.meta.url);
const S = (f) => import(new URL(`server/${f}`, ROOT).href);
await S('env.js');
const { db, storage } = await S('db.js');
const { newToken, sha256, hashPassword, istNow, addDays } = await S('util.js');
const { SLOT_TIMES, DAY_KEYS } = await import(new URL('src/data/slots.js', ROOT).href);

const API = process.env.TEST_API || 'http://localhost:8787/api';
const TAG = 'PHASE3-TEST';
const STARTED = new Date().toISOString();
const made = { staff: [], patients: [] };

async function call(method, path, body, token, { raw, type } = {}) {
  const r = await fetch(API + path, {
    method,
    headers: { ...(body !== undefined || raw ? { 'Content-Type': type || 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await r.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: r.status, data, headers: r.headers };
}

async function makeStaff(code, role, extra = {}) {
  const pw = `Temp-${newToken().slice(0, 12)}-9`;
  const row = await db.insert('staff', { staff_code: code, name: `${TAG} ${role}`, role, password_hash: await hashPassword(pw), password_set_at: new Date().toISOString(), ...extra });
  made.staff.push(row.id);
  const r = await call('POST', '/staff/login', { staffId: code, password: pw });
  assert.equal(r.status, 200, `staff login for ${code}: ${r.data.message}`);
  return { token: r.data.token, pw, id: row.id };
}
async function makePatient(phone, name) {
  const p = await db.insert('patients', { name, phone });
  made.patients.push(p.id);
  const token = newToken();
  await db.insert('sessions', { token_hash: sha256(token), patient_id: p.id, expires_at: new Date(Date.now() + 3600e3).toISOString() });
  return { token, id: p.id };
}

const ctx = {};
before(async () => {
  const health = await fetch(API + '/health').catch(() => null);
  if (!health?.ok) throw new Error(`API server is not running at ${API}. Start it with: npm run server`);
  // a doctor that takes bookings, and the next OPD day for them (tomorrow or later, so no slot has passed)
  const docs = await db.select('doctors', { accepting_bookings: 'eq.true' }, { select: 'id,opd_days', order: 'id' });
  const today = istNow().date;
  for (const d of docs) {
    for (let i = 1; i < 7; i++) {
      const date = addDays(today, i);
      if (d.opd_days.includes(DAY_KEYS[new Date(date + 'T00:00:00Z').getUTCDay()])) { ctx.doc = d.id; ctx.date = date; break; }
    }
    if (ctx.doc) break;
  }
  ctx.other = docs.find((d) => d.id !== ctx.doc)?.id;
  ctx.admin = await makeStaff('ADM931', 'admin');
  ctx.desk = await makeStaff('FD931', 'reception');
  ctx.doctor = await makeStaff('DOC931', 'doctor', { doctor_id: ctx.doc });
  ctx.otherDoctor = await makeStaff('DOC932', 'doctor', { doctor_id: ctx.other });
  ctx.pat = await makePatient('+916000000931', `${TAG} Patient A`);
  ctx.pat2 = await makePatient('+916000000932', `${TAG} Patient B`);
});

after(async () => {
  const del = async (table, filter) => { try { await db.remove(table, filter); } catch (e) { console.error(`cleanup ${table}:`, e.message); } };
  await del('appointments', { reason: `eq.${TAG}` });
  if (made.patients.length) await del('appointments', { patient_id: `in.(${made.patients.join(',')})` });
  await del('service_requests', { name: `like.${TAG}*` });
  await del('feedback', { message: `like.${TAG}*` });
  await del('notifications', { created_at: `gte.${STARTED}` });
  if (made.patients.length) await del('patients', { id: `in.(${made.patients.join(',')})` });
  if (made.staff.length) await del('staff', { id: `in.(${made.staff.join(',')})` });
  // leftovers from the upload tests, if one failed halfway
  try {
    const left = await db.select('lab_reports', { patient_name: `like.${TAG}*` }, { select: 'id,file_path' });
    const files = left.map((r) => r.file_path).filter(Boolean);
    if (files.length) await storage.remove('lab-reports', files);
    if (left.length) await del('lab_reports', { id: `in.(${left.map((r) => r.id).join(',')})` });
  } catch (e) { console.error('cleanup lab_reports:', e.message); }
  if (ctx.photoDoc) {
    try {
      const d = await db.one('doctors', { id: `eq.${ctx.photoDoc.id}` }, { select: 'photo_url' });
      const mine = d?.photo_url?.split('/object/public/doctor-photos/')[1];
      if (d?.photo_url !== ctx.photoDoc.url) await db.update('doctors', { id: `eq.${ctx.photoDoc.id}` }, { photo_url: ctx.photoDoc.url });
      if (mine) await storage.remove('doctor-photos', [mine]);
    } catch (e) { console.error('cleanup doctor photo:', e.message); }
  }
  await del('otp_requests', { created_at: `gte.${STARTED}` });
  await del('audit_log', { created_at: `gte.${STARTED}` });
});

// small valid files for the upload tests
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n', 'latin1');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/* ------------------------------------------------------------------ public */
test('public: health, status, slots, captcha', async () => {
  assert.equal((await call('GET', '/health')).status, 200);
  const s = await call('GET', '/public/status');
  assert.equal(s.status, 200);
  assert.ok(Array.isArray(s.data.doctors) && s.data.doctors.length > 0, 'doctors listed');
  const keys = new Set(); (function walk(v) { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { keys.add(k); walk(x); } })(s.data);
  assert.ok(![...keys].some((k) => /password|hash|token|session|patient|phone/i.test(k)), `no private fields in public status: ${[...keys].join(',')}`);
  assert.ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(JSON.stringify(s.data)), 'no email addresses in public status');
  const sl = await call('GET', `/slots?doctor=${ctx.doc}&date=${ctx.date}`);
  assert.equal(sl.status, 200); assert.ok(Array.isArray(sl.data.taken));
  assert.equal((await call('GET', '/slots?doctor=../../etc&date=x')).status, 422, 'bad slot query refused');
  const c = await call('GET', '/captcha');
  assert.equal(c.status, 200); assert.ok(c.data.svg.startsWith('<svg') && !/<text/.test(c.data.svg));
});

test('server basics: unknown route, bad JSON, huge body, headers', async () => {
  assert.equal((await call('GET', '/nope')).status, 404);
  assert.equal((await call('POST', '/requests', undefined, null, { raw: '{"broken":' })).status, 400, 'bad JSON');
  const big = await call('POST', '/requests', undefined, null, { raw: JSON.stringify({ x: 'a'.repeat(2_000_000) }) });
  assert.equal(big.status, 413, 'oversized body refused');
  assert.equal((await call('GET', '/health')).status, 200, 'the next request still works');
  const h = (await call('GET', '/health')).headers;
  assert.equal(h.get('x-content-type-options'), 'nosniff');
});

/* -------------------------------------------------------- sign-in required */
test('every private route refuses requests without a valid sign-in', async () => {
  const routes = [
    ['GET', '/me'], ['PATCH', '/me'], ['GET', '/me/reports'], ['POST', '/appointments'],
    ['GET', '/staff/me'], ['GET', '/staff/appointments'], ['GET', '/staff/requests'], ['GET', '/staff/messages'],
    ['GET', '/staff/reports'], ['GET', '/staff/accounts'], ['PATCH', '/staff/beds'], ['PATCH', '/staff/blood'],
    ['PATCH', '/staff/ops'], ['POST', '/staff/accounts'], ['PATCH', `/staff/doctors/${ctx.doc}`],
  ];
  for (const [m, p] of routes) {
    const none = await call(m, p, m === 'GET' ? undefined : {});
    assert.equal(none.status, 401, `${m} ${p} without sign-in -> ${none.status}`);
    const fake = await call(m, p, m === 'GET' ? undefined : {}, 'f'.repeat(64));
    assert.equal(fake.status, 401, `${m} ${p} with a made-up token -> ${fake.status}`);
  }
  // a patient token is not a staff token, and the other way round
  assert.equal((await call('GET', '/staff/me', undefined, ctx.pat.token)).status, 401, 'patient token on staff route');
  assert.equal((await call('GET', '/me', undefined, ctx.admin.token)).status, 401, 'staff token on patient route');
});

test('staff login: wrong password, lockout, logout', async () => {
  const s = await makeStaff('FD933', 'reception');
  assert.equal((await call('POST', '/staff/login', { staffId: 'FD933', password: 'wrong-password-1' })).status, 401);
  assert.equal((await call('POST', '/staff/login', { staffId: "FD933' OR 1=1--", password: 'x' })).status, 401, 'injection-style staff ID');
  let locked = false;
  for (let i = 0; i < 8 && !locked; i++) locked = (await call('POST', '/staff/login', { staffId: 'FD933', password: `wrong-${i}` })).status === 423;
  assert.ok(locked, 'account locks after repeated wrong passwords');
  assert.equal((await call('POST', '/staff/login', { staffId: 'FD933', password: s.pw })).status, 423, 'even the right password waits while locked');
  assert.equal((await call('POST', '/staff/logout', {}, s.token)).status, 200);
  assert.equal((await call('GET', '/staff/me', undefined, s.token)).status, 401, 'signed-out token stops working');
});

/* ----------------------------------------------------------------- patient */
test('patient: profile, booking, privacy between patients, cancel', async () => {
  const me = await call('GET', '/me', undefined, ctx.pat.token);
  assert.equal(me.status, 200);
  assert.equal((await call('PATCH', '/me', { email: 'not-an-email' }, ctx.pat.token)).status, 422, 'bad email refused');
  const xss = '<img src=x onerror=alert(1)>';
  const up = await call('PATCH', '/me', { name: `${TAG} ${xss}` }, ctx.pat.token);
  assert.equal(up.status, 200, up.data.message);

  const slot = SLOT_TIMES.at(-1);
  const bad = await call('POST', '/appointments', { doctorId: ctx.doc, date: '2020-01-01', slot, reason: TAG }, ctx.pat.token);
  assert.equal(bad.status, 422, 'past date refused');
  assert.equal((await call('POST', '/appointments', { doctorId: ctx.doc, date: ctx.date, slot: '03:17', reason: TAG }, ctx.pat.token)).status, 422, 'made-up slot refused');
  assert.equal((await call('POST', '/appointments', { doctorId: 'no-such-doctor', date: ctx.date, slot, reason: TAG }, ctx.pat.token)).status, 422, 'unknown doctor refused');

  const book = await call('POST', '/appointments', { doctorId: ctx.doc, date: ctx.date, slot, mode: 'video', reason: TAG }, ctx.pat.token);
  assert.equal(book.status, 200, book.data.message);
  const code = book.data.appointment?.id;
  assert.ok(code, 'booking code returned');
  ctx.code = code;

  const again = await call('POST', '/appointments', { doctorId: ctx.doc, date: ctx.date, slot, reason: TAG }, ctx.pat2.token);
  assert.equal(again.status, 409, 'the same slot cannot be booked twice');
  const taken = await call('GET', `/slots?doctor=${ctx.doc}&date=${ctx.date}`);
  assert.ok(taken.data.taken.includes(slot), 'slot shows as taken');

  const mine = await call('GET', '/me', undefined, ctx.pat.token);
  assert.ok(JSON.stringify(mine.data).includes(code), 'booking appears in the patient account');
  const theirs = await call('GET', '/me', undefined, ctx.pat2.token);
  assert.ok(!JSON.stringify(theirs.data).includes(code), 'another patient cannot see it');
  const steal = await call('POST', `/appointments/${encodeURIComponent(code)}/cancel`, {}, ctx.pat2.token);
  assert.ok([403, 404].includes(steal.status), `another patient cannot cancel it (${steal.status})`);
});

/* ------------------------------------------------------------- staff roles */
test('staff roles: who can see and change what', async () => {
  const { admin, desk, doctor, otherDoctor } = ctx;
  const all = await call('GET', '/staff/appointments', undefined, desk.token);
  assert.equal(all.status, 200);
  assert.ok(JSON.stringify(all.data).includes(ctx.code), 'front desk sees the booking');
  const own = await call('GET', '/staff/appointments', undefined, doctor.token);
  assert.ok(JSON.stringify(own.data).includes(ctx.code), 'the booked doctor sees it');
  const notOwn = await call('GET', '/staff/appointments', undefined, otherDoctor.token);
  assert.ok(!JSON.stringify(notOwn.data).includes(ctx.code), 'another doctor does not see it');
  const st = await call('POST', `/staff/appointments/${ctx.code}/status`, { status: 'arrived' }, otherDoctor.token);
  assert.ok([403, 404].includes(st.status), `another doctor cannot change it (${st.status})`);

  assert.equal((await call('POST', '/staff/accounts', { name: 'x', role: 'admin' }, desk.token)).status, 403, 'front desk cannot create staff');
  assert.equal((await call('POST', '/staff/accounts', { name: 'x', role: 'admin' }, doctor.token)).status, 403, 'doctor cannot create staff');
  assert.equal((await call('GET', '/staff/accounts', undefined, desk.token)).status, 403, 'front desk cannot list staff');
  assert.equal((await call('GET', '/staff/accounts', undefined, admin.token)).status, 200, 'admin lists staff');
  assert.equal((await call('PATCH', `/staff/doctors/${ctx.doc}`, { years: 10 }, desk.token)).status, 403, 'front desk cannot edit doctors');
  assert.equal((await call('PATCH', `/staff/doctors/${ctx.doc}`, { years: 99 }, admin.token)).status, 422, 'admin edit still validated');
  assert.equal((await call('GET', '/staff/messages', undefined, doctor.token)).status, 403, 'doctor cannot read patient messages');
});

test('appointment status flow and cancellation', async () => {
  const s = await call('POST', `/staff/appointments/${ctx.code}/status`, { status: 'teleported' }, ctx.desk.token);
  assert.equal(s.status, 422, 'unknown status refused');
  const c = await call('POST', `/appointments/${encodeURIComponent(ctx.code)}/cancel`, {}, ctx.pat.token);
  assert.equal(c.status, 200, c.data.message);
  const slots = await call('GET', `/slots?doctor=${ctx.doc}&date=${ctx.date}`);
  assert.ok(!slots.data.taken.includes(SLOT_TIMES.at(-1)), 'cancelled slot is free again');
  const n = await db.select('notifications', { created_at: `gte.${STARTED}` }, { select: 'template,status' });
  assert.ok(n.some((x) => /confirm/i.test(x.template)) && n.some((x) => /cancel/i.test(x.template)), 'confirmation and cancellation messages were queued');
});

/* ---------------------------------------------------------------- requests */
// The server allows 8 forms per 10 min and 6 code requests per 15 min per device. Running the suite
// several times in a row trips that (which is correct); those tests then skip instead of failing.
const LIMITED = 'rate limit active from earlier runs: wait 15 minutes or restart the API server';

test('website forms (call-back requests)', async (t) => {
  const first = await call('POST', '/requests', { type: 'Call back', data: { Name: `${TAG} R` } });
  if (first.status === 429) return t.skip(LIMITED);
  assert.equal(first.status, 422, 'phone required');
  assert.equal((await call('POST', '/requests', { type: '<script>', data: { Name: `${TAG} R`, Phone: '6000000933' } })).status, 422, 'odd type refused');
  const r = await call('POST', '/requests', { type: 'Call back', data: { Name: `${TAG} R`, Phone: '6000000933', Notes: 'x'.repeat(5000) } });
  assert.equal(r.status, 200, r.data.message);
  const list = await call('GET', '/staff/requests', undefined, ctx.desk.token);
  const mine = JSON.stringify(list.data);
  assert.ok(mine.includes(`${TAG} R`), 'front desk sees the request');
  assert.ok(!mine.includes('x'.repeat(2100)), 'very long fields are cut short');
});

test('feedback: checks, anonymous, serious, admin only', async (t) => {
  const send = (b) => call('POST', '/feedback', { topic: 'cleanliness', message: `${TAG} washrooms on floor 2 need cleaning`, ...b });
  const first = await send({ topic: 'nonsense' });
  if (first.status === 429) return t.skip(LIMITED);
  assert.equal(first.status, 422, 'unknown topic refused');
  assert.equal((await send({ message: 'too short' })).status, 422, 'under 10 characters refused');
  const anon = await send({ anonymous: true, name: 'Should Vanish', phone: '6000000934', rating: 2 });
  assert.equal(anon.status, 200, anon.data.message);
  assert.match(anon.data.id, /^FB[0-9A-F]{8}$/);
  assert.equal((await send({ name: `${TAG} N`, phone: '6000000935' })).status, 422, 'contact details need consent');
  const serious = await call('POST', '/feedback', { topic: 'mistreatment', message: `${TAG} a ward attendant shouted at my mother`, about: 'Ward 3', name: `${TAG} N`, phone: '6000000935', wantsReply: true, consent: true, rating: 1 });
  assert.equal(serious.status, 200, serious.data.message);

  assert.equal((await call('GET', '/staff/feedback', undefined, ctx.desk.token)).status, 403, 'front desk cannot read feedback');
  const list = await call('GET', '/staff/feedback', undefined, ctx.admin.token);
  assert.equal(list.status, 200);
  const a = list.data.feedback.find((x) => x.id === anon.data.id);
  const s = list.data.feedback.find((x) => x.id === serious.data.id);
  assert.ok(a && s, 'administrator sees both');
  assert.equal(a.anonymous, true);
  assert.equal(a.phone, null, 'anonymous feedback keeps no phone');
  assert.equal(a.name, null, 'anonymous feedback keeps no name');
  assert.equal(s.serious, true, 'misbehaviour is marked serious');
  assert.equal(s.wantsReply, true);
  const upd = await call('PATCH', `/staff/feedback/${s.id}`, { status: 'Resolved', note: 'Called back, apologised' }, ctx.admin.token);
  assert.equal(upd.status, 200, upd.data.message);
  assert.equal(upd.data.feedback.status, 'Resolved');
  assert.equal(upd.data.feedback.note, 'Called back, apologised');
  assert.equal((await call('PATCH', `/staff/feedback/${s.id}`, { status: 'Resolved' }, ctx.desk.token)).status, 403);
});

/* ----------------------------------------------------------------- reports */
test('lab reports: no code without a correct captcha, no PDF without access', async (t) => {
  const c = await call('GET', '/captcha');
  const r = await call('POST', '/reports/otp/send', { number: '6000000934', captchaToken: c.data.token, captchaAnswer: '999' });
  if (r.status === 429) return t.skip(LIMITED);
  assert.equal(r.status, 422, 'wrong captcha: nothing sent');
  const reuse = await call('POST', '/reports/otp/send', { number: '6000000934', captchaToken: c.data.token, captchaAnswer: '999' });
  assert.equal(reuse.status, 422, 'captcha cannot be retried');
  assert.equal((await call('GET', '/reports/LAB-000000/pdf')).status, 401, 'report PDF needs access');
  assert.equal((await call('GET', '/me/reports/..%2F..%2Fetc/pdf', undefined, ctx.pat.token)).status >= 400, true, 'path tricks refused');
});

/* ------------------------------------------------------------------- guide */
test('symptom guide: consent, emergency rules, limits', async () => {
  const chat = (messages, consent = true) => call('POST', '/guide/chat', { consent, messages });
  assert.equal((await chat([{ role: 'user', text: 'knee pain' }], false)).status, 422, 'consent required');
  assert.equal((await chat([])).status, 422, 'empty refused');
  for (const t of ['my father has chest pain and is sweating', 'mujhe seene mein dard ho raha hai', 'मेरे पापा बेहोश हो गए', 'saans nahi aa rahi', 'snake bite on leg']) {
    const r = await chat([{ role: 'user', text: t }]);
    assert.equal(r.status, 200); assert.equal(r.data.source, 'rules', `"${t}" answered by the emergency rules`);
    assert.equal(r.data.answer.urgency, 'emergency');
  }
  const mind = await chat([{ role: 'user', text: 'i want to die' }]);
  assert.equal(mind.data.answer.helpline, '14416', 'self-harm shows Tele-MANAS');
  const long = []; for (let i = 0; i < 13; i++) long.push({ role: 'user', text: 'a' }, { role: 'assistant', text: 'b' });
  long.push({ role: 'user', text: 'c' });
  assert.equal((await chat(long)).status, 422, 'more than 12 messages refused');
});

test('symptom guide: real AI answer (only with TEST_AI=1)', { skip: process.env.TEST_AI !== '1' }, async () => {
  const r = await call('POST', '/guide/chat', { consent: true, messages: [{ role: 'user', text: 'I have had a dry cough for 2 weeks, I am 40' }] });
  assert.equal(r.status, 200, r.data.message);
  assert.ok(['ai', 'fallback'].includes(r.data.source));
  assert.ok(r.data.answer.reply.length > 0);
  assert.ok(!/\b\d+\s?mg\b/i.test(JSON.stringify(r.data.answer)), 'no doses in the answer');
});

/* ------------------------------------------------------------- uploads */
test('lab reports: upload, patient download, privacy, withdraw', async () => {
  const lab = await makeStaff('LAB931', 'lab');
  // who may create reports
  const body = { patient: `${TAG} Report`, phone: '6000000931', test: 'Complete blood count', category: 'Pathology' };
  assert.equal((await call('POST', '/staff/reports', body, ctx.desk.token)).status, 403, 'front desk cannot add reports');
  assert.equal((await call('POST', '/staff/reports', body, ctx.doctor.token)).status, 403, 'doctors cannot add reports');
  assert.equal((await call('POST', '/staff/reports', { ...body, phone: '12345' }, lab.token)).status, 422, 'bad phone refused');
  const made1 = await call('POST', '/staff/reports', body, lab.token);
  assert.equal(made1.status, 200, made1.data.message);
  const code = made1.data.report.id;
  assert.equal(made1.data.report.status, 'Processing');

  // patient sees it as processing, no PDF yet
  let mine = await call('GET', '/me/reports', undefined, ctx.pat.token);
  assert.equal(mine.data.reports.find((r) => r.id === code)?.status, 'Processing');
  assert.equal((await call('GET', `/me/reports/${code}/pdf`, undefined, ctx.pat.token)).status, 409, 'no PDF before upload');

  // upload checks
  const put = (buf, token, type = 'application/pdf') => call('PUT', `/staff/reports/${code}/file`, undefined, token, { raw: buf, type });
  assert.equal((await put(PDF, ctx.desk.token)).status, 403, 'front desk cannot upload');
  assert.equal((await put(Buffer.from('MZ fake program'), lab.token)).status, 422, 'not a PDF refused (even if labelled PDF)');
  assert.equal((await put(Buffer.alloc(0), lab.token)).status, 422, 'empty file refused');
  assert.equal((await call('PUT', '/staff/reports/NOPE-1/file', undefined, lab.token, { raw: PDF, type: 'application/pdf' })).status, 404);
  const big = await put(Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024 + 10)]), lab.token);
  assert.equal(big.status, 413, 'PDF over 10 MB refused');
  assert.equal((await call('GET', '/health')).status, 200, 'server still answers after a refused big upload');
  const up = await put(PDF, lab.token);
  assert.equal(up.status, 200, up.data.message);
  assert.equal(up.data.report.status, 'Ready');
  assert.equal(up.data.report.size, PDF.length);

  // a "report ready" message is queued for the patient
  let msgs = [];
  for (let i = 0; i < 10 && !msgs.length; i++) {
    msgs = await db.select('notifications', { entity: 'eq.lab_report', entity_id: `eq.${code}`, template: 'eq.report_ready' }, { select: 'id' });
    if (!msgs.length) await new Promise((r) => setTimeout(r, 300));
  }
  assert.ok(msgs.length === 1, 'one report-ready message queued');

  // the right patient downloads the same bytes; others can't
  mine = await call('GET', '/me/reports', undefined, ctx.pat.token);
  assert.equal(mine.data.reports.find((r) => r.id === code)?.status, 'Ready');
  const dl = await fetch(`${API}/me/reports/${code}/pdf`, { headers: { Authorization: `Bearer ${ctx.pat.token}` } });
  assert.equal(dl.status, 200);
  assert.equal(dl.headers.get('content-type'), 'application/pdf');
  assert.match(dl.headers.get('content-disposition') || '', /^attachment; filename="Alpine-/);
  assert.equal(dl.headers.get('cache-control'), 'no-store');
  assert.ok(Buffer.from(await dl.arrayBuffer()).equals(PDF), 'downloaded PDF matches the upload');
  assert.equal((await call('GET', '/me/reports', undefined, ctx.pat2.token)).data.reports.some((r) => r.id === code), false, 'other patient does not see it');
  assert.equal((await call('GET', `/me/reports/${code}/pdf`, undefined, ctx.pat2.token)).status, 404, 'other patient cannot download it');
  assert.equal((await call('GET', `/reports/${code}/pdf`, undefined, 'f'.repeat(64))).status, 401, 'made-up Reports-page pass refused');
  assert.equal((await call('GET', `/reports/${code}/pdf`)).status, 401, 'no pass refused');

  // staff list shows it; withdraw removes report and file
  const list = await call('GET', '/staff/reports', undefined, lab.token);
  assert.ok(list.data.reports.some((r) => r.id === code && r.file));
  assert.equal((await call('GET', '/staff/reports', undefined, ctx.doctor.token)).status, 403, 'doctor cannot list all reports');
  const row = await db.one('lab_reports', { code: `eq.${code}` }, { select: 'file_path' });
  assert.equal((await call('DELETE', `/staff/reports/${code}`, undefined, lab.token)).status, 200);
  assert.equal(await db.one('lab_reports', { code: `eq.${code}` }), null, 'report row removed');
  await assert.rejects(storage.download('lab-reports', row.file_path), 'stored PDF removed');
  assert.equal((await call('GET', `/me/reports/${code}/pdf`, undefined, ctx.pat.token)).status, 404, 'withdrawn report cannot be downloaded');
});

test('doctor photo: upload checks, replace, public link', async () => {
  const id = ctx.other;
  ctx.photoDoc = { id, url: (await db.one('doctors', { id: `eq.${id}` }, { select: 'photo_url' })).photo_url };
  const put = (buf, token, type = 'image/png') => call('PUT', `/staff/doctors/${id}/photo`, undefined, token, { raw: buf, type });
  assert.equal((await put(PNG)).status, 401, 'no sign-in');
  assert.equal((await put(PNG, ctx.desk.token)).status, 403, 'front desk cannot change photos');
  assert.equal((await put(PNG, ctx.otherDoctor.token)).status, 403, 'a doctor cannot change photos');
  assert.equal((await put(Buffer.from('<svg onload="alert(1)"/>'), ctx.admin.token)).status, 422, 'SVG/script refused (even if labelled PNG)');
  assert.equal((await put(PDF, ctx.admin.token, 'image/jpeg')).status, 422, 'PDF refused');
  assert.equal((await put(Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]), ctx.admin.token)).status, 413, 'over 3 MB refused');
  assert.equal((await call('PUT', '/staff/doctors/nobody-here/photo', undefined, ctx.admin.token, { raw: PNG, type: 'image/png' })).status, 404);

  const a = await put(PNG, ctx.admin.token);
  assert.equal(a.status, 200, a.data.message);
  const urlA = a.data.doctor.photo;
  assert.match(urlA || '', /\/object\/public\/doctor-photos\/.+\.png$/, `public photo link: ${urlA}`);
  const img = await fetch(urlA);
  assert.equal(img.status, 200, 'photo is publicly viewable');
  assert.ok(Buffer.from(await img.arrayBuffer()).equals(PNG), 'served photo matches the upload');
  const pub = await call('GET', '/public/status');
  assert.equal(pub.data.doctors.find((d) => d.id === id)?.photo, urlA, 'public status shows the new photo');

  // replacing removes the old file
  await new Promise((r) => setTimeout(r, 5));
  const b = await put(PNG, ctx.admin.token);
  assert.equal(b.status, 200);
  assert.notEqual(b.data.doctor.photo, urlA, 'new file name each time');
  // checked in storage itself: the public CDN may keep serving a cached copy for a short while
  const oldPath = urlA.split('/object/public/doctor-photos/')[1];
  let gone = false;
  for (let i = 0; i < 10 && !gone; i++) { gone = await storage.download('doctor-photos', oldPath).then(() => false, () => true); if (!gone) await new Promise((r) => setTimeout(r, 300)); }
  assert.ok(gone, 'old photo file removed from storage');
});

test('live numbers: staff changes show on the public status at once (no stale cache)', async () => {
  const before = await call('GET', '/public/status');
  const bed = before.data.beds[0];
  const blood = before.data.blood[0];
  const target = bed.free > 0 ? bed.free - 1 : Math.min(bed.total, 1);
  try {
    assert.equal((await call('PATCH', '/staff/beds', { ward: bed.name, free: target }, ctx.doctor.token)).status, 403, 'doctor cannot change beds');
    assert.equal((await call('PATCH', '/staff/beds', { ward: bed.name, free: bed.total + 1 }, ctx.desk.token)).status, 422, 'more free beds than total refused');
    assert.equal((await call('PATCH', '/staff/beds', { ward: bed.name, free: target }, ctx.desk.token)).status, 200);
    assert.equal((await call('PATCH', '/staff/blood', { group: blood.group, units: blood.units + 1 }, ctx.desk.token)).status, 200);
    const after1 = await call('GET', '/public/status');
    assert.equal(after1.data.beds.find((b) => b.name === bed.name).free, target, 'bed change visible immediately');
    assert.equal(after1.data.blood.find((b) => b.group === blood.group).units, blood.units + 1, 'blood change visible immediately');
  } finally {
    await call('PATCH', '/staff/beds', { ward: bed.name, free: bed.free }, ctx.desk.token);
    await call('PATCH', '/staff/blood', { group: blood.group, units: blood.units }, ctx.desk.token);
  }
  const restored = await call('GET', '/public/status');
  assert.equal(restored.data.beds.find((b) => b.name === bed.name).free, bed.free, 'beds put back');
  assert.equal(restored.data.blood.find((b) => b.group === blood.group).units, blood.units, 'blood put back');
});

test('login codes: never sent without a correct captcha', async (t) => {
  // Only wrong or missing captchas are tried, so no SMS is ever sent.
  const base = { channel: 'sms', countryCode: '91', number: '6000000931' };
  const none = await call('POST', '/auth/otp/send', base);
  if (none.status === 429) return t.skip(LIMITED);
  assert.equal(none.status, 422, 'no captcha refused');
  assert.equal(none.data.code, 'bad_captcha');
  const c = (await call('GET', '/captcha')).data;
  const wrong = await call('POST', '/auth/otp/send', { ...base, captchaToken: c.token, captchaAnswer: '999' });
  if (wrong.status === 429) return t.skip(LIMITED);
  assert.equal(wrong.status, 422, 'wrong captcha refused');
  const fake = await call('POST', '/auth/otp/send', { ...base, captchaToken: 'x.y.z', captchaAnswer: '1' });
  if (fake.status === 429) return t.skip(LIMITED);
  assert.equal(fake.status, 422, 'made-up captcha refused');
  const rows = await db.select('otp_requests', { phone: 'eq.+916000000931', created_at: `gte.${STARTED}` }, { select: 'id' });
  assert.equal(rows.length, 0, 'no code request was made');
});
