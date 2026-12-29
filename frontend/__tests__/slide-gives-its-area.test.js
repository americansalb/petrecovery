/** @jest-environment jsdom */
/**
 * A slide gives the area it names, or none.
 *
 * The slide on a Rescue Force's page names the area a search would give
 * next ("Slide to go to the sighting", "Slide to search the south side")
 * and the pet's page then takes that area (CLAUDE.md, "Searching happens on
 * the pet's page"). Found on 2026-12-28 while driving the page: the force's
 * page named the circle round a sighting that the search's board no longer
 * had, and the pet's page, not finding it, took the board's next area
 * instead. Someone who slid for where the pet was seen was given the north
 * side.
 *
 * Three things hold now:
 *
 *   - the force's page keeps a sighting's circle by the board's own rule
 *     (__tests__/lib/force-ground.test.js), so it does not name one the
 *     board has dropped;
 *   - where the two still differ (a newer sighting between the page's read
 *     and the slide), the pet's page takes nothing. It opens the card of
 *     the area to search next, with that area's own slide and what the map
 *     shows in it, and says why;
 *   - and it is the search as it stands now that says an area is gone. A
 *     page that has been open a while holds an older board: an area it
 *     does not have is asked of the search again, so the circle of a
 *     sighting sent since is found and taken, and is never said to be
 *     "no longer part of this search".
 *
 * These tests hold the second and the third.
 *
 * Built without a drawing, as a fix: the one line the card says ("That
 * sighting is no longer part of this search."), under the area's name.
 */
import React from 'react';
import { render, act } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import useAreaSearch from '@/app/cases/[caseNumber]/components/useAreaSearch';
import { RING } from '@/app/lib/searchCircle';
import { goneLine, nextArea } from '@/app/lib/areaSearch';

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const CASE = { caseId: 'case-max', caseNumber: 'AUS-2026-0001' };
const area = (key, more = {}) => ({ id: `zone-${key}`, key, name: key, ring: RING.SIDE, status: 'UNSEARCHED', priority: 5, on: 0, coming: 0, mine: false, full: false, searchCount: 0, searchedAt: null, ...more });
const boardOf = (areas, viewer = { waiver: true, isOwner: false }) => ({ unit: 'area', open: true, viewer, areas });

let flow;
let calls;
let board;
// A read of the board held back until `release()`, and reads that get no answer at all.
let held;
let down;

function Probe(props) {
  flow = useAreaSearch(props);
  return null;
}

/** The search's own routes, as the hook asks them: the board, the picture, and one change to the board. */
function serve({ trained = true } = {}) {
  calls = [];
  global.fetch = jest.fn(async (url, init = {}) => {
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method, body });
    const answer = (data, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => data });
    if (url.endsWith('/picture')) return answer({ viewer: { trained } });
    if (url.endsWith('/board') && method === 'PATCH') {
      // The area asked for becomes theirs, as the board would answer.
      board = boardOf(board.areas.map((a) => (a.id === body.id ? { ...a, mine: true, status: 'IN_PROGRESS' } : a)), board.viewer);
      return answer({ ok: true });
    }
    if (url.endsWith('/board')) {
      if (down) throw new Error('offline');
      if (held) await held.wait;
      return answer(board);
    }
    return answer({});
  });
}
const hold = () => {
  let release;
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  held = { wait, release };
  return held;
};
const reads = () => calls.filter((c) => c.url.endsWith('/board') && c.method === 'GET').length;

async function open(props = {}) {
  await act(async () => {
    render(<Probe {...CASE} on started signedIn {...props} />);
  });
  // The board is read when the page opens, because the search has its areas.
  for (let i = 0; i < 5 && !flow.ready; i += 1) await act(async () => {});
  expect(flow.ready).toBe(true);
}

const slide = async (...args) => {
  let ok;
  await act(async () => {
    ok = await flow.go(...args);
  });
  return ok;
};
const changes = () => calls.filter((c) => c.method === 'PATCH');

beforeEach(() => {
  window.localStorage.clear();
  held = null;
  down = false;
  board = boardOf([area('north'), area('east', { searchCount: 1, status: 'SEARCHED', searchedAt: new Date().toISOString() }), area('south', { priority: 1 })]);
  serve();
});

describe('the area the slide named is not on the board', () => {
  test('nothing is taken in its place', async () => {
    await open();
    const next = nextArea(board.areas);
    const pictures = () => calls.filter((c) => c.url.endsWith('/picture')).length;
    const before = pictures();
    const asked = reads();
    const ok = await slide('seen-gone', { unwarned: true });
    // The slide runs back: it stays across only when the thing was done.
    expect(ok).toBe(false);
    expect(changes()).toEqual([]);
    // The search was asked once more first: the board this page held does not say what the search has now.
    expect(reads()).toBe(asked + 1);
    // Not even the steps before an area are started for an area nobody asked for: the search's picture, which
    // says whether they have read "Before you go out", is not asked again.
    expect(pictures()).toBe(before);
    expect(flow.held).toBeNull();
    expect(flow.step).toBe('area');
    // The card that opens is the area to search next, and it says why it is not the one they slid for.
    expect(flow.pickedKey).toBe(next.key);
    expect(flow.gone).toBe('That sighting is no longer part of this search.');
    expect(flow.problem).toBe('');
    // That card says what the map shows in its area above its own slide, so nothing is owed in the open later.
    expect(flow.unwarned).toBeNull();
  });

  test('the card that opened gives its own area when its slide is run', async () => {
    await open();
    const next = nextArea(board.areas);
    await slide('seen-gone', { unwarned: true });
    let ok;
    await act(async () => {
      ok = await flow.take();
    });
    expect(ok).toBe(true);
    expect(changes()).toEqual([{ url: `/api/mission/${CASE.caseNumber}/board`, method: 'PATCH', body: { unit: 'area', id: next.id, action: 'claim' } }]);
    expect(flow.held.key).toBe(next.key);
    expect(flow.problem).toBe('');
    expect(flow.gone).toBe('');
  });

  test('someone who has not agreed is not walked through the tick for an area they did not ask for', async () => {
    board = boardOf(board.areas, { waiver: false, isOwner: false });
    await open();
    expect(await slide('seen-gone', { unwarned: true })).toBe(false);
    expect(flow.step).toBe('area');
    expect(changes()).toEqual([]);
  });

  test('the card keeps saying why when the page opens it again', async () => {
    // The pet's page opens the card named in the address whenever it reads the pet again (CasePageClient.js,
    // ?search=<area>). What the card says is worked out from the board, so that does not wipe it.
    await open();
    await slide('seen-gone', { unwarned: true });
    await act(async () => flow.open('seen-gone'));
    expect(flow.gone).toBe('That sighting is no longer part of this search.');
    expect(flow.pickedKey).toBe(nextArea(board.areas).key);
    expect(changes()).toEqual([]);
  });

  test('a tap on the map or a link someone was sent says the same, and takes nothing as ever', async () => {
    await open();
    await act(async () => flow.open('seen-gone'));
    expect(flow.step).toBe('area');
    expect(flow.gone).toBe('That sighting is no longer part of this search.');
    expect(changes()).toEqual([]);
    // The area to search next, asked for by no name, says nothing of the kind. Nor does an area that is there.
    await act(async () => flow.open());
    expect(flow.gone).toBe('');
    await act(async () => flow.open('south'));
    expect(flow.gone).toBe('');
    expect(flow.pickedKey).toBe('south');
  });
});

describe('the board this page holds is older than whatever named the area', () => {
  // The circle round a sighting sent after this page last read the search.
  const sent = () => {
    board = boardOf([...board.areas, area('seen-new', { ring: RING.SEEN, priority: 0, sightingAt: new Date().toISOString() })], board.viewer);
  };

  test('the circle of a sighting sent since is found, and it is the area taken', async () => {
    // The pet was opened from its force's page before, so this page holds the board it read then. The force's
    // page has read since, and its slide names the new circle. Before the fix the next area was taken instead.
    await open();
    sent();
    const ok = await slide('seen-new', { unwarned: true });
    expect(ok).toBe(true);
    expect(changes().map((c) => c.body)).toEqual([{ unit: 'area', id: 'zone-seen-new', action: 'claim' }]);
    expect(flow.held.key).toBe('seen-new');
    expect(flow.gone).toBe('');
    expect(flow.unwarned).toBe('seen-new');
  });

  test('a link to it opens its own card, which does not say it is gone', async () => {
    const onChanged = jest.fn();
    await open({ onChanged });
    sent();
    await act(async () => flow.open('seen-new'));
    expect(flow.step).toBe('area');
    expect(flow.pickedKey).toBe('seen-new');
    expect(flow.gone).toBe('');
    expect(changes()).toEqual([]);
    // The page reads its ground again, so its map draws the circle the card is about.
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  test('nothing is said to be gone until the search has answered', async () => {
    await open();
    const next = nextArea(board.areas);
    const wait = hold();
    act(() => flow.open('seen-gone'));
    // The card is up at once, as ever, and says nothing it does not know yet.
    expect(flow.step).toBe('area');
    expect(flow.pickedKey).toBe(next.key);
    expect(flow.gone).toBe('');
    // The page opening the same card again, as it does when it reads the pet again, asks no second time.
    const asked = reads();
    act(() => flow.open('seen-gone'));
    expect(reads()).toBe(asked);
    await act(async () => {
      wait.release();
    });
    for (let i = 0; i < 5 && !flow.gone; i += 1) await act(async () => {});
    expect(flow.gone).toBe('That sighting is no longer part of this search.');
    expect(flow.pickedKey).toBe(next.key);
  });

  test('with no answer from the search nothing is taken, and nothing is said to be gone', async () => {
    await open();
    down = true;
    expect(await slide('seen-gone', { unwarned: true })).toBe(false);
    expect(changes()).toEqual([]);
    expect(flow.held).toBeNull();
    expect(flow.gone).toBe('');
    expect(flow.problem).toBe('No connection just now. Check your signal and try again.');
    expect(flow.step).toBe('area');
    // A link that cannot be checked says nothing either.
    await act(async () => flow.open('seen-gone'));
    expect(flow.gone).toBe('');
    expect(changes()).toEqual([]);
  });

  test('an area this page already has opens without asking the search again', async () => {
    await open();
    const asked = reads();
    await act(async () => flow.open('south'));
    expect(reads()).toBe(asked);
    expect(flow.pickedKey).toBe('south');
  });

  test('what was said of one pet is not said of the next', async () => {
    let view;
    await act(async () => {
      view = render(<Probe {...CASE} on started signedIn />);
    });
    for (let i = 0; i < 5 && !flow.ready; i += 1) await act(async () => {});
    await act(async () => flow.open('seen-gone'));
    expect(flow.gone).not.toBe('');
    await act(async () => {
      view.rerender(<Probe caseId="case-pip" caseNumber="AUS-2026-0004" on started signedIn />);
    });
    for (let i = 0; i < 5 && !flow.ready; i += 1) await act(async () => {});
    expect(flow.gone).toBe('');
    expect(flow.step).toBe('look');
  });
});

describe('the area the slide named is on the board', () => {
  test('that area is taken, and no other', async () => {
    await open();
    expect(nextArea(board.areas).key).not.toBe('south');
    const ok = await slide('south', { unwarned: true });
    expect(ok).toBe(true);
    expect(changes().map((c) => c.body)).toEqual([{ unit: 'area', id: 'zone-south', action: 'claim' }]);
    expect(flow.held.key).toBe('south');
    expect(flow.problem).toBe('');
    expect(flow.gone).toBe('');
    // Slid on the force's card, which does not say what the map shows: the card that says it is theirs does.
    expect(flow.unwarned).toBe('south');
  });

  test('a slide that names no area gives the one to search next, as before', async () => {
    await open();
    const next = nextArea(board.areas);
    expect(await slide()).toBe(true);
    expect(changes().map((c) => c.body)).toEqual([{ unit: 'area', id: next.id, action: 'claim' }]);
  });

  test('the tick and "Before you go out" still come first, for the area they asked for', async () => {
    board = boardOf(board.areas, { waiver: false, isOwner: false });
    await open();
    expect(await slide('south')).toBe(false);
    expect(flow.step).toBe('join');
    expect(flow.pickedKey).toBe('south');
    expect(changes()).toEqual([]);
  });
});

describe('the source says the same', () => {
  const hook = read('app/cases/[caseNumber]/components/useAreaSearch.js');

  test('a named area that is missing ends the slide before anything is claimed', () => {
    const go = hook.slice(hook.indexOf('const go = useCallback('), hook.indexOf("/** The slide on an area's own card"));
    const again = go.indexOf('if (asked && !found && !fresh) {');
    const gone = go.indexOf('if (asked && !found && data) {');
    const next = go.indexOf('const area = found || (asked ? null : nextArea(areasOf(data)));');
    const claim = go.indexOf("action: 'claim'");
    // A board in hand that lacks the area is not believed: the search is asked again first.
    expect(again).toBeGreaterThan(0);
    expect(go.slice(again, gone)).toMatch(/const now = await readNow\(\);/);
    expect(gone).toBeGreaterThan(again);
    // The area to search next is looked up only where no area was named.
    expect(next).toBeGreaterThan(gone);
    expect(claim).toBeGreaterThan(next);
    expect(go.slice(gone, next)).toMatch(/setPickedKey\(asked\);\s*setMissing\(\{ ref: caseId, key: asked \}\);\s*setUnwarned\(null\);\s*setStage\('area'\);\s*return false;/);
    // The older line took the next area whenever the named one was not found.
    expect(hook).not.toMatch(/areaByKey\([^)]*\)\) \|\| nextArea\(/);
    expect(go).not.toMatch(/found \|\| nextArea\(/);
  });

  test('only a board read after the area was asked for says it is gone', () => {
    expect(hook).toMatch(/const gone = board && picked && !named && missing && missing\.ref === caseId && missing\.key === pickedKey \? goneLine\(pickedKey\) : '';/);
    // It is set in two places, the slide and the card's opening, each after the search was asked.
    const sets = [...hook.matchAll(/setMissing\(\{ ref: caseId, key: asked \}\)/g)].map((m) => m.index);
    expect(sets).toHaveLength(2);
    const opener = hook.slice(hook.indexOf('const open = useCallback('), hook.indexOf('const close = useCallback('));
    expect(opener.indexOf('await readNow()')).toBeGreaterThan(0);
    expect(opener.indexOf('setMissing({')).toBeGreaterThan(opener.indexOf('await readNow()'));
    // Opening a card still takes nothing.
    expect(opener).not.toMatch(/claim|PATCH|change\(/);
  });

  test('the area\'s card says it first, above its slide', () => {
    const card = read('app/cases/[caseNumber]/components/AreaSteps.js');
    const step = card.slice(card.indexOf('function AreaStep('), card.indexOf('<Fold label="Where to look"'));
    const said = step.indexOf('{flow.gone && (');
    expect(said).toBeGreaterThan(step.indexOf('<h2 className={`${TITLE} ${t.head}`}>{area.name}</h2>'));
    // Above the caution and the slide: under the slide, a phone's tab bar lay across it.
    expect(said).toBeLessThan(step.indexOf('<Caution lines={caution} t={t} />'));
    expect(said).toBeLessThan(step.indexOf('<Slide idle={slideLabel(area)}'));
    // One short line: on a phone the slide under it stays on the screen.
    for (const key of ['seen-s2', 'south']) expect(goneLine(key).length).toBeLessThanOrEqual(50);
  });

  test('what the card says is the search card\'s own words, plain, and never a guess at why', () => {
    // The circle round a sighting is the area a search drops; any other key gets the general sentence.
    expect(goneLine('seen-s2')).toBe('That sighting is no longer part of this search.');
    expect(goneLine('south')).toBe('That area is no longer part of this search.');
    expect(goneLine()).toBe(goneLine('south'));
    for (const said of [goneLine('seen-s2'), goneLine('south')]) expect(said).not.toMatch(/\u2014|sorry|oops|safe|searched|taken by/i);
    // The hook writes no sentence of its own for it.
    expect(hook).not.toMatch(/no longer part of this search/);
  });
});
