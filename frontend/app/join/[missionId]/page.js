/**
 * The pet's share link, /join/[id]: the link an owner or a Rescue Force
 * pastes into a text or a group chat to bring people to a search.
 *
 * People are sent straight on to where the search is run: for an open lost
 * pet its own page, which needs no account to take an area or to send a
 * sighting (app/lib/searchHome.js; founder, 2026-12-29: "make it 100%").
 * `?action=sighting` opens it on the sighting's card. Link preview bots
 * never run that redirect. They read the tags served here, so a texted
 * link unfurls as the ask, "Join the search for Max", with the pet's own
 * photo (docs/LINK_PREVIEWS.md, "Legacy redirect routes still need cards").
 */
import prisma from '@/app/lib/prisma';
import {
  missionWhere,
  missionShareSelect,
  missionShareMetadata,
  genericShareMetadata,
} from '@/app/lib/shareMetadata';
import { searchHome, searchScreen } from '@/app/lib/searchHome';
import JoinRedirect from './JoinRedirect';

export async function generateMetadata({ params }) {
  try {
    const mission = await prisma.case.findFirst({
      where: missionWhere(params.missionId),
      select: missionShareSelect,
    });
    if (!mission) return genericShareMetadata();
    return missionShareMetadata(mission, { variant: 'join' });
  } catch (error) {
    console.error('Error generating join metadata:', error);
    return genericShareMetadata();
  }
}

// Read for each visit: where the search is run changes when the pet comes home.
export const dynamic = 'force-dynamic';

export default async function JoinMissionPage({ params, searchParams }) {
  const seen = searchParams?.action === 'sighting';
  let pet = null;
  try {
    pet = await prisma.case.findFirst({
      where: missionWhere(params.missionId),
      select: { id: true, caseNumber: true, status: true, resolution: true, reportType: true, lastSeenLatitude: true, lastSeenLongitude: true },
    });
  } catch (error) {
    console.error('Error reading the pet of a share link:', error);
  }
  // A link that matches no pet still opens the search screen, which says so.
  return <JoinRedirect href={pet ? searchHome(pet, { seen }) : searchScreen(params.missionId)} />;
}
