/**
 * Handing a search to someone else, and taking it back.
 *
 * POST /api/mission/[missionId]/lead
 *   { to: "<handle>" }  the owner hands the search to one person on its
 *                       list: they run it as the owner does.
 *   { to: null }        the owner takes it back.
 *
 * The owner's alone (app/lib/searchLead.js). Not an admin's, and not the
 * person's it was handed to: nobody passes a search on but its owner.
 */
import { NextResponse } from 'next/server';
import prisma from '@/app/lib/prisma';
import { missionWhere } from '@/app/lib/shareMetadata';
import { searcherFor } from '@/app/lib/searcher';
import { handLead, takeLeadBack } from '@/app/lib/searchLead';
import { isCaseOpen } from '@/app/lib/caseStatus';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';
import { logEvent } from '@/lib/logging';

export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  const limit = await withRateLimitAsync(request, RateLimitPresets.API, 'lead');
  if (!limit.success) return rateLimitResponse(limit);
  try {
    const { missionId } = await params;
    const body = await request.json().catch(() => ({}));
    const pet = await prisma.case.findFirst({ where: missionWhere(missionId), select: { id: true, status: true, reporterId: true } });
    if (!pet) return NextResponse.json({ error: 'This link does not match a pet.' }, { status: 404 });
    const searcher = await searcherFor(request, pet.id);
    if (!searcher?.isOwner) return NextResponse.json({ error: 'Only the owner hands a search to someone or takes it back.', code: 'NOT_ALLOWED' }, { status: 403 });
    if (!isCaseOpen(pet.status)) return NextResponse.json({ error: 'This search has ended.', code: 'CLOSED' }, { status: 409 });

    const out = body.to == null ? await takeLeadBack(pet.id) : await handLead({ caseId: pet.id, ownerId: pet.reporterId, handle: body.to });
    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status || 400 });
    await logEvent({ event_type: out.lead ? 'search.lead_handed' : 'search.lead_taken_back', resource_type: 'case', resource_id: pet.id, action: 'update', result: 'success' }).catch(() => {});
    return NextResponse.json({ ok: true, lead: out.lead });
  } catch (error) {
    console.error('Handing a search over failed:', error);
    return NextResponse.json({ error: 'That did not go through. Try again in a moment.' }, { status: 500 });
  }
}
