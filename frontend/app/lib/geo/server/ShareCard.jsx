/**
 * The link-preview card for a shared game (1200x630), rendered by satori.
 * satori rules: every box with more than one child is display: flex, and
 * only the font families we bundle exist.
 *
 * The wordmark and the host come from the caller. They were literals -
 * "Where on Earth" and "reunitepets.org/geo" - which meant the card
 * kept the pre-rename name months after the rename, and pointed at the
 * pet site even when the game was served on a domain of its own, which
 * is the one thing docs/GEO.md says share cards must not do.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GAME_NAME } from '../meta';

// The game's own Earth, as a picture (public/geo/earth/README.md).
const EARTH = `data:image/jpeg;base64,${readFileSync(join(process.cwd(), 'public', 'geo', 'earth', 'still.jpg')).toString('base64')}`;

// The --pe-* colours from app/geo/theme.css, which satori cannot read.
const CANVAS = '#060811';
const MUTED = '#d6dce8';
const MISS = '#ff7a6c';

export function ShareCard({ headline, subline, rounds, footer, mode, wordmark = GAME_NAME, site = '' }) {
  const isStreak = mode === 'streak';
  const bars = rounds.slice(0, 12);
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', backgroundColor: CANVAS, color: '#fff', fontFamily: 'Hanken Grotesk', fontWeight: 500 }}>
      <img src={EARTH} width={1200} height={630} style={{ position: 'absolute', top: 0, left: 0 }} />
      {/* The words are on the left and along the foot, so the Earth goes dark there. */}
      <div style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630, backgroundImage: 'linear-gradient(90deg, rgba(6,8,17,0.86) 30%, rgba(6,8,17,0) 78%)' }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, width: 1200, height: 300, backgroundImage: 'linear-gradient(180deg, rgba(6,8,17,0), rgba(6,8,17,0.94))' }} />
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: '48px 56px 50px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 34, letterSpacing: -0.7 }}>
          <div style={{ fontWeight: 600 }}>{wordmark}</div>
          <div style={{ fontSize: 28 }}>{site}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 132, fontWeight: 600, letterSpacing: -6, lineHeight: 1 }}>{headline}</div>
          <div style={{ fontSize: 36, letterSpacing: -0.5, marginTop: 14 }}>{subline}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          {/* How each round went: a bar the height of its score. */}
          <div style={{ display: 'flex', alignItems: 'flex-end', height: 110 }}>
            {bars.map((round, i) => {
              const height = isStreak ? (round.correct ? 110 : 24) : Math.max(12, Math.round((round.score / 5000) * 110));
              return <div key={i} style={{ width: 22, height, marginRight: 14, borderRadius: 11, backgroundColor: isStreak && !round.correct ? MISS : '#fff' }} />;
            })}
            {bars.length === 0 ? <div style={{ height: 110, width: 4 }} /> : null}
          </div>
          <div style={{ fontSize: 28, color: MUTED }}>{footer}</div>
        </div>
      </div>
    </div>
  );
}
