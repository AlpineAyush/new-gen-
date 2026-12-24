import { useEffect } from 'react';
import { DEMO, request } from './authApi.js';
import { setStore } from './store.js';
import { saveDoctorOverride } from '../data/site.js';

// With the API server running, the public pages show the live numbers staff
// set in the panel (beds, OPD wait, ambulances, blood stock) and each doctor's
// current OPD days, fee and online-booking switch. Pages already read these
// through useStore / DOCTORS, so they update without any page code changing.
const EVERY = 60_000;

export async function syncLiveStatus() {
  if (DEMO) return;
  try {
    const s = await request('GET', '/public/status');
    setStore('beds', s.beds);
    setStore('ops', s.ops);
    setStore('bloodStock', s.blood);
    s.doctors.forEach((d) => saveDoctorOverride(d.id, { days: d.days, fee: d.fee, paused: d.paused }));
    setStore('catalogAt', s.at);
    setStore('messaging', s.messages ?? null); // { channel: 'whatsapp'|'sms'|null, email }
  } catch { /* offline or server down: keep the last known numbers */ }
}

export function useLiveSync() {
  useEffect(() => {
    if (DEMO) return;
    syncLiveStatus();
    const id = setInterval(() => { if (document.visibilityState === 'visible') syncLiveStatus(); }, EVERY);
    return () => clearInterval(id);
  }, []);
}
