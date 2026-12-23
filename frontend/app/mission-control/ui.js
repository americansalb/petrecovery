'use client';

/**
 * The few parts the search screen is made of. Founder, 2026-12-23, on a
 * screen that was a column of paragraphs: "Your definition of a mission
 * control is a shit ton of text ... Should feel like a video game. And
 * the information should be clear. It should be extremely intentional in
 * every moment."
 *
 * So a card is a title, one line and one yellow button. Everything else a
 * step has (the engine's words in full, what the owner entered, the
 * published finding) is one press away under "Why this", never on the
 * card by default. One yellow button on a screen; everything else is
 * quiet.
 */
import { useState } from 'react';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300 focus-visible:ring-offset-2 focus-visible:ring-offset-midnight-950';

/** A dark card that floats on the map. */
export function Panel({ children, className = '', as: Tag = 'section', ...rest }) {
  return (
    <Tag className={`mc-panel pointer-events-auto ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** The one main action of a moment: yellow, and it goes down when pressed. */
export function Main({ children, onClick, busy = false, disabled = false, href = null, type = 'button', wide = false }) {
  const look = `mc-press inline-flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-flash-300 px-6 text-[17px] font-extrabold text-midnight-950 hover:bg-flash-200 disabled:opacity-40 ${wide ? 'w-full' : ''} ${FOCUS}`;
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={look}>
        {children}
      </a>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={busy || disabled} className={look}>
      {busy ? 'One moment' : children}
    </button>
  );
}

/** Anything else a card offers. */
export function Plain({ children, onClick, busy = false, disabled = false, href = null, pressed = undefined, title = undefined }) {
  const look = `inline-flex h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-bold disabled:opacity-40 ${pressed ? 'bg-white text-midnight-950' : 'bg-white/10 text-white hover:bg-white/20'} ${FOCUS}`;
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={look} title={title}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={busy || disabled} aria-pressed={pressed} className={look} title={title}>
      {children}
    </button>
  );
}

/** A way out of a card that is not a button's worth: "Back", "Why this". */
export function Quiet({ children, onClick, expanded = undefined }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded} className={`h-[44px] shrink-0 whitespace-nowrap rounded px-1 text-[14px] font-semibold text-midnight-300 underline-offset-4 hover:text-white hover:underline ${FOCUS}`}>
      {children}
    </button>
  );
}

/** The small yellow word over a card's title: what this moment is. */
export function Label({ children, live = false }) {
  return (
    <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-flash-300">
      {live ? <span className="mc-live" aria-hidden="true" /> : null}
      {children}
    </p>
  );
}

/** A card's title. A long one, out of the advice engine, is set smaller so it stays a title. */
export function Title({ children }) {
  const long = String(children || '').length > 46;
  return <h2 className={`mt-2 font-extrabold tracking-tight text-white ${long ? 'text-[19px] leading-[25px]' : 'text-[28px] leading-[32px]'}`}>{children}</h2>;
}

/** The one line under a title. */
export function Line({ children }) {
  if (!children) return null;
  return <p className="mt-2 text-[15px] leading-[22px] text-midnight-300">{children}</p>;
}

/** What went wrong, in the route's own words. */
export function Wrong({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-3 rounded-xl bg-white px-3 py-2 text-[14px] font-semibold leading-[20px] text-midnight-950">
      {children}
    </p>
  );
}

/**
 * Where a person is on their list, along the top of the card: one mark to
 * a step, the ones done filled, the open one yellow. Each mark opens its
 * step and says its name on pointing at it.
 */
export function Pips({ done = [], todo = [], open = null, onOpen }) {
  if (done.length + todo.length < 2) return null;
  return (
    <ol className="mb-3 flex items-center gap-1" aria-label="Your steps">
      {done.map((s) => (
        <li key={s.id} title={`Done: ${s.title}`} className="h-1.5 min-w-0 flex-1 rounded-full bg-white/70" />
      ))}
      {todo.map((s) => (
        <li key={s.id} className="min-w-0 flex-1">
          <button type="button" title={s.title} aria-label={s.title} aria-current={s.id === open ? 'step' : undefined} onClick={() => onOpen(s.id)} className={`group flex h-4 min-h-0 w-full min-w-0 items-center rounded-full ${FOCUS}`}>
            <span className={`block h-1.5 w-full rounded-full ${s.id === open ? 'bg-flash-300' : 'bg-white/20 group-hover:bg-white/50'}`} />
          </button>
        </li>
      ))}
    </ol>
  );
}

/** The published finding behind a step: the count large, what was counted beside it, and the paper. */
export function Finding({ finding }) {
  if (!finding) return null;
  return (
    <div className="mt-4 flex items-start gap-3 rounded-2xl bg-white/[0.06] px-4 py-3">
      {finding.figure ? <p className="shrink-0 text-[22px] font-extrabold leading-[26px] tabular-nums text-flash-300">{finding.figure}</p> : null}
      <p className="text-[13px] leading-[19px] text-midnight-300">
        {finding.figure ? finding.counted : finding.text}{' '}
        <a href={finding.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-2">
          {finding.source}
        </a>
      </p>
    </div>
  );
}

/**
 * What a step has beyond its title and its line: what the owner entered
 * that bears on it, the engine's or the plan's own words in full, and the
 * finding. Shut until asked for.
 */
export function Why({ from = [], words = [], finding = null, fromTitle = 'From your report' }) {
  const lines = words.filter(Boolean);
  if (!from.length && !lines.length && !finding) return null;
  return (
    <div className="mt-4 border-t border-white/10 pt-1">
      {from.length ? (
        <div className="mt-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-midnight-400">{fromTitle}</p>
          {from.map((line, i) => (
            <p key={i} className="mt-1 text-[14px] leading-[21px] text-white">
              {line}
            </p>
          ))}
        </div>
      ) : null}
      {lines.map((line, i) => (
        <p key={i} className="mt-3 text-[14px] leading-[21px] text-midnight-300">
          {line}
        </p>
      ))}
      <Finding finding={finding} />
    </div>
  );
}

/** How long a card's line may run before it is cut to its first sentence: about two lines of the card. */
const LINE_MOST = 110;

/** The first sentence of some words, and what comes after it. */
export function firstSentence(text) {
  const all = String(text || '').trim();
  const first = (all.match(/^.*?[.!?](?=\s|$)/) || [all])[0];
  return { first, after: all.slice(first.length).trim() };
}

/**
 * The line a card shows under its title, and what is left for "Why this".
 * A step's own sentence from this search (`why`) is the line. Where it has
 * none, the first of its words is, if it is short enough to be one. A line
 * that would run to a paragraph is cut to its first sentence, and the rest
 * of it goes first under "Why this": nothing a step says is dropped.
 */
export function wordsOf(step) {
  const body = (step?.body || []).filter(Boolean);
  if (step?.why) {
    if (step.why.length <= LINE_MOST) return { line: step.why, rest: body };
    const { first, after } = firstSentence(step.why);
    return { line: first, rest: [after, ...body].filter(Boolean) };
  }
  if (body[0] && body[0].length <= 150) return { line: body[0], rest: body.slice(1) };
  return { line: '', rest: body };
}

/** A phone number as a person reads one: 512-978-0500. A number of another shape is shown as it is kept. */
function numberOf(href) {
  const kept = String(href || '').replace(/^tel:/, '');
  const digits = kept.replace(/\D/g, '');
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  if (digits.length === 11 && digits.startsWith('1')) return `1-${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
  return kept;
}

/**
 * Whether the first ready-made file of a step is its main action. Where a step is a list of numbers to call,
 * the calls are the step, and the button that finishes it is the main one.
 */
export const leadsWithGear = (gear = []) => gear.length > 0 && !gear.some((g) => g.type === 'call');

/** What the site already made for a step: files to print, words to copy, numbers to call, groups to open. */
export function Gear({ gear = [], main = false, children = null }) {
  const [copied, setCopied] = useState(null);
  if (!gear.length && !children) return null;
  const copy = async (item, i) => {
    try {
      await navigator.clipboard.writeText(item.text);
      setCopied(i);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopied(`no-${i}`);
    }
  };
  const calls = gear.filter((g) => g.type === 'call');
  const rest = gear.filter((g) => g.type !== 'call');
  const words = rest.filter((g) => g.type === 'copy');
  return (
    <div className="mt-4">
      {calls.length > 0 && (
        <ul className="mb-4 divide-y divide-white/10 rounded-2xl bg-white/[0.06]">
          {calls.map((item, i) => (
            <li key={i} className="flex items-center justify-between gap-3 px-4 text-[15px] leading-[22px]">
              <span className="min-w-0 truncate font-semibold text-white">{item.label.replace(/^Call /, '')}</span>
              <a href={item.href} className="inline-flex items-center whitespace-nowrap font-extrabold tabular-nums text-flash-300 underline-offset-2 hover:underline">
                {numberOf(item.href)}
              </a>
            </li>
          ))}
        </ul>
      )}
      {words.map((item, i) => (
        <p key={i} className="mb-4 max-h-[112px] select-all overflow-y-auto rounded-2xl bg-white/[0.06] px-4 py-3 text-[14px] leading-[21px] text-white">
          {item.text}
        </p>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        {calls.length || !main ? children : null}
        {rest.map((item, i) => {
          const first = main && i === 0 && !calls.length;
          if (item.type === 'copy') {
            const label = copied === i ? 'Copied' : copied === `no-${i}` ? 'Select the words above and copy them' : item.label;
            return first ? (
              <Main key={i} onClick={() => copy(item, i)}>
                {label}
              </Main>
            ) : (
              <Plain key={i} onClick={() => copy(item, i)}>
                {label}
              </Plain>
            );
          }
          return first ? (
            <Main key={i} href={item.href}>
              {item.label}
            </Main>
          ) : (
            <Plain key={i} href={item.href}>
              {item.label}
            </Plain>
          );
        })}
        {main && !calls.length ? children : null}
      </div>
    </div>
  );
}

/** A row of choices of which one is taken. */
export function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-[13px] font-bold text-midnight-300">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([key, words]) => (
          <Plain key={key} pressed={value === key} onClick={() => onChange(key)}>
            {words}
          </Plain>
        ))}
      </div>
    </fieldset>
  );
}

export const FIELD = `mt-2 block w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 text-[16px] text-white placeholder:text-midnight-400 focus:border-flash-300 focus:outline-none`;

/** A paw print, for the count of what a helper has done. */
export function Paw({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <ellipse cx="6" cy="10.5" rx="2.2" ry="2.9" />
      <ellipse cx="10" cy="6" rx="2.2" ry="2.9" />
      <ellipse cx="14.5" cy="6" rx="2.2" ry="2.9" />
      <ellipse cx="18.3" cy="10.5" rx="2.2" ry="2.9" />
      <path d="M12.2 11.4c-2.9 0-5.6 3.2-5.6 5.8 0 1.8 1.4 2.8 3 2.8 1.1 0 1.7-.5 2.6-.5s1.5.5 2.6.5c1.6 0 3-1 3-2.8 0-2.6-2.7-5.8-5.6-5.8z" />
    </svg>
  );
}
