'use client';

/**
 * The symbols a pet's search page is read by (founder, 2026-12-30: "visiual
 * colors and symbols like I need to be able to glance and know - no full
 * sentences please"). One color means one thing everywhere on the page and
 * on its map: yellow is the area to search next, teal one that is taken,
 * green one searched lately, orange a sighting, red the pet that is lost.
 *
 * A symbol is only quicker for someone who knows it, so each has a word or
 * a figure beside it and its sentence for a screen reader and on hover.
 */
import { Ban, Camera, Car, ChevronRight, CircleCheck, Clock, DoorOpen, Eye, FileText, Footprints, Hospital, Megaphone, MessageSquare, Navigation, Share2, Shirt, Soup, TrainFront, UserPlus, Waves, Box, Plus, Map as MapIcon } from 'lucide-react';
import { RING } from '@/app/lib/searchCircle';
import { hazardsShort } from '@/app/lib/glance';
import { cautionLines } from '@/app/lib/areaSearch';

/** A symbol for each task of the plan (app/lib/searchPlan.js, TASK_KINDS). */
export const TASK_ICON = { FLYERS: FileText, POSTS: Megaphone, CALLS: Hospital, DOORS: DoorOpen, SCENT: Shirt, STATION: Soup, CAMERA: Camera, TRAP: Box, OTHER: Plus };
export const TASK_WORD = { FLYERS: 'Flyers', POSTS: 'Posts', CALLS: 'Shelters', DOORS: 'Doors', SCENT: 'Scent', STATION: 'Food', CAMERA: 'Camera', TRAP: 'Trap', OTHER: 'Other' };
/** And for what Sarama would do (searchDesk.js, deskTips). */
export const TIP_ICON = { seen: Eye, ask: UserPlus, share: Share2, word: MessageSquare, goal: MapIcon, way: Navigation };

const GREEN = '#10b981';
const TEAL = '#0d9488';
const YELLOW = '#facc15';

const spot = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
};
/** A slice of a ring, from `r1` out to `r2`. */
function slice(r1, r2, a, b) {
  const span = (((b - a) % 360) + 360) % 360 || 360;
  if (span >= 360) return `M${spot(r2, 0)}A${r2} ${r2} 0 1 1 ${spot(r2, 180)}A${r2} ${r2} 0 1 1 ${spot(r2, 360)}Z`;
  const big = span > 180 ? 1 : 0;
  return `M${spot(r1, a)}L${spot(r2, a)}A${r2} ${r2} 0 ${big} 1 ${spot(r2, a + span)}L${spot(r1, a + span)}A${r1} ${r1} 0 ${big} 0 ${spot(r1, a)}Z`;
}

/** The search as the map draws it, small: which part is next (yellow), taken (teal), searched lately (green). */
export function Dial({ areas = [], next = '', held = '', size = 60, dark = true, label = '' }) {
  const own = areas.filter((x) => x.ring === RING.MIDDLE || x.ring === RING.SIDE);
  const edge = dark ? '#0f172a' : '#ffffff';
  const bare = dark ? '#475569' : '#cbd5e1';
  const paint = (x) => (x.key === next ? { fill: YELLOW } : x.key === held || x.taken || x.on > 0 ? { fill: TEAL } : x.strength > 0 ? { fill: GREEN, fillOpacity: 0.35 + 0.65 * x.strength } : { fill: bare });
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0" role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      {[...own].sort((x, y) => y.ring - x.ring).map((x) => (
        <path key={x.key} d={x.ring === RING.MIDDLE ? slice(0, 24, 0, 360) : slice(24, 49, x.a, x.b)} stroke={edge} strokeWidth="5" {...paint(x)} />
      ))}
    </svg>
  );
}

/** A symbol with a figure or a word. `say`: the sentence it stands for. */
export function Fact({ icon: Icon, children, say = '', className = '', iconClass = '' }) {
  return (
    <span title={say || undefined} className={`inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap ${className}`}>
      <Icon className={`h-[18px] w-[18px] shrink-0 ${iconClass}`} strokeWidth={2.2} aria-hidden="true" />
      {say ? (
        <>
          <span aria-hidden="true" className="min-w-0 truncate">
            {children}
          </span>
          <span className="sr-only">{say}</span>
        </>
      ) : (
        <span className="min-w-0 truncate">{children}</span>
      )}
    </span>
  );
}

/**
 * One thing to do, numbered: what it is in the largest words on the page, and its one control under it.
 *
 * Founder, 2026-12-30, of the page in symbols alone: "im still confused can you take the nextstep and make it
 * CLEAR peopel are dumber thanme". Symbols and figures ("Middle", "3d", "0/5") were quick only for someone who
 * already knew them. So the page answers one question, what do I do now, and says it as a person would.
 */
export function Do({ n, title, say = '', side = '', dark = true, children }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[18px] font-extrabold ${n === 1 ? 'bg-flash-400 text-midnight-900' : dark ? 'bg-white/15 text-white' : 'bg-midnight-100 text-midnight-900'}`}>{n}</span>
        <h2 className={`min-w-0 flex-1 text-[19px] font-bold leading-6 ${dark ? 'text-white' : 'text-midnight-900'}`}>
          {title}
          {say && <span className="sr-only">. {say}</span>}
        </h2>
        {side && <span aria-hidden="true" className={`shrink-0 text-[15px] font-semibold ${dark ? 'text-midnight-300' : 'text-midnight-600'}`}>{side}</span>}
      </div>
      {children}
    </section>
  );
}

/** What "Start" leads to, as three pictures: walk there, look, say you are done. */
export function HowItGoes({ dark = true }) {
  const steps = [
    [Footprints, 'Walk there'],
    [Eye, 'Look'],
    [CircleCheck, 'Tap Done'],
  ];
  return (
    <ol className={`flex items-center justify-between text-[14px] font-semibold leading-5 ${dark ? 'text-midnight-200' : 'text-midnight-700'}`}>
      {steps.map(([Icon, word], i) => (
        <li key={word} className="flex items-center gap-1.5 whitespace-nowrap">
          {i > 0 && <ChevronRight className="-ml-1 mr-0.5 h-4 w-4 opacity-50" aria-hidden="true" />}
          <Icon className={`h-5 w-5 ${dark ? 'text-flash-400' : 'text-midnight-900'}`} strokeWidth={2.2} aria-hidden="true" />
          {word}
        </li>
      ))}
    </ol>
  );
}

const HAZARD_ICON = { road: Car, rail: TrainFront, water: Waves };

/**
 * What the map shows in an area that someone on foot should know of, by symbol and name, with what to do. The
 * whole sentence opens under it. It is the one caution the page carries, and it is above the slide that takes
 * the area (CLAUDE.md, "The search never sends anyone into danger without saying so").
 */
export function Hazards({ area, dark = true }) {
  const list = hazardsShort(area);
  if (!list.length) return null;
  const tone = dark ? 'bg-amber-400/15 text-amber-200' : 'bg-amber-100 text-amber-900';
  return (
    <details className={`group rounded-xl ${tone}`}>
      <summary className="flex min-h-[40px] cursor-pointer list-none flex-col justify-center gap-0.5 px-3 py-1.5 [&::-webkit-details-marker]:hidden">
        {list.map((h) => {
          const Icon = HAZARD_ICON[h.kind];
          return (
            <span key={h.kind} className="flex min-w-0 items-center gap-2 text-[14px] font-bold leading-5">
              <Icon className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block truncate">{h.what}</span>
                <span className="block text-[13px] font-semibold leading-[17px] opacity-90">{h.act}</span>
              </span>
            </span>
          );
        })}
      </summary>
      <div className="px-3 pb-2.5 text-[13px] font-medium leading-[18px]">
        {cautionLines(area).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </details>
  );
}

/** "No chasing": the thing itself, struck out. */
export function NotThis({ children, dark = false }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[15px] font-bold ${dark ? 'text-red-300' : 'text-red-700'}`}>
      <Ban className="h-[18px] w-[18px]" strokeWidth={2.6} aria-hidden="true" />
      {children}
    </span>
  );
}

/** What each color is, in one word each. */
export function ColorKey() {
  const one = (color, word, more = {}) => (
    <li className="flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-full" style={{ background: color, ...more }} aria-hidden="true" />
      {word}
    </li>
  );
  return (
    <ul aria-label="What the colors mean" className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold leading-4 text-midnight-600">
      {one(YELLOW, 'Next')}
      {one(TEAL, 'Taken')}
      {one(GREEN, 'Searched')}
      {one('#ffffff', 'Open', { boxShadow: 'inset 0 0 0 2px #cbd5e1' })}
      {one('#ea580c', 'Seen')}
    </ul>
  );
}

export { Clock, Eye };
