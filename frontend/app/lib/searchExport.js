/**
 * The lost-pet searches as data for the search simulation
 * (americansalb/PetSimulation, its Calibrate screen), without an address.
 *
 * What the simulation is checked against is how lost pets behave and how
 * searches end: how far from where it got out a pet was found or seen, and
 * when, by kind of pet and by how it is with people; which ground was
 * searched, when and how thoroughly; and how each search ended, including
 * the ones that ended without the pet. Every place is given as a distance
 * in metres and a bearing in degrees clockwise from north, measured from
 * where the pet got out; no coordinates, street, name, phone or case number
 * leaves. The case is named by a code that is the same in every export and
 * cannot be turned back into the case.
 *
 * Times are hours after the pet got out. When the owner answered "1 to 6
 * hours ago" rather than a clock time, `lost.band` says so and gives the
 * earliest and latest it can have been (app/lib/lastSeenAnswer.js), so the
 * calibration can carry that uncertainty instead of trusting a midpoint.
 *
 * GET /api/admin/search-export serves it, to staff only. Pure apart from the
 * signing secret, so every field is tested (__tests__/lib/searchExport.test.js).
 */

import crypto from 'crypto';
import { answerOf } from '@/app/lib/lastSeenAnswer';
import { knownSize, normalizeDetails } from '@/app/lib/caseDetails';
import { temperamentOf } from '@/app/lib/brief';

export const EXPORT_SCHEMA = 'reunitepets.search-export';
export const EXPORT_VERSION = 1;

const HOUR_MS = 60 * 60 * 1000;
const EARTH_M = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

/** The earliest and latest the pet can have got out, in hours before the report, for each band the form offers. */
export const BAND_HOURS = {
  less_than_hour: [0, 1],
  '1_to_6_hours': [1, 6],
  '6_to_24_hours': [6, 24],
  '1_to_3_days': [24, 72],
  '3_to_7_days': [72, 168],
  '1_to_2_weeks': [168, 336],
  more_than_2_weeks: [168, null],
};

/** Metres between two points on the earth. */
export function metresBetween(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Degrees clockwise from north, from `a` to `b`, 0 to 360. */
export function bearingFrom(a, b) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const isPoint = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);

/** { distanceM, bearingDeg } from the lost point, rounded to a metre and a degree, or null. */
export function fromLost(origin, lat, lng) {
  if (!origin || lat == null || lng == null || !isPoint(Number(lat), Number(lng))) return null;
  const p = { lat: Number(lat), lng: Number(lng) };
  return { distanceM: Math.round(metresBetween(origin, p)), bearingDeg: Math.round(bearingFrom(origin, p)) % 360 };
}

/** Hours from `start` to `at`, to a hundredth, or null. */
function hoursAfter(start, at) {
  if (!start || !at) return null;
  const h = (new Date(at).getTime() - start) / HOUR_MS;
  return Number.isFinite(h) ? Math.round(h * 100) / 100 : null;
}

/** The code that names a case in every export: stable, and not the case. */
export function exportCode(caseId, secret = process.env.NEXTAUTH_SECRET || '') {
  return crypto.createHmac('sha256', `search-export.${secret}`).update(String(caseId)).digest('hex').slice(0, 12);
}

/**
 * How the search stands, for the record: HOME (with how), STOPPED, DECEASED,
 * CLOSED, or, while it is open, OPEN, or EXPIRED once a report with an end
 * date passed it without an answer. `lastKnownMissingH` is the latest moment
 * the pet is known to have still been missing: the owner's last "still
 * missing", or the report itself. A survival analysis censors an open
 * search there, not at today.
 */
export function outcomeOf(c, checkIns, lostAt, now = Date.now()) {
  const missing = checkIns.filter((k) => k.answer === 'STILL_MISSING').map((k) => k.atH).filter((h) => h != null);
  const endedH = hoursAfter(lostAt, c.resolvedAt);
  // Never later than the search's own end: a pet cannot be known missing after it was found.
  const latest = Math.max(hoursAfter(lostAt, c.createdAt) ?? 0, ...missing);
  const lastKnownMissingH = endedH != null ? Math.min(latest, endedH) : latest;
  if (c.status === 'REUNITED') return { state: 'HOME', how: c.resolution || 'REUNITED', endedH, lastKnownMissingH };
  if (c.status === 'CLOSED_OTHER' || c.resolution) {
    const state = c.resolution === 'SEARCH_CEASED' ? 'STOPPED' : c.resolution === 'DECEASED' ? 'DECEASED' : 'CLOSED';
    return { state, how: c.resolution || null, endedH, lastKnownMissingH };
  }
  const expired = c.expiresAt && new Date(c.expiresAt).getTime() < now;
  return { state: expired ? 'EXPIRED' : 'OPEN', how: null, endedH: expired ? hoursAfter(lostAt, c.expiresAt) : null, lastKnownMissingH };
}

/**
 * One search as a row of the export. `c` is the Case with `sightings`,
 * `followUps`, `zones` (each with `visits`) and `tasks` read beside it.
 * Null for a report with no lost point: nothing in it can be measured.
 */
export function exportRow(c, { now = Date.now(), secret } = {}) {
  if (c.lastSeenLatitude == null || c.lastSeenLongitude == null || !c.lastSeenAt) return null;
  const lat = Number(c.lastSeenLatitude);
  const lng = Number(c.lastSeenLongitude);
  if (!isPoint(lat, lng)) return null;
  const origin = { lat, lng };
  const lostAt = new Date(c.lastSeenAt).getTime();
  const details = normalizeDetails(c.details || {});
  const band = answerOf(c);
  const range = band ? BAND_HOURS[band.key] : null;

  const checkIns = (c.followUps || [])
    .filter((f) => f.answer)
    .map((f) => ({ day: f.day, answer: f.answer, atH: hoursAfter(lostAt, f.answeredAt) }))
    .sort((a, b) => a.day - b.day);

  const found = c.status === 'REUNITED' ? fromLost(origin, c.foundLatitude, c.foundLongitude) : null;

  return {
    id: exportCode(c.id, secret),
    species: c.petSpecies || 'OTHER',
    temperament: temperamentOf(c),
    // A cat's answer to "Does it go outside?", and a dog's size: only what the owner said.
    indoor: details.indoor || null,
    size: knownSize(c) || null,
    howOut: details.howOut || c.escapeScenario || null,
    lost: {
      at: new Date(lostAt).toISOString(),
      // The band the owner answered, and how many hours before the report it can have been. Null: a real time.
      band: band ? band.key : null,
      earliestH: range ? -(range[1] ?? range[0]) : null,
      latestH: range ? -range[0] : null,
    },
    reportedH: hoursAfter(lostAt, c.createdAt),
    timeZone: c.timeZone || null,
    outcome: {
      ...outcomeOf(c, checkIns, lostAt, now),
      foundWhen: c.status === 'REUNITED' ? c.foundWhen || null : null,
      found,
    },
    checkIns,
    sightings: (c.sightings || [])
      .map((s) => ({
        atH: hoursAfter(lostAt, s.sightedAt),
        ...fromLost(origin, s.latitude, s.longitude),
        certainty: s.certaintyLevel ?? null,
        ruledOut: s.witnessState === 'NOT_THE_PET',
      }))
      .filter((s) => s.distanceM != null)
      .sort((a, b) => (a.atH ?? 0) - (b.atH ?? 0)),
    searches: (c.zones || []).flatMap((z) => {
      const heart = fromLost(origin, z.heartLatitude, z.heartLongitude);
      return (z.visits || [])
        .filter((v) => v.outcome === 'SEARCHED' || v.outcome === 'MARKED')
        .map((v) => ({
          ring: z.ring,
          fromM: z.fromMeters,
          toM: z.toMeters,
          bearingFrom: z.bearingFrom,
          bearingTo: z.bearingTo,
          heart,
          outcome: v.outcome,
          startedH: hoursAfter(lostAt, v.startedAt),
          endedH: hoursAfter(lostAt, v.endedAt),
          covered: v.covered || null,
          // Who, as a number within this search: how many people, never who.
          searcher: v.searcherIndex,
        }));
    }),
    tasks: (c.tasks || []).map((t) => ({ kind: t.kind, status: t.status, setH: hoursAfter(lostAt, t.createdAt), doneH: hoursAfter(lostAt, t.doneAt) })),
  };
}

/** Number each search's people 1, 2, 3 in the order they first searched, so the export counts them without naming them. */
export function numberSearchers(zones = []) {
  const order = new Map();
  const visits = zones.flatMap((z) => z.visits || []).sort((a, b) => new Date(a.startedAt || a.createdAt || 0) - new Date(b.startedAt || b.createdAt || 0));
  for (const v of visits) if (!order.has(v.searcherId)) order.set(v.searcherId, order.size + 1);
  return zones.map((z) => ({ ...z, visits: (z.visits || []).map((v) => ({ ...v, searcherIndex: order.get(v.searcherId) })) }));
}
