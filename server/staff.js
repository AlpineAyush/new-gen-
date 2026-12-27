// ------------------------------------------------------------------
// Staff panel API (/staff/*) and public live data (/public/*, /requests).
// Every staff route checks the role on the server; the panel's menus
// only hide what a role cannot use, they are not the protection.
// ------------------------------------------------------------------
import { db, DbError, storage } from './db.js';
import { ApiError, sha256, clean, istNow, addDays, newToken, isToken, audit, hashPassword, checkPassword, tempPassword, passwordProblem, limiter } from './util.js';
import { onCancelled, onRequest, notifyMode, TEMPLATE_LABELS, kickNow } from './notify.js';
import { topicOf } from '../src/data/feedback.js';

const STAFF_SESSION_HOURS = 12;
const MAX_FAILS = 5;
const LOCK_MIN = 15;
const ROLE_PREFIX = { admin: 'ADM', reception: 'FD', doctor: 'DOC', lab: 'LAB' };
const ALL = ['admin', 'reception', 'doctor', 'lab'];

const APPT_STATUS = { booked: 'Booked', arrived: 'Arrived', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No show' };
const REQ_STATUS = { new: 'New', in_progress: 'In progress', done: 'Done' };
const fromLabel = (map, label) => Object.keys(map).find((k) => map[k] === label);

const deny = () => new ApiError(403, 'forbidden', 'Your role cannot do this.');
const toStaff = (s) => ({ id: s.staff_code, name: s.name, role: s.role, doctor: s.doctor_id, phone: s.phone, email: s.email, active: s.active, lastLogin: s.last_login_at });

export async function requireStaff(token, roles = ALL) {
  const expired = new ApiError(401, 'no_session', 'Your staff session has ended. Please sign in again.');
  if (!isToken(token)) throw expired;
  const s = await db.one('sessions', { token_hash: `eq.${sha256(token)}`, expires_at: `gt.${new Date().toISOString()}` }, { select: 'staff_id' });
  if (!s?.staff_id) throw expired;
  const staff = await db.one('staff', { id: `eq.${s.staff_id}` });
  if (!staff?.active) throw expired;
  if (!roles.includes(staff.role)) throw deny();
  return staff;
}
const log = (staff, action, entity, id, details) => audit('staff', staff.id, action, entity, id, details);

/* ---------------- shapes the panel already uses ---------------- */
function toAppt(a) {
  const p = a.patients ?? {};
  const m = a.family_members;
  const age = m?.age ?? (p.dob ? Math.floor((Date.now() - new Date(p.dob)) / 3.15576e10) : null);
  return {
    id: a.code, doctor: a.doctor_id, doctorName: a.doctors?.name, dept: a.doctors?.dept,
    patient: { name: a.patient_name, age, gender: m?.gender ?? p.gender ?? '', relation: m ? m.relation : 'Self' },
    mode: a.mode === 'video' ? 'video' : 'in-person', reason: a.reason ?? '', date: a.slot_date, slot: String(a.slot_time).slice(0, 5),
    ...(a.video_room && !['cancelled', 'completed'].includes(a.status) ? { videoUrl: `${(process.env.VIDEO_BASE_URL || 'https://meet.jit.si').replace(/\/$/, '')}/${a.video_room}` } : {}),
    token: a.token, bookedBy: String(p.phone ?? '').replace(/^\+91(?=\d{10}$)/, ''), status: APPT_STATUS[a.status] ?? a.status, at: a.created_at,
  };
}
const toReq = (r) => ({ id: r.code, type: r.type, data: r.data ?? {}, status: REQ_STATUS[r.status] ?? r.status, priority: r.priority, at: r.created_at });
const FB_STATUS = { new: 'New', in_progress: 'In progress', resolved: 'Resolved' };
const toFeedback = (f) => ({
  id: f.code, topic: f.category, topicLabel: topicOf(f.category)?.label ?? f.category, rating: f.rating, message: f.message,
  about: f.about, visitDate: f.visit_date, anonymous: f.anonymous, name: f.name, phone: f.phone, wantsReply: f.wants_reply,
  serious: f.serious, page: f.page, status: FB_STATUS[f.status] ?? f.status, note: f.staff_note ?? '', at: f.created_at, updated: f.updated_at,
});

/** What the website shows about a doctor. Empty database fields are left out, so the built-in text stays. */
function toPublicDoctor(d) {
  const out = { id: d.id, days: d.opd_days, fee: d.fee, paused: !d.accepting_bookings };
  if (d.title) out.title = d.title;
  if (Number.isInteger(d.years)) out.years = d.years;
  if (d.qualifications?.length) out.qual = d.qualifications;
  if (d.languages?.length) out.langs = d.languages;
  if (d.achievements?.length) out.achievements = d.achievements;
  if (d.intro) out.intro = d.intro;
  // only photos uploaded in the panel; null tells the site to use its built-in photo
  out.photo = d.photo_url?.includes('/object/public/doctor-photos/') ? d.photo_url : null;
  return out;
}

/* ---------------- public: live numbers + website forms ---------------- */
const formLimit = limiter(8, 10, 'Too many requests from this device. Please call the hospital instead.');

// Every visitor asks for the live status on arrival and once a minute. One database read is shared
// for a few seconds, and dropped as soon as staff change beds, wait times, blood stock or a doctor.
const STATUS_TTL = 5000;
let statusCache = null; // { at, promise }
const statusChanged = () => { statusCache = null; };

async function readStatus() {
  const [beds, ops, blood, doctors] = await Promise.all([
    db.select('beds', {}, { order: 'sort.asc' }),
    db.one('ops_status', { id: 'eq.1' }),
    db.select('blood_stock', {}, { order: 'sort.asc' }),
    db.select('doctors', {}, { select: 'id,opd_days,fee,accepting_bookings,title,years,qualifications,languages,achievements,intro,photo_url' }),
  ]);
  return {
    beds: beds.map((b) => ({ name: b.ward, free: b.free, total: b.total })),
    ops: { opdWait: ops?.opd_wait_min ?? 0, ambulances: ops?.ambulances_ready ?? 0 },
    blood: blood.map((b) => ({ group: b.blood_group, units: b.units })),
    doctors: doctors.map(toPublicDoctor),
    messages: notifyMode(), // so the site only promises a WhatsApp/SMS when one is really sent
    at: new Date().toISOString(),
  };
}

export const publicRoutes = {
  'GET /public/status': () => {
    if (statusCache && Date.now() - statusCache.at < STATUS_TTL) return statusCache.promise;
    const entry = { at: Date.now(), promise: readStatus() };
    statusCache = entry;
    entry.promise.catch(() => { if (statusCache === entry) statusCache = null; }); // never keep a failure
    return entry.promise;
  },

  // Every public form (call back, ambulance, home services, blood, donors, international)
  'POST /requests': async (b, _t, _q, _p, ctx) => {
    formLimit(ctx.ip);
    const type = clean(b.type, 60);
    if (!type || !/^[\p{L}\p{N} &()'/.,-]+$/u.test(type)) throw new ApiError(422, 'bad_request', 'Unknown request type.');
    const entries = Object.entries(b.data && typeof b.data === 'object' ? b.data : {}).slice(0, 25);
    const data = Object.fromEntries(entries.map(([k, v]) => [String(k).slice(0, 40), String(v ?? '').slice(0, 600)]).filter(([, v]) => v));
    const phone = String(data.Phone ?? data.WhatsApp ?? '').replace(/[^\d+]/g, '');
    if (!/\d{7,15}/.test(phone)) throw new ApiError(422, 'bad_request', 'Please give a phone number so we can call you.');
    const urgent = /ambulance|blood request/i.test(type);
    const row = await db.insert('service_requests', {
      type, data, name: clean(data.Name ?? data.Patient, 100), phone: phone.slice(0, 20), priority: urgent ? 'urgent' : 'normal',
    });
    onRequest(row);
    return { id: row.code, status: 'New', at: row.created_at };
  },

  // Floating Feedback button. Can be anonymous; a phone number is only kept when given.
  'POST /feedback': async (b, _t, _q, _p, ctx) => {
    formLimit(ctx.ip);
    const bad = (m) => { throw new ApiError(422, 'bad_request', m); };
    if (b.website) return { id: 'FB' + newToken().slice(0, 8).toUpperCase() }; // hidden field only bots fill in
    const topic = topicOf(String(b.topic ?? ''));
    if (!topic) bad('Please choose what your feedback is about.');
    const message = clean(b.message, 2000) ?? '';
    if (message.length < 10) bad('Please write a little more (at least 10 characters).');
    const rating = b.rating == null || b.rating === '' ? null : Number(b.rating);
    if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) bad('Rating must be 1 to 5 stars.');
    let visit = null;
    if (b.visitDate) {
      visit = String(b.visitDate);
      const d = new Date(visit + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(visit) || Number.isNaN(+d) || d > new Date(Date.now() + 864e5) || d < new Date(Date.now() - 2 * 365 * 864e5)) bad('Please pick a visit date in the last two years.');
    }
    const anonymous = !!b.anonymous;
    const phone = anonymous ? '' : String(b.phone ?? '').replace(/\D/g, '');
    if (phone && !/^[6-9]\d{9}$/.test(phone)) bad('Enter a valid 10-digit mobile number, or leave it empty.');
    const name = anonymous ? '' : (clean(b.name, 100) ?? '');
    if ((phone || name) && b.consent !== true) bad('Please tick the consent box so we can keep your contact details.');
    const wantsReply = !anonymous && !!b.wantsReply;
    if (wantsReply && !phone) bad('Add your mobile number so we can reply.');
    const row = await db.insert('feedback', {
      category: topic.key, rating, message, about: clean(b.about, 120) || null, visit_date: visit, anonymous,
      name: name || null, phone: phone || null, wants_reply: wantsReply, serious: !!topic.serious, page: clean(b.page, 120) || null,
    });
    return { id: row.code };
  },
};

/* ---------------- staff ---------------- */
export const staffRoutes = {
  'POST /staff/login': async (b) => {
    const code = String(b.staffId ?? '').trim().toUpperCase();
    const wrong = new ApiError(401, 'bad_login', 'Staff ID or password is not correct.');
    if (!/^[A-Z]{2,4}\d{2,5}$/.test(code) || typeof b.password !== 'string') throw wrong;
    const s = await db.one('staff', { staff_code: `eq.${code}` });
    if (s?.locked_until && new Date(s.locked_until) > new Date()) {
      throw new ApiError(423, 'locked', `Too many wrong passwords. Try again after ${new Date(s.locked_until).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}, or ask an administrator to reset it.`);
    }
    const ok = await checkPassword(b.password, s?.password_hash); // runs even for unknown IDs, so timing gives nothing away
    if (!s || !s.active || !ok) {
      if (s) {
        const fails = s.failed_logins + 1;
        await db.update('staff', { id: `eq.${s.id}` }, fails >= MAX_FAILS
          ? { failed_logins: 0, locked_until: new Date(Date.now() + LOCK_MIN * 60000).toISOString() }
          : { failed_logins: fails });
        audit('staff', s.id, 'login.failed', 'staff', s.staff_code, { fails });
      }
      throw wrong;
    }
    const [row] = await db.update('staff', { id: `eq.${s.id}` }, { failed_logins: 0, locked_until: null, last_login_at: new Date().toISOString() });
    const token = newToken();
    await db.insert('sessions', { token_hash: sha256(token), staff_id: s.id, expires_at: new Date(Date.now() + STAFF_SESSION_HOURS * 3600e3).toISOString() });
    log(s, 'login', 'staff', s.staff_code, {});
    return { token, staff: toStaff(row), mustChangePassword: !s.password_set_at };
  },

  'POST /staff/logout': async (_b, token) => {
    if (isToken(token)) await db.remove('sessions', { token_hash: `eq.${sha256(token)}` });
    return { ok: true };
  },

  'GET /staff/me': async (_b, token) => {
    const s = await requireStaff(token);
    return { staff: toStaff(s), mustChangePassword: !s.password_set_at };
  },

  'POST /staff/password': async (b, token) => {
    const s = await requireStaff(token);
    if (!(await checkPassword(String(b.current ?? ''), s.password_hash))) throw new ApiError(422, 'bad_password', 'Your current password is not correct.');
    const problem = passwordProblem(b.next);
    if (problem) throw new ApiError(422, 'weak_password', problem);
    if (b.next === b.current) throw new ApiError(422, 'same_password', 'Choose a new password, different from the current one.');
    await db.update('staff', { id: `eq.${s.id}` }, { password_hash: await hashPassword(b.next), password_set_at: new Date().toISOString() });
    // sign out every other device of this staff member
    await db.remove('sessions', { staff_id: `eq.${s.id}`, token_hash: `neq.${sha256(token)}` });
    log(s, 'password.changed', 'staff', s.staff_code, {});
    return { ok: true };
  },

  /* ----- appointments ----- */
  'GET /staff/appointments': async (_b, token) => {
    const s = await requireStaff(token, ['admin', 'reception', 'doctor']);
    if (s.role === 'doctor' && !s.doctor_id) return { appointments: [] };
    const today = istNow().date;
    const rows = await db.select('appointments', {
      and: `(slot_date.gte.${addDays(today, -7)},slot_date.lte.${addDays(today, 30)})`,
      ...(s.role === 'doctor' ? { doctor_id: `eq.${s.doctor_id}` } : {}),
    }, { select: '*,doctors(name,dept),family_members(age,gender,relation),patients(phone,dob,gender)', order: 'slot_date.asc,slot_time.asc', limit: 2000 });
    return { appointments: rows.map(toAppt) };
  },

  'POST /staff/appointments/:code/status': async (b, token, _q, { code }) => {
    const s = await requireStaff(token, ['admin', 'reception', 'doctor']);
    const next = fromLabel(APPT_STATUS, b.status) ?? (APPT_STATUS[b.status] ? b.status : null);
    if (!next) throw new ApiError(422, 'bad_status', 'Unknown status.');
    const a = await db.one('appointments', { code: `eq.${code}` });
    if (!a) throw new ApiError(404, 'not_found', 'Appointment not found.');
    if (s.role === 'doctor' && (a.doctor_id !== s.doctor_id || !['arrived', 'completed', 'no_show'].includes(next))) throw deny();
    const allowed = { booked: ['arrived', 'cancelled', 'no_show'], arrived: ['completed', 'cancelled'], completed: [], cancelled: [], no_show: ['arrived'] };
    if (!allowed[a.status].includes(next)) throw new ApiError(409, 'bad_change', `An appointment that is ${APPT_STATUS[a.status].toLowerCase()} cannot be marked ${APPT_STATUS[next].toLowerCase()}.`);
    await db.update('appointments', { id: `eq.${a.id}` }, { status: next, ...(next === 'cancelled' ? { cancelled_at: new Date().toISOString() } : {}) });
    log(s, `appointment.${next}`, 'appointment', a.code, { from: a.status });
    if (next === 'cancelled') onCancelled(a);
    return { ok: true, status: APPT_STATUS[next] };
  },

  /* ----- requests inbox ----- */
  'GET /staff/requests': async (_b, token) => {
    await requireStaff(token, ['admin', 'reception']);
    const rows = await db.select('service_requests', {}, { order: 'created_at.desc', limit: 500 });
    return { requests: rows.map(toReq) };
  },

  'PATCH /staff/requests/:code': async (b, token, _q, { code }) => {
    const s = await requireStaff(token, ['admin', 'reception']);
    const next = fromLabel(REQ_STATUS, b.status);
    if (!next) throw new ApiError(422, 'bad_status', 'Unknown status.');
    const rows = await db.update('service_requests', { code: `eq.${code}` }, { status: next, ...(next === 'in_progress' ? { assigned_to: s.id } : {}) });
    if (!rows.length) throw new ApiError(404, 'not_found', 'Request not found.');
    log(s, `request.${next}`, 'service_request', code, {});
    return { request: toReq(rows[0]) };
  },

  /* ----- feedback (administrators only: it can be about any staff member) ----- */
  'GET /staff/feedback': async (_b, token) => {
    await requireStaff(token, ['admin']);
    const rows = await db.select('feedback', {}, { order: 'created_at.desc', limit: 500 });
    return { feedback: rows.map(toFeedback) };
  },

  'PATCH /staff/feedback/:code': async (b, token, _q, { code }) => {
    const s = await requireStaff(token, ['admin']);
    const patch = {};
    if ('status' in b) { const st = fromLabel(FB_STATUS, b.status); if (!st) throw new ApiError(422, 'bad_status', 'Unknown status.'); patch.status = st; patch.handled_by = s.id; }
    if ('note' in b) patch.staff_note = clean(b.note, 1000) || null;
    if (!Object.keys(patch).length) throw new ApiError(422, 'bad_request', 'Nothing to change.');
    const rows = await db.update('feedback', { code: `eq.${code}` }, patch);
    if (!rows.length) throw new ApiError(404, 'not_found', 'Feedback not found.');
    log(s, 'feedback.updated', 'feedback', code, { fields: Object.keys(patch) });
    return { feedback: toFeedback(rows[0]) };
  },

  /* ----- patient messages (outbox log) ----- */
  'GET /staff/messages': async (_b, token) => {
    await requireStaff(token, ['admin', 'reception']);
    const rows = await db.select('notifications', {}, { order: 'created_at.desc', limit: 300 });
    const mask = (p) => (p ? p.replace(/^(\+\d{2})(\d{2})\d+(\d{3})$/, '$1 $2•••••$3') : null);
    return {
      mode: notifyMode(),
      messages: rows.map((n) => ({
        id: n.id, template: TEMPLATE_LABELS[n.template] ?? n.template, channel: n.channel, to: n.channel === 'email' ? n.email : mask(n.phone),
        body: n.body, status: n.status, error: n.error, attempts: n.attempts, ref: n.entity_id, at: n.created_at, sendAfter: n.send_after, sentAt: n.sent_at,
      })),
    };
  },

  'POST /staff/messages/:id/retry': async (_b, token, _q, { id }) => {
    const s = await requireStaff(token, ['admin', 'reception']);
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'not_found', 'Message not found.');
    const rows = await db.update('notifications', { id: `eq.${id}`, status: 'in.(failed,not_sent)' }, { status: 'queued', attempts: 0, error: null, send_after: new Date().toISOString() });
    if (!rows.length) throw new ApiError(409, 'not_retryable', 'Only failed or unsent messages can be sent again.');
    log(s, 'message.retry', 'notification', id, { template: rows[0].template });
    kickNow();
    return { ok: true };
  },

  /* ----- doctors (fee, OPD days, online booking) ----- */
  'PATCH /staff/doctors/:id': async (b, token, _q, { id }) => {
    const s = await requireStaff(token, ['admin']);
    const patch = {};
    const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    if ('days' in b) {
      if (!Array.isArray(b.days) || b.days.some((d) => !DAYS.includes(d))) throw new ApiError(422, 'bad_days', 'Unknown OPD day.');
      patch.opd_days = DAYS.filter((d) => b.days.includes(d));
    }
    if ('fee' in b) {
      const fee = Number(b.fee);
      if (!Number.isInteger(fee) || fee < 0 || fee > 100000) throw new ApiError(422, 'bad_fee', 'Enter a fee between ₹0 and ₹1,00,000.');
      patch.fee = fee;
    }
    if ('paused' in b) patch.accepting_bookings = !b.paused;
    // profile text
    const text = (v, max, label) => { const t = clean(v, max + 1); if (t && t.length > max) throw new ApiError(422, 'too_long', `${label} is too long (max ${max} characters).`); return t; };
    const list = (v, maxItems, maxLen, label) => {
      if (!Array.isArray(v)) throw new ApiError(422, 'bad_list', `${label} must be a list.`);
      const out = v.map((x) => clean(String(x ?? ''), maxLen + 1)).filter(Boolean);
      if (out.length > maxItems) throw new ApiError(422, 'too_many', `Keep ${label.toLowerCase()} to ${maxItems} lines.`);
      if (out.some((x) => x.length > maxLen)) throw new ApiError(422, 'too_long', `Each line of ${label.toLowerCase()} can have up to ${maxLen} characters.`);
      return out;
    };
    if ('title' in b) patch.title = text(b.title, 140, 'Title');
    if ('intro' in b) patch.intro = text(b.intro, 900, 'About');
    if ('years' in b) { const y = Number(b.years); if (!Number.isInteger(y) || y < 0 || y > 70) throw new ApiError(422, 'bad_years', 'Years of experience must be between 0 and 70.'); patch.years = y; }
    if ('qual' in b) patch.qualifications = list(b.qual, 10, 80, 'Qualifications');
    if ('langs' in b) patch.languages = list(b.langs, 8, 30, 'Languages');
    if ('achievements' in b) patch.achievements = list(b.achievements, 8, 220, 'Achievements');
    if (!Object.keys(patch).length) throw new ApiError(422, 'nothing', 'Nothing to change.');
    const rows = await db.update('doctors', { id: `eq.${id}` }, patch);
    statusChanged();
    if (!rows.length) throw new ApiError(404, 'not_found', 'Doctor not found.');
    log(s, 'doctor.updated', 'doctor', id, { fields: Object.keys(patch) });
    return { doctor: toPublicDoctor(rows[0]) };
  },

  // Raw image in the body (see RAW_ROUTES in index.js). Checked by its first bytes, not by what the browser claims.
  'PUT /staff/doctors/:id/photo': async (buf, token, _q, { id }) => {
    const s = await requireStaff(token, ['admin']);
    if (!Buffer.isBuffer(buf) || !buf.length) throw new ApiError(422, 'no_file', 'Choose a photo.');
    if (buf.length > 3 * 1024 * 1024) throw new ApiError(413, 'too_big', 'The photo is larger than 3 MB.');
    const kind = buf[0] === 0xff && buf[1] === 0xd8 ? ['jpg', 'image/jpeg']
      : buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? ['png', 'image/png']
        : buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP' ? ['webp', 'image/webp'] : null;
    if (!kind) throw new ApiError(422, 'bad_image', 'Use a JPG, PNG or WebP photo.');
    const d = await db.one('doctors', { id: `eq.${id}` }, { select: 'id,photo_url' });
    if (!d) throw new ApiError(404, 'not_found', 'Doctor not found.');
    const path = `${id}-${Date.now()}.${kind[0]}`; // new name each time, so no old copy is served from cache
    await storage.upload('doctor-photos', path, buf, kind[1]);
    const [row] = await db.update('doctors', { id: `eq.${id}` }, { photo_url: storage.publicUrl('doctor-photos', path) });
    statusChanged();
    const old = d.photo_url?.split('/object/public/doctor-photos/')[1];
    if (old) storage.remove('doctor-photos', [old]).catch(() => {});
    log(s, 'doctor.photo', 'doctor', id, { bytes: buf.length });
    return { doctor: toPublicDoctor(row) };
  },

  /* ----- live numbers ----- */
  'PATCH /staff/beds': async (b, token) => {
    const s = await requireStaff(token, ['admin', 'reception']);
    const bed = await db.one('beds', { ward: `eq.${String(b.ward ?? '')}` });
    if (!bed) throw new ApiError(404, 'not_found', 'Ward not found.');
    const free = Number(b.free);
    if (!Number.isInteger(free) || free < 0 || free > bed.total) throw new ApiError(422, 'bad_number', `Free beds must be between 0 and ${bed.total}.`);
    await db.update('beds', { ward: `eq.${bed.ward}` }, { free });
    statusChanged();
    log(s, 'beds.updated', 'beds', bed.ward, { from: bed.free, to: free });
    return { ok: true };
  },

  'PATCH /staff/ops': async (b, token) => {
    const s = await requireStaff(token, ['admin', 'reception']);
    const patch = {};
    if ('opdWait' in b) { const v = Number(b.opdWait); if (!Number.isInteger(v) || v < 0 || v > 600) throw new ApiError(422, 'bad_number', 'OPD wait must be 0–600 minutes.'); patch.opd_wait_min = v; }
    if ('ambulances' in b) { const v = Number(b.ambulances); if (!Number.isInteger(v) || v < 0 || v > 50) throw new ApiError(422, 'bad_number', 'Ambulances must be 0–50.'); patch.ambulances_ready = v; }
    await db.update('ops_status', { id: 'eq.1' }, patch);
    statusChanged();
    log(s, 'ops.updated', 'ops_status', '1', patch);
    return { ok: true };
  },

  'PATCH /staff/blood': async (b, token) => {
    const s = await requireStaff(token, ['admin', 'reception', 'lab']);
    const units = Number(b.units);
    if (!Number.isInteger(units) || units < 0 || units > 2000) throw new ApiError(422, 'bad_number', 'Units must be 0–2000.');
    const rows = await db.update('blood_stock', { blood_group: `eq.${String(b.group ?? '')}` }, { units });
    statusChanged();
    if (!rows.length) throw new ApiError(404, 'not_found', 'Blood group not found.');
    log(s, 'blood.updated', 'blood_stock', b.group, { units });
    return { ok: true };
  },

  /* ----- staff accounts (admin only) ----- */
  'GET /staff/accounts': async (_b, token) => {
    await requireStaff(token, ['admin']);
    const rows = await db.select('staff', {}, { order: 'staff_code.asc' });
    return { staff: rows.map(toStaff) };
  },

  'POST /staff/accounts': async (b, token) => {
    const s = await requireStaff(token, ['admin']);
    const name = clean(b.name, 100);
    const role = String(b.role ?? '');
    if (!name || name.length < 2) throw new ApiError(422, 'bad_staff', 'Enter the staff member\u2019s full name.');
    if (!ROLE_PREFIX[role]) throw new ApiError(422, 'bad_staff', 'Choose a role.');
    let doctorId = null;
    if (role === 'doctor') {
      const d = await db.one('doctors', { id: `eq.${String(b.doctorId ?? '')}` }, { select: 'id' });
      if (!d) throw new ApiError(422, 'bad_staff', 'Choose which doctor this account belongs to.');
      doctorId = d.id;
    }
    const phone = String(b.phone ?? '').replace(/\D/g, '');
    if (phone && !/^[6-9]\d{9}$/.test(phone)) throw new ApiError(422, 'bad_staff', 'Enter a valid 10-digit mobile number, or leave it empty.');
    const prefix = ROLE_PREFIX[role];
    const existing = await db.select('staff', { staff_code: `like.${prefix}*` }, { select: 'staff_code' });
    const n = Math.max(0, ...existing.map((x) => Number(x.staff_code.slice(prefix.length)) || 0)) + 1;
    const password = tempPassword();
    let row;
    try {
      row = await db.insert('staff', { staff_code: `${prefix}${String(n).padStart(3, '0')}`, name, role, doctor_id: doctorId, phone: phone ? `+91${phone}` : null, password_hash: await hashPassword(password) });
    } catch (e) {
      if (e instanceof DbError && e.code === '23505') throw new ApiError(409, 'taken', 'That mobile number already belongs to another staff account.');
      throw e;
    }
    log(s, 'staff.created', 'staff', row.staff_code, { role });
    return { staff: toStaff(row), tempPassword: password }; // shown once to the admin, never stored in plain text
  },

  'POST /staff/accounts/:code/reset': async (_b, token, _q, { code }) => {
    const s = await requireStaff(token, ['admin']);
    const password = tempPassword();
    const rows = await db.update('staff', { staff_code: `eq.${code}` }, { password_hash: await hashPassword(password), password_set_at: null, failed_logins: 0, locked_until: null });
    if (!rows.length) throw new ApiError(404, 'not_found', 'Staff account not found.');
    await db.remove('sessions', { staff_id: `eq.${rows[0].id}` });
    log(s, 'staff.password_reset', 'staff', code, {});
    return { tempPassword: password };
  },

  'PATCH /staff/accounts/:code': async (b, token, _q, { code }) => {
    const s = await requireStaff(token, ['admin']);
    if (code === s.staff_code) throw new ApiError(422, 'self', 'You cannot switch off your own account.');
    const rows = await db.update('staff', { staff_code: `eq.${code}` }, { active: !!b.active });
    if (!rows.length) throw new ApiError(404, 'not_found', 'Staff account not found.');
    if (!b.active) await db.remove('sessions', { staff_id: `eq.${rows[0].id}` });
    log(s, b.active ? 'staff.enabled' : 'staff.disabled', 'staff', code, {});
    return { staff: toStaff(rows[0]) };
  },
};
