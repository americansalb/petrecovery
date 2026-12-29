/**
 * /seen/[id]: one animal someone saw and does not have (founder,
 * 2026-12-29: "Build Seen"). What anyone sees: the photo, where and when it
 * was seen, on the same map a pet's page has. SeenAnimalClient.js draws it.
 *
 * The link is meant to be pasted, so the card is the animal's own
 * (docs/LINK_PREVIEWS.md). It is out of search engines: it is over in days.
 */
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import { getUserRole } from '@/app/lib/authz';
import prisma from '@/app/lib/prisma';
import { casesHeldBy } from '@/app/lib/ownerKey';
import { forcesCovering } from '@/app/lib/forceCoverage';
import { known } from '@/app/lib/caseLabels';
import { runsOnPetPage } from '@/app/lib/searchHome';
import { isPoster, publicSeen, readSeen } from '@/app/lib/seenAnimals';
import { kindWord, seenTitle, seenWhen } from '@/app/lib/seenWords';
import { SITE_NAME, buildShareMetadata, genericShareMetadata, shareImage } from '@/app/lib/shareMetadata';
import SeenAnimalClient from './SeenAnimalClient';

export const dynamic = 'force-dynamic';

const read = cache((id) => readSeen(id));

export async function generateMetadata({ params }) {
  const { id } = await params;
  try {
    const row = await read(id);
    if (!row) return genericShareMetadata();
    const title = seenTitle(row);
    const near = row.place ? ` near ${row.place}` : '';
    return buildShareMetadata({
      title: `${title} seen${near} | ${SITE_NAME}`,
      description: `${seenWhen(row.lastSeenAt)}${near}. It was not caught. Is it yours, or have you seen it too?`,
      image: shareImage(row.photoUrl),
      imageAlt: title,
      canonical: `/seen/${row.id}`,
      index: false,
    });
  } catch (error) {
    console.error('Error generating seen metadata:', error);
    return genericShareMetadata();
  }
}

const PET = { id: true, caseNumber: true, petName: true, petSpecies: true, petPhotoUrl: true, status: true, resolution: true, reportType: true, lastSeenLatitude: true, lastSeenLongitude: true };

/** The reader's own open lost pets of this kind: on their account, or reported from this browser. */
async function lostOf(userId, request, species) {
  const held = await casesHeldBy(request).catch(() => []);
  const rows = await prisma.case.findMany({ where: { reportType: 'LOST', OR: [...(userId ? [{ reporterId: userId }] : []), { id: { in: held.map((c) => c.id) } }] }, select: PET, orderBy: { createdAt: 'desc' }, take: 20 });
  const kind = (s) => (s === 'CAT' || s === 'DOG' ? s : 'OTHER');
  return rows.filter((c) => runsOnPetPage(c) && kind(c.petSpecies) === species).slice(0, 5).map((c) => ({ caseNumber: c.caseNumber, name: known(c.petName) || `your ${kindWord(species)}`, photo: c.petPhotoUrl || null }));
}

export default async function SeenAnimalPage({ params }) {
  const { id } = await params;
  const row = await read(id);
  if (!row) notFound();
  const request = { headers: await headers() };
  const session = await getServerSession(authOptions).catch(() => null);
  const userId = session?.user?.id || null;
  const [forces, mine, role, linked] = await Promise.all([
    forcesCovering({ lat: row.latitude, lng: row.longitude }).catch(() => []),
    lostOf(userId, request, row.species).catch(() => []),
    userId ? getUserRole(userId) : null,
    row.caseId ? prisma.case.findUnique({ where: { id: row.caseId }, select: PET }) : null,
  ]);
  const force = forces.filter((f) => f.covers).sort((a, b) => a.distance - b.distance)[0] || null;
  return (
    <SeenAnimalClient
      animal={publicSeen(row, { sights: row.sights })}
      force={force ? { id: force.id, name: force.name } : null}
      mine={mine}
      canRemove={role === 'ADMIN' || isPoster(request, row, userId)}
      linked={linked && runsOnPetPage(linked) ? { caseNumber: linked.caseNumber, name: known(linked.petName) || 'a lost pet' } : null}
    />
  );
}
