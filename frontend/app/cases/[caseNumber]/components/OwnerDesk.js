'use client';

/**
 * Running a search from the pet's own page: what Sarama would do next, the
 * plan, and the team.
 *
 * Founder, 2026-12-27, of the owner's "Open Tiffany's search": "it takes me
 * to another page ... I should be able to do everything I need to from this
 * as a rescuer, from this page". Of the page then drawn for someone whose
 * pet is lost: "I want to know if I'm able to communicate with other people
 * that are in the search actively right now. I want to know who is my total
 * search team, who is active right now, how I can delegate tasks", and:
 * "Where can they see all of the tasks that may be necessary? Where can
 * they get suggestions on what to do next? And where can they see their AI
 * companion that helps them through every step?" He picked the drawing on
 * 2026-12-28 with "Build one page" (the canvas "Rescue Force page
 * redesign", "one page. Nothing opens another screen").
 *
 * Three parts, each with one thing in front and the rest one tap under it
 * ("a cluttered design is a poor design"):
 *
 *  - Sarama: the one thing she would do next, with the button that does
 *    it, and a step to her next one. Then the box to ask her, for someone
 *    who has a limit (app/components/AskSarama.js). She is calm here and
 *    nothing cheers: this person's pet is missing. When the pet was seen
 *    that is her first thing: where, when and "Directions", which opens
 *    the way there and tells the person who saw the pet that the owner is
 *    coming. The emails and the text about a sighting open this page
 *    (founder, 2026-12-28: "Pet page links"), and this is what the search
 *    screen gave an owner who came from one. That the owner has seen a
 *    sighting is told to its sender only once it was on their screen
 *    (./useShown.js).
 *  - The plan: one line, which opens to every task in the plan's order
 *    for the animal, each with what the site already made for it and the
 *    way to put it on the list (app/lib/searchPlan.js).
 *  - Your team: who has an area now and when they took it, everyone else
 *    one tap under, a word to one person or to everyone, and asking a
 *    person to search the area that needs someone.
 *
 * Which thing comes first, and every sentence, is app/lib/searchDesk.js.
 * What is read and sent is ./useSearchDesk.js. Nothing here says where a
 * person is: the site knows who took an area and when, and says that.
 *
 * On a computer these are three white cards beside the map. On a phone
 * they are two lines of the sheet, Sarama's and the team's, each opening
 * in place: the plan is under Sarama's.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, ExternalLink, ImageDown, MessageSquare, Navigation, Phone, Printer, Send, X } from 'lucide-react';
import AskSarama from '@/app/components/AskSarama';
import SaramaFace from '@/app/components/SaramaFace';
import { adviceFor } from '@/app/lib/adviceFor';
import { timeAgo } from '@/app/lib/caseLabels';
import { CHECK_EVERY_HOURS, KEPT_KINDS, dueCheck } from '@/app/lib/searchPlan';
import { actLabel, askedWords, canAsk, deskTips, myLine, newsSighting, personLine, planLine, planSteps, planTitle, talkLines, teamLine, teamOf, teamShort, unanswered } from '@/app/lib/searchDesk';
import { Key } from '@/app/rescue-forces/[id]/(tabs)/kit';
import useShown from './useShown';

const CARD = 'rounded-2xl bg-white p-4 shadow-[0_10px_15px_-3px_rgba(15,23,42,0.16),0_4px_6px_-4px_rgba(15,23,42,0.1)]';
// Room kept from the top bar and the phone's tab bar when a part is scrolled onto the screen.
const ON_SCREEN = 'scroll-mt-20 scroll-mb-24';
// The longest a part that has just opened is followed while it grows.
const SETTLE_MS = 8000;
const TOUCHES = ['pointerdown', 'keydown', 'wheel'];

/**
 * A phone's lines are at the foot of the sheet, so what one opens is mostly
 * under the tab bar: it is brought onto the screen, clear of the bars
 * (`ON_SCREEN`). The box to ask Sarama is drawn a moment after her card,
 * once the page hears the reader has a limit, and the card is taller for
 * it. So a part that has just opened is brought on again when it grows,
 * until its reader touches the screen: after that the page is theirs to
 * move, and a task they open or earlier talk they show moves nothing.
 *
 * `page`: the part was not opened by its reader, it is what the page opens
 * on (her line, when the pet was seen). What is above it is still being
 * read then, and a caution that arrives over the slide pushes it back under
 * the bar, so it is brought on again when the page grows too.
 */
function useBrought(open, page = false) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current;
    if (!open || !el) return undefined;
    const bring = () => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    bring();
    if (typeof ResizeObserver === 'undefined') return undefined;
    let tall = el.offsetHeight;
    let whole = page ? document.body.offsetHeight : 0;
    const grown = new ResizeObserver(() => {
      const now = page ? document.body.offsetHeight : 0;
      if (el.offsetHeight === tall && now === whole) return;
      tall = el.offsetHeight;
      whole = now;
      bring();
    });
    grown.observe(el);
    if (page) grown.observe(document.body);
    let timer = 0;
    const leave = () => {
      grown.disconnect();
      clearTimeout(timer);
      TOUCHES.forEach((kind) => window.removeEventListener(kind, leave, true));
    };
    timer = setTimeout(leave, SETTLE_MS);
    TOUCHES.forEach((kind) => window.addEventListener(kind, leave, { capture: true, passive: true }));
    return leave;
  }, [open, page]);
  return box;
}
const EYEBROW = 'text-[11px] font-bold uppercase leading-[15px] tracking-[0.14em] text-midnight-500';
// The site's rule for every text field (app/globals.css) outranks a plain class, so the field's look is said with "!".
const FIELD = 'h-11 w-full min-w-0 !rounded-xl border !border-midnight-300 !bg-white px-3 text-[15px] font-medium text-midnight-900 placeholder:text-midnight-500';
const SMALL = 'inline-flex h-9 min-h-0 min-w-0 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-midnight-300 bg-white px-3 text-[13px] font-bold text-midnight-800 hover:border-midnight-500 disabled:opacity-50';
const ICON = 'flex h-9 min-h-0 w-9 min-w-0 shrink-0 items-center justify-center rounded-lg border border-midnight-300 bg-white text-midnight-700 hover:border-midnight-500';
const SOFT = 'text-[13px] font-medium leading-[19px] text-midnight-600';
/** How many of the team's words show before "Show earlier". */
const TALK_SHOWN = 3;

/** The time, moved on twice a minute, so "12 minutes ago" stays true while the page is open. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Avatar({ name, small = false, className = '' }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-midnight-100 font-bold text-midnight-700 ${small ? 'h-7 w-7 border-2 border-white text-xs' : 'h-8 w-8 text-[13px]'} ${className}`}>
      {String(name || '?').trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/** One line to write and send. `onSend` answers { ok } or { error }; the words stay in the field until they are sent. */
function WriteBox({ label, placeholder, onSend, busy = false, note = '', max = 400, autoFocus = false }) {
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    const words = text.trim();
    if (!words || busy) return;
    const result = await onSend(words);
    if (!result?.ok) return;
    setText('');
    setSent(true);
    setTimeout(() => setSent(false), 3000);
  };
  return (
    <form method="post" onSubmit={send} className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line jsx-a11y/no-autofocus -- opened by the person's own tap on "Write to Dana": the field is what they asked for */}
        <input type="text" aria-label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} maxLength={max} autoComplete="off" autoFocus={autoFocus} className={FIELD} />
        <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-midnight-900 text-white disabled:opacity-50">
          {sent ? <Check className="h-[18px] w-[18px]" strokeWidth={3} aria-hidden="true" /> : <Send className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>
      </div>
      {(sent || note) && (
        <p role={sent ? 'status' : undefined} className="text-[12.5px] font-medium leading-[17px] text-midnight-500">
          {sent ? 'Sent.' : note}
        </p>
      )}
    </form>
  );
}

/* ----------------------------------- Sarama ----------------------------------- */

/** One thing Sarama would do, with what does it. `shown`: the ref of what says the pet was seen, where that is this. */
function Tip({ tip, team, busy, picking, onAct, shown = null }) {
  const first = tip.acts.find((a) => a.do === 'ask') || null;
  const pick = tip.acts.find((a) => a.do === 'pick') || null;
  const others = pick && team ? team.free.filter((p) => !first || p.handle !== first.handle) : [];
  return (
    <div className="flex flex-col gap-2">
      <p ref={shown} className="text-[15px] font-semibold leading-[22px] text-midnight-900">
        {tip.say}
      </p>
      {/* What came with the sighting: what the person who saw the pet wrote, or else who sent it. */}
      {tip.detail && <p className="break-words text-[14px] leading-5 text-midnight-600">{tip.detail}</p>}
      {/* A step of the plan, in the plan's own sentence (app/lib/searchPlan.js). */}
      {tip.more && <p className={SOFT}>{tip.more}</p>}
      {/* For someone going to their pet: the advice engine's own sentence, under its name (app/lib/adviceFor.js). */}
      {tip.advice && (
        <p className={SOFT}>
          <span className="font-bold text-midnight-700">ReunitePets advice.</span> {tip.advice}
        </p>
      )}
      {tip.acts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tip.acts.map((act, i) =>
            act.do === 'go' ? (
              // A link the browser opens by itself, beside the search: telling the person who saw the pet runs with it.
              <a key={act.do} href={act.href} target="_blank" rel="noopener noreferrer" onClick={() => onAct(act)} className="rf-key h-10 px-[18px] text-sm">
                <Navigation className="h-4 w-4" aria-hidden="true" />
                {actLabel(act)}
              </a>
            ) : i === 0 ? (
              <Key key={act.do} cap={null} onClick={() => onAct(act)} disabled={Boolean(busy)} className="!h-10 min-h-0 !text-sm">
                {actLabel(act)}
              </Key>
            ) : (
              <button key={act.do} type="button" onClick={() => onAct(act)} aria-expanded={act.do === 'pick' ? picking : undefined} className={`${SMALL} !h-10`}>
                {actLabel(act)}
              </button>
            )
          )}
        </div>
      )}
      {/* What the way there also does, and once it was pressed, what it did. */}
      {tip.note && <p className={SOFT}>{tip.note}</p>}
      {picking && pick && (
        <ul aria-label="Who to ask" className="flex flex-wrap gap-1.5">
          {others.map((p) => (
            <li key={p.handle}>
              <button type="button" disabled={Boolean(busy)} onClick={() => onAct({ do: 'ask', handle: p.handle, name: p.name, area: pick.area })} className={`${SMALL} !rounded-full`}>
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Her head: who is speaking, and the step to the next thing she would do. */
function SaramaHead({ tip, at, count, onNext, onClose = null }) {
  return (
    <div className="flex items-center gap-2.5">
      <SaramaFace size={36} />
      <div className="min-w-0 flex-1">
        <h2 className="text-[15px] font-bold leading-5 text-midnight-900">Sarama</h2>
        <p className="text-[12.5px] font-medium leading-[17px] text-midnight-500">What I would do next</p>
      </div>
      {count > 1 && (
        <button type="button" onClick={onNext} aria-label="The next thing Sarama would do" className={`${SMALL} gap-0.5 !pr-1.5 tabular-nums`}>
          {at + 1} of {count}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Close" className={ICON}>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------ The plan ------------------------------------ */

const DOT = {
  done: 'bg-emerald-600 text-white',
  part: 'border-2 border-emerald-600 bg-emerald-100',
  next: 'border-2 border-flash-400 bg-midnight-900',
  todo: 'border-2 border-midnight-300 bg-white',
};
const PIP = { done: 'bg-emerald-600', part: 'bg-emerald-300', next: 'bg-flash-400', todo: 'bg-midnight-200' };
const TAG = { done: 'Done', part: 'On the list', next: 'Next', todo: '' };

function Dot({ state }) {
  return (
    <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${DOT[state] || DOT.todo}`}>
      {state === 'done' && <Check className="h-3 w-3" strokeWidth={3.5} />}
    </span>
  );
}

const GEAR_ROW = 'inline-flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-midnight-200 bg-white px-3 py-2 text-left text-sm font-bold leading-5 text-midnight-900 hover:border-midnight-400';
const GEAR_ICON = { print: Printer, picture: ImageDown, call: Phone, link: ExternalLink };

/**
 * What a task comes with: the flyers and pictures the site already made for
 * the pet, the words of a post, the shelters to call (`gearFor` in
 * app/lib/searchPlan.js; founder, 2026-11-13: "Why are we acting as though
 * all these assets cannot assist in the mission control"). The search
 * screen draws the same list in its own colours.
 */
function Gear({ items = [] }) {
  const [copied, setCopied] = useState('');
  if (!items.length) return null;
  const copy = async (item) => {
    try {
      await navigator.clipboard.writeText(item.text);
      setCopied(item.label);
    } catch {
      setCopied('');
    }
  };
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item) => {
        if (item.type === 'copy') {
          const done = copied === item.label;
          return (
            <li key={item.label}>
              <button type="button" onClick={() => copy(item)} className={GEAR_ROW}>
                {done ? <Check size={18} aria-hidden="true" className="shrink-0" /> : <Copy size={18} aria-hidden="true" className="shrink-0" />}
                <span aria-live="polite">{done ? 'Copied. Paste it into your post.' : item.label}</span>
              </button>
            </li>
          );
        }
        const Icon = GEAR_ICON[item.type] || ExternalLink;
        // A phone number dials. Everything else opens beside the page, so the search is still there after.
        const away = item.type === 'call' ? {} : { target: '_blank', rel: 'noopener noreferrer' };
        return (
          <li key={`${item.label}|${item.href}`}>
            <a href={item.href} {...away} className={GEAR_ROW}>
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 flex-1 break-words">{item.label}</span>
              {item.detail && <span className="shrink-0 text-[13px] font-medium text-midnight-500">{item.detail}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Putting a task on the list: where, in the task's own words, and a note. The words are the search screen's. */
function SetUp({ kind, busy, onAdd, onCancel }) {
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  return (
    <form
      method="post"
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onAdd({ place, note });
      }}
    >
      {/* The place is asked in the task's own words, and not at all of a task that has none. */}
      {kind.where && <input type="text" aria-label={kind.where} placeholder={kind.where} maxLength={120} value={place} onChange={(e) => setPlace(e.target.value)} className={FIELD} />}
      <input type="text" aria-label="A note" placeholder="A note for the people running the search" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} className={FIELD} />
      {kind.shared && (
        <p className="text-[12.5px] font-medium leading-[17px] text-midnight-500">
          The people helping are shown this task{kind.where ? `, ${kind.where.toLowerCase()},` : ''} and what to print. The note stays with you.
        </p>
      )}
      <div className="flex gap-2">
        <Key cap={null} type="submit" disabled={busy} className="!h-10 min-h-0 !text-sm">
          Put it on the list
        </Key>
        <button type="button" onClick={onCancel} disabled={busy} className={`${SMALL} !h-10`}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** One step of the plan: a line, which opens to what it is, what it comes with, and what is on the list for it. */
function Step({ step, open, onToggle, form, setForm, desk, now }) {
  const busy = Boolean(desk.busy);
  const tag = step.due ? 'Due a look' : TAG[step.state];
  const kept = KEPT_KINDS.includes(step.kind);
  const id = `rf-plan-${step.kind}`;
  return (
    <li className="border-t border-midnight-100 first:border-t-0">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="flex min-h-[44px] w-full items-center gap-2.5 py-1.5 text-left">
        <Dot state={step.state} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold leading-5 text-midnight-900">{step.title}</span>
          {!open && (step.state === 'part' || step.state === 'done') && <span className="block truncate text-[12.5px] font-medium leading-[17px] text-midnight-500">{step.note}</span>}
        </span>
        {tag && <span className={`shrink-0 whitespace-nowrap text-xs font-bold ${step.due ? 'text-orange-700' : step.state === 'next' ? 'text-midnight-900' : 'text-midnight-500'}`}>{tag}</span>}
        <ChevronDown className={`h-4 w-4 shrink-0 text-midnight-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div id={id} className="flex flex-col gap-2 pb-3 pl-[30px]">
          {step.what && <p className={SOFT}>{step.what}</p>}
          {step.open.map((task) => (
            <div key={task.id} className={`flex flex-col gap-1 rounded-xl border px-3 py-2 ${dueCheck(task, now) ? 'border-orange-300 bg-orange-50' : 'border-midnight-200'}`}>
              {task.place && <p className="break-words text-[13px] font-bold leading-[19px] text-midnight-900">{task.place}</p>}
              {task.note && <p className="break-words text-[13px] font-medium leading-[19px] text-midnight-700">{task.note}</p>}
              <p className="text-[12.5px] font-medium leading-[17px] text-midnight-500">
                Set up {timeAgo(task.createdAt, now)}
                {task.by ? ` by ${task.by}` : ''}.{kept ? (task.checkedAt ? ` Last looked at ${timeAgo(task.checkedAt, now)}.` : ' Not looked at since.') : ''}
                {kept ? ` Looked at every ${CHECK_EVERY_HOURS[task.kind]} hours.` : ''}
              </p>
              <div className="mt-0.5 flex flex-wrap gap-1.5">
                {kept && (
                  <button type="button" disabled={busy} onClick={() => desk.keep(task.id, 'checked')} className={SMALL}>
                    Looked at it now
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => desk.keep(task.id, 'done')} className={SMALL}>
                  {kept ? 'Taken down' : 'Done'}
                </button>
                <button type="button" disabled={busy} onClick={() => desk.keep(task.id, 'drop')} className={SMALL}>
                  Remove
                </button>
              </div>
            </div>
          ))}
          {/* What the site already made for it, there to use whether or not the task is on the list. */}
          <Gear items={step.gear} />
          {form === step.kind ? (
            <SetUp
              kind={step}
              busy={busy}
              onCancel={() => setForm(null)}
              onAdd={async (fields) => {
                const result = await desk.setUp(step.kind, fields);
                if (result.ok) setForm(null);
              }}
            />
          ) : (
            <button type="button" disabled={busy} onClick={() => setForm(step.kind)} className={`${SMALL} self-start`}>
              {step.open.length ? 'Put another on the list' : step.shared ? 'Put it on the list and ask helpers' : 'Put it on the list'}
            </button>
          )}
          {step.finished.length > 0 && step.open.length > 0 && (
            <p className="text-[12.5px] font-medium leading-[17px] text-midnight-500">
              {step.finished.length === 1 ? '1 finished before.' : `${step.finished.length} finished before.`}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

/** The plan, open: how this search is run, every step in its order, and a task of the person's own. */
function PlanBody({ data, steps, desk, stepOpen, setStepOpen, form, setForm, now, advice = null }) {
  const other = (data.kinds || []).find((k) => k.kind === 'OTHER') || null;
  const hasOther = steps.some((s) => s.kind === 'OTHER');
  return (
    <div className="flex flex-col gap-2">
      {data.plan?.about && <p className={SOFT}>{data.plan.about}</p>}
      <ol className="flex flex-col">
        {steps.map((step) => (
          <Step key={step.kind} step={step} open={stepOpen === step.kind} onToggle={() => setStepOpen(stepOpen === step.kind ? null : step.kind)} form={form} setForm={setForm} desk={desk} now={now} />
        ))}
      </ol>
      {data.plan?.footNote && <p className={SOFT}>{data.plan.footNote}</p>}
      {/* The advice engine's steps for this pet at this stage, word for word, under the line that says whose they are. */}
      {advice?.steps.length > 0 && (
        <details className="group rounded-xl bg-midnight-50">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3 text-[13px] font-bold leading-[18px] text-midnight-900 [&::-webkit-details-marker]:hidden">
            {advice.source}
            <ChevronDown className="h-4 w-4 shrink-0 text-midnight-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className={`${SOFT} flex flex-col gap-1.5 px-3 pb-3`}>
            {[...advice.steps, ...advice.more].map((s) => (
              <p key={s.full}>{s.full}</p>
            ))}
            {advice.mistakes.length > 0 && <p className="pt-1 font-bold text-midnight-900">What to avoid</p>}
            {advice.mistakes.map((m) => (
              <p key={m.full}>{m.full}</p>
            ))}
          </div>
        </details>
      )}
      {other &&
        !hasOther &&
        (form === 'OTHER' ? (
          <SetUp
            kind={other}
            busy={Boolean(desk.busy)}
            onCancel={() => setForm(null)}
            onAdd={async (fields) => {
              const result = await desk.setUp('OTHER', fields);
              if (result.ok) setForm(null);
            }}
          />
        ) : (
          <button type="button" onClick={() => setForm('OTHER')} className={`${SMALL} self-start`}>
            Something else
          </button>
        ))}
    </div>
  );
}

/** The plan in one line: what it is for, how far along, and a pip a step. */
function PlanLine({ data, steps, open, onToggle, className = '' }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls="rf-desk-plan" className={`flex min-h-[52px] w-full items-center gap-3 text-left ${className}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-5 text-midnight-900">{planTitle(data.plan)}</span>
        <span className="mt-0.5 flex items-center gap-2.5">
          <span className="whitespace-nowrap text-[12.5px] font-medium leading-[17px] text-midnight-500">{planLine(steps)}</span>
          <span aria-hidden="true" className="flex min-w-0 gap-[3px]">
            {steps
              .filter((s) => s.kind !== 'OTHER')
              .map((s) => (
                <span key={s.kind} className={`h-[5px] w-3.5 rounded-full ${PIP[s.state] || PIP.todo}`} />
              ))}
          </span>
        </span>
      </span>
      <ChevronDown className={`h-[18px] w-[18px] shrink-0 text-midnight-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
  );
}

/* ------------------------------------ The team ------------------------------------ */

/** One person: what the search knows of them, the ask, and a word to them. */
function Person({ p, now, next, desk, writeTo, setWriteTo, onAsk, onUnask, petName }) {
  const busy = Boolean(desk.busy);
  const writing = writeTo === p.handle;
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <Avatar name={p.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold leading-5 text-midnight-900">{p.name}</p>
          <p className="text-[12.5px] font-medium leading-[17px] text-midnight-600">{personLine(p, now)}</p>
        </div>
        {canAsk(p) && next && (
          <button type="button" disabled={busy} onClick={() => onAsk(p)} aria-label={`Ask ${p.name} to search ${next.name}`} className={SMALL}>
            Ask
          </button>
        )}
        {p.asked?.holds && (
          <button type="button" disabled={busy} onClick={() => onUnask(p)} aria-label={`Take back the ask to ${p.name}`} className={SMALL}>
            Take it back
          </button>
        )}
        <button type="button" onClick={() => setWriteTo(writing ? null : p.handle)} aria-label={`Write to ${p.name}`} aria-expanded={writing} className={ICON}>
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {writing && <WriteBox label={`Write to ${p.name}`} placeholder={`Write to ${p.name}`} busy={busy} onSend={(text) => desk.write(p.handle, text)} note={`${p.name} is shown it on ${petName}'s page.`} autoFocus />}
    </li>
  );
}

function TeamBody({ team, held, next, lines, desk, now, name, writeTo, setWriteTo, onAsk, onUnask, all, setAll, said, talkRef = null }) {
  const [earlier, setEarlier] = useState(false);
  const busy = Boolean(desk.busy);
  // Someone being written to is on the screen, wherever on the list they are.
  const shownRest = all ? team.others : team.others.filter((p) => p.handle === writeTo);
  const hidden = team.others.length - shownRest.length;
  const talk = earlier ? lines : lines.slice(0, TALK_SHOWN);
  return (
    <div className="flex flex-col gap-3">
      {(team.out.length > 0 || held) && (
        <div className="flex flex-col gap-2">
          <p className={EYEBROW}>Have an area now</p>
          <ul className="flex flex-col gap-2.5">
            {held && (
              <li className="flex items-center gap-2">
                <Avatar name="You" className="!bg-midnight-900 !text-white" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-5 text-midnight-900">You</p>
                  <p className="text-[12.5px] font-medium leading-[17px] text-midnight-600">{myLine(held, now)}</p>
                </div>
              </li>
            )}
            {team.out.map((p) => (
              <Person key={p.handle} p={p} now={now} next={next} desk={desk} writeTo={writeTo} setWriteTo={setWriteTo} onAsk={onAsk} onUnask={onUnask} petName={name} />
            ))}
          </ul>
        </div>
      )}
      {/* Asked, and the area still kept for them: always on the card, so an ask shows where it was made. */}
      {team.asked.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className={EYEBROW}>Asked</p>
          <ul className="flex flex-col gap-2.5">
            {team.asked.map((p) => (
              <Person key={p.handle} p={p} now={now} next={next} desk={desk} writeTo={writeTo} setWriteTo={setWriteTo} onAsk={onAsk} onUnask={onUnask} petName={name} />
            ))}
          </ul>
        </div>
      )}
      {shownRest.length > 0 && (
        <div className="flex flex-col gap-2">
          {all && <p className={EYEBROW}>No area now</p>}
          <ul className="flex flex-col gap-2.5">
            {shownRest.map((p) => (
              <Person key={p.handle} p={p} now={now} next={next} desk={desk} writeTo={writeTo} setWriteTo={setWriteTo} onAsk={onAsk} onUnask={onUnask} petName={name} />
            ))}
          </ul>
        </div>
      )}
      {hidden > 0 && (
        <button type="button" onClick={() => setAll(true)} className="flex min-h-[44px] items-center gap-2.5 text-left">
          <span className="flex" aria-hidden="true">
            {team.others
              .filter((p) => !shownRest.includes(p))
              .slice(0, 5)
              .map((p, i) => (
                <Avatar key={p.handle} name={p.name} small className={i ? '-ml-2' : ''} />
              ))}
          </span>
          {/* With nobody listed above, the card's first line has already said that nobody has an area. */}
          <span className="text-[13px] font-bold leading-[19px] text-midnight-800 underline underline-offset-2">
            {team.out.length > 0 || held || team.asked.length > 0 || shownRest.length > 0 ? `${hidden} more with no area now` : `See all ${hidden}`}
          </span>
        </button>
      )}
      {team.count === 0 && <p className={SOFT}>People join from the link to {name}&apos;s page. They are listed here once they do.</p>}
      {said && (
        <p role="status" className="flex items-start gap-1.5 text-[13px] font-semibold leading-[19px] text-emerald-800">
          <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={3} aria-hidden="true" />
          {said}
        </p>
      )}
      {desk.problem && (
        <p role="alert" className="text-[13px] font-semibold leading-[19px] text-red-700">
          {desk.problem}
        </p>
      )}

      <div ref={talkRef} className={`${ON_SCREEN} flex flex-col gap-2 border-t border-midnight-200 pt-3`}>
        <p className={EYEBROW}>Team talk</p>
        {talk.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {talk.map((m) => (
              <li key={m.id} className="text-[13px] leading-[19px] text-midnight-800">
                <span className="font-bold text-midnight-900">
                  {m.who}
                  {m.to ? ` to ${m.to}` : ''}:
                </span>{' '}
                <span className="break-words font-medium">{m.text}</span> <span className="whitespace-nowrap text-[12px] font-medium text-midnight-500">{m.when}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={SOFT}>Nobody has written yet.</p>
        )}
        {lines.length > TALK_SHOWN && (
          <button type="button" onClick={() => setEarlier((e) => !e)} aria-expanded={earlier} className="self-start text-[13px] font-bold leading-[19px] text-midnight-800 underline underline-offset-2">
            {earlier ? 'Show fewer' : 'Show earlier'}
          </button>
        )}
        {/* A word to everyone is the owner's update: it is on the pet's page, for anyone who opens it. Said under the box. */}
        <WriteBox label="Tell everyone helping" placeholder="Tell everyone helping" busy={busy} max={500} onSend={desk.tell} note={`Shown on ${name}'s page, to anyone who opens it.`} />
      </div>
    </div>
  );
}

/* ----------------------------------- The whole ----------------------------------- */

/**
 * `desk`: useSearchDesk's. `flow`: useAreaSearch's, for the areas, the one
 * to search next, the reader's own area and the team. `onShare`: the
 * page's own share. `updates`: what the owner has told everyone, from the
 * pet's page. `narrow`: a phone's sheet. `talk`: the page was opened from
 * the notice of a word (`?talk=1`: app/lib/searchHome.js).
 */
export default function OwnerDesk({ desk, flow, name, caseNumber, onShare, updates = null, narrow = false, talk = false }) {
  const now = useNow();
  const [at, setAt] = useState(0);
  const [picking, setPicking] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [stepOpen, setStepOpen] = useState(null);
  const [form, setForm] = useState(null);
  const [writeTo, setWriteTo] = useState(null);
  const [all, setAll] = useState(false);
  const [said, setSaid] = useState('');
  // A phone's two lines, each opening in place.
  const [guide, setGuide] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  // Opened from the notice of a word: the team is open, and what is brought onto the screen is what was written,
  // at the foot of the team, not the top of a long list of people. Closing the team ends it: opened again by
  // hand, the team is brought on from its top as it always is.
  const [toTalk, setToTalk] = useState(false);
  useEffect(() => {
    if (!talk) return;
    setGuide(false);
    setTeamOpen(true);
    setToTalk(true);
  }, [talk]);
  const closeTeam = () => {
    setTeamOpen(false);
    setToTalk(false);
  };
  const guideBox = useBrought(narrow && guide);
  const teamBox = useBrought(narrow && teamOpen && !toTalk);
  const talkBox = useBrought(toTalk && Boolean(flow.people) && (teamOpen || !narrow));

  const people = flow.people;
  const next = flow.next;
  const kinds = desk.plan?.kinds || null;
  const tasks = desk.plan?.tasks || null;
  const team = useMemo(() => teamOf(people || [], now), [people, now]);
  const steps = useMemo(() => (kinds ? planSteps(kinds, tasks || [], now) : []), [kinds, tasks, now]);
  // The pet was seen and that is news to them: it leads, with the way there.
  const seen = desk.seen;
  const news = useMemo(() => newsSighting(seen?.sightings || [], now), [seen, now]);
  // What the advice engine says first to someone going to their pet, word for word (the search screen's owner card has the same line).
  const siteAdvice = useMemo(() => (seen ? adviceFor({ petSpecies: seen.pet?.species, escapeScenario: seen.pet?.howOut, petDescription: seen.pet?.description, lastSeenAt: seen.lostAt }) : null), [seen]);
  const advice = (news && siteAdvice?.mistakes[0]?.full) || '';
  const tips = useMemo(
    () => deskTips({ name, next, areas: flow.areas, people, kinds, tasks, talk: desk.talk, news, advice, timeZone: seen?.timeZone, now }),
    [name, next, flow.areas, people, kinds, tasks, desk.talk, news, advice, seen, now]
  );
  const lines = useMemo(() => talkLines(desk.talk || [], now, updates || []), [desk.talk, now, updates]);
  const waiting = useMemo(() => unanswered(desk.talk || []).length, [desk.talk]);
  // What she said first may be done by now: the list is shorter, and she is on what is first.
  const tipAt = tips.length ? Math.min(at, tips.length - 1) : 0;
  const tip = tips[tipAt] || null;
  // "Has seen it" is said to the person who sent the sighting, so it is said once her sentence about it was on this
  // screen: in her card, or on a phone in her line of the sheet. Named with where it is drawn, so the look moves with it.
  const newsShown = Boolean(news && !news.ownerSeenAt && tip?.key === `seen-${news.id}`);
  const sawNews = desk.saw;
  const newsBox = useShown(newsShown ? `${news.id}:${narrow ? (guide ? 'card' : 'line') : 'wide'}` : '', () => sawNews(news.id));

  const askPerson = async (person, area) => {
    setSaid('');
    const result = await desk.ask(person.handle, area);
    if (result.ok) {
      setSaid(askedWords(person.name, area));
      setPicking(false);
    }
  };
  // The line that said the ask was made would be untrue once it is taken back.
  const unaskPerson = (person) => {
    setSaid('');
    return desk.unask(person.handle);
  };
  const run = async (act) => {
    setSaid('');
    // The link opens the way there by itself. Told once: opening it again tells nobody twice.
    if (act.do === 'go') return act.told ? undefined : desk.going(act.sighting);
    if (act.do === 'ask') return askPerson({ handle: act.handle, name: act.name }, act.area);
    if (act.do === 'pick') return setPicking((p) => !p);
    if (act.do === 'answer') {
      setWriteTo(act.handle);
      setTeamOpen(true);
      setGuide(false);
      // The team is under her card on a computer: it is brought to where the person is looking.
      return setTimeout(() => document.getElementById('rf-desk-team')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
    }
    if (act.do === 'checked') return desk.keep(act.task.id, 'checked');
    if (act.do === 'setup') {
      setPlanOpen(true);
      setStepOpen(act.kind);
      return setForm(act.kind);
    }
    if (act.do === 'share') return onShare?.();
    return undefined;
  };
  const nextTip = () => {
    setPicking(false);
    setAt((tipAt + 1) % Math.max(1, tips.length));
  };

  // The way to where the pet was seen, where that is what she says now.
  const way = tip?.acts.find((a) => a.do === 'go') || null;
  // An owner who comes from the email that says their pet was seen lands, on a phone, on a first screen that ends
  // at her line or above it: the tab bar lies over what Directions also does, which has to be read before it is
  // tapped, and a caution over the slide pushes the whole line under the bar. So while a sighting leads her line
  // and the page is as it opened, the line is brought clear of the bars: before the way there was taken and
  // after, when it says what was done and is still the way back to the route. Once its reader touches the
  // screen the page is theirs to move, and a sighting that arrives after that moves nothing under a thumb.
  const [still, setStill] = useState(true);
  useEffect(() => {
    const moved = () => setStill(false);
    TOUCHES.forEach((kind) => window.addEventListener(kind, moved, { capture: true, passive: true }));
    return () => TOUCHES.forEach((kind) => window.removeEventListener(kind, moved, true));
  }, []);
  const lineBox = useBrought(narrow && still && !guide && !teamOpen && !talk && flow.step === 'look' && Boolean(way), true);
  const tipPart = tip ? (
    <Tip tip={tip} team={team} busy={desk.busy} picking={picking} onAct={run} shown={newsShown ? newsBox : null} />
  ) : (
    <p role="status" className={SOFT}>
      Reading how the search stands.
    </p>
  );
  const planPart = desk.plan ? <PlanBody data={desk.plan} steps={steps} desk={desk} stepOpen={stepOpen} setStepOpen={setStepOpen} form={form} setForm={setForm} now={now} advice={siteAdvice} /> : null;
  const teamPart = people ? (
    <TeamBody team={team} held={flow.held} next={next} lines={lines} desk={desk} now={now} name={name} writeTo={writeTo} setWriteTo={setWriteTo} onAsk={(p) => askPerson(p, next)} onUnask={unaskPerson} all={all} setAll={setAll} said={said} talkRef={talkBox} />
  ) : (
    <p role="status" className={SOFT}>
      Reading who is on the search.
    </p>
  );
  const ask = <AskSarama caseNumber={caseNumber} name={name} inside className="border-t border-midnight-200 pt-3" />;

  if (narrow) {
    return (
      <div className="flex flex-col gap-2">
        {guide ? (
          <section ref={guideBox} aria-label="Sarama" className={`${ON_SCREEN} flex flex-col gap-3 rounded-2xl bg-midnight-50 p-3 ring-1 ring-midnight-200`}>
            <SaramaHead tip={tip} at={tipAt} count={tips.length} onNext={nextTip} onClose={() => setGuide(false)} />
            {tipPart}
            {desk.plan && (
              <div className="flex flex-col gap-1 border-t border-midnight-200 pt-1">
                <PlanLine data={desk.plan} steps={steps} open={planOpen} onToggle={() => setPlanOpen((o) => !o)} />
                {planOpen && <div id="rf-desk-plan">{planPart}</div>}
              </div>
            )}
            {ask}
          </section>
        ) : (
          <div ref={lineBox} className={`${ON_SCREEN} flex flex-col rounded-2xl bg-midnight-50 ring-1 ring-midnight-200`}>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setGuide(true)} aria-expanded={false} className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2.5 rounded-2xl py-1.5 pl-2 pr-2.5 text-left">
                <SaramaFace size={36} />
                <span ref={newsShown ? newsBox : null} className="min-w-0 flex-1 text-sm font-semibold leading-5 text-midnight-900">
                  {tip?.short || 'What I would do next'}
                </span>
                <ChevronRight className="h-[18px] w-[18px] shrink-0 text-midnight-500" aria-hidden="true" />
              </button>
              {/* The pet was seen: the way there is on her line itself, on a phone's first screen and one tap away,
                  as it was on the search screen's card. A link cannot sit inside a button, so it is beside it. */}
              {way && (
                <a href={way.href} target="_blank" rel="noopener noreferrer" onClick={() => run(way)} className="rf-key mr-2 h-10 shrink-0 px-3.5 text-sm">
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  {actLabel(way)}
                </a>
              )}
            </div>
            {/* What the way there also does, said where it is pressed. Everything else she would do is in her card. */}
            {way && tip.note && <p className={`${SOFT} pb-2.5 pl-[54px] pr-2.5`}>{tip.note}</p>}
          </div>
        )}
        {teamOpen ? (
          <section ref={teamBox} id="rf-desk-team" aria-label="Your team" className={`${ON_SCREEN} flex flex-col gap-3 rounded-2xl bg-white p-3 ring-1 ring-midnight-200`}>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="text-[17px] font-bold leading-6 text-midnight-900">Your team</h2>
                {people && <p className={SOFT}>{teamLine(team, Boolean(flow.held))}</p>}
              </div>
              <button type="button" onClick={closeTeam} aria-label="Close" className={ICON}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {teamPart}
          </section>
        ) : (
          <button type="button" onClick={() => setTeamOpen(true)} aria-expanded={false} className="flex min-h-[48px] w-full items-center gap-2.5 rounded-2xl bg-white py-1.5 pl-2.5 pr-2.5 text-left ring-1 ring-midnight-200">
            {team.count > 0 && (
              <span className="flex shrink-0" aria-hidden="true">
                {(team.out.length ? team.out : team.rest).slice(0, 2).map((p, i) => (
                  <Avatar key={p.handle} name={p.name} small className={i ? '-ml-2' : ''} />
                ))}
              </span>
            )}
            <span className="min-w-0 flex-1 text-sm font-semibold leading-5 text-midnight-900">{people ? teamShort(team, Boolean(flow.held)) : 'Your team'}</span>
            {waiting > 0 && (
              <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[13px] font-bold text-orange-700">
                <span className="h-2 w-2 rounded-full bg-orange-500" aria-hidden="true" />
                {waiting} new
              </span>
            )}
            <ChevronRight className="h-[18px] w-[18px] shrink-0 text-midnight-500" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <section aria-label="Sarama" className={`${CARD} flex flex-col gap-3`}>
        <SaramaHead tip={tip} at={tipAt} count={tips.length} onNext={nextTip} />
        {tipPart}
        {ask}
      </section>
      {desk.plan && (
        <section aria-label="The plan" className={`${CARD} flex flex-col gap-2 !py-2`}>
          <PlanLine data={desk.plan} steps={steps} open={planOpen} onToggle={() => setPlanOpen((o) => !o)} />
          {planOpen && (
            <div id="rf-desk-plan" className="pb-2">
              {planPart}
            </div>
          )}
        </section>
      )}
      <section id="rf-desk-team" aria-label="Your team" className={`${CARD} flex flex-col gap-3`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold leading-6 text-midnight-900">Your team</h2>
            {people && <p className={SOFT}>{teamLine(team, Boolean(flow.held))}</p>}
          </div>
          {/* The row of faces under this opens the whole list. Once it is open, this closes it. */}
          {all && team.others.length > 0 && (
            <button type="button" onClick={() => setAll(false)} className={SMALL}>
              Fewer
            </button>
          )}
        </div>
        {teamPart}
      </section>
    </>
  );
}
