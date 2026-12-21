/**
 * This device's private ID (no login needed).
 * Made once, saved in localStorage, and sent with every API call so the
 * server only shows trips that belong to this browser.
 * Clearing site data / using another phone = a fresh, empty Sliced.
 */
const KEY = 'sliced-owner-id';

function makeId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  // fallback for very old browsers: 32 random hex characters
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export function getOwnerId() {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = makeId();
    localStorage.setItem(KEY, id);
  }
  return id;
}
