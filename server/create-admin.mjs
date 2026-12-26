// Creates the first administrator account (or resets its password).
//   npm run create-admin            → creates ADM001 if there is no admin yet
//   npm run create-admin -- --reset → new temporary password for ADM001
// The temporary password is written to staff-login.local.txt (never committed:
// see .gitignore). Sign in, change it under Settings, then delete the file.
import './env.js';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { db } from './db.js';
import { hashPassword, tempPassword } from './util.js';

const reset = process.argv.includes('--reset');
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'staff-login.local.txt');
const password = tempPassword();
const hash = await hashPassword(password);

const existing = await db.one('staff', { staff_code: 'eq.ADM001' });
if (existing && !reset) {
  console.log('ADM001 already exists. Run with --reset to give it a new temporary password.');
  process.exit(0);
}
if (existing) {
  await db.update('staff', { id: `eq.${existing.id}` }, { password_hash: hash, password_set_at: null, failed_logins: 0, locked_until: null, active: true });
  await db.remove('sessions', { staff_id: `eq.${existing.id}` });
} else {
  await db.insert('staff', { staff_code: 'ADM001', name: 'Administrator', role: 'admin', password_hash: hash });
}
writeFileSync(out, [
  'Alpine Hospital staff panel: first sign-in',
  '',
  'Open:      http://localhost:5173/admin',
  'Staff ID:  ADM001',
  `Password:  ${password}`,
  '',
  'This is a temporary password. After signing in, go to Settings > Change password,',
  'then delete this file.',
  '',
].join('\n'), { mode: 0o600 });
console.log(`${existing ? 'Reset' : 'Created'} ADM001. Sign-in details saved to staff-login.local.txt (not printed here).`);
