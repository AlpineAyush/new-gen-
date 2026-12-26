// Helpers shared by the patient and staff routes.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.js';

const scrypt = promisify(scryptCb);

export class ApiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
/** A route returns this to send a file download instead of JSON. */
export class FileReply { constructor(data, name, type = 'application/pdf') { this.data = data; this.name = name; this.type = type; } }

/** In-memory flood guard per key (device IP). Returns check(key) that throws 429 when over the limit. */
export function limiter(max, windowMin, message) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > windowMin * 60000) hits.delete(k);
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMin * 60000);
    if (list.length >= max) throw new ApiError(429, 'slow_down', message);
    list.push(now); hits.set(key, list);
  };
}
// Codes cost money and can be abused by cycling through numbers: max 6 code requests per device per 15 minutes.
export const otpLimit = limiter(6, 15, 'Too many codes requested from this device. Please wait 15 minutes, or call the hospital.');

export const isUuid =(s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s ?? ''));
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const clean = (s, max = 200) => (typeof s === 'string' ? s.trim().slice(0, max) : '') || null;
export const newToken = () => randomBytes(32).toString('hex');
export const isToken = (t) => /^[0-9a-f]{64}$/.test(t || '');

export const audit = (actorType, actorId, action, entity, entityId, details) =>
  db.insert('audit_log', { actor_type: actorType, actor_id: actorId, action, entity, entity_id: entityId, details }).catch(() => {});

/* ---------- time: the hospital runs on India time ---------- */
export const istNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};
export const addDays = (ymd, n) => { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const minutesUntil = (date, time) => (new Date(`${date}T${time}:00+05:30`) - Date.now()) / 60000;

/* ---------- passwords (scrypt, salted; stored as "scrypt$salt$hash") ---------- */
export async function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt}$${hash.toString('hex')}`;
}
export async function checkPassword(pw, stored) {
  const [kind, salt, hex] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !hex) { await scrypt(pw, 'x'.repeat(32), 64); return false; } // same timing either way
  const hash = await scrypt(pw, salt, 64);
  const want = Buffer.from(hex, 'hex');
  return want.length === hash.length && timingSafeEqual(want, hash);
}
/** Readable temporary password, e.g. "kite-4821-river" (no look-alike characters) */
export function tempPassword() {
  const words = ['amber', 'birch', 'cedar', 'delta', 'ember', 'fjord', 'grove', 'harbor', 'ivory', 'jasper', 'kestrel', 'linden', 'maple', 'nectar', 'onyx', 'pine', 'quartz', 'river', 'sage', 'tundra', 'umber', 'violet', 'willow', 'yarrow', 'zephyr'];
  const pick = () => words[randomBytes(1)[0] % words.length];
  const num = String(1000 + (randomBytes(2).readUInt16BE() % 9000));
  return `${pick()}-${num}-${pick()}`;
}
export const passwordProblem = (pw) =>
  typeof pw !== 'string' || pw.length < 10 ? 'Use at least 10 characters.'
    : pw.length > 128 ? 'That password is too long.'
      : !/[a-z]/i.test(pw) || !/\d/.test(pw) ? 'Use letters and at least one number.'
        : null;
