'use client';

/**
 * Running a search from the pet's own page: what this page reads for the
 * person running it, and what they can do from it.
 *
 * Founder, 2026-12-28, "Build one page" (the drawing is the canvas "Rescue
 * Force page redesign", "one page. Nothing opens another screen"). Until
 * then the owner's page had one link, "Open Max's search", and all of this
 * was on the screen it led to. The search itself has not moved: these are
 * the routes that screen reads and writes, so a task set up here is on the
 * search screen too, and a word written there is read here.
 *
 *   GET   /api/mission/[id]/plan      the plan for the animal and its tasks
 *   GET   /api/mission/[id]/picture   the words between the team and whoever runs the search, and the sightings
 *   POST  /api/mission/[id]/answer    the owner opened a sighting, or is going to it: the person who sent it reads that
 *   PATCH /api/mission/[id]/board     ask a person to search an area, or take the ask back; send the next helpers
 *                                     to an area first, put it down as searched, ask for another look at it, and
 *                                     widen the search
 *   POST  /api/mission/[id]/message   a word to one person
 *   POST  /api/missions/[id]/notes    a word to everyone, shown on the pet's page
 *   POST, PATCH /api/mission/[id]/plan   set a task up, keep one
 *
 * Every one of them decides for itself who is asking (app/lib/searcher.js):
 * this hook is switched on for the owner and nothing here is what keeps
 * anyone else out. The team itself comes with the search's board, which
 * useAreaSearch already reads; `reloadBoard` reads it again.
 *
 * It reads while the page is in front of someone, and no faster than the
 * search screen does.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const NO_SIGNAL = 'No connection just now. Check your signal and try again.';
const FAILED = 'That did not go through. Try again in a moment.';
/** The talk and the team are read again this often while the page is in front of someone. */
const READ_EVERY_MS = 30000;
/** The plan changes when someone running the search changes it: read again less often. */
const PLAN_EVERY_MS = 120000;

/**
 * Why an ask was refused, in this page's words. The board's own say that someone "is searching" an area; the
 * site knows that they took it (founder, 2026-12-26), so the page says that.
 */
const ASK_WORDS = {
  ON_IT: 'They already have that area.',
  SOMEONE_ON_IT: 'Someone has that area now.',
  ASKED_ALREADY: 'Someone has it, or was just asked. One person goes to a sighting.',
  NO_PERSON: 'That person is not on this search any more.',
  NOT_ALLOWED: 'Only the person running this search can ask.',
};
/** The same for steering the ground. */
const STEER_WORDS = {
  SOMEONE_ON_IT: 'Someone has that area now. They say so when they have searched it.',
  NOT_ALLOWED: 'Only the person running this search can do that.',
};

async function call(url, init) {
  let res;
  try {
    res = await fetch(url, init);
  } catch {
    return { error: NO_SIGNAL };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: data.error || data.message || FAILED, code: data.code || null };
  return { ok: true, data };
}
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/**
 * `on`: the person looking runs this search, and it is open. `onTold`: the
 * page reads the pet again, so a word to everyone shows in "What happened".
 * `onGround`: the page reads its ground again, so the map draws what changed.
 */
export default function useSearchDesk({ caseId = null, caseNumber = '', on = false, reloadBoard = null, onTold = null, onGround = null }) {
  const [got, setGot] = useState({ ref: null, plan: null, talk: null, seen: null });
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const turn = useRef(0);
  const board = useRef(reloadBoard);
  board.current = reloadBoard;
  const told = useRef(onTold);
  told.current = onTold;
  const ground = useRef(onGround);
  ground.current = onGround;

  const live = on && caseId && caseNumber;
  const mine = live && got.ref === caseId;
  const url = `/api/mission/${encodeURIComponent(caseNumber)}`;

  const readPlan = useCallback(async () => {
    if (!caseId || !caseNumber) return;
    const mark = turn.current;
    const res = await call(`/api/mission/${encodeURIComponent(caseNumber)}/plan`, { cache: 'no-store' });
    if (mark !== turn.current || !res.ok) return;
    setGot((g) => ({ ref: caseId, plan: res.data, talk: g.ref === caseId ? g.talk : null, seen: g.ref === caseId ? g.seen : null }));
  }, [caseId, caseNumber]);

  const readTalk = useCallback(async () => {
    if (!caseId || !caseNumber) return;
    const mark = turn.current;
    const res = await call(`/api/mission/${encodeURIComponent(caseNumber)}/picture`, { cache: 'no-store' });
    if (mark !== turn.current || !res.ok) return;
    const p = res.data || {};
    // Where the pet was seen, newest first, with what the advice engine needs to pick its line for someone going there.
    const seen = {
      sightings: Array.isArray(p.sightings) ? p.sightings : [],
      timeZone: p.timeZone || undefined,
      pet: { species: p.pet?.species || null, howOut: p.pet?.howOut || null, description: p.pet?.description || null },
      lostAt: p.lastSeen?.at || null,
    };
    setGot((g) => ({ ref: caseId, plan: g.ref === caseId ? g.plan : null, talk: Array.isArray(p.talk) ? p.talk : [], seen }));
  }, [caseId, caseNumber]);

  // One pet's search starts clean from the pet before it.
  useEffect(() => {
    turn.current += 1;
    setBusy('');
    setProblem('');
    if (!live) return undefined;
    readPlan();
    readTalk();
    // Again while the page is in front of someone: a word written back, an area taken.
    const seen = () => document.visibilityState === 'visible';
    const often = setInterval(() => {
      if (!seen()) return;
      readTalk();
      board.current?.();
    }, READ_EVERY_MS);
    const seldom = setInterval(() => seen() && readPlan(), PLAN_EVERY_MS);
    return () => {
      clearInterval(often);
      clearInterval(seldom);
    };
  }, [live, readPlan, readTalk]);

  /** One thing sent, with what to read again after it. Answers { ok } or { error }. */
  const act = useCallback(async (name, work, after) => {
    setBusy(name);
    setProblem('');
    const result = await work();
    if (result.ok && after) await after();
    setBusy('');
    if (result.error) setProblem(result.error);
    return result.ok ? { ok: true } : { error: result.error };
  }, []);

  /** Ask one person to search an area. They hear it in their bell where they have an account. */
  const ask = useCallback(
    (handle, area, note = '') =>
      act(
        `ask-${handle}`,
        async () => {
          const res = await call(`${url}/board`, json('PATCH', { unit: 'area', id: area.id, action: 'ask', person: handle, note }));
          return res.error ? { error: ASK_WORDS[res.code] || res.error } : res;
        },
        () => board.current?.()
      ),
    [act, url]
  );
  /** Take an ask back. */
  const unask = useCallback((handle) => act(`ask-${handle}`, () => call(`${url}/board`, json('PATCH', { unit: 'area', action: 'unask', person: handle })), () => board.current?.()), [act, url]);

  /** One of the board's verbs on the ground (app/lib/searchDesk.js, areaActs), then the areas and the map read again. */
  const steer = useCallback(
    (action, area = null) =>
      act(
        `ground-${action}`,
        async () => {
          const res = await call(`${url}/board`, json('PATCH', { unit: 'area', action, ...(area ? { id: area.id } : {}) }));
          return res.error ? { error: STEER_WORDS[res.code] || res.error } : res;
        },
        async () => {
          await board.current?.();
          await ground.current?.();
        }
      ),
    [act, url]
  );

  /** A word to one person on the team. */
  const write = useCallback((handle, text) => act(`write-${handle}`, () => call(`${url}/message`, json('POST', { text, to: handle })), readTalk), [act, url, readTalk]);
  /** A word to everyone helping. It is shown on the pet's page, to anyone who opens it. */
  const tell = useCallback((text) => act('tell', () => call(`/api/missions/${encodeURIComponent(caseId)}/notes`, json('POST', { content: text })), async () => told.current?.()), [act, caseId]);

  /**
   * The owner's answer to a sighting, which the page of whoever sent it reads back to them: 'seen' (it was in front
   * of the owner) or 'going'. Sent so that it still lands when the same tap opens the maps app. Nothing is shown
   * while it is sent, and a refusal is not put on the page: the way there has opened either way.
   */
  const answer = useCallback(
    async (sightingId, action) => {
      const res = await call(`${url}/answer`, { ...json('POST', { sightingId, action }), keepalive: true });
      if (res.ok) await readTalk();
      return res.ok ? { ok: true } : { error: res.error };
    },
    [url, readTalk]
  );
  const saw = useCallback((sightingId) => answer(sightingId, 'seen'), [answer]);
  const going = useCallback((sightingId) => answer(sightingId, 'going'), [answer]);

  /** Put a task of the plan on the list. */
  const setUp = useCallback((kind, { place = '', note = '' } = {}) => act(`plan-${kind}`, () => call(`${url}/plan`, json('POST', { kind, place, note })), readPlan), [act, url, readPlan]);
  /** Keep a task: 'checked' (a station, a camera or a trap was looked at), 'done' or 'drop'. */
  const keep = useCallback((id, action) => act(`task-${id}`, () => call(`${url}/plan`, json('PATCH', { id, action })), readPlan), [act, url, readPlan]);

  return {
    on: Boolean(live),
    plan: mine ? got.plan : null,
    talk: mine ? got.talk : null,
    seen: mine ? got.seen : null,
    busy,
    problem,
    clear: useCallback(() => setProblem(''), []),
    ask,
    unask,
    steer,
    write,
    tell,
    setUp,
    keep,
    saw,
    going,
  };
}
