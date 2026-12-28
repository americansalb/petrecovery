'use client';

/**
 * The controls of a Rescue Force's page and of a pet's page. The look is in
 * ./force.css (the depth, the light under the pointer, hover and press);
 * this file is their shapes.
 *
 * The main action of a search is not a button. It was four: a flat yellow
 * slab ("clip-art looking ... it should look more.. Interactive/futuristic",
 * founder, 2026-12-26), dark glass with a lit edge, the same lit harder ("a
 * little too highlighted. It's hard to read almost"), and solid yellow
 * again with depth ("now the clip art yellow thing is back ... Adding a
 * little highlight thing doesn't fix it"). Then, of every button drawn:
 * "you keep making the same types of buttons with different colors, and I
 * think you need to get out of that mindset of button" (2026-12-27). He
 * picked the slide on the canvas ("Rescue Force page redesign", "one page.
 * Nothing opens another screen") with "Build one page" on 2026-12-28.
 *
 *  - Slide: the main action of a search. A track and a thumb: sliding it
 *    across takes an area (teal), says it is searched (green) or sends a
 *    sighting (orange), the colour each has on the map. A tap or a key
 *    press runs the thumb across for someone who cannot drag.
 *  - Lit: a step's own confirmation, and a main action that is not a
 *    search (a phone number to call). White on a navy card; `tone` "ink"
 *    is navy, for a white card. None of the controls here is a yellow slab.
 *  - Ghost: the second action, with an edge in the color of what it
 *    reports (a sighting is orange, a found pet blue). `tint` "plain" is
 *    a quiet white edge, and with `size` "lg" a pill the slide's height:
 *    a pet's main action where there is nothing to slide for ("See the
 *    found dog", "Help search for Max" before its areas are known).
 *  - Key: an action on a white card.
 *  - Line: a quiet action.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronRight, Eye, Loader2, PawPrint } from 'lucide-react';

/** The pointer's place on the main button, kept on the button so its light can follow. */
function track(e) {
  const el = e.currentTarget;
  const box = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${((e.clientX - box.left) / box.width) * 100}%`);
  el.style.setProperty('--my', `${((e.clientY - box.top) / box.height) * 100}%`);
}
function untrack(e) {
  e.currentTarget.style.removeProperty('--mx');
  e.currentTarget.style.removeProperty('--my');
}

const SLIDE_MARK = { paw: PawPrint, eye: Eye };
const SLIDE_SIZE = { md: 'is-md', sm: 'is-sm' };
/** How far across the thumb has to be let go for the slide to count, as a share of the track. */
const SLIDE_FAR = 0.6;
/** A pointer that has moved this many pixels is sliding, not tapping. */
const SLIDE_SLOP = 6;
/** How long the thumb takes to cross on a tap, in ms (force.css moves it; this waits for it). */
const SLIDE_GLIDE_MS = 380;
/** A thing that takes longer than this shows that it is working. */
const SLIDE_SLOW_MS = 900;
const plain = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
const lessMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The main action of a search: a track and a thumb.
 *
 * `idle` is what the track says ("Slide to search the north side"), and it
 * is the control's name to a screen reader too. `onDone` does the thing and
 * may take a moment: the thumb stays across with the track filled while it
 * does. It answers `true` when the thing is done and the slide should stay
 * done, saying `done`; anything else and the thumb goes back, so an area
 * that could not be taken never reads as taken. The caller says why beside
 * it.
 *
 * Sliding is one way to work it. A tap, a click, Enter and Space run the
 * thumb across too, so nobody is stopped by a gesture they cannot make.
 * With `href` it is a link: a click with a key held, or the middle button,
 * opens that address as any link does.
 *
 * `busy`: the thing is being done and this slide did not start it (the
 * same action on another part of the page). `complete`: it is done.
 */
export function Slide({ idle, done = '', tone = 'teal', dark = true, mark = 'paw', size = 'lg', onDone = null, href = null, disabled = false, busy = false, complete = false, className = '', ...rest }) {
  const el = useRef(null);
  const drag = useRef(null);
  const skipUntil = useRef(0);
  const alive = useRef(true);
  const [phase, setPhase] = useState('idle'); // idle | going | done
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const state = complete ? 'done' : busy && phase === 'idle' ? 'going' : phase;
  const off = disabled || state !== 'idle';
  useEffect(() => {
    if (state !== 'going') {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), SLIDE_SLOW_MS);
    return () => clearTimeout(timer);
  }, [state]);

  // `glide`: a tap or a key, where the thumb has the whole track to cross first. A thumb that was dragged is there.
  const go = async (glide) => {
    if (off) return;
    setPhase('going');
    if (glide && !lessMotion()) await wait(SLIDE_GLIDE_MS);
    let ok = false;
    try {
      ok = await onDone?.();
    } catch {
      ok = false;
    }
    if (alive.current) setPhase(ok === true ? 'done' : 'idle');
  };
  const letGo = () => {
    drag.current = null;
    el.current?.classList.remove('is-held');
    el.current?.style.removeProperty('--x');
  };
  const down = (e) => {
    if (off || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const box = el.current.getBoundingClientRect();
    drag.current = { id: e.pointerId, from: e.clientX, room: Math.max(0, box.width - box.height), x: 0, moved: false };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.from) < SLIDE_SLOP) return;
    if (!d.moved) {
      d.moved = true;
      el.current.classList.add('is-held');
      try {
        el.current.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that has already gone: the slide ends when it is let go.
      }
    }
    d.x = Math.min(d.room, Math.max(0, e.clientX - d.from));
    el.current.style.setProperty('--x', `${d.x}px`);
  };
  const up = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    letGo();
    // A tap: the click that follows runs the thumb across.
    if (!d.moved) return;
    // A slide: the click a browser may send after it is not a second go.
    skipUntil.current = Date.now() + 400;
    if (d.room > 0 && d.x >= d.room * SLIDE_FAR) go(false);
  };
  const click = (e) => {
    if (Date.now() < skipUntil.current) {
      e.preventDefault();
      return;
    }
    // A link with a key held, or the middle button: its own address, in a new tab, as any link.
    if (href && !plain(e)) return;
    e.preventDefault();
    go(true);
  };
  // Space works a button and does nothing on a link. The slide is one control whichever it is drawn as.
  const key = (e) => {
    if (!href || e.key !== ' ') return;
    e.preventDefault();
    go(true);
  };

  const Mark = SLIDE_MARK[mark] || PawPrint;
  const shared = {
    ref: el,
    className: `rf-slide ${dark ? 'is-dark' : 'is-light'} is-${tone} ${SLIDE_SIZE[size] || ''} ${state !== 'idle' ? 'is-gone' : ''} ${disabled ? 'is-off' : ''} ${className}`,
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: letGo,
    onClick: click,
    onKeyDown: key,
    draggable: false,
    ...rest,
  };
  const inner = (
    <>
      <span className="rf-slide-fill" aria-hidden="true" />
      {state === 'done' ? (
        <span className="rf-slide-words is-done">
          <span>{done || idle}</span>
        </span>
      ) : (
        <span className="rf-slide-words">
          <span className={state === 'idle' && !disabled ? 'rf-slide-shimmer' : ''}>{idle}</span>
        </span>
      )}
      {state === 'idle' && !disabled && (
        <span className="rf-slide-chev" aria-hidden="true">
          <ChevronRight size={16} strokeWidth={2.6} />
          <ChevronRight size={16} strokeWidth={2.6} />
          <ChevronRight size={16} strokeWidth={2.6} />
        </span>
      )}
      <span className="rf-slide-thumb" aria-hidden="true">
        <span className="rf-slide-knob">
          {state === 'done' ? <Check strokeWidth={3} /> : state === 'going' && slow ? <Loader2 strokeWidth={2.6} className="animate-spin" /> : <Mark strokeWidth={2.2} />}
        </span>
      </span>
    </>
  );
  if (href) {
    return (
      <Link href={href} prefetch={false} aria-disabled={off || undefined} {...shared}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" disabled={disabled} aria-busy={state === 'going' || undefined} {...shared}>
      {inner}
    </button>
  );
}

const LIT = {
  lg: 'h-[54px] rounded-[14px] px-[18px] text-[17px]',
  md: 'h-[52px] rounded-[14px] px-[18px] text-base',
  sm: 'h-10 min-h-0 rounded-xl px-4 text-sm',
};

export function Lit({ href, onClick, children, size = 'lg', icon = null, disabled = false, className = '', align = 'center', tone = 'pale', ...rest }) {
  const inner = (
    <>
      {icon}
      {children}
    </>
  );
  const shared = {
    className: `rf-beam ${tone === 'ink' ? 'is-ink' : ''} ${LIT[size] || LIT.lg} ${align === 'start' ? '!justify-start' : ''} ${className}`,
    onMouseMove: track,
    onMouseLeave: untrack,
    ...rest,
  };
  if (href) {
    // `onClick` with `href`: a link that a plain click may handle in place (a pet opening inside the force's page).
    return (
      <Link href={href} prefetch={false} onClick={onClick} {...shared}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} {...shared}>
      {inner}
    </button>
  );
}

export function Ghost({ href, onClick, children, tint = 'seen', dark = true, icon = null, size = 'md', className = '', ...rest }) {
  // `lg`: a pill the height of the slide, for a pet's main action where there is no area to slide for.
  const cls = `rf-ghost is-${tint} ${dark ? 'is-dark' : 'is-light'} ${size === 'lg' ? 'is-pill h-12 px-5' : 'h-11 px-4'} text-[15px] ${className}`;
  if (href) {
    // `onClick` with `href`, as on Lit: a link that a plain click may handle in place.
    return (
      <Link href={href} prefetch={false} onClick={onClick} className={cls} {...rest}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function Key({ onClick, children, cap = <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />, disabled = false, className = '', ...rest }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`rf-key h-11 text-[15px] ${cap ? 'pl-[18px] pr-2' : 'px-[18px]'} ${className}`} {...rest}>
      {children}
      {cap && <span className="rf-key-cap rf-go">{cap}</span>}
    </button>
  );
}

export function Line({ href, onClick, children, strong = false, icon = null, disabled = false, className = '', ...rest }) {
  const cls = `rf-line h-11 px-4 text-[15px] ${strong ? 'border-2 border-midnight-900' : 'border border-midnight-300'} ${className}`;
  if (href) {
    // `onClick` with `href`, as on Lit and Ghost: a link that a plain click may handle in place.
    return (
      <Link href={href} prefetch={false} onClick={onClick} className={cls} {...rest}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls} {...rest}>
      {icon}
      {children}
    </button>
  );
}
