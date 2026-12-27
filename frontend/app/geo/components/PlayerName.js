'use client';

/**
 * A player's name as they chose to wear it: the name colour and the
 * title from the shop (docs/GEO.md, "Points and cosmetics"). Used in
 * rooms, on the rankings, and on the daily board.
 *
 * The shop's colours are bright, and the page is light, so a name is set
 * in its colour mixed with ink: the same hue, dark enough to read.
 */

export default function PlayerName({ name, cosmetics = null, you = false, className = '' }) {
  const color = cosmetics?.color || '';
  const title = cosmetics?.title || '';
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <span className="truncate" style={color ? { color: `color-mix(in srgb, ${color} 45%, rgb(var(--pe-fg)))` } : undefined}>
        {name}
        {you ? ' (you)' : ''}
      </span>
      {title ? (
        <span className="shrink-0 rounded bg-pe-raised px-1.5 text-xs font-semibold text-pe-fg">{title}</span>
      ) : null}
    </span>
  );
}
