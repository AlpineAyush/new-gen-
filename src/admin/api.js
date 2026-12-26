// Staff panel ↔ server. With VITE_API_URL set the panel is LIVE: real staff
// accounts and data from the database. Without it, the Phase 1 demo runs.
import { DEMO, request } from '../lib/authApi.js';

export const LIVE = !DEMO;
const KEY = 'alpine.staff';

export const loadStaff = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
export const storeStaff = (s) => (s ? sessionStorage.setItem(KEY, JSON.stringify(s)) : sessionStorage.removeItem(KEY));

/** Calls /staff/* with the signed-in staff member's token. */
export const staffApi = (method, path, body) => request(method, '/staff' + path, body, loadStaff()?.token);
export const publicStatus = () => request('GET', '/public/status');
export const staffLogin = (staffId, password) => request('POST', '/staff/login', { staffId, password });

/** Sends a file as raw bytes (the server checks what it really is). */
async function uploadRaw(path, file, type) {
  let res;
  try {
    res = await fetch(`${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/staff${path}`, {
      method: 'PUT', headers: { 'Content-Type': type, Authorization: `Bearer ${loadStaff()?.token}` }, body: file,
    });
  } catch { throw Object.assign(new Error('Upload failed. Check the connection and try again.'), { status: 0 }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Upload failed.'), { status: res.status });
  return data;
}
/** Report PDF, max 10 MB. */
export const uploadReportFile = (code, file) => uploadRaw(`/reports/${encodeURIComponent(code)}/file`, file, 'application/pdf');
/** Doctor portrait: JPG, PNG or WebP, max 3 MB. */
export const uploadDoctorPhoto = (id, file) => uploadRaw(`/doctors/${encodeURIComponent(id)}/photo`, file, file.type || 'application/octet-stream');
