/**
 * GET  /api/geo/rooms            public rooms active in the last 20 minutes
 * POST /api/geo/rooms            { name, hostName, settings } -> a new room,
 *                                the host's player token, and the room state
 *
 * Multiplayer for Probably Earth (docs/GEO.md). Players are anonymous:
 * the token in the response is the only proof of who you are in the
 * room, so the browser keeps it and sends it back as x-geo-player.
 */

import { NextResponse } from 'next/server';
import { RateLimitPresets, rateLimitResponse, withRateLimitAsync } from '@/app/lib/geo/server/limiter';
import { getGeoServerConfig } from '@/app/lib/geo/server/config';
import { prismaRoomStore } from '@/app/lib/geo/server/roomStore';
import { NO_STORE, playerSubjects, roomErrorResponse } from '@/app/lib/geo/server/roomRoute';
import { ROOM_SIZE } from '@/app/lib/geo/rooms';
import { listRooms } from '@/app/lib/geo/server/rooms';
import { createRoomOnce } from '@/app/lib/geo/server/roomCreation';
import { requireAccount } from '@/app/lib/geo/server/requireAccount';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const rooms = await listRooms(prismaRoomStore);
    return NextResponse.json({ rooms }, NO_STORE);
  } catch (error) {
    return roomErrorResponse(error, 'list');
  }
}

export async function POST(request) {
  const denied = await requireAccount(request);
  if (denied) return denied;
  const limit = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_WRITE, 'geo-room-create');
  if (!limit.success) return rateLimitResponse(limit);

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Send a JSON body with the room name and your name' }, { status: 400, ...NO_STORE });
  }

  // Look Around needs no imagery key at all. The only thing a room
  // cannot open without is the secret its answers are sealed with.
  const cfg = getGeoServerConfig();
  if (!cfg.tokenSecret) {
    return NextResponse.json({ error: 'This server is missing its round secret', code: 'no_secret' }, { status: 503, ...NO_STORE });
  }

  try {
    const subjects = await playerSubjects(request, body?.hostName);
    const profileId = subjects.profileId;
    const { room, player, token, state } = await createRoomOnce(prismaRoomStore, {
      requestId: body?.requestId,
      name: body?.name,
      hostName: body?.hostName,
      settings: {
        ...(body?.settings && typeof body.settings === 'object' ? body.settings : body || {}),
        // New matches use one ruleset, for up to four, either everyone
        // for themselves or 2v2 (settings.teams). Existing classic rooms
        // can still finish.
        variant: 'duel',
        size: ROOM_SIZE,
      },
      profileId,
      subjects,
    });
    return NextResponse.json({ ok: true, code: room.code, token, playerId: player.id, state }, NO_STORE);
  } catch (error) {
    return roomErrorResponse(error, 'create');
  }
}
