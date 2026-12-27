'use client';

/**
 * The buttons of a Rescue Force's page. The look is in ./force.css (the
 * depth, the light under the pointer, hover and press); this file is their
 * shapes.
 *
 * The main button has been three things. A flat yellow slab: "clip-art
 * looking ... it should look more.. Interactive/futuristic" (founder,
 * 2026-12-26). Dark glass with a lit edge, then lit harder at his word,
 * and then: "a little too highlighted. It's hard to read almost. I like
 * the tracking of the mouse and all that", "the arrow still looks like
 * clip art" (2026-12-27). So it is solid again with depth to it, the
 * words plain on it, a light that follows the pointer, and no arrow.
 *
 *  - Lit: the main action. One on a card. Yellow on a navy card; `tone`
 *    "ink" is navy, for a white card.
 *  - Ghost: the second action, with an edge in the color of what it
 *    reports (a sighting is orange, a found pet blue).
 *  - Key: an action on a white card.
 *  - Line: a quiet action.
 */

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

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

const LIT = {
  lg: 'h-[54px] rounded-[14px] px-[18px] text-[17px]',
  md: 'h-[52px] rounded-[14px] px-[18px] text-base',
  sm: 'h-10 min-h-0 rounded-xl px-4 text-sm',
};

export function Lit({ href, onClick, children, size = 'lg', icon = null, disabled = false, className = '', align = 'center', tone = 'sun', ...rest }) {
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

export function Ghost({ href, onClick, children, tint = 'seen', dark = true, icon = null, className = '' }) {
  const cls = `rf-ghost is-${tint} ${dark ? 'is-dark' : 'is-light'} h-11 px-4 text-[15px] ${className}`;
  if (href) {
    // `onClick` with `href`, as on Lit: a link that a plain click may handle in place.
    return (
      <Link href={href} prefetch={false} onClick={onClick} className={cls}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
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
