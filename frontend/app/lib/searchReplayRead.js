/**
 * The rows a search is played back from (app/lib/searchReplay.js). Names
 * go where names go: `withNames` for the owner and the forces looking.
 */
import prisma from '@/app/lib/prisma';
import { outlineOf } from '@/app/lib/searchCircle';
import { placeOnly } from '@/app/lib/needOptions';
import { readPins } from '@/app/lib/searchPins';

/** More searches than this and the oldest are left out: a search of weeks, and the page still has to load. */
const SEARCHES_MOST = 1000;

export async function readReplay(pet, { withNames = false } = {}) {
  const [zones, searches, pins, sightings] = await Promise.all([
    prisma.searchZone.findMany({ where: { caseId: pet.id } }),
    prisma.searchZoneVisit.findMany({
      // Searches that were finished, ones put down from the desk (no start), and whoever is on an area now.
      where: { caseId: pet.id, OR: [{ endedAt: null, startedAt: { not: null } }, { endedAt: { not: null }, outcome: { in: ['SEARCHED', 'MARKED'] } }] },
      orderBy: { createdAt: 'desc' },
      take: SEARCHES_MOST,
      select: { zoneId: true, startedAt: true, endedAt: true, covered: true, searcherName: true },
    }),
    readPins(pet.id, { withNames }),
    prisma.caseSighting.findMany({
      where: { missionId: pet.id, OR: [{ witnessState: null }, { witnessState: { not: 'NOT_THE_PET' } }] },
      orderBy: { sightedAt: 'asc' },
      take: 200,
      select: { id: true, sightedAt: true, latitude: true, longitude: true, address: true },
    }),
  ]);
  return {
    lost: { lat: pet.lastSeenLatitude, lng: pet.lastSeenLongitude, at: pet.lastSeenAt, place: placeOnly(pet.lastSeenAddress) || null },
    zones: zones.map((z) => ({
      id: z.id,
      name: z.name,
      ring: z.ring,
      minutes: z.minutes,
      sightingId: z.sightingId || null,
      outline: outlineOf({ from: z.fromMeters, to: z.toMeters, a: z.bearingFrom, b: z.bearingTo }, { lat: z.centerLatitude, lng: z.centerLongitude }),
    })),
    searches: searches.map((v) => ({ zoneId: v.zoneId, startedAt: v.startedAt, endedAt: v.endedAt, covered: v.covered || null, ...(withNames ? { by: v.searcherName || null } : {}) })),
    pins,
    sightings: sightings.filter((s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude)).map((s) => ({ id: s.id, lat: s.latitude, lng: s.longitude, at: s.sightedAt, place: placeOnly(s.address) || null })),
  };
}
