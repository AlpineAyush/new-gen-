// ------------------------------------------------------------------
// Lab reports.
//   Staff (lab, admin): create a report, attach the PDF, list, withdraw.
//   Patients: see their reports in the dashboard, or on the public Reports
//   page after an OTP to the registered mobile. PDFs live in the private
//   "lab-reports" bucket and are only ever sent by this server, which checks
//   at each download that the report still exists and belongs to the caller.
// ------------------------------------------------------------------
import { db, storage, DbError } from './db.js';
import { ApiError, FileReply, clean, audit, newToken, isToken, sha256, otpLimit } from './util.js';
import { requireStaff } from './staff.js';
import { onReportReady } from './notify.js';
import { checkCaptcha } from './captcha.js';

const BUCKET = 'lab-reports';
const MAX_BYTES = 10 * 1024 * 1024;
const PASS_MINUTES = 10;

// Reports page: after the OTP, the browser gets a viewing pass for that one number (kept in memory, hashed).
const passes = new Map(); // sha256(pass) → { phone, exp }
function newPass(phone) {
  const now = Date.now();
  for (const [k, v] of passes) if (v.exp < now) passes.delete(k);
  const pass = newToken();
  passes.set(sha256(pass), { phone, exp: now + PASS_MINUTES * 60000 });
  return pass;
}
function passPhone(pass) {
  const p = isToken(pass) && passes.get(sha256(pass));
  if (!p || p.exp < Date.now()) throw new ApiError(401, 'pass_expired', 'For your safety, this page times out after a few minutes. Please verify your number again.');
  return p.phone;
}

async function sendPdf(code, phone) {
  const r = await db.one('lab_reports', { code: `eq.${code}`, phone: `eq.${phone}` });
  if (!r) throw new ApiError(404, 'not_found', 'This report is no longer available.');
  if (r.status !== 'ready' || !r.file_path) throw new ApiError(409, 'not_ready', 'This report is not ready yet.');
  return { r, file: new FileReply(await storage.download(BUCKET, r.file_path), fileName(r)) };
}
const CATEGORIES = ['Pathology', 'Radiology', 'Cardiology', 'Other'];
const STATUS = { processing: 'Processing', ready: 'Ready' };

const phone10 = (p) => String(p ?? '').replace(/^\+91(?=\d{10}$)/, '');
const fileName = (r) => `Alpine-${r.code}-${r.test_name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40)}.pdf`;

/** what staff see */
const toStaffReport = (r) => ({
  id: r.code, patient: r.patient_name, phone: phone10(r.phone), test: r.test_name, category: r.category,
  date: r.report_date, status: STATUS[r.status], file: !!r.file_path, size: r.file_size, at: r.created_at,
});
/** what a patient sees */
const toPatientReport = (r) => ({
  id: r.code, patient: r.patient_name, test: r.test_name, category: r.category, date: r.report_date,
  status: r.status === 'ready' && r.file_path ? 'Ready' : 'Processing',
});
const reportsFor = (phone) => db.select('lab_reports', { phone: `eq.${phone}` }, { order: 'report_date.desc,created_at.desc', limit: 100 });

/**
 * @param helpers { startOtp, checkOtp, requirePatient } from index.js (shared with sign-in)
 */
export function reportRoutes({ startOtp, checkOtp, requirePatient }) {
  return {
    /* ---------------- staff ---------------- */
    'GET /staff/reports': async (_b, token) => {
      await requireStaff(token, ['admin', 'lab']);
      const rows = await db.select('lab_reports', {}, { order: 'created_at.desc', limit: 300 });
      return { reports: rows.map(toStaffReport) };
    },

    'POST /staff/reports': async (b, token) => {
      const s = await requireStaff(token, ['admin', 'lab']);
      const name = clean(b.patient, 100);
      const test = clean(b.test, 120);
      const phone = String(b.phone ?? '').replace(/\D/g, '');
      const category = CATEGORIES.includes(b.category) ? b.category : 'Pathology';
      if (!name || name.length < 2) throw new ApiError(422, 'bad_report', 'Enter the patient\u2019s name.');
      if (!/^[6-9]\d{9}$/.test(phone)) throw new ApiError(422, 'bad_report', 'Enter the patient\u2019s 10-digit mobile number.');
      if (!test || test.length < 2) throw new ApiError(422, 'bad_report', 'Enter the test name.');
      const e164 = `+91${phone}`;
      const patient = await db.one('patients', { phone: `eq.${e164}` }, { select: 'id' });
      let row;
      for (let i = 0; !row; i++) {
        try { row = await db.insert('lab_reports', { patient_id: patient?.id ?? null, patient_name: name, phone: e164, test_name: test, category, uploaded_by: s.id }); }
        catch (e) { if (!(e instanceof DbError && e.code === '23505' && i < 3)) throw e; } // report number clashed: try again
      }
      audit('staff', s.id, 'report.created', 'lab_report', row.code, { test });
      return { report: toStaffReport(row) };
    },

    // Raw PDF in the body (Content-Type: application/pdf), not JSON. See RAW_ROUTES in index.js.
    'PUT /staff/reports/:code/file': async (buf, token, _q, { code }) => {
      const s = await requireStaff(token, ['admin', 'lab']);
      if (!Buffer.isBuffer(buf) || !buf.length) throw new ApiError(422, 'no_file', 'Attach the report PDF.');
      if (buf.length > MAX_BYTES) throw new ApiError(413, 'too_big', 'The PDF is larger than 10 MB.');
      if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new ApiError(422, 'not_pdf', 'That file is not a PDF.');
      const r = await db.one('lab_reports', { code: `eq.${code}` });
      if (!r) throw new ApiError(404, 'not_found', 'Report not found.');
      const path = `${r.report_date.slice(0, 7)}/${r.code}.pdf`;
      await storage.upload(BUCKET, path, buf, 'application/pdf');
      const [row] = await db.update('lab_reports', { id: `eq.${r.id}` }, { file_path: path, file_size: buf.length, status: 'ready', ready_at: new Date().toISOString() });
      audit('staff', s.id, r.file_path ? 'report.file_replaced' : 'report.file_uploaded', 'lab_report', r.code, { bytes: buf.length });
      if (r.status !== 'ready') onReportReady(row); // first time only, not when a PDF is replaced
      return { report: toStaffReport(row) };
    },

    // Wrong patient or wrong file: remove the report and its PDF.
    'DELETE /staff/reports/:code': async (_b, token, _q, { code }) => {
      const s = await requireStaff(token, ['admin', 'lab']);
      const r = await db.one('lab_reports', { code: `eq.${code}` });
      if (!r) throw new ApiError(404, 'not_found', 'Report not found.');
      if (r.file_path) await storage.remove(BUCKET, [r.file_path]);
      await db.remove('lab_reports', { id: `eq.${r.id}` });
      audit('staff', s.id, 'report.withdrawn', 'lab_report', r.code, { test: r.test_name, phone_last4: r.phone.slice(-4) });
      return { ok: true };
    },

    /* ---------------- signed-in patient ---------------- */
    'GET /me/reports': async (_b, token) => {
      const p = await requirePatient(token);
      return { reports: (await reportsFor(p.phone)).map((r) => toPatientReport(r)) };
    },

    'GET /me/reports/:code/pdf': async (_b, token, _q, { code }) => {
      const p = await requirePatient(token);
      const { r, file } = await sendPdf(code, p.phone);
      audit('patient', p.id, 'report.downloaded', 'lab_report', r.code, {});
      return file;
    },

    /* ---------------- public Reports page (OTP to the registered mobile) ---------------- */
    'POST /reports/otp/send': async (b, _t, _q, _p, ctx) => {
      otpLimit(ctx.ip);
      checkCaptcha(b.captchaToken, b.captchaAnswer);
      return startOtp({ channel: 'sms', countryCode: '91', number: b.number, purpose: 'reports' });
    },

    'POST /reports/verify': async (b) => {
      const req = await checkOtp(b, 'reports');
      const rows = await reportsFor(req.phone);
      audit('system', null, 'reports.viewed', 'phone', req.phone.slice(-4), { count: rows.length, via: 'reports_page' });
      return { reports: rows.map(toPatientReport), pass: newPass(req.phone), passMinutes: PASS_MINUTES };
    },

    // The pass goes in the Authorization header, never in the address.
    'GET /reports/:code/pdf': async (_b, pass, _q, { code }) => {
      const phone = passPhone(pass);
      const { r, file } = await sendPdf(code, phone);
      audit('system', null, 'report.downloaded', 'lab_report', r.code, { via: 'reports_page' });
      return file;
    },
  };
}
