'use client';

/**
 * The few parts every card of the search screen is made of. One main
 * button on a screen (yellow), everything else quiet. Founder, 2026-12-23:
 * "It has so many buttons and colors and things like that. I don't even
 * know where the fuck to look."
 */
import { useState } from 'react';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-midnight-900 focus-visible:ring-offset-2';

/** The one main action of a card. */
export function Main({ children, onClick, busy = false, disabled = false, href = null, type = 'button' }) {
  const look = `inline-flex min-h-[48px] items-center justify-center rounded-lg bg-flash-300 px-5 text-[16px] font-bold text-midnight-900 hover:bg-flash-400 disabled:opacity-50 ${FOCUS}`;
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
export function Plain({ children, onClick, busy = false, disabled = false, href = null, pressed = undefined }) {
  const look = `inline-flex min-h-[44px] items-center justify-center rounded-lg border px-4 text-[15px] font-semibold disabled:opacity-50 ${pressed ? 'border-midnight-900 bg-midnight-900 text-white' : 'border-midnight-300 bg-white text-midnight-900 hover:border-midnight-500'} ${FOCUS}`;
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={look}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={busy || disabled} aria-pressed={pressed} className={look}>
      {children}
    </button>
  );
}

/** A way out of a card that is not a button's worth: "Not now", "Back". */
export function Quiet({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-[44px] rounded px-1 text-[15px] font-semibold text-midnight-600 underline underline-offset-4 hover:text-midnight-900 ${FOCUS}`}>
      {children}
    </button>
  );
}

/** What went wrong, in the route's own words. */
export function Wrong({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-3 rounded-lg border border-midnight-900 bg-white px-3 py-2 text-[15px] font-semibold leading-[22px] text-midnight-900">
      {children}
    </p>
  );
}

/** Long words out of the advice engine: the first lines, and the rest for whoever wants it. */
export function Words({ lines = [] }) {
  const [open, setOpen] = useState(false);
  const text = lines.filter(Boolean);
  if (!text.length) return null;
  const long = text.join(' ').length > 260;
  return (
    <div className="mt-3">
      <div className={open || !long ? '' : 'line-clamp-3'}>
        {text.map((line, i) => (
          <p key={i} className={`text-[15px] leading-[23px] text-midnight-700 ${i ? 'mt-2' : ''}`}>
            {line}
          </p>
        ))}
      </div>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className={`mt-1 text-[14px] font-semibold text-midnight-900 underline underline-offset-4 ${FOCUS}`}>
          {open ? 'Show less' : 'Read all of it'}
        </button>
      )}
    </div>
  );
}

/** The published finding behind a step, as the study counted it, with its source. */
export function Finding({ finding }) {
  if (!finding) return null;
  return (
    <p className="mt-4 border-l-2 border-midnight-300 pl-3 text-[14px] leading-[21px] text-midnight-600">
      {finding.text}{' '}
      <a href={finding.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-midnight-800 underline underline-offset-2">
        {finding.source}
      </a>
    </p>
  );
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
  return (
    <div className="mt-4">
      {calls.length > 0 && (
        <ul className="mb-3 divide-y divide-midnight-200 rounded-lg border border-midnight-200">
          {calls.map((item, i) => (
            <li key={i} className="flex items-center justify-between gap-3 px-3 py-1 text-[15px] leading-[22px]">
              <span className="font-semibold text-midnight-900">
                {item.label.replace(/^Call /, '')}
                {item.detail ? <span className="font-normal text-midnight-500"> · {item.detail}</span> : null}
              </span>
              <a href={item.href} className="whitespace-nowrap font-bold tabular-nums text-midnight-900 underline underline-offset-2">
                {numberOf(item.href)}
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {calls.length ? children : null}
        {rest.map((item, i) => {
          const first = main && i === 0 && !calls.length;
          if (item.type === 'copy') {
            const label = copied === i ? 'Copied' : copied === `no-${i}` ? 'Select the words below and copy them' : item.label;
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
        {calls.length ? null : children}
      </div>
      {rest
        .filter((g) => g.type === 'copy')
        .map((item, i) => (
          <p key={i} className="mt-3 select-all rounded-lg bg-midnight-50 px-3 py-2 text-[14px] leading-[21px] text-midnight-700">
            {item.text}
          </p>
        ))}
    </div>
  );
}

/** The rows under the card: what comes after the step that is open. */
export function Rows({ title, rows = [], onOpen, numbered = 0, first = 0 }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const shown = first && !all ? rows.slice(0, first) : rows;
  const more = rows.length - shown.length;
  return (
    <section className="mt-8">
      <h2 className="text-[13px] font-bold uppercase tracking-wide text-midnight-500">{title}</h2>
      <ol className="mt-2 divide-y divide-midnight-200 border-y border-midnight-200">
        {shown.map((row, i) => (
          <li key={row.id}>
            <button type="button" onClick={() => onOpen(row.id)} className={`flex min-h-[48px] w-full items-center gap-3 py-2 text-left hover:bg-midnight-50 ${FOCUS}`}>
              {numbered ? <span className="w-6 shrink-0 text-right text-[15px] font-bold tabular-nums text-midnight-400">{numbered + i}</span> : null}
              <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-midnight-900">{row.title}</span>
              {row.note ? <span className="shrink-0 text-[13px] text-midnight-500">{row.note}</span> : null}
            </button>
          </li>
        ))}
      </ol>
      {more > 0 ? (
        <button type="button" onClick={() => setAll(true)} className={`mt-2 min-h-[44px] text-[14px] font-semibold text-midnight-700 underline underline-offset-4 hover:text-midnight-900 ${FOCUS}`}>
          Show {more} more
        </button>
      ) : null}
    </section>
  );
}
