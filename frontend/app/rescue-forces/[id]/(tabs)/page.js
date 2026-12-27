/**
 * A Rescue Force's page, Pets tab: the map of its area with the pets lost
 * and found in it (reunited ones when asked for), and over the map what a
 * member can do today (./PetsTab.js). The force's name, its one action
 * and the tabs come from ./layout.js.
 *
 * Server-rendered for link previews and search engines; the share card is
 * the force's (./forceMetadata.js).
 */

import { notFound } from 'next/navigation';
import { getForcePage } from '@/app/lib/forcePage';
import { readForceToday } from '@/app/lib/forceToday';
import { forceMetadata } from './forceMetadata';
import PetsTab from './PetsTab';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return forceMetadata(id);
}

export default async function ForcePetsPage({ params, searchParams }) {
  const { id } = await params;
  const query = (await searchParams) || {};
  const data = await getForcePage(id);
  if (!data) notFound();
  const justCreated = query.created === 'true' && data.viewer.role === 'FOUNDER';
  // What floats over the map: the ground of each search, what is needed, the next search party, the latest posts.
  const today = await readForceToday(id, data);
  return <PetsTab justCreated={justCreated} today={today} />;
}
