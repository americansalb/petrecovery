/**
 * A game address that does not exist.
 *
 * Without this, an unmatched path under /geo fell through to the pet
 * site's 404 (app/not-found.js): a player on probablyearth.com who
 * mistyped a room link was shown ReunitePets branding, a paw print, and
 * links to Lost & Found and Report Pet. The game is a site of its own
 * (docs/GEO.md), so its dead ends have to land in it.
 *
 * A server component on purpose: it inherits the game's header and
 * footer from app/geo/layout.js, so the way out is the navigation the
 * player already knows rather than a button invented for this page.
 */

import Link from 'next/link';
import { PageHead } from './components/earth/Sky';

export default function GeoNotFound() {
  return (
    <main>
      <PageHead className="pe-pagehead--whole" title="That page is not here" lead="Check the link, or start a game from the menu.">
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/geo" className="ui-btn ui-btn--primary ui-btn--lg">Play</Link>
          <Link href="/geo/rooms" className="ui-btn ui-btn--glass ui-btn--lg">Multiplayer</Link>
        </div>
      </PageHead>
    </main>
  );
}
