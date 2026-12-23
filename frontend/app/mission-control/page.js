/**
 * Mission Control: the search for one pet
 * (/mission-control?mission=<case number>).
 *
 * Rebuilt from a blank page (founder, 2026-12-23): "for the current mission
 * control, I would like you to delete everything we have and start from
 * scratch ... The underlying mechanics and things like that, they can stay,
 * but the interface itself needs to be gone." The interface that was here
 * until that day is in the repository's history and nowhere else. What it
 * must do is in CLAUDE.md, "Mission Control tells each person what to do".
 *
 * The page is open to anyone holding the link, so the address gets pasted
 * into chats: this server page gives it the pet's own link preview
 * (docs/LINK_PREVIEWS.md). Preview bots do not run the screen.
 */
import prisma from '@/app/lib/prisma';
import { missionWhere, missionShareSelect, missionShareMetadata, genericShareMetadata } from '@/app/lib/shareMetadata';
import Search from './Search';

export async function generateMetadata({ searchParams }) {
  const param = searchParams?.mission || searchParams?.caseId;
  if (!param || typeof param !== 'string') return genericShareMetadata();
  try {
    const mission = await prisma.case.findFirst({ where: missionWhere(param), select: missionShareSelect });
    if (!mission) return genericShareMetadata();
    return missionShareMetadata(mission, { variant: 'join' });
  } catch (error) {
    console.error('Error generating search metadata:', error);
    return genericShareMetadata();
  }
}

export default function MissionControl() {
  return <Search />;
}
