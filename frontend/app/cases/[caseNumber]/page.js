/**
 * A pet's page. Server component: the link preview and what the page is
 * drawn inside.
 *
 * The metadata is the pet's own (photo, name, where it was last seen), so a
 * link pasted into a chat shows the pet.
 *
 * The page itself is the Rescue Force's page flown in to this pet (founder,
 * 2026-12-27: "the rescue forces page and the individual pet page have to
 * be integrated into a single thing. It has to be a seamless experience").
 * So this reads which force is looking for the pet (app/lib/petRoom.js: the
 * viewer's own force when they are in one, else the first to take the pet
 * on) and renders that force's page around it, exactly as
 * /rescue-forces/[id] does (app/rescue-forces/[id]/(tabs)/layout.js and
 * page.js). The Pets tab sees that the address is a pet's and opens on that
 * pet (PetsTab.js); "The whole area" flies back out to the force without
 * loading a page. A pet no force has yet gets the same screen on its own,
 * with the way back to Lost & Found (CasePageClient.js).
 */

import { getServerSession } from 'next-auth';
import prisma from '@/app/lib/prisma';
import { authOptions } from '@/app/lib/auth';
import {
  missionWhere,
  missionShareSelect,
  missionShareMetadata,
  genericShareMetadata,
} from '@/app/lib/shareMetadata';
import { findPetForce } from '@/app/lib/petRoom';
import { getForcePage } from '@/app/lib/forcePage';
import { readForceToday } from '@/app/lib/forceToday';
import ForceShell from '@/app/rescue-forces/[id]/(tabs)/ForceShell';
import PetsTab from '@/app/rescue-forces/[id]/(tabs)/PetsTab';
import CasePageClient from './CasePageClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { caseNumber } = await params;

  try {
    // A case number, or a case id (older links and push alerts use ids).
    const caseData = await prisma.case.findFirst({
      where: missionWhere(caseNumber),
      select: missionShareSelect,
    });

    if (!caseData) {
      return genericShareMetadata(
        'Case Not Found | ReunitePets',
        'This case may have been resolved or removed.'
      );
    }

    return missionShareMetadata(caseData, {
      canonicalPath: `/cases/${caseData.caseNumber}`,
      // The canonical case page is the one mission URL that should rank,
      // and only while the search is live
      index: caseData.status === 'ACTIVE' || caseData.status === 'IN_PROGRESS',
    });
  } catch (error) {
    console.error('Error generating metadata:', error);
    return genericShareMetadata(
      'Lost Pet Case | ReunitePets',
      'Help find lost pets and reunite them with their families.'
    );
  }
}

/** The force's page to draw around the pet, or null: no such pet, no force has it, or the read failed. */
async function forceAround(caseNumber) {
  try {
    const session = await getServerSession(authOptions);
    const found = await findPetForce(caseNumber, { userId: session?.user?.id || null });
    if (!found?.forceId) return null;
    const data = await getForcePage(found.forceId);
    if (!data) return null;
    return { data, today: await readForceToday(found.forceId, data) };
  } catch (error) {
    // The pet's page still opens on its own when the force's part cannot be read.
    console.error('Pet page: the force could not be read:', error);
    return null;
  }
}

export default async function CasePage({ params }) {
  const { caseNumber } = await params;
  const around = await forceAround(caseNumber);
  if (!around) return <CasePageClient />;
  return (
    <ForceShell data={around.data}>
      <PetsTab today={around.today} />
    </ForceShell>
  );
}
