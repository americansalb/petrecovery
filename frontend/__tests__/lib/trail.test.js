/**
 * What a search counts as work that helps: an area searched and its
 * debrief (app/lib/trail.js). The screens that showed these as paw prints
 * were deleted on 2026-12-23; the counting stays, and so do its limits:
 * nothing for speed, for the answer given in a debrief, or for going near
 * the animal, and no board of who has the most.
 */
import fs from 'fs';
import path from 'path';
import { PAWS, RANKS, pawsFor, rankOf, nextRank, trailOf, freshAreas, FRESH_HOURS } from '@/app/lib/trail';

// The server's half of the rule (app/lib/searchZones.js, pawsForSearch) is pure; what it is kept beside is not read here.
jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: {} }));
jest.mock('@/app/lib/searchBoard', () => ({ __esModule: true, ensureGrid: jest.fn() }));

const read = (file) => fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
const NOW = new Date('2026-11-13T18:00:00Z').getTime();
const ago = (hours) => new Date(NOW - hours * 3600000).toISOString();

describe('paw prints', () => {
  test('an area searched leaves three, and the debrief on it one more', () => {
    expect(PAWS).toEqual({ SEARCH: 3, DEBRIEF: 1 });
    expect(pawsFor({ searches: 2, debriefs: 1 })).toBe(7);
    expect(pawsFor()).toBe(0);
  });

  test('they are counted from the record of searches, the team\'s and the reader\'s own', () => {
    const finished = [
      { outcome: 'SEARCHED', searcherId: 'dana', covered: 'ALL' },
      { outcome: 'SEARCHED', searcherId: 'dana', covered: null },
      { outcome: 'SEARCHED', searcherId: 'sam', covered: 'PART' },
      { outcome: 'MARKED', searcherId: 'm:owner', covered: null },
    ];
    expect(trailOf(finished, 'dana')).toEqual({ paws: 11, helpers: 2, mine: { searches: 2, debriefs: 1, paws: 7, rank: 'Scout' } });
    expect(trailOf(finished, null)).toEqual({ paws: 11, helpers: 2, mine: null });
    expect(trailOf([], 'dana')).toEqual({ paws: 0, helpers: 0, mine: { searches: 0, debriefs: 0, paws: 0, rank: '' } });
  });

  test('saying "all of it" earns no more than saying "part of it": a reward for the answer would buy the answer', () => {
    const one = (covered) => trailOf([{ outcome: 'SEARCHED', searcherId: 'dana', covered }], 'dana').mine.paws;
    expect(one('ALL')).toBe(one('PART'));
    expect(one('ALL')).toBe(one('MOST'));
  });

  test('ground put down from the desk leaves none', () => {
    expect(trailOf([{ outcome: 'MARKED', searcherId: 'm:owner', covered: null }], 'm:owner').paws).toBe(0);
  });

  test('nothing for speed: a search far shorter than the area takes leaves none, and nor does a debrief on it', () => {
    // "I searched it" fourteen seconds after taking an area, then "All of it": the server marks it short.
    const tapped = { outcome: 'SEARCHED', searcherId: 'dana', covered: 'ALL', short: true };
    expect(trailOf([tapped], 'dana')).toEqual({ paws: 0, helpers: 0, mine: { searches: 0, debriefs: 0, paws: 0, rank: '' } });
    // Tapping it over and over is no faster way up the ranks than one real search.
    expect(trailOf([tapped, tapped, tapped, tapped, tapped], 'dana').mine.paws).toBe(0);
    expect(trailOf([tapped, { outcome: 'SEARCHED', searcherId: 'dana', covered: 'PART' }], 'dana').mine).toEqual({ searches: 1, debriefs: 1, paws: 4, rank: 'Scout' });
  });

  test('which search is short is decided on the server from its time, by the same line the record draws: a third of what the area takes', () => {
    const { pawsForSearch } = require('@/app/lib/searchZones');
    const { isShortSearch, SHORT_SHARE } = require('@/app/lib/searchCircle');
    expect(SHORT_SHARE).toBeCloseTo(1 / 3, 5);
    // Fourteen seconds, fourteen minutes, twenty minutes, and a time not known, on an area that takes 45.
    expect(pawsForSearch(0.2, 45)).toBe(0);
    expect(pawsForSearch(14, 45)).toBe(0);
    expect(pawsForSearch(20, 45)).toBe(PAWS.SEARCH);
    expect(pawsForSearch(null, 45)).toBe(PAWS.SEARCH);
    // Never more for being slow: the full prints from a third of the time on, and no more however long.
    expect(pawsForSearch(45, 45)).toBe(pawsForSearch(20, 45));
    expect(pawsForSearch(130, 45)).toBe(pawsForSearch(20, 45));
    expect(isShortSearch({ minutes: 9 }, { minutes: 45 })).toBe(true);
    expect(isShortSearch({ minutes: null }, { minutes: 45 })).toBe(false);
    const zones = read('app/lib/searchZones.js');
    expect(zones).toMatch(/short: v\.outcome === 'SEARCHED' && pawsForSearch\(minutesSpent\(v\.startedAt, v\.endedAt, takes\.get\(v\.zoneId\)\), takes\.get\(v\.zoneId\)\) === 0/);
  });

  test('ranks: Scout from the first print, Tracker at 8, Trail lead at 20', () => {
    expect(RANKS.map((r) => r.name)).toEqual(['Trail lead', 'Tracker', 'Scout']);
    expect(rankOf(0)).toBe('');
    expect(rankOf(1)).toBe('Scout');
    expect(rankOf(8)).toBe('Tracker');
    expect(rankOf(20)).toBe('Trail lead');
    expect(nextRank(3)).toEqual({ name: 'Tracker', need: 5 });
    expect(nextRank(0)).toEqual({ name: 'Scout', need: 1 });
    expect(nextRank(25)).toBeNull();
  });
});

describe('the goal everyone shares', () => {
  test('how many of the search\'s own areas were searched in the last twelve hours or are being searched now', () => {
    const areas = [
      { ring: 0, status: 'SEARCHED', searchedAt: ago(2) },
      { ring: 1, status: 'SEARCHED', searchedAt: ago(13) },
      { ring: 1, status: 'IN_PROGRESS', searchedAt: null },
      { ring: 1, status: 'UNSEARCHED', searchedAt: null },
      { ring: 3, status: 'SEARCHED', searchedAt: ago(1) },
    ];
    expect(FRESH_HOURS).toBe(12);
    expect(freshAreas(areas, NOW)).toEqual({ fresh: 2, total: 4 });
    expect(freshAreas([], NOW)).toEqual({ fresh: 0, total: 0 });
  });

  test('ground the search has moved on from is not counted: the count is of the ground drawn round where the pet was last seen', () => {
    const areas = [
      { ring: 1, status: 'SEARCHED', searchedAt: ago(2) },
      { ring: 1, status: 'UNSEARCHED', searchedAt: null },
      { ring: 1, earlier: true, status: 'SEARCHED', searchedAt: ago(3) },
      { ring: 1, earlier: true, status: 'IN_PROGRESS', searchedAt: null },
    ];
    expect(freshAreas(areas, NOW)).toEqual({ fresh: 1, total: 2 });
  });
});

describe('what the game never pays for', () => {
  const trail = read('app/lib/trail.js');

  test('nothing for speed, for how many in an hour, or for going near the animal', () => {
    const code = trail.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code).not.toMatch(/minutes|startedAt|endedAt|perHour|speed|fast|sighting|approach|caught/i);
  });

  test('no board of who has the most: the count everyone sees is the team\'s', () => {
    for (const source of [trail.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')]) {
      expect(source).not.toMatch(/leaderboard|ranking of|top helpers|#1\b|first place|beat /i);
    }
    expect(read('app/lib/searchZones.js')).toMatch(/trail: trailOf\(searches, viewer\),/);
    // What is sent is counts. Nobody's name or id goes with them.
    expect(read('app/api/mission/[missionId]/board/route.js')).toMatch(/trail: read\.trail \|\| null,/);
  });
});
