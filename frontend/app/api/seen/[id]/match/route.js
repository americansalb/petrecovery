/**
 * POST /api/seen/[id]/match { caseNumber }: the animal in this post is that
 * lost pet, says whoever posted it, or the pet's owner.
 *
 * It becomes a sighting on the pet's search, through the function every
 * sighting goes through (app/lib/witness.js), with the exact place and the
 * photo: the owner is told, and it is on their map. Nobody else can say it:
 * a stranger to both would be sending someone after an animal on a guess.
 * The post stays up, because a likeness is not proof.
 */
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import prisma from '@/app/lib/prisma';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';
import { holdsOwnerKey } from '@/app/lib/ownerKey';
import { isPoster, linkSeen, readSeen } from '@/app/lib/seenAnimals';
import { recordWitnessSighting } from '@/app/lib/witness';
import { getBaseUrl } from '@/app/lib/config';
import { logEvent } from '@/lib/logging';

export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  const rl = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_WRITE, 'seen:match');
  if (!rl.success) return rateLimitResponse(rl);
  const body = (await request.json().catch(() => null)) || {};
  try {
    const row = await readSeen((await params).id);
    if (!row) return NextResponse.json({ error: 'This post is not up any more.' }, { status: 404 });
    const number = typeof body.caseNumber === 'string' ? body.caseNumber.slice(0, 60) : '';
    const pet = number ? await prisma.case.findFirst({ where: { caseNumber: number, reportType: 'LOST' }, select: { id: true, caseNumber: true, reporterId: true, ownerKeyHash: true, ownerKeyAt: true } }) : null;
    if (!pet) return NextResponse.json({ error: 'That pet is not on the site any more.' }, { status: 404 });
    const session = await getServerSession(authOptions).catch(() => null);
    const userId = session?.user?.id || null;
    const owner = Boolean(userId && userId === pet.reporterId) || holdsOwnerKey(request, pet);
    if (!owner && !isPoster(request, row, userId)) return NextResponse.json({ error: 'Only the person who posted this, or the pet\'s owner, can say which pet it is.' }, { status: 403 });
    // Said once. Sent again it would ring the owner again.
    if (row.caseId === pet.id) return NextResponse.json({ success: true, caseNumber: pet.caseNumber });
    const minutesAgo = Math.max(0, Math.round((Date.now() - new Date(row.lastSeenAt)) / 60000));
    const out = await recordWitnessSighting(
      pet.caseNumber,
      { lat: row.latitude, lng: row.longitude, address: row.place, sure: 'LIKELY', minutesAgo, direction: null, name: null, note: `The photo, and every place it was seen: ${getBaseUrl()}/seen/${row.id}`, photos: row.photoUrl ? [row.photoUrl] : [] },
      // The owner is not told of what they just said themself. And whoever posted it stays unnamed, signed in or
      // not: a sighting sent in an account's name is a post in the force's discussion in that name.
      { userId: owner ? pet.reporterId : null }
    );
    if (out.error) {
      const said = { NOT_FOUND: ['That pet is not on the site any more.', 404], CLOSED: ['That search has ended.', 409], TOO_FAR: [out.words, 400], TOO_MANY: ['Too many sightings came in this hour to take another. Try again in a few minutes.', 429] }[out.error];
      return NextResponse.json({ error: said[0], code: out.error }, { status: said[1] });
    }
    await linkSeen(row.id, pet.id);
    logEvent({ event_type: 'seen.matched', resource_type: 'seen_animal', resource_id: row.id, action: 'update', result: 'success', actor_user_id: userId, metadata: { caseNumber: pet.caseNumber, owner } }).catch(() => {});
    return NextResponse.json({ success: true, caseNumber: pet.caseNumber, ownerName: out.ownerName || null });
  } catch (error) {
    console.error('[seen] match failed:', error);
    return NextResponse.json({ error: 'That did not send. Check your connection and try again.' }, { status: 500 });
  }
}
