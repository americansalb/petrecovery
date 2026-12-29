/**
 * Deletes reports for good, with everything the site made for them. Admins
 * only: the two routes that call it check that (DELETE /api/missions/[id]
 * and POST /api/missions/bulk).
 *
 * Founder, 2026-12-29: "AS THE DEV i AM TRYING TO DELETE TEST ONES AND i AM
 * UNABLE TO". Each route had a list of its own that named columns the tables
 * do not have, so every delete had failed since it was written.
 *
 * Most tables that hold a part of a search are linked to the report in the
 * database and go with it. The ones that only write its id down are named
 * here, and __tests__/delete-reports.test.js holds these lists to the real
 * schema: a column that does not exist, or a new table that writes a
 * report's id and is in no list, fails it.
 */
import prisma from '@/app/lib/prisma';

/** Gone with the report: [table, the column with the report's id]. */
export const CLEARED = [
  ['searchTask', 'caseId'],
  ['searchZoneVisit', 'caseId'],
  ['searchZone', 'caseId'],
  ['searchStreet', 'caseId'],
  ['searchGrid', 'caseId'],
  ['searchSession', 'missionId'],
  ['searchMessage', 'caseId'],
  ['caseClue', 'caseId'],
  ['helpRequest', 'caseId'],
  ['gPSBreadcrumb', 'caseId'],
  ['volunteerPath', 'missionId'],
  ['volunteerSignal', 'missionId'],
  ['flyerPosting', 'missionId'],
  ['shelterContact', 'missionId'],
  ['squadTask', 'caseId'],
  ['squadActivity', 'caseId'],
  ['divisionAlert', 'caseId'],
  ['surgeEvent', 'caseId'],
  ['sighting', 'caseId'],
  ['shelterMatch', 'caseId'],
  ['conversation', 'lostCaseId'],
  ['conversation', 'foundCaseId'],
  ['caseFollow', 'caseId'],
  ['shareEvent', 'caseId'],
  ['successStory', 'caseId'],
  ['activityFeedItem', 'caseId'],
  ['petImageAnalysis', 'caseId'],
  ['petFacialFeatures', 'caseId'],
];

/** Stay, and no longer point at it: an animal someone saw, and a shelter's own records. */
export const UNLINKED = [
  ['seenAnimal', 'caseId'],
  ['shelterIntake', 'matchedCaseId'],
  ['shelterAnimal', 'matchedCaseId'],
  ['agencyIntake', 'matchedCaseId'],
];

/**
 * Stay as they are. WaiverAcceptance is proof and is never edited or deleted (CLAUDE.md); SaramaUsage is what a
 * person's limit is counted from; the rest are money, points and hours that belong to a person.
 */
export const KEPT = ['waiverAcceptance', 'saramaUsage', 'donation', 'rewardEscrow', 'insuranceClaim', 'pointsLog', 'verifiedAction', 'volunteerShift', 'integration'];

// The report form makes the pet's own record in the same moment as the report. An older one is the owner's, with
// its health book, and a deleted report leaves it alone.
const SAME_MOMENT_MS = 2 * 60_000;

/** Deletes them all or none. Gives the numbers of the reports that were deleted. */
export async function deleteReports(ids) {
  return prisma.$transaction(
    async (tx) => {
      const reports = await tx.case.findMany({ where: { id: { in: ids } }, select: { id: true, caseNumber: true, petName: true, petId: true, createdAt: true, pet: { select: { createdAt: true } } } });
      if (!reports.length) return [];
      const gone = reports.map((r) => r.id);
      const now = new Date();
      for (const [table, column] of CLEARED) await tx[table].deleteMany({ where: { [column]: { in: gone } } });
      for (const [table, column] of UNLINKED) await tx[table].updateMany({ where: { [column]: { in: gone } }, data: { [column]: null } });
      // A post about the pet leaves the discussion the way a member's own deleted post does.
      await tx.squadPost.updateMany({ where: { caseId: { in: gone }, isDeleted: false }, data: { isDeleted: true, deletedAt: now } });
      // A notice about it would open a page that is not there.
      await tx.notification.deleteMany({ where: { OR: reports.flatMap((r) => [{ actionUrl: { contains: r.id } }, { actionUrl: { contains: r.caseNumber } }]) } });
      await tx.case.deleteMany({ where: { id: { in: gone } } });
      const made = reports.filter((r) => r.petId && r.pet && Math.abs(new Date(r.createdAt) - new Date(r.pet.createdAt)) < SAME_MOMENT_MS).map((r) => r.petId);
      if (made.length) await tx.pet.updateMany({ where: { id: { in: made }, isDeleted: false, cases: { none: {} } }, data: { isDeleted: true, deletedAt: now } });
      return reports.map((r) => ({ id: r.id, caseNumber: r.caseNumber, petName: r.petName }));
    },
    { timeout: 30_000 }
  );
}
