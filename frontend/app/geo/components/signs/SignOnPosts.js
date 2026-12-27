/**
 * A road sign on its two posts, and the horizon it stands on.
 *
 * The front page draws the Earth live (Earth.js) because a person stays
 * there; everywhere else it is the still picture of the same planet, so a
 * match never pays for a second canvas beside the map and the street.
 */
export default function SignOnPosts({ board = 'green', className = '', children }) {
  return (
    <div className={`pe-standing ${className}`}>
      <div className="pe-board pe-sheen" data-board={board}>{children}</div>
      <i className="pe-posts" aria-hidden="true" />
    </div>
  );
}

/** Sky and the edge of the Earth: midday for Street, evening for Script. */
export function Horizon({ dusk = false, className = '', children, ...rest }) {
  return (
    <div className={`pe-scene ${className}`} data-dusk={dusk || undefined} {...rest}>
      <span className="pe-earth" data-dusk={dusk || undefined} aria-hidden="true" />
      {children}
    </div>
  );
}

/**
 * A whole screen of it, for the moments a game is being fetched: what is
 * next, what is happening, and three chevrons lit in turn. The page is
 * there at once, so what was on screen before does not show through it;
 * the sign rises in.
 */
export function SignPage({ dusk = false, title, note, className = '', children, ...rest }) {
  return (
    <Horizon dusk={dusk} className={`pe-between ${className}`} {...rest}>
      <div className="pe-swap pe-between-sign">
        <SignOnPosts>
          <p className="pe-between-title">{title}</p>
          {note ? <p className="pe-between-note">{note}</p> : null}
          <span className="pe-chevrons" aria-hidden="true"><i /><i /><i /></span>
        </SignOnPosts>
      </div>
      {children ? <div className="pe-between-foot">{children}</div> : null}
    </Horizon>
  );
}
