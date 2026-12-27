/**
 * What the Pets tab of a Rescue Force's page shows beside its map
 * (app/rescue-forces/[id]/(tabs)/PetsTab.js): for each lost pet, what is
 * known about its search right now; which pet needs people most; the
 * needs nobody has taken; the next search party; the latest from the
 * discussion; and a pet that came home in the last two days.
 *
 * Read only, like the ground it is built on (app/lib/forceGround.js).
 * What a visitor sees is counts and places already public on each pet's
 * page. A member also sees first names, where a search party meets and
 * the discussion, which are the force's own (SEC-12).
 *
 * Times are sent as words that do not depend on a time zone ("12 min
 * ago") or as ISO strings the browser turns into a clock time, because
 * the server's clock is not the reader's.
 */

import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import prisma from '@/app/lib/prisma';
import { temperamentOf } from '@/app/lib/brief';
import { timeAgo } from '@/app/lib/caseLabels';
import { kindOf, petLine } from '@/app/lib/forceFeed';
import { readForcesAround } from '@/app/lib/forceAround';
import { readForceGround, FRESH_HOURS } from '@/app/lib/forceGround';
import { forceGuide } from '@/app/lib/forceGuide';
import { listNeeds } from '@/app/lib/forceNeeds';
import { nearText } from '@/app/lib/forcePage';
import { inWords } from '@/app/lib/searchCircle';
import { leftNoPrints } from '@/app/lib/searchZones';
import { trailOf } from '@/app/lib/trail';
import { agoShort } from '@/app/mission-control/lib/ground';

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long a pet that came home is said so at the top of the page. */
export const HOME_NEWS_MS = 2 * DAY_MS;
const NEEDS_SHOWN = 2;
const POSTS_SHOWN = 3;
const POST_WORDS = 110;
/** How many rows "Where to search next" holds. */
export const NEXT_SHOWN = 3;

const clip = (text, max) => {
  const flat = String(text || '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
};

/**
 * Which lost pet the page leads with: the one seen most lately in the last
 * day, or else the one lost most lately (the order `pets` is already in).
 */
export function pickPet(lost = [], ground = { searches: [] }, now = Date.now()) {
  const seenAt = new Map(ground.searches.map((s) => [s.caseId, s.seen?.at ? new Date(s.seen.at).getTime() : 0]));
  const lately = lost
    .map((p) => ({ id: p.id, at: seenAt.get(p.id) || 0 }))
    .filter((p) => p.at && now - p.at <= DAY_MS)
    .sort((a, b) => b.at - a.at);
  return lately[0]?.id || lost[0]?.id || null;
}

/**
 * "Seen 12 min ago near Burnet Rd" for a search's latest sighting, or ''
 * with none. One the search no longer follows (`fresh` false) is said as
 * the last time the pet was seen, "Last seen 39 days ago near Pine Ln", so
 * an old sighting does not read as news.
 */
export function seenWords(seen, now = Date.now()) {
  if (!seen?.at) return '';
  const near = nearText(seen.address).replace(/^Near /, ' near ');
  return `${seen.fresh === false ? 'Last seen' : 'Seen'} ${agoShort(seen.at, now)}${near}`;
}

/**
 * Where one more person helps most, across every lost pet of the force
 * (founder, 2026-12-27: "where recommended searches are"; picked on the
 * canvas as "Where to search next"). One row a pet, at most `max`:
 * `{ id, caseNumber, name, photo, species, title, note, key, go }`.
 *
 * First a place a pet was seen lately that nobody has gone to, the latest
 * sighting first. Then a pet nobody has searched for at all: its search is
 * set out when someone asks to search, so its row has no area yet (`key`
 * is ''). Then an area nobody has searched, then the area searched longest
 * ago. Within each, the pet lost most lately comes first, which is the
 * order `lost` is in. The area is the one the search's own order gives
 * next (`next` on app/lib/forceGround.js), so the row opens the card it
 * names. A pet with no place on the map has no ground to search and no row.
 */
export function whereNext(lost = [], ground = { searches: [] }, { max = NEXT_SHOWN, now = Date.now() } = {}) {
  const searchOf = new Map((ground.searches || []).map((s) => [s.caseId, s]));
  const at = (d) => (d ? new Date(d).getTime() : 0);
  const rows = [];
  lost.forEach((pet, i) => {
    const search = searchOf.get(pet.id);
    if (!search) return;
    const next = search.next || null;
    const base = { id: pet.id, caseNumber: pet.caseNumber, name: pet.name, photo: pet.photo || null, species: pet.species || null };
    if (!search.started) {
      rows.push({ ...base, title: pet.name, note: 'Nobody has searched yet.', key: '', go: false, group: 1, order: i });
      return;
    }
    // Every area of the search is someone's, or the search has none to give.
    if (!next) return;
    if (next.seen) {
      // When it was seen, in the words the pet's card on this page uses ("Seen 6 h ago"): the area's own line
      // counts whole hours ("Seen 5 hours ago"), and the two stood side by side saying different things.
      const how = String(next.line || '').replace(/^Seen [^.]*\.\s*/, '');
      const when = next.seenAt ? `Seen ${agoShort(next.seenAt, now)}. ` : '';
      rows.push({ ...base, title: `${pet.name}: the sighting`, note: `${when}${how}.`, key: next.key, go: true, group: 0, order: -at(next.seenAt || search.seen?.at) });
      return;
    }
    rows.push({
      ...base,
      title: `${pet.name}: ${inWords(next.name)}`,
      note: `${next.line}.`,
      key: next.key,
      go: false,
      group: next.needs ? 2 : 3,
      order: next.needs ? i : at(next.searchedAt),
    });
  });
  return rows
    .sort((a, b) => a.group - b.group || a.order - b.order)
    .slice(0, max)
    .map(({ group, order, ...row }) => row);
}

/**
 * The reader's own paw prints on the force's searches, for the goal card
 * (the canvas drew "Your paw prints: 12. Tracker on Maximilian's search"):
 * the search they have the most on, since a rank is of one pet's search
 * (app/lib/trail.js). `visits` are their finished searches of these pets,
 * each with its area's minutes; a search far shorter than its area takes
 * leaves none, as on the search's own board. Null before the first print.
 * `{ paws, rank, name, caseNumber }`.
 */
export function myPrints(visits = [], lost = [], userId = null) {
  if (!userId || !visits.length) return null;
  const byPet = new Map();
  for (const v of visits) {
    if (!v || v.searcherId !== userId) continue;
    const list = byPet.get(v.caseId) || [];
    list.push({ ...v, short: leftNoPrints(v, v.zone?.minutes) });
    byPet.set(v.caseId, list);
  }
  let best = null;
  // The pets in the page's own order, so two searches with the same count name the one lost most lately.
  for (const pet of lost) {
    const mine = byPet.has(pet.id) ? trailOf(byPet.get(pet.id), userId).mine : null;
    if (mine?.paws > 0 && (!best || mine.paws > best.paws)) best = { paws: mine.paws, rank: mine.rank, name: pet.name, caseNumber: pet.caseNumber };
  }
  return best;
}

/** "2 areas taken. 3 of 5 searched in the last 12 hours.", from what the ground read counted. */
export function groundWords(search, hours = FRESH_HOURS) {
  if (!search?.started || !search.total) return 'No area has been searched yet.';
  const taken = search.taken === 0 ? 'No area taken.' : search.taken === 1 ? '1 area taken.' : `${search.taken} areas taken.`;
  return `${taken} ${search.searched} of ${search.total} searched in the last ${hours} hours.`;
}

export async function readForceToday(forceId, data, { now = Date.now() } = {}) {
  const member = Boolean(data.viewer.isMember || data.viewer.isAdmin);
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id || null;
  const lost = data.pets.filter((p) => p.status === 'lost');
  const home = data.pets.filter((p) => p.status === 'home');

  const [ground, needs, partyRow, postRows, caseRows, homeRow, dutyRows, around, myVisits] = await Promise.all([
    readForceGround(lost, { withNames: member, now }),
    listNeeds(forceId, { userId: data.viewer.isMember ? userId : null, member }),
    prisma.squadPost.findFirst({
      where: { rescueSquadId: forceId, isDeleted: false, topic: 'SEARCH_PARTY', eventAt: { gte: new Date(now) } },
      orderBy: { eventAt: 'asc' },
      select: { id: true, caseId: true, eventAt: true, eventPlace: true, _count: { select: { going: true } } },
    }),
    member
      ? prisma.squadPost.findMany({
          where: { rescueSquadId: forceId, isDeleted: false },
          orderBy: { createdAt: 'desc' },
          take: POSTS_SHOWN,
          select: { id: true, title: true, content: true, kind: true, topic: true, createdAt: true, author: { select: { firstName: true } } },
        })
      : null,
    lost.length
      ? prisma.case.findMany({
          where: { id: { in: lost.map((p) => p.id) } },
          select: { id: true, petName: true, petSpecies: true, petBreed: true, petColor: true, details: true },
        })
      : [],
    home.length
      ? prisma.case.findFirst({
          where: { id: { in: home.map((p) => p.id) }, resolvedAt: { gte: new Date(now - HOME_NEWS_MS) } },
          orderBy: { resolvedAt: 'desc' },
          select: { id: true },
        })
      : null,
    // Which members are on duty now, by the id the page already knows them by (no account ids).
    prisma.rescueForceMember.findMany({
      where: { rescueSquadId: forceId, isActive: true, onDutyUntil: { gt: new Date(now) } },
      orderBy: { onDutyUntil: 'desc' },
      take: 12,
      select: { id: true },
    }),
    // The forces whose areas border this one, for the map (app/lib/forceAround.js). Never throws.
    readForcesAround(data.force),
    // The reader's own finished searches of these pets, for their paw prints. Theirs alone: nobody else's are read.
    userId && lost.length
      ? prisma.searchZoneVisit
          .findMany({
            where: { caseId: { in: lost.map((p) => p.id) }, searcherId: userId, outcome: 'SEARCHED', endedAt: { not: null } },
            orderBy: { endedAt: 'desc' },
            take: 400,
            select: { caseId: true, searcherId: true, outcome: true, covered: true, startedAt: true, endedAt: true, zone: { select: { minutes: true } } },
          })
          .catch(() => [])
      : [],
  ]);

  const iAmGoing =
    partyRow && userId && data.viewer.isMember
      ? Boolean(await prisma.squadPostGoing.findFirst({ where: { postId: partyRow.id, userId }, select: { postId: true } }))
      : false;
  const party = partyRow
    ? {
        id: partyRow.id,
        caseId: partyRow.caseId || null,
        at: partyRow.eventAt.toISOString(),
        petName: data.pets.find((p) => p.id === partyRow.caseId)?.name || null,
        // Members see where to meet; everyone else sees that there is one.
        place: member ? partyRow.eventPlace || null : null,
        going: partyRow._count?.going || 0,
        iAmGoing,
      }
    : null;

  const searchOf = new Map(ground.searches.map((s) => [s.caseId, s]));
  const rowOf = new Map((caseRows || []).map((c) => [c.id, c]));
  const cards = {};
  for (const pet of lost) {
    const row = rowOf.get(pet.id) || null;
    const search = searchOf.get(pet.id) || null;
    const guide = row
      ? forceGuide({
          pet: { petName: row.petName, petSpecies: row.petSpecies, temperament: temperamentOf(row) },
          search,
          party: party && party.caseId === pet.id ? { at: party.at, going: party.going } : null,
        })
      : null;
    cards[pet.id] = {
      what: row ? petLine(row) : '',
      seen: seenWords(search?.seen, now),
      seenFresh: Boolean(search?.seen?.fresh),
      facts: groundWords(search),
      taken: search?.taken || 0,
      searched: search?.searched || 0,
      fresh: search?.fresh || 0,
      total: search?.total || 0,
      started: Boolean(search?.started),
      guide,
    };
  }

  const homePet = homeRow ? home.find((p) => p.id === homeRow.id) || null : null;

  return {
    ground,
    cards,
    pick: pickPet(lost, ground, now),
    next: whereNext(lost, ground, { now }),
    around,
    // Null for someone not signed in, and before their first print.
    prints: myPrints(myVisits || [], lost, userId),
    needs: needs.slice(0, NEEDS_SHOWN).map((n) => ({
      id: n.id,
      title: n.title,
      pet: n.pet ? { name: n.pet.name, photo: n.pet.photo } : null,
      asked: `Asked ${timeAgo(n.askedAt)}`,
      byOwner: Boolean(n.byOwner),
      peopleNeeded: n.peopleNeeded,
      taken: n.taken,
      mine: n.mine,
    })),
    needsMore: Math.max(0, needs.length - NEEDS_SHOWN),
    party,
    // Null for someone who cannot read the discussion; a list, possibly empty, for a member.
    posts: postRows
      ? postRows.map((p) => {
          const kind = kindOf(p);
          return {
            id: p.id,
            kind,
            by: kind ? null : (p.author?.firstName || '').trim() || 'A member',
            text: kind ? clip(p.title || p.content, POST_WORDS) : clip(p.content || p.title, POST_WORDS),
            ago: agoShort(p.createdAt, now),
          };
        })
      : null,
    home: homePet ? { id: homePet.id, name: homePet.name, caseNumber: homePet.caseNumber, photo: homePet.photo } : null,
    onDuty: (dutyRows || []).map((m) => m.id),
    freshHours: FRESH_HOURS,
  };
}
