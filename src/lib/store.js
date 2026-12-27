import { useEffect, useState } from 'react';
import { DEMO, request } from './authApi.js';

// ------------------------------------------------------------------
// Phase 1 demo store, kept in localStorage so the public site and the
// admin panel share data in one browser. Phase 2 replaces every call
// here with the real API (same function names, so pages barely change).
// ------------------------------------------------------------------

const PREFIX = 'alpine.';
const subs = new Map();

export function getStore(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function setStore(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
  (subs.get(key) ?? []).forEach((fn) => fn(value));
}

export function useStore(key, fallback) {
  const [value, setValue] = useState(() => getStore(key, fallback));
  useEffect(() => {
    const fn = (v) => setValue(v);
    subs.set(key, [...(subs.get(key) ?? []), fn]);
    const onStorage = (e) => { if (e.key === PREFIX + key) setValue(getStore(key, fallback)); };
    window.addEventListener('storage', onStorage); // keeps other tabs (e.g. admin) in sync
    return () => {
      subs.set(key, (subs.get(key) ?? []).filter((g) => g !== fn));
      window.removeEventListener('storage', onStorage);
    };
  }, [key]);
  const set = (next) => setStore(key, typeof next === 'function' ? next(getStore(key, fallback)) : next);
  return [value, set];
}

const newId = (prefix) => prefix + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);

/**
 * Every public form sends its request here. With the API server it goes to the
 * database (the staff inbox, on any computer); in demo mode it stays in this browser.
 * Throws if the server could not take it, so forms never show "sent" when it wasn't.
 */
export async function addRequest(type, data) {
  if (!DEMO) return request('POST', '/requests', { type, data });
  const req = { id: newId('RQ'), type, data, status: 'New', at: new Date().toISOString() };
  setStore('requests', [req, ...getStore('requests', [])]);
  return req;
}

export function addAppointment(appt) {
  setStore('appointments', [{ ...appt, status: 'Booked', at: new Date().toISOString() }, ...getStore('appointments', [])]);
}

/** Floating Feedback button. Database with the API server; this browser in demo mode. */
export async function addFeedback(fb) {
  if (!DEMO) return request('POST', '/feedback', fb);
  const row = { id: newId('FB'), ...fb, status: 'New', at: new Date().toISOString() };
  setStore('feedback', [row, ...getStore('feedback', [])]);
  return row;
}
