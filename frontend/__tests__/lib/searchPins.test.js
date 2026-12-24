/**
 * Where flyers are up and which homes were asked (app/lib/searchPins.js,
 * app/lib/searchMarks.js, POST and DELETE .../pins).
 *
 * Founder, 2026-12-24: "should we not see where the flyers have been
 * posted?"
 */
jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: { case: { findFirst: jest.fn() }, searchPin: { findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn(), createMany: jest.fn(), update: jest.fn() } },
}));
jest.mock('@/app/lib/searcher', () => ({ __esModule: true, searcherFor: jest.fn(async () => null) }));
jest.mock('@/app/lib/rateLimit', () => ({
  __esModule: true,
  withRateLimitAsync: jest.fn(async () => ({ success: true })),
  RateLimitPresets: { PUBLIC_WRITE: {} },
  rateLimitResponse: () => new Response('slow down', { status: 429 }),
}));
jest.mock('@/app/lib/sse/missionStream', () => ({ __esModule: true, broadcast: jest.fn() }));
jest.mock('@/lib/logging', () => ({ __esModule: true, logEvent: jest.fn(async () => {}) }));

import prisma from '@/app/lib/prisma';
import { searcherFor } from '@/app/lib/searcher';
import { withRateLimitAsync } from '@/app/lib/rateLimit';
import { PINS_AT_ONCE, PINS_MOST, addPins, placesFrom, readPins, removePin } from '@/app/lib/searchPins';
import { flyerGap, inOutline, markCounts } from '@/app/lib/searchMarks';
import { DELETE, POST } from '@/app/api/mission/[missionId]/pins/route';

const LOST = { lat: 30.26, lng: -97.76 };
const near = (north = 0, east = 0) => ({ lat: LOST.lat + north / 111320, lng: LOST.lng + east / 96000 });
const params = { params: Promise.resolve({ missionId: 'AUS-1' }) };
const send = (verb, body) => verb(new Request('http://localhost/api/mission/AUS-1/pins', { method: verb === POST ? 'POST' : 'DELETE', body: JSON.stringify(body) }), params);
const OWNER = { id: 'user-avery', userId: 'user-avery', firstName: 'Avery', leads: true, seesNames: true };
const JO = { id: 'v:vol-jo', firstName: 'Jo', leads: false, seesNames: false };

beforeEach(() => {
  jest.clearAllMocks();
  searcherFor.mockResolvedValue(null);
  withRateLimitAsync.mockResolvedValue({ success: true });
  prisma.case.findFirst.mockResolvedValue({ id: 'case-max', status: 'ACTIVE', reportType: 'LOST', lastSeenLatitude: LOST.lat, lastSeenLongitude: LOST.lng });
  prisma.searchPin.count.mockResolvedValue(0);
  prisma.searchPin.createMany.mockResolvedValue({ count: 1 });
  prisma.searchPin.update.mockResolvedValue({});
});

describe('the places somebody sends', () => {
  test('are points on the map near the search, and one bad one refuses them all', () => {
    expect(placesFrom([near(100), near(0, 200)], LOST)).toHaveLength(2);
    for (const bad of [null, [], {}, [{}], [{ lat: '30.2', lng: -97 }], [{ lat: 91, lng: 0 }], [near(10), { lat: 48.8, lng: 2.3 }], Array(PINS_AT_ONCE + 1).fill(near())]) expect(placesFrom(bad, LOST)).toBeNull();
  });

  test('are kept one row to a place, with who put them there', async () => {
    const now = new Date('2026-12-24T18:00:00Z').getTime();
    expect(await addPins({ caseId: 'case-max', kind: 'FLYERS', places: [near(100), near(200)], center: LOST, searcher: JO, name: 'Someone', now })).toEqual({ added: 2 });
    const { data } = prisma.searchPin.createMany.mock.calls[0][0];
    expect(data).toHaveLength(2);
    // The name the site already knows, not the one that was typed.
    expect(data[0]).toMatchObject({ caseId: 'case-max', kind: 'FLYERS', byId: 'v:vol-jo', byName: 'Jo', putAt: new Date(now) });
  });

  test('stop at a limit, so nobody can fill a search with marks', async () => {
    prisma.searchPin.count.mockResolvedValue(PINS_MOST);
    expect(await addPins({ caseId: 'case-max', kind: 'DOORS', places: [near()], center: LOST })).toEqual({ error: 'TOO_MANY' });
    expect(await addPins({ caseId: 'case-max', kind: 'TRAP', places: [near()], center: LOST })).toEqual({ error: 'BAD_KIND' });
    expect(prisma.searchPin.createMany).not.toHaveBeenCalled();
  });
});

describe('the marks everyone sees', () => {
  const rows = [{ id: 'p1', kind: 'FLYERS', latitude: 30.1, longitude: -97.1, putAt: new Date(0), byId: 'v:vol-jo', byName: 'Jo' }];

  test('carry a name only where names go, and never an id of a person', async () => {
    prisma.searchPin.findMany.mockResolvedValue(rows);
    expect(await readPins('case-max')).toEqual([{ id: 'p1', kind: 'FLYERS', lat: 30.1, lng: -97.1, at: new Date(0) }]);
    expect((await readPins('case-max', { withNames: true }))[0].by).toBe('Jo');
    const own = await readPins('case-max', { viewer: 'v:vol-jo' });
    expect(own[0].mine).toBe(true);
    expect(JSON.stringify(own)).not.toContain('vol-jo');
    expect(prisma.searchPin.findMany.mock.calls[0][0].where).toEqual({ caseId: 'case-max', removedAt: null });
  });

  test('come off the map by the person who put them there or whoever runs the search, and the row is kept', async () => {
    prisma.searchPin.findFirst.mockResolvedValue({ id: 'p1', byId: 'v:vol-jo' });
    expect(await removePin({ caseId: 'case-max', id: 'p1', searcher: null })).toEqual({ error: 'NOT_ALLOWED' });
    expect(await removePin({ caseId: 'case-max', id: 'p1', searcher: { ...JO, id: 'v:other' } })).toEqual({ error: 'NOT_ALLOWED' });
    expect(prisma.searchPin.update).not.toHaveBeenCalled();
    expect(await removePin({ caseId: 'case-max', id: 'p1', searcher: JO })).toEqual({ removed: 'p1' });
    expect(await removePin({ caseId: 'case-max', id: 'p1', searcher: OWNER })).toEqual({ removed: 'p1' });
    expect(prisma.searchPin.update.mock.calls[0][0]).toMatchObject({ where: { id: 'p1' }, data: { removedAt: expect.any(Date) } });
  });
});

describe('the route', () => {
  test('anyone with the pet\'s link can say where flyers went up, without joining', async () => {
    const res = await send(POST, { kind: 'FLYERS', places: [near(50)], name: 'Priya Shah' });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, added: 1 });
    expect(prisma.searchPin.createMany.mock.calls[0][0].data[0]).toMatchObject({ byId: null, byName: 'Priya' });
  });

  test('says what is wrong in words, and writes nothing', async () => {
    expect((await send(POST, { kind: 'FLYERS', places: [] })).status).toBe(400);
    expect((await send(POST, null)).status).toBe(400);
    prisma.case.findFirst.mockResolvedValueOnce({ id: 'case-max', status: 'REUNITED', reportType: 'LOST', lastSeenLatitude: LOST.lat, lastSeenLongitude: LOST.lng });
    expect((await send(POST, { kind: 'FLYERS', places: [near()] })).status).toBe(409);
    prisma.case.findFirst.mockResolvedValueOnce(null);
    expect((await send(POST, { kind: 'FLYERS', places: [near()] })).status).toBe(404);
    withRateLimitAsync.mockResolvedValueOnce({ success: false });
    expect((await send(POST, { kind: 'FLYERS', places: [near()] })).status).toBe(429);
    expect(prisma.searchPin.createMany).not.toHaveBeenCalled();
  });

  test('a stranger cannot take a mark off the map', async () => {
    expect((await send(DELETE, { id: 'p1' })).status).toBe(403);
    searcherFor.mockResolvedValue(JO);
    prisma.searchPin.findFirst.mockResolvedValue(null);
    expect((await send(DELETE, { id: 'p1' })).status).toBe(404);
    prisma.searchPin.findFirst.mockResolvedValue({ id: 'p1', byId: 'v:vol-jo' });
    expect((await send(DELETE, { id: 'p1' })).status).toBe(200);
  });
});

describe('what the marks say', () => {
  const box = (id, name, lat, over = {}) => ({ id, name, ring: 1, outline: [[lat, 0], [lat, 1], [lat + 1, 1], [lat + 1, 0], [lat, 0]], ...over });
  const flyer = (lat) => ({ kind: 'FLYERS', lat: lat + 0.5, lng: 0.5 });
  const areas = [box('n', 'North side', 2), box('s', 'South side', 0)];

  test('how many of each, and whether a point is in an area', () => {
    expect(markCounts([flyer(0), flyer(2), { kind: 'DOORS', lat: 0, lng: 0 }])).toEqual({ flyers: 2, homes: 1 });
    expect(inOutline({ lat: 0.5, lng: 0.5 }, areas[1].outline)).toBe(true);
    expect(inOutline({ lat: 1.5, lng: 0.5 }, areas[1].outline)).toBe(false);
  });

  test('the side with no flyer, on the ground round where the pet was last seen', () => {
    expect(flyerGap(areas, [flyer(2)])).toEqual({ id: 's', name: 'South side' });
    expect(flyerGap(areas, [flyer(2), flyer(0)])).toBeNull();
    // Nothing is singled out while no flyer is up anywhere, and ground the pet has left does not count.
    expect(flyerGap(areas, [])).toBeNull();
    expect(flyerGap([areas[0], { ...areas[1], earlier: true }], [flyer(2)])).toBeNull();
  });
});
