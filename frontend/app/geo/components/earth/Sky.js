/**
 * The Earth from space, behind a screen that is not a round: a page's
 * heading, the lobby, the moments a game is being fetched, the results.
 *
 * `face` turns it: each game has a side of its own, so changing game is
 * the planet turning rather than a page changing.
 */
import Earth from './Earth';

export const FACES = { script: [80, 24], street: [12, 45], listen: [18, 6] };

export default function Sky({ game = 'street', night = false, className = '', children, ...rest }) {
  return (
    <div className={`pe-sky ${className}`} {...rest}>
      <Earth face={FACES[game]} rings={game === 'listen'} night={night} />
      {children}
    </div>
  );
}

/**
 * A whole screen of it, for the moments a game is being fetched: what is
 * next, what is happening, and three dots lit in turn. The page is there
 * at once, so what was on the screen before does not show through it; the
 * words rise in.
 */
export function SkyPage({ game, title, note, className = '', children, ...rest }) {
  return (
    <Sky game={game} className={`pe-between ${className}`} {...rest}>
      <div className="pe-swap pe-between-words">
        <p className="pe-between-title">{title}</p>
        {note ? <p className="pe-between-note">{note}</p> : null}
        <span className="pe-waiting" aria-hidden="true"><i /><i /><i /></span>
      </div>
      {children ? <div className="pe-between-foot">{children}</div> : null}
    </Sky>
  );
}

/**
 * The top of a page that is not a game: its name, over the edge of the
 * Earth at night. `before` is the way back, where a page has one, and
 * `aside` is the thing to press at the far end.
 */
export function PageHead({ title = null, lead = null, before = null, aside = null, game, className = '', children }) {
  return (
    <header className={`pe-pagehead ${className}`}>
      <Earth face={FACES[game] || [100, 38]} rings={game === 'listen'} night />
      <div className="pe-pagehead-words">
        <div>
          {before}
          {title ? <h1 className="ui-h1">{title}</h1> : null}
          {lead ? <p className="ui-lead mt-2 max-w-xl">{lead}</p> : null}
          {children}
        </div>
        {aside}
      </div>
    </header>
  );
}
