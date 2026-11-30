/**
 * Mission Status Update API
 *
 * POST /api/missions/[id]/status - Update case status
 *
 * Allows:
 * - Mission owner to update their own case status
 * - Admin/Staff to update any case status
 */

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import { ownerByKey } from '@/app/lib/ownerKey';
import prisma from '@/app/lib/prisma';
import { logEvent } from '@/lib/logging';
import { feedPost, forcesOf, postToForces } from '@/app/lib/forceFeed';
import { endSearch } from '@/app/lib/searchEnd';
import { foundSpotFrom } from '@/app/lib/foundSpot';
import { CHECK_IN_TOKEN_HEADER, readCheckInToken } from '@/app/lib/checkInToken';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

/**
 * POST /api/missions/[id]/status - Update case status
 */
export async function POST(request, { params }) {
  const startTime = Date.now();
  let session = null;

  try {
    // Authentication check
    session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      // Not signed in, with the owner's key to this search (app/lib/ownerKey.js): the owner is who is asking.
      const owner = await ownerByKey(request, params.missionId);
      if (owner) session = { user: { id: owner.userId, role: 'USER' } };
    }
    // From the "Is <Pet> still missing?" link (app/lib/checkInToken.js): the owner answering home or stopped looking,
    // on any device. The token is for this one case, and only ends the search.
    let byCheckIn = false;
    if (!session?.user?.id) {
      const held = readCheckInToken(request.headers.get(CHECK_IN_TOKEN_HEADER));
      if (held && held.caseId === params.missionId) {
        const pet = await prisma.case.findUnique({ where: { id: params.missionId }, select: { reporterId: true } }).catch(() => null);
        if (pet?.reporterId) {
          session = { user: { id: pet.reporterId, role: 'USER' } };
          byCheckIn = true;
        }
      }
    }

    if (!session?.user?.id) {
      await logEvent({
        event_type: 'case.status_change_failed',
        resource_type: 'mission',
        resource_id: params.missionId,
        action: 'update',
        result: 'failure',
        error_code: 'UNAUTHORIZED',
        error_message: 'Attempted to update case status without authentication',
        metadata: { missionId: params.missionId }
      });
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse request body
    const body = await request.json();
    const { status, resolution, resolutionNotes } = body;

    // Valid statuses from CaseStatus enum
    const validStatuses = ['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED', 'REUNITED', 'CLOSED_OTHER'];
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json({
        error: 'Invalid status',
        message: `Status must be one of: ${validStatuses.join(', ')}`,
        validStatuses
      }, { status: 400 });
    }

    if (byCheckIn && !['REUNITED', 'CLOSED_OTHER'].includes(status)) {
      return NextResponse.json({ error: 'This link can only say the pet is home or the search has stopped.' }, { status: 403 });
    }

    // Valid resolutions from CaseResolution enum
    const validResolutions = ['REUNITED', 'FOUND_BY_OWNER', 'FOUND_AT_SHELTER', 'CAME_HOME', 'DECEASED', 'SEARCH_CEASED'];

    // Fetch current case
    const currentMission = await prisma.case.findUnique({
      where: { id: params.missionId },
      select: {
        id: true,
        caseNumber: true,
        status: true,
        reporterId: true,
        petName: true,
        ownerName: true,
        ownerEmail: true,
      }
    });

    if (!currentMission) {
      await logEvent({
        event_type: 'case.status_change_failed',
        resource_type: 'mission',
        resource_id: params.missionId,
        action: 'update',
        result: 'failure',
        error_code: 'NOT_FOUND',
        error_message: 'Mission not found: ' + params.missionId,
        actor_user_id: session.user.id,
        metadata: { missionId: params.missionId }
      });
      return NextResponse.json({ error: 'Mission not found' }, { status: 404 });
    }

    // Permission check: must be owner or admin
    const isOwner = currentMission.reporterId === session.user.id;
    const isAdmin = session.user.role === 'ADMIN' || session.user.role === 'MODERATOR';

    if (!isOwner && !isAdmin) {
      await logEvent({
        event_type: 'case.status_change_failed',
        resource_type: 'mission',
        resource_id: params.missionId,
        action: 'update',
        result: 'failure',
        error_code: 'PERMISSION_DENIED',
        error_message: 'User is not owner or admin',
        actor_user_id: session.user.id,
        metadata: { missionId: params.missionId, reporterId: currentMission.reporterId }
      });
      return NextResponse.json({
        error: 'Permission denied',
        message: 'You can only update your own cases'
      }, { status: 403 });
    }

    const oldStatus = currentMission.status;

    // Status unchanged
    if (oldStatus === status) {
      return NextResponse.json({
        message: 'Status unchanged',
        case: currentMission
      });
    }

    // Build update data
    const updateData = {
      status,
      updatedAt: new Date(),
    };

    // Handle resolution for terminal statuses
    if (status === 'REUNITED' || status === 'CLOSED_OTHER') {
      updateData.resolvedAt = new Date();

      if (resolution && validResolutions.includes(resolution)) {
        updateData.resolution = resolution;
      } else if (status === 'REUNITED') {
        updateData.resolution = 'REUNITED';
      }

      if (resolutionNotes) {
        updateData.resolutionNotes = resolutionNotes;
      }
      // Where and when the pet was found, if the owner said (app/lib/foundSpot.js). Asked only on "<Pet> is home".
      if (status === 'REUNITED') Object.assign(updateData, foundSpotFrom(body, updateData.resolution));
    }

    // Update case and create status change note in transaction
    const updatedMission = await prisma.$transaction(async (tx) => {
      // Update case status
      const updated = await tx.case.update({
        where: { id: params.missionId },
        data: updateData,
        select: {
          id: true,
          caseNumber: true,
          petName: true,
          petSpecies: true,
          reportType: true,
          status: true,
          resolution: true,
          resolutionNotes: true,
          resolvedAt: true,
          ownerName: true,
          ownerEmail: true,
          lastSeenAddress: true,
          updatedAt: true,
        }
      });

      // Create status change note
      await tx.caseUpdate.create({
        data: {
          caseId: params.missionId, // CaseUpdate's field is caseId (no missionId) - was 500ing the whole status transaction
          authorId: session.user.id,
          content: `Status changed from ${oldStatus} to ${status}${resolutionNotes ? '. Notes: ' + resolutionNotes : ''}`,
          isUpdate: true,
        }
      });

      return updated;
    });

    const responseTime = Date.now() - startTime;

    // Log success
    await logEvent({
      event_type: 'case.status_changed',
      resource_type: 'mission',
      resource_id: params.missionId,
      action: 'update',
      result: 'success',
      actor_user_id: session.user.id,
      metadata: {
        missionId: params.missionId,
        missionNumber: currentMission.caseNumber,
        oldStatus,
        newStatus: status,
        resolution,
        isOwner,
        response_time_ms: responseTime
      }
    });

    // "Max is home" in the Discussion of each force that was looking for the
    // pet (app/lib/forceFeed.js). Never fails the status change.
    if (status === 'REUNITED') {
      try {
        const forceIds = await forcesOf(params.missionId);
        const home = feedPost('HOME', updatedMission);
        await postToForces({ forceIds, authorId: session.user.id, caseId: params.missionId, kind: 'HOME', ...home });
      } catch (feedError) {
        console.error('[Status] force post failed:', feedError?.message);
      }
    }

    // CRIT-D: on a terminal status change, the search is over (app/lib/searchEnd.js). Everyone with an account
    // who helped (the search's roster, whoever sent a sighting, a force's assignment) and the members of the
    // forces looking each get one notice in their bell, and the areas people were still on are closed.
    // Best-effort and isolated, so it can never fail the status update itself.
    if (status === 'REUNITED' || status === 'CLOSED_OTHER') {
      try {
        await endSearch({
          pet: { ...updatedMission, id: params.missionId, reporterId: currentMission.reporterId },
          status,
          actorId: session.user.id,
        });
      } catch (err) {
        console.error('Status-change search end failed:', err?.message);
      }
    }

    return NextResponse.json({
      case: updatedMission,
      message: 'Status updated successfully'
    });

  } catch (error) {
    console.error('Error updating case status:', error);

    await logEvent({
      event_type: 'case.status_change_failed',
      resource_type: 'mission',
      resource_id: params.missionId,
      action: 'update',
      result: 'failure',
      error_code: 'INTERNAL_ERROR',
      error_message: error.message,
      actor_user_id: session?.user?.id || null,
      metadata: {
        missionId: params.missionId,
        error_stack: error.stack?.substring(0, 500)
      }
    });

    return NextResponse.json({
      error: 'Failed to update case status',
      message: error.message
    }, { status: 500 });
  }
}
