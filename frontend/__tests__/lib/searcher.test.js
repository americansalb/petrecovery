/**
 * Who is searching (app/lib/searcher.js): the one place a request becomes
 * a person on a pet's search.
 *
 * Three things ride on it. `seesNames`: the owner and the forces looking
 * for the pet see who is on each street, and nobody else does. `leads`:
 * the owner, and nobody else, runs the search from the desk: steers it,
 * asks a named helper to walk a street, writes to them. A command role in
 * a Rescue Force does not, because nobody has to agree to one: a force
 * with no leader gives the role to any member who asks, and anyone can
 * found a force. Joining a force takes one tap, so membership opens first
 * names and nothing more. `isOwner` is the pet's
 * reporter alone, and it is what answering a sighting asks for. And a
 * helper without an account is the pair of an id and the device key they
 * joined with: the id alone is nobody.
 */

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: {
    user: { findUnique: jest.fn() },
    case: { findUnique: jest.fn() },
    caseAssignment: { findMany: jest.fn() },
    rescueForceMember: { findMany: jest.fn() },
    missionVolunteer: { findFirst: jest.fn() },
  },
}));
jest.mock('@/app/lib/auth', () => ({ __esModule: true, authOptions: {} }));
jest.mock('next-auth', () => ({ __esModule: true, getServerSession: jest.fn() }));

import prisma from '@/app/lib/prisma';
import { WAIVER_VERSION } from '@/app/lib/waiverVersion';
import { getServerSession } from 'next-auth';
import { searcherFor } from '@/app/lib/searcher';
import { FORCE_COMMAND_ROLES } from '@/app/lib/forceRoles';

const CASE = 'case-max';
const request = (headers = {}) => new Request('http://localhost/api/mission/case-max/board', { headers });

beforeEach(() => {
  jest.clearAllMocks();
  getServerSession.mockResolvedValue(null);
  prisma.user.findUnique.mockResolvedValue({ firstName: 'Sarah Jane', waiverAcceptedAt: new Date(), waiverVersionAccepted: WAIVER_VERSION });
  prisma.case.findUnique.mockResolvedValue({ reporterId: 'user-avery' });
  prisma.caseAssignment.findMany.mockResolvedValue([{ rescueSquadId: 'force-1' }]);
  prisma.rescueForceMember.findMany.mockResolvedValue([]);
  prisma.missionVolunteer.findFirst.mockResolvedValue(null);
});

test('someone only looking is nobody', async () => {
  expect(await searcherFor(request(), CASE)).toBeNull();
});

test('the owner sees names, leads, and needs no waiver for their own pet', async () => {
  getServerSession.mockResolvedValue({ user: { id: 'user-avery' } });
  prisma.user.findUnique.mockResolvedValue({ firstName: 'Avery', waiverAcceptedAt: null });
  expect(await searcherFor(request(), CASE)).toEqual({ id: 'user-avery', kind: 'user', userId: 'user-avery', volunteerId: null, firstName: 'Avery', isOwner: true, waiver: true, signedBefore: false, seesNames: true, leads: true, admin: false });
  // No force is consulted for the owner.
  expect(prisma.rescueForceMember.findMany).not.toHaveBeenCalled();
});

test('a member of a force looking for the pet sees names, and neither leads nor is the owner', async () => {
  getServerSession.mockResolvedValue({ user: { id: 'user-mike' } });
  prisma.rescueForceMember.findMany.mockResolvedValue([{ role: 'MEMBER' }]);
  const who = await searcherFor(request(), CASE);
  expect(who).toMatchObject({ firstName: 'Sarah', isOwner: false, seesNames: true, leads: false });
  expect(prisma.rescueForceMember.findMany).toHaveBeenCalledWith({ where: { userId: 'user-mike', isActive: true, rescueSquadId: { in: ['force-1'] } }, select: { role: true } });
});

test.each(FORCE_COMMAND_ROLES)('a %s of such a force sees names like any member, and does not run the search', async (role) => {
  // A stranger reaches this role in two taps where a force has no leader (join, then claim leadership), and by
  // founding a force for a town. None of that is the owner's doing, so none of it runs the owner's search.
  getServerSession.mockResolvedValue({ user: { id: 'user-sarah' } });
  prisma.rescueForceMember.findMany.mockResolvedValue([{ role: 'MEMBER' }, { role }]);
  expect(await searcherFor(request(), CASE)).toMatchObject({ seesNames: true, leads: false, isOwner: false });
});

test('running a search is not read from a force role anywhere in the file', () => {
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'app', 'lib', 'searcher.js'), 'utf8');
  // The owner, the site's own admin (a role on the account itself), and the one person the owner handed the
  // search to: never a role in a force.
  expect(source).toMatch(/leads: isOwner \|\| admin \|\| handed,/);
  expect(source).toMatch(/const handed = !isOwner && Boolean\(pet\?\.leadId\) && pet\.leadId === userId;/);
  expect(source).toMatch(/const admin = user\.role === 'ADMIN';/);
  expect(source).not.toMatch(/FORCE_COMMAND_ROLES/);
});

test('leading a force that is not looking for this pet counts for nothing here', async () => {
  getServerSession.mockResolvedValue({ user: { id: 'user-sarah' } });
  prisma.caseAssignment.findMany.mockResolvedValue([]);
  expect(await searcherFor(request(), CASE)).toMatchObject({ isOwner: false, seesNames: false, leads: false });
  expect(prisma.rescueForceMember.findMany).not.toHaveBeenCalled();
});

test('a helper without an account is the pair of their id and the device key, for this pet', async () => {
  prisma.missionVolunteer.findFirst.mockResolvedValue({ id: 'vol-1', displayName: 'Dana Smith', waiverAcceptedAt: new Date(), waiverVersionAccepted: WAIVER_VERSION });
  const who = await searcherFor(request({ 'x-volunteer-id': 'vol-1', 'x-volunteer-key': 'dev_abc' }), CASE);
  expect(who).toEqual({ id: 'v:vol-1', kind: 'volunteer', userId: null, volunteerId: 'vol-1', firstName: 'Dana', isOwner: false, waiver: true, signedBefore: true, seesNames: false, leads: false });
  expect(prisma.missionVolunteer.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'vol-1', odId: 'dev_abc', mission: { caseId: CASE } } }));
});

test('the id alone, or the key alone, is nobody', async () => {
  prisma.missionVolunteer.findFirst.mockResolvedValue({ id: 'vol-1', displayName: 'Dana', waiverAcceptedAt: new Date(), waiverVersionAccepted: WAIVER_VERSION });
  expect(await searcherFor(request({ 'x-volunteer-id': 'vol-1' }), CASE)).toBeNull();
  expect(await searcherFor(request({ 'x-volunteer-key': 'dev_abc' }), CASE)).toBeNull();
  expect(prisma.missionVolunteer.findFirst).not.toHaveBeenCalled();
});

test('the site\'s own admin runs any search: an account an existing admin made one, never a role someone gives themselves', async () => {
  getServerSession.mockResolvedValue({ user: { id: 'user-root' } });
  prisma.user.findUnique.mockResolvedValue({ firstName: 'Root', waiverAcceptedAt: null, role: 'ADMIN' });
  const who = await searcherFor(request(), CASE);
  expect(who).toMatchObject({ id: 'user-root', isOwner: false, leads: true, seesNames: true, admin: true });
  // Not the owner: answering a sighting, and writing to everyone in the owner's name, stay the owner's.
  expect(who.isOwner).toBe(false);
  // The role is read from the account's own row, never from what the request says about itself.
  expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 'user-root' }, select: { firstName: true, waiverAcceptedAt: true, waiverVersionAccepted: true, role: true } });
  // Every other role runs nothing.
  for (const role of ['USER', 'GUEST', 'PATROL', 'MODERATOR']) {
    prisma.user.findUnique.mockResolvedValue({ firstName: 'Sam', waiverAcceptedAt: new Date(), waiverVersionAccepted: WAIVER_VERSION, role });
    expect(await searcherFor(request(), CASE)).toMatchObject({ leads: false, admin: false });
  }
});

describe('the owner\'s key: someone who reported without signing in runs their own search', () => {
  const { mintOwnerKey } = require('@/app/lib/ownerKey');
  const mine = mintOwnerKey();
  const KEPT = { id: CASE, reporterId: 'user-avery', ownerName: 'Avery Lee', ownerKeyHash: mine.hash, ownerKeyAt: new Date() };

  test('not signed in, with the key: they are the owner of this search', async () => {
    prisma.case.findUnique.mockResolvedValue(KEPT);
    const who = await searcherFor(request({ cookie: `rp_owner_${CASE}=${mine.key}` }), CASE);
    expect(who).toEqual({ id: 'user-avery', kind: 'user', userId: 'user-avery', volunteerId: null, firstName: 'Avery', isOwner: true, waiver: true, seesNames: true, leads: true, admin: false, viaKey: true });
  });

  test('a wrong key, an old key or another search\'s key is someone only looking', async () => {
    prisma.case.findUnique.mockResolvedValue(KEPT);
    expect(await searcherFor(request({ cookie: `rp_owner_${CASE}=${mintOwnerKey().key}` }), CASE)).toBeNull();
    expect(await searcherFor(request({ cookie: `rp_owner_other-case=${mine.key}` }), CASE)).toBeNull();
    prisma.case.findUnique.mockResolvedValue({ ...KEPT, ownerKeyAt: new Date(Date.now() - 61 * 24 * 60 * 60 * 1000) });
    expect(await searcherFor(request({ cookie: `rp_owner_${CASE}=${mine.key}` }), CASE)).toBeNull();
    // A search made by someone signed in has no key at all.
    prisma.case.findUnique.mockResolvedValue({ ...KEPT, ownerKeyHash: null, ownerKeyAt: null });
    expect(await searcherFor(request({ cookie: `rp_owner_${CASE}=${mine.key}` }), CASE)).toBeNull();
  });

  test('nothing is looked up for a visitor who carries no key', async () => {
    await searcherFor(request(), CASE);
    await searcherFor(request({ cookie: 'session=abc' }), CASE);
    expect(prisma.case.findUnique).not.toHaveBeenCalled();
  });

  test('signed in as someone else on the browser the report was sent from: the key is still the owner\'s', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'user-sarah' } });
    prisma.case.findUnique.mockResolvedValue(KEPT);
    expect(await searcherFor(request({ cookie: `rp_owner_${CASE}=${mine.key}` }), CASE)).toMatchObject({ id: 'user-avery', isOwner: true, leads: true, viaKey: true });
    // Without it they are who they signed in as.
    expect(await searcherFor(request(), CASE)).toMatchObject({ id: 'user-sarah', isOwner: false, leads: false });
  });

  test('the key opens one search, not the account: a helper\'s headers beside it change nothing, and it is never a session', async () => {
    prisma.case.findUnique.mockResolvedValue(KEPT);
    const who = await searcherFor(request({ cookie: `rp_owner_${CASE}=${mine.key}` }), CASE);
    expect(who.viaKey).toBe(true);
    expect(getServerSession).toHaveBeenCalledTimes(1);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });
});

test('an acceptance of an older version of the waiver no longer counts, but is remembered', async () => {
  getServerSession.mockResolvedValue({ user: { id: 'user-sarah' } });
  prisma.user.findUnique.mockResolvedValue({ firstName: 'Sarah', waiverAcceptedAt: new Date('2026-01-01'), waiverVersionAccepted: '1.0' });
  expect(await searcherFor(request(), CASE)).toMatchObject({ waiver: false, signedBefore: true });
  getServerSession.mockResolvedValue(null);
  prisma.missionVolunteer.findFirst.mockResolvedValue({ id: 'vol-1', displayName: 'Dana', waiverAcceptedAt: new Date('2026-01-01'), waiverVersionAccepted: '1.1.0' });
  expect(await searcherFor(request({ 'x-volunteer-id': 'vol-1', 'x-volunteer-key': 'dev_abc' }), CASE)).toMatchObject({ waiver: false, signedBefore: true });
});

describe('a search the owner handed to someone (app/lib/searchLead.js)', () => {
  test('the person it was handed to sees names and leads, and is still not the owner', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'user-jo' } });
    prisma.user.findUnique.mockResolvedValue({ firstName: 'Jo', waiverAcceptedAt: new Date(), waiverVersionAccepted: WAIVER_VERSION });
    prisma.case.findUnique.mockResolvedValue({ reporterId: 'user-avery', leadId: 'user-jo' });
    prisma.caseAssignment.findMany.mockResolvedValue([]);
    expect(await searcherFor(request(), CASE)).toMatchObject({ id: 'user-jo', isOwner: false, seesNames: true, leads: true, handed: true, admin: false });
  });

  test('it is one person: anyone else signed in gains nothing from it', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'user-sarah' } });
    prisma.case.findUnique.mockResolvedValue({ reporterId: 'user-avery', leadId: 'user-jo' });
    prisma.caseAssignment.findMany.mockResolvedValue([]);
    const sarah = await searcherFor(request(), CASE);
    expect(sarah).toMatchObject({ isOwner: false, seesNames: false, leads: false });
    expect(sarah.handed).toBeUndefined();
  });

  test('the owner is the owner, whoever the search was handed to', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'user-avery' } });
    prisma.case.findUnique.mockResolvedValue({ reporterId: 'user-avery', leadId: 'user-jo' });
    const avery = await searcherFor(request(), CASE);
    expect(avery).toMatchObject({ isOwner: true, leads: true });
    expect(avery.handed).toBeUndefined();
  });

  test('a helper without an account can be handed it, proven by the same pair of id and device key', async () => {
    prisma.case.findUnique.mockResolvedValue({ leadId: 'v:vol-jo' });
    prisma.missionVolunteer.findFirst.mockResolvedValue({ id: 'vol-jo', displayName: 'Jo', waiverAcceptedAt: new Date(), waiverVersionAccepted: WAIVER_VERSION });
    const jo = await searcherFor(request({ 'x-volunteer-id': 'vol-jo', 'x-volunteer-key': 'device-1' }), CASE);
    expect(jo).toMatchObject({ id: 'v:vol-jo', kind: 'volunteer', isOwner: false, seesNames: true, leads: true, handed: true });
    // The id alone is still nobody.
    prisma.missionVolunteer.findFirst.mockResolvedValue(null);
    expect(await searcherFor(request({ 'x-volunteer-id': 'vol-jo' }), CASE)).toBeNull();
  });

  test('another helper without an account leads nothing', async () => {
    prisma.case.findUnique.mockResolvedValue({ leadId: 'v:vol-jo' });
    prisma.missionVolunteer.findFirst.mockResolvedValue({ id: 'vol-dana', displayName: 'Dana', waiverAcceptedAt: new Date(), waiverVersionAccepted: WAIVER_VERSION });
    const dana = await searcherFor(request({ 'x-volunteer-id': 'vol-dana', 'x-volunteer-key': 'device-2' }), CASE);
    expect(dana).toMatchObject({ seesNames: false, leads: false });
    expect(dana.handed).toBeUndefined();
  });
});
