/** @jest-environment jsdom */
/**
 * A pet's search view: out on an area, the map is the screen.
 *
 * Founder, 2026-12-28, of the pet's page with every panel still on it:
 * "there are stil la lot of distrcting text is this the immersigve sarch
 * view". He was shown one as before and after pictures and picked it with
 * "Build search view". While someone has an area of a lost pet's search
 * the map covers the screen and one card is left over it, and the site's
 * bars step aside.
 *
 * The universal navbar rule allows that only inside a takeover listed in
 * app/lib/navChrome.js, with a visible way back out (CLAUDE.md, "The
 * universal navbar never changes between pages"). So the view is an address,
 * /cases/<caseNumber>/search, on that list, and nothing else decides whether
 * the bars are drawn. These tests hold:
 *
 *   - the address and the list agree, and nothing else under /cases is a
 *     takeover;
 *   - the pet's page puts the address in place and takes it out: an area
 *     taken here opens the view, a page opened holding one stays the page,
 *     the pill and the browser's Back both leave, and the address holds for
 *     nobody who has no area;
 *   - the way out is on the screen from the view's first moment;
 *   - the view is the pet's page drawn another way, so the steps the search
 *     asks of everyone are the page's own and the link preview is the pet's;
 *   - on the map, words are on their own area and nowhere else.
 */
import React from 'react';
import { render, act } from '@testing-library/react';
import fs from 'fs';
import path from 'path';

jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => window.location.pathname }));
// The pet's page reads the database: the view's route is checked against what it hands on.
jest.mock('@/app/cases/[caseNumber]/page', () => {
  const CasePage = () => null;
  return {
    __esModule: true,
    default: CasePage,
    dynamic: 'force-dynamic',
    generateMetadata: jest.fn(async () => ({
      title: 'Help Find Max',
      alternates: { canonical: 'https://www.reunitepets.org/cases/AUS-2026-0001' },
      openGraph: { title: 'Help Find Max', images: [{ url: 'https://cdn.example/max.jpg' }] },
      robots: { index: true, follow: true },
    })),
  };
});

import useSearchView, { isOut } from '@/app/cases/[caseNumber]/components/useSearchView';
import { petInPath, petPath, searchViewPath, inSearchView } from '@/app/rescue-forces/[id]/(tabs)/forceContext';
import { IMMERSIVE_ROUTES, IMMERSIVE_VIEWS, isImmersiveRoute, hidesBottomNav } from '@/app/lib/navChrome';

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const exists = (file) => fs.existsSync(path.join(ROOT, file));
const TABS = 'app/rescue-forces/[id]/(tabs)';
const PET = 'app/cases/[caseNumber]';

const MAX = 'AUS-2026-0001';

describe('the address', () => {
  test("it is the pet's own with one more step, and the pet is read from it as from the pet's page", () => {
    expect(searchViewPath(MAX)).toBe('/cases/AUS-2026-0001/search');
    expect(inSearchView(searchViewPath(MAX))).toBe(true);
    expect(petInPath(searchViewPath(MAX))).toBe(MAX);
    // A case number is whatever the report was given: it is carried whole.
    expect(searchViewPath('A B/C')).toBe('/cases/A%20B%2FC/search');
    expect(petInPath(searchViewPath('A B/C'))).toBe('A B/C');
    expect(inSearchView(searchViewPath('A B/C'))).toBe(true);
  });

  test("the pet's page and every other address are not the view", () => {
    for (const p of ['', '/', '/cases', '/cases/', petPath(MAX), `${petPath(MAX)}/`, `${petPath(MAX)}/search/more`, `${petPath(MAX)}/searching`, '/cases//search', '/cases/search', '/search', '/rescue-forces/f1', '/rescue-forces/f1/search', '/mission-control']) {
      expect({ p, view: inSearchView(p) }).toEqual({ p, view: false });
    }
    expect(inSearchView(undefined)).toBe(false);
    expect(inSearchView(null)).toBe(false);
  });

  test('the list of takeovers names it, and what builds the address agrees with the list', () => {
    expect(IMMERSIVE_VIEWS).toHaveLength(1);
    for (const ref of [MAX, 'CASE-2026-741635', 'A B/C', 'search']) {
      expect({ ref, immersive: isImmersiveRoute(searchViewPath(ref)) }).toEqual({ ref, immersive: true });
      expect(hidesBottomNav(searchViewPath(ref))).toBe(true);
      // The pet's page keeps the top bar and the phone's tab bar.
      expect({ ref, immersive: isImmersiveRoute(petPath(ref)) }).toEqual({ ref, immersive: false });
      expect(hidesBottomNav(petPath(ref))).toBe(false);
    }
  });

  test('nothing else under a pet is a takeover, and the list of sections did not grow', () => {
    for (const p of ['/cases', `${petPath(MAX)}/search/more`, `${petPath(MAX)}/searching`, `${petPath(MAX)}/flyer`, '/cases//search', '/cases/search', '/lost-and-found/search', '/search', '/rescue-forces/f1/search']) {
      expect({ p, immersive: isImmersiveRoute(p) }).toEqual({ p, immersive: false });
    }
    // A view is matched against the whole address. A section is a prefix, and "/cases" is not one.
    expect(IMMERSIVE_ROUTES.some((route) => route.startsWith('/cases'))).toBe(false);
    for (const view of IMMERSIVE_VIEWS) {
      expect(view.source.startsWith('^')).toBe(true);
      expect(view.source.endsWith('$')).toBe(true);
    }
  });
});

describe('the bars follow the address and nothing else', () => {
  test('the four parts of the chrome read the one list, and none of them knows the view exists', () => {
    for (const file of ['app/components/Navigation.js', 'app/components/GlobalBottomNav.js', 'app/components/SiteFooter.js', 'app/components/OwnerSearchStrip.js']) {
      const src = read(file);
      expect(src).toMatch(/from '@\/app\/lib\/navChrome'/);
      expect(src).not.toMatch(/inSearchView|searchViewPath|useSearchView|takeover'|rfView/);
    }
    // The preview shown to him used a switch of its own beside the list. The build has none.
    expect(exists('app/lib/takeover.js')).toBe(false);
    const hook = read(`${PET}/components/useSearchView.js`);
    expect(hook).not.toMatch(/sessionStorage|localStorage|document\.body|documentElement/);
  });

  test("the view never locks the page's scrolling on html or body, which would break the sticky navbar site-wide", () => {
    for (const file of [`${PET}/components/useSearchView.js`, `${TABS}/Stage.js`]) {
      expect(read(file)).not.toMatch(/document\.(body|documentElement)\.style|overflow\s*=\s*'hidden'/);
    }
  });
});

/** The hook, on a page whose address is the browser's own. */
function Probe({ ready, step, known, say }) {
  say(useSearchView({ ready, step, known }));
  return null;
}
const at = () => window.location.pathname + window.location.search;
// A step back lands a moment later, as in a browser.
const landed = () => act(async () => new Promise((done) => setTimeout(done, 40)));

describe("the pet's page puts the view in the address and takes it out", () => {
  let said;
  const last = () => said[said.length - 1];
  const draw = (props) => <Probe {...props} say={(v) => said.push(v)} />;
  let back;

  beforeEach(() => {
    said = [];
    // Each test starts from its own step in the browser's history.
    window.history.pushState(null, '', '/lost-and-found');
    back = jest.spyOn(window.history, 'back');
  });
  afterEach(() => {
    back.mockRestore();
  });

  test('"out on an area" is an area that is theirs, or the debrief of one', () => {
    expect(['look', 'area', 'join', 'before', 'taken', 'debrief'].filter(isOut)).toEqual(['taken', 'debrief']);
  });

  test('an area taken on the page opens the view, as one step the browser can go back over', async () => {
    window.history.pushState(null, '', `${petPath(MAX)}?search=south`);
    const steps = window.history.length;
    const page = render(draw({ ready: true, step: 'look', known: true }));
    expect(at()).toBe('/cases/AUS-2026-0001?search=south');
    expect(last()).toMatchObject({ atView: false, out: false, on: false });

    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    // What the address asked for is not carried into the view.
    expect(at()).toBe('/cases/AUS-2026-0001/search');
    expect(window.history.state).toEqual({ rfView: true });
    expect(window.history.length).toBe(steps + 1);
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(last()).toMatchObject({ atView: true, out: true, on: true });

    // The browser's Back is the pet's page as it was left.
    window.history.back();
    await landed();
    expect(at()).toBe('/cases/AUS-2026-0001?search=south');
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    // Still out on the area: the page draws the pill that opens the view again, and nothing reopens it by itself.
    expect(last()).toMatchObject({ atView: false, out: true, on: false });
    expect(at()).toBe('/cases/AUS-2026-0001?search=south');
  });

  test('it opens after what the search asks of everyone, and once', async () => {
    window.history.pushState(null, '', petPath(MAX));
    const steps = window.history.length;
    const page = render(draw({ ready: true, step: 'look', known: true }));
    for (const step of ['join', 'before']) {
      await act(async () => page.rerender(draw({ ready: true, step, known: true })));
      expect(at()).toBe(petPath(MAX));
    }
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(at()).toBe(searchViewPath(MAX));
    await act(async () => page.rerender(draw({ ready: true, step: 'debrief', known: true })));
    expect(at()).toBe(searchViewPath(MAX));
    expect(window.history.length).toBe(steps + 1);
  });

  test('a page opened by someone who already has an area stays the page: a link opens on what it is about', async () => {
    window.history.pushState(null, '', `${petPath(MAX)}?talk=1`);
    const steps = window.history.length;
    // The board has not been read, then it has: the area was theirs before this page opened.
    const page = render(draw({ ready: false, step: 'look', known: false }));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(at()).toBe('/cases/AUS-2026-0001?talk=1');
    expect(window.history.length).toBe(steps);
    expect(last()).toMatchObject({ atView: false, out: true, on: false });

    // "Search view" is the pill's: asked for, it opens.
    act(() => last().enter());
    expect(at()).toBe(searchViewPath(MAX));
    expect(window.history.state).toEqual({ rfView: true });
    expect(window.history.length).toBe(steps + 1);
    // Asked again where it is already open, nothing more is put in the history.
    act(() => last().enter());
    expect(window.history.length).toBe(steps + 1);
  });

  test('the pill steps back over the step this page made, and a second tap does not step back twice', async () => {
    window.history.pushState(null, '', petPath(MAX));
    const page = render(draw({ ready: true, step: 'look', known: true }));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(at()).toBe(searchViewPath(MAX));

    act(() => {
      last().leave();
      last().leave();
    });
    expect(back).toHaveBeenCalledTimes(1);
    await landed();
    expect(at()).toBe(petPath(MAX));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(last()).toMatchObject({ atView: false, out: true, on: false });
  });

  test('finishing the area leaves the view: the debrief stays in it, and what follows is the page', async () => {
    window.history.pushState(null, '', petPath(MAX));
    const page = render(draw({ ready: true, step: 'look', known: true }));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    await act(async () => page.rerender(draw({ ready: true, step: 'debrief', known: true })));
    expect(at()).toBe(searchViewPath(MAX));
    expect(last()).toMatchObject({ atView: true, out: true, on: true });
    expect(back).not.toHaveBeenCalled();

    await act(async () => page.rerender(draw({ ready: true, step: 'look', known: true })));
    expect(back).toHaveBeenCalledTimes(1);
    await landed();
    expect(at()).toBe(petPath(MAX));
  });

  test('giving the area up leaves the view too', async () => {
    window.history.pushState(null, '', petPath(MAX));
    const page = render(draw({ ready: true, step: 'area', known: true }));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(last().on).toBe(true);
    await act(async () => page.rerender(draw({ ready: true, step: 'look', known: true })));
    await landed();
    expect(at()).toBe(petPath(MAX));
  });

  test("the address opened by someone with no area becomes the pet's page, in the same step of the history", async () => {
    // A link someone copied, or a tab read again after the area was searched: no step of this page's own.
    window.history.pushState(null, '', searchViewPath(MAX));
    const steps = window.history.length;
    const page = render(draw({ ready: false, step: 'look', known: false }));
    // Until the page knows, the screen waits in the view and the address stays.
    expect(last()).toMatchObject({ atView: true, out: false, on: true });
    expect(at()).toBe(searchViewPath(MAX));

    await act(async () => page.rerender(draw({ ready: true, step: 'look', known: true })));
    expect(at()).toBe(petPath(MAX));
    expect(window.history.length).toBe(steps);
    expect(back).not.toHaveBeenCalled();
    await act(async () => page.rerender(draw({ ready: true, step: 'look', known: true })));
    expect(last()).toMatchObject({ atView: false, out: false, on: false });
  });

  test('a pet that cannot be searched on its page, or that does not exist, is known at once and is never left in the view', async () => {
    window.history.pushState(null, '', searchViewPath('FOUND-2026-0003'));
    const page = render(draw({ ready: false, step: 'look', known: false }));
    expect(last().on).toBe(true);
    // No board is ever read for it: the page knows without one.
    await act(async () => page.rerender(draw({ ready: false, step: 'look', known: true })));
    expect(at()).toBe(petPath('FOUND-2026-0003'));
  });

  test('the address opened by someone who has an area is the view, and the pill then puts the page in its place', async () => {
    // A phone reading the tab again while its owner is out.
    window.history.pushState(null, '', searchViewPath(MAX));
    const steps = window.history.length;
    const page = render(draw({ ready: false, step: 'look', known: false }));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(at()).toBe(searchViewPath(MAX));
    expect(window.history.length).toBe(steps);
    expect(last()).toMatchObject({ atView: true, out: true, on: true });

    act(() => last().leave());
    expect(back).not.toHaveBeenCalled();
    expect(at()).toBe(petPath(MAX));
    expect(window.history.length).toBe(steps);
  });

  test('a part of the page asked for from the view: the page comes back, and the browser goes to that part once it is drawn', async () => {
    // The flyers, under More. On the page their row is a link to "#share-kit"; in the view that part is not drawn.
    window.history.pushState(null, '', petPath(MAX));
    const page = render(draw({ ready: true, step: 'look', known: true }));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    await act(async () => page.rerender(draw({ ready: true, step: 'taken', known: true })));
    expect(at()).toBe(searchViewPath(MAX));
    expect(document.getElementById('share-kit')).toBeNull();

    act(() => last().leaveTo('share-kit'));
    expect(back).toHaveBeenCalledTimes(1);
    await landed();
    // Back on the page, which has not drawn its panels yet: nothing is gone to.
    expect(at()).toBe(petPath(MAX));
    expect(window.location.hash).toBe('');
    await act(async () => new Promise((done) => setTimeout(done, 120)));
    expect(window.location.hash).toBe('');

    const kit = document.createElement('section');
    kit.id = 'share-kit';
    kit.scrollIntoView = jest.fn();
    document.body.appendChild(kit);
    await act(async () => new Promise((done) => setTimeout(done, 120)));
    expect(window.location.pathname + window.location.hash).toBe('/cases/AUS-2026-0001#share-kit');
    // A step back restores where the page was scrolled to, which undid the browser's own move to the part
    // (seen on a phone: the flyers opened 3,900 px below a page still at its top). So it is gone to once more.
    await act(async () => new Promise((done) => setTimeout(done, 260)));
    expect(kit.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(kit.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    kit.remove();
  });

  test('a part that is never drawn is given up on: the address is left as the page', async () => {
    jest.useFakeTimers();
    try {
      window.history.pushState(null, '', searchViewPath(MAX));
      render(draw({ ready: true, step: 'taken', known: true }));
      // Opened some other way, so the page takes the address's place at once.
      act(() => last().leaveTo('no-such-part'));
      expect(at()).toBe(petPath(MAX));
      act(() => jest.advanceTimersByTime(5000));
      expect(window.location.hash).toBe('');
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  test("it opens from a pet's page and from nowhere else", async () => {
    window.history.pushState(null, '', '/rescue-forces/f1');
    const steps = window.history.length;
    render(draw({ ready: true, step: 'taken', known: true }));
    act(() => last().enter());
    expect(at()).toBe('/rescue-forces/f1');
    expect(window.history.length).toBe(steps);
    act(() => last().leave());
    expect(back).not.toHaveBeenCalled();
    expect(at()).toBe('/rescue-forces/f1');
  });
});

describe('the page that draws it', () => {
  const page = read(`${PET}/CasePageClient.js`);
  const hook = read(`${PET}/components/useSearchView.js`);
  // The view's own part of the page: from its heading to the phone's page.
  const from = page.indexOf('Out on an area: the search has the screen');
  const to = page.indexOf("The phone's page");
  const view = page.slice(from, to);

  test('the view is drawn where the hook says, and what the hook is told is the search itself', () => {
    expect(from).toBeGreaterThan(0);
    expect(to).toBeGreaterThan(from);
    expect(page).toMatch(/const searchView = useSearchView\(\{ ready: flow\.ready, step: flow\.step, known: viewKnown \}\);/);
    // Known once the pet is read and, for a search this page runs, the board too.
    expect(page).toMatch(/const viewKnown = state !== 'loading' && \(!canSearch \|\| \(room !== null && !flow\.reading\)\);/);
    expect(page).toMatch(/const screen = searchView\.on;/);
    expect(page).toMatch(/if \(screen && map\) \{/);
  });

  test('the address is built in one place and nothing links to it', () => {
    const users = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.(js|jsx|ts|tsx)$/.test(entry.name) && /searchViewPath\(/.test(read(rel))) users.push(rel);
      }
    };
    walk('app');
    // The hook that puts it in the address, and nothing else: no link, no email, no notice.
    expect(users).toEqual([`${PET}/components/useSearchView.js`]);
    expect(read(`${TABS}/forceContext.js`)).toMatch(/export const searchViewPath = \(caseNumber\) => `\$\{petPath\(caseNumber\)\}\/\$\{SEARCH_VIEW\}`;/);
    expect(read('app/lib/searchHome.js')).not.toMatch(/\/search['`"]|searchViewPath/);
    // In place, with the browser's own history: the page and the map stay as they are.
    expect(hook).toMatch(/window\.history\.pushState\(\{ rfView: true \}, '', searchViewPath\(ref\)\);/);
    expect(hook).toMatch(/window\.history\.replaceState\(null, '', petPath\(petInPath\(window\.location\.pathname\)\)\);/);
    expect(hook).not.toMatch(/router\.|useRouter|<Link|location\.(href|assign|replace)/);
  });

  test('the way out is on the map from the first moment, and names where it goes', () => {
    expect(page).toMatch(/const viewOut = \(name\) => \(\s*<button type="button" onClick=\{leaveView\}/);
    expect(page).toMatch(/<span className="truncate">\{name \|\| 'The pet'\}&apos;s page<\/span>/);
    // While the pet is still being read, and once it is.
    expect(page).toMatch(/if \(atView\) return \{ \.\.\.waiting, scene: `\$\{scene\}-search`, screen: true, left: viewCard\(viewWaits\), over: viewOut\(brief\?\.name \|\| ''\) \};/);
    expect(view).toMatch(/\{viewOut\(Name\)\}/);
    // And the page has the way back in, for someone still out on their area.
    expect(page).toMatch(/\{out && !atView && \(/);
    expect(page).toMatch(/<button type="button" onClick=\{enterView\}[^>]*>\s*<MapIcon[^>]*\/>\s*Search view\s*<\/button>/);
  });

  test("the card is the page's own step card: the view asks nothing of its own and leaves no step out", () => {
    expect(view).toMatch(/\{out \? stepCard\(!narrow\) : viewWaits\}/);
    // The tick, "Before you go out", the caution, the green slide and the debrief are AreaSteps.js's, as on the page.
    expect(view).not.toMatch(/<Slide\b|<TakenStep\b|<AreaCard\b|<SeenCard\b|waiver|I agree|I understand/);
    expect(view).toMatch(/right: null,/);
    expect(view).toMatch(/outside: sheets,/);
    // One row of that card is a link to a part of the page, the flyers. The view has no such part, so there the
    // row brings the page back opened on them; on the page it is the link it always was.
    expect(page).toMatch(/const toKit = useCallback\(\(\) => leaveToPart\('share-kit'\), \[leaveToPart\]\);/);
    expect(page).toMatch(/kitReady=\{kitReady\}\s*onKit=\{screen \? toKit : null\}/);
    const steps = read(`${PET}/components/AreaSteps.js`);
    expect(steps).toMatch(/\(onKit \? \(\s*<button type="button" onClick=\{onKit\}[^>]*>\s*<Printer[^>]*\/>\s*Flyer\s*<\/button>\s*\) : \(\s*<a href="#share-kit"[^>]*>\s*<Printer[^>]*\/>\s*Flyer\s*<\/a>\s*\)\)/);
    expect(read(`${PET}/components/RecoveryKitPanel.js`)).toMatch(/id="share-kit"/);
    // A sighting is put on the map by tapping it: on a phone the card keeps to the lower half.
    expect(view).toMatch(/screen: placing \? 'low' : true,/);
    expect(read(`${TABS}/Stage.js`)).toMatch(/\$\{screen === 'low' \? 'max-h-\[52dvh\]' : 'max-h-\[72dvh\]'\}/);
  });

  test("the map is the page's map, told only that the search has the screen: nobody else is put on it", () => {
    // From the view's first moment, before the search is read: every area's words are never written here.
    expect(view).toMatch(/map: \{ \.\.\.map, screen: true, mark: \{ \.\.\.\(map\.mark \|\| \{\}\), screen: true \} \},/);
    expect(view).not.toMatch(/\bme:|people|members|getCurrentPosition|watchPosition/);
    // Their own dot is asked for by their own tap, as on the page.
    expect(view).toMatch(/onClick=\{myDot\.start\}\s*aria-label="Show where I am on the map"/);
  });

  test('one stage and one map element, whoever draws the page', () => {
    const stage = read(`${TABS}/Stage.js`);
    expect(stage.match(/id="pet-map"/g)).toHaveLength(1);
    expect(stage).toMatch(/<div className=\{screen \? 'fixed inset-0 z-40 overflow-hidden bg-midnight-100' : /);
    // Only the pet's own view asks for the screen: the force's page never does.
    expect(read(`${TABS}/PetsTab.js`)).toMatch(/screen=\{inPet \? view\.screen \|\| false : false\}/);
    expect(page).toMatch(/screen=\{view\.screen \|\| false\}/);
    for (const file of [`${TABS}/PetsTab.js`, `${TABS}/ForceShell.js`]) expect(read(file)).not.toMatch(/screen=\{true\}|screen: true/);
  });
});

describe('the map while the search has the screen', () => {
  const map = read(`${TABS}/ForceMap.js`);

  test('words are on their own area, and on the page every area is named as before', () => {
    expect(map).toMatch(/const screen = Boolean\(mark\?\.screen\);/);
    expect(map).toMatch(/const quiet = screen && !mine && !picked;/);
    expect(map).toMatch(/if \(named && !seen && area\.ring !== RING\.MIDDLE && \(!screen \|\| mine \|\| picked\)\) \{/);
    // The short "Taken 12 minutes ago" of an area that is not named: never on quiet ground, and never on the
    // middle, whose heart is the pet's own pin (the pin lay across the words and left "Tak ow").
    expect(map).toMatch(/\} else if \(area\.taken && !seen && !quiet && area\.ring !== RING\.MIDDLE\) \{/);
  });

  test('ground that was searched is still green by how lately, never drawn as done', () => {
    // The quiet ground keeps the fill that searchStrength gives it, fainter: a search still fades.
    expect(map).toMatch(/\.\.\.\(fill \? \{ fillColor: GREEN, fillOpacity: fill\.fillOpacity \* 0\.6 \} : \{ fillColor: '#ffffff', fillOpacity: 0\.25 \}\)/);
  });

  test('on a phone one finger moves the map only while there is no page under it to scroll', () => {
    expect(map).toMatch(/if \(turned && !wide && L\.Browser\.mobile\) \{\s*if \(on\) map\.dragging\.enable\(\);\s*else map\.dragging\.disable\(\);\s*\}/);
    // It goes to their own area when the view opens, and once more if the area is only known later (a phone
    // that read the tab again): never again after that, so the map is theirs to move.
    expect(map).toMatch(/const found = on && Boolean\(pet\?\.mark\?\.mine\) && pet\.mark\.mine !== wentTo\.current;/);
    expect(map).toMatch(/if \(!turned && !found\) return undefined;/);
    expect(map).toMatch(/\}, \[Boolean\(pet\?\.screen\), pet\?\.id, pet\?\.mark\?\.mine\]\);/);
    // The card's height is read from the stage, so their area stays clear of it.
    expect(map).toMatch(/document\.querySelector\('\[data-rf-sheet\]'\)\?\.offsetHeight/);
    expect(read(`${TABS}/Stage.js`)).toMatch(/data-rf-sheet=\{screen \? '' : undefined\}/);
  });
});

describe('the address asked of the server', () => {
  const route = require('@/app/cases/[caseNumber]/search/page');
  const pet = require('@/app/cases/[caseNumber]/page');
  const src = read(`${PET}/search/page.js`);

  test("it answers with the pet's page, which decides who has the view", () => {
    expect(route.default).toBe(pet.default);
    expect(route.dynamic).toBe('force-dynamic');
    expect(src).not.toMatch(/'use client'/);
    expect(src).toMatch(/import CasePage, \{ generateMetadata as petMetadata \} from '\.\.\/page';/);
    expect(src).toMatch(/export default CasePage;/);
    // Whether someone has an area is the board's to say, for an account, a key or a guest: no redirect is guessed here.
    expect(src).not.toMatch(/redirect\(|getServerSession|prisma|cookies\(/);
  });

  test("the link preview is the pet's own, and the address is kept out of search engines", async () => {
    const props = { params: Promise.resolve({ caseNumber: MAX }) };
    const meta = await route.generateMetadata(props);
    expect(pet.generateMetadata).toHaveBeenCalledWith(props);
    expect(meta.title).toBe('Help Find Max');
    expect(meta.openGraph).toEqual({ title: 'Help Find Max', images: [{ url: 'https://cdn.example/max.jpg' }] });
    // The pet's page is the address that ranks.
    expect(meta.alternates).toEqual({ canonical: 'https://www.reunitepets.org/cases/AUS-2026-0001' });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });
});
