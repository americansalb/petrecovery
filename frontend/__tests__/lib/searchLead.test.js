/**
 * Handing a search to someone else (app/lib/searchLead.js, and its route).
 *
 * Founder, 2026-12-23, on a searcher an owner pays for: "a dedicated
 * person ... they are going to take the lead, right? If the owner doesn't
 * want to or cannot". The owner alone hands a search over and takes it
 * back; it goes to one person already on the search's list, named by a
 * handle so no id leaves the server.
 */
import fs from 'fs';
import path from 'path';

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: { case: { update: jest.fn(), findFirst: jest.fn() } },
}));
jest.mock('@/app/lib/searchTeam', () => ({ __esModule: true, teamOf: jest.fn() }));
jest.mock('@/app/lib/searcher', () => ({ __esModule: true, searcherFor: jest.fn() }));
jest.mock('@/app/lib/rateLimit', () => ({
  __esModule: true,
  withRateLimitAsync: jest.fn(async () => ({ success: true })),
  RateLimitPresets: { API: {} },
  rateLimitResponse: jest.fn(),
}));
jest.mock('@/lib/logging', () => ({ __esModule: true, logEvent: jest.fn(async () => {}) }));

import prisma from '@/app/lib/prisma';
import { teamOf } from '@/app/lib/searchTeam';
import { searcherFor } from '@/app/lib/searcher';
import { leadOf, handLead, takeLeadBack } from '@/app/lib/searchLead';
import { POST } from '@/app/api/mission/[missionId]/lead/route';

const read = (file) => fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
const PEOPLE = [
  { id: 'v:vol-jo', handle: 'h-jo', name: 'Jo' },
  { id: 'user-dana', handle: 'h-dana', name: 'Dana' },
  { id: 'user-avery', handle: 'h-avery', name: 'Avery' },
];
const post = (body) => POST(new Request('http://localhost/api/mission/AUS-1/lead', { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ missionId: 'AUS-1' }) });

beforeEach(() => {
  jest.clearAllMocks();
  teamOf.mockResolvedValue(PEOPLE);
  prisma.case.update.mockResolvedValue({});
  prisma.case.findFirst.mockResolvedValue({ id: 'case-max', status: 'ACTIVE', reporterId: 'user-avery' });
  searcherFor.mockResolvedValue({ id: 'user-avery', isOwner: true, leads: true, seesNames: true });
});

describe('who a search was handed to', () => {
  test('is named as the list names them, by handle and first name, never by id', () => {
    expect(leadOf(PEOPLE, 'v:vol-jo')).toEqual({ handle: 'h-jo', name: 'Jo' });
    expect(leadOf(PEOPLE, null)).toBeNull();
    // Someone no longer on the list is nobody.
    expect(leadOf(PEOPLE, 'v:gone')).toBeNull();
  });

  test('the hand-over goes to a person on this search\'s list, found by their handle', async () => {
    const now = new Date('2026-12-23T21:00:00Z');
    expect(await handLead({ caseId: 'case-max', ownerId: 'user-avery', handle: 'h-jo', now })).toEqual({ lead: { handle: 'h-jo', name: 'Jo' } });
    expect(prisma.case.update).toHaveBeenCalledWith({ where: { id: 'case-max' }, data: { leadId: 'v:vol-jo', leadAt: now } });
  });

  test('a handle that is on no list, an empty one, and the owner\'s own change nothing', async () => {
    expect(await handLead({ caseId: 'case-max', ownerId: 'user-avery', handle: 'h-nobody' })).toMatchObject({ status: 404 });
    expect(await handLead({ caseId: 'case-max', ownerId: 'user-avery', handle: '' })).toMatchObject({ status: 400 });
    expect(await handLead({ caseId: 'case-max', ownerId: 'user-avery', handle: 'h-avery' })).toMatchObject({ status: 404 });
    // An id is not a handle: nobody is found by the id they prove themselves with.
    expect(await handLead({ caseId: 'case-max', ownerId: 'user-avery', handle: 'v:vol-jo' })).toMatchObject({ status: 404 });
    expect(prisma.case.update).not.toHaveBeenCalled();
  });

  test('taking it back clears who and when', async () => {
    expect(await takeLeadBack('case-max')).toEqual({ lead: null });
    expect(prisma.case.update).toHaveBeenCalledWith({ where: { id: 'case-max' }, data: { leadId: null, leadAt: null } });
  });
});

describe('POST /api/mission/[missionId]/lead', () => {
  test('the owner hands the search over and takes it back', async () => {
    let res = await post({ to: 'h-jo' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, lead: { handle: 'h-jo', name: 'Jo' } });
    res = await post({ to: null });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, lead: null });
  });

  test('nobody else does: not the person it was handed to, not an admin, not a helper, not a stranger', async () => {
    for (const who of [
      { id: 'v:vol-jo', isOwner: false, leads: true, seesNames: true, handed: true },
      { id: 'user-admin', isOwner: false, leads: true, seesNames: true, admin: true },
      { id: 'user-dana', isOwner: false, leads: false, seesNames: true },
      { id: 'v:vol-x', isOwner: false, leads: false, seesNames: false },
      null,
    ]) {
      searcherFor.mockResolvedValue(who);
      for (const body of [{ to: 'h-jo' }, { to: null }]) {
        const res = await post(body);
        expect(res.status).toBe(403);
      }
    }
    expect(prisma.case.update).not.toHaveBeenCalled();
  });

  test('a search that has ended is handed to nobody, and a link that matches no pet is not found', async () => {
    prisma.case.findFirst.mockResolvedValue({ id: 'case-max', status: 'REUNITED', reporterId: 'user-avery' });
    expect((await post({ to: 'h-jo' })).status).toBe(409);
    prisma.case.findFirst.mockResolvedValue(null);
    expect((await post({ to: 'h-jo' })).status).toBe(404);
    expect(prisma.case.update).not.toHaveBeenCalled();
  });
});

describe('what the person it was handed to can and cannot do', () => {
  test('answering a sighting is the owner\'s and theirs, and nobody else\'s', () => {
    const answer = read('app/api/mission/[missionId]/answer/route.js');
    expect(answer).toMatch(/if \(!searcher\?\.isOwner && !searcher\?\.handed\) return NextResponse\.json\(/);
    expect(answer).not.toMatch(/searcher\?\.leads|searcher\.leads|seesNames/);
  });

  test('handing the search on is read from `isOwner`, never from `leads`', () => {
    const route = read('app/api/mission/[missionId]/lead/route.js');
    expect(route).toMatch(/if \(!searcher\?\.isOwner\) return NextResponse\.json\(/);
    expect(route).not.toMatch(/searcher\?\.leads|searcher\.leads|searcher\?\.handed|searcher\?\.admin/);
  });

  test('the screen: the owner alone has the hand-over, and the pet is said to be home by the owner', () => {
    const owner = read('app/mission-control/Owner.js');
    expect(owner).toMatch(/\{isOwner && people\.lines\.some\(\(p\) => p\.handle\) \? <Quiet onClick=\{\(\) => setHanding\(true\)\}>Let someone else run the search<\/Quiet> : null\}/);
    expect(owner).toMatch(/\) : lead && isOwner \? \(/);
    expect(owner).toMatch(/\{handed \? null : <Plain onClick=\{\(\) => setHome\(true\)\}>\{name\} is home<\/Plain>\}/);
    // It passes the whole search to one person: no task and no area is given to anyone by it.
    expect(owner).toMatch(/const out = await search\.hand\(to\);/);
    expect(owner).not.toMatch(/action: '(?:ask|unask|claim|first|again|againAll|widen)'/);
  });

  test('whoever runs the search gets its cards: `leads`, not merely seeing names', () => {
    expect(read('app/mission-control/Search.js')).toMatch(/const runs = Boolean\(picture\.viewer\?\.leads\);/);
    expect(read('app/mission-control/useSearch.js')).toMatch(/hand: \(to\) => send\(`\$\{at\}\/lead`, \{ body: \{ to \} \}\),/);
  });
});
