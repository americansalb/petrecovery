'use client';

/**
 * The search of one pet, as its own page runs it for someone helping:
 * which areas there are, the one to search next, the one this person took,
 * and the steps between (app/lib/areaSearch.js has the why).
 *
 * It reads and changes the search's own board (GET and PATCH
 * /api/mission/[id]/board), so an area taken here is taken on the search
 * screen too, and the record of who searched what is one record. Someone
 * with no account joins with a first name and the waiver's tick, as on the
 * search screen, and this browser keeps who it joined as the same way
 * (app/mission-control/lib/identity.js): joined there, known here.
 *
 * The steps: `look` (the page as it was, the main button naming the area
 * to search next), `area` (one area's card), `join` (the tick, asked for
 * the waiver as it reads today), `before` (Before you go out, which
 * follows the tick and is never skipped), `taken` (out on an area) and
 * `debrief` (after "I searched it"). The server refuses an area to anyone
 * who has not agreed, whatever this file does.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { deviceKey, readVolunteer, saveVolunteer, volunteerHeaders } from '@/app/mission-control/lib/identity';
import { areaByKey, canTake, heldArea, nextArea } from '@/app/lib/areaSearch';
import { isShortSearch } from '@/app/lib/searchCircle';

const NO_SIGNAL = 'No connection just now. Check your signal and try again.';
const FAILED = 'That did not go through. Try again in a moment.';
/** The board is read again when the page comes back to the front, at most this often. */
const AGAIN_MS = 15000;

async function send(url, init) {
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
 * `on`: the pet is lost, has a place, and the person looking is not its
 * owner (the owner runs the search from its own screen). `onChanged`: the
 * page reads its ground again, so the map shows what was just done.
 *
 * `started`: the search already has its areas. The board is then read when
 * the page opens, so the main button can name the area to search next. A
 * search nobody has opened yet is set out by its first read (the areas are
 * made, and the map server is asked once for its streets and what stands in
 * them), so that read waits until someone asks to search: looking at a
 * pet's page, as a visitor or a crawler does, starts nothing.
 */
export default function useAreaSearch({ caseId = null, caseNumber = '', on = false, started = false, signedIn = false, onChanged = null }) {
  const [got, setGot] = useState({ ref: null, board: null, failed: false });
  const [stage, setStage] = useState('look'); // look | area | join | before
  const [pickedKey, setPickedKey] = useState(null);
  const [just, setJust] = useState(null); // the area just searched, for its debrief: { id, name, minutes, short }
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [waiver, setWaiver] = useState(null);
  const volunteer = useRef(null);
  // They pressed "I understand" on this page. The record of it is written if it can be, and nothing waits on that.
  const trainedHere = useRef(false);
  const readAt = useRef(0);
  // Each read's turn: an answer that comes back after a newer read was sent, or for a pet the page has left, is dropped.
  const turns = useRef(0);
  const changed = useRef(onChanged);
  changed.current = onChanged;

  const mine = on && caseId && got.ref === caseId;
  const board = mine ? got.board : null;
  const failed = Boolean(mine && got.failed);
  const url = `/api/mission/${encodeURIComponent(caseNumber)}`;

  const headers = useCallback((extra = {}) => ({ ...extra, ...volunteerHeaders(volunteer.current) }), []);

  const load = useCallback(async () => {
    if (!caseId || !caseNumber) return null;
    readAt.current = Date.now();
    turns.current += 1;
    const turn = turns.current;
    const res = await send(`/api/mission/${encodeURIComponent(caseNumber)}/board`, { headers: headers(), cache: 'no-store' });
    if (turn !== turns.current) return null;
    if (!res || !res.ok) {
      // A board already on the page stays: a read that failed is not a search that ended.
      setGot((g) => (g.ref === caseId && g.board ? g : { ref: caseId, board: null, failed: true }));
      return null;
    }
    const data = await readJson(res);
    if (turn !== turns.current) return null;
    setGot({ ref: caseId, board: data, failed: false });
    return data;
  }, [caseId, caseNumber, headers]);

  // A pet's search starts clean from the pet before it.
  useEffect(() => {
    setStage('look');
    setPickedKey(null);
    setJust(null);
    setProblem('');
    setBusy(false);
    readAt.current = 0;
    turns.current += 1;
    trainedHere.current = false;
    if (!on || !caseId) return;
    volunteer.current = readVolunteer({ caseId, caseNumber });
  }, [on, caseId, caseNumber]);
  // And is read once it is known to have its areas (the page's ground says so, a moment after the pet).
  useEffect(() => {
    if (on && caseId && started && !readAt.current) load();
  }, [on, caseId, started, load]);

  // Signing in changes who is asking.
  useEffect(() => {
    if (on && caseId && readAt.current) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  useEffect(() => {
    if (!on || !caseId) return undefined;
    const again = () => {
      if (document.visibilityState === 'visible' && readAt.current && Date.now() - readAt.current > AGAIN_MS) load();
    };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [on, caseId, load]);

  const areas = board?.unit === 'area' ? board.areas || [] : [];
  const viewer = board?.viewer || null;
  const held = heldArea(areas);
  const next = nextArea(areas);
  const picked = areaByKey(areas, pickedKey) || next;
  // There is ground to give: the search is open and has its areas.
  const has = Boolean(board?.open && areas.length > 0);
  const step = just ? 'debrief' : held ? 'taken' : stage;

  /** One change to the board, the board read again after it, and the page told. */
  const change = useCallback(
    async (body) => {
      const res = await send(`${url}/board`, { method: 'PATCH', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
      if (!res) return { error: NO_SIGNAL };
      const data = await readJson(res);
      const board = await load();
      if (!res.ok) return { error: data.error || FAILED, code: data.code || null };
      changed.current?.();
      return { ok: true, board };
    },
    [url, headers, load]
  );

  /** Open an area's card: the one the map or the list named, or the one to search next. */
  const open = useCallback(
    (key = null) => {
      setProblem('');
      setPickedKey(typeof key === 'string' ? key : null);
      setStage('area');
      // A search nobody had opened: this read sets out its areas, and the page reads its ground again to draw them.
      if (!readAt.current) {
        load().then((data) => {
          if (data) changed.current?.();
        });
      }
    },
    [load]
  );
  const close = useCallback(() => {
    setProblem('');
    setStage('look');
  }, []);

  const claim = useCallback(
    async (area) => {
      setBusy(true);
      setProblem('');
      const result = await change({ unit: 'area', id: area.id, action: 'claim' });
      setBusy(false);
      // Not joined, or the waiver changed since they agreed: the tick, for the text as it reads today.
      if (result.code === 'NOT_JOINED' || result.code === 'WAIVER_NOT_ACCEPTED') return setStage('join');
      if (result.error) return setProblem(result.error);
      return setStage('look');
    },
    [change]
  );

  /**
   * Whether they have read "Before you go out". The search's picture says, as it does for the search screen:
   * the board never reads the training, so that it can never refuse an area for want of it. A read that
   * fails is taken as "not yet": the step is shown again rather than passed over.
   */
  const readTrained = useCallback(async () => {
    if (trainedHere.current) return true;
    const res = await send(`${url}/picture`, { headers: headers(), cache: 'no-store' });
    if (!res || !res.ok) return false;
    const data = await readJson(res);
    return Boolean(data?.viewer?.trained);
  }, [url, headers]);

  /**
   * "I'll search the south side": the tick first for someone who has not agreed, "Before you go out" for
   * someone who agreed without it (on joining the patrol, or before it was shown), then the area is theirs.
   */
  const take = useCallback(async () => {
    if (busy || !picked || !canTake(picked)) return;
    setProblem('');
    if (!viewer?.waiver) {
      setStage('join');
      return;
    }
    setBusy(true);
    const trained = await readTrained();
    setBusy(false);
    if (!trained) {
      setStage('before');
      return;
    }
    trainedHere.current = true;
    await claim(picked);
  }, [busy, picked, viewer, claim, readTrained]);

  // The waiver is fetched when the tick is shown: its version goes with the agreement.
  useEffect(() => {
    if (stage !== 'join' || waiver) return undefined;
    let cancelled = false;
    send('/api/legal/documents/liability-waiver')
      .then((res) => (res && res.ok ? res.json() : null))
      .then((doc) => !cancelled && doc && setWaiver(doc))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [stage, waiver]);

  /** The tick. Someone signed in agrees on their account; anyone else joins this pet's search with a first name. */
  const agree = useCallback(
    async ({ name = '' } = {}) => {
      if (busy) return;
      setBusy(true);
      setProblem('');
      const first = String(name || '').trim();
      const json = { 'Content-Type': 'application/json' };
      const res = signedIn
        ? await send('/api/legal/accept-waiver', { method: 'POST', headers: json, body: JSON.stringify({ version: waiver?.version || undefined, adult: true, caseId }) })
        : await send(`${url}/volunteer`, {
            method: 'POST',
            headers: json,
            body: JSON.stringify({ action: 'JOIN', deviceId: deviceKey(), name: first || undefined, waiverAccepted: true, waiverVersion: waiver?.version || null, adult: true }),
          });
      if (!res) {
        setBusy(false);
        setProblem(NO_SIGNAL);
        return;
      }
      const data = await readJson(res);
      if (!res.ok || (!signedIn && !data.success)) {
        setBusy(false);
        setProblem(signedIn ? (data.code === 'WAIVER_CHANGED' ? data.error : FAILED) : data.error || FAILED);
        return;
      }
      if (!signedIn) {
        volunteer.current = { id: data.volunteerId, name: first };
        saveVolunteer(caseId, volunteer.current);
      }
      await load();
      setBusy(false);
      // Agreed. What to know before going out comes next, and its button gives them their area.
      setStage('before');
    },
    [busy, signedIn, waiver, caseId, url, load]
  );

  /** They have read "Before you go out". Recorded if it can be; nothing waits on it. */
  const setOff = useCallback(() => {
    if (busy) return undefined;
    trainedHere.current = true;
    send(`${url}/trained`, { method: 'POST', headers: headers({ 'Content-Type': 'application/json' }) });
    if (picked && canTake(picked)) return claim(picked);
    return setStage('area');
  }, [busy, url, headers, picked, claim]);

  /** "I can't go after all": the area goes back, and nothing is recorded as a search. */
  const release = useCallback(async () => {
    if (busy || !held) return;
    setBusy(true);
    setProblem('');
    const result = await change({ unit: 'area', id: held.id, action: 'release' });
    setBusy(false);
    if (result.error) setProblem(result.error);
    else setStage('look');
  }, [busy, held, change]);

  /** "I searched it": the search is recorded, and the debrief is asked. */
  const searched = useCallback(async () => {
    if (busy || !held) return;
    const done = { id: held.id, name: held.name, minutes: held.minutes, short: false };
    setBusy(true);
    setProblem('');
    const result = await change({ unit: 'area', id: held.id, action: 'searched' });
    setBusy(false);
    if (result.error) return setProblem(result.error);
    // The record of the search just made, newest first. One far shorter than the area takes counts for next to
    // nothing on the map (searchStrength), so the card says so: the area would otherwise stay white with no word why.
    const now = result.board?.areas?.find((a) => a.id === done.id) || null;
    done.short = Boolean(now && isShortSearch(now.history?.[0], now));
    setStage('look');
    return setJust(done);
  }, [busy, held, change]);

  /** The debrief on the search just made: how much of the area was covered and what could not be reached. */
  const debrief = useCallback((covered, note = '') => (just ? change({ unit: 'area', id: just.id, action: 'debrief', covered, note }) : Promise.resolve({ error: FAILED })), [just, change]);
  const endDebrief = useCallback(() => setJust(null), []);
  const back = useCallback(() => {
    setProblem('');
    setStage('area');
  }, []);

  return {
    on: Boolean(on),
    ready: Boolean(board),
    failed,
    has,
    areas,
    viewer,
    // The paw prints on this search, the team's and the reader's own, as the board counts them (app/lib/trail.js).
    trail: board?.trail || null,
    guest: !signedIn,
    held,
    next,
    picked,
    pickedKey: picked?.key || null,
    step,
    just,
    busy,
    problem,
    waiver,
    open,
    close,
    back,
    take,
    agree,
    setOff,
    release,
    searched,
    debrief,
    endDebrief,
    reload: load,
  };
}
