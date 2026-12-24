'use client';

/**
 * What everyone has done so far, along the bottom of the map: searches,
 * flyers up, homes asked, sightings.
 *
 * Founder, 2026-12-24: "should we not see where the flyers have been
 * posted? I think you should demonstrate a screen that has had a lot of
 * people help them." So each count is also a switch: pressing one leaves
 * only that on the map, and pressing it again puts the rest back. Nothing
 * that nobody has done yet is shown as a nought.
 *
 * The last button plays the search back from its start (Replay.js).
 */
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300';

/** The counts there are something to say about: [[key, n, words]]. */
export function tallyOf({ searches = 0, flyers = 0, homes = 0, sightings = 0 }) {
  return [
    ['areas', searches, searches === 1 ? 'search' : 'searches'],
    ['flyers', flyers, flyers === 1 ? 'flyer up' : 'flyers up'],
    ['homes', homes, homes === 1 ? 'home asked' : 'homes asked'],
    ['sightings', sightings, sightings === 1 ? 'sighting' : 'sightings'],
  ].filter(([, n]) => n > 0);
}

export default function Tally({ counts, show, pressed = null, onShow, onPlay = null }) {
  const items = tallyOf(counts);
  if (!items.length) return null;
  return (
    <div className="pointer-events-auto absolute bottom-[34px] left-[460px] hidden h-[60px] items-center gap-1 rounded-[18px] border border-white/10 bg-midnight-950/90 p-1.5 min-[1180px]:flex" role="group" aria-label="What everyone has done">
      {items.map(([key, n, words]) => (
        <button
          key={key}
          type="button"
          aria-pressed={show === key}
          title={pressed === key ? 'Show everything again' : 'Show only this on the map'}
          onClick={() => onShow(pressed === key ? 'all' : key)}
          className={`h-12 rounded-[13px] px-3.5 text-left ${show === key ? 'bg-white text-midnight-950' : 'text-white hover:bg-white/10'} ${FOCUS}`}
        >
          <span className="block text-[19px] font-extrabold leading-[21px] tabular-nums">{n}</span>
          <span className={`block text-[12px] font-semibold leading-[15px] ${show === key ? 'text-midnight-700' : 'text-midnight-300'}`}>{words}</span>
        </button>
      ))}
      {onPlay ? (
        <button type="button" onClick={onPlay} className={`ml-1 flex h-12 items-center gap-2 rounded-[13px] bg-white/10 px-4 text-[14px] font-bold text-white hover:bg-white/20 ${FOCUS}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
          Play it back
        </button>
      ) : null}
    </div>
  );
}
