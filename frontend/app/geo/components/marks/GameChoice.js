'use client';

/**
 * Which game: the names in their own lettering, one lit. The front page
 * stacks them; Multiplayer has them in a row (`row`).
 *
 * The lettering is a drawing, so each button carries its name as text.
 */
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import GameMark from './GameMark';

export default function GameChoice({ games, value, onChange, notes = {}, row = false, disabled = false }) {
  return (
    <div className="pe-game-choices" role="group" aria-label="Game" data-row={row || undefined} data-three={games.length > 2 || undefined}>
      {games.map((name) => (
        <button key={name} type="button" className="pe-mode-choice" data-game={name} aria-pressed={value === name} disabled={disabled} onClick={() => onChange(name)}>
          <span className="sr-only">{notes[name] ? `${GAME_LABELS[name]} ${notes[name]}` : GAME_LABELS[name]}</span>
          <GameMark key={value === name ? 'on' : 'off'} game={name} height={null} live={value === name} wave={!row} label={false} />
        </button>
      ))}
    </div>
  );
}
