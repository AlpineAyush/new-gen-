// ------------------------------------------------------------------
// Server-checked captcha: a small sum ("7 + 4") drawn as wobbly strokes,
// not as text, so a script cannot read it from the page. The answer is
// never sent to the browser: the token carries only an HMAC of it, and
// each token works once, for 10 minutes.
// Stops simple bots. For heavier abuse, add Cloudflare Turnstile later.
// ------------------------------------------------------------------
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { ApiError } from './util.js';

const SECRET = process.env.CAPTCHA_SECRET || randomBytes(32).toString('hex'); // set it when running more than one server
const TTL_MIN = 10;
const used = new Map(); // nonce → expiry (one use per token)

// strokes on a 4 × 6 grid
const G = {
  0: [[[0, 0], [4, 0], [4, 6], [0, 6], [0, 0]]],
  1: [[[1, 1], [2, 0], [2, 6]], [[1, 6], [3, 6]]],
  2: [[[0, 0], [4, 0], [4, 3], [0, 3], [0, 6], [4, 6]]],
  3: [[[0, 0], [4, 0], [4, 6], [0, 6]], [[1, 3], [4, 3]]],
  4: [[[0, 0], [0, 3], [4, 3]], [[3, 0], [3, 6]]],
  5: [[[4, 0], [0, 0], [0, 3], [4, 3], [4, 6], [0, 6]]],
  6: [[[4, 0], [0, 0], [0, 6], [4, 6], [4, 3], [0, 3]]],
  7: [[[0, 0], [4, 0], [1.5, 6]]],
  8: [[[0, 0], [4, 0], [4, 6], [0, 6], [0, 0]], [[0, 3], [4, 3]]],
  9: [[[4, 3], [0, 3], [0, 0], [4, 0], [4, 6], [0, 6]]],
  '+': [[[2, 1.5], [2, 4.5]], [[0.5, 3], [3.5, 3]]],
};

const r = (a, b) => a + Math.random() * (b - a);
const sign = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function draw(text) {
  const parts = [];
  // noise behind
  for (let i = 0; i < 4; i++) {
    parts.push(`<path d="M0 ${r(8, 44).toFixed(1)} C ${r(30, 60).toFixed(1)} ${r(0, 52).toFixed(1)}, ${r(90, 120).toFixed(1)} ${r(0, 52).toFixed(1)}, 160 ${r(8, 44).toFixed(1)}" stroke="rgba(18,32,26,${r(0.15, 0.3).toFixed(2)})" stroke-width="${r(1, 2).toFixed(1)}" fill="none"/>`);
  }
  let x = r(10, 22);
  for (const ch of text) {
    if (ch === ' ') { x += 8; continue; }
    const s = r(4.2, 5.4); const rot = r(-14, 14); const y0 = r(9, 15);
    const cx = x + 2 * s; const cy = y0 + 3 * s;
    const d = G[ch].map((line) => 'M' + line.map(([gx, gy]) => `${(x + gx * s + r(-0.9, 0.9)).toFixed(1)} ${(y0 + gy * s + r(-0.9, 0.9)).toFixed(1)}`).join(' L')).join(' ');
    parts.push(`<path d="${d}" transform="rotate(${rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})" stroke="${Math.random() < 0.5 ? '#12201a' : '#1f4f45'}" stroke-width="${r(2.2, 3).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
    x += 4 * s + r(7, 12);
  }
  // noise in front
  for (let i = 0; i < 14; i++) parts.push(`<circle cx="${r(0, 160).toFixed(1)}" cy="${r(0, 52).toFixed(1)}" r="${r(0.6, 1.6).toFixed(1)}" fill="rgba(229,72,45,.45)"/>`);
  parts.push(`<path d="M0 ${r(20, 34).toFixed(1)} Q 80 ${r(0, 52).toFixed(1)} 160 ${r(20, 34).toFixed(1)}" stroke="rgba(229,72,45,.45)" stroke-width="1.2" fill="none"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 52" role="img" aria-label="Captcha sum">${parts.join('')}</svg>`;
}

export function newCaptcha() {
  const a = randomInt(2, 10); const b = randomInt(1, 10);
  const exp = Date.now() + TTL_MIN * 60000;
  const nonce = randomBytes(9).toString('base64url');
  return { token: `${exp}.${nonce}.${sign(`${exp}.${nonce}.${a + b}`)}`, svg: draw(`${a} + ${b}`) };
}

/** Throws 422 unless the answer matches. Each token can be used once. */
export function checkCaptcha(token, answer) {
  const wrong = new ApiError(422, 'bad_captcha', 'The captcha answer is not right. Please try the new sum.');
  const [exp, nonce, mac] = String(token ?? '').split('.');
  const now = Date.now();
  for (const [k, v] of used) if (v < now) used.delete(k);
  if (!exp || !nonce || !mac) throw new ApiError(422, 'bad_captcha', 'Please solve the captcha sum.');
  if (Number(exp) < now) throw new ApiError(422, 'bad_captcha', 'The captcha has expired. Please solve the new sum.');
  if (used.has(nonce)) throw wrong;
  used.set(nonce, Number(exp)); // one try per token, right or wrong
  const want = Buffer.from(sign(`${exp}.${nonce}.${String(answer ?? '').trim()}`));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw wrong;
}

export const captchaRoutes = {
  'GET /captcha': async () => newCaptcha(),
};
