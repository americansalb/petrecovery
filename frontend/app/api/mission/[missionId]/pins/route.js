/**
 * Where flyers are up and which homes were asked (app/lib/searchPins.js).
 * The marks themselves are read with the board (GET .../board, `pins`).
 *
 * POST /api/mission/[missionId]/pins
 *   { kind: 'FLYERS' | 'DOORS', places: [{ lat, lng }], name? }
 *   Anyone with the pet's link, like a sighting: whoever put flyers up
 *   may never have joined the search. `name` is used only for someone the
 *   site does not know already.
 *
 * DELETE /api/mission/[missionId]/pins
 *   { id }  takes one mark off the map: the person who put it there, or
 *           whoever runs the search.
 */
import { NextResponse } from 'next/server';
import prisma from '@/app/lib/prisma';
import { missionWhere } from '@/app/lib/shareMetadata';
import { searcherFor } from '@/app/lib/searcher';
import { isCaseOpen } from '@/app/lib/caseStatus';
import { addPins, removePin } from '@/app/lib/searchPins';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';
import { broadcast } from '@/app/lib/sse/missionStream';
import { logEvent } from '@/lib/logging';

export const dynamic = 'force-dynamic';

const WORDS = {
  BAD_KIND: 'Say whether these are flyers or homes you asked at.',
  BAD_PLACES: 'Click the map at each place, near where the pet was lost.',
  TOO_MANY: 'This search has as many marks on its map as it can hold.',
  NOT_FOUND: 'That mark is no longer on the map.',
  NOT_ALLOWED: 'Only the person who put it there or the owner can take it off the map.',
};
const STATUS = { NOT_FOUND: 404, NOT_ALLOWED: 403, TOO_MANY: 409 };

async function open(request, params) {
  const limit = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_WRITE, 'pins');
  if (!limit.success) return { refuse: rateLimitResponse(limit) };
  const { missionId } = await params;
  const pet = await prisma.case.findFirst({ where: missionWhere(missionId), select: { id: true, status: true, reportType: true, lastSeenLatitude: true, lastSeenLongitude: true } });
  if (!pet || pet.reportType === 'FOUND') return { refuse: NextResponse.json({ error: 'This link does not match a pet.' }, { status: 404 }) };
  const body = await request.json().catch(() => null);
  return { pet, body: body && typeof body === 'object' ? body : {}, searcher: await searcherFor(request, pet.id) };
}

const say = (code) => NextResponse.json({ error: WORDS[code], code }, { status: STATUS[code] || 400 });
const told = (caseId) => {
  try {
    broadcast(caseId, { type: 'PINS_UPDATED' });
  } catch {
    // Nobody listening is not a failure to record it.
  }
};

export async function POST(request, { params }) {
  try {
    const { refuse, pet, body, searcher } = await open(request, params);
    if (refuse) return refuse;
    if (!isCaseOpen(pet.status)) return NextResponse.json({ error: 'This search has ended. Thank you for helping.', code: 'CLOSED' }, { status: 409 });
    const center = pet.lastSeenLatitude == null || pet.lastSeenLongitude == null ? null : { lat: pet.lastSeenLatitude, lng: pet.lastSeenLongitude };
    const out = await addPins({ caseId: pet.id, kind: body.kind, places: body.places, center, searcher, name: body.name });
    if (out.error) return say(out.error);
    told(pet.id);
    await logEvent({ event_type: 'search.pins_added', actor_user_id: searcher?.userId || null, resource_type: 'case', resource_id: pet.id, action: 'create', result: 'success', metadata: { kind: body.kind, count: out.added } }).catch(() => {});
    return NextResponse.json({ ok: true, added: out.added }, { status: 201 });
  } catch (error) {
    console.error('Saving marks failed:', error);
    return NextResponse.json({ error: 'That did not go through. Try again in a moment.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { refuse, pet, body, searcher } = await open(request, params);
    if (refuse) return refuse;
    const out = await removePin({ caseId: pet.id, id: body.id, searcher });
    if (out.error) return say(out.error);
    told(pet.id);
    await logEvent({ event_type: 'search.pin_removed', actor_user_id: searcher?.userId || null, resource_type: 'case', resource_id: pet.id, action: 'delete', result: 'success' }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Taking a mark off failed:', error);
    return NextResponse.json({ error: 'That did not go through. Try again in a moment.' }, { status: 500 });
  }
}
