// ------------------------------------------------------------------
// Patient messages: booking confirmations, reminders, cancellations,
// "report ready", and "we got your request".
//
// Every message is first saved in `notifications` (the outbox). A small
// sender inside this server sends what is due, retries failures and
// records the result, so the staff panel shows exactly what went out.
//
// Providers (pick one in .env; with none, messages are recorded but NOT sent):
//   NOTIFY_CHANNEL=whatsapp   WhatsApp Cloud API (Meta): WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
//                             approved templates named WA_TEMPLATE_<NAME> (defaults below)
//   NOTIFY_CHANNEL=sms        MSG91 Flow (DLT-approved templates): MSG91_AUTH_KEY, MSG91_TPL_<NAME>
//   RESEND_API_KEY + NOTIFY_EMAIL_FROM   also email patients who saved an email address
//
// DiOTP (used for login codes) cannot send custom messages, so it is not a provider here.
// ------------------------------------------------------------------
import { db, DbError } from './db.js';

const env = process.env;
const SITE = (env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
const EMERGENCY = '9767438011';

export const CHANNEL = ['whatsapp', 'sms'].includes(env.NOTIFY_CHANNEL) ? env.NOTIFY_CHANNEL : null;
const READY = {
  whatsapp: !!(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID),
  sms: !!env.MSG91_AUTH_KEY,
  email: !!(env.RESEND_API_KEY && env.NOTIFY_EMAIL_FROM),
};
/** What the site may promise patients. */
export const notifyMode = () => ({ channel: CHANNEL && READY[CHANNEL] ? CHANNEL : null, email: READY.email });

/* ---------------- templates ----------------
   `vars` are positional because WhatsApp and DLT templates are ({{1}}, {{2}}… / ##var1##…).
   Register the same wording with the provider; `text` is what we log and email. */
const T = {
  booking_confirmed: {
    label: 'Booking confirmed', essential: true, subject: 'Your appointment is confirmed',
    vars: ['code', 'patient', 'doctor', 'date', 'time', 'where', 'token'],
    text: (v) => `Alpine Hospital: Appointment ${v.code} for ${v.patient} with ${v.doctor} is confirmed for ${v.date} at ${v.time}, ${v.where}. Token ${v.token}. Manage it at ${SITE}/portal`,
  },
  booking_cancelled: {
    label: 'Booking cancelled', essential: true, subject: 'Your appointment was cancelled',
    vars: ['code', 'patient', 'doctor', 'date', 'time'],
    text: (v) => `Alpine Hospital: Appointment ${v.code} for ${v.patient} with ${v.doctor} on ${v.date} at ${v.time} has been cancelled. To book again visit ${SITE}/appointment`,
  },
  reminder: {
    label: 'Reminder', essential: false, subject: 'Appointment reminder',
    vars: ['patient', 'doctor', 'when', 'time', 'code'],
    text: (v) => `Alpine Hospital reminder: ${v.patient} has an appointment with ${v.doctor} ${v.when} at ${v.time} (${v.code}). Please arrive 15 minutes early.`,
  },
  report_ready: {
    label: 'Report ready', essential: true, subject: 'Your report is ready',
    vars: ['patient', 'test', 'code'],
    text: (v) => `Alpine Hospital: The ${v.test} report for ${v.patient} (${v.code}) is ready. Download it at ${SITE}/reports with an OTP to this number.`,
  },
  request_received: {
    label: 'Request received', essential: true, subject: 'We received your request',
    vars: ['type', 'code'],
    text: (v) => `Alpine Hospital: We received your ${v.type} request (${v.code}). Our team will call you shortly. In an emergency call ${EMERGENCY}.`,
  },
};
export const TEMPLATE_LABELS = Object.fromEntries(Object.entries(T).map(([k, t]) => [k, t.label]));

/* ---------------- formatting helpers ---------------- */
export const dateLabel = (ymd) => new Date(ymd + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const timeLabel = (hhmm) => {
  const [h, m] = String(hhmm).slice(0, 5).split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const istInstant = (ymd, hhmm) => new Date(`${ymd}T${String(hhmm).slice(0, 5)}:00+05:30`);

/* ---------------- queueing ---------------- */
/**
 * Save a message (one per channel) to the outbox.
 * to: { patient?: patients row, phone?: '+91…', email? }
 */
export async function queue(template, to, vars, { entity, entityId, sendAfter, dedupe } = {}) {
  const t = T[template];
  if (!t) throw new Error(`Unknown template ${template}`);
  const p = to.patient;
  if (p && p.notify === false && !t.essential) return [];
  const phone = to.phone ?? p?.phone ?? null;
  const email = to.email ?? p?.email ?? null;
  const body = t.text(vars);
  const rows = [];
  if (phone) rows.push({ channel: CHANNEL ?? 'whatsapp', phone });
  if (email && READY.email) rows.push({ channel: 'email', email });
  const out = [];
  for (const r of rows) {
    try {
      out.push(await db.insert('notifications', {
        ...r, patient_id: p?.id ?? null, template, vars, body, entity, entity_id: entityId,
        send_after: (sendAfter ?? new Date()).toISOString(), dedupe_key: dedupe ? `${dedupe}:${r.channel}` : null,
      }));
    } catch (e) {
      if (!(e instanceof DbError && e.code === '23505')) throw e; // already queued: fine
    }
  }
  kick();
  return out;
}

/** Never let a message problem break a booking: log and move on. */
export const queueSafe = (...args) => queue(...args).catch((e) => console.warn('notify: could not queue', args[0], e.message));

/* ---------------- events ---------------- */
async function apptContext(a) {
  const [doc, patient] = await Promise.all([
    db.one('doctors', { id: `eq.${a.doctor_id}` }, { select: 'name' }),
    db.one('patients', { id: `eq.${a.patient_id}` }),
  ]);
  const time = String(a.slot_time).slice(0, 5);
  return { patient, doctor: doc?.name ?? 'your doctor', time, vars: { code: a.code, patient: a.patient_name, doctor: doc?.name ?? 'your doctor', date: dateLabel(a.slot_date), time: timeLabel(time) } };
}

export async function onBooked(a) {
  try {
    const c = await apptContext(a);
    await queue('booking_confirmed', { patient: c.patient }, {
      ...c.vars, token: String(a.token ?? '-'),
      where: a.mode === 'video' ? 'by video call (join from your account)' : 'at the hospital (please arrive 15 minutes early)',
    }, { entity: 'appointment', entityId: a.code, dedupe: `confirmed:${a.code}` });

    // reminder: 6 PM the evening before; if booked later than that, 3 hours before
    const slot = istInstant(a.slot_date, c.time);
    const evening = new Date(istInstant(a.slot_date, '18:00').getTime() - 864e5);
    let at = evening; let when = 'tomorrow';
    if (evening.getTime() < Date.now() + 10 * 60000) { at = new Date(slot.getTime() - 3 * 3600e3); when = 'today'; }
    if (at.getTime() > Date.now() + 10 * 60000) {
      await queue('reminder', { patient: c.patient }, { patient: c.vars.patient, doctor: c.vars.doctor, when, time: c.vars.time, code: a.code },
        { entity: 'appointment', entityId: a.code, sendAfter: at, dedupe: `reminder:${a.code}` });
    }
  } catch (e) { console.warn('notify: booking messages failed', e.message); }
}

export async function onCancelled(a) {
  try {
    await db.update('notifications', { entity: 'eq.appointment', entity_id: `eq.${a.code}`, template: 'eq.reminder', status: 'eq.queued' }, { status: 'cancelled', error: 'Appointment cancelled' });
    const c = await apptContext(a);
    await queue('booking_cancelled', { patient: c.patient }, c.vars, { entity: 'appointment', entityId: a.code, dedupe: `cancelled:${a.code}` });
  } catch (e) { console.warn('notify: cancel messages failed', e.message); }
}

export async function onReportReady(r) {
  const patient = r.patient_id ? await db.one('patients', { id: `eq.${r.patient_id}` }).catch(() => null) : null;
  // always to the number the lab entered (that is where the OTP goes), plus the account's email if any
  await queueSafe('report_ready', { patient, phone: r.phone, email: patient?.email }, { patient: r.patient_name, test: r.test_name, code: r.code },
    { entity: 'lab_report', entityId: r.code, dedupe: `report:${r.code}` });
}

export async function onRequest(row) {
  if (!/^\+?\d{10,15}$/.test(row.phone ?? '')) return;
  const phone = row.phone.startsWith('+') ? row.phone : `+91${row.phone.slice(-10)}`;
  // at most one acknowledgement per number per hour, so the form can't be used to spam someone
  const hour = new Date().toISOString().slice(0, 13);
  await queueSafe('request_received', { phone }, { type: row.type.toLowerCase(), code: row.code },
    { entity: 'service_request', entityId: row.code, dedupe: `req:${phone}:${hour}` });
}

/* ---------------- providers ---------------- */
class SendError extends Error { constructor(msg, retry = true) { super(msg); this.retry = retry; } }

async function post(url, headers, body) {
  let res;
  try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }); }
  catch { throw new SendError('Provider not reachable'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new SendError(`${res.status}: ${data?.error?.message || data?.message || 'rejected'}`.slice(0, 300), res.status >= 500 || res.status === 429);
  return data;
}

const tplName = (prefix, template) => env[`${prefix}_${template.toUpperCase()}`];

const providers = {
  async whatsapp(n) {
    const t = T[n.template];
    const data = await post(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, { Authorization: `Bearer ${env.WHATSAPP_TOKEN}` }, {
      messaging_product: 'whatsapp', to: n.phone.replace('+', ''), type: 'template',
      template: {
        name: tplName('WA_TEMPLATE', n.template) || `alpine_${n.template}`, language: { code: env.WHATSAPP_LANG || 'en' },
        components: [{ type: 'body', parameters: t.vars.map((k) => ({ type: 'text', text: String(n.vars[k] ?? '') })) }],
      },
    });
    return data.messages?.[0]?.id;
  },
  async sms(n) {
    if (!n.phone.startsWith('+91')) throw new SendError('SMS goes to Indian numbers only; use WhatsApp for international patients', false);
    const id = tplName('MSG91_TPL', n.template);
    if (!id) throw new SendError(`No MSG91 template id set (MSG91_TPL_${n.template.toUpperCase()})`, false);
    const vars = Object.fromEntries(T[n.template].vars.map((k, i) => [`var${i + 1}`, String(n.vars[k] ?? '')]));
    const data = await post('https://control.msg91.com/api/v5/flow', { authkey: env.MSG91_AUTH_KEY }, { template_id: id, short_url: '0', recipients: [{ mobiles: n.phone.replace('+', ''), ...vars }] });
    if (data.type && data.type !== 'success') throw new SendError(String(data.message || 'MSG91 refused').slice(0, 300));
    return data.message ?? data.request_id;
  },
  async email(n) {
    const data = await post('https://api.resend.com/emails', { Authorization: `Bearer ${env.RESEND_API_KEY}` }, {
      from: env.NOTIFY_EMAIL_FROM, to: [n.email], subject: `Alpine Hospital: ${T[n.template].subject}`, text: n.body,
    });
    return data.id;
  },
};

/* ---------------- sender ---------------- */
const MAX_ATTEMPTS = 4;
let running = false;
let timer = null;

async function sendOne(n) {
  // claim it (if two servers run, only one sends)
  const [claimed] = await db.update('notifications', { id: `eq.${n.id}`, status: 'eq.queued' }, { status: 'sending', attempts: n.attempts + 1 });
  if (!claimed) return;
  try {
    if (n.template === 'reminder' && n.entity === 'appointment') {
      const a = await db.one('appointments', { code: `eq.${n.entity_id}` }, { select: 'status' });
      if (a?.status !== 'booked') return void await db.update('notifications', { id: `eq.${n.id}` }, { status: 'cancelled', error: 'Appointment no longer booked' });
    }
    const ready = n.channel === 'email' ? READY.email : CHANNEL === n.channel && READY[n.channel];
    if (!ready) {
      return void await db.update('notifications', { id: `eq.${n.id}` }, { status: 'not_sent', error: 'No message provider connected yet (recorded only)' });
    }
    const providerId = await providers[n.channel](n);
    await db.update('notifications', { id: `eq.${n.id}` }, { status: 'sent', provider: n.channel === 'email' ? 'resend' : n.channel === 'sms' ? 'msg91' : 'whatsapp_cloud', provider_id: providerId ? String(providerId).slice(0, 120) : null, error: null, sent_at: new Date().toISOString() });
  } catch (e) {
    const retry = e.retry !== false && claimed.attempts < MAX_ATTEMPTS;
    await db.update('notifications', { id: `eq.${n.id}` }, retry
      ? { status: 'queued', error: String(e.message).slice(0, 300), send_after: new Date(Date.now() + 2 ** claimed.attempts * 60000).toISOString() }
      : { status: 'failed', error: String(e.message).slice(0, 300) }).catch(() => {});
  }
}

export async function runDue() {
  if (running) return;
  running = true;
  try {
    const due = await db.select('notifications', { status: 'eq.queued', send_after: `lte.${new Date().toISOString()}` }, { order: 'send_after.asc', limit: 25 });
    for (const n of due) await sendOne(n);
  } catch (e) {
    if (!(e instanceof DbError)) console.warn('notify:', e.message);
  } finally { running = false; }
}

function kick() { clearTimeout(timer); timer = setTimeout(runDue, 500); }
export const kickNow = kick;

export async function startNotifier() {
  // anything left "sending" by a crash goes back in the queue
  await db.update('notifications', { status: 'eq.sending' }, { status: 'queued' }).catch(() => {});
  setInterval(runDue, 30000);
  runDue();
  const m = notifyMode();
  console.log(`Messages: ${m.channel ? `sending by ${m.channel}` : 'recorded only (no provider connected)'}${m.email ? ' + email' : ''}`);
}
