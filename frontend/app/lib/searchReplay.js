/**
 * A search played back from its start: what the map showed at any moment
 * of it.
 *
 * Everything a search holds has a time (each search of an area, each
 * flyer, each home asked, each sighting), so the map of any moment can be
 * drawn again. Whoever runs the search sees in a few seconds where the
 * pet went, where people were looking then, and which ground nobody had
 * reached. It is the record and nothing more: no guess about the pet.
 *
 * GET .../replay sends the rows (readReplay in searchReplayRead.js);
 * `momentOf` is pure and turns them into what SearchMap draws.
 */
import { RING } from '@/app/lib/searchCircle';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A sighting older than this no longer moves the search, as on the board (freshSightings). */
const SEEN_COUNTS_MS = 3 * DAY_MS;
const ms = (at) => new Date(at).getTime();

/**
 * The search at time `t`: { now, last, areas, sightings, pins, counts }.
 * `replay` is { lost: { lat, lng, at, place }, zones: [{ id, name, ring,
 * minutes, outline, sightingId }], searches: [{ zoneId, startedAt,
 * endedAt, covered, by }], pins, sightings: [{ id, lat, lng, at, place }] }.
 */
export function momentOf(replay, t) {
  const sightings = (replay.sightings || []).filter((s) => ms(s.at) <= t);
  const newest = sightings.filter((s) => t - ms(s.at) <= SEEN_COUNTS_MS).sort((a, b) => ms(b.at) - ms(a.at))[0] || null;
  const zones = replay.zones || [];
  // The ground follows the pet once it was seen outside the ground already drawn: that sighting has sides of its own.
  const moved = Boolean(newest && zones.some((z) => z.sightingId === newest.id && z.ring !== RING.SEEN));
  const searches = (replay.searches || []).filter((v) => ms(v.startedAt || v.endedAt) <= t);
  const areas = zones
    .filter((z) => !z.sightingId || z.sightingId === newest?.id)
    .map((z) => {
      const own = searches.filter((v) => v.zoneId === z.id);
      const on = own.filter((v) => v.startedAt && (!v.endedAt || ms(v.endedAt) > t));
      const past = own.filter((v) => v.endedAt && ms(v.endedAt) <= t).sort((a, b) => ms(b.endedAt) - ms(a.endedAt));
      return {
        ...z,
        earlier: moved && !z.sightingId,
        status: on.length ? 'IN_PROGRESS' : past.length ? 'SEARCHED' : 'UNSEARCHED',
        on: on.length,
        who: on.filter((v) => v.by).map((v) => ({ name: v.by })),
        searchCount: past.length,
        searchedAt: past[0]?.endedAt || null,
        history: past.map((v) => ({ at: v.endedAt, minutes: v.startedAt ? (ms(v.endedAt) - ms(v.startedAt)) / 60000 : null, covered: v.covered || null, by: v.by || null })),
      };
    });
  const pins = (replay.pins || []).filter((p) => ms(p.at) <= t);
  const last = newest ? { kind: 'seen', id: newest.id, lat: newest.lat, lng: newest.lng, at: newest.at, place: newest.place } : { kind: 'lost', ...replay.lost };
  return {
    now: t,
    last,
    areas,
    sightings,
    pins,
    searches: searches.filter((v) => v.endedAt && ms(v.endedAt) <= t).length,
  };
}

/** A stretch in which nothing happened counts as no longer than this while playing, so a night does not take the time of a day. */
const QUIET_MS = 20 * 60 * 1000;
/** How long the clock stands still on each sighting, as a share of the whole: long enough to see the search move. */
const HOLD_SHARE = 0.04;

/** Every moment something happened, in order, from the time the pet was lost to `to`: [{ t, seen }]. */
function happenings(replay, to) {
  const out = [];
  const put = (at, seen = false) => {
    const t = at ? ms(at) : NaN;
    if (Number.isFinite(t) && t <= to) out.push({ t, seen });
  };
  put(replay.lost?.at);
  (replay.sightings || []).forEach((s) => put(s.at, true));
  (replay.searches || []).forEach((v) => {
    put(v.startedAt);
    put(v.endedAt);
  });
  (replay.pins || []).forEach((p) => put(p.at));
  return out.sort((a, b) => a.t - b.t);
}

/**
 * How the time of a search runs while it is played: [{ share, t }], from
 * share 0 (the pet was lost, or the first thing on the record) to share 1
 * (`to`). Empty where there is nothing on the record to play.
 */
export function paceOf(replay, to) {
  const list = happenings(replay, to);
  if (!list.length) return [];
  const gaps = list.map((one, i) => Math.min(QUIET_MS, (i + 1 < list.length ? list[i + 1].t : to) - one.t));
  const whole = gaps.reduce((sum, gap) => sum + gap, 0) || 1;
  const hold = whole * HOLD_SHARE;
  const points = [];
  let at = 0;
  list.forEach((one, i) => {
    points.push({ at, t: one.t });
    if (one.seen) {
      at += hold;
      points.push({ at, t: one.t });
    }
    at += gaps[i];
  });
  points.push({ at, t: to });
  return points.map((p) => ({ share: at ? p.at / at : 1, t: p.t }));
}

/** The time at a share (0 to 1) of the playing. */
export function timeAt(pace, share) {
  if (!pace.length) return null;
  const i = pace.findIndex((p) => p.share >= share);
  if (i === 0) return pace[0].t;
  if (i < 0) return pace[pace.length - 1].t;
  const [a, b] = [pace[i - 1], pace[i]];
  // Two happenings at one time share one place on the line: the later of them is what the map shows.
  return b.share > a.share ? a.t + ((b.t - a.t) * (share - a.share)) / (b.share - a.share) : b.t;
}
