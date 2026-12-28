/**
 * GET /api/mission/[missionId]/own?k=<key>
 * GET /api/mission/[missionId]/own?t=<link>
 *
 * The owner's link, from the email sent when a report is made without an
 * account (app/lib/ownerKey.js). It swaps the key in the link for the
 * cookie that carries it and goes to where that search is run, as its
 * owner: on any phone or computer, with no password. For a lost pet whose
 * search is open that is the pet's own page (founder, 2026-12-28, asked
 * whether this link should open the pet's page instead of the search
 * screen: "Pet page links"); for any other report it is the search screen,
 * as before (app/lib/searchHome.js).
 *
 * `t` is the owner's link from a later email, such as the one that says
 * the pet was seen (founder, 2026-12-27: "Shouldn't it recognize the
 * email that I'm the owner? ... Even if I'm not signed in, it should know
 * that"). It is signed by the site and good for a week; it does the same,
 * until its date. A browser that already holds the search keeps what it
 * has: the key from the report outlasts a link.
 *
 * A key that is wrong or too old changes nothing: the page opens as it
 * does for anyone. Where the link goes is decided by the report alone,
 * never by the key, so the answer is the same either way and nothing is
 * learned by trying keys.
 * The link is long and random, and the route is rate limited all the same.
 */
import { NextResponse } from 'next/server';
import prisma from '@/app/lib/prisma';
import { missionWhere } from '@/app/lib/shareMetadata';
import { getBaseUrl } from '@/app/lib/config';
import { withRateLimitAsync, rateLimitResponse } from '@/app/lib/rateLimit';
import { keyIsFresh, keyMatches, linkMatches, holdsOwnerKey, ownerCookie } from '@/app/lib/ownerKey';
import { searchHome, searchScreen } from '@/app/lib/searchHome';
import { logEvent } from '@/lib/logging';

export const dynamic = 'force-dynamic';

const OWN_LIMIT = { windowMs: 60 * 1000, maxRequests: 10, blockDurationMs: 10 * 60 * 1000 };

export async function GET(request, { params }) {
  const limit = await withRateLimitAsync(request, OWN_LIMIT, 'mission:own');
  if (!limit.success) return rateLimitResponse(limit);
  const { missionId } = await params;
  const asked = new URL(request.url).searchParams;
  const key = asked.get('k');
  const link = asked.get('t');
  const pet = await prisma.case
    .findFirst({
      where: missionWhere(missionId),
      select: { id: true, caseNumber: true, ownerKeyHash: true, ownerKeyAt: true, status: true, resolution: true, reportType: true, lastSeenLatitude: true, lastSeenLongitude: true },
    })
    .catch(() => null);
  // Always the same place for this report, at the site's own address: where its search is run. With the key, as the owner.
  const to = NextResponse.redirect(`${getBaseUrl()}${pet ? searchHome(pet) : searchScreen(missionId)}`, 303);
  // The key must not stay in the address bar's history as a page, be sent on as a referrer, or be kept by a cache.
  to.headers.set('Referrer-Policy', 'no-referrer');
  to.headers.set('Cache-Control', 'no-store');
  if (pet && keyIsFresh(pet.ownerKeyAt) && keyMatches(key, pet.ownerKeyHash)) {
    const kept = ownerCookie(pet.id, key);
    to.cookies.set(kept.name, kept.value, kept.options);
    logEvent({ event_type: 'owner_key.opened', resource_type: 'case', resource_id: pet.id, action: 'read', result: 'success' }).catch(() => {});
  } else if (pet && linkMatches(link, pet.id)) {
    // This browser may be the one that made the report: its key is good for longer than a link, so it stays.
    if (!holdsOwnerKey(request, pet)) {
      const kept = ownerCookie(pet.id, link);
      to.cookies.set(kept.name, kept.value, kept.options);
    }
    logEvent({ event_type: 'owner_link.opened', resource_type: 'case', resource_id: pet.id, action: 'read', result: 'success' }).catch(() => {});
  }
  return to;
}
