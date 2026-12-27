'use client';

/**
 * Which game a page is about: the names in their own lettering, side by
 * side, each on a button, with the chosen one filled and ticked.
 *
 * The lettering is a drawing, so each button carries its name as text.
 */
import { Check } from 'lucide-react';
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import GameMark from './GameMark';

export default function GameChoice({ games, value, onChange, notes = {}, disabled = false }) {
  return (
    <div className="pe-game-choices" role="group" aria-label="Game" data-three={games.length > 2 || undefined}>
      {games.map((name) => (
        <button key={name} type="button" className="pe-mode-choice" data-game={name} aria-pressed={value === name} disabled={disabled} onClick={() => onChange(name)}>
          <span className="sr-only">{notes[name] ? `${GAME_LABELS[name]} ${notes[name]}` : GAME_LABELS[name]}</span>
          <GameMark key={value === name ? 'on' : 'off'} game={name} height={null} live={value === name} wave={false} label={false} />
          {value === name ? <Check className="pe-mode-tick" size={14} strokeWidth={3.5} aria-hidden="true" /> : null}
        </button>
      ))}
    </div>
  );
}
