/**
 * What a round was, over the top of the Earth: a language by its name and
 * its own name for itself, a street on a street sign, and one line of what
 * that meant for the player.
 *
 * The type is as large as the name allows on one line (`--chars`, globe.css).
 */
export default function Answer({ name, own = '', flag = '', sign = false, children }) {
  return (
    <div className="pe-answer" data-covers style={{ '--chars': `${name} ${own}`.trim().length }}>
      {sign ? (
        <h2 className="pe-plate pe-answer-plate">
          <strong>{name}</strong>
          {flag ? <span aria-hidden="true">{flag}</span> : null}
        </h2>
      ) : (
        <h2 className="pe-answer-name">
          {name}
          {own ? <i> {own}</i> : null}
        </h2>
      )}
      <p className="pe-answer-line">{children}</p>
    </div>
  );
}
