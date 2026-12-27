/**
 * GET /rescue-forces/mine: where the phone's Rescue Forces tab goes
 * (founder, 2026-12-27: "right now it takes way too many clicks to get to
 * the rescue forces page"). One tab for everyone: a member lands on their
 * own force's page, anyone else on the list.
 */

jest.mock('next-auth/jwt', () => ({ __esModule: true, getToken: jest.fn() }));
jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: { rescueForceMember: { findMany: jest.fn() } } }));
jest.mock('@/app/lib/config', () => ({ __esModule: true, getBaseUrl: () => 'https://www.reunitepets.org' }));

import { getToken } from 'next-auth/jwt';
import prisma from '@/app/lib/prisma';
import { GET } from '@/app/rescue-forces/mine/route';

const request = () => ({ headers: new Headers(), cookies: { get: () => undefined } });
const where = async () => (await GET(request())).headers.get('location');
const later = (hours) => new Date(Date.now() + hours * 3600000);

beforeEach(() => jest.clearAllMocks());

test('someone signed out lands on the list, and nothing is read about them', async () => {
  getToken.mockResolvedValue(null);
  expect(await where()).toBe('https://www.reunitepets.org/rescue-forces');
  expect(prisma.rescueForceMember.findMany).not.toHaveBeenCalled();
});

test('a member lands on their own force', async () => {
  getToken.mockResolvedValue({ id: 'user-1' });
  prisma.rescueForceMember.findMany.mockResolvedValue([{ rescueSquadId: 'force-a', onDutyUntil: null }]);
  const res = await GET(request());
  expect(res.status).toBe(307);
  expect(res.headers.get('location')).toBe('https://www.reunitepets.org/rescue-forces/force-a');
  // Their own memberships only, of forces that still exist.
  expect(prisma.rescueForceMember.findMany.mock.calls[0][0].where).toEqual({ userId: 'user-1', isActive: true, rescueSquad: { isDeleted: false } });
});

test('in more than one force: the one they are on duty for, or else the one joined last', async () => {
  getToken.mockResolvedValue({ id: 'user-1' });
  prisma.rescueForceMember.findMany.mockResolvedValue([
    { rescueSquadId: 'joined-last', onDutyUntil: null },
    { rescueSquadId: 'on-duty', onDutyUntil: later(3) },
    { rescueSquadId: 'duty-over', onDutyUntil: later(-3) },
  ]);
  expect(await where()).toBe('https://www.reunitepets.org/rescue-forces/on-duty');
  prisma.rescueForceMember.findMany.mockResolvedValue([
    { rescueSquadId: 'joined-last', onDutyUntil: null },
    { rescueSquadId: 'duty-over', onDutyUntil: later(-3) },
  ]);
  expect(await where()).toBe('https://www.reunitepets.org/rescue-forces/joined-last');
});

test('signed in but in no force, or a read that fails: the list', async () => {
  getToken.mockResolvedValue({ id: 'user-1' });
  prisma.rescueForceMember.findMany.mockResolvedValue([]);
  expect(await where()).toBe('https://www.reunitepets.org/rescue-forces');
  prisma.rescueForceMember.findMany.mockRejectedValue(new Error('database is away'));
  expect(await where()).toBe('https://www.reunitepets.org/rescue-forces');
  getToken.mockRejectedValue(new Error('bad cookie'));
  expect(await where()).toBe('https://www.reunitepets.org/rescue-forces');
});
