'use client';

/**
 * Who this browser is, for someone helping without an account.
 *
 * Joining a pet's search from its link makes a volunteer on the server
 * and gives back its id. The id and the device key this browser joined
 * with are the pair the board asks for (app/lib/searcher.js), sent as two
 * headers. Both live only in this browser's storage, under the same keys
 * the search screen has always used, so someone who joined before a new
 * screen was built is still joined.
 *
 * Storage can be missing or blocked (a private window): every read
 * answers null and every write is a no-op then, and the screen still
 * works for the visit.
 */
import { VOLUNTEER_ID_HEADER, VOLUNTEER_KEY_HEADER } from '@/app/lib/searcherHeaders';

const DEVICE_KEY = 'petrecovery_device_id';

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* no storage: this visit only */
  }
}

function readJson(key) {
  try {
    return JSON.parse(read(key) || 'null');
  } catch {
    return null;
  }
}

/** This browser's key, made once. */
export function deviceKey() {
  const existing = read(DEVICE_KEY);
  if (existing) return existing;
  let key;
  try {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    key = `dev_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    key = `dev_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
  write(DEVICE_KEY, key);
  return read(DEVICE_KEY) || key;
}

/** The volunteer this browser joined as for a pet: { id, name }, or null. */
export function readVolunteer({ caseId, caseNumber }) {
  const mine = readJson(`rp_search_${caseId}`);
  if (mine?.id) return mine;
  // Joined from the older share-link page, which kept only the id.
  const old = read(`mission_${caseNumber}_volunteer`) || read(`mission_${caseId}_volunteer`);
  return old ? { id: old, name: '' } : null;
}

export function saveVolunteer(caseId, volunteer) {
  write(`rp_search_${caseId}`, volunteer ? JSON.stringify(volunteer) : null);
}

/** The two headers that prove a helper without an account to the board. */
export function volunteerHeaders(volunteer) {
  if (!volunteer?.id) return {};
  return { [VOLUNTEER_ID_HEADER]: volunteer.id, [VOLUNTEER_KEY_HEADER]: deviceKey() };
}

/** What this browser has already done for a pet besides searching ground: { own, FLYERS, POSTS, DOORS } as times. */
export function readDid(caseId) {
  const did = readJson(`rp_did_${caseId}`);
  return did && typeof did === 'object' ? did : {};
}

export function saveDid(caseId, id, at = new Date().toISOString()) {
  write(`rp_did_${caseId}`, JSON.stringify({ ...readDid(caseId), [id]: at }));
}
