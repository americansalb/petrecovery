/**
 * "Is <Pet> still missing?": the day 14 and day 28 check-ins
 * (app/lib/cascade/followups.js, app/lib/checkInToken.js, /api/check-in).
 *
 * A search for a pet that came home is closed; one for a pet never found
 * used to stop without a word, so the record only knew the searches that
 * ended well. These hold the question, the link and the answer.
 */

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret-for-check-in';

import { NextRequest } from 'next/server';

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: {
    case: { findUnique: jest.fn(), update: jest.fn(async () => ({})) },
    caseFollowUp: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
  },
}));
jest.mock('@/app/lib/rateLimit', () => ({
  __esModule: true,
  RateLimitPresets: { PUBLIC_READ: {}, PUBLIC_WRITE: {} },
  withRateLimitAsync: jest.fn(async () => ({ success: true })),
  rateLimitResponse: jest.fn(),
}));

import prisma from '@/app/lib/prisma';
import { GET, POST } from '@/app/api/check-in/route';
import { signCheckInToken, readCheckInToken, CHECK_IN_TOKEN_HEADER } from '@/app/lib/checkInToken';
import { CHECK_IN_TOKEN_HEADER as PAGE_HEADER } from '@/app/lib/checkInHeader';
import { FOLLOWUP_DAYS, CHECK_IN_DAYS, followUpMessage } from '@/app/lib/cascade/followups';

const DAY = 24 * 60 * 60 * 1000;
const MABEL = { id: 'case-mabel', caseNumber: 'AUS-2026-0099', petName: 'Mabel', status: 'ACTIVE', reportType: 'LOST', expiresAt: new Date(Date.now() + 2 * DAY), lastSeenLatitude: 30.27, lastSeenLongitude: -97.74 };

function call(handler, token, body) {
  return handler(new NextRequest('http://localhost/api/check-in', {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { [CHECK_IN_TOKEN_HEADER]: token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }));
}

beforeEach(() => {
  jest.clearAllMocks();
  prisma.case.findUnique.mockResolvedValue(MABEL);
});

describe('the question', () => {
  test('is asked on day 14 and day 28, after the reminders and before a guest report ends at 30', () => {
    expect(CHECK_IN_DAYS).toEqual([14, 28]);
    expect(FOLLOWUP_DAYS).toEqual([1, 3, 7, 14, 28]);
  });

  test('asks one plain question and links to its own page', () => {
    const msg = followUpMessage(14, { petName: 'Mabel' });
    expect(msg).toMatchObject({ checkIn: true, subject: 'Is Mabel still missing?', ctaLabel: 'Answer for Mabel' });
    expect(msg.smsText).toBe('Is Mabel still missing? One tap to tell us:');
    expect(msg.bodyHtml).toMatch(/2 weeks ago/);
    expect(followUpMessage(7, { petName: 'Mabel' }).checkIn).toBeUndefined();
  });
});

describe('the link', () => {
  test('answers for one case and one day, and nothing cut or edited', () => {
    const token = signCheckInToken('case-mabel', 14);
    expect(readCheckInToken(token)).toEqual({ caseId: 'case-mabel', day: 14 });
    expect(readCheckInToken(token.replace('case-mabel', 'case-other'))).toBeNull();
    expect(readCheckInToken(token.replace('.14.', '.28.'))).toBeNull();
    expect(readCheckInToken(token.slice(0, -2))).toBeNull();
    expect(readCheckInToken(signCheckInToken('case-mabel', 14, { now: Date.now() - 30 * DAY }))).toBeNull();
  });

  test('the page and the server name the same header', () => {
    expect(PAGE_HEADER).toBe(CHECK_IN_TOKEN_HEADER);
  });
});

describe('the answer', () => {
  test('opening the page changes nothing', async () => {
    const res = await call(GET, signCheckInToken('case-mabel', 14));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ caseId: 'case-mabel', petName: 'Mabel', open: true, near: { lat: 30.27, lng: -97.74 }, answer: null });
    expect(prisma.caseFollowUp.upsert).not.toHaveBeenCalled();
    expect(prisma.case.update).not.toHaveBeenCalled();
  });

  test('still missing is kept, and a report that would end in two days stays open thirty more', async () => {
    const res = await call(POST, signCheckInToken('case-mabel', 28), { answer: 'STILL_MISSING' });
    expect(res.status).toBe(200);
    expect(prisma.caseFollowUp.upsert.mock.calls[0][0]).toMatchObject({ where: { caseId_day: { caseId: 'case-mabel', day: 28 } }, update: { answer: 'STILL_MISSING' } });
    const until = prisma.case.update.mock.calls[0][0].data.expiresAt.getTime();
    expect(until).toBeGreaterThan(Date.now() + 29 * DAY);
  });

  test('home and stopped are kept here; the search is ended by the status route', async () => {
    for (const answer of ['HOME', 'STOPPED']) {
      const res = await call(POST, signCheckInToken('case-mabel', 14), { answer });
      expect(res.status).toBe(200);
    }
    expect(prisma.caseFollowUp.upsert.mock.calls.map(([a]) => a.update.answer)).toEqual(['HOME', 'STOPPED']);
    expect(prisma.case.update).not.toHaveBeenCalled();
  });

  test('no link, no answer; an answer not on the list is refused', async () => {
    expect((await call(POST, null, { answer: 'STILL_MISSING' })).status).toBe(401);
    expect((await call(POST, signCheckInToken('case-mabel', 14), { answer: 'MAYBE' })).status).toBe(400);
    expect(prisma.caseFollowUp.upsert).not.toHaveBeenCalled();
  });
});

describe('the status route takes the link for this one case, to end the search only', () => {
  const fs = require('fs');
  const path = require('path');
  const src = fs.readFileSync(path.join(process.cwd(), 'app/api/missions/[missionId]/status/route.js'), 'utf8');
  test('the link must name the case being changed, and can only say home or stopped', () => {
    expect(src).toMatch(/held && held\.caseId === params\.missionId/);
    expect(src).toMatch(/byCheckIn && !\['REUNITED', 'CLOSED_OTHER'\]\.includes\(status\)/);
  });
});
