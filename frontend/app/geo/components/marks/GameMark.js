/**
 * The three games, each lettered the way it is played: Street on a street
 * sign, Script in calligraphy, Listen as a sound wave.
 *
 * `height` is the height of the capitals' box in CSS pixels, so the three
 * sit at one size beside each other; without one, the style sheet sets
 * `--mark`. `live` lets the wave move and the pen
 * write: for the one that is chosen, not for a row of small ones.
 */
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import { BAR, LISTEN, SCRIPT, STREET, WAVE } from './lettering';
import './marks.css';

const threes = (flat) => Array.from({ length: flat.length / 3 }, (_, i) => flat.slice(i * 3, i * 3 + 3));
const WORD = threes(LISTEN);
const SOUND = threes(WAVE);

function Street() {
  return (
    <svg viewBox="0 0 330 122" className="pe-mark-street">
      <rect className="pe-mark-plate" width="330" height="122" rx="17" />
      <rect className="pe-mark-line" x="8" y="8" width="314" height="106" rx="11" />
      <path transform="translate(24.4 96.5)" d={STREET} />
    </svg>
  );
}
function Script() {
  return (
    <svg viewBox="-3 -86 220 132" className="pe-mark-script">
      <path d={SCRIPT} />
    </svg>
  );
}
function Listen({ wave }) {
  return (
    <svg viewBox={`4 -4 ${wave ? 486 : 266} 92`} className="pe-mark-listen">
      {WORD.map(([x, y, h]) => <rect key={`${x}-${y}`} x={x} y={y} width={BAR} height={h} rx={BAR / 2} />)}
      {wave ? SOUND.map(([x, y, h], i) => <rect key={x} className="pe-mark-beat" style={{ '--n': i }} x={x} y={y} width={BAR} height={h} rx={BAR / 2} />) : null}
    </svg>
  );
}

const DRAW = { street: Street, script: Script, listen: Listen };

export default function GameMark({ game = 'street', height = 64, live = false, wave = true, className = '', label = true }) {
  const Draw = DRAW[game] || Street;
  return (
    <span className={`pe-mark ${className}`} data-game={game} data-live={live || undefined} style={height ? { '--mark': `${height}px` } : undefined} role={label ? 'img' : undefined} aria-label={label ? GAME_LABELS[game] : undefined} aria-hidden={label ? undefined : 'true'}>
      <Draw wave={wave} />
    </span>
  );
}
