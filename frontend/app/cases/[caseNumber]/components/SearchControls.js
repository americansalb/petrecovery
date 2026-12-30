'use client';

/**
 * What whoever runs a search does to its ground, and what the search
 * shows, on the pet's own page.
 *
 * Until 2026-12-29 these were on the search screen alone, behind the last
 * quiet line of the owner's page. Founder, that day, told what still led
 * there: "make it 100%". So the line is gone and each thing is folded into
 * the part of the page it belongs to:
 *
 *   AreaControls  in an area's card: send the next helpers there first,
 *                 mark it searched, ask for another look
 *   AreaRecord    in an area's card: every search of it, newest first
 *   Wider         under the list of areas: the ring the search can still
 *                 take in, and another look at every area
 *   Shows         over what happened: what the sightings have in common,
 *                 and under the areas what a study found (`study`)
 *
 * The verbs are the search's own (PATCH /api/mission/[id]/board), so an
 * area sent to first here is first on the search screen too, and the route
 * decides for itself who may. What the record, the sightings and the study
 * say is that screen's own words: they are read from its lib and nothing
 * there is changed. The words of the controls are in app/lib/searchDesk.js.
 */
import { BookOpen, ChevronDown, Maximize2, RotateCcw } from 'lucide-react';
import { areaActs, widerWords } from '@/app/lib/searchDesk';
import { searchLog } from '@/app/mission-control/lib/ground';
import { researchFor, sightingLines } from '@/app/mission-control/lib/insight';

const OUTLINE = 'inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3.5 text-left text-sm font-bold leading-5 disabled:opacity-60';
const LINE = 'text-[13px] font-medium leading-[19px] text-midnight-700';

/** One area, for whoever runs the search. `t`: the card's own tones (stepKit.js). */
export function AreaControls({ area, desk, t }) {
  const busy = Boolean(desk.busy);
  return (
    <>
      <ul className="flex flex-col gap-2.5">
        {areaActs(area).map((a) => (
          <li key={a.do} className="flex flex-col items-start gap-1">
            <button type="button" disabled={busy} onClick={() => desk.steer(a.do, area)} className={`${OUTLINE} w-full ${t.pick}`}>
              {desk.busy === `ground-${a.do}` ? 'One moment' : a.label}
            </button>
            <span className={t.soft}>{a.note}</span>
          </li>
        ))}
      </ul>
      {desk.problem && (
        <p role="alert" className={`font-semibold ${t.problem}`}>
          {desk.problem}
        </p>
      )}
    </>
  );
}

/** The searches of an area as sentences, newest first: when, who, how long, how much of it, what was missed. */
export const areaRecord = (area, timeZone) => searchLog(area, { timeZone });

/** Under the list of areas: the ring the search can still take in, and another look at all of it. */
export function Wider({ flow, desk, name, species }) {
  const timeZone = desk.seen?.timeZone;
  const wider = widerWords(flow.circle, name, timeZone);
  const searched = flow.areas.filter((a) => a.searchCount > 0 && !a.again && !(a.on > 0)).length;
  const study = researchFor(species);
  const busy = Boolean(desk.busy);
  if (!wider && searched < 2 && !study) return null;
  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-midnight-200 px-2 pb-1 pt-3">
      {wider && (
        <details className="group rounded-xl bg-midnight-50">
          <summary title={wider.line} className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-3 text-[14px] font-bold text-midnight-900 [&::-webkit-details-marker]:hidden">
            <Maximize2 className="h-[18px] w-[18px] text-midnight-500" aria-hidden="true" />
            Wider
            <ChevronDown className="ml-auto h-4 w-4 text-midnight-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="flex flex-col gap-2 px-3 pb-3">
          <p className={LINE}>{wider.line}</p>
          <button type="button" disabled={busy} onClick={() => desk.steer('widen')} className={`${OUTLINE} self-start border-midnight-300 bg-white text-midnight-900 hover:border-midnight-900`}>
            {desk.busy === 'ground-widen' ? 'One moment' : wider.label}
          </button>
          </div>
        </details>
      )}
      {searched > 1 && (
        <button type="button" disabled={busy} onClick={() => desk.steer('againAll')} className="min-h-[44px] self-start px-3 text-left text-[14px] font-bold leading-5 text-midnight-900 disabled:opacity-60">
          <span className="inline-flex items-center gap-2">
            <RotateCcw className="h-[18px] w-[18px] text-midnight-500" aria-hidden="true" />
            Search all again
          </span>
        </button>
      )}
      {desk.problem && (
        <p role="alert" className="text-[13px] font-semibold leading-[19px] text-red-700">
          {desk.problem}
        </p>
      )}
      {study && (
        <details className="group rounded-xl bg-midnight-50">
          <summary title={study.line} className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-3 text-[14px] font-bold text-midnight-900 [&::-webkit-details-marker]:hidden">
            <BookOpen className="h-[18px] w-[18px] text-midnight-500" aria-hidden="true" />
            Study
            <ChevronDown className="ml-auto h-4 w-4 text-midnight-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className={`${LINE} px-3 pb-3`}>
            {study.line}{' '}
            <a href={study.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-midnight-800 underline underline-offset-2">
              {study.source}
            </a>
          </p>
        </details>
      )}
    </div>
  );
}

/** What the sightings have in common. One sighting is in the list under this already, so it is said from two on. */
export function Shows({ desk, last, name }) {
  const seen = desk.seen;
  if (!seen || seen.sightings.length < 2) return null;
  const lines = sightingLines({ sightings: seen.sightings, lastSeen: last, timeZone: seen.timeZone, name });
  return (
    <ul className="flex flex-col gap-1 px-2 pb-3">
      {lines.map((line) => (
        <li key={line} className="text-sm font-semibold leading-5 text-midnight-800">
          {line}
        </li>
      ))}
    </ul>
  );
}
