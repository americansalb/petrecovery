'use client';

/**
 * A game, as the button that starts it: its name in its own lettering, what
 * you do in it, and the word Play with a play sign.
 *
 * The front page had the names alone, lit one at a time, with one Play button
 * under them. Founder, 2026-12-27: "I didn't realize that they were buttons
 * to play... I didn't understand that they were games, and it wasn't clear to
 * me how to continue here." So now there is nothing to choose first: every
 * game says Play, and pressing anywhere on it plays it.
 */
import { Play } from 'lucide-react';
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import { GAME_WORDS } from '../../lib/gameWords';
import GameMark from './GameMark';

export default function GameCard({ game, onPlay, onNear, starting = false, disabled = false, unavailable = '' }) {
  return (
    <button
      type="button"
      className="pe-game-card"
      data-game={game}
      data-play-game={game}
      disabled={disabled || Boolean(unavailable)}
      aria-label={`Play ${GAME_LABELS[game]}. ${unavailable || GAME_WORDS[game].line}`}
      onClick={onPlay}
      onPointerEnter={onNear}
      onFocus={onNear}
    >
      <span className="pe-game-card-name"><GameMark game={game} height={null} live wave={false} label={false} /></span>
      <span className="pe-game-card-line">{unavailable || GAME_WORDS[game].line}</span>
      {unavailable ? null : (
        <span className="pe-game-card-play" aria-hidden="true">
          <Play size={17} fill="currentColor" strokeWidth={0} />
          {starting ? 'Starting' : 'Play'}
        </span>
      )}
    </button>
  );
}
