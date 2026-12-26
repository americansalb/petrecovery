'use client';

import { useEffect } from 'react';

// Type size, and the line height where the last resort is tighter lines
// than the writing system would like.
const STEPS = [[24], [22], [20], [18], [17], [16], [15], [15, 1.8], [14, 1.75]];

/**
 * The biggest type a clue fits its box in, on a phone.
 *
 * A round is one sentence or six, in alphabets of very different widths,
 * and the box is what is left after the players and a map big enough to
 * pin on. Type chosen by counting characters cut the last line of a long
 * one off. This tries each size and keeps the first that fits; only a
 * passage too long for the smallest scrolls.
 *
 * The size goes on the box as --clue-size, which match.css uses on a
 * narrow screen only.
 */
export function useFitClue(ref, text) {
  useEffect(() => {
    const box = ref.current;
    if (!box || !text) return undefined;
    let live = true;
    const fit = () => {
      if (!live) return;
      const sample = box.querySelector('.wg-script-sample');
      const natural = sample?.style.lineHeight || '1.6';
      for (const [size, line] of STEPS) {
        box.style.setProperty('--clue-size', `${size}px`);
        box.style.setProperty('--clue-line', line ? String(Math.min(line, Number(natural) || line)) : natural);
        if (box.scrollHeight <= box.clientHeight + 1) break;
      }
    };
    fit();
    document.fonts?.ready?.then(fit).catch(() => {});
    window.addEventListener('resize', fit);
    return () => {
      live = false;
      window.removeEventListener('resize', fit);
    };
  }, [ref, text]);
}
