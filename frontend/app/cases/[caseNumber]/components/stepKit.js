'use client';

/**
 * What the cards of the search on a pet's page share: the two tones (the
 * pet's navy card on a computer, the white sheet on a phone), the size of a
 * card's heading, the line that says what went wrong, and the way back a
 * step. The search's own steps are ./AreaSteps.js, a sighting's are
 * ./SeenSteps.js.
 */
import { ChevronLeft } from 'lucide-react';

export const EYEBROW = 'text-[11px] font-bold uppercase leading-[15px] tracking-[0.14em]';
export const TITLE = 'text-[21px] font-bold leading-7 tracking-tight';
export const FIELD = 'h-12 w-full rounded-xl border border-midnight-300 bg-white px-3.5 text-[17px] font-medium text-midnight-900';

// The card stands on the pet's navy card on a computer and on the white sheet on a phone.
export const TONES = {
  dark: {
    head: 'text-white',
    body: 'text-midnight-100',
    soft: 'text-midnight-300',
    well: 'bg-midnight-800',
    edge: 'border-midnight-600',
    quiet: 'border-midnight-600 text-midnight-100 hover:border-midnight-400 hover:text-white',
    warn: 'bg-amber-400/10 text-amber-50 ring-amber-300/40',
    warnIcon: 'text-amber-300',
    warnText: 'text-amber-100',
    // A choice that is picked is lit, never a yellow slab: the founder called that "clip art" wherever it stood
    // on this page (2026-12-27), and the card's one solid thing is its slide or its "Done".
    pick: 'border-midnight-600 text-white hover:border-midnight-300',
    picked: 'border-white bg-white/15 text-white',
    problem: 'text-red-300',
    tick: 'accent-flash-400',
    link: 'text-white',
    seen: 'bg-orange-500/10 text-white ring-orange-400/50',
    seenIcon: 'text-orange-400',
  },
  light: {
    head: 'text-midnight-900',
    body: 'text-midnight-800',
    soft: 'text-midnight-600',
    well: 'bg-midnight-50',
    edge: 'border-midnight-200',
    quiet: 'border-midnight-300 text-midnight-800 hover:border-midnight-500 hover:text-midnight-900',
    warn: 'bg-amber-50 text-amber-900 ring-amber-300',
    warnIcon: 'text-amber-600',
    warnText: 'text-amber-900',
    pick: 'border-midnight-300 text-midnight-900 hover:border-midnight-900',
    picked: 'border-midnight-900 bg-midnight-900 text-white',
    problem: 'text-red-700',
    tick: 'accent-midnight-900',
    link: 'text-midnight-900',
    seen: 'bg-orange-50 text-midnight-900 ring-orange-300',
    seenIcon: 'text-orange-600',
  },
};

export const capital = (text) => String(text || '').charAt(0).toUpperCase() + String(text || '').slice(1);

export function Problem({ t, children }) {
  if (!children) return null;
  return (
    <p role="alert" className={`text-sm font-semibold leading-5 ${t.problem}`}>
      {children}
    </p>
  );
}

/** A quiet button at the top of a card: the way back a step. */
export function Back({ onClick, t, children = 'Back' }) {
  return (
    <button type="button" onClick={onClick} className={`flex h-9 min-h-0 min-w-0 shrink-0 items-center gap-0.5 rounded-lg border pl-1.5 pr-2.5 text-[13px] font-bold ${t.quiet}`}>
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      {children}
    </button>
  );
}
