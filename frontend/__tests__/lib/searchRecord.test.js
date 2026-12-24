/**
 * The record of a search of an area, and what it is still worth.
 *
 * Founder, 2026-11-13, on the live desk: "You can mark an area as searched
 * but never know when it was searched etc? does it not fade over time?"
 * and "A real search and rescue team would find this superficial and
 * comical". What a search manager asks of every search of every area is
 * when, by whom, for how long, how much of it was covered and what could
 * not be reached, and a search of ground a pet can walk back onto does not
 * stay good.
 */
import fs from 'fs';
import path from 'path';
import { agoShort, areaStatus, isFaded, searchLog, searchStrength, FADE_HOURS, OWN_DECISION } from '@/app/lib/searchRecord';
import { freshAreas, FRESH_HOURS } from '@/app/lib/trail';

const read = (file) => fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
const NOW = new Date('2026-11-13T18:00:00Z').getTime();
const ago = (hours) => new Date(NOW - hours * 3600000).toISOString();
const area = (history, more = {}) => ({ id: 'z', key: 'north', ring: 1, name: 'North side', minutes: 45, status: 'SEARCHED', searchCount: history.length, searchedAt: history[0]?.at || null, history, ...more });
const full = (hours, more = {}) => ({ at: ago(hours), marked: false, minutes: 40, covered: 'ALL', ...more });

describe('how long ago, short enough for the map', () => {
  test('minutes, hours, yesterday, days', () => {
    expect(agoShort(ago(0.01), NOW)).toBe('just now');
    expect(agoShort(ago(0.2), NOW)).toBe('12 min ago');
    expect(agoShort(ago(3), NOW)).toBe('3 h ago');
    expect(agoShort(ago(30), NOW)).toBe('yesterday');
    expect(agoShort(ago(50), NOW)).toBe('2 days ago');
    expect(agoShort(null, NOW)).toBe('');
  });

  test('an area is never said bare: who is on it, when it was last searched, or that it has not been', () => {
    expect(areaStatus(area([full(3)]), NOW)).toBe('Searched 3 h ago');
    expect(areaStatus(area([full(30)]), NOW)).toBe('Searched yesterday');
    expect(areaStatus(area([full(1, { minutes: 4 })]), NOW)).toBe('Searched 1 h ago, for 4 minutes');
    expect(areaStatus(area([full(1, { covered: 'PART' })]), NOW)).toBe('Searched 1 h ago, part of it');
    expect(areaStatus({ status: 'SEARCHED', searchCount: 2, minutes: 45 }, NOW)).toBe('Searched twice');
    expect(areaStatus(area([], { status: 'IN_PROGRESS', on: 1 }), NOW)).toBe('1 person is searching it now');
    expect(areaStatus(area([], { status: 'IN_PROGRESS', on: 3 }), NOW)).toBe('3 people are searching it now');
    expect(areaStatus(area([], { status: 'UNSEARCHED' }), NOW)).toBe('Not searched yet');
    expect(areaStatus(area([], { status: 'UNSEARCHED', ring: 3 }), NOW)).toBe('Nobody has gone there yet');
    expect(areaStatus(null, NOW)).toBe('');
  });

  test('the one caution on an area a person picked says to look at the map and whose decision it is, and calls nothing safe', () => {
    expect(OWN_DECISION).toBe('Look at the map before you set out. Where you go and how you get there is your decision, and so is your safety.');
    expect(OWN_DECISION).not.toMatch(/is safe|safe to|no (road|hazard|danger)|clear/i);
  });
});

describe('what a search is still worth', () => {
  test('one full search just made counts for most, and never for everything', () => {
    const fresh = searchStrength(area([full(0)]), NOW);
    expect(fresh).toBeCloseTo(0.8, 2);
    expect(fresh).toBeLessThan(1);
  });

  test('it fades with the hours and is nothing after a day', () => {
    const at = (hours) => searchStrength(area([full(hours)]), NOW);
    expect(at(6)).toBeLessThan(at(1));
    expect(at(12)).toBeCloseTo(0.4, 2);
    expect(at(FADE_HOURS)).toBe(0);
    expect(at(40)).toBe(0);
    expect(FADE_HOURS).toBe(24);
  });

  test('covering part of it counts for less than covering all of it', () => {
    const of = (covered) => searchStrength(area([full(1, { covered })]), NOW);
    expect(of('ALL')).toBeGreaterThan(of('MOST'));
    expect(of('MOST')).toBeGreaterThan(of('PART'));
    // Nobody said: a little under "most of it".
    expect(of(null)).toBeLessThan(of('MOST'));
    expect(of(null)).toBeGreaterThan(of('PART'));
  });

  test('five minutes on an area that takes forty-five counts for little', () => {
    const quick = searchStrength(area([full(1, { minutes: 5 })]), NOW);
    const proper = searchStrength(area([full(1, { minutes: 40 })]), NOW);
    expect(quick).toBeLessThan(proper / 3);
  });

  test('"I searched it" fourteen seconds after taking the area is drawn as next to nothing, never as a full search', () => {
    // Kept to the tenth of a minute by the board: fourteen seconds is 0.2.
    const tapped = searchStrength(area([full(0, { minutes: 0.2, covered: 'MOST' })]), NOW);
    expect(tapped).toBeLessThan(0.01);
    expect(tapped).toBeGreaterThan(0);
    // Under a minute is still a time, not "not known".
    expect(searchStrength(area([full(0, { minutes: 0 })]), NOW)).toBe(0);
    // A search whose time is not known is taken to have had the time the area needs.
    expect(searchStrength(area([full(0, { minutes: null, covered: 'ALL' })]), NOW)).toBeCloseTo(0.8, 2);
  });

  test('two searches count for more than one, and still not for everything', () => {
    const one = searchStrength(area([full(1)]), NOW);
    const two = searchStrength(area([full(1), full(2)]), NOW);
    expect(two).toBeGreaterThan(one);
    expect(two).toBeLessThan(1);
  });

  test('ground put down from the desk counts, with how fully unknown', () => {
    const put = searchStrength(area([{ at: ago(1), marked: true, minutes: null, covered: null }]), NOW);
    expect(put).toBeGreaterThan(0.3);
    expect(put).toBeLessThan(searchStrength(area([full(1)]), NOW));
  });

  test('an area from before each search was kept is read from its last search', () => {
    expect(searchStrength({ minutes: 45, searchCount: 1, searchedAt: ago(1), history: [] }, NOW)).toBeGreaterThan(0.3);
    expect(searchStrength({ minutes: 45, searchCount: 0, searchedAt: null }, NOW)).toBe(0);
  });

  test('searched a day or more ago, with nobody on it, has faded', () => {
    expect(isFaded(area([full(25)]), NOW)).toBe(true);
    expect(isFaded(area([full(23)]), NOW)).toBe(false);
    expect(isFaded(area([full(25)], { status: 'IN_PROGRESS' }), NOW)).toBe(false);
  });
});

describe('what counts as searched lately', () => {
  const own = (key, history, more = {}) => area(history, { id: key, key, ...more });
  const none = (key) => ({ id: key, key, ring: 1, name: key, minutes: 45, status: 'UNSEARCHED', searchCount: 0, searchedAt: null, history: [] });

  test('a search far shorter than the area takes does not count as searched lately', () => {
    const tapped = own('north', [full(0.1, { minutes: 0.2 })]);
    expect(freshAreas([tapped, none('east')], NOW)).toEqual({ fresh: 0, total: 2 });
    // Twenty minutes of forty-five covered real ground.
    expect(freshAreas([own('north', [full(0.1, { minutes: 20 })]), none('east')], NOW)).toEqual({ fresh: 1, total: 2 });
    expect(FRESH_HOURS).toBe(12);
  });
});

describe('the record of an area', () => {
  test('a helper\'s search: when, who, how long, how much, and what they could not get to', () => {
    const [line] = searchLog(area([full(3, { by: 'Dana', minutes: 38, covered: 'MOST', note: 'yards on Elm, nobody home' })]), { timeZone: 'UTC', now: NOW });
    expect(line).toBe('3 hours ago, at 3:00 pm: Dana, 38 minutes, covered most of it. Could not get to: "yards on Elm, nobody home"');
  });

  test('a search far shorter than the area takes says what the area takes', () => {
    const [line] = searchLog(area([full(1, { by: 'Sam', minutes: 9, covered: null })]), { timeZone: 'UTC', now: NOW });
    expect(line).toBe('1 hour ago, at 5:00 pm: Sam, 9 minutes. The area takes about 45.');
  });

  test('a search of a few seconds says so, and never "covered most of it" with no time', () => {
    const [line] = searchLog(area([full(0, { by: 'Sam', minutes: 0.2, covered: 'MOST' })]), { timeZone: 'UTC', now: NOW });
    expect(line).toBe('Just now, at 6:00 pm: Sam, under a minute, covered most of it. The area takes about 45.');
  });

  test('a search said after the site had stopped counting them there says how long is not known', () => {
    const [line] = searchLog(area([full(5, { by: 'Jo', minutes: null, covered: null, late: true })]), { timeZone: 'UTC', now: NOW });
    expect(line).toBe('5 hours ago, at 1:00 pm: Jo. They said so after the site had stopped counting them there, so how long is not known.');
  });

  test('ground put down from the desk says nobody on the site was on it', () => {
    const [line] = searchLog(area([{ at: ago(6), marked: true, minutes: null, covered: null, by: 'Kevin' }]), { timeZone: 'UTC', now: NOW });
    expect(line).toBe('6 hours ago, at 12:00 pm: put down as searched by Kevin. Nobody on the site was on it, so how long and how fully is not known.');
  });

  test('without names it still says when and how long, and names nobody', () => {
    const [line] = searchLog(area([full(2, { minutes: 30 })]), { timeZone: 'UTC', now: NOW });
    expect(line).toBe('2 hours ago, at 4:00 pm: A helper, 30 minutes, covered all of it.');
  });

  test('newest first, one line to a search', () => {
    expect(searchLog(area([full(1), full(5), full(26)]), { timeZone: 'UTC', now: NOW })).toHaveLength(3);
  });
});

describe('where it is kept and who is sent it', () => {
  const zones = read('app/lib/searchZones.js');
  const route = read('app/api/mission/[missionId]/board/route.js');

  test('ground put down from the desk is kept as a search of its own, with no start', () => {
    expect(zones).toMatch(/\.create\(\{ data: \{ zoneId: before\.id, caseId, searcherId: `\$\{MARK\}\$\{searcher\.userId\}`, searcherName: searcher\.firstName, endedAt: when, outcome: 'MARKED' \} \}\)/);
  });

  test('the board sends each area its last searches: when, how long, how much, and who only where names go', () => {
    expect(zones).toMatch(/where: \{ caseId, outcome: \{ in: \['SEARCHED', 'MARKED'\] \}, endedAt: \{ not: null \} \}/);
    expect(zones).toMatch(/history: historyOf\(row, ctx\),/);
    expect(zones).toMatch(/\.\.\.\(withNames \? \{ by: v\.searcherName \|\| null, note: v\.debrief \|\| null \} : \{\}\)/);
    // A helper who forgot to say for hours is not read as having searched for hours, nor one who said it late as having
    // searched until the site stopped counting them. And a search of a few seconds is kept as one, to the tenth.
    expect(zones).toMatch(/minutes: marked \? null : minutesSpent\(v\.startedAt, v\.endedAt, row\.minutes\),/);
    expect(zones).toMatch(/if \(!\(ms >= 0\) \|\| ranToTheHold\(ms, areaMinutes\) \|\| ms > 3 \* \(areaMinutes \|\| 60\) \* 60000\) return null;\s+return Math\.round\(ms \/ 6000\) \/ 10;/);
  });

  test('a debrief goes on the person\'s own last search of that area, and is one of three answers', () => {
    expect(zones).toMatch(/export const COVERED = \['ALL', 'MOST', 'PART'\];/);
    expect(zones).toMatch(/if \(!COVERED\.includes\(covered\)\) return \{ error: 'BAD_DEBRIEF' \};/);
    expect(zones).toMatch(/where: \{ caseId, zoneId: String\(zoneId\), searcherId: searcher\.id, outcome: 'SEARCHED', endedAt: \{ gte: new Date\(now - DEBRIEF_MS\) \} \}/);
    expect(route).toMatch(/if \(area && action === 'debrief'\) \{\s+const said = await debriefZone\(\{ caseId: pet\.id, zoneId: id, searcher, covered: body\.covered/);
  });
});
