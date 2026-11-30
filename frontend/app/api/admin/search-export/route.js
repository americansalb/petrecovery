/**
 * GET /api/admin/search-export
 *
 * Every lost-pet search as data for the search simulation, without an
 * address (app/lib/searchExport.js), as a JSON download. Staff only.
 *
 * ?since=2026-01-01 limits it to searches reported since then.
 */

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import prisma from '@/app/lib/prisma';
import { zoneFor } from '@/app/lib/caseZone';
import { exportRow, numberSearchers, EXPORT_SCHEMA, EXPORT_VERSION } from '@/app/lib/searchExport';
import { logEvent } from '@/lib/logging';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = await getServerSession(authOptions).catch(() => null);
  if (!session?.user || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const since = new URL(request.url).searchParams.get('since');
  const from = since && Number.isFinite(new Date(since).getTime()) ? new Date(since) : null;

  const cases = await prisma.case.findMany({
    where: { reportType: 'LOST', ...(from ? { createdAt: { gte: from } } : {}) },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      petSpecies: true,
      petSize: true,
      details: true,
      escapeScenario: true,
      status: true,
      resolution: true,
      resolvedAt: true,
      expiresAt: true,
      createdAt: true,
      lastSeenAt: true,
      lastSeenLatitude: true,
      lastSeenLongitude: true,
      foundLatitude: true,
      foundLongitude: true,
      foundWhen: true,
      sightings: { select: { sightedAt: true, latitude: true, longitude: true, certaintyLevel: true, witnessState: true } },
      followUps: { where: { answer: { not: null } }, select: { day: true, answer: true, answeredAt: true } },
    },
  });

  const ids = cases.map((c) => c.id);
  const [zones, tasks] = await Promise.all([
    prisma.searchZone.findMany({
      where: { caseId: { in: ids } },
      select: { caseId: true, ring: true, fromMeters: true, toMeters: true, bearingFrom: true, bearingTo: true, heartLatitude: true, heartLongitude: true, visits: { select: { searcherId: true, startedAt: true, endedAt: true, outcome: true, covered: true, createdAt: true } } },
    }),
    prisma.searchTask.findMany({ where: { caseId: { in: ids } }, select: { caseId: true, kind: true, status: true, createdAt: true, doneAt: true } }),
  ]);
  const byCase = (rows) => rows.reduce((m, r) => m.set(r.caseId, [...(m.get(r.caseId) || []), r]), new Map());
  const zonesOf = byCase(zones);
  const tasksOf = byCase(tasks);

  const rows = cases
    .map((c) => exportRow({ ...c, timeZone: zoneFor(c), zones: numberSearchers(zonesOf.get(c.id) || []), tasks: tasksOf.get(c.id) || [] }))
    .filter(Boolean);

  await logEvent({
    event_type: 'admin.search_export',
    actor_user_id: session.user.id,
    resource_type: 'case',
    action: 'read',
    result: 'success',
    metadata: { rows: rows.length, since: from ? from.toISOString() : null },
  }).catch(() => {});

  const body = { schema: EXPORT_SCHEMA, version: EXPORT_VERSION, generatedAt: new Date().toISOString(), cases: rows };
  return new NextResponse(JSON.stringify(body), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="reunitepets-searches-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
