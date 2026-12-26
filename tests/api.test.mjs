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
const { db } = await S('db.js');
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
  await del('notifications', { created_at: `gte.${STARTED}` });
  if (made.patients.length) await del('patients', { id: `in.(${made.patients.join(',')})` });
  if (made.staff.length) await del('staff', { id: `in.(${made.staff.join(',')})` });
  await del('otp_requests', { created_at: `gte.${STARTED}` });
  await del('audit_log', { created_at: `gte.${STARTED}` });
});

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
