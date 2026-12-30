// ------------------------------------------------------------------
// Alpine Hospital: API server (Phase 2).
// Sign-in (DiOTP codes, Google), patient accounts, family, appointments.
// Data lives in Supabase; the website only ever talks to this server.
//
//   npm run server        → http://localhost:8787
//   Vite proxies /api/* here (see vite.config.js), so the site uses VITE_API_URL=/api
//
// Needs in .env:  OTP_API_KEY (DiOTP) · VITE_GOOGLE_CLIENT_ID · SUPABASE_URL · SUPABASE_SECRET_KEY
// DiOTP docs: https://diotp.diorbit.com/docs
// ------------------------------------------------------------------
import './env.js';
import { createServer } from 'node:http';
import { randomUUID, randomBytes } from 'node:crypto';
import { db, DB_READY, DbError } from './db.js';
import { ApiError, FileReply, isUuid, sha256, clean, istNow, addDays, minutesUntil, newToken, isToken, otpLimit, audit as auditAs } from './util.js';
import { staffRoutes, publicRoutes } from './staff.js';
import { reportRoutes } from './reports.js';
import { captchaRoutes, checkCaptcha } from './captcha.js';
import { guideRoutes } from './guide.js';
import { onBooked, onCancelled, notifyMode, startNotifier } from './notify.js';
import { SLOT_TIMES, BOOKING_DAYS, DAY_KEYS } from '../src/data/slots.js';

const PORT = Number(process.env.PORT || process.env.AUTH_PORT || 8787); // hosts like Render set PORT

// The website's address(es) when it is on another domain than this server (e.g. Vercel → Render).
// Comma-separated, exact: ALLOWED_ORIGINS=https://alpine-hospital.vercel.app,https://www.example.com
const ORIGINS = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean));
function corsHeaders(origin) {
  if (!origin || !ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin, Vary: 'Origin',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
    'Access-Control-Expose-Headers': 'Content-Disposition',
    'Access-Control-Max-Age': '600',
  };
}

// The visitor's address, for the spam limits. Only with TRUST_PROXY=1 (behind Render, Railway, nginx…).
// The left end of X-Forwarded-For is whatever the visitor sent, so it can be faked; the host's own proxy
// adds the real address. Order: Cloudflare's header (Render's edge sets it), then the right end of X-Forwarded-For.
function clientIp(req) {
  const direct = req.socket.remoteAddress || '';
  if (process.env.TRUST_PROXY !== '1') return direct;
  const h = req.headers;
  const cf = String(h['cf-connecting-ip'] || h['true-client-ip'] || '').trim();
  if (cf) return cf;
  const xff = String(h['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean);
  return xff.at(-1) || direct;
}
const DIOTP = 'https://api-diotp.diorbit.com/v1';
const KEY = process.env.OTP_API_KEY || '';
const GOOGLE_CLIENT_ID = process.env.VITE_GOOGLE_CLIENT_ID || '';
if (!KEY) console.warn('⚠  OTP_API_KEY is missing in .env, so sending OTPs will fail.');
if (!DB_READY) console.warn('⚠  SUPABASE_URL / SUPABASE_SECRET_KEY missing in .env, so accounts and bookings will fail.');

const RESEND_WAIT = 30;            // seconds between codes to one number
const OTP_TTL_MIN = 15;            // our own limit on how long a code request can be used
const OTP_MAX_TRIES = 5;
const SESSION_DAYS = 30;
const CANCEL_BEFORE_MIN = 120;     // "free cancellation up to 2 hours before the slot"
const POLICY_VERSION = '2026-12';

// DiOTP error codes → words a patient understands
const FRIENDLY = {
  invalid_code: 'That code is not correct. Please check and try again.',
  expired: 'This code has expired. Tap "Resend code" to get a new one.',
  not_pending: 'This code can no longer be used. Tap "Resend code" to get a new one.',
  too_many_attempts: 'Too many wrong tries. Tap "Resend code" to get a new one.',
  already_verified: 'This code was already used.',
  phone_hourly_limit: 'Too many codes sent to this number. Please try again in an hour.',
  phone_daily_limit: 'Too many codes sent to this number today. Please try tomorrow or call the hospital.',
  resend_cooldown: 'Please wait a moment before asking for another code.',
  trial_restricted: 'Test mode: codes can only be sent to the mobile number registered on the DiOTP account.',
  trial_used_up: 'The OTP service is out of free test messages. Top up the DiOTP wallet.',
  account_suspended: 'The OTP service account is suspended. Contact the hospital.',
  unauthorized: 'The OTP service key is not valid. Check OTP_API_KEY in .env.',
  invalid_request: 'Please check the number and try again.',
  sending_unavailable: 'SMS is temporarily unavailable. Please try again shortly.',
};

const audit = (...a) => auditAs('patient', ...a);

/* ---------------- DiOTP ---------------- */
async function diotp(path, body, idem) {
  if (!KEY) throw new ApiError(500, 'no_key', 'OTP service is not configured yet.');
  let res;
  try {
    res = await fetch(DIOTP + path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(idem ? { 'Idempotency-Key': idem } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(503, 'network', 'Could not reach the OTP service. Please try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.error?.code || 'unknown';
    console.warn(`DiOTP ${path} → ${res.status} ${code}`);
    throw new ApiError(res.status >= 500 ? 503 : res.status === 401 ? 500 : res.status, code, FRIENDLY[code] || 'Something went wrong. Please try again.');
  }
  return data;
}

function splitPhone({ countryCode, number }) {
  const cc = Number(String(countryCode ?? '91').replace(/\D/g, ''));
  const to = String(number ?? '').replace(/\D/g, '');
  if (!cc || cc > 9999) throw new ApiError(422, 'bad_phone', 'Please choose a valid country code.');
  if (cc === 91 ? !/^[6-9]\d{9}$/.test(to) : !/^\d{6,15}$/.test(to)) throw new ApiError(422, 'bad_phone', 'Please enter a valid mobile number.');
  return { cc, to };
}

async function startOtp(body) {
  const { cc, to } = splitPhone(body);
  const phone = `+${cc}${to}`;
  const passport = body.passport ? String(body.passport).toUpperCase().replace(/\s/g, '') : null;
  if (passport && !/^[A-Z0-9]{6,9}$/.test(passport)) throw new ApiError(422, 'bad_passport', 'Enter a valid passport number (6–9 letters/digits).');

  const last = await db.one('otp_requests', { phone: `eq.${phone}` }, { select: 'created_at', order: 'created_at.desc' });
  const wait = last ? RESEND_WAIT - Math.floor((Date.now() - new Date(last.created_at)) / 1000) : 0;
  if (wait > 0) throw new ApiError(429, 'resend_wait', `Please wait ${wait} seconds before asking for another code.`);

  const channel = body.channel === 'whatsapp' ? 'whatsapp' : 'sms';
  // DiOTP gets the purpose we know it accepts; our own purpose ('login' | 'reports') is kept in the database
  const r = await diotp('/otp/send', { to, country_code: cc, channel, digits: 6, purpose: 'login' }, randomUUID());
  const purpose = body.purpose === 'reports' ? 'reports' : 'login';
  const row = await db.insert('otp_requests', { provider_request_id: r.request_id, phone, channel: r.channel || channel, purpose, passport });
  return { requestId: row.id, channel: r.channel, expiresAt: r.expires_at, resendAfter: RESEND_WAIT };
}

/** Checks the code with DiOTP. Returns the otp_requests row ({ phone, passport, channel }). */
async function checkOtp({ requestId, code }, purpose = 'login') {
  const notFound = new ApiError(404, 'not_found', 'This code request was not found. Tap "Resend code".');
  if (!isUuid(requestId)) throw notFound;
  if (!/^\d{4,8}$/.test(String(code ?? ''))) throw new ApiError(422, 'bad_code', 'Enter the 6-digit code.');
  const req = await db.one('otp_requests', { id: `eq.${requestId}` });
  if (!req || req.purpose !== purpose) throw notFound; // a code sent for reports never signs anyone in, and the reverse
  if (req.verified_at) throw new ApiError(409, 'used', FRIENDLY.already_verified + ' Tap "Resend code".');
  if (Date.now() - new Date(req.created_at) > OTP_TTL_MIN * 60000) throw new ApiError(410, 'expired', FRIENDLY.expired);
  if (req.attempts >= OTP_MAX_TRIES) throw new ApiError(429, 'too_many', FRIENDLY.too_many_attempts);
  await db.update('otp_requests', { id: `eq.${req.id}` }, { attempts: req.attempts + 1 });
  try {
    await diotp('/otp/verify', { request_id: req.provider_request_id, code: String(code) });
  } catch (e) {
    if (e.code !== 'already_verified') throw e; // DiOTP docs: treat already_verified as success
  }
  await db.update('otp_requests', { id: `eq.${req.id}` }, { verified_at: new Date().toISOString() });
  return req;
}

/* ---------------- sessions ---------------- */
async function newSession(patientId) {
  const token = newToken();
  await db.insert('sessions', { token_hash: sha256(token), patient_id: patientId, expires_at: new Date(Date.now() + SESSION_DAYS * 864e5).toISOString() });
  return token;
}

async function requirePatient(token, { needPhone = true } = {}) {
  const expired = new ApiError(401, 'no_session', 'Your sign-in has expired. Please log in again.');
  if (!isToken(token)) throw expired;
  const s = await db.one('sessions', { token_hash: `eq.${sha256(token)}`, expires_at: `gt.${new Date().toISOString()}` }, { select: 'patient_id' });
  if (!s?.patient_id) throw expired;
  const p = await db.one('patients', { id: `eq.${s.patient_id}` });
  if (!p) throw expired;
  if (needPhone && !p.phone) throw new ApiError(403, 'needs_phone', 'Please verify your mobile number first.');
  return p;
}

/* ---------------- shapes the website already uses ---------------- */
const displayPhone = (p) => (p.phone && !p.is_international ? p.phone.replace(/^\+91(?=\d{10}$)/, '') : p.phone);
const toUser = (p) => ({
  id: p.id, name: p.name, phone: displayPhone(p), type: p.is_international ? 'international' : 'patient',
  passport: p.passport ?? undefined, email: p.email ?? '', dob: p.dob ?? '', gender: p.gender ?? '', blood: p.blood_group ?? '',
  allergies: p.allergies ?? '', ecName: p.emergency_name ?? '', ecPhone: p.emergency_phone ?? '', address: p.address ?? '', abha: p.abha_id ?? '',
  notify: p.notify !== false,
});
export const videoUrl = (room) => `${(process.env.VIDEO_BASE_URL || 'https://meet.jit.si').replace(/\/$/, '')}/${room}`;
const toMember = (m) => ({ id: m.id, name: m.name, relation: m.relation, age: m.age, gender: m.gender, phone: m.phone ?? '' });
const toAppt = (a, family) => {
  const m = a.family_member_id && family.find((f) => f.id === a.family_member_id);
  return {
    id: a.code, doctor: a.doctor_id, date: a.slot_date, slot: String(a.slot_time).slice(0, 5), token: a.token,
    mode: a.mode === 'video' ? 'video' : 'in-person', reason: a.reason ?? '', status: a.status,
    ...(a.video_room && a.status !== 'cancelled' ? { videoUrl: videoUrl(a.video_room) } : {}),
    patient: { name: a.patient_name, relation: a.family_member_id ? (m?.relation ?? 'Family') : 'Self' },
  };
};

async function fullAccount(p) {
  const [family, appts] = await Promise.all([
    db.select('family_members', { patient_id: `eq.${p.id}` }, { order: 'created_at.asc' }),
    db.select('appointments', { patient_id: `eq.${p.id}`, status: 'neq.cancelled' }, { order: 'slot_date.desc,slot_time.desc', limit: 200 }),
  ]);
  return { ...toUser(p), family: family.map(toMember), appointments: appts.map((a) => toAppt(a, family)) };
}

/* ---------------- sign-in ---------------- */
async function findOrCreateByPhone(req, body) {
  const name = clean(body.name, 100);
  const isIntl = !!req.passport;
  let p = await db.one('patients', { phone: `eq.${req.phone}` });
  if (isIntl) {
    const byPassport = await db.one('patients', { passport: `eq.${req.passport}` });
    if (byPassport && byPassport.id !== p?.id) throw new ApiError(409, 'passport_taken', 'This passport is linked to a different WhatsApp number. Please call the international desk.');
    if (p?.passport && p.passport !== req.passport) throw new ApiError(409, 'passport_mismatch', 'This WhatsApp number is linked to a different passport. Please call the international desk.');
  }
  if (!p) {
    p = await db.insert('patients', { phone: req.phone, name, passport: req.passport, is_international: isIntl, last_login_at: new Date().toISOString() });
    audit(p.id, 'account.created', 'patient', p.id, { via: req.channel });
  } else {
    const patch = { last_login_at: new Date().toISOString() };
    if (!p.name && name && name !== 'Patient' && name !== 'Guest') patch.name = name;
    if (isIntl && !p.passport) Object.assign(patch, { passport: req.passport, is_international: true });
    [p] = await db.update('patients', { id: `eq.${p.id}` }, patch);
  }
  if (body.consent) db.insert('consents', { patient_id: p.id, phone: req.phone, purpose: 'sign_in', policy_version: POLICY_VERSION }).catch(() => {});
  return p;
}

async function verifyGoogle(credential) {
  if (!GOOGLE_CLIENT_ID) throw new ApiError(500, 'no_google', 'Google sign-in is not configured.');
  // Google checks the signature and expiry; we check it was issued for OUR client ID.
  const res = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential || ''), { signal: AbortSignal.timeout(10000) }).catch(() => null);
  const t = res?.ok ? await res.json() : null;
  if (!t || t.aud !== GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(t.iss) || t.email_verified !== 'true') {
    throw new ApiError(401, 'bad_google', 'Google sign-in could not be verified. Please try again.');
  }
  return t;
}

/* ---------------- profile validation ---------------- */
const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];
const BLOOD = ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Not sure'];
function profilePatch(b) {
  const bad = (m) => { throw new ApiError(422, 'bad_profile', m); };
  const out = {};
  if ('name' in b) { out.name = clean(b.name, 100); if (!out.name || out.name.length < 2) bad('Please enter your full name.'); }
  if ('email' in b) { out.email = clean(b.email, 160); if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) bad('Please enter a valid email address.'); }
  if ('dob' in b) { out.dob = clean(b.dob, 10); if (out.dob && (!/^\d{4}-\d{2}-\d{2}$/.test(out.dob) || out.dob > istNow().date || out.dob < '1900-01-01')) bad('Please enter a valid date of birth.'); }
  if ('gender' in b) { out.gender = clean(b.gender, 30); if (out.gender && !GENDERS.includes(out.gender)) bad('Please choose a gender from the list.'); }
  if ('blood' in b) { out.blood_group = clean(b.blood, 10); if (out.blood_group && !BLOOD.includes(out.blood_group)) bad('Please choose a blood group from the list.'); }
  if ('allergies' in b) out.allergies = clean(b.allergies, 300);
  if ('ecName' in b) out.emergency_name = clean(b.ecName, 100);
  if ('ecPhone' in b) { out.emergency_phone = clean(String(b.ecPhone ?? '').replace(/\D/g, ''), 15); if (out.emergency_phone && !/^[6-9]\d{9}$/.test(out.emergency_phone)) bad('Please enter a valid 10-digit emergency contact number.'); }
  if ('address' in b) out.address = clean(b.address, 400);
  if ('notify' in b) out.notify = b.notify !== false; // reminders on/off (confirmations, cancellations and reports always go)
  if ('abha' in b) { out.abha_id = clean(String(b.abha ?? '').replace(/[\s-]/g, ''), 20); if (out.abha_id && !/^\d{14}$/.test(out.abha_id)) bad('An ABHA number has 14 digits.'); }
  return out;
}
function memberRow(m) {
  const name = clean(m?.name, 100);
  const age = Number(m?.age);
  if (!name || name.length < 2) throw new ApiError(422, 'bad_member', 'Enter the patient\u2019s name.');
  if (!Number.isInteger(age) || age < 0 || age > 120) throw new ApiError(422, 'bad_member', 'Enter a valid age.');
  const phone = String(m?.phone ?? '').replace(/\D/g, '');
  if (phone && !/^[6-9]\d{9}$/.test(phone)) throw new ApiError(422, 'bad_member', 'Enter a valid 10-digit mobile number for the patient, or leave it empty.');
  return { name, relation: clean(m?.relation, 30) || 'Other', age, gender: clean(m?.gender, 30), phone: phone || null };
}

/* ---------------- routes ---------------- */
const routes = {
  // A code only after a solved captcha, so bots can't spend SMS credit or message strangers' numbers.
  'POST /auth/otp/send': (b, _t, _q, _p, ctx) => { otpLimit(ctx.ip); checkCaptcha(b.captchaToken, b.captchaAnswer); return startOtp(b); },

  'POST /auth/otp/verify': async (b) => {
    const req = await checkOtp(b);
    const p = await findOrCreateByPhone(req, b);
    audit(p.id, 'login', 'patient', p.id, { via: req.channel });
    return { token: await newSession(p.id), user: await fullAccount(p) };
  },

  'POST /auth/google': async ({ credential }) => {
    const t = await verifyGoogle(credential);
    let p = await db.one('patients', { google_id: `eq.${t.sub}` });
    if (!p) p = await db.insert('patients', { google_id: t.sub, email: t.email, name: clean(t.name, 100) });
    else [p] = await db.update('patients', { id: `eq.${p.id}` }, { last_login_at: new Date().toISOString(), email: p.email || t.email });
    const token = await newSession(p.id);
    audit(p.id, 'login', 'patient', p.id, { via: 'google' });
    return { token, user: { ...(await fullAccount(p)), picture: t.picture, via: 'google' }, needsPhone: !p.phone };
  },

  // After Google sign-in: verify a mobile and attach it. If that mobile already has an
  // account (from an earlier OTP login), the Google sign-in is merged into it.
  'POST /auth/phone/link': async (b, token) => {
    const me = await requirePatient(token, { needPhone: false });
    const req = await checkOtp(b);
    let p = await db.one('patients', { phone: `eq.${req.phone}` });
    if (p && p.id !== me.id) {
      if (p.google_id && p.google_id !== me.google_id) throw new ApiError(409, 'phone_taken', 'This mobile number is already linked to a different Google account.');
      await db.update('patients', { id: `eq.${me.id}` }, { google_id: null });           // free the unique google_id
      [p] = await db.update('patients', { id: `eq.${p.id}` }, { google_id: me.google_id, email: p.email || me.email, name: p.name || me.name, last_login_at: new Date().toISOString() });
      await db.update('sessions', { patient_id: `eq.${me.id}` }, { patient_id: p.id });   // keep the same sign-in
      if (!me.phone) await db.remove('patients', { id: `eq.${me.id}` }).catch(() => {});
      audit(p.id, 'google.linked', 'patient', p.id, {});
    } else {
      [p] = await db.update('patients', { id: `eq.${me.id}` }, { phone: req.phone, name: me.name || clean(b.name, 100) });
    }
    if (b.consent !== false) db.insert('consents', { patient_id: p.id, phone: req.phone, purpose: 'sign_in', policy_version: POLICY_VERSION }).catch(() => {});
    return { user: await fullAccount(p) };
  },

  'POST /auth/logout': async (_b, token) => {
    if (/^[0-9a-f]{64}$/.test(token || '')) await db.remove('sessions', { token_hash: `eq.${sha256(token)}` });
    return { ok: true };
  },

  'GET /me': async (_b, token) => ({ user: await fullAccount(await requirePatient(token, { needPhone: false })) }),

  'PATCH /me': async (b, token) => {
    const p = await requirePatient(token);
    const patch = profilePatch(b);
    const [row] = Object.keys(patch).length ? await db.update('patients', { id: `eq.${p.id}` }, patch) : [p];
    audit(p.id, 'profile.updated', 'patient', p.id, { fields: Object.keys(patch) });
    return { user: await fullAccount(row) };
  },

  // Which times are already taken. Public, but carries no patient details.
  'GET /slots': async (_b, _t, q) => {
    if (!/^[a-z0-9-]{2,60}$/.test(q.get('doctor') || '') || !/^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '')) throw new ApiError(422, 'bad_query', 'doctor and date are required.');
    const rows = await db.select('appointments', { doctor_id: `eq.${q.get('doctor')}`, slot_date: `eq.${q.get('date')}`, status: 'neq.cancelled' }, { select: 'slot_time' });
    return { taken: rows.map((r) => String(r.slot_time).slice(0, 5)) };
  },

  'POST /appointments': async (b, token) => {
    const p = await requirePatient(token);
    const bad = (m) => { throw new ApiError(422, 'bad_booking', m); };
    const doc = await db.one('doctors', { id: `eq.${String(b.doctorId ?? '').slice(0, 60)}` }, { select: 'id,name,opd_days,accepting_bookings' });
    if (!doc) bad('Please choose a doctor.');
    if (!doc.accepting_bookings) bad(`${doc.name} is not taking online bookings right now. Please call the hospital.`);
    const date = String(b.date ?? '');
    const slot = String(b.slot ?? '');
    const today = istNow();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today.date || date >= addDays(today.date, BOOKING_DAYS)) bad(`Please choose a date in the next ${BOOKING_DAYS} days.`);
    if (!doc.opd_days.includes(DAY_KEYS[new Date(date + 'T00:00:00Z').getUTCDay()])) bad(`${doc.name} does not hold OPD on that day.`);
    const idx = SLOT_TIMES.indexOf(slot);
    if (idx < 0) bad('Please choose a time slot.');
    if (date === today.date && slot <= today.time) bad('That time has already passed. Please pick a later slot.');

    // who is the patient?
    let member = null; let created = false;
    if (b.familyId) {
      if (!isUuid(b.familyId)) bad('Please choose a saved patient.');
      member = await db.one('family_members', { id: `eq.${b.familyId}`, patient_id: `eq.${p.id}` });
      if (!member) bad('Please choose a saved patient.');
    } else if (b.newMember) {
      member = await db.insert('family_members', { patient_id: p.id, ...memberRow(b.newMember) });
      created = true;
    }

    const row = {
      patient_id: p.id, family_member_id: member?.id ?? null, patient_name: member?.name ?? p.name ?? 'Patient',
      doctor_id: doc.id, slot_date: date, slot_time: slot, mode: b.mode === 'video' ? 'video' : 'in_person',
      reason: clean(b.reason, 300), token: idx + 1,
      // video consults get a private, unguessable meeting room
      video_room: b.mode === 'video' ? `AlpineHospital-${randomBytes(12).toString('base64url')}` : null,
    };
    let appt;
    for (let attempt = 0; !appt; attempt++) {
      try { appt = await db.insert('appointments', row); }
      catch (e) {
        const slotTaken = e instanceof DbError && e.code === '23505' && /slot/.test(e.message);
        if (e instanceof DbError && e.code === '23505' && !slotTaken && attempt < 3) continue; // random booking code clashed: try again
        if (created) await db.remove('family_members', { id: `eq.${member.id}` }).catch(() => {});
        if (slotTaken) throw new ApiError(409, 'slot_taken', 'Sorry, someone just booked that time. Please pick another slot.');
        throw e;
      }
    }
    audit(p.id, 'appointment.booked', 'appointment', appt.code, { doctor: doc.id, date, slot });
    onBooked(appt); // confirmation now + reminder later (never blocks or breaks the booking)
    const account = await fullAccount(p);
    return { appointment: account.appointments.find((a) => a.id === appt.code), user: account };
  },

  'POST /appointments/:code/cancel': async (_b, token, _q, { code }) => {
    const p = await requirePatient(token);
    const a = await db.one('appointments', { code: `eq.${code}`, patient_id: `eq.${p.id}` });
    if (!a) throw new ApiError(404, 'not_found', 'Appointment not found.');
    if (a.status !== 'booked') throw new ApiError(409, 'not_booked', 'This appointment can no longer be cancelled.');
    if (minutesUntil(a.slot_date, String(a.slot_time).slice(0, 5)) < CANCEL_BEFORE_MIN) {
      throw new ApiError(422, 'too_late', 'Appointments can be cancelled online up to 2 hours before. Please call the hospital.');
    }
    await db.update('appointments', { id: `eq.${a.id}` }, { status: 'cancelled', cancelled_at: new Date().toISOString() });
    audit(p.id, 'appointment.cancelled', 'appointment', a.code, {});
    onCancelled(a);
    return { user: await fullAccount(p) };
  },

  'GET /health': async () => ({ ok: true, otpKey: !!KEY, google: !!GOOGLE_CLIENT_ID, db: DB_READY, messages: notifyMode() }),
};

// "POST /appointments/:code/cancel" → matcher
const allRoutes = { ...routes, ...publicRoutes, ...staffRoutes, ...captchaRoutes, ...guideRoutes, ...reportRoutes({ startOtp, checkOtp, requirePatient }) };
// routes whose body is a raw file (bytes), not JSON, with their size limit
const RAW_ROUTES = { 'PUT /staff/reports/:code/file': 10 * 1024 * 1024 + 1, 'PUT /staff/doctors/:id/photo': 3 * 1024 * 1024 + 1, 'POST /guide/report': 8 * 1024 * 1024 + 1 };
const table = Object.entries(allRoutes).map(([key, fn]) => {
  const [method, pattern] = key.split(' ');
  const names = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '$');
  return { method, re, names, fn, raw: RAW_ROUTES[key] };
});

// Hourly: drop expired sign-ins and old code requests (they hold phone numbers we no longer need).
function housekeeping() {
  const now = new Date().toISOString();
  db.remove('sessions', { expires_at: `lt.${now}` }).catch(() => {});
  db.remove('otp_requests', { created_at: `lt.${new Date(Date.now() - 2 * 864e5).toISOString()}` }).catch(() => {});
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.replace(/^\/api/, '');
  // nosniff / no framing / no referrer on every API reply
  const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', ...corsHeaders(req.headers.origin) };
  const send = (status, obj, extra = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY, ...extra }); res.end(JSON.stringify(obj)); };
  if (req.method === 'OPTIONS') { res.writeHead(204, SECURITY); return res.end(); } // browser's pre-check before a cross-site call
  let route; let params = {};
  for (const r of table) {
    const m = r.method === req.method && path.match(r.re);
    if (m) { route = r; params = Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])])); break; }
  }
  if (!route) return send(404, { message: 'Not found' });
  try {
    const limit = route.raw ?? 10_000;
    const chunks = []; let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) {
        // answer and close this connection (Node closes it after the reply): the rest of the upload is never read
        send(413, { message: route.raw ? `The file is larger than ${Math.floor(route.raw / 1048576)} MB.` : 'Too large' }, { Connection: 'close' });
        return;
      }
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    const body = route.raw ? buf : buf.length ? JSON.parse(buf.toString('utf8')) : {};
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const ip = clientIp(req);
    const out = await route.fn(body, token, url.searchParams, params, { ip });
    if (out instanceof FileReply) {
      res.writeHead(200, {
        'Content-Type': out.type, 'Content-Length': out.data.length, 'Cache-Control': 'no-store', ...SECURITY,
        'Content-Disposition': `attachment; filename="${out.name.replace(/[^\w.-]/g, '_')}"`,
      });
      return res.end(out.data);
    }
    send(200, out);
  } catch (e) {
    if (e instanceof SyntaxError) return send(400, { message: 'Bad request' });
    const known = e instanceof ApiError || (e instanceof DbError && e.status === 503);
    if (!known) console.error(e);
    send(known ? e.status : 500, { code: e.code || 'server_error', message: known ? e.message : 'Something went wrong. Please try again.' });
  }
}).listen(PORT, () => {
  console.log(`Website origins allowed: ${ORIGINS.size ? [...ORIGINS].join(', ') : 'same site only'}`);
  console.log(`API server on http://localhost:${PORT}  (OTP key: ${KEY ? 'loaded' : 'MISSING'}, Google: ${GOOGLE_CLIENT_ID ? 'on' : 'off'}, database: ${DB_READY ? 'connected' : 'MISSING'})`);
  if (DB_READY) { startNotifier(); housekeeping(); setInterval(housekeeping, 3600e3); }
});
