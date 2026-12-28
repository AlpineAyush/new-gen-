// ------------------------------------------------------------------
// Tiny Supabase (PostgREST) client for the server. No packages needed.
// Uses SUPABASE_SECRET_KEY, which bypasses row-level security, so it must
// only ever run on the server. Never import this from src/.
// ------------------------------------------------------------------

const URL_ = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY || '';
export const DB_READY = !!(URL_ && KEY);

export class DbError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

const enc = (v) => encodeURIComponent(v);
/** { phone: 'eq.+91…', 'created_at': 'gt.…' } → "phone=eq.%2B91…&created_at=gt.…" */
const qs = (filters = {}) => Object.entries(filters).map(([k, v]) => `${enc(k)}=${enc(v)}`).join('&');

async function call(method, path, { body, prefer, timeout = 10000 } = {}) {
  if (!DB_READY) throw new DbError(500, 'no_db', 'The database is not configured (SUPABASE_URL / SUPABASE_SECRET_KEY).');
  let res;
  try {
    res = await fetch(`${URL_}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json',
        ...(prefer ? { Prefer: prefer } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new DbError(503, 'db_unreachable', 'Could not reach the database. Please try again.');
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    // Postgres error codes: 23505 unique, 23503 foreign key, 23514 check
    const code = data?.code || String(res.status);
    console.warn(`DB ${method} ${path.split('?')[0]} → ${res.status} ${code} ${data?.message || ''}`);
    throw new DbError(res.status, code, data?.message || 'Database error');
  }
  return data;
}

/* ---------- Storage (private buckets). Files are only ever handed out by this server, never by a storage link,
   because Supabase's CDN can keep serving a signed link for a while after the file is deleted. ---------- */
async function storageCall(method, path, { body, headers = {}, timeout = 30000 } = {}) {
  if (!DB_READY) throw new DbError(500, 'no_db', 'The database is not configured.');
  let res;
  try {
    res = await fetch(`${URL_}/storage/v1/${path}`, { method, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, ...headers }, body, signal: AbortSignal.timeout(timeout) });
  } catch {
    throw new DbError(503, 'storage_unreachable', 'Could not reach file storage. Please try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    console.warn(`Storage ${method} ${path.split('/').slice(0, 3).join('/')} → ${res.status} ${data?.error || data?.message || ''}`);
    throw new DbError(res.status >= 500 ? 503 : res.status, 'storage', data?.message || 'File storage error');
  }
  return data;
}

export const storage = {
  /** Address of a file in a PUBLIC bucket (doctor photos only; patient files never go in one). */
  publicUrl: (bucket, path) => `${URL_}/storage/v1/object/public/${bucket}/${path}`,
  /** Upload (or replace) a file. */
  upload: (bucket, path, buffer, contentType) =>
    storageCall('POST', `object/${bucket}/${path}`, { body: buffer, headers: { 'Content-Type': contentType, 'x-upsert': 'true', 'cache-control': 'max-age=0' } }), // patient files must not sit in Supabase's CDN cache
  /** Reads a file's bytes with the server key (authenticated, not through the public CDN). */
  async download(bucket, path) {
    if (!DB_READY) throw new DbError(500, 'no_db', 'The database is not configured.');
    let res;
    try {
      res = await fetch(`${URL_}/storage/v1/object/authenticated/${bucket}/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(30000) });
    } catch {
      throw new DbError(503, 'storage_unreachable', 'Could not reach file storage. Please try again.');
    }
    if (!res.ok) { console.warn(`Storage GET ${bucket} → ${res.status}`); throw new DbError(res.status >= 500 ? 503 : 404, 'storage', 'File not found'); }
    return Buffer.from(await res.arrayBuffer());
  },
  remove: (bucket, paths) =>
    storageCall('DELETE', `object/${bucket}`, { body: JSON.stringify({ prefixes: paths }), headers: { 'Content-Type': 'application/json' } }),
};

export const db = {
  /** rows matching filters. opts: { select, order, limit } */
  select: (table, filters = {}, { select = '*', order, limit } = {}) =>
    call('GET', `${table}?${qs({ select, ...filters, ...(order ? { order } : {}), ...(limit ? { limit } : {}) })}`),
  one: async (table, filters, opts) => (await db.select(table, filters, { ...opts, limit: 1 }))[0] ?? null,
  insert: async (table, row) => (await call('POST', table, { body: row, prefer: 'return=representation' }))[0],
  update: (table, filters, patch) => call('PATCH', `${table}?${qs(filters)}`, { body: patch, prefer: 'return=representation' }),
  remove: (table, filters) => call('DELETE', `${table}?${qs(filters)}`, { prefer: 'return=minimal' }),
  /** Insert or update rows, matching on the onConflict column(s). */
  upsert: (table, rows, onConflict) => call('POST', `${table}${onConflict ? `?on_conflict=${onConflict}` : ''}`, { body: rows, prefer: 'resolution=merge-duplicates,return=representation' }),
  /** Call a Postgres function (PostgREST RPC), e.g. db.rpc('match_knowledge', { query_embedding, match_count }). */
  rpc: (fn, args) => call('POST', `rpc/${fn}`, { body: args ?? {} }),
};
