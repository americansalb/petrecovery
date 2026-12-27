/**
 * A pet's page (app/cases/[caseNumber]) is the one place where everyone
 * helping with that pet meets. This reads what the Rescue Force looking for
 * the pet has for it: the force, the pet's open needs and the ones already
 * done, the next search party, how many people have an area of the search
 * now, the ground of the search (which areas were searched and when,
 * app/lib/forceGround.js), and the force's other pets.
 * GET /api/public/missions/[caseNumber]/help serves it to the page and to
 * the phone apps.
 *
 * Public, like the force's own page. Need notes, where the viewer stands on
 * each need, where a search party meets and who took an area are for
 * members of the force: a post can hold an address (SEC-12, the rule the
 * Discussion follows).
 *
 * The pet's page is the force's page flown in to one pet (founder,
 * 2026-12-27: "the rescue forces page and the individual pet page have to
 * be integrated into a single thing"), so the server page asks here which
 * force that is (`findPetForce`) and draws that force's page around the pet.
 */

import prisma from '@/app/lib/prisma';
import { listNeeds, recentNeedActivity } from '@/app/lib/forceNeeds';
import { caseStatus, caseTitle } from '@/app/lib/caseLabels';
import { isCaseOpen } from '@/app/lib/caseStatus';
import { whenText } from '@/app/lib/forcePage';
import { readForceGround } from '@/app/lib/forceGround';

const LIVE_ASSIGNMENTS = ['ACCEPTED', 'ACTIVE', 'STANDBY'];
const OPEN_CASES = ['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED'];
// Out searching now: recording a walk in the last half hour, or on an area
// of the search's ground started in the last two hours (a square claimed in
// that time counts the same, for a search from before it was on areas).
const WALK_WINDOW_MS = 30 * 60 * 1000;
const CLAIM_WINDOW_MS = 2 * 3600 * 1000;
const OTHERS_SHOWN = 8;
const CASE_ID = /^c[a-z0-9]{24}$/;

const OTHER_FIELDS = {
  id: true,
  caseNumber: true,
  status: true,
  reportType: true,
  resolution: true,
  petName: true,
  petSpecies: true,
  petPhotoUrl: true,
  lastSeenAt: true,
  createdAt: true,
  resolvedAt: true,
};

/** People searching for the pet right now, each counted once. */
export async function searchingNow(caseId, now = new Date()) {
  const walkSince = new Date(now.getTime() - WALK_WINDOW_MS);
  const claimSince = new Date(now.getTime() - CLAIM_WINDOW_MS);
  const [walks, claims, onAreas] = await Promise.all([
    prisma.searchSession.findMany({
      where: {
        missionId: caseId,
        status: 'ACTIVE',
        OR: [{ lastLocationUpdate: { gte: walkSince } }, { startedAt: { gte: walkSince } }],
      },
      select: { userId: true },
    }),
    prisma.gridCell.findMany({
      where: { grid: { caseId }, status: 'IN_PROGRESS', claimedAt: { gte: claimSince } },
      select: { claimedById: true },
    }),
    // On an area of the search's ground now (app/lib/searchZones.js). A helper with no account is "v:" and
    // their own id there, so each is one person.
    prisma.searchZoneVisit.findMany({
      where: { caseId, endedAt: null, startedAt: { gte: claimSince } },
      select: { searcherId: true },
    }),
  ]);
  const people = new Set([...walks.map((w) => w.userId), ...claims.map((c) => c.claimedById), ...onAreas.map((v) => v.searcherId)].filter(Boolean));
  // A walk recorded without an account is still a person out searching.
  return people.size + walks.filter((w) => !w.userId).length;
}

/** The pet's next search party. Where it meets only for members. */
export async function nextParty(forceId, caseId, { userId, member, now }) {
  const post = await prisma.squadPost.findFirst({
    where: { rescueSquadId: forceId, caseId, isDeleted: false, topic: 'SEARCH_PARTY', eventAt: { gte: now } },
    orderBy: { eventAt: 'asc' },
    select: {
      id: true,
      eventAt: true,
      eventPlace: true,
      _count: { select: { going: true } },
      ...(userId && { going: { where: { userId }, select: { id: true } } }),
    },
  });
  if (!post) return null;
  return {
    id: post.id,
    at: post.eventAt.toISOString(),
    place: member ? post.eventPlace : null,
    goingCount: post._count.going,
    iAmGoing: Boolean(post.going?.length),
  };
}

/** The force's other pets: still missing first, newest first, then the latest home. */
async function otherPets(forceId, caseId) {
  const rows = await prisma.caseAssignment.findMany({
    where: {
      rescueSquadId: forceId,
      missionId: { not: caseId },
      OR: [{ status: { in: LIVE_ASSIGNMENTS }, case: { status: { in: OPEN_CASES } } }, { case: { status: 'REUNITED' } }],
    },
    orderBy: { case: { lastSeenAt: 'desc' } },
    select: { case: { select: OTHER_FIELDS } },
    take: 40,
  });
  const pets = rows.map((r) => ({ c: r.case, key: caseStatus(r.case).key }));
  const at = (d) => (d ? new Date(d).getTime() : 0);
  const live = pets
    .filter((p) => p.key === 'lost' || p.key === 'found')
    .sort((a, b) => at(b.c.lastSeenAt || b.c.createdAt) - at(a.c.lastSeenAt || a.c.createdAt));
  const home = pets.filter((p) => p.key === 'home').sort((a, b) => at(b.c.resolvedAt) - at(a.c.resolvedAt));
  return [...live, ...home].slice(0, OTHERS_SHOWN).map(({ c, key }) => ({
    caseNumber: c.caseNumber,
    name: caseTitle(c),
    species: c.petSpecies || null,
    photo: c.petPhotoUrl || null,
    status: key,
    when: whenText(c, key),
  }));
}

/**
 * The force looking for a pet, as this viewer sees it: their own force when
 * they are in one, else the first to take the pet on. `{ force: null }`
 * when no force has it.
 */
export async function forceOfPet(petId, userId = null) {
  const assignments = await prisma.caseAssignment.findMany({
    where: { missionId: petId, status: { not: 'WITHDRAWN' }, rescueSquad: { is: { isDeleted: false } } },
    orderBy: { acceptedAt: 'asc' },
    select: { rescueSquad: { select: { id: true, name: true } } },
  });
  const forces = assignments.map((a) => a.rescueSquad).filter(Boolean);
  if (!forces.length) return { force: null, member: false };
  const memberships = userId
    ? await prisma.rescueForceMember.findMany({
        where: { userId, isActive: true, rescueSquadId: { in: forces.map((f) => f.id) } },
        select: { rescueSquadId: true },
      })
    : [];
  const mine = new Set(memberships.map((m) => m.rescueSquadId));
  const force = forces.find((f) => mine.has(f.id)) || forces[0];
  return { force: { id: force.id, name: force.name }, member: mine.has(force.id) };
}

const petWhere = (caseRef) => (CASE_ID.test(String(caseRef)) ? { id: caseRef } : { caseNumber: String(caseRef) });

/**
 * Which force's page a pet's page is drawn inside, for the server page
 * (app/cases/[caseNumber]/page.js): `{ caseNumber, forceId }`, with
 * `forceId` null when no force has the pet, or null when there is no such
 * pet. `caseRef` is a case number or a case id.
 */
export async function findPetForce(caseRef, { userId = null } = {}) {
  const pet = await prisma.case.findUnique({ where: petWhere(caseRef), select: { id: true, caseNumber: true } });
  if (!pet) return null;
  const { force } = await forceOfPet(pet.id, userId);
  return { caseNumber: pet.caseNumber, forceId: force ? force.id : null };
}

/**
 * Everything the pet's page shows about the force looking for it, or null
 * when there is no such pet. `caseRef` is a case number or a case id.
 */
export async function getPetRoom(caseRef, { userId = null, now = new Date() } = {}) {
  const pet = await prisma.case.findUnique({
    where: petWhere(caseRef),
    select: {
      id: true,
      caseNumber: true,
      status: true,
      reportType: true,
      petName: true,
      petSpecies: true,
      lastSeenLatitude: true,
      lastSeenLongitude: true,
      reporter: { select: { firstName: true } },
      missionControl: { select: { ownerStatus: true, ownerLastUpdate: true } },
    },
  });
  if (!pet) return null;
  // What the owner last said they are doing (Mission Control's owner status), with when they said it.
  const owner = pet.missionControl?.ownerStatus
    ? { name: (pet.reporter?.firstName || '').trim() || 'The owner', status: pet.missionControl.ownerStatus, since: pet.missionControl.ownerLastUpdate?.toISOString() || null }
    : null;

  const open = isCaseOpen(pet.status);
  const [{ force, member }, searching] = await Promise.all([forceOfPet(pet.id, userId), open ? searchingNow(pet.id, now) : 0]);

  // The ground of the search, for a pet still lost with a place on the map. Read only (app/lib/forceGround.js):
  // it never starts a search's areas. Who took an area goes to members of the force, as on the force's page.
  const lost = open && pet.reportType !== 'FOUND' && pet.lastSeenLatitude != null && pet.lastSeenLongitude != null;
  const ground = () =>
    lost
      ? readForceGround([{ id: pet.id, caseNumber: pet.caseNumber, name: caseTitle(pet), lat: pet.lastSeenLatitude, lng: pet.lastSeenLongitude }], { withNames: member, now: now.getTime() })
          .then((g) => g.searches[0] || null)
          .catch(() => null)
      : null;

  const empty = { force: null, member: false, needs: [], done: [], party: null, searchingNow: searching, others: [], owner, search: null };
  if (!force) return { ...empty, search: await ground() };

  const [needs, done, party, others, search] = await Promise.all([
    open ? listNeeds(force.id, { userId: member ? userId : null, member, caseId: pet.id }) : [],
    recentNeedActivity(force.id, { userId, caseId: pet.id, take: 10 }),
    open ? nextParty(force.id, pet.id, { userId: member ? userId : null, member, now }) : null,
    otherPets(force.id, pet.id),
    ground(),
  ]);

  return { ...empty, force, member, needs, done, party, others, search };
}
