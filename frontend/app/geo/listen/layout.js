/**
 * Listen's segment: its own link preview (docs/LINK_PREVIEWS.md), and the
 * fonts for every script, because the answer shows what was said.
 */

import { buildShareMetadata } from '@/app/lib/geo/meta';
import { scriptFontClasses } from '../script/fonts';

export const metadata = buildShareMetadata({
  title: 'Listen | Probably Earth',
  // No count and no names, as on Script's page.
  description: 'Hear somebody speak and pin where the language is spoken. Scored by the distance to the places it is used.',
  index: false,
});

export default function ListenLayout({ children }) {
  return <div className={scriptFontClasses}>{children}</div>;
}
