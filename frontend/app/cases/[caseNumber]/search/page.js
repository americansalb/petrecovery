/**
 * A pet's search view: the pet's page at the address it has while someone
 * is out on an area of its search (/cases/[caseNumber]/search).
 *
 * The pet's page puts this address in place without loading anything
 * (../components/useSearchView.js), and app/lib/navChrome.js lists it
 * with the takeovers, so the map has the whole screen. This file is what
 * answers when a browser asks for the address itself: a phone reading a
 * tab again, or a link someone copied. It renders the pet's page, and that
 * page decides. Someone who has an area of this search gets the view back.
 * Anyone else is on the pet's page, with its bars.
 *
 * The link preview is the pet's own. The pet's page is the address that
 * ranks, so this one is kept out of search engines.
 */

import CasePage, { generateMetadata as petMetadata } from '../page';

export const dynamic = 'force-dynamic';

export async function generateMetadata(props) {
  const metadata = await petMetadata(props);
  return { ...metadata, robots: { index: false, follow: false } };
}

export default CasePage;
