/**
 * The Rescue Forces around one, for its map (app/lib/forceAround.js).
 *
 * Founder, 2026-12-27: "we should be showing adjacent rescue forces as well
 * when people are looking at this, but highlighting ours ... since pets
 * don't respect boundaries, of course, and some boundaries are quite
 * bordering, we should show all of them."
 *
 * - A neighbour is a force whose area comes within a few miles of ours,
 *   nearest first, a handful at most.
 * - What is read of a neighbour is what the directory shows anyone: its
 *   name, its area, how many lost pets it is looking for. Nothing of its
 *   members or its searches.
 * - A failed read draws the page without neighbours.
 */

jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: { rescueForce: { findMany: jest.fn(async () => []) } } }));

import prisma from '@/app/lib/prisma';
import { neighboursOf, reachMiles, shortForceName, readForcesAround, AROUND_MAX, AROUND_GAP_MILES } from '@/app/lib/forceAround';
import { clearForceAreaCache } from '@/app/lib/forceAreas';

// One mile north is this many degrees (a degree of latitude is about 69.09 miles).
const MILE = 1 / 69.09;
const HERE = { id: 'ours', lat: 30.27, lng: -97.74, radiusMiles: 5, area: null };
const north = (miles, more = {}) => ({ lat: HERE.lat + miles * MILE, lng: HERE.lng, radiusMiles: 4, area: null, ...more });

beforeEach(() => {
  jest.clearAllMocks();
  clearForceAreaCache();
});

describe('how far an area reaches', () => {
  test('its farthest corner from the centre, or the circle\'s radius with no outline', () => {
    const square = [[[30.27 + 3 * MILE, -97.74], [30.27, -97.74 + 0.03], [30.27 - 2 * MILE, -97.74], [30.27, -97.74 - 0.03]]];
    expect(reachMiles(HERE, square, 5)).toBeCloseTo(3, 1);
    expect(reachMiles(HERE, null, 7)).toBe(7);
    expect(reachMiles(HERE, [], 0)).toBe(5);
    // A corner that is not a place is passed over.
    expect(reachMiles(HERE, [[['x', 'y'], [30.27 + MILE, -97.74]]], 5)).toBeCloseTo(1, 1);
  });
});

describe('which forces are neighbours', () => {
  test('one whose edge is within a few miles of ours, and not one further off', () => {
    const touching = { id: 'a', name: 'A', ...north(8) }; // 8 - 5 - 4: the two areas overlap
    const near = { id: 'b', name: 'B', ...north(9 + AROUND_GAP_MILES - 0.2) }; // just inside the gap
    const far = { id: 'c', name: 'C', ...north(9 + AROUND_GAP_MILES + 3) };
    const got = neighboursOf(HERE, [far, near, touching]);
    expect(got.map((f) => f.id)).toEqual(['a', 'b']);
    expect(got[0].gapMiles).toBe(0);
    expect(got[1].gapMiles).toBeGreaterThan(3);
    expect(got[1].gapMiles).toBeLessThanOrEqual(AROUND_GAP_MILES);
  });

  test('nearest first, then the one looking for more pets, and a handful at most', () => {
    const ring = Array.from({ length: AROUND_MAX + 3 }, (_, i) => ({ id: `f${i}`, name: `F${i}`, lost: i, ...north(8) }));
    const got = neighboursOf(HERE, [{ id: 'closer', name: 'Closer', ...north(6) }, ...ring]);
    expect(got).toHaveLength(AROUND_MAX);
    expect(got[0].id).toBe('closer');
    expect(got[1].id).toBe(`f${AROUND_MAX + 2}`);
  });

  test('an outline counts for its real reach: a long town reaches further than its circle would', () => {
    // Its centre is 20 miles off and its circle would be a mile across, but its ground runs to 8 miles from ours.
    const long = [[[HERE.lat + 8 * MILE, HERE.lng], [HERE.lat + 8 * MILE, HERE.lng + 0.01], [HERE.lat + 32 * MILE, HERE.lng + 0.01], [HERE.lat + 32 * MILE, HERE.lng]]];
    const town = { id: 't', name: 'Town', lat: HERE.lat + 20 * MILE, lng: HERE.lng, radiusMiles: 1, area: long };
    expect(neighboursOf(HERE, [town]).map((f) => f.id)).toEqual(['t']);
    expect(neighboursOf(HERE, [{ ...town, area: null }])).toEqual([]);
  });

  test('a force with no place is nobody\'s neighbour', () => {
    expect(neighboursOf({ ...HERE, lat: null }, [{ id: 'a', ...north(6) }])).toEqual([]);
    expect(neighboursOf(HERE, [{ id: 'a', name: 'A', lat: null, lng: null }, null])).toEqual([]);
    expect(neighboursOf(null, [])).toEqual([]);
  });
});

describe('the name a small label has room for', () => {
  test('the town, or the force\'s name without its last words', () => {
    expect(shortForceName('Algonquin Rescue Force', 'Algonquin')).toBe('Algonquin');
    expect(shortForceName('Algonquin Rescue Force')).toBe('Algonquin');
    expect(shortForceName('Tulsa Pet Rescue')).toBe('Tulsa');
    expect(shortForceName('Paws')).toBe('Paws');
    expect(shortForceName('Rescue Force')).toBe('Rescue Force');
  });
});

describe('the read', () => {
  const row = (id, miles, lost = 0) => ({ id, name: `${id} Rescue Force`, city: id, centerLatitude: HERE.lat + miles * MILE, centerLongitude: HERE.lng, radiusMiles: 4, updatedAt: new Date('2026-12-01T00:00:00Z'), _count: { caseAssignments: lost } });

  test('active forces near ours, never ours, with only what the directory shows of a force', async () => {
    prisma.rescueForce.findMany.mockResolvedValueOnce([row('Northtown', 8, 3), row('Farville', 40)]).mockResolvedValueOnce([]);
    const got = await readForcesAround(HERE);
    expect(got).toHaveLength(1);
    expect(Object.keys(got[0]).sort()).toEqual(['area', 'id', 'lat', 'lng', 'lost', 'name', 'radiusMiles', 'short']);
    expect(got[0]).toMatchObject({ id: 'Northtown', name: 'Northtown Rescue Force', short: 'Northtown', lost: 3, area: null });

    const asked = prisma.rescueForce.findMany.mock.calls[0][0];
    expect(asked.where).toMatchObject({ id: { not: 'ours' }, isActive: true, isDeleted: false });
    expect(asked.where.centerLatitude.gte).toBeLessThan(HERE.lat);
    expect(asked.where.centerLatitude.lte).toBeGreaterThan(HERE.lat);
    expect(asked.where.centerLongitude.gte).toBeLessThan(HERE.lng);
    // Lost pets still being looked for, counted. No member, no post, no search is read.
    expect(asked.select._count.select.caseAssignments.where.case).toEqual({ status: { in: ['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED'] }, reportType: 'LOST' });
    expect(JSON.stringify(asked.select)).not.toMatch(/members|user|email|posts|phone/i);
  });

  test('a second force for our own town keeps its whole name: the town would not tell it from ours', async () => {
    prisma.rescueForce.findMany.mockResolvedValueOnce([{ ...row('Northtown', 0.5), name: 'Hometown Pet Rescue', city: 'hometown ' }, row('Otherville', 6)]).mockResolvedValueOnce([]);
    const got = await readForcesAround({ ...HERE, city: 'Hometown' });
    expect(got.map((f) => f.short)).toEqual(['Hometown Pet Rescue', 'Otherville']);
  });

  test('a force with no place asks nothing, and a failed read is no neighbours', async () => {
    expect(await readForcesAround({ id: 'x', lat: null, lng: null })).toEqual([]);
    expect(await readForcesAround(null)).toEqual([]);
    expect(prisma.rescueForce.findMany).not.toHaveBeenCalled();
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    prisma.rescueForce.findMany.mockRejectedValueOnce(new Error('down'));
    expect(await readForcesAround(HERE)).toEqual([]);
    quiet.mockRestore();
  });
});
