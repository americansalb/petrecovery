'use client';

/**
 * A sighting, sent from the pet's own page (app/lib/sightingWords.js has
 * the why): where the pet was seen, when, and the one send.
 *
 * It goes to the route the search screen's form sends to (POST
 * /api/public/missions/[caseNumber]/sighting), which takes it from anyone,
 * holds it to the search's own limits (how far from where the pet was
 * lost, how many in an hour) and tells the owner. This browser remembers
 * which sighting it sent the way the search screen does
 * (app/mission-control/lib/identity.js), so that screen still shows what
 * the owner did about it.
 *
 * Once it is sent, what the owner has done about it is read from the
 * search's picture while the card is open: they opened it, or said they
 * are going. Someone standing where they saw the pet wants to know that.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { saveMySighting } from '@/app/mission-control/lib/identity';
import { canSend } from '@/app/lib/sightingWords';

const NO_SIGNAL = 'No connection just now. Check your signal and try again.';
const FAILED = 'That did not send. Check your connection and try again.';
/** The owner's answer is looked for this often while the card is open, for this long. */
const WATCH_EVERY_MS = 20000;
const WATCH_FOR_MS = 15 * 60 * 1000;

async function ask(url, init) {
  try {
    return await fetch(url, init);
  } catch {
    return null;
  }
}
async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

/**
 * `on`: the pet is lost, has a place on the map, and the person looking is
 * not its owner. `onSent`: the page reads the pet again, so the sighting is
 * on the map and in the list at once.
 */
export default function useSighting({ caseId = null, caseNumber = '', on = false, onSent = null }) {
  const [open, setOpen] = useState(false);
  const [where, setWhere] = useState(null); // { lat, lng, address, from: 'map' | 'typed' | 'here' }
  // A street typed and not yet picked from the list. It is not a place: nothing is sent until a match is picked
  // or the pin is put on the map.
  const [unpicked, setUnpicked] = useState(false);
  const [minutes, setMinutes] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [sent, setSent] = useState(null); // { id, at, sentAt, place, again, ownerName }
  const [report, setReport] = useState(null); // what the owner has done about it
  const told = useRef(onSent);
  told.current = onSent;

  // A form is for one pet: a step to the next pet starts clean.
  useEffect(() => {
    setOpen(false);
    setWhere(null);
    setUnpicked(false);
    setMinutes(0);
    setBusy(false);
    setProblem('');
    setSent(null);
    setReport(null);
  }, [caseId, on]);

  /** "I've seen Max", and "I see Max again": the form, empty, for where the pet is now. */
  const start = useCallback(() => {
    if (!on) return;
    setProblem('');
    setSent(null);
    setReport(null);
    setWhere(null);
    setUnpicked(false);
    setMinutes(0);
    setOpen(true);
  }, [on]);

  const close = useCallback(() => {
    setOpen(false);
    setProblem('');
    setSent(null);
    setReport(null);
    setWhere(null);
  }, []);

  /** Where the pet was seen: a tap or a drag on the map, a street picked from the list, or the phone's own reading. Null takes it off. */
  const place = useCallback((point, from = 'map') => {
    setProblem('');
    const lat = Number(point?.lat ?? point?.latitude);
    const lng = Number(point?.lng ?? point?.longitude);
    if (!point || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      setWhere(null);
      return;
    }
    setWhere({ lat, lng, address: String(point.address || ''), from });
    // A tap on the map while a street is typed is the place.
    if (from === 'map') setUnpicked(false);
  }, []);

  /** What is typed in the street box: some of it, not picked, takes the pin off, since a pin put before is not what the person means now. */
  const typed = useCallback((text) => {
    const some = Boolean(String(text || '').trim());
    setUnpicked(some);
    if (some) setWhere(null);
  }, []);

  // Answers `true` once it is sent: the slide that sends it stays across only then.
  const send = useCallback(async () => {
    if (busy) return false;
    if (!canSend(where, unpicked)) {
      setProblem(unpicked ? 'Pick the street from the list, or tap the map where you saw the pet.' : 'Mark where you saw the pet: tap the map, or type the street.');
      return false;
    }
    setBusy(true);
    setProblem('');
    const res = await ask(`/api/public/missions/${encodeURIComponent(caseNumber)}/sighting`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: where.lat, lng: where.lng, address: where.address || '', minutesAgo: minutes, sure: 'LIKELY' }),
    });
    if (!res) {
      setBusy(false);
      setProblem(NO_SIGNAL);
      return false;
    }
    const data = await readJson(res);
    if (!res.ok || !data.sighting) {
      setBusy(false);
      setProblem(data.error || FAILED);
      return false;
    }
    // `at` is when the pet was seen, which can be yesterday. `sentAt` is now, and is what "Sent at" means.
    const mine = { id: data.sighting.id, at: data.sighting.sightedAt, sentAt: new Date().toISOString(), place: data.place || null };
    if (caseId) saveMySighting(caseId, mine);
    setBusy(false);
    setReport(null);
    setSent({ ...mine, again: Boolean(data.again), ownerName: data.ownerName || null });
    setWhere(null);
    told.current?.();
    return true;
  }, [busy, where, unpicked, minutes, caseNumber, caseId]);

  // What the owner has done about it, while the card is open. The first look is at once: a sighting sent again
  // from the same spot may already have been opened.
  const sentId = sent?.id || null;
  useEffect(() => {
    if (!open || !sentId || !caseNumber) return undefined;
    let stopped = false;
    const since = Date.now();
    const look = async () => {
      const res = await ask(`/api/mission/${encodeURIComponent(caseNumber)}/picture`, { cache: 'no-store' });
      if (stopped || !res || !res.ok) return;
      const data = await readJson(res);
      const mine = (Array.isArray(data.sightings) ? data.sightings : []).find((s) => s.id === sentId);
      if (!stopped && mine) setReport({ ownerSeenAt: mine.ownerSeenAt || null, ownerGoingAt: mine.ownerGoingAt || null, etaMinutes: mine.etaMinutes || null });
    };
    look();
    const timer = setInterval(() => {
      if (Date.now() - since > WATCH_FOR_MS) clearInterval(timer);
      else if (document.visibilityState === 'visible') look();
    }, WATCH_EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [open, sentId, caseNumber]);

  return { on: Boolean(on), open: Boolean(on) && open, where, unpicked, ready: canSend(where, unpicked), minutes, busy, problem, sent, report, start, close, place, typed, setMinutes, send };
}
