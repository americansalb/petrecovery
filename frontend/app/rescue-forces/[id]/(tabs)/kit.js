'use client';

/**
 * The buttons of a Rescue Force's page: light on dark glass. The look is
 * in ./force.css (the lit edge, the moving light, hover and press); this
 * file is their shapes. Founder, 2026-12-26, on the flat yellow button:
 * "clip-art looking ... it should look more.. Interactive/futuristic", and
 * on this one: "I like the button but make it more highlighted".
 *
 *  - Lit: the main action. One on a card.
 *  - Ghost: the second action, with an edge in the color of what it
 *    reports (a sighting is orange, a found pet blue).
 *  - Key: an action on a white card.
 *  - Line: a quiet action.
 */

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/** The pointer's place on a lit button, kept on the button so its light can follow. */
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
  lg: { box: 'h-[54px] rounded-[14px]', body: 'rounded-[11.5px] px-4 text-[17px]', cap: 32, right: 8 },
  md: { box: 'h-[52px] rounded-[14px]', body: 'rounded-[11.5px] px-4 text-base', cap: 28, right: 9 },
  sm: { box: 'is-small h-10 min-h-0 rounded-xl', body: 'rounded-[9.5px] px-4 text-sm', cap: 0, right: 0 },
};

export function Lit({ href, onClick, children, size = 'lg', arrow = true, icon = null, disabled = false, className = '', align = 'center', ...rest }) {
  const s = LIT[size] || LIT.lg;
  const inner = (
    <span className={`${s.body} ${align === 'start' ? '!justify-start' : ''}`}>
      {icon}
      {children}
      {arrow && s.cap > 0 && (
        <span className="rf-cap rf-go" style={{ right: s.right, width: s.cap, height: s.cap, marginTop: -s.cap / 2 }} aria-hidden="true">
          <ArrowRight style={{ width: s.cap * 0.55, height: s.cap * 0.55 }} strokeWidth={2.8} />
        </span>
      )}
    </span>
  );
  const shared = { className: `rf-beam ${s.box} ${className}`, onMouseMove: track, onMouseLeave: untrack, ...rest };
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
    return (
      <Link href={href} prefetch={false} className={cls}>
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
    return (
      <Link href={href} prefetch={false} className={cls} {...rest}>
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
