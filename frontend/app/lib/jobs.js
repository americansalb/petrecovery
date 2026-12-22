/**
 * One job at a time. Someone who wants to help a pet says how (on foot,
 * by car, from home, with gear) and when (now for half an hour, now for an
 * hour or more, tonight, the next search party), and the search hands
 * them one job sized to that, with a brief. Every job is a real thing:
 * an area of the search's ground (app/lib/searchZones.js), an open need
 * of the force (app/lib/forceNeeds.js), or the next search party
 * (app/lib/petRoom.js). Nothing is invented to keep people busy.
 *
 * The ground is the search screen's ground, and nobody is given an area
 * of it (founder, 2026-12-22: "show them what has not been searched and
 * let them pick what they're going to search"). So the job for someone on
 * foot or by car is "Pick an area to search", and taking it opens the
 * search screen on the list of areas (app/mission-control, `?action=walk`).
 * The one area named here is one the owner asked this person to search:
 * that is the owner's ask, in the owner's name. (`rankJobs` still reads
 * streets and squares, for rows from before a search was on areas.)
 *
 * `rankJobs` is pure and tested; `pickJob` reads the rows.
 */

import { listNeeds } from '@/app/lib/forceNeeds';
import { nextParty } from '@/app/lib/petRoom';
import { openAreas } from '@/app/lib/searchZones';
import { inWords, rankAreas, RING } from '@/app/lib/searchCircle';
import { distanceMeters, FIRST_PRIORITY } from '@/app/lib/searchGrid';
import { briefFor } from '@/app/lib/brief';
import { agoWords } from '@/app/mission-control/lib/words';

export { briefFor };

export const WAYS = {
  foot: { label: 'On foot', kinds: ['area', 'doors', 'flyers', 'other'] },
  car: { label: 'By car', kinds: ['flyers', 'area', 'other'] },
  home: { label: 'From home', kinds: ['shelter', 'other'] },
  gear: { label: 'With gear', kinds: ['other'] },
};

export const WHENS = {
  now30: { label: 'Now, 30 minutes', minutes: 30 },
  now60: { label: 'Now, an hour or more', minutes: 75 },
  tonight: { label: 'Tonight', minutes: 60 },
  party: { label: 'The next search party', minutes: 120 },
};

/** About how long one block takes on foot, and how many fit in the time given. */
const MINUTES_PER_BLOCK = 20;

function blocksThatFit(when) {
  const minutes = WHENS[when]?.minutes || 30;
  return Math.max(1, Math.min(3, Math.floor(minutes / MINUTES_PER_BLOCK)));
}

function metersAway(near, point) {
  if (!near || point?.lat == null || point?.lng == null) return null;
  return distanceMeters(near, point);
}

function walkText(meters) {
  if (meters == null) return '';
  if (meters < 150) return 'Right where you are';
  if (meters < 1000) return `${Math.round(meters / 50) * 50} m from you`;
  return `${(meters / 1609.344).toFixed(1)} mi from you`;
}

/**
 * Rank what could be done into jobs for this person. Pure.
 *
 * `blocks`: what is open on the board (label, priority, centerLatitude,
 * centerLongitude, and `unit: 'street'` with its own `minutes` where the
 * board is streets).
 * `needs`: open needs as listNeeds gives them (kind, title, taken, peopleNeeded, mine, lat, lng).
 * `party`: the next search party or null. `near`: {lat, lng} of the person, if given.
 */
export function rankJobs({ blocks = [], needs = [], party = null, way = 'foot', when = 'now30', near = null, petName = 'the pet', now = Date.now() }) {
  const kinds = WAYS[way]?.kinds || WAYS.foot.kinds;
  const jobs = [];

  // A search party is a job of its own when that is the time they gave.
  if (when === 'party' && party) {
    jobs.push({
      kind: 'party',
      id: party.id,
      title: `Join the search party for ${petName}`,
      minutes: WHENS.party.minutes,
      why: `${party.goingCount} going so far. Areas to search are handed out when it meets.`,
      score: 1000,
    });
  }

  // Needs the force asked for, matched to the way they can help, nobody on them first.
  const openNeeds = needs.filter((n) => !n.mine && n.taken < n.peopleNeeded && kinds.includes(n.kind || 'other'));
  for (const n of openNeeds) {
    const rank = kinds.indexOf(n.kind || 'other');
    const away = metersAway(near, { lat: n.lat, lng: n.lng });
    const nobody = n.taken === 0;
    jobs.push({
      kind: 'need',
      id: n.id,
      title: n.title,
      minutes: n.kind === 'shelter' ? 10 : 30,
      why: [
        n.byOwner ? 'The owner asked for this.' : null,
        nobody ? 'Nobody is on it yet.' : `${n.taken} of ${n.peopleNeeded} people on it.`,
        away != null ? `${walkText(away)}.` : null,
      ].filter(Boolean).join(' '),
      score: 500 - rank * 60 + (nobody ? 40 : 0) + (n.byOwner ? 30 : 0) - (away != null ? Math.min(away, 3000) / 100 : 0),
    });
  }

  // The board, for feet and cars: a street where the board has streets,
  // otherwise squares. The priority already says "near a sighting". A
  // street is one walk and one person holds one at a time, so a job is
  // one street; squares are smaller and several fit an hour.
  //
  // Ground. Nobody is given an area: the job is to pick one, on the search's own map, which shows when each was
  // last searched. The one exception is an area the owner asked this person to search, which is named as theirs.
  const areas = blocks.filter((b) => b.unit === 'area');
  if ((way === 'foot' || way === 'car') && areas.length) {
    const ranked = rankAreas(areas, (b) => metersAway(near, { lat: b.centerLatitude, lng: b.centerLongitude }) ?? 0);
    const asked = ranked.find((a) => a.askedOfMe) || null;
    const top = ranked[0] || null;
    if (asked) {
      const away = metersAway(near, { lat: asked.centerLatitude, lng: asked.centerLongitude });
      const place = inWords(asked.label);
      const marks = (asked.landmarks || []).slice(0, 2);
      jobs.push({
        kind: 'block',
        id: asked.id,
        cellIds: [asked.id],
        unit: 'area',
        labels: [asked.label],
        title: way === 'car' ? `Drive ${place}` : `Search ${place}`,
        minutes: asked.minutes || 30,
        // Facts about this area only.
        why: [
          `${petName}'s owner asked you to search it.`,
          asked.reach ? `${asked.reach}${marks.length ? `, around ${marks.join(' and ')}` : ''}.` : null,
          // A search is said with its age, and never as if it lasted: the ground fades (CLAUDE.md, "Searched" is a
          // record, and it fades). Where the time is not known, nothing is said about a search at all.
          asked.on > 0
            ? `${asked.on === 1 ? '1 person is' : `${asked.on} people are`} searching it now, and there is room for more.`
            : asked.status === 'NEEDS_REVISIT' || asked.again
              ? asked.searchedAt
                ? `It was last searched ${agoWords(asked.searchedAt, now)} and is down for another look.`
                : 'It is down for another look.'
              : asked.searchCount > 0
                ? asked.searchedAt
                  ? `It has been searched ${asked.searchCount === 1 ? 'once' : asked.searchCount === 2 ? 'twice' : `${asked.searchCount} times`}, the last time ${agoWords(asked.searchedAt, now)}.`
                  : null
                : 'Nobody has searched it.',
          away != null ? `${walkText(away)}.` : null,
        ].filter(Boolean).join(' '),
        score: (way === 'foot' ? 400 : 200) + (asked.priority || 0) * 10 - (away != null ? Math.min(away, 3000) / 100 : 0),
      });
    } else if (top) {
      // What is said here is how many areas nobody has searched, which does not fade. A search is said with its
      // age, on the list this opens, and never here as if it lasted (CLAUDE.md, "Searched" is a record, and it
      // fades): with every area searched at some time, nothing is said about searches at all.
      // Counted over the circle's own areas, as the search screen counts them: the circle round a sighting is a
      // place one person goes to, and is in the list with the rest.
      const own = areas.filter((a) => a.ring !== RING.SEEN);
      const counted = own.length ? own : areas;
      const never = counted.filter((a) => !(a.searchCount > 0)).length;
      const first = ranked.find((a) => (a.priority || 0) >= FIRST_PRIORITY) || null;
      const minutes = areas.map((a) => a.minutes).filter(Number.isFinite);
      jobs.push({
        kind: 'block',
        // No area is picked here: the person picks their own on the search screen.
        pick: true,
        id: null,
        cellIds: [],
        unit: 'area',
        labels: [],
        title: way === 'car' ? 'Pick an area to drive' : 'Pick an area to search',
        // The shortest and the longest: which it is depends on the area they pick.
        minutes: minutes.length ? Math.min(...minutes) : 30,
        minutesMost: minutes.length ? Math.max(...minutes) : 30,
        why: [
          never === 0 ? null : never === counted.length ? (counted.length === 1 ? 'Nobody has searched yet.' : `None of the ${counted.length} areas has been searched yet.`) : `${never} of the ${counted.length} areas ${never === 1 ? 'has' : 'have'} not been searched yet.`,
          first ? `${petName}'s owner asked for ${inWords(first.label)} to be searched first.` : null,
          'The list shows when each area was last searched, and you pick which one.',
        ].filter(Boolean).join(' '),
        score: (way === 'foot' ? 400 : 200) + (top.priority || 0) * 10,
      });
    }
  } else if (way === 'foot' || way === 'car') {
    const streets = blocks.some((b) => b.unit === 'street');
    const count = way === 'car' || streets ? 1 : blocksThatFit(when);
    const sorted = blocks
      .map((b) => ({ ...b, away: metersAway(near, { lat: b.centerLatitude, lng: b.centerLongitude }) }))
      .sort((a, b) => (b.priority || 0) - (a.priority || 0) || (a.away ?? 1e9) - (b.away ?? 1e9));
    if (sorted.length) {
      const picked = sorted.slice(0, count);
      const hot = (picked[0].priority || 0) >= 8;
      // Sent to first by the owner, from the desk (app/lib/searchBoard.js).
      const asked = (picked[0].priority || 0) >= FIRST_PRIORITY;
      // Walked once and put up for another look: it has been walked, so it never reads "nobody has walked it".
      const again = picked[0].status === 'NEEDS_REVISIT';
      const labels = picked.map((b) => b.label);
      const title = labels.length === 1 ? `Walk ${labels[0]}` : `Walk ${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
      jobs.push({
        kind: 'block',
        id: picked[0].id,
        cellIds: picked.map((b) => b.id),
        unit: streets ? 'street' : 'block',
        labels,
        // A street's name keeps its capitals; a square's letter name reads the same either way.
        title: way === 'car' ? `Drive the edge of the area, then ${streets ? `walk ${labels[0]}` : title.toLowerCase()}` : title,
        minutes: picked.reduce((sum, b) => sum + (b.minutes || MINUTES_PER_BLOCK), 0),
        why: [
          asked ? `${petName}'s owner asked for it to be walked first.` : hot ? `Close to where ${petName} was lost or seen.` : null,
          again ? 'It has been walked and is down for another look.' : 'Nobody has walked it.',
          picked[0].away != null ? `${walkText(picked[0].away)}.` : null,
        ].filter(Boolean).join(' '),
        score: (way === 'foot' ? 400 : 200) + (picked[0].priority || 0) * 10 - (picked[0].away != null ? Math.min(picked[0].away, 3000) / 100 : 0),
      });
    }
  }

  jobs.sort((a, b) => b.score - a.score);
  return jobs;
}


/**
 * The one job for this person, and a few alternatives. `member` is whether
 * they are in the force looking for the pet (needs and the party are for
 * members; blocks are for anyone signed in).
 */
export async function pickJob({ pet, forceId, userId, member, way = 'foot', when = 'now30', near = null, now = new Date() }) {
  const [blocks, needs, party] = await Promise.all([
    // The areas this person could pick, without a sighting's circle that has its one person.
    way === 'foot' || way === 'car' ? openAreas(pet.id, { viewer: userId || null }) : [],
    forceId && member ? listNeeds(forceId, { userId, member, caseId: pet.id }) : [],
    forceId && member && when === 'party' ? nextParty(forceId, pet.id, { userId, member, now }) : null,
  ]);
  const jobs = rankJobs({ blocks, needs, party, way, when, near, petName: pet.petName || 'the pet', now: new Date(now).getTime() });
  const [job, ...rest] = jobs;
  return {
    job: job || null,
    alternatives: rest.slice(0, 3),
    brief: briefFor({ way, pet }),
    way: WAYS[way]?.label || WAYS.foot.label,
    when: WHENS[when]?.label || WHENS.now30.label,
  };
}
