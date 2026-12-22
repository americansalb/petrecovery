'use client';

/**
 * Sarama, the site's search dog, guiding the person on the card.
 *
 * Her picture and what she says in a bubble beside it (her lines are
 * app/mission-control/lib/sarama.js). The picture is one of the poses
 * drawn in app/mission-control/lib/saramaArt.js: sitting when she talks,
 * head tilted when she asks, a paw lifted when she sends someone
 * somewhere, nose down when she says where to look, paws up when
 * something is done. Her tail, eyes and lamp move a little; all of it
 * stops for anyone who has asked their device for less motion
 * (app/globals.css).
 *
 * `Paws` is the row of paw prints an action leaves, and `Trail` is the
 * box under a card that shows where the reader and the team stand: their
 * rank's badge with a bar to the next rank, the team's prints, and the goal
 * everyone shares. The game is app/lib/trail.js, and the badge and the bar
 * are drawn in components/Hud.js.
 */
import { PawPrint } from 'lucide-react';
import { SARAMA_BOX, saramaArt } from '../lib/saramaArt';
import { freshAreas, rankProgress, FRESH_HOURS } from '@/app/lib/trail';
import { RankBar, Stripes } from './Hud';

/**
 * Sarama herself, in one pose. The drawing is the site's own fixed markup, never anything a person typed.
 * `still` keeps her tail quiet, for whoever runs the search.
 */
export function SaramaPose({ pose = 'sit', size = 64, still = false, className = '' }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={SARAMA_BOX}
      width={size}
      height={size}
      className={`block shrink-0 select-none overflow-visible ${still ? 'sarama-still' : ''} ${className}`}
      dangerouslySetInnerHTML={{ __html: saramaArt(pose) }}
    />
  );
}

/**
 * Sarama with what she says: a small picture beside a few lines. Small on purpose: on a phone she sat at 64 px over a
 * three-paragraph bubble on every card, pushed the card's own heading under the buttons and said again what the
 * card said (founder, 2026-11-17: "saRama keeps getting in the way"). A card shows her only where she says something
 * the card does not.
 */
export default function Sarama({ say = '', pose = 'sit', size = 36, className = '' }) {
  // One thing or several: each is a line of its own in the bubble.
  const said = (Array.isArray(say) ? say : [say]).filter(Boolean);
  return (
    <div className={`flex items-start gap-2 ${className}`}>
      {/* A new pose is a new picture, so a hop starts again each time something is done. */}
      <SaramaPose key={pose} pose={pose} size={size} />
      {said.length > 0 && (
        <div key={said.join('|')} className="mc-sarama-says flex min-w-0 flex-col gap-1 rounded-2xl rounded-tl-md bg-[var(--mc-raised)] px-3 py-2">
          <span className="sr-only">Sarama says: </span>
          {said.map((line) => (
            <p key={line} className="text-[14px] font-medium leading-[20px] text-[var(--mc-ink)]">
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** The paw prints an action leaves, landing one after another. */
export function Paws({ count = 0, className = '' }) {
  if (!(count > 0)) return null;
  return (
    <p className={`flex items-center gap-1.5 ${className}`} role="img" aria-label={`${count} paw ${count === 1 ? 'print' : 'prints'}`}>
      {Array.from({ length: Math.min(count, 6) }, (_, i) => (
        <PawPrint key={i} size={22} aria-hidden="true" className="mc-paw text-[var(--mc-done)]" style={{ animationDelay: `${0.15 + i * 0.12}s` }} />
      ))}
      <span className="ml-1 text-[15px] font-extrabold leading-5 text-[var(--mc-ink)]">+{count}</span>
    </p>
  );
}

/**
 * Where the reader and the team stand: their own rank, as a badge with a
 * bar to the next one, and the goal everyone shares, as a count anyone can
 * check on the map. A rank is theirs on this pet's search and is set
 * beside nobody else's.
 */
export function Trail({ trail = null, items = [], name = 'the pet', now = Date.now(), className = '' }) {
  const mine = trail?.mine;
  const goal = freshAreas(items, now);
  const rank = mine?.paws > 0 ? rankProgress(mine.paws) : null;
  if (!goal.total && !rank && !(trail?.paws > 0)) return null;
  return (
    <div className={`rounded-2xl border border-[var(--mc-line)] px-3.5 py-3 ${className}`} aria-label="The trail">
      {rank && (
        <>
          <p className="flex items-center gap-2.5">
            <Stripes count={rank.stripes} size={28} />
            <span className="min-w-0 flex-1 text-[17px] font-extrabold leading-6 text-[var(--mc-ink)]">{rank.name}</span>
            <span className="flex shrink-0 items-center gap-1.5 text-[17px] font-extrabold leading-6 tabular-nums text-[var(--mc-ink)]">
              <PawPrint size={18} aria-hidden="true" className="text-[var(--mc-done)]" />
              {mine.paws}
              <span className="sr-only">
                {' '}
                paw {mine.paws === 1 ? 'print' : 'prints'} on {name}&apos;s search
              </span>
            </span>
          </p>
          {/* Keyed by the count, so the bar fills again each time a print lands. */}
          <RankBar key={mine.paws} share={rank.share} className="mt-2" />
          <p className="mt-1 text-[14px] font-semibold leading-5 text-[var(--mc-soft)]">
            {rank.next ? `${rank.next.need} more paw ${rank.next.need === 1 ? 'print' : 'prints'} to ${rank.next.name}.` : `The highest rank on ${name}'s search.`}
          </p>
        </>
      )}
      {trail?.paws > 0 && (
        <p className={`text-[14px] font-medium leading-5 text-[var(--mc-soft)] ${rank ? 'mt-2' : ''}`}>
          {trail.helpers === 1 ? '1 helper has' : `${trail.helpers} helpers have`} left {trail.paws} paw {trail.paws === 1 ? 'print' : 'prints'} on this search.
        </p>
      )}
      {goal.total > 0 && (
        <>
          <p className={`text-[14px] font-semibold leading-5 text-[var(--mc-ink)] ${rank || trail?.paws > 0 ? 'mt-2' : ''}`}>
            Keep the map green: {goal.fresh} of {goal.total} areas searched in the last {FRESH_HOURS} hours or being searched now.
          </p>
          <span className="mt-1.5 flex gap-1" aria-hidden="true">
            {Array.from({ length: goal.total }, (_, i) => (
              <span key={i} className={`mc-seg h-2 flex-1 rounded-full ${i < goal.fresh ? 'bg-[var(--mc-done)]' : 'bg-[var(--mc-line-strong)]'}`} />
            ))}
          </span>
        </>
      )}
    </div>
  );
}
