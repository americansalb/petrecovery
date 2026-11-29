/**
 * Public Case Detail API
 * Phase 15-16: Public Lost Pet Case Portal MVP (TASK-P02)
 *
 * GET /api/public/missions/[missionNumber] - View public case detail
 *
 * NO AUTHENTICATION REQUIRED (public endpoint)
 *
 * IMPORTANT: This now queries the main `Case` model (not LostPetCase)
 * to match where /api/reports/create writes data.
 */

import { parsePlace } from '@/app/lib/placeLabel';
import { publicDetails, finderGuide, knownSize } from '@/app/lib/caseDetails';
import { casePhone } from '@/app/lib/caseLabels';
import { zoneFor } from '@/app/lib/caseZone';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import prisma from '@/app/lib/prisma';
import { logEvent } from '@/lib/logging';
import { normalizePhotoUrl } from '@/app/lib/utils';
import { withRateLimitAsync, rateLimitResponse } from '@/app/lib/rateLimit';
import { holdsOwnerKey } from '@/app/lib/ownerKey';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

// This route is unauthenticated and returns the owner's phone number, so a
// caller who can guess or scrape case numbers could otherwise walk the whole
// table. 20/min is far above what a neighbour reading one shared link needs and
// far below what makes bulk collection worthwhile.
const PUBLIC_CASE_DETAIL_LIMIT = {
  windowMs: 60 * 1000,
  maxRequests: 20,
  blockDurationMs: 5 * 60 * 1000,
};

/**
 * GET /api/public/missions/[missionNumber] - View public case detail
 * Returns 404 if case not found
 * Contact info shown for LOST reports (owner wants to be contacted)
 */
export async function GET(request, { params }) {
  const startTime = Date.now();
  const { caseNumber } = params;

  const limit = await withRateLimitAsync(request, PUBLIC_CASE_DETAIL_LIMIT, 'public-case-detail');
  if (!limit.success) return rateLimitResponse(limit);

  try {
    // Fetch case by caseNumber OR raw id (legacy /reports/{id} links
    // resolve through here). Cuids are c + 24 lowercase alphanumerics.
    const isId = /^c[a-z0-9]{24}$/.test(caseNumber);
    const missionData = await prisma.case.findUnique({
      where: isId ? { id: caseNumber } : { caseNumber },
      select: {
        id: true,
        caseNumber: true,
        createdAt: true,
        updatedAt: true,
        // Pet info
        petName: true,
        petSpecies: true,
        petBreed: true,
        petColor: true,
        petSize: true,
        petPhotoUrl: true,
        petDescription: true,
        // The questionnaire (app/lib/caseDetails.js): what a finder should
        // know, minus the chip number, which is for the registry.
        details: true,
        needsMedication: true,
        hasReward: true,
        rewardAmount: true,
        escapeScenario: true,
        // Location
        lastSeenLatitude: true,
        lastSeenLongitude: true,
        lastSeenAddress: true,
        lastSeenAt: true,
        searchRadius: true,
        // Status
        status: true,
        priority: true,
        reportType: true,
        resolution: true,
        resolvedAt: true,
        // Owner/Reporter info
        reporterId: true,
        // The owner's key (app/lib/ownerKey.js): only to tell whether the person asking holds it. Never sent.
        ownerKeyHash: true,
        ownerKeyAt: true,
        ownerName: true,
        ownerPhone: true,
        // ownerEmail is deliberately NOT selected: this route is public, and a
        // field that never leaves the query cannot leak through a later edit.
        // Engagement metrics
        viewCount: true,
        shareCount: true,
        activeSearchers: true,
        // Sightings for map and timeline
        sightings: {
          // A sighting ruled not to be this pet stays off the page, as it does on the search screen
          // (app/lib/searchPicture.js): the phone page leads with the newest one.
          // Said as "no state, or a different one": a plain NOT drops every row whose state is empty.
          where: { OR: [{ witnessState: null }, { witnessState: { not: 'NOT_THE_PET' } }] },
          orderBy: { sightedAt: 'desc' },
          take: 20,
          select: {
            id: true,
            sightedAt: true,
            latitude: true,
            longitude: true,
            address: true,
            description: true,
            certaintyLevel: true,
            photoUrls: true,
            isVerified: true,
            reporterName: true,
            reportedBy: {
              select: { firstName: true }
            }
          }
        },
        // Updates for timeline. The page shows each as an update on the pet, with no name: so only what the
        // owner's own account wrote is sent (filtered below; `authorId` does not leave). Anyone who had started
        // a walk for the pet could post one, and it appeared here as if it were the owner's word.
        updates: {
          where: { isUpdate: true },
          orderBy: { createdAt: 'desc' },
          take: 40,
          select: {
            id: true,
            content: true,
            createdAt: true,
            isPinned: true,
            authorId: true
          }
        }
      }
    });

    // Return 404 if case not found
    if (!missionData) {
      await logEvent({
        event_type: 'public_case.detail_failed',
        resource_type: 'public_case',
        action: 'read',
        result: 'failure',
        error_code: 'CASE_NOT_FOUND',
        error_message: `Case ${caseNumber} not found`,
        actor_role: null,
        metadata: {
          caseNumber,
          found: false
        }
      });

      return NextResponse.json({
        error: 'Mission not found',
        code: 'CASE_NOT_FOUND',
        message: 'This case does not exist or is not publicly available'
      }, { status: 404 });
    }

    // Town and state from the last-seen address (app/lib/placeLabel.js)
    const parsedPlace = parsePlace(missionData.lastSeenAddress);
    const city = parsedPlace?.city || 'Unknown';
    const state = parsedPlace?.state || 'XX';

    // Who is asking, only to say whether this is their own pet. The same rule as Mission Control's
    // (searcherFor, app/lib/searcher.js): the account the report was filed to, or whoever holds the owner's key
    // to this one search, which is how someone who reported without an account is the owner (app/lib/ownerKey.js).
    let viewerId = null;
    try {
      viewerId = (await getServerSession(authOptions))?.user?.id || null;
    } catch {
      // A page anyone may read: a session that cannot be read is nobody signed in.
      viewerId = null;
    }
    const viewerIsOwner = Boolean(viewerId && viewerId === missionData.reporterId) || holdsOwnerKey(request, missionData);

    // How many neighbors were alerted about the pet, for the owner alone (their phone page says it, as the
    // search screen does: app/lib/searchPicture.js). Nobody else is sent it. A count that fails is left out.
    let neighborsAlerted = null;
    if (viewerIsOwner) {
      try {
        // Neighbors only: a match found for the pet is sent to the owner as an alert on the same case.
        neighborsAlerted = await prisma.alert.count({ where: { caseId: missionData.id, ...(missionData.reporterId ? { userId: { not: missionData.reporterId } } : {}) } });
      } catch {
        neighborsAlerted = null;
      }
    }

    // Build response
    const response = {
      id: missionData.id,
      missionNumber: missionData.caseNumber,
      createdAt: missionData.createdAt,
      updatedAt: missionData.updatedAt,
      // Pet info
      petName: missionData.petName,
      petSpecies: missionData.petSpecies,
      petBreed: missionData.petBreed,
      petColor: missionData.petColor,
      // Not the MEDIUM a report posted without a size holds as a placeholder.
      petSize: knownSize(missionData) || null,
      petPhotoUrl: normalizePhotoUrl(missionData.petPhotoUrl),
      petDescription: missionData.petDescription,
      // The questionnaire, and the lines it produces for the page
      details: publicDetails(missionData.details),
      finderGuide: finderGuide(missionData.details, { name: missionData.petName, species: missionData.petSpecies }),
      needsMedication: Boolean(missionData.needsMedication),
      hasReward: Boolean(missionData.hasReward),
      rewardAmount: missionData.hasReward ? missionData.rewardAmount || null : null,
      escapeScenario: missionData.escapeScenario,
      // Location
      city,
      state,
      place: parsedPlace?.label || null,
      lastSeenAddress: missionData.lastSeenAddress,
      lastSeenLatitude: missionData.lastSeenLatitude,
      lastSeenLongitude: missionData.lastSeenLongitude,
      lastSeenAt: missionData.lastSeenAt,
      timeZone: zoneFor(missionData), // dates on the page are written in the pet's own zone, like the flyer
      searchRadius: missionData.searchRadius,
      // Status
      status: missionData.status,
      priority: missionData.priority,
      reportType: missionData.reportType,
      resolution: missionData.resolution,
      resolvedAt: missionData.resolvedAt,
      isUrgent: missionData.priority === 'URGENT',
      // Whether the person asking is the owner, so the page can show the owner's own panel. The owner's account
      // id itself is not sent: it went to anyone who opened the page.
      viewerIsOwner,
      ...(viewerIsOwner ? { neighborsAlerted } : {}),
      // Engagement metrics
      viewCount: missionData.viewCount || 0,
      shareCount: missionData.shareCount || 0,
      activeSearchers: missionData.activeSearchers || 0,
      // Sightings for map and timeline
      sightings: (missionData.sightings || []).map(s => ({
        id: s.id,
        sightedAt: s.sightedAt,
        latitude: s.latitude,
        longitude: s.longitude,
        address: s.address,
        description: s.description,
        certaintyLevel: s.certaintyLevel,
        photoUrls: s.photoUrls,
        isVerified: s.isVerified,
        // Account deletion anonymizes users to the literal firstName
        // 'Deleted' (api/account/delete). The public page was printing
        // "Deleted reported a sighting" as if that were a person's name.
        reporterName:
          s.reporterName
          || (!s.reportedBy?.firstName || s.reportedBy.firstName === 'Deleted'
            ? 'A neighbor'
            : s.reportedBy.firstName)
      })),
      sightingsCount: missionData.sightings?.length || 0,
      // Updates for timeline: the owner's own, newest ten
      updates: (missionData.updates || [])
        .filter((u) => u.authorId && u.authorId === missionData.reporterId)
        .slice(0, 10)
        .map(({ authorId, ...update }) => update)
    };

    // Contact block: the case page turns this into a "call the owner" tel: link,
    // so the phone stays. Two things deliberately do NOT ship here:
    //
    //   email     - nothing renders it (the case page has no mailto path), and an
    //               address on a public endpoint is pure harvest material. SEC-3
    //               (__tests__/api/reports-id-pii.test.js) closed exactly this on
    //               /api/reports/[id]; this route is the same class.
    //   full name - the screen only ever needs "call <first name>", and a full
    //               name plus a phone plus a neighbourhood is an identity.
    //
    // The phone is still per-case PII on an unauthenticated route, so the handler
    // is rate limited (see PUBLIC_CASE_DETAIL_LIMIT above) to keep a legitimate
    // one-off lookup working while making enumeration expensive.
    //
    // Only a number a phone can dial ships: found reports stored the words
    // "Not provided" when the finder left the field blank, and the page
    // turned that into a Call button.
    const contactFirstName = String(missionData.ownerName || '').trim().split(/\s+/)[0] || 'The owner';
    // The number as stored (so a +1 survives into the page's tel: link); the
    // page formats it for reading.
    const contactPhone = casePhone({ contact: { phone: missionData.ownerPhone } }) ? String(missionData.ownerPhone).trim() : null;
    response.contact = {
      available: Boolean(contactPhone),
      name: contactFirstName,
      phone: contactPhone,
      disclaimer: 'Contact information provided by reporter. Please exercise caution when communicating with strangers.'
    };

    const responseTime = Date.now() - startTime;

    await logEvent({
      event_type: 'public_case.detail_viewed',
      resource_type: 'public_case',
      resource_id: missionData.id,
      action: 'read',
      result: 'success',
      actor_role: null, // anonymous public user
      metadata: {
        caseNumber,
        missionId: missionData.id,
        city,
        state,
        petSpecies: missionData.petSpecies,
        reportType: missionData.reportType,
        response_time_ms: responseTime
      }
    });

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error fetching public case detail:', error);

    await logEvent({
      event_type: 'public_case.detail_failed',
      resource_type: 'public_case',
      action: 'read',
      result: 'failure',
      error_code: 'INTERNAL_ERROR',
      error_message: error.message,
      actor_role: null, // anonymous public user
      metadata: {
        caseNumber,
        error_stack: error.stack?.substring(0, 500)
      }
    });

    return NextResponse.json({
      error: 'Failed to fetch case detail',
      code: 'INTERNAL_ERROR',
      message: error.message
    }, { status: 500 });
  }
}
