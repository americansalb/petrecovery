'use client';

/**
 * What a game keeps on the screen, for someone helping on a phone.
 *
 * Founder, 2026-12-22: "it doesn't feel like a video game. It feels like
 * boring software. But I want people to be like feeling like they're
 * LARPing search and rescue operations, which they are."
 *
 *   Hud       the strip under the top bar, there for the whole search: how
 *             long the pet has been missing, how many people are out
 *             looking, how much of the map is green, and the reader's own
 *             paw prints under their rank
 *   OnGround  the clock that runs while someone is on their area
 *   Stripes   a rank's badge: one stripe for Scout, two for Tracker, three
 *             for Trail lead
 *   RankBar   how far the next rank is
 *
 * The figures are lib/hud.js's and the game's rules are app/lib/trail.js's:
 * nothing here counts down, ranks one helper against another, or shows an
 * estimate. The strip is the site's own navy and yellow on a light screen.
 * It is not on the owner's phone or on the desk: their pet is missing, and
 * nothing there plays.
 */
import { useEffect, useState } from 'react';
import { PawPrint } from 'lucide-react';
import { clockWords } from '../lib/hud';

const STRIPE_ROWS = { 1: [15], 2: [12.5, 17.5], 3: [10, 14.5, 19] };

/** A rank's badge. Drawn, so it is the same on the strip and on a card. Nothing before the first paw print. */
export function Stripes({ count = 0, size = 22, className = '' }) {
  const rows = STRIPE_ROWS[Math.min(3, Math.max(0, count))];
  if (!rows) return null;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={`block shrink-0 ${className}`}>
      <rect x="1" y="1" width="22" height="22" rx="5" fill="#0f172a" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
      {rows.map((y) => (
        <path key={y} d={`M6.5 ${y} L12 ${y - 4.5} L17.5 ${y}`} fill="none" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** How far the next rank is: a bar that fills, with the count in words beside it. Full at the top rank. */
export function RankBar({ share = 0, className = '' }) {
  const width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  return (
    <span className={`block h-2 overflow-hidden rounded-full bg-[var(--mc-line)] ${className}`} aria-hidden="true">
      <span className="mc-bar block h-full rounded-full bg-flash-400" style={{ width }} />
    </span>
  );
}

/**
 * One readout: its name over its figure. A cell is as wide as its own words and none of them is cut: the
 * longest the four can be together ("23 h 59 min", "Out now", "13 of 13", "Trail lead") fit a phone 360 wide,
 * and on a narrower one the reader's own cell is left off (`narrow`), since their cards carry it.
 */
function Cell({ label, children, grow = false, narrow = true }) {
  return (
    <div className={`min-w-0 flex-col justify-center px-2 pb-1 pt-1.5 ${grow ? 'flex-1' : 'shrink-0'} ${narrow ? 'flex' : 'hidden min-[360px]:flex'}`}>
      <dt className="whitespace-nowrap text-[13px] font-semibold leading-4 text-slate-300">{label}</dt>
      <dd className="flex items-center gap-1.5 whitespace-nowrap text-[16px] font-extrabold leading-[22px] tabular-nums text-white">{children}</dd>
    </div>
  );
}

/**
 * The strip of readouts. `hud` is lib/hud.js's: { missing, out, fresh,
 * total, mine }. Each is a figure with its name over it, so nobody decodes
 * an icon. Along its bottom edge the map's count is drawn again as a bar
 * with one piece to an area, green for each one searched in the last
 * twelve hours or being searched now: the goal everyone shares, and the
 * same count the first card says in a sentence.
 */
export default function Hud({ hud, className = '' }) {
  if (!hud) return null;
  const { missing, out, fresh, total, mine } = hud;
  return (
    <div data-hud="" role="group" aria-label="The search right now" className={`shrink-0 bg-midnight-900 ${className}`}>
      <dl className="flex items-stretch divide-x divide-white/10">
        {missing && <Cell label="Missing">{missing}</Cell>}
        <Cell label="Out now">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${out > 0 ? 'mc-live bg-emerald-400' : 'bg-slate-500'}`} aria-hidden="true" />
          {out}
        </Cell>
        {total > 0 && (
          <Cell label="Map green" grow>
            {fresh} of {total}
          </Cell>
        )}
        {mine && (
          <Cell label={mine.name || 'Paw prints'} narrow={false}>
            <Stripes count={mine.stripes} size={18} />
            <PawPrint size={16} className="shrink-0 text-flash-300" aria-hidden="true" />
            {mine.paws}
          </Cell>
        )}
      </dl>
      {total > 0 && (
        <span className="flex gap-[3px] px-2 pb-1.5" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`mc-seg h-1.5 min-w-0 flex-1 rounded-full ${i < fresh ? 'bg-emerald-400' : 'bg-slate-600'}`} />
          ))}
        </span>
      )}
    </div>
  );
}

/**
 * The clock of someone on their area: how long they have been out, counting
 * up by the second. It is theirs alone and is sent nowhere. Nothing beside
 * it says how long to take, and nothing is earned by the figure it shows
 * (app/lib/trail.js). The figures are not read out as they change: a
 * screen reader is told once, in words, by the card's own lead.
 */
export function OnGround({ since, className = '' }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const from = since ? new Date(since).getTime() : NaN;
  if (!Number.isFinite(from)) return null;
  return (
    <p className={`inline-flex items-center gap-2 rounded-full bg-midnight-900 py-1 pl-2.5 pr-3 text-[13px] font-bold leading-5 text-white ${className}`}>
      <span className="mc-live h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
      On the ground
      <span className="tabular-nums text-flash-300" aria-hidden="true">
        {clockWords(now - from)}
      </span>
    </p>
  );
}
