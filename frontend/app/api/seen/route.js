/**
 * /api/seen: animals someone saw and does not have (app/lib/seenAnimals.js).
 *
 * GET  ?species=CAT|DOG|OTHER&q=&page=  posts on the map now, newest first:
 *      what anyone is given of each (a street, a point rounded to about a
 *      block, never who posted it).
 * POST { species, colors: [], photoUrl?, lat, lng, address?, minutesAgo? }
 *      a post, from anyone, signed in or not. 201 with { id, matches, told }:
 *      the lost pets nearby it could be, and who was told. The browser gets a
 *      key in a cookie, which is how it takes the post down later. No name,
 *      number or email is read from the body.
 */
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import prisma from '@/app/lib/prisma';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';
import { logEvent } from '@/lib/logging';
import { checkSeen, createSeen, publicSeen, seenCookie } from '@/app/lib/seenAnimals';
import { KINDS } from '@/app/lib/seenWords';

export const dynamic = 'force-dynamic';

const PAGE = 18;
/** Posts from one address: more than a person walking a neighborhood needs, and few enough to bore a script. */
const POSTS = { windowMs: 60 * 60 * 1000, maxRequests: 12, blockDurationMs: 60 * 60 * 1000 };

export async function GET(request) {
  const rl = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_READ, 'seen:list');
  if (!rl.success) return rateLimitResponse(rl);
  const { searchParams } = new URL(request.url);
  const species = KINDS.find((k) => k.id === searchParams.get('species'))?.id;
  const q = (searchParams.get('q') || '').trim().slice(0, 60);
  const page = Math.min(200, Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1));
  try {
    const where = { status: 'ACTIVE', endsAt: { gt: new Date() }, ...(species ? { species } : {}), ...(q ? { OR: [{ place: { contains: q, mode: 'insensitive' } }, { colors: { contains: q, mode: 'insensitive' } }] } : {}) };
    const [rows, totalCount] = await Promise.all([prisma.seenAnimal.findMany({ where, orderBy: { lastSeenAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE }), prisma.seenAnimal.count({ where })]);
    return NextResponse.json({ seen: rows.map((r) => publicSeen(r)), pagination: { totalCount, totalPages: Math.ceil(totalCount / PAGE), hasMore: page * PAGE < totalCount } });
  } catch (error) {
    console.error('[seen] list failed:', error);
    return NextResponse.json({ error: 'The list did not load. Try again in a moment.' }, { status: 500 });
  }
}

export async function POST(request) {
  const rl = await withRateLimitAsync(request, POSTS, 'seen:post');
  if (!rl.success) return rateLimitResponse(rl);
  const body = await request.json().catch(() => null);
  const checked = checkSeen(body || {});
  if (checked.error) return NextResponse.json({ error: checked.error }, { status: 400 });
  try {
    const session = await getServerSession(authOptions).catch(() => null);
    const userId = session?.user?.id || null;
    const out = await createSeen(checked.value, { userId });
    if (out.error) return NextResponse.json({ error: 'Too many animals were posted around there this hour. Try again in a little while.', code: out.error }, { status: 429, headers: { 'Retry-After': '1800' } });
    logEvent({ event_type: 'seen.posted', resource_type: 'seen_animal', resource_id: out.id, action: 'create', result: 'success', actor_user_id: userId, metadata: { species: checked.value.species, photo: Boolean(checked.value.photo), told: { members: out.told.members, owners: out.told.owners } } }).catch(() => {});
    const res = NextResponse.json({ id: out.id, matches: out.matches, told: out.told }, { status: 201 });
    const cookie = seenCookie(out.id, out.key);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  } catch (error) {
    console.error('[seen] post failed:', error);
    return NextResponse.json({ error: 'That did not post. Check your connection and try again.' }, { status: 500 });
  }
}
