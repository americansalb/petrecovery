'use client';

/**
 * The one audio element Listen plays through.
 *
 * A browser will not start sound on its own, and an iPhone gives that
 * permission to the element that was tapped rather than to the page. So
 * every round plays through the same element: the first Play press
 * unlocks it, and from then on a new round can start by itself, which in
 * a room is what gives four players the same sentence at the same time.
 */

let element = null;
let allowed = false;

export function clipElement() {
  if (!element && typeof Audio !== 'undefined') {
    element = new Audio();
    element.preload = 'auto';
  }
  return element;
}

// A thousandth of a second of silence. Played inside the press when the voice
// has not arrived yet, so the permission the press gives is not lost
// while waiting for it. A blob and not a data: address, which the
// site's content security policy does not let sound come from.
const SILENCE = 'UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';

export function unlockSound() {
  const audio = clipElement();
  if (!audio || allowed) return;
  const bytes = Uint8Array.from(atob(SILENCE), (char) => char.charCodeAt(0));
  audio.src = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  Promise.resolve(audio.play()).catch(() => {});
}

/** Has a player pressed Play on this page yet? */
export function soundAllowed() {
  return allowed;
}

export function allowSound(value = true) {
  allowed = value;
}
