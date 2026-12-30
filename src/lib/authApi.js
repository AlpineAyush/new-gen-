// ------------------------------------------------------------------
// Patient sign-in API. One place to plug in the real services.
//
//   VITE_API_URL           your backend, e.g. https://api.alpinehospital.in
//   VITE_GOOGLE_CLIENT_ID  OAuth client ID from Google Cloud Console
//
// Put them in a `.env` file (see .env.example) and restart `npm run dev`.
// With neither set, everything runs in DEMO mode: any 6-digit OTP works
// and "Continue with Google" signs in a sample user.
//
// Backend contract (Phase 2 builds these):
//   POST /auth/otp/send    { channel: 'sms'|'whatsapp', countryCode: '91', number: '98…', passport?, captchaToken, captchaAnswer }
//                          → { requestId, resendAfter }        (seconds)
//   POST /auth/otp/verify  { requestId, code }
//                          → { token, user: { id, name, phone, email?, type } }
//   POST /auth/google      { credential }   (Google ID token, verified on the server)
//                          → { token, user, needsPhone: boolean }
//   POST /auth/phone/link  { requestId, code }  (Authorization: Bearer token)
//                          → { user }
// The OTP itself is generated, sent (SMS gateway / WhatsApp Business API),
// rate-limited and checked ONLY on the server. The browser never sees it.
// ------------------------------------------------------------------

const API = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '';
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
export const DEMO = !API;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function decodeJwt(t) {
  try {
    const b = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent([...atob(b)].map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')));
  } catch { return null; }
}

export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }

/** Send a medical report (image or PDF) to the AI report helper. The file is read once and not stored. */
export async function uploadReport(file, { lang = 'en', note = '' } = {}) {
  if (DEMO) throw new ApiError(503, 'The report helper is only on the live site.');
  const qs = new URLSearchParams({ consent: '1', lang });
  if (note) qs.set('note', note);
  let res;
  try {
    res = await fetch(`${API}/guide/report?${qs.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
  } catch { throw new ApiError(0, 'Could not reach the server. Please check your connection and try again.'); }
  const text = await res.text();
  let data = {}; try { data = JSON.parse(text); } catch { /* non-JSON error */ }
  if (!res.ok) throw new ApiError(res.status, data.message || 'Could not read the report. Please try again.');
  return data;
}

/** Downloads a PDF the server sends (token in the header, never in the address) and saves it. */
export async function downloadPdf(path, token, fallbackName = 'report.pdf') {
  let res;
  try { res = await fetch(API + path, { headers: { Authorization: `Bearer ${token}` } }); }
  catch { throw new ApiError(0, 'You seem to be offline. Please check your connection.'); }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.message || 'Could not download the report. Please try again.');
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] || fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function request(method, path, body, token) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'You seem to be offline. Please check your connection.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message || 'Something went wrong. Please try again.');
  return data;
}
const post = (path, body, token) => request('POST', path, body, token);

/* -------- account (needs a real backend; callers check DEMO first) -------- */
export const fetchMe = (token) => request('GET', '/me', undefined, token);
export const saveProfileApi = (token, patch) => request('PATCH', '/me', patch, token);
export const bookApi = (token, booking) => request('POST', '/appointments', booking, token);
export const cancelApi = (token, code) => request('POST', `/appointments/${encodeURIComponent(code)}/cancel`, {}, token);
export const logoutApi = (token) => request('POST', '/auth/logout', {}, token).catch(() => {});
export const takenSlots = (doctor, date) => request('GET', `/slots?doctor=${encodeURIComponent(doctor)}&date=${date}`);

/** Ask the server to send a code. Returns { requestId, resendAfter }. */
export async function sendOtp({ channel, countryCode, number, passport, captchaToken, captchaAnswer }) {
  if (DEMO) { await wait(500); return { requestId: 'demo-' + Date.now(), resendAfter: 30 }; }
  return post('/auth/otp/send', { channel, countryCode, number, passport, captchaToken, captchaAnswer });
}

/** Check the code. Returns { token, user }. */
export async function verifyOtp({ requestId, code, profile }) {
  if (DEMO) {
    await wait(500);
    if (!/^\d{6}$/.test(code)) throw new Error('Enter the 6-digit code');
    return { token: 'demo-token', user: profile };
  }
  return post('/auth/otp/verify', { requestId, code, name: profile?.name, consent: true });
}

/** After Google sign-in: verify and attach a mobile number to the account. */
export async function linkPhone({ requestId, code, token, profile }) {
  if (DEMO) { await wait(400); if (!/^\d{6}$/.test(code)) throw new Error('Enter the 6-digit code'); return { user: profile }; }
  return post('/auth/phone/link', { requestId, code, name: profile?.name, consent: true }, token);
}

/** Exchange a Google ID token for our session. */
export async function googleExchange(credential) {
  if (DEMO) {
    await wait(400);
    // Real Google token but no backend yet: read name/email from it so the demo shows the real account.
    // NOT a security check. The backend must verify the token's signature, audience and expiry.
    const p = decodeJwt(credential);
    return { token: 'demo-token', needsPhone: true, user: { name: p?.name || 'Demo Google User', email: p?.email || 'demo.user@example.com', picture: p?.picture, type: 'patient', via: 'google' } };
  }
  return post('/auth/google', { credential });
}

/* -------- Google Identity Services (official button) -------- */
let gisPromise;
let gisReady = false;
let currentHandler = null;
export function loadGoogle() {
  if (!GOOGLE_CLIENT_ID) return Promise.resolve(null);
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve(window.google);
    s.onerror = () => reject(new Error('Could not load Google sign-in'));
    document.head.appendChild(s);
  });
  return gisPromise;
}

/** Renders Google's own button into `el`; calls onCredential(idToken). */
export async function renderGoogleButton(el, onCredential) {
  const google = await loadGoogle();
  if (!google || !el) return false;
  currentHandler = onCredential;
  if (!gisReady) { // initialise once per page; later renders only swap the handler
    google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => currentHandler?.(r.credential), ux_mode: 'popup' });
    gisReady = true;
  }
  google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: el.offsetWidth || 360 });
  return true;
}
