/**
 * /api/seen/[id]: one post (app/lib/seenAnimals.js).
 *
 * GET     what its page shows anyone.
 * DELETE  take it down: whoever posted it (their browser's key, or the
 *         account they posted from) or an admin. Anyone else is answered as
 *         if there were no such post.
 */
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import { getUserRole } from '@/app/lib/authz';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';
import { logEvent } from '@/lib/logging';
import { isPoster, publicSeen, readSeen, removeSeen } from '@/app/lib/seenAnimals';

export const dynamic = 'force-dynamic';
const GONE = () => NextResponse.json({ error: 'This post is not up any more.' }, { status: 404 });

export async function GET(request, { params }) {
  const rl = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_READ, 'seen:read');
  if (!rl.success) return rateLimitResponse(rl);
  try {
    const row = await readSeen((await params).id);
    return row ? NextResponse.json({ seen: publicSeen(row, { sights: row.sights }) }) : GONE();
  } catch (error) {
    console.error('[seen] read failed:', error);
    return NextResponse.json({ error: 'That did not load. Try again in a moment.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const rl = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_WRITE, 'seen:remove');
  if (!rl.success) return rateLimitResponse(rl);
  try {
    const row = await readSeen((await params).id);
    if (!row) return GONE();
    const session = await getServerSession(authOptions).catch(() => null);
    const userId = session?.user?.id || null;
    const admin = userId ? (await getUserRole(userId)) === 'ADMIN' : false;
    if (!admin && !isPoster(request, row, userId)) return GONE();
    await removeSeen(row.id);
    logEvent({ event_type: 'seen.removed', resource_type: 'seen_animal', resource_id: row.id, action: 'delete', result: 'success', actor_user_id: userId, metadata: { admin } }).catch(() => {});
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[seen] remove failed:', error);
    return NextResponse.json({ error: 'That did not go through. Try again in a moment.' }, { status: 500 });
  }
}
