import { NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import prisma from '@/app/lib/prisma';
import { getBaseUrl } from '@/app/lib/config';

/**
 * GET /rescue-forces/mine - where the phone's Rescue Forces tab goes.
 *
 * Founder, 2026-12-27: "in the phone in the bottom, I think rescue forces
 * needs to be more visible, because right now it takes way too many clicks
 * to get to the rescue forces page." It was three taps from anywhere: the
 * menu, Rescue Forces, then your force. Now it is one. The tab is the same
 * for every person, as the bar has to be (CLAUDE.md), so this address
 * decides where it lands: a member goes straight to their own force's page
 * (the one they are on duty for, or else the one they joined last), and
 * anyone else to the list, where they find the force for their town.
 *
 * Nothing else changes: /rescue-forces is still the list for everyone, and
 * the top bar on a computer still opens it.
 */

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const base = getBaseUrl();
  let userId = null;
  try {
    // The same cookie name the middleware reads (middleware.js).
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET, secureCookie: base.startsWith('https://') });
    userId = token?.id || null;
  } catch {
    userId = null;
  }
  let forceId = null;
  if (userId) {
    try {
      const mine = await prisma.rescueForceMember.findMany({
        where: { userId, isActive: true, rescueSquad: { isDeleted: false } },
        orderBy: { joinedAt: 'desc' },
        take: 20,
        select: { rescueSquadId: true, onDutyUntil: true },
      });
      const now = new Date();
      forceId = (mine.find((m) => m.onDutyUntil && m.onDutyUntil > now) || mine[0])?.rescueSquadId || null;
    } catch {
      // The list still works when the read does not.
      forceId = null;
    }
  }
  return NextResponse.redirect(`${base}${forceId ? `/rescue-forces/${encodeURIComponent(forceId)}` : '/rescue-forces'}`, 307);
}
