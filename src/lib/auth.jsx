import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEMO, ApiError, fetchMe, saveProfileApi, bookApi, cancelApi, logoutApi } from './authApi.js';

// Signed-in patient. With the API server running (VITE_API_URL set), the account,
// family and appointments come from the database and every change is saved there;
// localStorage only keeps the session token and a copy for a fast first paint.
// In DEMO mode (no API) everything stays in localStorage, as in Phase 1.
const AuthCtx = createContext(null);
const KEY = 'alpine.session';

const isLive = (u) => !DEMO && /^[0-9a-f]{64}$/.test(u?.token ?? '');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem(KEY)) ?? null;
      if (u?.type !== 'international' && /^\+91\d{10}$/.test(u?.phone ?? '')) u.phone = u.phone.slice(3); // older sessions stored +91…
      if (u && !DEMO && !isLive(u)) return null; // a demo or pre-database session: log in again
      return u;
    } catch { return null; }
  });

  useEffect(() => {
    if (user) localStorage.setItem(KEY, JSON.stringify(user));
    else localStorage.removeItem(KEY);
  }, [user]);

  // server data replaces the local copy; keep what only the browser knows (token, Google picture)
  const merge = useCallback((server) => setUser((u) => (u ? { ...server, token: u.token, picture: u.picture, via: u.via } : u)), []);
  const expired = useCallback((e) => { if (e instanceof ApiError && e.status === 401) setUser(null); throw e; }, []);

  const refresh = useCallback(async () => {
    if (!isLive(user)) return;
    try { merge((await fetchMe(user.token)).user); } catch (e) { if (e instanceof ApiError && e.status === 401) setUser(null); }
  }, [user?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  // load the latest account once per sign-in (bookings made on another device, staff changes…)
  useEffect(() => { refresh(); }, [refresh]);

  const login = (data) => setUser({ family: [], appointments: [], ...data });
  const logout = () => { if (isLive(user)) logoutApi(user.token); setUser(null); };
  const update = (patch) => setUser((u) => ({ ...u, ...(typeof patch === 'function' ? patch(u) : patch) }));

  /** Save profile fields. Throws with a readable message if the server refuses. */
  const saveProfile = async (fields) => {
    if (!isLive(user)) return update(fields);
    try { merge((await saveProfileApi(user.token, fields)).user); } catch (e) { expired(e); }
  };

  /**
   * Book an appointment. booking = { doctorId, date: 'YYYY-MM-DD', slot: 'HH:MM', mode, reason,
   * familyIndex?, newMember? }. Returns the saved appointment { id, token, … }.
   */
  const book = async (booking) => {
    const member = booking.familyIndex != null ? user.family[booking.familyIndex] : null;
    if (!isLive(user)) {
      const appt = {
        id: 'AH' + Math.floor(100000 + Math.random() * 900000), doctor: booking.doctorId, mode: booking.mode, reason: booking.reason,
        date: booking.date, slot: booking.slot, token: Math.floor(5 + Math.random() * 30),
        patient: member ?? booking.newMember ?? { name: user.name, relation: 'Self', phone: user.phone },
      };
      update((u) => ({ appointments: [appt, ...(u.appointments ?? [])], family: booking.newMember ? [...(u.family ?? []), booking.newMember] : u.family }));
      return appt;
    }
    try {
      const r = await bookApi(user.token, {
        doctorId: booking.doctorId, date: booking.date, slot: booking.slot, mode: booking.mode, reason: booking.reason,
        familyId: member?.id, newMember: member ? undefined : booking.newMember,
      });
      merge(r.user);
      return r.appointment;
    } catch (e) { return expired(e); }
  };

  const cancel = async (id) => {
    if (!isLive(user)) return update((u) => ({ appointments: u.appointments.filter((a) => a.id !== id) }));
    try { merge((await cancelApi(user.token, id)).user); } catch (e) { expired(e); }
  };

  return <AuthCtx.Provider value={{ user, live: isLive(user), login, logout, update, refresh, saveProfile, book, cancel }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
