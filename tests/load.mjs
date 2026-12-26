// Light load test for the public API. Run with the API server running:  node tests/load.mjs
// Only read-only public routes: no AI calls, no login codes, nothing written to the database.
//   LOAD_USERS=20 LOAD_REQUESTS=300 node tests/load.mjs
const API = process.env.TEST_API || 'http://localhost:8787/api';
const USERS = Number(process.env.LOAD_USERS || 20);
const TOTAL = Number(process.env.LOAD_REQUESTS || 300);

const today = new Date(Date.now() + 5.5 * 3600e3);
const date = new Date(today.getTime() + 864e5).toISOString().slice(0, 10);
const ROUTES = [
  ['public status (home page data)', '/public/status'],
  ['free slots', `/slots?doctor=arun-mehta&date=${date}`],
  ['captcha', '/captcha'],
  ['health', '/health'],
];

async function run(label, path) {
  const times = []; const codes = {}; let next = 0;
  const t0 = performance.now();
  await Promise.all(Array.from({ length: USERS }, async () => {
    while (next < TOTAL) {
      next++;
      const s = performance.now();
      let code = 'network-error';
      try { const r = await fetch(API + path); await r.arrayBuffer(); code = r.status; } catch {}
      times.push(performance.now() - s);
      codes[code] = (codes[code] || 0) + 1;
    }
  }));
  const secs = (performance.now() - t0) / 1000;
  times.sort((a, b) => a - b);
  const pct = (p) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * p))]);
  return { label, requests: times.length, perSec: Math.round(times.length / secs), median: pct(0.5), p95: pct(0.95), max: Math.round(times.at(-1)), codes };
}

const h = await fetch(API + '/health').catch(() => null);
if (!h?.ok) { console.error(`API server is not running at ${API}. Start it with: npm run server`); process.exit(1); }
console.log(`${USERS} visitors at once, ${TOTAL} requests per route\n`);
let bad = false;
for (const [label, path] of ROUTES) {
  const r = await run(label, path);
  const ok = Object.keys(r.codes).every((c) => c === '200');
  if (!ok) bad = true;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${r.label.padEnd(32)} ${String(r.perSec).padStart(4)}/s   median ${String(r.median).padStart(4)} ms   95% under ${String(r.p95).padStart(5)} ms   slowest ${r.max} ms   ${JSON.stringify(r.codes)}`);
}
process.exit(bad ? 1 : 0);
