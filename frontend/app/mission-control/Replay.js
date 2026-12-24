'use client';

/**
 * The bar that plays a search back: play and pause, a line to drag along
 * the search since the pet was lost, and what had been done by then. The
 * map above it draws that moment, and quiet hours go by faster than busy
 * ones (momentOf and paceOf in app/lib/searchReplay.js).
 */
import { useEffect, useRef } from 'react';
import { goneWords } from '@/app/lib/searchSteps';
import { dayAndTime } from '@/app/lib/timeWords';
import { markCounts } from '@/app/lib/searchMarks';
import { tallyOf } from './Tally';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300';
/** How long the whole search takes to play, and how often the map is drawn again while it does. */
const PLAY_MS = 28000;
const FRAME_MS = 120;

export default function Replay({ moment, share, setShare, playing, setPlaying, onClose, lostAt, timeZone = null }) {
  const at = useRef(share);
  at.current = share;
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      const next = Math.min(1, at.current + FRAME_MS / PLAY_MS);
      setShare(next);
      if (next >= 1) setPlaying(false);
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [playing, setShare, setPlaying]);

  const press = () => {
    if (!playing && share >= 1) setShare(0);
    setPlaying(!playing);
  };
  const counts = tallyOf({ searches: moment.searches, ...markCounts(moment.pins), sightings: moment.sightings.length });
  return (
    <section className="mc-panel mc-in pointer-events-auto absolute inset-x-3 bottom-[34px] mx-auto max-w-[980px] p-4 lg:px-5" aria-label="The search played back">
      <div className="flex items-center gap-4">
        <button type="button" onClick={press} aria-label={playing ? 'Pause' : 'Play'} className={`mc-press flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-flash-300 text-midnight-950 hover:bg-flash-200 ${FOCUS}`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
            {playing ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M7 4.5v15l12-7.5z" />}
          </svg>
        </button>
        <div className="w-[190px] shrink-0">
          <p className="text-[19px] font-extrabold leading-[23px] tabular-nums text-white">{dayAndTime(new Date(moment.now).toISOString(), timeZone)}</p>
          <p className="text-[13px] leading-[17px] text-midnight-300">{lostAt && moment.now - new Date(lostAt).getTime() > 60000 ? `Missing ${goneWords(lostAt, moment.now)}` : 'Just lost'}</p>
        </div>
        <ul className="flex min-w-0 flex-1 items-center gap-6">
          {counts.map(([key, n, words]) => (
            <li key={key}>
              <span className="block text-[19px] font-extrabold leading-[23px] tabular-nums text-white">{n}</span>
              <span className="block whitespace-nowrap text-[12px] font-semibold leading-[17px] text-midnight-300">{words}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onClose} className={`h-11 shrink-0 rounded-xl bg-white/10 px-4 text-[15px] font-bold text-white hover:bg-white/20 ${FOCUS}`}>
          Back to now
        </button>
      </div>
      <input
        type="range"
        aria-label="Time in the search"
        min={0}
        max={1}
        step={0.001}
        value={share}
        onChange={(e) => {
          setPlaying(false);
          setShare(Number(e.target.value));
        }}
        className="mc-time mt-3 w-full"
        style={{ '--done': `${share * 100}%` }}
      />
    </section>
  );
}
