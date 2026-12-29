/**
 * Universal navbar consistency - the rule lives in docs/APP_MAP.md §8.2.
 *
 * The global chrome (top bar + mobile tab bar) must be IDENTICAL for
 * every person on every route - same height, same CTA, same links. It
 * does not vary by route, by sign-in state, by whether you help run a
 * shelter, or by anything else; the only session-dependent slot is Sign
 * in/Join vs the account menu. Anything person-specific goes in the
 * account menu.
 *
 * Two permitted exceptions, both deliberate:
 *   1. SUBTABS: a page may add secondary navigation BELOW the bar
 *      (`sticky top-16`), never its own top bar.
 *   2. Whole-bar removal inside the immersive routes listed in ONE
 *      place, app/lib/navChrome.js, each shipping its own visible way
 *      back out.
 *
 * And one approved strip UNDER the bar, never in it (founder,
 * 2026-11-17: "show a slim '<Pet>'s search' banner under the top bar on
 * every page, only in the browser that reported it. ... The bar itself
 * stays identical; a strip below it links to their search."):
 * app/components/OwnerSearchStrip.js, mounted right after <Navigation />,
 * shown only to a signed-out browser holding the owner's key to an open
 * lost search it reported. The checks at the bottom hold the bar frozen
 * and the strip the only addition; __tests__/owner-search-strip.test.js
 * renders it in a browser.
 *
 * Like link-previews.test.js this is a static source check: fast, no DOM,
 * runs in CI. Adding a full-screen takeover? Register it in navChrome.js.
 * Need a page-local sticky element? Anchor it BELOW the bar (`sticky
 * top-16`), or add a justified entry to KNOWN_EXCEPTIONS.
 */

const fs = require('fs');
const path = require('path');

const {
  IMMERSIVE_ROUTES,
  IMMERSIVE_VIEWS,
  isImmersiveRoute,
  hidesBottomNav,
} = require('@/app/lib/navChrome');

const APP_DIR = path.join(__dirname, '..', 'app');

const read = (rel) => fs.readFileSync(path.join(APP_DIR, rel), 'utf8');

/**
 * `sticky top-0` / `fixed top-0` in a page or layout means a bar competing
 * with the universal navbar for the top edge. These usages are inside
 * scroll containers of their own (not the viewport) and are fine.
 */
const KNOWN_EXCEPTIONS = [
  'messages/[id]/page.js', // sticky header inside the Compare Pets modal
];

/** Segments that ARE the immersive experiences - they own their chrome. */
const IMMERSIVE_DIRS = ['mission-control', 'my-shelter', 'rasuwa', 'geo/play', 'geo/room', 'geo/script/play'];

function walkChromeFiles(dir, rel = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (relPath === 'api') continue; // routes, not UI
      if (IMMERSIVE_DIRS.includes(relPath)) continue;
      out.push(...walkChromeFiles(abs, relPath));
    } else if (/^(page|layout)\.(js|jsx|tsx)$/.test(entry.name)) {
      out.push(relPath);
    }
  }
  return out;
}

describe('route-chrome policy (app/lib/navChrome.js)', () => {
  test('mission control is an immersive takeover', () => {
    expect(isImmersiveRoute('/mission-control')).toBe(true);
    expect(isImmersiveRoute('/mission-control/anything')).toBe(true);
  });

  test('the search screen ships a visible way back out, which is what buys the takeover', () => {
    const fs = require('fs');
    const path = require('path');
    const root = path.resolve(__dirname, '..');
    const bar = fs.readFileSync(path.join(root, 'app/mission-control/components/TopBar.js'), 'utf8');
    const screen = fs.readFileSync(path.join(root, 'app/mission-control/SearchScreen.js'), 'utf8');
    const desk = fs.readFileSync(path.join(root, 'app/mission-control/desktop/Command.js'), 'utf8');
    // The arrow at the top left of every map screen goes to the pet's page, on a phone and on a desk.
    expect(bar).toMatch(/href=\{backHref\}/);
    expect(bar).toMatch(/aria-label=\{`Back to \$\{name\}'s page`\}/);
    expect(screen).toMatch(/<TopBar picture=\{picture\} line=\{line\} backHref=\{petHref\}/);
    expect(desk).toMatch(/<TopBar\s+picture=\{picture\}\s+line=\{line\}\s+backHref=\{petHref\}/);
    expect(screen).toMatch(/<Command\b[\s\S]*?petHref=\{petHref\}/);
    // The two cards with no map (a sighting being sent, and sent) carry their own arrow back, on a phone and on a desk.
    expect(screen).toMatch(/aria-label="Back to the map"/);
    expect(desk).toMatch(/<ArrowLeft size=\{18\} aria-hidden="true" \/> Back to the map/);
  });

  test("a pet's search view is an immersive takeover, and the pet's page is not (founder, 2026-12-28)", () => {
    // Of the pet's page with every panel on it: "there are stil la lot of distrcting text is this the immersigve
    // sarch view"; of the view shown to him for it, "Build search view". While someone is out on an area the
    // map is the screen. It is one view of the pet's page, so it is matched against the whole address.
    expect(isImmersiveRoute('/cases/AUS-2026-0001/search')).toBe(true);
    expect(hidesBottomNav('/cases/AUS-2026-0001/search')).toBe(true);
    for (const route of ['/cases', '/cases/AUS-2026-0001', '/cases/AUS-2026-0001/search/more', '/cases/AUS-2026-0001/searching', '/cases/search', '/search']) {
      expect({ route, immersive: isImmersiveRoute(route) }).toEqual({ route, immersive: false });
    }
    expect(hidesBottomNav('/cases/AUS-2026-0001')).toBe(false);
  });

  test("the search view ships a visible way back out, which is what buys the takeover", () => {
    const fs = require('fs');
    const path = require('path');
    const root = path.resolve(__dirname, '..');
    const page = fs.readFileSync(path.join(root, 'app/cases/[caseNumber]/CasePageClient.js'), 'utf8');
    // A pill on the map that names the pet's page, there while the pet is still being read and after.
    expect(page).toMatch(/const viewOut = \(name\) => \(\s*<button type="button" onClick=\{leaveView\}/);
    expect(page).toMatch(/\{name \|\| 'The pet'\}&apos;s page/);
    expect(page.match(/viewOut\(/g).length).toBeGreaterThanOrEqual(2);
    // __tests__/search-view.test.js holds the rest: who has the view, and how it opens and closes.
  });

  test('the Rasuwa letter tool is an immersive takeover (crisis page, non-pet audience)', () => {
    expect(isImmersiveRoute('/rasuwa')).toBe(true);
    // the footer's ReunitePets link is its way back out
  });

  test('the whole game carries no pet chrome, because it is a site and not a section', () => {
    // It used to be only the screens with a round in progress, and the
    // rest of the game sat under the universal bar with its own subtabs
    // below. That was right while the game lived at reunitepets.org/geo
    // and wrong the day it got probablyearth.com: nobody arriving there
    // should be looking at a navigation bar for a lost pet service.
    //
    // The rule allows it (docs/APP_MAP.md, 8.2) on one condition, and
    // the condition is checked below: a visible way back out.
    for (const route of ['/geo', '/geo/play', '/geo/room/ABC123', '/geo/script', '/geo/script/play', '/geo/rooms', '/geo/share', '/geo/leaderboard']) {
      expect({ route, immersive: isImmersiveRoute(route) }).toEqual({ route, immersive: true });
    }
    // /geocode is a PET route that starts with /geo. It keeps the bar.
    expect(isImmersiveRoute('/geocode')).toBe(false);
  });

  test('every game page ships a visible way out, which is what buys the takeover', () => {
    const fs = require('fs');
    const path = require('path');
    const root = path.resolve(__dirname, '..');
    const header = fs.readFileSync(path.join(root, 'app/geo/components/GeoHeader.js'), 'utf8');
    const footer = fs.readFileSync(path.join(root, 'app/geo/components/GeoFooter.js'), 'utf8');
    // The game's own bar, on every page that is not a takeover.
    expect(header).toContain('isGameTakeover(pathname)) return null');
    expect(header).toContain('<header');
    // And a link off the game entirely, in the footer.
    expect(footer).toContain('HOME_URL');
    expect(footer).toContain('Made by ReunitePets');
    // The takeovers have their own X instead; the footer stands down.
    // Both read the same answer from site.js, so the header and the
    // footer cannot disagree about which screens own the viewport.
    expect(footer).toContain('isGameTakeover(pathname)) return null');
    expect(footer).toContain("from '@/app/lib/geo/site'");
  });

  test('a build of the game site (NEXT_PUBLIC_SITE=geo) has no pet chrome anywhere', () => {
    const saved = process.env.NEXT_PUBLIC_SITE;
    process.env.NEXT_PUBLIC_SITE = 'geo';
    try {
      jest.isolateModules(() => {
        const chrome = require('@/app/lib/navChrome');
        expect(chrome.isGameSite()).toBe(true);
        for (const route of ['/', '/geo', '/geo/rooms', '/geo/leaderboard', '/geo/play']) {
          expect(chrome.isImmersiveRoute(route)).toBe(true);
          expect(chrome.hidesBottomNav(route)).toBe(true);
        }
      });
    } finally {
      if (saved === undefined) delete process.env.NEXT_PUBLIC_SITE;
      else process.env.NEXT_PUBLIC_SITE = saved;
    }
    // On a pet build the game is still a takeover, because the game is
    // a takeover everywhere now; what a geo build changes is that the
    // pet site's own pages go too.
    expect(isImmersiveRoute('/geo')).toBe(true);
    expect(isImmersiveRoute('/')).toBe(false);
  });

  test('the shelter portal is an immersive takeover; its onboarding is not', () => {
    expect(isImmersiveRoute('/my-shelter')).toBe(true);
    expect(isImmersiveRoute('/my-shelter/animals')).toBe(true);
    // pre-hat shelter surfaces keep the universal chrome
    expect(isImmersiveRoute('/shelter/start')).toBe(false);
    expect(isImmersiveRoute('/shelter/dashboard')).toBe(false);
    expect(isImmersiveRoute('/shelter/claim')).toBe(false);
    expect(isImmersiveRoute('/shelters')).toBe(false);
  });

  test('regular routes always get the top bar - auth pages included', () => {
    for (const route of [
      '/', '/login', '/register', '/forgot-password', '/reset-password',
      '/verify-email', '/lost-and-found', '/pets', '/hub', '/dashboard',
      '/alerts', '/messages', '/simulate', '/report/new', '/join/abc123',
    ]) {
      expect(isImmersiveRoute(route)).toBe(false);
    }
  });

  test('immersive prefixes match whole segments only', () => {
    // '/mission-control' must not swallow a hypothetical sibling route
    expect(isImmersiveRoute('/mission-controller')).toBe(false);
  });

  test('bottom bar yields only to immersive takeovers and wizard flows', () => {
    expect(hidesBottomNav('/mission-control')).toBe(true);
    expect(hidesBottomNav('/report/new')).toBe(true);
    expect(hidesBottomNav('/join/abc123')).toBe(true);
    expect(hidesBottomNav('/pets/ck123/edit')).toBe(true);
    expect(hidesBottomNav('/pets/ck123/medications/new')).toBe(true);
    // ...and nowhere else - auth pages keep the tab bar too
    for (const route of [
      '/', '/login', '/register', '/lost-and-found', '/pets', '/pets/ck123',
      '/hub', '/dashboard', '/alerts', '/messages', '/messages/abc',
    ]) {
      expect(hidesBottomNav(route)).toBe(false);
    }
  });
});

describe('no page ships its own top bar', () => {
  const files = walkChromeFiles(APP_DIR);

  test('found a sane number of page/layout files', () => {
    expect(files.length).toBeGreaterThan(80);
  });

  test.each(files)('%s does not pin a bar to the top edge', (rel) => {
    if (KNOWN_EXCEPTIONS.includes(rel)) return;
    const src = read(rel);
    expect(src).not.toMatch(/sticky top-0/);
    expect(src).not.toMatch(/fixed top-0/);

    // Inline styles count too. /my-alerts shipped a full-width blue bar at
    // position:'sticky', top: 0 for months and this test never saw it,
    // because it only looked for the Tailwind spelling.
    //
    // Sticky only. position:'fixed' with top: 0 is how every modal overlay
    // in this codebase covers the screen, and an overlay is not a bar.
    const inlineStickyTopBar = /position:\s*['"]sticky['"][^}]*?\btop:\s*0\b/s;
    expect(src).not.toMatch(inlineStickyTopBar);
  });

  test('KNOWN_EXCEPTIONS entries still exist and still need the exception', () => {
    for (const rel of KNOWN_EXCEPTIONS) {
      const src = read(rel);
      expect(src).toMatch(/sticky top-0|fixed top-0/);
    }
  });
});

describe('nav components defer to the shared policy', () => {
  const navigation = read('components/Navigation.js');
  const bottomNav = read('components/GlobalBottomNav.js');

  test('the link set is a constant, not a conditional', () => {
    // The bar is UNIVERSAL: one link set for every person on every
    // route. A bar that rearranges itself as you move around reads as
    // broken, so anything person-specific belongs in the account menu.
    // The old hat system (owner/searcher chrome) is deleted; do not
    // reintroduce it or any equivalent.
    expect(navigation).not.toMatch(/useHat/);
    expect(bottomNav).not.toMatch(/useHat/);
    expect(fs.existsSync(path.join(APP_DIR, 'contexts', 'HatContext.js'))).toBe(false);

    // Center links come from one frozen array, rendered by map().
    expect(navigation).toMatch(/const CENTER_LINKS = \[/);
    expect(navigation).toMatch(/CENTER_LINKS\.map\(/);
  });

  test('no center link is gated on session or membership', () => {
    // Grab the desktop link block and assert it holds no conditionals.
    const block = navigation.match(
      /hidden lg:flex items-center gap-1 flex-1 justify-center[\s\S]*?\n            <\/div>/
    );
    expect(block).not.toBeNull();
    expect(block[0]).not.toMatch(/session &&/);
    expect(block[0]).not.toMatch(/!session/);
    expect(block[0]).not.toMatch(/shelterHome/);
    expect(block[0]).not.toMatch(/\?\s*\(/); // no ternary-rendered links
  });

  test('Navigation.js hides only via isImmersiveRoute', () => {
    expect(navigation).toMatch(/isImmersiveRoute\(pathname\)/);
    // No hardcoded hide lists: route literals for hiding are banned
    expect(navigation).not.toMatch(/startsWith\(\s*['"]\/mission-control/);
    expect(navigation).not.toMatch(/startsWith\(\s*['"]\/login/);
    expect(navigation).not.toMatch(/isAuthPage/);
    // The bar renders the same everywhere: exactly one early return
    expect(navigation.match(/return null/g)).toHaveLength(1);
  });

  test('GlobalBottomNav.js hides only via hidesBottomNav', () => {
    expect(bottomNav).toMatch(/hidesBottomNav\(pathname\)/);
    expect(bottomNav).not.toMatch(/startsWith\(\s*['"]\/mission-control/);
    expect(bottomNav).not.toMatch(/isAuthPage/);
    expect(bottomNav.match(/return null/g)).toHaveLength(1);
  });

  test('the Report CTA has no per-route exceptions', () => {
    expect(navigation).not.toMatch(/pathname\s*!==\s*['"]\/['"]/);
  });

  test('root layout mounts both chrome components', () => {
    const layout = read('layout.js');
    expect(layout).toMatch(/<Navigation \/>/);
    expect(layout).toMatch(/<GlobalBottomNav \/>/);
  });

  test('the immersive list stays deliberate - additions need a docs update', () => {
    // If this fails you added a takeover: update docs/APP_MAP.md §8.2 and
    // the IMMERSIVE_DIRS list above, then extend this expectation.
    //
    // The game's own takeovers are asserted THROUGH its constant rather
    // than copied here (docs/PROBABLY_EARTH_SPLIT.md, phase 2.2): the pet
    // site must not carry a second copy of the game's route map that can
    // drift from it. The pet site's own three are still spelled out,
    // because those are the ones this rule exists to hold still.
    const { IMMERSIVE_GAME_ROUTES } = require('@/app/lib/geo/site');
    expect(IMMERSIVE_ROUTES.filter((route) => !IMMERSIVE_GAME_ROUTES.includes(route))).toEqual([
      '/mission-control',
      '/my-shelter',
      '/rasuwa',
    ]);
    expect(IMMERSIVE_ROUTES).toEqual(['/mission-control', '/my-shelter', '/rasuwa', ...IMMERSIVE_GAME_ROUTES]);
    // A takeover that is one view of a page is listed apart, matched against the whole address so the page it
    // is a view of keeps the bar. There is one: a pet's search view. Its page file draws no chrome of its own,
    // so it is not in IMMERSIVE_DIRS and stays under the checks below.
    expect(IMMERSIVE_VIEWS.map(String)).toEqual([String(/^\/cases\/[^/]+\/search$/)]);
  });
});

describe("the one strip under the bar: a guest owner's way back to their search (founder, 2026-11-17)", () => {
  const { renderToStaticMarkup } = require('react-dom/server');
  const { stripWords, stripHref, mayChangeOn, onOwnPage } = require('@/app/lib/ownerStrip');
  const { OwnerSearchStripView } = require('@/app/components/OwnerSearchStrip');
  const strip = read('components/OwnerSearchStrip.js');
  const layout = read('layout.js');
  const navigation = read('components/Navigation.js');
  const bottomNav = read('components/GlobalBottomNav.js');
  const HOUR = 3600000;
  const NOW = new Date('2026-11-17T18:00:00Z').getTime();

  test('the root layout mounts it once, right after the bar and before the page, outside the bar', () => {
    // A JSX comment may sit between them; nothing else may.
    const comment = '(?:\\{\\/\\*[\\s\\S]*?\\*\\/\\}\\s*)?';
    expect(layout).toMatch(new RegExp(`<Navigation \\/>\\s*${comment}<OwnerSearchStrip \\/>\\s*${comment}<main>`));
    expect(layout.match(/<OwnerSearchStrip\b/g)).toHaveLength(1);
    expect(layout).toMatch(/import OwnerSearchStrip from '\.\/components\/OwnerSearchStrip';/);
  });

  test('the bar and the tab bar do not know it exists: they stay frozen', () => {
    for (const src of [navigation, bottomNav]) {
      expect(src).not.toMatch(/OwnerSearchStrip|ownerStrip|open-search|ownerKey|rp_owner_|rp_made_/);
    }
  });

  test('it hides via isImmersiveRoute and on the page it links to, with no route list of its own, and never pins itself to the top', () => {
    expect(strip).toMatch(/isImmersiveRoute\(pathname\)/);
    expect(strip).toMatch(/onOwnPage\(pathname, open\)/);
    expect(strip).not.toMatch(/['"`]\/(mission-control|my-shelter|rasuwa|geo|report|login|cases)\b/);
    // It scrolls with the page, so subtabs at `sticky top-16` still sit right under the bar.
    const classes = strip.match(/className="[^"]*"/g) || [];
    expect(classes.length).toBeGreaterThan(0);
    for (const c of classes) expect(c).not.toMatch(/\b(sticky|fixed|absolute)\b/);
    expect(strip).not.toMatch(/position:\s*['"](sticky|fixed)/);
  });

  test("it is drawn only from the server's answer for this browser's own key, and only to someone signed out", () => {
    // One question, to the route that reads this browser's own HttpOnly key cookie and nothing else.
    expect(strip.match(/fetch\(/g)).toHaveLength(1);
    expect(strip).toMatch(/fetch\('\/api\/owner\/open-search', \{ cache: 'no-store' \}\)/);
    // Nothing kept in the browser, and no cookie read by script.
    expect(strip).not.toMatch(/document\.cookie|localStorage|sessionStorage/);
    // Signed in, or not known yet: nothing drawn and nothing asked. Nor is it drawn on the page it would open.
    expect(strip).toMatch(/if \(status !== 'unauthenticated' \|\| isImmersiveRoute\(pathname\) \|\| onOwnPage\(pathname, open\)\) return null;/);
    expect(strip).toMatch(/if \(status !== 'unauthenticated'\) \{[\s\S]*?setOpen\(null\);\s*return;/);
  });

  test('its words come from the answer alone: no answer, no strip', () => {
    for (const open of [null, undefined, {}, { open: null }, { petName: 'Rufus' }, { caseNumber: '' }, { caseNumber: 7 }]) {
      expect(stripWords(open, NOW)).toBeNull();
    }
    const threeDays = new Date(NOW - 3 * 24 * HOUR - 5 * HOUR).toISOString();
    expect(stripWords({ caseNumber: 'AUS-2026-0007', petName: ' Rufus ', lostAt: threeDays }, NOW)).toEqual({
      name: "Rufus's search",
      status: 'Missing 3 days',
      // Their search is run from the pet's own page (founder, 2026-12-28: "Pet page links").
      href: '/cases/AUS-2026-0007',
    });
    expect(stripWords({ caseNumber: 'AUS-1', petName: 'Mia', lostAt: new Date(NOW - 5 * HOUR).toISOString() }, NOW).status).toBe('Missing 5 hours');
    // The strip and the pet's own page say the same time, from the same function.
    const { caseTimeline } = require('@/app/lib/caseLabels');
    for (const ago of [20 * 60000, 100 * 60000, 23 * HOUR, 26 * HOUR, 40 * 24 * HOUR]) {
      const lastSeenAt = new Date(NOW - ago);
      expect(stripWords({ caseNumber: 'AUS-1', petName: 'Mia', lostAt: lastSeenAt.toISOString() }, NOW).status).toBe(caseTimeline({ reportType: 'LOST', status: 'ACTIVE', lastSeenAt }, NOW));
    }
    // No name, no date: still the way back, in plain words.
    expect(stripWords({ caseNumber: 'AUS-1', petName: '', lostAt: null }, NOW)).toEqual({ name: "Your pet's search", status: '', href: '/cases/AUS-1' });
    expect(stripHref('A&B 1')).toBe('/cases/A%26B%201');
    // It never goes to the search screen: the strip is only ever an open lost search, which the pet's page runs.
    expect(read('lib/ownerStrip.js')).not.toMatch(/mission-control\?mission=/);
  });

  test('it asks again only after the report form, the search screen or the pet\'s own page, where a search is made or closed', () => {
    for (const p of ['/report/new', '/report/found', '/mission-control', '/mission-control/x']) expect(mayChangeOn(p)).toBe(true);
    for (const p of ['/', '/lost-and-found', '/cases/AUS-1', '/reports', '/mission-controller', '', null]) expect(mayChangeOn(p)).toBe(false);
    // The pet's own page is known from the answer, not from a list of routes: it is the page the strip goes to.
    const open = { caseNumber: 'AUS-1', petName: 'Mia' };
    expect(onOwnPage('/cases/AUS-1', open)).toBe(true);
    for (const p of ['/cases/AUS-2', '/cases/AUS-1/flyer', '/cases', '/', '', null]) expect(onOwnPage(p, open)).toBe(false);
    for (const none of [null, undefined, {}, { caseNumber: '' }, { caseNumber: 7 }]) expect(onOwnPage('/cases/AUS-1', none)).toBe(false);
    expect(strip).toMatch(/if \(mayChangeOn\(pathname\) \|\| \(from !== pathname && onOwnPage\(from, known\.current\)\)\) stale\.current = true;/);
  });

  test('it is one slim line: 44px to tap, 16px type, one link to the search and nothing else', () => {
    const words = stripWords({ caseNumber: 'AUS-2026-0007', petName: 'Rufus', lostAt: new Date(NOW - 3 * 24 * HOUR).toISOString() }, NOW);
    const html = renderToStaticMarkup(<OwnerSearchStripView words={words} />);
    expect(html).toContain('href="/cases/AUS-2026-0007"');
    expect(html).toContain('Rufus&#x27;s search');
    expect(html).toContain('Missing 3 days');
    expect(html).toMatch(/\bh-11\b/); // 44px, with a 1px rule under it
    expect(html).toMatch(/\btext-base\b/);
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).not.toMatch(/<button|\bsticky\b|\bfixed\b|\bh-1[2-9]\b|\bpy-/);
    expect(renderToStaticMarkup(<OwnerSearchStripView words={null} />)).toBe('');
    // No em dashes in frontend source.
    expect(strip).not.toContain('—');
    expect(read('lib/ownerStrip.js')).not.toContain('—');
  });
});
