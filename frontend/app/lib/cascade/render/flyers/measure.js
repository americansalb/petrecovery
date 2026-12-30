/**
 * How wide words are on a flyer, from the font files, and the largest size
 * at which they fit. Pure, so the PDFs, the share pictures and the preview
 * in the report form all break and size every line the same way.
 *
 * Founder, 2026-11-13, holding a flyer whose email ran across the QR code:
 * "do I need to individually inspect every PDF this should not even be
 * possible". A phone number, an email or a link is one word: it cannot wrap
 * and must not be cut, so its size has no floor (`whole`). Every width here
 * comes from the font files and __tests__/lib/flyer-fit.test.js holds it to
 * them.
 */

/** Anton's letter widths, thousandths of an em, from the space to the tilde. */
const ANTON_W = [
  234, 229, 429, 546, 462, 1057, 520, 214, 291, 291, 452, 355, 236, 311, 229, 405, 494, 331, 494, 494, 494, 494, 494, 494, 494, 494, 242, 245, 321, 311, 321, 492,
  864, 485, 479, 474, 493, 412, 399, 485, 499, 227, 466, 472, 397, 746, 498, 486, 472, 494, 477, 461, 396, 474, 469, 712, 484, 446, 410, 318, 405, 318, 474, 365,
  317, 483, 501, 491, 498, 488, 280, 504, 505, 243, 263, 491, 248, 758, 499, 497, 501, 498, 347, 475, 305, 499, 461, 696, 459, 461, 386, 340, 216, 340, 493,
];
/** Inter's: for each letter the wider of Bold and Medium, the two weights used. A space and a quote are wider in Medium. */
const INTER_W = [
  267, 325, 495, 650, 655, 994, 675, 313, 410, 410, 565, 680, 304, 469, 304, 390, 689, 490, 630, 660, 678, 645, 661, 595, 661, 661, 304, 316, 680, 680, 680, 563,
  1031, 748, 661, 753, 728, 613, 590, 761, 747, 281, 576, 690, 568, 915, 757, 782, 648, 783, 657, 655, 669, 741, 748, 1036, 715, 725, 667, 410, 390, 410, 488, 477,
  498, 581, 636, 588, 636, 598, 386, 634, 625, 273, 273, 582, 273, 912, 622, 614, 633, 633, 409, 562, 389, 622, 586, 851, 574, 586, 572, 441, 374, 441, 680,
];

/** The height of a capital, in ems, and of one with an accent over it. */
export const CAP = { Anton: 0.859, Inter: 0.727 };
export const ACCENT = 1.11;

const em = (table) => (text) => {
  let thousandths = 0;
  for (const ch of String(text || '')) {
    let code = ch.codePointAt(0);
    // An accented letter is as wide as its letter. Anything else outside the table is counted as a full em.
    if (code > 126) code = ch.normalize('NFD').codePointAt(0);
    thousandths += code >= 32 && code <= 126 ? table[code - 32] : 1000;
  }
  return (thousandths / 1000) * 1.012;
};
const EM = { Anton: em(ANTON_W), Inter: em(INTER_W) };

/** The poster face has Latin letters. A name in another script is set in Inter, which has Greek and Cyrillic. */
const IN_ANTON = /^[\u0020-\u007e\u00a0-\u017f\u1ea0-\u1ef9\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]*$/;
export const faceFor = (text) => (IN_ANTON.test(String(text || '')) ? 'Anton' : 'Inter');

/** Words as the poster face sets them: capitals. */
export const loud = (text) => String(text || '').trim().replace(/\s+/g, ' ').toUpperCase();

/** The width of `text` at `size`. */
export const widthOf = (text, size, face = 'Inter') => EM[face](text) * size;

/** The largest size, up to `max`, at which `text` fits `maxW` on one line. No smallest size. */
export const whole = (text, maxW, max, face = 'Inter') => Math.min(max, maxW / (EM[face](text) || 1));

/** `text` broken at its spaces into lines no wider than `maxW` at `size`; null when a single word is wider. */
export function breakLines(text, size, maxW, face = 'Inter') {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (widthOf(word, size, face) > maxW) return null;
    const next = line ? `${line} ${word}` : word;
    if (line && widthOf(next, size, face) > maxW) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/**
 * The largest type, from `max` down to `min`, at which `text` fits a box:
 * { size, lines, h }. `lead` is the line height. What does not fit at the
 * smallest size loses whole sentences from its end, then words, so nothing
 * ever runs out of its box. A single word too wide for the box is made
 * smaller, never broken.
 */
export function fitText(text, { maxW, maxH = Infinity, max, min = max * 0.5, lead = 1.3, maxLines = Infinity, face = 'Inter' }) {
  const words = String(text || '').trim();
  if (!words || !(maxW > 0) || !(maxH > 0)) return { size: 0, lines: [], h: 0 };
  const step = Math.max(0.25, max / 80);
  const holds = (lines, size) => lines && lines.length <= maxLines && lines.length * size * lead <= maxH + 0.01;
  for (let size = max; size >= min - 1e-6; size -= step) {
    const lines = breakLines(words, size, maxW, face);
    if (holds(lines, size)) return { size, lines, h: lines.length * size * lead };
  }
  const longest = words.split(/\s+/).reduce((a, b) => (EM[face](a) > EM[face](b) ? a : b), '');
  const size = Math.min(min, whole(longest, maxW, min, face), maxH / lead);
  const parts = words.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [words];
  for (let n = parts.length; n > 0; n -= 1) {
    const lines = breakLines(parts.slice(0, n).join(' '), size, maxW, face);
    if (holds(lines, size)) return { size, lines, h: lines.length * size * lead };
  }
  const room = Math.max(1, Math.min(maxLines, Math.floor(maxH / (size * lead))));
  const all = breakLines(words, size, maxW, face).slice(0, room);
  let last = all[room - 1] || '';
  while (last.includes(' ') && widthOf(`${last}...`, size, face) > maxW) last = last.slice(0, last.lastIndexOf(' '));
  all[room - 1] = widthOf(`${last}...`, size, face) <= maxW ? `${last.replace(/[,;:]$/, '')}...` : last;
  return { size, lines: all, h: all.length * size * lead };
}
