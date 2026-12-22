/**
 * The search plays like a game for the people helping.
 *
 * Founder, 2026-12-22: "I think my main issue right now is that it doesn't
 * feel like a video game. It feels like boring software. But I want people
 * to be like feeling like they're LARPing search and rescue operations,
 * which they are. They're literally doing that. So I want people to feel
 * that, you know, and that will encourage people to want to play."
 *
 * So a helper's phone keeps the state of play on the screen: a strip of
 * readouts under the top bar, the areas named on the map and picked by a
 * tap, a clock that runs while they are on their area, the area coming up
 * green when they say it is searched, and a rank's badge with a bar to the
 * next. What the game pays for is unchanged and stays in app/lib/trail.js
 * (__tests__/lib/trail.test.js); these are the rules of what is shown.
 */
import fs from 'fs';
import path from 'path';
import { RANKS, rankStripes, rankProgress } from '@/app/lib/trail';
import { missingWords, clockWords, hudOf, tileNote, groundNews } from '@/app/mission-control/lib/hud';
import { BUZZ, buzz } from '@/app/mission-control/lib/feel';

const read = (file) => fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
const code = (source) => source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const NOW = new Date('2026-12-22T22:00:00Z').getTime();
const ago = (minutes) => new Date(NOW - minutes * 60000).toISOString();

describe('the readouts', () => {
  test('how long the pet has been missing: to the minute for the first day, to the hour after', () => {
    expect(missingWords(ago(0), NOW)).toBe('1 min');
    expect(missingWords(ago(42), NOW)).toBe('42 min');
    expect(missingWords(ago(60), NOW)).toBe('1 h 0 min');
    expect(missingWords(ago(20 * 60 + 14), NOW)).toBe('20 h 14 min');
    expect(missingWords(ago(3 * 1440 + 4 * 60 + 30), NOW)).toBe('3 d 4 h');
    // A search that does not know when the pet was lost shows no clock, never a made-up one.
    expect(missingWords(null, NOW)).toBe('');
    expect(missingWords('not a date', NOW)).toBe('');
    // A time ahead of this phone's clock is no time at all, not a negative one.
    expect(missingWords(new Date(NOW + 60000).toISOString(), NOW)).toBe('1 min');
  });

  test('the figures are the ones the screen already says in words', () => {
    const areas = [
      { id: 'n', ring: 1, status: 'SEARCHED', searchCount: 1, searchedAt: ago(120), history: [{ at: ago(120), minutes: 40, covered: 'ALL' }], minutes: 45 },
      { id: 'e', ring: 1, status: 'IN_PROGRESS', searchCount: 0, on: 1, minutes: 45 },
      { id: 's', ring: 1, status: 'UNSEARCHED', searchCount: 0, minutes: 45 },
      // The circle round a sighting is not one of the search's own areas.
      { id: 'seen', ring: 3, status: 'IN_PROGRESS', searchCount: 0, on: 1, minutes: 30 },
    ];
    const picture = { lastSeen: { at: ago(75) }, looking: { helpers: 2 } };
    const hud = hudOf({ picture, items: areas, trail: { paws: 11, helpers: 3, mine: { paws: 4, rank: 'Scout' } }, now: NOW });
    expect(hud.missing).toBe('1 h 15 min');
    expect(hud.out).toBe(2);
    // The goal everyone shares, as app/lib/trail.js counts it: searched in the last twelve hours, or being searched now.
    expect({ fresh: hud.fresh, total: hud.total }).toEqual({ fresh: 2, total: 3 });
    expect(hud.mine).toMatchObject({ paws: 4, name: 'Scout', stripes: 1, next: { name: 'Tracker', need: 4 } });
  });

  test('someone who has not joined has no prints to show, and nobody is counted below nought', () => {
    const hud = hudOf({ picture: { lastSeen: {}, looking: { helpers: -1 } }, items: [], trail: { paws: 0, helpers: 0, mine: null }, now: NOW });
    expect(hud).toEqual({ missing: '', out: 0, fresh: 0, total: 0, mine: null });
    expect(hudOf().mine).toBeNull();
    // Joined, and no area searched yet: nought prints, and no rank named.
    expect(hudOf({ trail: { mine: { paws: 0 } }, now: NOW }).mine).toMatchObject({ paws: 0, name: '', stripes: 0 });
  });

  test('nothing in them is an estimate, a share out of a hundred, or a likelihood', () => {
    const lib = code(read('app/mission-control/lib/hud.js'));
    expect(lib).not.toMatch(/searchStrength|percent|probab|likel|chance/i);
    // The strip writes counts and times. (The one "%" in its file is the width of the bar to the next rank.)
    const strip = read('app/mission-control/components/Hud.js');
    const shown = strip.slice(strip.indexOf('export default function Hud('), strip.indexOf('export function OnGround('));
    expect(shown).not.toMatch(/%|percent|probab|likel/i);
    expect(shown).toMatch(/\{fresh\} of \{total\}/);
  });
});

describe('a rank is a badge with a bar to the next one', () => {
  test('one stripe for Scout, two for Tracker, three for Trail lead, none before the first print', () => {
    expect([0, 1, 7, 8, 19, 20, 500].map(rankStripes)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect(RANKS).toHaveLength(3);
  });

  test('the bar runs from the rank held to the next, and is full at the top', () => {
    expect(rankProgress(0)).toEqual({ name: '', stripes: 0, next: { name: 'Scout', need: 1 }, share: 0 });
    expect(rankProgress(1)).toMatchObject({ name: 'Scout', stripes: 1, next: { name: 'Tracker', need: 7 }, share: 0 });
    expect(rankProgress(4).share).toBeCloseTo(3 / 7);
    expect(rankProgress(8)).toMatchObject({ name: 'Tracker', stripes: 2, next: { name: 'Trail lead', need: 12 }, share: 0 });
    expect(rankProgress(14).share).toBeCloseTo(0.5);
    expect(rankProgress(20)).toEqual({ name: 'Trail lead', stripes: 3, next: null, share: 1 });
    expect(rankProgress(-3).share).toBe(0);
  });

  test('a rank is one person\'s on one pet\'s search, set beside nobody else\'s', () => {
    for (const file of ['app/mission-control/components/Hud.js', 'app/mission-control/lib/hud.js', 'app/mission-control/components/Sarama.js']) {
      expect(read(file)).not.toMatch(/leaderboard|ranking of|top helpers|#1\b|first place|beat /i);
    }
    // What the board sends is counts: the team's, and the reader's own.
    expect(read('app/lib/searchZones.js')).toMatch(/trail: trailOf\(searches, viewer\),/);
  });

  test('a new rank is said once, on the card that says thank you, from the rank they held before that search', () => {
    const helper = read('app/mission-control/steps/Helper.js');
    const shell = read('app/mission-control/SearchScreen.js');
    expect(helper).toMatch(/const promoted = Boolean\(cheer && rankBefore != null && trail\?\.mine\?\.rank && trail\.mine\.rank !== rankBefore\);/);
    expect(helper).toMatch(/New rank: <span className="text-flash-300">\{trail\.mine\.rank\}<\/span>/);
    expect(shell).toMatch(/const before = search\.trail\?\.mine \? search\.trail\.mine\.rank \|\| '' : null;\s*const result = await search\.act\(unit, mineRaw\.id, 'searched'\);/);
    expect(shell).toMatch(/setRankBefore\(before\);/);
    // A search far shorter than the area takes left no prints, and is not cheered: `cheer` is false for it.
    expect(helper).toMatch(/const cheer = Boolean\(done && ground && donePaws > 0\);/);
  });
});

describe('the clock of someone on their area', () => {
  test('it counts up, by the second, and never below nought', () => {
    expect(clockWords(0)).toBe('0:00');
    expect(clockWords(7000)).toBe('0:07');
    expect(clockWords(12 * 60000 + 4000)).toBe('12:04');
    expect(clockWords(62 * 60000 + 33000)).toBe('1:02:33');
    expect(clockWords(-5000)).toBe('0:00');
    expect(clockWords(undefined)).toBe('0:00');
  });

  test('it starts from when the board says this person started, which the board sends to them alone', () => {
    const zones = read('app/lib/searchZones.js');
    expect(zones).toMatch(/\.\.\.\(mine \? \{ mineSince: on\.find\(\(v\) => v\.searcherId === viewer\)\?\.startedAt \|\| null \} : \{\}\),/);
    const helper = read('app/mission-control/steps/Helper.js');
    expect(helper).toMatch(/\{!desk && <OnGround since=\{mine\.mineSince\} className="mb-2" \/>\}/);
    // On the card of their own area, and nowhere else.
    expect(helper.match(/<OnGround\b/g)).toHaveLength(1);
  });

  test('nothing counts down, nothing says how long is left, and the game pays nothing for the figure', () => {
    const clock = read('app/mission-control/components/Hud.js');
    const part = code(clock.slice(clock.indexOf('export function OnGround(')));
    expect(part).not.toMatch(/remaining|countdown|left\b|hurry|faster|quick/i);
    expect(part).toMatch(/clockWords\(now - from\)/);
    // The game's own rules read no clock at all (app/lib/trail.js), and nothing of the clock is sent anywhere.
    expect(code(read('app/lib/trail.js'))).not.toMatch(/minutes|startedAt|endedAt|perHour|speed|fast/i);
    expect(part).not.toMatch(/fetch\(|search\.|onChange|onTick/);
  });
});

describe('the areas on a helper\'s map', () => {
  const area = (over = {}) => ({ id: 'a', ring: 1, name: 'North side', status: 'UNSEARCHED', searchCount: 0, on: 0, ...over });

  test('under its name: how many are on it, how long ago it was searched, or that it has not been', () => {
    expect(tileNote(area())).toBe('Not searched');
    expect(tileNote(area({ status: 'IN_PROGRESS', on: 1 }))).toBe('1 searching');
    expect(tileNote(area({ status: 'IN_PROGRESS', on: 3, searchCount: 2 }))).toBe('3 searching');
    expect(tileNote(area({ status: 'SEARCHED', searchCount: 1 }), '2 h ago')).toBe('2 h ago');
    // Never a bare "searched" (founder, 2026-11-13): with no time to give, it says nothing.
    expect(tileNote(area({ status: 'SEARCHED', searchCount: 1 }))).toBe('');
    expect(tileNote(null)).toBe('');
  });

  test('what moves is on the phone of someone helping only: the dots round ground someone is on, and an area this person just searched', () => {
    const map = read('app/mission-control/components/SearchMap.js');
    expect(map).toMatch(/const moves = !play \|\| desk \? '' : area\.won \? 'mc-area-won' : busy && !lit \? 'mc-area-live' : '';/);
    // `play` is on where the strip is: a search of areas that is open, a phone, and not the person whose pet it is.
    expect(read('app/mission-control/SearchScreen.js')).toMatch(/play=\{Boolean\(hud\)\}/);
    expect(map).toMatch(/\.\.\.\(moves \? \{ className: moves \} : \{\}\), interactive: desk \|\| choose \}\)\.addTo\(layers\);/);
    // The desk is a control room, and its map is handed nothing that moves.
    expect(read('app/mission-control/desktop/Command.js')).not.toMatch(/\bwon:|mc-area-won|mc-area-live|<Hud\b|OnGround|Stripes/);
  });

  test('the area someone just searched comes up green on the map before the card opens over it', () => {
    const shell = read('app/mission-control/SearchScreen.js');
    expect(shell).toMatch(/const WON_SHOWS_MS = 1600;/);
    expect(shell).toMatch(/setWonId\(unit === 'area' \? mineRaw\.id : null\);/);
    expect(shell).toMatch(/won: i\.id === wonId,/);
    // At once for anyone who asked their device for less motion.
    expect(shell).toMatch(/const timer = setTimeout\(\(\) => setSheetOpen\(true\), still \? 0 : WON_SHOWS_MS\);/);
    expect(shell).toMatch(/const still = typeof window !== 'undefined' && window\.matchMedia\?\.\('\(prefers-reduced-motion: reduce\)'\)\.matches;/);
  });

  test('a helper on no area sees the circle, with a sighting in it only when it is within the hour or near', () => {
    const shell = read('app/mission-control/SearchScreen.js');
    expect(shell).toMatch(/const SIGHTING_ON_BOARD_RADII = 2;/);
    expect(shell).toMatch(/if \(board\) return \[\.\.\.edge, \.\.\.\(hot \? \[\[hot\.lat, hot\.lng\]\] : \[\]\), \.\.\.mapSightings\.filter\(\(s\) => distanceMeters\(middle, s\) <= search\.circle\.radius \* SIGHTING_ON_BOARD_RADII\)/);
    // The owner's phone and the desk are not shown the areas this way.
    expect(code(shell)).toMatch(/const board = ground && !desk && !isOwner && !mineRaw && \(view === 'main' \|\| view === 'choose'\);/);
  });
});

describe('what other people just did is said for a moment', () => {
  const area = (id, over = {}) => ({ id, ring: 1, name: `${id} side`, status: 'UNSEARCHED', searchCount: 0, searchedAt: null, on: 0, mine: false, ...over });
  const name = (a) => `the ${a.name}`;

  test('someone started an area, or an area was searched', () => {
    const before = [area('north'), area('south'), area('east', { status: 'IN_PROGRESS', on: 1 })];
    const after = [area('north', { status: 'IN_PROGRESS', on: 1 }), area('south', { status: 'SEARCHED', searchCount: 1, searchedAt: ago(0) }), area('east', { status: 'IN_PROGRESS', on: 1 })];
    expect(groundNews(before, after, { name })).toEqual(['Someone started the north side.', 'Someone just searched the south side.']);
    // Nothing changed, or nothing to compare with: nothing is said.
    expect(groundNews(before, before, { name })).toEqual([]);
    expect(groundNews([], after, { name })).toEqual([]);
    expect(groundNews(null, null)).toEqual([]);
  });

  test('never the reader\'s own doing, never a sighting\'s circle, and nobody is named', () => {
    const before = [area('north'), area('south', { mine: true, status: 'IN_PROGRESS', on: 1 }), area('seen', { ring: 3 }), area('west', { status: 'IN_PROGRESS', on: 1 })];
    const after = [area('north', { mine: true, status: 'IN_PROGRESS', on: 1 }), area('south', { status: 'SEARCHED', searchCount: 1, searchedAt: ago(0) }), area('seen', { ring: 3, status: 'IN_PROGRESS', on: 1 }), area('west', { status: 'SEARCHED', searchCount: 1, searchedAt: ago(0), who: [{ name: 'Dana' }] })];
    // West was searched by someone else; an area the reader just acted on is skipped by its id too.
    expect(groundNews(before, after, { name })).toEqual(['Someone just searched the west side.']);
    expect(groundNews(before, after, { name, skip: ['west'] })).toEqual([]);
    expect(code(read('app/mission-control/lib/hud.js'))).not.toMatch(/\.who\b|searchedByName|claimedByName/);
  });

  test('only on the phone of someone helping', () => {
    const shell = read('app/mission-control/SearchScreen.js');
    expect(shell).toMatch(/if \(!before \|\| before === items \|\| !ground \|\| desk \|\| isOwner\) return;\s*const \[line\] = groundNews\(before, items, \{ name: areaName, skip: \[doneId, wonId\]\.filter\(Boolean\) \}\);\s*if \(line\) say\(line\);/);
  });
});

describe('where the game is, and where it is not', () => {
  const shell = read('app/mission-control/SearchScreen.js');

  test('the strip is on the phone of someone helping on a search of areas, and not on the owner\'s or the desk', () => {
    expect(shell).toMatch(/\(picture\?\.open && ground && !desk && !isOwner \? hudOf\(\{ picture, items, trail: search\.trail, now \}\) : null\)/);
    expect(shell.match(/<Hud\b/g)).toHaveLength(1);
    expect(shell).toMatch(/<TopBar picture=\{picture\} line=\{line\} backHref=\{petHref\} onPhoto=\{\(\) => setPhoto\(true\)\} \/>\s*<Hud hud=\{hud\} \/>/);
    // To the person running the search nothing cheers: their pet is missing.
    const owner = read('app/mission-control/steps/Owner.js');
    expect(owner).not.toMatch(/<Hud\b|OnGround|Stripes|RankBar|New rank|mc-rise/);
    for (const file of fs.readdirSync(path.join(__dirname, '..', '..', 'app/mission-control/desktop'))) {
      expect(read(`app/mission-control/desktop/${file}`)).not.toMatch(/components\/Hud|lib\/feel|OnGround|RankBar/);
    }
  });

  test('the strip is the site\'s own navy, with white and the yellow of its one button', () => {
    const strip = read('app/mission-control/components/Hud.js');
    expect(strip).toMatch(/className=\{`shrink-0 bg-midnight-900 \$\{className\}`\}/);
    // No salmon, coral or orange-red anywhere in it (founder, 2026-12-22: "that is a disgusting color").
    expect(strip).not.toMatch(/orange|coral|salmon|rose-|red-|#ff5a4d|#ea580c/i);
    // Its words read on the navy: slate-300 and white on midnight-900 are far past 4.5 to 1.
    const lum = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    expect(contrast('#cbd5e1', '#0f172a')).toBeGreaterThanOrEqual(7);
    expect(contrast('#fde047', '#0f172a')).toBeGreaterThanOrEqual(7);
    expect(strip).toMatch(/text-slate-300/);
  });

  test('each readout has its name in words over it', () => {
    const strip = read('app/mission-control/components/Hud.js');
    for (const label of ['Missing', 'Out now', 'Map green']) expect(strip).toMatch(new RegExp(`<Cell label="${label}"`));
    expect(strip).toMatch(/<Cell label=\{mine\.name \|\| 'Paw prints'\} narrow=\{false\}>/);
    // No word of the strip is cut: a name and its figure stay on one line each, and on a phone under 360 wide the
    // reader's own cell is left off, since their cards carry their rank and prints.
    expect(strip).toMatch(/<dt className="whitespace-nowrap /);
    expect(strip).toMatch(/\$\{narrow \? 'flex' : 'hidden min-\[360px\]:flex'\}/);
    expect(strip).not.toMatch(/truncate|text-ellipsis|line-clamp/);
    expect(strip).toMatch(/role="group" aria-label="The search right now"/);
  });

  test('what moves holds still for anyone who asked their device for less motion, and so does the buzz', () => {
    const css = read('app/globals.css');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.mc-live, path\.mc-area-live, path\.mc-area-won, \.mc-bar, \.mc-rise \{ animation: none; \}\s*\.mc-bar, \.mc-seg \{ transition: none; \}/);
    const feel = read('app/mission-control/lib/feel.js');
    expect(feel).toMatch(/window\.matchMedia\?\.\('\(prefers-reduced-motion: reduce\)'\)\.matches\) return;/);
    expect(BUZZ).toEqual({ PICK: 8, START: [14, 50, 14], SEARCHED: [18, 60, 28] });
  });

  test('the buzz is a fraction of a second, only where a phone can, and nothing depends on it', () => {
    const calls = [];
    const before = global.navigator;
    Object.defineProperty(global, 'navigator', { value: { vibrate: (pattern) => calls.push(pattern) }, configurable: true });
    try {
      buzz(BUZZ.SEARCHED);
      expect(calls).toEqual([[18, 60, 28]]);
      // A phone that throws, or has no such thing, changes nothing.
      Object.defineProperty(global, 'navigator', { value: { vibrate: () => { throw new Error('no'); } }, configurable: true });
      expect(() => buzz()).not.toThrow();
      Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
      expect(() => buzz()).not.toThrow();
    } finally {
      Object.defineProperty(global, 'navigator', { value: before, configurable: true });
    }
    for (const pattern of Object.values(BUZZ)) expect([].concat(pattern).reduce((sum, ms) => sum + ms, 0)).toBeLessThan(200);
  });

  test('no em dashes in the new files', () => {
    for (const file of ['app/mission-control/components/Hud.js', 'app/mission-control/lib/hud.js', 'app/mission-control/lib/feel.js']) {
      expect(read(file)).not.toMatch(/\u2014/);
    }
  });
});
