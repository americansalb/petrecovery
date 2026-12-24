/**
 * A search played back (app/lib/searchReplay.js): the map of any moment,
 * from the record and nothing else.
 */
jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: { case: { findFirst: jest.fn() }, searchZone: { findMany: jest.fn() }, searchZoneVisit: { findMany: jest.fn() }, searchPin: { findMany: jest.fn() }, caseSighting: { findMany: jest.fn() } },
}));
jest.mock('@/app/lib/searcher', () => ({ __esModule: true, searcherFor: jest.fn(async () => null) }));
jest.mock('@/app/lib/rateLimit', () => ({ __esModule: true, withRateLimitAsync: jest.fn(async () => ({ success: true })), RateLimitPresets: { SEARCH_READ: {} }, rateLimitResponse: () => new Response('', { status: 429 }) }));

import prisma from '@/app/lib/prisma';
import { searcherFor } from '@/app/lib/searcher';
import { momentOf, paceOf, timeAt } from '@/app/lib/searchReplay';
import { GET } from '@/app/api/mission/[missionId]/replay/route';

const HOUR = 3600e3;
const T0 = new Date('2026-12-22T12:00:00Z').getTime();
const at = (hours) => new Date(T0 + hours * HOUR).toISOString();
const replay = {
  lost: { lat: 1, lng: 1, at: at(0), place: 'Oak St' },
  zones: [
    { id: 'north', name: 'North side', ring: 1, minutes: 45, sightingId: null, outline: [] },
    { id: 's1-north', name: 'North side', ring: 1, minutes: 45, sightingId: 's1', outline: [] },
    { id: 's1-seen', name: 'Where Max was seen', ring: 3, minutes: 30, sightingId: 's1', outline: [] },
  ],
  searches: [
    { zoneId: 'north', startedAt: at(1), endedAt: at(2), covered: 'ALL', by: 'Jo' },
    { zoneId: 's1-north', startedAt: at(11), endedAt: null, covered: null, by: 'Dana' },
  ],
  pins: [{ id: 'p1', kind: 'FLYERS', lat: 1, lng: 1, at: at(3) }],
  sightings: [{ id: 's1', lat: 2, lng: 2, at: at(10), place: 'Elm St' }],
};
const area = (moment, id) => moment.areas.find((a) => a.id === id);

describe('the map of one moment', () => {
  test('before anything happened there is the place the pet was lost, and ground nobody has searched', () => {
    const m = momentOf(replay, T0 + 0.5 * HOUR);
    expect(m.last).toMatchObject({ kind: 'lost', place: 'Oak St' });
    expect(m.areas.map((a) => [a.id, a.status])).toEqual([['north', 'UNSEARCHED']]);
    expect(m).toMatchObject({ pins: [], sightings: [], searches: 0 });
  });

  test('an area is being searched, then searched, with its time and who', () => {
    expect(area(momentOf(replay, T0 + 1.5 * HOUR), 'north')).toMatchObject({ status: 'IN_PROGRESS', on: 1, who: [{ name: 'Jo' }], searchCount: 0 });
    const m = momentOf(replay, T0 + 4 * HOUR);
    expect(area(m, 'north')).toMatchObject({ status: 'SEARCHED', on: 0, searchedAt: at(2), history: [{ at: at(2), minutes: 60, covered: 'ALL', by: 'Jo' }] });
    expect(m.searches).toBe(1);
    expect(m.pins).toHaveLength(1);
  });

  test('the ground follows the pet from the moment it was seen, and the ground before it is earlier ground', () => {
    expect(momentOf(replay, T0 + 9.9 * HOUR).areas).toHaveLength(1);
    const m = momentOf(replay, T0 + 10 * HOUR);
    expect(m.last).toMatchObject({ kind: 'seen', id: 's1' });
    expect(area(m, 'north').earlier).toBe(true);
    expect(area(m, 's1-north').earlier).toBe(false);
    // A sighting stops moving the search after three days, as it does on the board.
    expect(momentOf(replay, T0 + 90 * HOUR).last.kind).toBe('lost');
  });
});

describe('how the time runs', () => {
  const end = T0 + 12 * HOUR;
  const pace = paceOf(replay, end);

  test('goes from when the pet was lost to now, forwards only', () => {
    expect(timeAt(pace, 0)).toBe(T0);
    expect(timeAt(pace, 1)).toBe(end);
    let was = -1;
    for (let share = 0; share <= 1; share += 0.01) {
      const t = timeAt(pace, share);
      expect(t).toBeGreaterThanOrEqual(was);
      was = t;
    }
  });

  test('a quiet stretch takes no longer than a busy one, and the clock stands still on a sighting', () => {
    const shareOf = (t) => pace.find((p) => p.t === T0 + t * HOUR).share;
    // Seven quiet hours (3 to 10) take what one hour (1 to 2) takes.
    expect(shareOf(10) - shareOf(3)).toBeCloseTo(shareOf(2) - shareOf(1), 5);
    expect(pace.filter((p) => p.t === T0 + 10 * HOUR)).toHaveLength(2);
  });

  test('a search with nothing on the record has nothing to play', () => {
    expect(paceOf({}, end)).toEqual([]);
    expect(timeAt([], 0.5)).toBeNull();
  });
});

describe('GET .../replay', () => {
  const read = () => GET(new Request('http://localhost/api/mission/AUS-1/replay'), { params: Promise.resolve({ missionId: 'AUS-1' }) });
  beforeEach(() => {
    prisma.case.findFirst.mockResolvedValue({ id: 'c1', reportType: 'LOST', lastSeenLatitude: 30, lastSeenLongitude: -97, lastSeenAt: at(0), lastSeenAddress: 'Oak St, Austin, TX' });
    prisma.searchZone.findMany.mockResolvedValue([{ id: 'z', name: 'North side', ring: 1, minutes: 45, sightingId: null, fromMeters: 150, toMeters: 400, bearingFrom: 315, bearingTo: 45, centerLatitude: 30, centerLongitude: -97 }]);
    prisma.searchZoneVisit.findMany.mockResolvedValue([{ zoneId: 'z', startedAt: at(1), endedAt: at(2), covered: 'ALL', searcherName: 'Jo' }]);
    prisma.searchPin.findMany.mockResolvedValue([{ id: 'p', kind: 'FLYERS', latitude: 30, longitude: -97, putAt: at(1), byId: 'v:jo', byName: 'Jo' }]);
    prisma.caseSighting.findMany.mockResolvedValue([]);
  });

  test('sends names only where names go', async () => {
    const open = await (await read()).json();
    expect(open.searches).toHaveLength(1);
    expect(JSON.stringify(open)).not.toMatch(/Jo\b|v:jo/);
    searcherFor.mockResolvedValueOnce({ id: 'owner', seesNames: true });
    const named = await (await read()).json();
    expect(named.searches[0].by).toBe('Jo');
    expect(named.pins[0].by).toBe('Jo');
  });

  test('a found pet has no search to play', async () => {
    prisma.case.findFirst.mockResolvedValueOnce({ id: 'c1', reportType: 'FOUND', lastSeenLatitude: 30, lastSeenLongitude: -97 });
    expect((await read()).status).toBe(404);
  });
});
