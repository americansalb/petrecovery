/**
 * PATCH /api/mission/[missionId]/grid/cell
 *
 * The three verbs of the board: claim, release, searched.
 *
 * Claiming is a CONDITIONAL WRITE, the same discipline as the rate
 * limiter: two volunteers tap the same block, the database picks exactly
 * one winner, and the loser is told in words rather than silently
 * double-booked. An updateMany with the availability predicate in the
 * WHERE returns count 0 to whoever lost.
 *
 * Every successful mutation broadcasts on the mission's SSE stream -
 * which existed with zero callers until this file. Anyone with the board
 * open sees the block change hands without refreshing.
 */

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import prisma from '@/app/lib/prisma';
import { waiverRefusal } from '@/app/lib/waiver';
import { broadcast } from '@/app/lib/sse/missionStream';
import { cellLabel, CLAIM_TTL_MS } from '@/app/lib/searchGrid';
import { forcesOf } from '@/app/lib/forceFeed';
import { wakeForces, WAKE_KINDS } from '@/app/lib/wake';
import { searchHome } from '@/app/lib/searchHome';
import { logEvent } from '@/lib/logging';
import crypto from 'crypto';
import { withRateLimitAsync, rateLimitResponse } from '@/app/lib/rateLimit';

const ACTIONS = ['claim', 'release', 'searched'];
/** Giving a block back wakes the forces looking, so taking and giving back cannot be done without end. */
const CELL_LIMIT = { windowMs: 60 * 1000, maxRequests: 20, blockDurationMs: 60 * 1000 };

async function broadcastCellChange(caseId, type, cell) {
  // The stream route registers connections under the raw [missionId]
  // param - the caseId - so broadcasts key the same way. (First version
  // keyed by the MissionControl id: same map, different key, and every
  // event fell into the gap. Observed with two browsers open.)
  try {
    broadcast(caseId, {
      type,
      cell: {
        id: cell.id,
        row: cell.row,
        col: cell.col,
        label: cellLabel(cell.row, cell.col),
        status: cell.status,
        // Whether it is held, and since when. Never by whom: anyone signed in can listen, and who holds a
        // block is for the owner and the forces looking (app/lib/searcher.js, `seesNames`), who ask the board.
        claimed: Boolean(cell.claimedById),
        claimedAt: cell.claimedAt,
        searchedAt: cell.searchedAt,
        searchCount: cell.searchCount,
      },
    });
  } catch (err) {
    // A broadcast hiccup must never fail the write that caused it.
    console.warn('Grid broadcast failed:', err.message);
  }
}

export async function PATCH(request, { params }) {
  const correlationId = crypto.randomUUID();
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const limit = await withRateLimitAsync(request, CELL_LIMIT, 'grid:cell');
    if (!limit.success) return rateLimitResponse(limit);

    const { missionId } = await params;
    const sent = await request.json().catch(() => null);
    const { cellId, action } = sent && typeof sent === 'object' && !Array.isArray(sent) ? sent : {};

    if (typeof cellId !== 'string' || !cellId || !ACTIONS.includes(action)) {
      return NextResponse.json(
        { error: `Send a cellId and one of: ${ACTIONS.join(', ')}.` },
        { status: 400 }
      );
    }

    const cell = await prisma.gridCell.findUnique({
      where: { id: cellId },
      select: {
        id: true, gridId: true, row: true, col: true, status: true,
        claimedById: true, claimedAt: true,
        grid: { select: { caseId: true } },
      },
    });

    if (!cell || cell.grid.caseId !== missionId) {
      return NextResponse.json({ error: 'That block is not on this search.' }, { status: 404 });
    }

    const userId = session.user.id;
    const label = cellLabel(cell.row, cell.col);
    const staleBefore = new Date(Date.now() - CLAIM_TTL_MS);

    // Claiming a block or marking it searched is going out to search, which
    // takes the safety waiver (app/lib/waiver.js). Giving one back does not.
    if (action !== 'release') {
      const refusal = await waiverRefusal(userId, missionId);
      if (refusal) return refusal;
    }

    if (action === 'claim') {
      // One block per person: walking two blocks at once is walking
      // neither. Release anything they already hold first.
      await prisma.gridCell.updateMany({
        where: { gridId: cell.gridId, claimedById: userId, status: 'IN_PROGRESS' },
        data: { status: 'UNSEARCHED', claimedById: null, claimedAt: null },
      });

      // The conditional write: free, or expired, or already mine.
      const won = await prisma.gridCell.updateMany({
        where: {
          id: cellId,
          OR: [
            { claimedById: null },
            { claimedById: userId },
            { claimedAt: { lt: staleBefore } },
          ],
          // SEARCHED is claimable too: a dog moves, and a walked block
          // three hours ago is worth walking again. Only a found pet or a
          // ruled-out block closes the door.
          status: { in: ['UNSEARCHED', 'IN_PROGRESS', 'NEEDS_REVISIT', 'SEARCHED'] },
        },
        data: { status: 'IN_PROGRESS', claimedById: userId, claimedAt: new Date() },
      });

      if (won.count === 0) {
        const current = await prisma.gridCell.findUnique({
          where: { id: cellId },
          select: { claimedById: true, status: true },
        });
        // That someone has it, and not who: any account can ask, and names are for the owner and the forces looking.
        return NextResponse.json(
          {
            error: current?.claimedById
              ? `Someone just claimed ${label}. Pick a block nearby.`
              : `${label} is not claimable right now.`,
            code: 'CELL_TAKEN',
          },
          { status: 409 }
        );
      }
    } else if (action === 'release') {
      const released = await prisma.gridCell.updateMany({
        where: { id: cellId, claimedById: userId },
        data: { status: 'UNSEARCHED', claimedById: null, claimedAt: null },
      });
      if (released.count === 0) {
        return NextResponse.json(
          { error: `${label} is not yours to release.`, code: 'NOT_YOURS' },
          { status: 409 }
        );
      }
      // A freed block next to the trail is worth waking the members on
      // duty for; the tap opens where the search is run (app/lib/searchHome.js).
      forcesOf(missionId)
        .then(async (forceIds) => {
          if (!forceIds.length) return;
          const pet = await prisma.case.findUnique({ where: { id: missionId }, select: { id: true, petName: true, caseNumber: true, status: true, resolution: true, reportType: true, lastSeenLatitude: true, lastSeenLongitude: true } });
          await wakeForces({
            forceIds,
            exceptUserId: userId,
            kind: WAKE_KINDS.BLOCK_FREE,
            title: `${label} is free again`,
            body: `Nobody is walking it for ${pet?.petName || 'the pet'}. Claim it if you are near.`,
            url: searchHome(pet || { id: missionId }),
            data: { caseId: missionId, cellId },
          });
        })
        .catch((err) => console.warn('Block wake failed:', err?.message));
    } else if (action === 'searched') {
      // Only the holder can mark it - "searched" means someone walked it,
      // and the row records who.
      const marked = await prisma.gridCell.updateMany({
        where: { id: cellId, claimedById: userId, status: 'IN_PROGRESS' },
        data: {
          status: 'SEARCHED',
          claimedById: null,
          claimedAt: null,
          searchedById: userId,
          searchedAt: new Date(),
          searchCount: { increment: 1 },
        },
      });
      if (marked.count === 0) {
        return NextResponse.json(
          { error: `Claim ${label} first, then mark it searched.`, code: 'NOT_CLAIMED' },
          { status: 409 }
        );
      }
      await prisma.searchGrid.update({
        where: { id: cell.gridId },
        data: { cellsSearched: { increment: 1 }, lastActivityAt: new Date() },
      }).catch(() => {});
    }

    const updated = await prisma.gridCell.findUnique({
      where: { id: cellId },
      select: {
        id: true, row: true, col: true, status: true,
        claimedById: true, claimedAt: true, searchedAt: true, searchCount: true,
      },
    });

    const actor = await prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true },
    });

    const eventType =
      action === 'claim' ? 'CELL_CLAIMED' : action === 'release' ? 'CELL_RELEASED' : 'CELL_SEARCHED';
    await broadcastCellChange(missionId, eventType, updated);

    await logEvent({
      event_type: `grid.cell_${action}`,
      correlation_id: correlationId,
      actor_user_id: userId,
      resource_type: 'grid_cell',
      resource_id: cellId,
      action: 'update',
      result: 'success',
      metadata: { label, status: updated.status },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      cell: {
        ...updated,
        label,
        claimedByName: updated.claimedById ? actor?.firstName || 'Helper' : null,
        mine: updated.claimedById === userId,
      },
    });
  } catch (error) {
    console.error('Grid cell action failed:', error);
    return NextResponse.json({ error: 'Could not update the block.' }, { status: 500 });
  }
}
