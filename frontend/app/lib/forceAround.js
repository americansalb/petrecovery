/**
 * The Rescue Forces around one, for its map.
 *
 * Founder, 2026-12-27, looking at a force's page: "we should be showing
 * adjacent rescue forces as well when people are looking at this, but
 * highlighting ours ... since pets don't respect boundaries, of course,
 * and some boundaries are quite bordering, we should show all of them."
 * He picked the drawing with "Build as drawn": each neighbour's ground in
 * a quiet line of its own, with its name and how many pets it is looking
 * for, and ours in the yellow line.
 *
 * A neighbour is an active force whose area comes within a few miles of
 * this one's. Everything here is what the directory at /rescue-forces
 * already shows of a force to anyone: its name, its area and how many lost
 * pets it is looking for. Nothing about its members or its searches.
 */

import prisma from '@/app/lib/prisma';
import { forceAreas } from '@/app/lib/forceAreas';
import { milesBetween } from '@/app/lib/maps/forceArea';

/** How many neighbours a force's map names: the nearest ones. */
export const AROUND_MAX = 6;
/** How far apart the edges of two areas can be, in miles, for the forces to count as neighbours. */
export const AROUND_GAP_MILES = 4;
// A neighbour's outline is drawn at the edge of the map, never large: fewer points than the force's own.
const AROUND_POINTS = 90;
const MILES_PER_DEGREE = 69;
const OPEN_CASE_STATUSES = ['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED'];
const LIVE_ASSIGNMENT_STATUSES = ['ACCEPTED', 'ACTIVE', 'STANDBY'];

/**
 * How far an area reaches from its centre, in miles: its farthest corner,
 * or the circle's own radius for a force with no outline.
 */
export function reachMiles(center, area, radiusMiles = 5) {
  let far = 0;
  for (const ring of Array.isArray(area) ? area : []) {
    for (const point of Array.isArray(ring) ? ring : []) {
      if (!Array.isArray(point) || typeof point[0] !== 'number' || typeof point[1] !== 'number') continue;
      far = Math.max(far, milesBetween(center, { lat: point[0], lng: point[1] }));
    }
  }
  return far || radiusMiles || 5;
}

/**
 * Which of `others` are neighbours of `force`, nearest first: those whose
 * edge is within `gap` miles of ours, going by how far each area reaches
 * from its centre. Each of `force` and `others` is
 * `{ lat, lng, area, radiusMiles }`; the answer adds `gapMiles` (0 where
 * the two areas touch or overlap).
 */
export function neighboursOf(force, others = [], { gap = AROUND_GAP_MILES, max = AROUND_MAX } = {}) {
  if (!force || force.lat == null || force.lng == null) return [];
  const here = { lat: force.lat, lng: force.lng };
  const ours = reachMiles(here, force.area, force.radiusMiles);
  return others
    .filter((o) => o && o.lat != null && o.lng != null)
    .map((o) => {
      const there = { lat: o.lat, lng: o.lng };
      const apart = milesBetween(here, there) - ours - reachMiles(there, o.area, o.radiusMiles);
      return { ...o, gapMiles: Math.max(0, Math.round(apart * 10) / 10), apart };
    })
    .filter((o) => o.apart <= gap)
    .sort((a, b) => a.apart - b.apart || (b.lost || 0) - (a.lost || 0) || String(a.name).localeCompare(String(b.name)))
    .slice(0, max)
    .map(({ apart, ...o }) => o);
}

/** "Algonquin" for "Algonquin Rescue Force": the name a small label has room for. */
export function shortForceName(name, city = null) {
  const town = String(city || '').trim();
  if (town) return town;
  const text = String(name || '').trim();
  return text.replace(/\s+(Rescue Force|Pet Rescue|Rescue Squad|Rescue)$/i, '').trim() || text;
}

/**
 * The forces around this one, nearest first, at most `AROUND_MAX`:
 * `[{ id, name, short, lost, lat, lng, radiusMiles, area }]`, `area` being
 * rings of [lat, lng] or null for a force drawn as a circle. `force` is
 * the page's own (`getForcePage().force`). Never throws: a force's page
 * draws without its neighbours when this read fails.
 */
export async function readForcesAround(force) {
  if (!force || force.lat == null || force.lng == null) return [];
  try {
    const here = { lat: force.lat, lng: force.lng };
    // Wide enough for a neighbour as large as a county: ours, the gap, and thirty miles of theirs.
    const miles = reachMiles(here, force.area, force.radiusMiles) + AROUND_GAP_MILES + 30;
    const dLat = miles / MILES_PER_DEGREE;
    const dLng = miles / (MILES_PER_DEGREE * Math.max(0.2, Math.cos((force.lat * Math.PI) / 180)));
    const rows = await prisma.rescueForce.findMany({
      where: {
        id: { not: force.id },
        isActive: true,
        isDeleted: false,
        centerLatitude: { gte: force.lat - dLat, lte: force.lat + dLat },
        centerLongitude: { gte: force.lng - dLng, lte: force.lng + dLng },
      },
      select: {
        id: true,
        name: true,
        city: true,
        centerLatitude: true,
        centerLongitude: true,
        radiusMiles: true,
        updatedAt: true,
        _count: {
          select: {
            caseAssignments: {
              where: { status: { in: LIVE_ASSIGNMENT_STATUSES }, case: { status: { in: OPEN_CASE_STATUSES }, reportType: 'LOST' } },
            },
          },
        },
      },
      take: 80,
    });
    if (!rows.length) return [];
    const areaOf = await forceAreas(rows, { maxPoints: AROUND_POINTS });
    // A second force for our own town is not told from ours by the town's name: it keeps its whole name.
    const town = (text) => String(text || '').trim().toLowerCase();
    const others = rows.map((f) => ({
      id: f.id,
      name: f.name,
      short: town(f.city) && town(f.city) === town(force.city) ? f.name : shortForceName(f.name, f.city),
      lost: f._count?.caseAssignments || 0,
      lat: f.centerLatitude,
      lng: f.centerLongitude,
      radiusMiles: f.radiusMiles || 5,
      area: areaOf(f.id),
    }));
    return neighboursOf(force, others).map(({ gapMiles, ...o }) => o);
  } catch (error) {
    console.error('[force] the forces around failed:', error.message);
    return [];
  }
}
