/**
 * POST /api/seen/[id]/again { lat?, lng?, address?, minutesAgo? }: "I saw it
 * too". With no place it is where the post has it, just now: the slide on
 * the post's page. Anyone may, and nothing of who did is kept. The post
 * stays on the map from that time.
 */
import { NextResponse } from 'next/server';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';
import { addSight, checkSight, publicSeen, readSeen } from '@/app/lib/seenAnimals';
import { calculateDistance } from '@/app/lib/matching';

export const dynamic = 'force-dynamic';
/** Further than an animal on foot is likely to be in three days: a pin in the wrong place. */
const MAX_MILES = 25;

export async function POST(request, { params }) {
  const rl = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_WRITE, 'seen:again');
  if (!rl.success) return rateLimitResponse(rl);
  const body = (await request.json().catch(() => null)) || {};
  try {
    const { id } = await params;
    const row = await readSeen(id);
    if (!row) return NextResponse.json({ error: 'This post is not up any more.' }, { status: 404 });
    const here = body.lat == null && body.lng == null;
    const checked = checkSight(here ? { lat: row.latitude, lng: row.longitude, minutesAgo: 0 } : body);
    if (checked.error) return NextResponse.json({ error: checked.error }, { status: 400 });
    // The same spot is the same street, as it is written already.
    const value = here ? { ...checked.value, place: row.place } : checked.value;
    if (calculateDistance(row.latitude, row.longitude, value.lat, value.lng) > MAX_MILES) return NextResponse.json({ error: 'That is a long way from where it was seen. Check the pin, or post it as a new animal.', code: 'TOO_FAR' }, { status: 400 });
    await addSight(row, value);
    const now = await readSeen(id);
    return NextResponse.json({ seen: publicSeen(now, { sights: now.sights }) }, { status: 201 });
  } catch (error) {
    console.error('[seen] again failed:', error);
    return NextResponse.json({ error: 'That did not send. Check your connection and try again.' }, { status: 500 });
  }
}
