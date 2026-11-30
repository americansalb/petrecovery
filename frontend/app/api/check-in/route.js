/**
 * GET/POST /api/check-in
 *
 * The answer to "Is <Pet> still missing?", the question the day 14 and day
 * 28 messages ask (app/lib/cascade/followups.js). The link carries a signed
 * token for one case and one check-in day (app/lib/checkInToken.js); it is
 * sent as the x-check-in-token header.
 *
 * GET: what the answer page needs: { caseId, caseNumber, petName, open,
 * near, answer }. Reading changes nothing, so a mail scanner that opens the
 * link answers nothing.
 *
 * POST { answer }: STILL_MISSING, HOME or STOPPED, kept on the check-in's
 * follow-up row. STILL_MISSING on a report that has an end date (a guest's,
 * 30 days) moves that date 30 days on from now: the owner has just said the
 * search goes on. HOME and STOPPED are recorded here and the search is ended
 * by POST /api/missions/[id]/status with the same token, which asks the home
 * sheet's questions and tells everyone who helped.
 */

import { NextResponse } from 'next/server';
import prisma from '@/app/lib/prisma';
import { CHECK_IN_TOKEN_HEADER, readCheckInToken } from '@/app/lib/checkInToken';
import { CHECK_IN_ANSWERS } from '@/app/lib/cascade/followups';
import { isCaseOpen } from '@/app/lib/caseStatus';
import { withRateLimitAsync, rateLimitResponse, RateLimitPresets } from '@/app/lib/rateLimit';

export const dynamic = 'force-dynamic';

const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };
const KEEP_OPEN_MS = 30 * 24 * 60 * 60 * 1000;

async function caseFor(request) {
  const held = readCheckInToken(request.headers.get(CHECK_IN_TOKEN_HEADER));
  if (!held) return { error: NextResponse.json({ error: 'This link has expired or is not complete. Open the search from your account instead.' }, { status: 401, ...NO_STORE }) };
  const pet = await prisma.case.findUnique({
    where: { id: held.caseId },
    select: { id: true, caseNumber: true, petName: true, status: true, reportType: true, expiresAt: true, lastSeenLatitude: true, lastSeenLongitude: true },
  });
  if (!pet) return { error: NextResponse.json({ error: 'That search is not on file.' }, { status: 404, ...NO_STORE }) };
  return { held, pet };
}

export async function GET(request) {
  const limit = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_READ, 'check-in-read');
  if (!limit.success) return rateLimitResponse(limit);
  const { held, pet, error } = await caseFor(request);
  if (error) return error;
  const row = await prisma.caseFollowUp.findUnique({ where: { caseId_day: { caseId: pet.id, day: held.day } }, select: { answer: true } }).catch(() => null);
  const near = pet.lastSeenLatitude != null && pet.lastSeenLongitude != null ? { lat: pet.lastSeenLatitude, lng: pet.lastSeenLongitude } : null;
  return NextResponse.json(
    { caseId: pet.id, caseNumber: pet.caseNumber, petName: pet.petName, open: isCaseOpen(pet.status), near, answer: row?.answer || null },
    NO_STORE
  );
}

export async function POST(request) {
  const limit = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_WRITE, 'check-in-answer');
  if (!limit.success) return rateLimitResponse(limit);
  const { held, pet, error } = await caseFor(request);
  if (error) return error;
  const body = await request.json().catch(() => ({}));
  const answer = body?.answer;
  if (!CHECK_IN_ANSWERS.includes(answer)) {
    return NextResponse.json({ error: 'Pick still missing, home, or stopped looking.' }, { status: 400, ...NO_STORE });
  }
  const now = new Date();
  // The row exists for a check-in that was sent; one made by hand for a case scheduled before the check-ins
  // existed is written here, so the answer is never lost.
  await prisma.caseFollowUp.upsert({
    where: { caseId_day: { caseId: pet.id, day: held.day } },
    create: { caseId: pet.id, day: held.day, dueAt: now, channel: 'link', status: 'SUCCESS', sentAt: now, answer, answeredAt: now },
    update: { answer, answeredAt: now },
  });
  let keptOpenUntil = null;
  if (answer === 'STILL_MISSING' && isCaseOpen(pet.status) && pet.expiresAt) {
    keptOpenUntil = new Date(now.getTime() + KEEP_OPEN_MS);
    if (keptOpenUntil > new Date(pet.expiresAt)) {
      await prisma.case.update({ where: { id: pet.id }, data: { expiresAt: keptOpenUntil } });
    } else {
      keptOpenUntil = new Date(pet.expiresAt);
    }
  }
  return NextResponse.json({ ok: true, answer, keptOpenUntil }, NO_STORE);
}
