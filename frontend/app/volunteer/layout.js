/**
 * Static share metadata for /volunteer (see docs/LINK_PREVIEWS.md).
 */

import { buildShareMetadata } from '@/app/lib/shareMetadata';

export const metadata = buildShareMetadata({
  title: 'Help find lost pets near you | ReunitePets',
  description: 'See which pets are missing near you, search one area of ground for one of them, or report where you saw one.',
  index: true,
});

export default function VolunteerLayout({ children }) {
  return children;
}
