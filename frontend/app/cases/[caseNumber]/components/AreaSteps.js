'use client';

/**
 * Searching for a pet, on the pet's own page: the main button, and the card
 * that takes someone from an area to "I searched it".
 *
 * Founder, 2026-12-27: "It feels too much like I'm going onto a different
 * platform when I begin searching for a single pet", "I don't even know how
 * to mark it as search ... It should be simple. I thought you made this
 * simple, like I can click here". He picked the design on the canvas
 * "Rescue Force page redesign" (Claude Design, "search without leaving the
 * page") with "Build as drawn", and of the first card drawn for someone
 * out searching: "I feel this is a bit too cluttered", "when actively
 * sarchign it needs to be simple with option for more info", "i just need
 * quick access to my controls and see my location etc".
 *
 * So the main button names the area to search next, an area's card is its
 * name, how it stands and one button, and someone out on an area has two
 * controls (I've seen the pet, I searched it) with the rest under More.
 *
 * What does not get simpler is what the search asks of everyone:
 *  - the tick, in the waiver's own sentence, with the rules and the waiver
 *    one tap away, asked for the text as it reads today;
 *  - "Before you go out", which follows the tick and has one button;
 *  - on the card that gives an area, what the map shows in it that someone
 *    on foot should know of, and nothing where the map shows nothing;
 *  - the debrief after a search: how much of it, and what could not be
 *    reached.
 * Where to look is the site's brief, word for word (app/lib/brief.js).
 *
 * `AreaButton` is the page as it was with the one button changed;
 * `AreaCard` is every step after it. `flow` is useAreaSearch's.
 */
import { useState } from 'react';
import { ChevronDown, ChevronLeft, Eye, LocateFixed, Phone, Printer, TriangleAlert } from 'lucide-react';
import ReadSheet from '@/app/mission-control/components/ReadSheet';
import { SAFETY_RULES, SAFETY_AGREEMENT, searchTraining } from '@/app/lib/safetyRules';
import { briefFor } from '@/app/lib/brief';
import { inWords } from '@/app/lib/searchCircle';
import { COVER_CHOICES, areaLine, canTake, cautionLines, fullLine, inOrder, mineLine, minutesLine, searchLabel, takeLabel, whereLine } from '@/app/lib/areaSearch';
import { Ghost, Lit } from '@/app/rescue-forces/[id]/(tabs)/kit';

const EYEBROW = 'text-[11px] font-bold uppercase leading-[15px] tracking-[0.14em]';
const TITLE = 'text-[21px] font-bold leading-7 tracking-tight';
const FIELD = 'h-12 w-full rounded-xl border border-midnight-300 bg-white px-3.5 text-[17px] font-medium text-midnight-900';

// The card stands on the pet's navy card on a computer and on the white sheet on a phone.
const TONES = {
  dark: {
    head: 'text-white',
    body: 'text-midnight-100',
    soft: 'text-midnight-300',
    well: 'bg-midnight-800',
    edge: 'border-midnight-600',
    quiet: 'border-midnight-600 text-midnight-100 hover:border-midnight-400 hover:text-white',
    warn: 'bg-amber-400/10 text-amber-50 ring-amber-300/40',
    warnIcon: 'text-amber-300',
    pick: 'border-midnight-600 text-white hover:border-flash-300',
    picked: 'border-flash-400 bg-flash-400 text-midnight-900',
    problem: 'text-red-300',
    tick: 'accent-flash-400',
    link: 'text-white',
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
    pick: 'border-midnight-300 text-midnight-900 hover:border-midnight-900',
    picked: 'border-midnight-900 bg-midnight-900 text-white',
    problem: 'text-red-700',
    tick: 'accent-midnight-900',
    link: 'text-midnight-900',
  },
};

const capital = (text) => String(text || '').charAt(0).toUpperCase() + String(text || '').slice(1);

function Problem({ t, children }) {
  if (!children) return null;
  return (
    <p role="alert" className={`text-sm font-semibold leading-5 ${t.problem}`}>
      {children}
    </p>
  );
}

/** What the map shows in the area that someone on foot should know of, with what to do. Nothing where it shows nothing. */
function Caution({ lines, t }) {
  if (!lines.length) return null;
  return (
    <div className={`flex items-start gap-2 rounded-xl px-3 py-2 ring-1 ${t.warn}`}>
      <TriangleAlert className={`mt-0.5 h-4 w-4 shrink-0 ${t.warnIcon}`} aria-hidden="true" />
      <div className="min-w-0 text-[13px] font-semibold leading-[19px]">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}

/** Folded away until asked for. */
function Fold({ label, t, children }) {
  return (
    <details className={`group rounded-xl ${t.well}`}>
      <summary className={`flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-bold ${t.head} [&::-webkit-details-marker]:hidden`}>
        {label}
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className={`flex flex-col gap-1.5 px-3 pb-3 text-[13px] font-medium leading-[19px] ${t.body}`}>{children}</div>
    </details>
  );
}

/** A quiet button at the top of a card: the way back a step. */
function Back({ onClick, t, children = 'Back' }) {
  return (
    <button type="button" onClick={onClick} className={`flex h-9 min-h-0 min-w-0 shrink-0 items-center gap-0.5 rounded-lg border pl-1.5 pr-2.5 text-[13px] font-bold ${t.quiet}`}>
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      {children}
    </button>
  );
}

/**
 * The page's main button for a lost pet: the area to search next, opened in
 * place. Until the areas are read it asks for help by the pet's name, and
 * where a search has no ground to give it is the way to the search screen,
 * as it was.
 */
export function AreaButton({ flow, name, fallbackHref, size = 'lg', align = 'center', dark = true }) {
  if (flow.on && flow.step !== 'look') return null;
  const tone = dark ? 'sun' : 'ink';
  if (!flow.on || (flow.ready && !flow.has)) {
    return (
      <Lit href={fallbackHref} size={size} align={align} tone={tone}>
        <span className="truncate">Help search for {name}</span>
      </Lit>
    );
  }
  const next = flow.next;
  const note = next ? [areaLine(next), minutesLine(next)].filter(Boolean).join('. ') : '';
  return (
    <>
      <Lit onClick={() => flow.open()} size={size} align={align} tone={tone}>
        <span className="truncate">{next ? searchLabel(next) : `Help search for ${name}`}</span>
      </Lit>
      {note && <p className={`-mt-0.5 text-[13px] font-medium leading-[19px] ${TONES[dark ? 'dark' : 'light'].soft}`}>{note}.</p>}
    </>
  );
}

/** One area: its name, how it stands, where it is, what the map shows in it, and the button that takes it. */
function AreaStep({ flow, t, dark, lines, searchHref }) {
  if (!flow.ready) {
    return (
      <section aria-label="The search" className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <h2 className={`${TITLE} ${t.head}`}>The search</h2>
          <Back onClick={flow.close} t={t} />
        </div>
        {flow.failed ? (
          <>
            <Problem t={t}>The areas of this search did not load.</Problem>
            <Lit onClick={flow.reload} size="md" tone={dark ? 'sun' : 'ink'}>
              Try again
            </Lit>
            <a href={searchHref} className={`inline-flex min-h-[44px] items-center justify-center text-sm font-bold underline underline-offset-4 ${t.link}`}>
              Open the search screen
            </a>
          </>
        ) : (
          <p role="status" className={`text-[15px] font-medium leading-[21px] ${t.soft}`}>
            Reading the areas of this search.
          </p>
        )}
      </section>
    );
  }
  const area = flow.picked;
  if (!area) {
    return (
      <section aria-label="The search" className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <h2 className={`${TITLE} ${t.head}`}>The search</h2>
          <Back onClick={flow.close} t={t} />
        </div>
        <p className={`text-[15px] font-medium leading-[21px] ${t.soft}`}>This search has no area to give right now.</p>
      </section>
    );
  }
  const caution = cautionLines(area);
  const state = [areaLine(area), minutesLine(area)].filter(Boolean).join('. ');
  const rest = inOrder(flow.areas.filter((a) => a.key !== area.key));
  const [, look, call, never] = lines;
  return (
    <section aria-label={capital(inWords(area.name))} className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`${EYEBROW} ${t.soft}`}>{flow.next && area.key === flow.next.key ? 'Search next' : 'Area'}</p>
          <h2 className={`${TITLE} ${t.head}`}>{area.name}</h2>
        </div>
        <Back onClick={flow.close} t={t} />
      </div>
      <p className={`text-[15px] font-bold leading-[21px] ${t.head}`}>{state}.</p>
      <Caution lines={caution} t={t} />
      {canTake(area) ? (
        <Lit onClick={flow.take} disabled={flow.busy} size="md" tone={dark ? 'sun' : 'ink'}>
          <span className="truncate">{takeLabel(area)}</span>
        </Lit>
      ) : (
        <p className={`text-[15px] font-medium leading-[21px] ${t.body}`}>{fullLine(area)}</p>
      )}
      <Problem t={t}>{flow.problem}</Problem>
      {/* Where it is and how to look, one tap away: the card is the area's name, how it stands and the button
          (founder, 2026-12-27, of the first card drawn: "I feel this is a bit too cluttered"). */}
      <Fold label="Where to look" t={t}>
        {whereLine(area) && <p>{whereLine(area)}</p>}
        <p>{look}</p>
        <p>{call}</p>
        <p>{never}</p>
      </Fold>
      {rest.length > 0 && (
        <Fold label="Other areas" t={t}>
          <ul className="flex flex-col gap-1.5">
            {rest.map((a) => (
              <li key={a.key}>
                <button type="button" onClick={() => flow.open(a.key)} className={`flex min-h-[44px] w-full flex-col justify-center rounded-lg border px-3 py-1.5 text-left ${t.pick}`}>
                  <span className="text-sm font-bold leading-5">{a.name}</span>
                  <span className={`text-[13px] font-medium leading-[18px] ${t.soft}`}>{areaLine(a)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Fold>
      )}
    </section>
  );
}

/**
 * The tick: a first name for someone with no account, the waiver's own
 * sentence, and the rules and the waiver one tap away. The release is not
 * printed on the card (founder, 2026-11-13).
 */
function JoinStep({ flow, t, dark, name, ownerName, hasForce }) {
  const [first, setFirst] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState('');
  const submit = () => {
    if (flow.busy) return;
    if (flow.guest && !first.trim()) return setProblem('Your first name, so the owner knows who took an area.');
    if (!agreed) return setProblem('Tick the box to say you have read the safety rules and the waiver.');
    setProblem('');
    return flow.agree({ name: first });
  };
  return (
    <section aria-label="Join the search" className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <h2 className={`${TITLE} ${t.head}`}>Join the search</h2>
        <Back onClick={flow.back} t={t} />
      </div>
      {flow.guest && (
        <div>
          <label htmlFor="rf-first-name" className={`block text-[13px] font-semibold leading-5 ${t.soft}`}>
            First name
          </label>
          <input id="rf-first-name" type="text" value={first} onChange={(e) => setFirst(e.target.value)} maxLength={40} autoComplete="given-name" className={`mt-1 ${FIELD}`} />
        </div>
      )}
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className={`mt-0.5 h-6 w-6 shrink-0 cursor-pointer ${t.tick}`} />
        <span className={`text-[15px] font-medium leading-[22px] ${t.body}`}>{SAFETY_AGREEMENT}</span>
      </label>
      <button type="button" onClick={() => setReading(true)} aria-haspopup="dialog" className={`ml-9 inline-flex min-h-[44px] items-center self-start text-[15px] font-bold underline underline-offset-4 ${t.link}`}>
        Read them
      </button>
      {reading && <ReadSheet rules={SAFETY_RULES} waiver={flow.waiver} onClose={() => setReading(false)} />}
      <Problem t={t}>{problem || flow.problem}</Problem>
      <Lit onClick={submit} disabled={flow.busy} size="md" tone={dark ? 'sun' : 'ink'}>
        I agree
      </Lit>
      {/* Who sees what, said once and truthfully for the person reading it. */}
      <p className={`text-[13px] font-medium leading-[19px] ${t.soft}`}>
        {hasForce ? `${ownerName} and the Rescue Force looking for ${name} see` : `${ownerName} sees`} your first name and the area you search. Nobody sees where you are.
        {flow.guest ? ' No account needed.' : ''}
      </p>
    </section>
  );
}

/** "Before you go out": the training, which follows the tick. One button, and it gives them their area. */
function BeforeStep({ flow, t, dark, name }) {
  const [open, setOpen] = useState(null);
  return (
    <section aria-label="Before you go out" className="flex flex-col gap-2.5">
      <h2 className={`${TITLE} ${t.head}`}>Before you go out</h2>
      <ol className={`divide-y border-y ${t.edge} ${dark ? 'divide-midnight-600' : 'divide-midnight-200'}`}>
        {searchTraining(name).map((point, i) => {
          const shown = open === i;
          const title = (
            <>
              <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold leading-none ${t.well} ${t.head}`}>
                {i + 1}
              </span>
              <span className={`min-w-0 flex-1 text-[15px] font-bold leading-5 ${t.head}`}>{point.title}</span>
              {point.text && <ChevronDown className={`h-[18px] w-[18px] shrink-0 transition-transform ${t.soft} ${shown ? 'rotate-180' : ''}`} aria-hidden="true" />}
            </>
          );
          return (
            <li key={point.title}>
              {point.text ? (
                <button type="button" onClick={() => setOpen(shown ? null : i)} aria-expanded={shown} aria-controls={`rf-point-${i}`} className="flex min-h-[44px] w-full items-center gap-3 py-1.5 text-left">
                  {title}
                </button>
              ) : (
                <p className="flex min-h-[44px] items-center gap-3 py-1.5">{title}</p>
              )}
              {point.text && (
                <p id={`rf-point-${i}`} hidden={!shown} className={`pb-2.5 pl-9 text-[15px] font-medium leading-[21px] ${t.body}`}>
                  {point.text}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <Problem t={t}>{flow.problem}</Problem>
      <Lit onClick={flow.setOff} disabled={flow.busy} size="md" tone={dark ? 'sun' : 'ink'}>
        I understand. Give me my area
      </Lit>
    </section>
  );
}

/** Their own place on the map: asked for by them, shown to them, and said so. */
function PlaceLine({ place, t }) {
  if (!place?.asked) return null;
  const words =
    place.problem ||
    (place.far
      ? 'You are too far from this search for your place to show on this map.'
      : place.away
        ? 'You are not near this area yet. Zoom the map out to find your blue dot. Only you see it.'
        : place.shown
          ? 'The blue dot is you. Only you see it.'
          : 'Finding where you are.');
  return (
    <p role="status" className={`text-[13px] font-medium leading-[19px] ${t.soft}`}>
      {words}
    </p>
  );
}

/**
 * Out on an area: its name and the two controls. Everything else is under
 * More, where it is one tap away and out of the way (founder, 2026-12-27:
 * "when actively sarchign it needs to be simple with option for more info").
 */
function TakenStep({ flow, t, dark, seenName, lines, phone, callWho, kitReady, onSeen, place }) {
  const [more, setMore] = useState(false);
  const area = flow.held;
  const caution = cautionLines(area);
  const [, look, call, never] = lines;
  return (
    <section aria-label="Your area" className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`${EYEBROW} ${t.soft}`}>Your area</p>
          <h2 className={`${TITLE} ${t.head}`}>{area.name}</h2>
          {mineLine(area) && <p className={`text-[13px] font-medium leading-[19px] ${t.soft}`}>{mineLine(area)}</p>}
        </div>
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="rf-area-more" className={`flex h-9 min-h-0 min-w-0 shrink-0 items-center gap-1 rounded-lg border pl-3 pr-2 text-[13px] font-bold ${t.quiet}`}>
          {more ? 'Less' : 'More'}
          <ChevronDown className={`h-4 w-4 transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>
      <Ghost onClick={onSeen} tint="seen" dark={dark} icon={<Eye className={`h-[18px] w-[18px] ${dark ? 'text-orange-400' : 'text-orange-600'}`} aria-hidden="true" />}>
        <span className="truncate">I&apos;ve seen {seenName}</span>
      </Ghost>
      <Lit onClick={flow.searched} disabled={flow.busy} size="md" tone={dark ? 'sun' : 'ink'}>
        I searched it
      </Lit>
      <Problem t={t}>{flow.problem}</Problem>
      <PlaceLine place={place} t={t} />
      {/* Closed by its class, not by the `hidden` attribute: a class that sets the display (`flex`) wins over
          `hidden`, and the block then showed when it was closed. */}
      <div id="rf-area-more" className={more ? 'flex flex-col gap-2.5' : 'hidden'}>
        <Caution lines={caution} t={t} />
        <div className={`flex flex-col gap-1.5 rounded-xl px-3 py-2.5 text-[13px] font-medium leading-[19px] ${t.well} ${t.body}`}>
          {whereLine(area) && <p>{whereLine(area)}</p>}
          <p>{look}</p>
          <p>{call}</p>
          <p>{never}</p>
        </div>
        {place && !place.shown && (
          <button type="button" onClick={place.start} className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-sm font-bold ${t.quiet}`}>
            <LocateFixed className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            Show where I am on the map
          </button>
        )}
        {phone && (
          // The number itself, in digits: people look for the digits (the 2026-11-09 walks).
          <a href={`tel:${phone.tel}`} aria-label={`Call ${callWho}, ${phone.display}`} className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-sm font-bold ${t.quiet}`}>
            <Phone className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">Call {callWho}</span>
            <span className="ml-auto shrink-0 whitespace-nowrap tabular-nums">{phone.display}</span>
          </a>
        )}
        {kitReady && (
          <a href="#share-kit" className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-sm font-bold ${t.quiet}`}>
            <Printer className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            Flyer
          </a>
        )}
        <button type="button" onClick={flow.release} disabled={flow.busy} className={`min-h-[44px] self-start text-sm font-bold underline underline-offset-4 ${t.link}`}>
          I can&apos;t go after all
        </button>
      </div>
    </section>
  );
}

/**
 * After "I searched it": how much of the area, then anything they could not
 * get to, in their own words. One tap answers it and nothing waits on it
 * (founder, 2026-11-13, on a bare "searched": "A real search and rescue
 * team would find this superficial and comical").
 */
function DebriefStep({ flow, t, dark }) {
  const [covered, setCovered] = useState(null);
  const [note, setNote] = useState('');
  const [noted, setNoted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function send(value, words = '') {
    if (busy) return;
    setBusy(true);
    setProblem('');
    const result = await flow.debrief(value, words);
    setBusy(false);
    if (result?.error) {
      setProblem(result.error);
      return;
    }
    setCovered(value);
    if (words) setNoted(true);
  }
  return (
    <section aria-label="About your search" className="flex flex-col gap-2.5">
      <h2 className={`${TITLE} ${t.head}`}>{capital(inWords(flow.just.name))} is down as searched</h2>
      <p className={`text-[15px] font-medium leading-[21px] ${t.body}`}>Thank you.</p>
      {/* A search far shorter than the area takes counts for next to nothing on the map, by design ("Searched" is
          a record, and nothing is paid for speed). Said here, or the area stays white and nobody knows why. */}
      {flow.just.short && flow.just.minutes > 0 && (
        <p className={`text-[13px] font-medium leading-[19px] ${t.soft}`}>
          The area takes about {flow.just.minutes} minutes. A search this short barely shows on the map.
        </p>
      )}
      <div role="group" aria-label="How much of it did you cover?" className="flex flex-col gap-2">
        <p className={`text-[15px] font-bold leading-[21px] ${t.head}`}>How much of it did you cover?</p>
        <div className="flex gap-2">
          {COVER_CHOICES.map(([value, label]) => (
            <button key={value} type="button" onClick={() => send(value)} aria-pressed={covered === value} disabled={busy} className={`min-h-[44px] flex-1 rounded-xl border px-2 text-[15px] font-bold leading-5 ${covered === value ? t.picked : t.pick}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {covered && !noted && (
        <div>
          <label htmlFor="rf-debrief" className={`block text-[13px] font-semibold leading-5 ${t.soft}`}>
            Anything you could not get to?
          </label>
          <div className="mt-1 flex gap-2">
            <input id="rf-debrief" type="text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} className={`${FIELD} !h-11 min-w-0 flex-1 !text-[15px]`} />
            <button type="button" onClick={() => note.trim() && send(covered, note.trim())} disabled={busy || !note.trim()} className={`min-h-[44px] shrink-0 rounded-xl border px-3.5 text-[15px] font-bold disabled:opacity-50 ${t.quiet}`}>
              Add
            </button>
          </div>
        </div>
      )}
      {noted && <p className={`text-[13px] font-semibold leading-[19px] ${t.soft}`}>Noted. Thank you.</p>}
      <Problem t={t}>{problem}</Problem>
      <Lit onClick={flow.endDebrief} size="md" tone={dark ? 'sun' : 'ink'}>
        Done
      </Lit>
    </section>
  );
}

/**
 * Every step after the main button, in the place the caller gives it: the
 * pet's navy card on a computer (`dark`), the top of the sheet on a phone.
 *
 * `pet`: what the brief needs ({ petName, petSpecies, petColor, petBreed,
 * details }). `place`: the person's own place on the map, from useMyPlace
 * ({ asked, shown, far, problem, start }).
 */
export function AreaCard({ flow, name, seenName = name, pet, dark = false, ownerName = 'The owner', hasForce = false, phone = null, callWho = 'the owner', kitReady = false, onSeen, place = null, searchHref, className = '' }) {
  if (!flow.on || flow.step === 'look') return null;
  const t = TONES[dark ? 'dark' : 'light'];
  const lines = briefFor({ way: 'foot', pet });
  let body;
  if (flow.step === 'debrief') body = <DebriefStep key={flow.just.id} flow={flow} t={t} dark={dark} />;
  else if (flow.step === 'taken') body = <TakenStep flow={flow} t={t} dark={dark} seenName={seenName} lines={lines} phone={phone} callWho={callWho} kitReady={kitReady} onSeen={onSeen} place={place} />;
  else if (flow.step === 'join') body = <JoinStep flow={flow} t={t} dark={dark} name={name} ownerName={ownerName} hasForce={hasForce} />;
  else if (flow.step === 'before') body = <BeforeStep flow={flow} t={t} dark={dark} name={name} />;
  else body = <AreaStep key={flow.pickedKey || 'area'} flow={flow} t={t} dark={dark} lines={lines} searchHref={searchHref} />;
  return (
    <div id="rf-area-card" className={className}>
      {body}
    </div>
  );
}
