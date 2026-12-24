/**
 * GET /api/mission/[missionId]/replay
 *
 * Every search of ground, flyer, home asked and sighting of one search,
 * with its time, for playing the search back on the map
 * (app/lib/searchReplay.js). Open to anyone with the pet's link, like the
 * board; names go only to the owner and the forces looking.
 */
import { NextResponse } from 'next/server';
import prisma from '@/app/lib/prisma';
import { missionWhere } from '@/app/lib/shareMetadata';
import { searcherFor } from '@/app/lib/searcher';
import { readReplay } from '@/app/lib/searchReplayRead';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const limit = await withRateLimitAsync(request, RateLimitPresets.SEARCH_READ, 'replay');
  if (!limit.success) return rateLimitResponse(limit);
  try {
    const { missionId } = await params;
    const pet = await prisma.case.findFirst({ where: missionWhere(missionId), select: { id: true, reportType: true, lastSeenLatitude: true, lastSeenLongitude: true, lastSeenAt: true, lastSeenAddress: true } });
    if (!pet || pet.reportType === 'FOUND' || pet.lastSeenLatitude == null) return NextResponse.json({ error: 'This link does not match a search.' }, { status: 404 });
    const searcher = await searcherFor(request, pet.id);
    return NextResponse.json(await readReplay(pet, { withNames: Boolean(searcher?.seesNames) }));
  } catch (error) {
    console.error('Replay read failed:', error);
    return NextResponse.json({ error: 'That did not load. Try again in a moment.' }, { status: 500 });
  }
}
