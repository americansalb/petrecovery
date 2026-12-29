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
 * The steps: `look` (the page as it was, the slide naming the area to
 * search next), `area` (one area's card), `join` (the tick, asked for the
 * waiver as it reads today), `before` (Before you go out, which follows
 * the tick and is never skipped), `taken` (out on an area) and `debrief`
 * (after the slide that says it was searched). The server refuses an area
 * to anyone who has not agreed, whatever this file does.
 *
 * The slide takes the area it names (`go`): for someone who has agreed and
 * read "Before you go out" the area is theirs when the thumb is across,
 * and anyone else is shown the step they are at, which gives them the same
 * area when they finish it.
 *
 * The owner searches here like anyone. Founder, 2026-12-27, of the
 * owner's "Open Tiffany's search": "it takes me to another page ... I
 * should be able to do everything I need to from this as a rescuer, from
 * this page", and of the drawing that put it here, on 2026-12-28: "Build
 * one page". Until then this was switched off for the owner. The server
 * already takes the owner as someone who has agreed, and does not ask
 * them to read the training to look for their own pet
 * (app/lib/searcher.js, app/lib/searchPicture.js).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { deviceKey, readVolunteer, saveVolunteer, volunteerHeaders } from '@/app/mission-control/lib/identity';
import { areaByKey, canTake, goneLine, heldArea, nextArea } from '@/app/lib/areaSearch';
import { isShortSearch } from '@/app/lib/searchCircle';

const NO_SIGNAL = 'No connection just now. Check your signal and try again.';
const FAILED = 'That did not go through. Try again in a moment.';
/** The board is read again when the page comes back to the front, at most this often. */
const AGAIN_MS = 15000;
/** Someone out on an area has what was written to them read again this often, while the page is in front of them. */
const WORDS_EVERY_MS = 30000;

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
/** The areas of a board, where the search has them. */
const areasOf = (board) => (board?.unit === 'area' ? board.areas || [] : []);

/**
 * `on`: the pet is lost and has a place. `onChanged`: the page reads its
 * ground again, so the map shows what was just done.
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
  // An area is being taken by the slide: the page stays as it is until it is known how that went.
  const [going, setGoing] = useState(false);
  const [problem, setProblem] = useState('');
  const [unwarned, setUnwarned] = useState(null);
  // The area asked for that the search does not have, said only by a board read after it was asked for: { ref, key }.
  const [missing, setMissing] = useState(null);
  // The area being asked about now, so that the page opening the same card again does not ask twice.
  const asking = useRef(null);
  const [waiver, setWaiver] = useState(null);
  // What the people running the search wrote to this person, and what they wrote back.
  const [said, setSaid] = useState({ ref: null, words: [] });
  // What this screen has already said it showed: the ask, and each word written to them.
  const shown = useRef({ ask: false, words: new Set() });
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

  const read = useCallback(async () => {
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
  // The read in flight, so that something waiting on the board can wait for the newest one.
  const reading = useRef(null);
  const load = useCallback(() => {
    const run = read();
    reading.current = run;
    return run;
  }, [read]);
  /** The board as the search has it now, for a question the board in hand may be too old to answer. */
  const readNow = useCallback(async () => {
    let data = await load();
    // A newer read took this one's place (the page came back to the front, someone signed in): its answer.
    if (!data && reading.current) data = await reading.current;
    return data;
  }, [load]);
  const inHand = useRef(null);
  inHand.current = board;

  // A pet's search starts clean from the pet before it.
  useEffect(() => {
    setStage('look');
    setPickedKey(null);
    setUnwarned(null);
    setMissing(null);
    asking.current = null;
    setJust(null);
    setProblem('');
    setBusy(false);
    setGoing(false);
    readAt.current = 0;
    turns.current += 1;
    trainedHere.current = false;
    shown.current = { ask: false, words: new Set() };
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

  const areas = areasOf(board);
  const viewer = board?.viewer || null;
  const held = heldArea(areas);
  const next = nextArea(areas);
  const named = areaByKey(areas, pickedKey);
  const picked = named || next;
  // The area asked for, by a slide, a tap on the map or a link, is not on this search's board (the circle round
  // a sighting leaves it). The card is then the area to search next, and says so. Only a board read after the
  // area was asked for says it (`missing`): a page that has been open a while has an older board, and a
  // sighting sent since is not on it yet. The page opening the same card again does not lose it.
  const gone = board && picked && !named && missing && missing.ref === caseId && missing.key === pickedKey ? goneLine(pickedKey) : '';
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

  /**
   * Open an area's card: the one the map, the list or a link named, or the one to search next. It takes
   * nothing. An area the board in hand does not have is asked of the search again before the card says it is
   * gone: the board may be older than whatever named the area.
   */
  const open = useCallback(
    (key = null) => {
      const asked = typeof key === 'string' ? key : null;
      setProblem('');
      setPickedKey(asked);
      setStage('area');
      const first = !readAt.current;
      const have = inHand.current;
      if (!first && (!asked || asking.current === asked || areaByKey(areasOf(have), asked))) return;
      if (asked) asking.current = asked;
      (async () => {
        // No board in hand yet: the read on its way is as new as the ask.
        let data = !first && !have && reading.current ? await reading.current : null;
        if (!data) data = await readNow();
        if (asked && asking.current === asked) asking.current = null;
        if (!data) return;
        const there = asked ? areaByKey(areasOf(data), asked) : null;
        // A search nobody had opened: this read set out its areas, and the page reads its ground again to draw
        // them. So it does for an area that was sent since the page last read.
        if (first || (there && have)) changed.current?.();
        if (asked && !there) setMissing({ ref: caseId, key: asked });
      })();
    },
    [caseId, readNow]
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
   * The slide: the area it names is taken, after what the search asks of everyone. `key` is the area (the one
   * to search next where none is named). Someone who has not agreed is shown the tick, and someone who agreed
   * without "Before you go out" (on joining the patrol, or before it was shown) is shown that: each ends by
   * giving them this area. The page stays as it is while this runs, and it answers `true` once the area is
   * theirs. Where it cannot be taken, the area's own card says why. Where the area named is not on the board
   * at all, nothing is taken: the card of the area to search next opens and says so (`gone`). A slide gives
   * the area it names, or none.
   *
   * `unwarned`: the slide was on a card that does not say what the map shows in the area (the force's own
   * card, which keeps one height). The card that then says the area is theirs says it, in the open.
   */
  const go = useCallback(
    async (key = null, { unwarned: quiet = false } = {}) => {
      if (busy || going) return false;
      setProblem('');
      setGoing(true);
      try {
        let data = board;
        const fresh = !data;
        if (!data) {
          data = await readNow();
          // A search nobody had opened: this read set out its areas, and the page reads its ground again to draw them.
          if (data) changed.current?.();
        }
        const asked = typeof key === 'string' ? key : null;
        let found = asked ? areaByKey(areasOf(data), asked) : null;
        // The area the slide named is not on the board in hand. That board may be older than the page that
        // named the area (the force's page, read since, with a sighting this page has not read), so the search
        // is asked again: the circle of a sighting sent since is then found, and taken.
        if (asked && !found && !fresh) {
          const now = await readNow();
          if (!now) {
            // No answer: nothing is known and nothing is taken. The card that opens says so under its slide.
            setPickedKey(asked);
            setUnwarned(null);
            setProblem(NO_SIGNAL);
            setStage('area');
            return false;
          }
          data = now;
          found = areaByKey(areasOf(data), asked);
          if (found) changed.current?.();
        }
        // It is not on the board as the search has it now (the circle round a sighting, once newer sightings
        // have taken its place or the sighting was taken back). Nothing is taken in its place: a slide that
        // said one area must never give another. The card of the area to search next opens, with its own
        // slide and what the map shows in it, and says why (`gone`, above: the key stays the one asked for).
        if (asked && !found && data) {
          setPickedKey(asked);
          setMissing({ ref: caseId, key: asked });
          setUnwarned(null);
          setStage('area');
          return false;
        }
        // An area that was named and found, or the one to search next where none was named.
        const area = found || (asked ? null : nextArea(areasOf(data)));
        // The area stays the one they asked for through the steps before it, whatever is searched meanwhile.
        setPickedKey(area?.key || null);
        setUnwarned(quiet && area ? area.key : null);
        if (!data?.open || !area || !canTake(area)) {
          setStage('area');
          return false;
        }
        if (!data.viewer?.waiver) {
          setStage('join');
          return false;
        }
        if (!(await readTrained())) {
          setStage('before');
          return false;
        }
        trainedHere.current = true;
        const result = await change({ unit: 'area', id: area.id, action: 'claim' });
        // Not joined, or the waiver changed since they agreed: the tick, for the text as it reads today.
        if (result.code === 'NOT_JOINED' || result.code === 'WAIVER_NOT_ACCEPTED') {
          setStage('join');
          return false;
        }
        if (result.error) {
          setProblem(result.error);
          setStage('area');
          return false;
        }
        setStage('look');
        return true;
      } finally {
        setGoing(false);
      }
    },
    [busy, going, board, caseId, readNow, readTrained, change]
  );

  /** The slide on an area's own card: that area. */
  const take = useCallback(() => (picked && canTake(picked) ? go(picked.key) : Promise.resolve(false)), [picked, go]);

  /* ------------------- A word between this person and the people running the search ------------------- */

  // Someone on the search who does not run it: the people who run it can write to them and ask them for an
  // area, from the pet's page since 2026-12-28 (./OwnerDesk.js), so their page shows it and can answer. The
  // search's picture carries the words, as it does for the search screen (GET .../picture, `words`). Only
  // someone who has agreed to the waiver can be on a search, so nobody else's page asks.
  const joined = Boolean(viewer && !viewer.isOwner && viewer.waiver);
  const holding = Boolean(held);
  const readWords = useCallback(async () => {
    if (!caseId) return;
    const res = await send(`${url}/picture`, { headers: headers(), cache: 'no-store' });
    if (!res || !res.ok) return;
    const data = await readJson(res);
    setSaid({ ref: caseId, words: Array.isArray(data.words) ? data.words : [] });
  }, [caseId, url, headers]);
  useEffect(() => {
    if (!on || !caseId || !joined) return undefined;
    readWords();
    if (!holding) return undefined;
    const timer = setInterval(() => document.visibilityState === 'visible' && readWords(), WORDS_EVERY_MS);
    return () => clearInterval(timer);
  }, [on, caseId, joined, holding, readWords]);

  /** Their word back. It takes someone who is on the search; the server says so to anyone who is not. */
  const reply = useCallback(
    async (text) => {
      const res = await send(`${url}/message`, { method: 'POST', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ text }) });
      if (!res) return { error: NO_SIGNAL };
      const data = await readJson(res);
      if (!res.ok) return { error: data.error || FAILED };
      await readWords();
      return { ok: true };
    },
    [url, headers, readWords]
  );
  /**
   * This screen has shown them the words written to them, or the area asked of them. The people running the
   * search read that as "seen", so it is said by the screen that showed it, once, and never inferred from a read.
   */
  const sawWords = useCallback(
    (ids = []) => {
      const fresh = ids.filter((id) => id && !shown.current.words.has(id));
      if (!fresh.length) return;
      fresh.forEach((id) => shown.current.words.add(id));
      send(`${url}/message`, { method: 'PATCH', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ words: fresh }) });
    },
    [url, headers]
  );
  const sawAsk = useCallback(() => {
    if (shown.current.ask) return;
    shown.current.ask = true;
    send(`${url}/message`, { method: 'PATCH', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ ask: true }) });
  }, [url, headers]);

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

  /** Asked for an area, and cannot: the people running the search are told, and the area is anyone's again. */
  const cannot = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setProblem('');
    const result = await change({ unit: 'area', action: 'cannot' });
    setBusy(false);
    if (result.error) setProblem(result.error);
  }, [busy, change]);

  /** "I searched it": the search is recorded, and the debrief is asked. */
  const searched = useCallback(async () => {
    if (busy || !held) return false;
    const done = { id: held.id, name: held.name, minutes: held.minutes, short: false };
    setBusy(true);
    setProblem('');
    const result = await change({ unit: 'area', id: held.id, action: 'searched' });
    setBusy(false);
    if (result.error) {
      setProblem(result.error);
      return false;
    }
    // The record of the search just made, newest first. One far shorter than the area takes counts for next to
    // nothing on the map (searchStrength), so the card says so: the area would otherwise stay white with no word why.
    const now = result.board?.areas?.find((a) => a.id === done.id) || null;
    done.short = Boolean(now && isShortSearch(now.history?.[0], now));
    setStage('look');
    setJust(done);
    return true;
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
    // The areas are being read without anyone having asked: a search that has them, or its owner's own.
    reading: Boolean(on && caseId && started && !board && !failed),
    failed,
    has,
    areas,
    viewer,
    // Everyone on this search, for the people who see names: whoever runs it, and a force looking for the pet.
    people: board?.people || null,
    // What was written to this person by the people running the search, and their answers, oldest first.
    words: mine && said.ref === caseId ? said.words : [],
    reply,
    sawWords,
    sawAsk,
    cannot,
    // The circle the areas are cut from ({ edge, wide, widened }), which whoever runs the search can widen.
    circle: board?.circle || null,
    // The paw prints on this search, the team's and the reader's own, as the board counts them (app/lib/trail.js).
    trail: board?.trail || null,
    guest: !signedIn,
    held,
    next,
    picked,
    pickedKey: picked?.key || null,
    step,
    just,
    // The area whose caution has not been said yet: its card says it in the open (AreaSteps.js, TakenStep).
    unwarned,
    busy,
    going,
    problem,
    // What the card says when the area asked for is not on the board: the card is the area to search next.
    gone,
    waiver,
    open,
    close,
    back,
    go,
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
