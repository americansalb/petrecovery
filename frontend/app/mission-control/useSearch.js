'use client';

/**
 * One pet's search, as the routes answer it, and the things a person can
 * do to it. The picture (who and where), the board (the ground) and, for
 * whoever runs the search, the plan (the tasks and the advice for this
 * pet). Read again every 20 seconds while the tab is showing, and after
 * anything this person does.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { deviceKey, readVolunteer, saveVolunteer, volunteerHeaders } from '@/app/lib/helperIdentity';

const EVERY_MS = 20000;
const NO_ANSWER = 'That did not go through. Check your connection and try again.';

async function bodyOf(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export default function useSearch(mission) {
  const [picture, setPicture] = useState(null);
  const [board, setBoard] = useState(null);
  const [plan, setPlan] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | missing | failed
  const volunteer = useRef(null);
  const caseId = useRef(null);
  const at = `/api/mission/${encodeURIComponent(mission || '')}`;

  const headers = useCallback((extra = {}) => ({ ...volunteerHeaders(volunteer.current), ...extra }), []);

  const load = useCallback(async () => {
    if (!mission) {
      setState('missing');
      return;
    }
    try {
      let res = await fetch(`${at}/picture`, { headers: headers(), cache: 'no-store' });
      if (res.status === 404) {
        setState('missing');
        return;
      }
      if (!res.ok) throw new Error('picture');
      let pic = await res.json();
      // The first read finds which pet this is, and with it the helper this browser joined as.
      if (!volunteer.current && !pic.viewer) {
        const kept = readVolunteer({ caseId: pic.id, caseNumber: pic.caseNumber });
        if (kept) {
          volunteer.current = kept;
          res = await fetch(`${at}/picture`, { headers: headers(), cache: 'no-store' });
          if (res.ok) pic = await res.json();
        }
      }
      caseId.current = pic.id;
      const [boardRes, planRes] = await Promise.all([
        fetch(`${at}/board`, { headers: headers(), cache: 'no-store' }),
        pic.viewer?.seesNames ? fetch(`${at}/plan`, { headers: headers(), cache: 'no-store' }) : null,
      ]);
      setPicture(pic);
      if (boardRes.ok) setBoard(await boardRes.json());
      if (planRes?.ok) setPlan(await planRes.json());
      setState('ready');
    } catch {
      setState((was) => (was === 'ready' ? 'ready' : 'failed'));
    }
  }, [mission, at, headers]);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [load]);

  /** Send something and read the search again. Resolves to { ok, data } or { error, code }. */
  const send = useCallback(
    async (url, { method = 'POST', body = null } = {}) => {
      try {
        const res = await fetch(url, { method, headers: headers({ 'Content-Type': 'application/json' }), body: body ? JSON.stringify(body) : undefined });
        const data = await bodyOf(res);
        if (!res.ok) return { error: data.error || data.message || NO_ANSWER, code: data.code || null };
        await load();
        return { ok: true, data };
      } catch {
        return { error: NO_ANSWER };
      }
    },
    [headers, load]
  );

  /** Join without an account: a first name and the tick. Someone signed in agrees to the waiver instead. */
  const join = useCallback(
    async ({ name = '', waiverVersion = null, signedIn = false }) => {
      if (signedIn) return send('/api/legal/accept-waiver', { body: { version: waiverVersion || undefined, adult: true, caseId: caseId.current || undefined } });
      try {
        const first = String(name || '').trim();
        const res = await fetch(`${at}/volunteer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'JOIN', deviceId: deviceKey(), name: first || undefined, waiverAccepted: true, waiverVersion, adult: true }),
        });
        const data = await bodyOf(res);
        if (!res.ok || !data.success) return { error: data.error || NO_ANSWER, code: data.code || null };
        volunteer.current = { id: data.volunteerId, name: first };
        if (caseId.current) saveVolunteer(caseId.current, volunteer.current);
        await load();
        return { ok: true };
      } catch {
        return { error: NO_ANSWER };
      }
    },
    [at, send, load]
  );

  return {
    state,
    picture,
    board,
    plan,
    reload: load,
    join,
    /** They have read "Before you go out". Recorded if it can be; nothing waits on it. */
    trained: () => send(`${at}/trained`),
    /** The board's verbs: { unit: 'area', id, action } and the debrief. */
    act: (body) => send(`${at}/board`, { method: 'PATCH', body }),
    /** A sighting from this person: { lat, lng, sure, minutesAgo, note, name }. */
    sighting: (body) => send(`/api/public/missions/${encodeURIComponent(mission || '')}/sighting`, { body }),
    /** Where flyers went up, or homes asked: { kind, places: [{ lat, lng }], name }. And one mark taken off. */
    mark: (body) => send(`${at}/pins`, { body }),
    /** Everything this search holds with its times, for playing it back: { ok, data } or { error }. Read when asked for. */
    replay: async () => {
      try {
        const res = await fetch(`${at}/replay`, { headers: headers(), cache: 'no-store' });
        const data = await bodyOf(res);
        return res.ok ? { ok: true, data } : { error: data.error || NO_ANSWER };
      } catch {
        return { error: NO_ANSWER };
      }
    },
    unmark: (id) => send(`${at}/pins`, { method: 'DELETE', body: { id } }),
    /** The owner's answer to a sighting: 'seen' or 'going'. */
    answer: (sightingId, action) => send(`${at}/answer`, { body: { sightingId, action } }),
    /** A task of the plan set up, or one kept. */
    addTask: (body) => send(`${at}/plan`, { body }),
    keepTask: (body) => send(`${at}/plan`, { method: 'PATCH', body }),
    /** The owner hands the search to one person on its list (their handle), or takes it back (null). */
    hand: (to) => send(`${at}/lead`, { body: { to } }),
    /** The pet is home: ends the search for everyone. */
    home: (body) => send(`/api/missions/${encodeURIComponent(caseId.current || mission || '')}/status`, { body: { status: 'REUNITED', ...body } }),
  };
}
