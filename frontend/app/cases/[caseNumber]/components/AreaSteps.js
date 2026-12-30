'use client';

/**
 * Searching for a pet, on the pet's own page: the slide that takes the area
 * to search next, and the card that takes someone from an area to the slide
 * that says it was searched.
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
 * The main action was a button until 2026-12-28. Of every one drawn he
 * said "you keep making the same types of buttons with different colors,
 * and I think you need to get out of that mindset of button", and he
 * picked the slide with "Build one page" (the canvas, "one page. Nothing
 * opens another screen"). So an area is taken by sliding (teal), and said
 * to be searched by sliding (green): app/rescue-forces/[id]/(tabs)/kit.js.
 *
 * So the slide names the area to search next and takes it, an area's card
 * is its name, how it stands and its slide, and someone out on an area has
 * two controls (the slide that says it was searched, and I've seen the
 * pet) with the rest under More.
 *
 * What does not get simpler is what the search asks of everyone:
 *  - the tick, in the waiver's own sentence, with the rules and the waiver
 *    one tap away, asked for the text as it reads today;
 *  - "Before you go out", which follows the tick and has one button;
 *  - beside the slide that gives an area, what the map shows in it that
 *    someone on foot should know of, and nothing where the map shows
 *    nothing;
 *  - the debrief after a search: how much of it, and what could not be
 *    reached.
 * Someone who has not agreed, or has not read "Before you go out", slides
 * and is shown that step: its own button gives them the area.
 * Where to look is the site's brief, word for word (app/lib/brief.js).
 *
 * `AreaButton` is the page's main action; `AreaCard` is every step after
 * it. `flow` is useAreaSearch's.
 */
import { useState } from 'react';
import { ChevronDown, Eye, History, LocateFixed, PawPrint, Phone, Printer, Send, Timer, TriangleAlert } from 'lucide-react';
import ReadSheet from '@/app/mission-control/components/ReadSheet';
import { SAFETY_RULES, SAFETY_AGREEMENT, searchTraining } from '@/app/lib/safetyRules';
import { briefFor } from '@/app/lib/brief';
import { inWords } from '@/app/lib/searchCircle';
import { COVER_CHOICES, SEARCHED_DONE, SEARCHED_SLIDE, areaLine, askedLine, canTake, cautionLines, fullLine, heldLabel, inOrder, mineLine, minutesLine, pawsLeft, searchLabelShort, slideLabel, whereLine, wordHead } from '@/app/lib/areaSearch';
import { Ghost, Lit, Slide } from '@/app/rescue-forces/[id]/(tabs)/kit';
import { EYEBROW, TITLE, FIELD, TONES, capital, Problem, Back } from './stepKit';
import { ageShort, areaShort } from '@/app/lib/glance';
import { Dial, Hazards } from './Glance';
import useShown from './useShown';
import { AreaControls, areaRecord } from './SearchControls';
import { areaActs, recordTitle } from '@/app/lib/searchDesk';

/** What the map shows in the area that someone on foot should know of, with what to do. Nothing where it shows nothing. */
export function Caution({ lines, t }) {
  if (!lines.length) return null;
  return (
    <div className="flex items-start gap-2">
      <TriangleAlert className={`mt-0.5 h-4 w-4 shrink-0 ${t.warnIcon}`} aria-hidden="true" />
      <div className={`min-w-0 text-[13px] font-semibold leading-[18px] ${t.warnText}`}>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}

/**
 * The people running the search asked this person for the area. Said as
 * theirs, by the slide that takes it, with their note in their own words
 * and a quiet way to say no. They ask from the pet's page (./OwnerDesk.js),
 * so the page of the person asked is where it is read.
 */
function Asked({ flow, area, t }) {
  const box = useShown(area?.askedOfMe && area.askedSeen === false ? area.id : '', flow.sawAsk);
  if (!area?.askedOfMe) return null;
  return (
    <div ref={box} className={`flex flex-col gap-0.5 rounded-xl px-3 py-2 ${t.well}`}>
      <p className={`text-[13px] font-bold leading-[19px] ${t.head}`}>{askedLine(area)}</p>
      {area.askedNote && <p className={`whitespace-pre-line break-words text-[13px] font-medium leading-[19px] ${t.body}`}>{area.askedNote}</p>}
      <button type="button" onClick={flow.cannot} disabled={flow.busy} className={`min-h-[32px] self-start text-[13px] font-bold underline underline-offset-4 ${t.link}`}>
        I can&apos;t
      </button>
    </div>
  );
}

/** One line to write back in. `onSay` answers { ok } or { error }; the words stay until they are sent. */
function AnswerLine({ label, onSay, t }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState('');
  const say = async (e) => {
    e.preventDefault();
    const words = text.trim();
    if (!words || busy) return;
    setBusy(true);
    setProblem('');
    setSent(false);
    const result = await onSay(words);
    setBusy(false);
    if (result?.error) return setProblem(result.error);
    setText('');
    return setSent(true);
  };
  return (
    <form method="post" onSubmit={say} className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input type="text" aria-label={label} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} maxLength={400} autoComplete="off" className={`${FIELD} !h-11 min-w-0 flex-1 !text-[15px]`} />
        <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border disabled:opacity-50 ${t.quiet}`}>
          <Send className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
      {sent && (
        <p role="status" className={`text-[13px] font-semibold leading-[19px] ${t.soft}`}>
          Sent.
        </p>
      )}
      <Problem t={t}>{problem}</Problem>
    </form>
  );
}

/** How many of the words written to someone show: the latest. */
const SAID_SHOWN = 3;

/** Where the talk is on the page: the notice of a word opens the page on it (CasePageClient.js, `?talk=1`). */
export const SAID_ID = 'rf-said';

/**
 * What the people running the search wrote to this person, as theirs and
 * with nothing added, and the line to answer in. Nothing where nobody has
 * written: someone out on an area finds the line to write first under More.
 *
 * It is drawn in one place at a time (the slide's, or the card of someone
 * out on an area), so it has the one id. Brought onto the screen it keeps
 * clear of the top bar and of a phone's two bars, the pinned one and the tabs.
 */
function Said({ flow, t, who }) {
  const words = flow.words || [];
  const unseen = words.filter((w) => !w.mine && w.seen === false).map((w) => w.id);
  const box = useShown(unseen.join(' '), () => flow.sawWords(unseen));
  if (!words.length) return null;
  return (
    <div ref={box} id={SAID_ID} className={`flex scroll-mb-36 scroll-mt-20 flex-col gap-2 rounded-xl px-3 py-2.5 ${t.well}`}>
      <ul className="flex flex-col gap-1.5">
        {words.slice(-SAID_SHOWN).map((w) => (
          <li key={w.id}>
            <p className={`text-[12.5px] font-bold leading-[17px] ${t.soft}`}>{wordHead(w)}</p>
            <p className={`whitespace-pre-line break-words text-[15px] font-medium leading-[21px] ${t.body}`}>{w.text}</p>
          </li>
        ))}
      </ul>
      <AnswerLine label={`Answer ${who}`} onSay={flow.reply} t={t} />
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

/**
 * The page's main action for a lost pet: the area to search next, and the
 * slide that takes it. What the map shows in that area is said above the
 * slide, where it shows something: this is what gives the area.
 *
 * Until the areas are read there is no area to name, so it is a way in:
 * "Help search for Max" opens the search's card, which reads them. A search
 * nobody has opened is set out by that read, which is why it waits for
 * someone to ask. Where a search has no ground to give it is the way to the
 * search screen, as it was.
 *
 * `head`: the line that names the area above the slide (the pet's card on
 * a computer). A phone's sheet has the slide alone, with how the area
 * stands under it.
 */
export function AreaButton({ flow, name, fallbackHref, size = 'lg', dark = true, id = undefined, head = true, ownerName = 'the owner' }) {
  if (flow.on && flow.step !== 'look') return null;
  const t = TONES[dark ? 'dark' : 'light'];
  if (!flow.on || (flow.ready && !flow.has)) {
    return (
      <Ghost href={fallbackHref} tint="plain" size="lg" dark={dark}>
        <span className="truncate">Help search for {name}</span>
      </Ghost>
    );
  }
  const next = flow.next;
  // The areas are on their way: the slide's place is held, so the card does not change shape under the pointer
  // and "Help search" is not shown for a moment to someone whose slide is about to name an area.
  if (flow.reading) {
    return (
      <p role="status" className={`flex items-center justify-center rounded-full border border-dashed px-4 text-center text-[14px] font-semibold ${size === 'lg' ? 'h-14' : 'h-[52px]'} ${t.edge} ${t.soft}`}>
        Reading the areas of this search
      </p>
    );
  }
  if (!next) {
    return (
      <Ghost id={id} onClick={() => flow.open()} tint="plain" size="lg" dark={dark}>
        <span className="truncate">Help search for {name}</span>
      </Ghost>
    );
  }
  const note = [areaLine(next), minutesLine(next)].filter(Boolean).join('. ');
  const age = ageShort(next.searchedAt);
  return (
    <>
      {/* The area to search next: where in the circle, how long since anyone did, and how long it takes. */}
      <div className="flex items-center gap-3.5">
        <Dial areas={flow.areas} next={next.key} size={head ? 64 : 56} dark={dark} />
        <div className="min-w-0">
          <p className={`text-[22px] font-bold leading-7 ${t.head}`}>
            <span className="sr-only">Next: {inWords(next.name)}. {note}.</span>
            <span aria-hidden="true">{areaShort(next)}</span>
          </p>
          <p aria-hidden="true" className={`flex items-center gap-4 text-[15px] font-semibold leading-5 ${t.soft}`}>
            <span title={areaLine(next)} className="inline-flex items-center gap-1.5">
              <History className="h-[17px] w-[17px]" strokeWidth={2.2} />
              {age || 'New'}
            </span>
            {Number(next.minutes) > 0 && (
              <span title={minutesLine(next)} className="inline-flex items-center gap-1.5">
                <Timer className="h-[17px] w-[17px]" strokeWidth={2.2} />
                {next.minutes}m
              </span>
            )}
          </p>
        </div>
      </div>
      <Asked flow={flow} area={next} t={t} />
      <Hazards area={next} dark={dark} />
      <Slide id={id} idle={capital(searchLabelShort(next))} done={heldLabel(next)} tone="teal" dark={dark} size={size} onDone={() => flow.go(next.key)} busy={flow.going} />
      <Problem t={t}>{flow.problem}</Problem>
      <Said flow={flow} t={t} who={ownerName} />
    </>
  );
}

/** One area: its name, how it stands, what the map shows in it, and the slide that takes it. Where it is and how to look are folded under. */
function AreaStep({ flow, t, dark, lines, own, desk = null }) {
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
            <Lit onClick={flow.reload} size="md" tone={dark ? 'pale' : 'ink'}>
              Try again
            </Lit>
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
  const record = desk ? areaRecord(area, desk.seen?.timeZone) : [];
  return (
    <section aria-label={capital(inWords(area.name))} className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`${EYEBROW} ${t.soft}`}>{flow.next && area.key === flow.next.key ? 'Search next' : 'Area'}</p>
          <h2 className={`${TITLE} ${t.head}`}>{area.name}</h2>
        </div>
        <Back onClick={flow.close} t={t} />
      </div>
      <div className="flex flex-col gap-1">
        {/* The area they slid for, tapped or were sent is not on this search any more, so this card is the one
            to search next. Said first, under the name: it is why this card is not the one they asked for, and
            under the slide a phone's tab bar lay across it. One small line, close to the next, so the slide
            keeps its place on a phone's first screen as nearly as it can. */}
        {flow.gone && (
          <p role="status" className={`text-[13px] font-semibold leading-[18px] ${t.body}`}>
            {flow.gone}
          </p>
        )}
        <p className={`text-[15px] font-bold leading-[21px] ${t.head}`}>{state}.</p>
      </div>
      <Asked flow={flow} area={area} t={t} />
      <Caution lines={caution} t={t} />
      {canTake(area) ? (
        <Slide idle={slideLabel(area)} done={heldLabel(area)} tone="teal" dark={dark} size="md" onDone={flow.take} busy={flow.going} disabled={flow.busy} />
      ) : (
        <p className={`text-[15px] font-medium leading-[21px] ${t.body}`}>{fullLine(area)}</p>
      )}
      <Problem t={t}>{flow.problem}</Problem>
      {/* Where it is and how to look, one tap away: the card is the area's name, how it stands and the button
          (founder, 2026-12-27, of the first card drawn: "I feel this is a bit too cluttered"). */}
      <Fold label="Where to look" t={t}>
        {whereLine(area) && <p>{whereLine(area)}</p>}
        <p>{look}</p>
        {/* Whether to call out, and what never to do near the pet, are written for a stranger to it. Its owner is
            not told how to be with their own pet: those two lines are left out, and nothing is put in their place. */}
        {!own && <p>{call}</p>}
        {!own && <p>{never}</p>}
      </Fold>
      {/* For whoever runs the search: where the next helpers go, ground searched without the site, and the record. */}
      {desk && areaActs(area).length > 0 && (
        <Fold label="Send helpers here, or mark it searched" t={t}>
          <AreaControls area={area} desk={desk} t={t} />
        </Fold>
      )}
      {record.length > 0 && (
        <Fold label={recordTitle(record.length)} t={t}>
          {record.map((line) => (
            <p key={line} className="break-words">
              {line}
            </p>
          ))}
          <p className={t.soft}>A search counts for less as the hours pass, and for nothing after a day.</p>
        </Fold>
      )}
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
      <Lit onClick={submit} disabled={flow.busy} size="md" tone={dark ? 'pale' : 'ink'}>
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
      <Lit onClick={flow.setOff} disabled={flow.busy} size="md" tone={dark ? 'pale' : 'ink'}>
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
 * Out on an area: its name and the two controls, the slide that says it was
 * searched and "I've seen". Everything else is under More, where it is one
 * tap away and out of the way (founder, 2026-12-27: "when actively
 * sarchign it needs to be simple with option for more info").
 *
 * `onSeen` null: no sighting to send from here. That is the pet's owner,
 * whose sighting would be sent to themself.
 */
function TakenStep({ flow, t, dark, seenName, lines, own, ownerName, phone, callWho, kitReady, onKit, onSeen, place }) {
  const [more, setMore] = useState(false);
  const area = flow.held;
  const caution = cautionLines(area);
  // Taken from a card that did not say what the map shows in it (the force's own): this is the card that gives
  // the area, so it says it in the open, once. Otherwise it was said above the slide, and is under More.
  const told = caution.length > 0 && flow.unwarned === area.key;
  const [, look, call, never] = lines;
  return (
    <section aria-label="Your area" className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <Dial areas={flow.areas} held={area.key} size={56} dark={dark} />
          <div className="min-w-0">
            <h2 className={`text-[22px] font-bold leading-7 ${t.head}`}>
              <span className="sr-only">Your area: {area.name}. {mineLine(area)}</span>
              <span aria-hidden="true">{areaShort(area)}</span>
            </h2>
            <p aria-hidden="true" title={mineLine(area)} className={`inline-flex items-center gap-1.5 text-[15px] font-semibold leading-5 ${dark ? 'text-teal-300' : 'text-teal-700'}`}>
              <Timer className="h-[17px] w-[17px]" strokeWidth={2.2} />
              {ageShort(area.claimedAt) || 'now'}
              {Number(area.minutes) > 0 && ` / ${area.minutes}m`}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="rf-area-more" className={`flex h-9 min-h-0 min-w-0 shrink-0 items-center gap-1 rounded-lg border pl-3 pr-2 text-[13px] font-bold ${t.quiet}`}>
          {more ? 'Less' : 'More'}
          <ChevronDown className={`h-4 w-4 transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>
      {told && <Caution lines={caution} t={t} />}
      <Slide idle="Searched" done="Searched" aria-label={SEARCHED_SLIDE} tone="green" dark={dark} size="md" onDone={flow.searched} disabled={flow.busy} />
      {onSeen && (
        <Ghost onClick={onSeen} tint="seen" dark={dark} icon={<Eye className={`h-[18px] w-[18px] ${dark ? 'text-orange-400' : 'text-orange-600'}`} aria-hidden="true" />}>
          <span className="truncate">Seen {seenName}</span>
        </Ghost>
      )}
      <Problem t={t}>{flow.problem}</Problem>
      <PlaceLine place={place} t={t} />
      {/* What the people running the search wrote to them is in front of them: it is not something to go and find. */}
      <Said flow={flow} t={t} who={ownerName} />
      {/* Closed by its class, not by the `hidden` attribute: a class that sets the display (`flex`) wins over
          `hidden`, and the block then showed when it was closed. */}
      <div id="rf-area-more" className={more ? 'flex flex-col gap-2.5' : 'hidden'}>
        {!told && <Caution lines={caution} t={t} />}
        <div className={`flex flex-col gap-1.5 rounded-xl px-3 py-2.5 text-[13px] font-medium leading-[19px] ${t.well} ${t.body}`}>
          {whereLine(area) && <p>{whereLine(area)}</p>}
          <p>{look}</p>
          {!own && <p>{call}</p>}
          {!own && <p>{never}</p>}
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
        {/* The flyers are a part of the pet's page. Where this card stands without the page under it (the search
            view), the page is brought back opened on them: a link to a part that is not drawn goes nowhere. */}
        {kitReady &&
          (onKit ? (
            <button type="button" onClick={onKit} className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-left text-sm font-bold ${t.quiet}`}>
              <Printer className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              Flyer
            </button>
          ) : (
            <a href="#share-kit" className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-sm font-bold ${t.quiet}`}>
              <Printer className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              Flyer
            </a>
          ))}
        {/* A word to the people running the search, where none has been written yet: once one has, the answer line
            is above with it. The owner has nobody to write to here: their team is beside the map. */}
        {!own && !(flow.words || []).length && <AnswerLine label={`Write to ${ownerName}`} onSay={flow.reply} t={t} />}
        <button type="button" onClick={flow.release} disabled={flow.busy} className={`min-h-[44px] self-start text-sm font-bold underline underline-offset-4 ${t.link}`}>
          I can&apos;t go after all
        </button>
      </div>
    </section>
  );
}

/**
 * After the slide that says it was searched: how much of the area, then
 * anything they could not get to, in their own words. One tap answers it and nothing waits on it
 * (founder, 2026-11-13, on a bare "searched": "A real search and rescue
 * team would find this superficial and comical").
 */
/**
 * The paw prints something leaves on the search, landing one after another
 * (app/lib/trail.js). Nothing for none: a search far shorter than its area
 * takes leaves no prints, and the card says only why the map barely shows it.
 */
function PawRow({ count, words, dark }) {
  if (!(count > 0)) return null;
  return (
    <p className={`flex items-center gap-1.5 text-[15px] font-bold leading-[21px] ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
      {/* The words beside them say how many: the prints themselves are for the eye. */}
      <span className="flex items-center gap-1" aria-hidden="true">
        {Array.from({ length: Math.min(count, 6) }, (_, i) => (
          <PawPrint key={i} size={20} aria-hidden="true" className="rf-paw" style={{ animationDelay: `${0.15 + i * 0.12}s` }} />
        ))}
      </span>
      <span>
        +{count} {words}
      </span>
    </p>
  );
}

function DebriefStep({ flow, t, dark, name, own }) {
  const paws = pawsLeft(flow.just);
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
      {/* The game is for the people helping. To whoever runs the search nothing cheers: their pet is missing. */}
      {!own && <p className={`text-[15px] font-medium leading-[21px] ${t.body}`}>Thank you.</p>}
      {!own && <PawRow count={paws.search} words={`paw prints on ${name}'s search`} dark={dark} />}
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
      {/* One more for saying how it went, whatever the answer: a print for "all of it" would buy the answer. */}
      {covered && !own && <PawRow count={paws.debrief} words="paw print for telling us how it went" dark={dark} />}
      {noted && <p className={`text-[13px] font-semibold leading-[19px] ${t.soft}`}>{own ? 'Noted.' : 'Noted. Thank you.'}</p>}
      <Problem t={t}>{problem}</Problem>
      <Lit onClick={flow.endDebrief} size="md" tone={dark ? 'pale' : 'ink'}>
        Done
      </Lit>
    </section>
  );
}

/**
 * Every step after the main action, in the place the caller gives it: the
 * pet's navy card on a computer (`dark`), the top of the sheet on a phone.
 *
 * `pet`: what the brief needs ({ petName, petSpecies, petColor, petBreed,
 * details }). `place`: the person's own place on the map, from useMyPlace
 * ({ asked, shown, far, problem, start }). `own`: the reader is the pet's
 * owner, who is not told how to be with their own pet and has nobody to
 * call. `onSeen` null leaves "I've seen" out. `onKit`: given where the
 * card stands without the pet's page under it (the search view), where the
 * flyers' own link would go nowhere: the Flyer row then asks the caller to
 * bring the page back opened on them.
 */
export function AreaCard({ flow, name, seenName = name, pet, dark = false, own = false, ownerName = 'The owner', hasForce = false, phone = null, callWho = 'the owner', kitReady = false, onKit = null, onSeen = null, place = null, desk = null, className = '' }) {
  if (!flow.on || flow.step === 'look') return null;
  const t = TONES[dark ? 'dark' : 'light'];
  const lines = briefFor({ way: 'foot', pet });
  let body;
  if (flow.step === 'debrief') body = <DebriefStep key={flow.just.id} flow={flow} t={t} dark={dark} name={name} own={own} />;
  else if (flow.step === 'taken') body = <TakenStep flow={flow} t={t} dark={dark} seenName={seenName} lines={lines} own={own} ownerName={ownerName} phone={own ? null : phone} callWho={callWho} kitReady={kitReady} onKit={onKit} onSeen={onSeen} place={place} />;
  else if (flow.step === 'join') body = <JoinStep flow={flow} t={t} dark={dark} name={name} ownerName={ownerName} hasForce={hasForce} />;
  else if (flow.step === 'before') body = <BeforeStep flow={flow} t={t} dark={dark} name={name} />;
  else body = <AreaStep key={flow.pickedKey || 'area'} flow={flow} t={t} dark={dark} lines={lines} own={own} desk={desk} />;
  return (
    <div id="rf-area-card" className={className}>
      {body}
    </div>
  );
}
