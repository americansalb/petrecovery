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

import { GAME_NAME } from '../meta';

// The --pe-* colours from app/geo/theme.css, which satori cannot read.
const CANVAS = '#f5f4ef';
const INK = '#14211c';
const MUTED = '#4b5751';
const SIGN = '#0a5b45';
const BLUE = '#1d5a9e';
const ORANGE = '#b84900';
const RED = '#a3243b';

function barColor(score) {
  if (score >= 4500) return SIGN;
  if (score >= 3000) return BLUE;
  if (score >= 1000) return ORANGE;
  return RED;
}

export function ShareCard({ headline, subline, rounds, footer, mode, wordmark = GAME_NAME, site = '' }) {
  const isStreak = mode === 'streak';
  const bars = rounds.slice(0, 12);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: CANVAS,
        color: INK,
        padding: '40px 48px 44px',
        fontFamily: 'Inter',
      }}
    >
      {/* A road sign: the board, and the white line just inside its edge. */}
      <div style={{ display: 'flex', padding: 8, borderRadius: 28, backgroundColor: SIGN }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flexGrow: 1,
            padding: '30px 40px 34px',
            border: '3px solid #fff',
            borderRadius: 21,
            color: '#fff',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontFamily: 'Overpass', fontSize: 34, fontWeight: 800 }}>{wordmark}</div>
            <div style={{ fontSize: 24 }}>{site}</div>
          </div>
          <div style={{ fontFamily: 'Overpass', fontSize: 120, fontWeight: 800, letterSpacing: -2, lineHeight: 1, marginTop: 34 }}>{headline}</div>
          <div style={{ fontSize: 34, marginTop: 8 }}>{subline}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', height: 130 }}>
          {bars.map((round, i) => {
            const height = isStreak ? (round.correct ? 130 : 26) : Math.max(12, Math.round((round.score / 5000) * 130));
            const color = isStreak ? (round.correct ? SIGN : RED) : barColor(round.score);
            return (
              <div
                key={i}
                style={{
                  width: 46,
                  height,
                  marginRight: 12,
                  borderRadius: 8,
                  backgroundColor: color,
                }}
              />
            );
          })}
          {bars.length === 0 ? <div style={{ height: 130, width: 4 }} /> : null}
        </div>
        <div style={{ fontSize: 26, color: MUTED }}>{footer}</div>
      </div>
    </div>
  );
}
