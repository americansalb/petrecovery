/**
 * Every flyer and share picture, laid out once. Pure: a report's words go
 * in, a list of boxes comes out, and three small painters draw the boxes:
 * the PDFs (./Flyer.jsx), the pictures (../social/index.js) and the preview
 * in the report form (app/components/report/FlyerPreview.js). So what an
 * owner is shown is what is printed.
 *
 * Founder, 2026-12-30: "the flyers need much improvement they are TERRIBLE
 * need total redisn", "pet photo is tiny af especially in previews", "the
 * link preview is terrible", "what about address?". He was shown the set
 * with the head yellow and with it midnight, and said "i like both idk..
 * Maube yellow background". Both are one line: COLORS below.
 *
 * Each sheet does one job.
 *   letter  goes on a pole: LOST DOG, the pet, the street, the number, and
 *           tabs to tear off with the number on them.
 *   poster  is read from a car: the same with nothing small on it.
 *   half    is handed over at a door: also what to do, and a small map.
 *   og      is a link in a chat: the pet's face and two words.
 *   square, story  are posted: the pet, the street, the number.
 *
 * The photo is always the largest thing, nothing is drawn over it, and the
 * street is named without a house number, which is often the owner's home.
 *
 * (Not called layout.js: Next takes a file of that name under app/ for a
 * page's layout, and the production build fails.)
 *
 * A box is { kind, x, y, w, h, ... }. A text is one line: { t, face, bold,
 * size, fill, anchor, x, y } with y its baseline, and `turn` for a line that
 * reads upward. `role` names the ones a test looks for.
 */
import { ACCENT, CAP, faceFor, fitText, loud, whole, widthOf } from './measure';

export const NAVY = '#0f172a';
export const YELLOW = '#facc15';
export const WHITE = '#ffffff';
const SOFT = '#334155';

/** The head and the number's band. To turn the set round, swap the two pairs. */
export const COLORS = {
  head: { bg: YELLOW, ink: NAVY },
  call: { bg: NAVY, ink: YELLOW, soft: WHITE },
};

export const SHEETS = {
  letter: { w: 612, h: 792 },
  poster: { w: 792, h: 1224 },
  half: { w: 612, h: 792 },
  og: { w: 1200, h: 630 },
  square: { w: 1080, h: 1080 },
  story: { w: 1080, h: 1920 },
};

const sheet = (name) => {
  const boxes = [];
  const add = (b) => (boxes.push(b), b);
  return {
    ...SHEETS[name],
    name,
    boxes,
    rect: (x, y, w, h, fill) => add({ kind: 'rect', x, y, w, h, fill }),
    photo: (x, y, w, h, more = {}) => add({ kind: 'photo', x, y, w, h, ...more }),
    qr: (x, y, s) => add({ kind: 'qr', x, y, w: s, h: s }),
    map: (x, y, w, h) => add({ kind: 'map', x, y, w, h }),
    dash: (x, y, w, h) => add({ kind: 'dash', x, y, w, h }),
    text: (t, more) => t && add({ kind: 'text', t, face: 'Inter', bold: true, anchor: 'start', fill: NAVY, ...more }),
  };
};

/** A capital with an accent is taller: the band has to hold that too. */
const accented = (words) => /\p{M}/u.test(words.normalize('NFD'));

/** One loud line in the middle of a band. */
function shout(s, t, x, y, w, h, { pad = 0, fill = NAVY, max = Infinity, anchor = 'middle', role, base } = {}) {
  const words = loud(t);
  const face = faceFor(words);
  const tall = accented(words) ? ACCENT : CAP[face] * 1.06;
  const size = whole(words, w - pad * 2, Math.min(max, h / tall), face);
  const middle = base ?? y + h / 2 + (CAP[face] * size) / 2 + (tall === ACCENT ? ((ACCENT - CAP[face]) * size) / 2 : 0);
  s.text(words, { face, size, fill, anchor, x: anchor === 'middle' ? x + w / 2 : anchor === 'end' ? x + w - pad : x + pad, y: middle, maxW: w - pad * 2, role });
  return size;
}

/** Lines of text from `y` down. Gives the height they took. */
function lines(s, fit, x, y, { face = 'Inter', bold = true, fill = NAVY, lead = 1.3, maxW, role } = {}) {
  fit.lines.forEach((t, i) => s.text(t, { face, bold, size: fit.size, fill, x, y: y + fit.size * (lead * i + (lead - CAP[face]) / 2 + CAP[face]), maxW, role }));
  return fit.h;
}

/** Loud lines, set close: a name of one word or of six. Gives the height they took. */
function name(s, t, x, y, { maxW, maxH, max, maxLines = 3, fill = NAVY }) {
  const words = loud(t);
  if (!words) return 0;
  const face = faceFor(words);
  const lead = accented(words) ? 1.2 : 1.04;
  const fit = fitText(words, { maxW, maxH, max, min: max * 0.2, lead, maxLines, face });
  fit.lines.forEach((line, i) => s.text(line, { face, size: fit.size, fill, x, y: y + fit.size * (lead * i + (lead - CAP[face]) / 2 + CAP[face]), maxW, role: 'name' }));
  return fit.h;
}

/** A filled label: the reward, or that the pet needs medication. */
function tag(s, t, x, y, room, h, { bg = YELLOW, ink = NAVY, role } = {}) {
  // As wide as its words want, up to its room.
  const words = loud(t);
  const w = Math.min(room, widthOf(words, h * 0.72, faceFor(words)) + h * 0.6);
  s.rect(x, y, w, h, bg);
  shout(s, t, x, y, w, h, { pad: h * 0.28, fill: ink, max: h * 0.72, role });
}

const upper1 = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
/** "Last seen" over "July 6 near", or "Last seen about" over "Nov 14 near". */
function seenLabel(f) {
  const seen = f.found ? 'Found' : 'Last seen';
  const near = f.place ? 'near' : '';
  if (!f.day) return [seen, near].filter(Boolean);
  return [[seen, f.dayWord].filter(Boolean).join(' '), [f.day, near].filter(Boolean).join(' ')];
}

/** The street and the town, the whole width: "Last seen / July 6 near" and then the place, loud. */
function where(s, f, x, y, w, h, { label, gap }) {
  const small = seenLabel(f);
  if (!f.place) {
    // No place to name: when, loud.
    if (f.day) shout(s, small.join(' '), x, y, w, h, { max: h * 0.7, role: 'place' });
    return;
  }
  const labelW = Math.max(...small.map((t) => widthOf(t, label)));
  small.forEach((t, i) => s.text(t, { size: label, x, y: y + h / 2 + label * (small.length === 1 ? 0.36 : i ? 0.95 : -0.22), maxW: labelW }));
  const px = x + labelW + gap;
  const pw = w - labelW - gap;
  const one = loud(f.place);
  const face = faceFor(one);
  const size = whole(one, pw, h * 0.66, face);
  // A long street and a long town are two lines before they are a small one.
  if (size < h * 0.36 && f.street && f.town) {
    shout(s, f.street, px, y + h * 0.06, pw, h * 0.44, { anchor: 'start', max: h * 0.42, role: 'place' });
    shout(s, f.town, px, y + h * 0.5, pw, h * 0.44, { anchor: 'start', max: h * 0.42, role: 'place' });
  } else shout(s, f.place, px, y, pw, h, { anchor: size >= h * 0.65 ? 'start' : 'middle', max: h * 0.66, role: 'place' });
}

/** What the number's band says and how tall it is at `k`: the phone, or without one the email, or the link. */
function callFor(f, w, k) {
  const phone = Boolean(f.phone);
  const main = f.phone || f.email || f.link;
  const face = phone ? faceFor(main) : 'Inter';
  const size = whole(phone ? loud(main) : main, w, (phone ? 107 : 44) * k, face);
  const who = f.name || `this ${f.word}`;
  const ask = f.found ? `Is this your ${f.word}?` : f.name || !phone ? `Seen ${who}?` : '';
  const say = phone ? (f.found ? `${ask} Call or text` : 'Call or text, any hour') : f.email ? `${ask} Email, any hour` : `${ask} Tell us here`;
  const also = phone && f.email ? `or email ${f.email}` : '';
  const cap = CAP[face] * size;
  return { phone, main, face, size, say, also, cap, k, h: (9 + 21 + 9 + 14) * k + cap + (also ? 20 * k : 0) };
}
function call(s, f, c, x, y, w, h, { foot = 0 } = {}) {
  const { k } = c;
  const C = COLORS.call;
  s.rect(0, y, s.w, h, C.bg);
  const at = (h - foot - c.h) / 2;
  const right = f.short && c.phone ? f.short : '';
  const label = Math.min(17 * k, whole(right ? `${c.say}      ${right}` : c.say, w, 17 * k));
  s.text(c.say, { size: label, fill: C.soft, x, y: y + at + 25 * k, maxW: w, role: 'say' });
  if (right) s.text(right, { size: label, fill: C.ink, anchor: 'end', x: x + w, y: y + at + 25 * k, maxW: w });
  const base = y + at + 39 * k + c.cap;
  s.text(c.phone ? loud(c.main) : c.main, { face: c.face, size: c.size, fill: C.ink, anchor: 'middle', x: x + w / 2, y: base, maxW: w, role: 'contact' });
  if (c.also) s.text(c.also, { size: whole(c.also, w, 13 * k), fill: C.soft, anchor: 'middle', x: x + w / 2, y: base + 19 * k, maxW: w, role: 'email' });
}

const headWords = (f) => `${f.found ? 'Found' : 'Lost'} ${f.word}`;
function head(s, f, x, y, w, h, { pad, t = headWords(f), max }) {
  s.rect(x, y, w, h, COLORS.head.bg);
  shout(s, t, x, y, w, h, { pad, fill: COLORS.head.ink, max, role: 'head' });
}
/** The head with the name in it: one line, or for a long name the two words over the name. */
function headAndName(s, f, x, y, w, h, { pad, max }) {
  const one = loud(`${headWords(f)} ${f.name}`);
  if (!f.name || whole(one, w - pad * 2, h * 0.9, faceFor(one)) >= h * 0.46) return head(s, f, x, y, w, h, { pad, max, t: one });
  s.rect(x, y, w, h, COLORS.head.bg);
  shout(s, headWords(f), x, y + h * 0.07, w, h * 0.48, { pad, fill: COLORS.head.ink, max, role: 'head' });
  shout(s, f.name, x, y + h * 0.58, w, h * 0.36, { pad, fill: COLORS.head.ink, max: h * 0.33, role: 'name' });
}
/** The title of a tear-off tab: with the name when it is short enough to be read there. */
const tabTitle = (f) => loud(f.name && f.name.length <= 12 ? `${headWords(f)} ${f.name}` : headWords(f));

const scan = (f) => (f.found ? 'Scan to see this report' : `Scan to mark where you saw ${f.name && f.name.length <= 16 ? f.name : `this ${f.word}`}`);

/** The facts beside a photo, from the top of their box to its foot: the name, the reward, the look, the QR code. */
function facts(s, f, x, y, w, h, { k = 1, big = 69, look = 20.5 } = {}) {
  const foot = y + h;
  let top = y;
  const gap = 10 * k;
  if (f.name) top += name(s, f.name, x, top, { maxW: w, maxH: h * 0.32, max: big * k }) + gap;
  if (f.reward) {
    tag(s, f.reward, x, top, w, 45 * k, { role: 'reward' });
    top += 45 * k + gap;
  }
  if (f.medication) {
    tag(s, 'Needs medication', x, top, w, 32 * k, { bg: NAVY, ink: YELLOW, role: 'medication' });
    top += 32 * k + gap;
  }
  const qr = f.qr ? 74 * k : 0;
  if (qr) {
    s.qr(x, foot - qr, qr);
    const cw = w - qr - 11 * k;
    const c = fitText(scan(f), { maxW: cw, maxH: qr, max: 12.5 * k, min: 7 * k, lead: 1.25 });
    lines(s, c, x + qr + 11 * k, foot - qr / 2 - c.h / 2, { lead: 1.25, maxW: cw });
  }
  const room = foot - (qr ? qr + gap : 0) - top;
  const health = f.health ? fitText(f.health, { maxW: w, maxH: room * 0.45, max: 12.5 * k, min: 8.5 * k, lead: 1.28 }) : null;
  const l = fitText(f.look, { maxW: w, maxH: room - (health ? health.h + gap * 0.6 : 0), max: look * k, min: 9.5 * k, lead: 1.24 });
  top += lines(s, l, x, top, { lead: 1.24, maxW: w, role: 'look' });
  if (health) lines(s, health, x, top + gap * 0.6, { bold: false, fill: SOFT, lead: 1.28, maxW: w, role: 'health' });
}

/** Without a photo the facts take its place too, in larger type. */
function photoAnd(s, f, y, h, { photoW, pad, k }) {
  if (f.photo) s.photo(0, y, photoW, h);
  const x = f.photo ? photoW + 18 * k : pad;
  facts(s, f, x, y + 14 * k, s.w - x - (f.photo ? 19 * k : pad), h - 27 * k, f.photo ? { k } : { k, big: 92, look: 34 });
}

/* ------------------------------------------------------------------ paper */

function letter(f) {
  const s = sheet('letter');
  const pad = 24;
  const w = s.w - pad * 2;
  const headH = 160;
  const tabs = 87;
  const strip = f.place || f.day ? 63 : 0;
  const c = callFor(f, w, 1);
  const callH = Math.round(c.h);
  const mid = s.h - headH - tabs - strip - callH;
  head(s, f, 0, 0, s.w, headH, { pad: pad + 4 });
  photoAnd(s, f, headH, mid, { photoW: 382, pad, k: 1 });
  let y = headH + mid;
  if (strip) where(s, f, pad, y, w, strip, { label: 12.75, gap: 13 });
  y += strip;
  call(s, f, c, pad, y, w, callH);
  y += callH;
  // Tabs to tear off. With a number, ten that read upward; without one the link needs the width.
  s.rect(0, y, s.w, tabs, WHITE);
  s.dash(0, y, s.w, 0);
  const title = tabTitle(f);
  const n = f.phone ? 10 : 4;
  const tw = s.w / n;
  for (let i = 0; i < n; i += 1) {
    if (i) s.dash(tw * i, y, 0, tabs);
    const mx = tw * (i + 0.5);
    const face = faceFor(title);
    if (f.phone) {
      const long = tabs - 13;
      const number = whole(loud(f.phone), long, 15, faceFor(f.phone));
      s.text(title, { face, size: whole(title, long, 10.5, face), anchor: 'middle', turn: true, x: mx - 5, y: y + tabs / 2, maxW: long, role: 'tab' });
      s.text(loud(f.phone), { face: faceFor(f.phone), size: number, anchor: 'middle', turn: true, x: mx + 13, y: y + tabs / 2, maxW: long, role: 'tab-contact' });
    } else {
      s.text(title, { face, size: whole(title, tw - 16, 17, face), anchor: 'middle', x: mx, y: y + tabs / 2 - 5, maxW: tw - 16, role: 'tab' });
      s.text(f.link, { size: whole(f.link, tw - 16, 11), anchor: 'middle', x: mx, y: y + tabs / 2 + 15, maxW: tw - 16, role: 'tab-contact' });
    }
  }
  return s;
}

function poster(f) {
  const s = sheet('poster');
  const pad = 33;
  const w = s.w - pad * 2;
  const headH = 226;
  const c = callFor(f, w, 1.3);
  const callH = Math.round(c.h);
  const strip = f.place || f.day ? 78 : 0;
  const row = f.name || f.reward || f.medication ? 96 : 0;
  const mid = s.h - headH - callH - strip - row;
  head(s, f, 0, 0, s.w, headH, { pad: pad + 2 });
  if (f.photo) s.photo(0, headH, s.w, mid);
  else facts(s, { ...f, name: '', reward: '', medication: false, qr: false }, pad, headH + 40, w, mid - 60, { k: 2, look: 62 });
  let y = headH + mid;
  if (row) {
    const tags = [f.reward && [f.reward, YELLOW, NAVY], f.medication && ['Needs medication', NAVY, YELLOW]].filter(Boolean);
    let right = s.w - pad;
    // Two labels stand one over the other, so the name keeps its room.
    const th = tags.length > 1 ? 39 : 68;
    tags.forEach(([t, bg, ink], i) => {
      const words = loud(t);
      const tw = Math.min(w * 0.44, widthOf(words, th * 0.72, faceFor(words)) + th * 0.6);
      tag(s, t, s.w - pad - tw, y + 12 + i * (th + 6), tw, th, { bg, ink, role: ink === NAVY ? 'reward' : 'medication' });
      right = Math.min(right, s.w - pad - tw - 20);
    });
    if (f.name) name(s, f.name, pad, y + 8, { maxW: right - pad, maxH: 82, max: 78, maxLines: 2 });
  }
  y += row;
  if (strip) where(s, f, pad, y, w, strip, { label: 19, gap: 19 });
  call(s, f, c, pad, y + strip, w, callH);
  return s;
}

function half(f) {
  const s = sheet('half');
  const hh = s.h / 2;
  for (const y of [0, hh]) {
    const photoW = f.photo ? 294 : 0;
    const x0 = photoW;
    const cw = s.w - photoW;
    const pad = 17;
    const x = x0 + pad;
    const w = cw - pad * 2;
    if (f.photo) s.photo(0, y, photoW, hh);
    headAndName(s, f, x0, y, cw, 68, { pad, max: 61 });
    const c = callFor(f, w, f.photo ? 0.62 : 0.8);
    const callH = Math.round(c.h);
    const foot = y + hh - callH;
    // The number's band is as wide as its column, not the sheet.
    const before = s.boxes.length;
    call(s, { ...f, short: '' }, c, x, foot, w, callH);
    Object.assign(s.boxes[before], { x: x0, w: cw });
    let top = y + 68 + 11;
    // The words first, as large as leaves room for the map and the code, which need no more than an inch.
    const tile = f.qr || f.map ? 70 : 0;
    const room = foot - top - (tile ? tile + 11 + 8 : 11);
    const place = f.place || f.day ? 36 : 0;
    const say = [f.reward ? `${upper1(f.reward)}.` : '', f.look].filter(Boolean).join(' ');
    const lookFit = fitText(say, { maxW: w, maxH: (room - place) * 0.42, max: 13.5, min: 8, lead: 1.28 });
    top += lines(s, lookFit, x, top, { lead: 1.28, maxW: w, role: 'look' }) + 5;
    if (place) {
      const day = [f.found ? 'Found' : 'Last seen', f.dayWord, f.dayLong || f.day].filter(Boolean).join(' ');
      if (f.place) {
        s.text(`${day}${f.day ? ',' : ''} near`, { size: 10.5, x, y: top + 10, maxW: w });
        shout(s, f.place, x, top + 12, w, 22, { anchor: 'start', max: 21, role: 'place' });
      } else shout(s, day, x, top + 4, w, 26, { anchor: 'start', max: 22, role: 'place' });
      top += place;
    }
    s.rect(x, top + 4, w, 1.5, YELLOW);
    top += 11;
    const act = [f.health, f.door, f.act].filter(Boolean).join(' ');
    const actFit = fitText(act, { maxW: w, maxH: foot - top - (tile ? tile + 19 : 11), max: 11.5, min: 7, lead: 1.34 });
    lines(s, actFit, x, top, { bold: false, lead: 1.34, maxW: w, role: 'act' });
    if (tile) {
      const ty = foot - 11 - tile;
      let tx = x + w;
      if (f.qr) {
        const cap = 58;
        const q = fitText(scan(f), { maxW: cap, maxH: tile, max: 9, min: 6, lead: 1.25 });
        lines(s, q, x + w - cap, ty + tile / 2 - q.h / 2, { lead: 1.25, maxW: cap });
        tx = x + w - cap - 8 - tile;
        s.qr(tx, ty, tile);
        tx -= 9;
      }
      if (f.map && tx - x > 40) s.map(x, ty, tx - x, tile);
    }
  }
  s.dash(0, hh, s.w, 0);
  return s;
}

/* --------------------------------------------------------------- pictures */

/** A link in a chat is small, and some chats keep only its middle: the face is there. */
function og(f) {
  const s = sheet('og');
  const bar = 132;
  const top = s.h - bar;
  const pad = 38;
  const words = headWords(f);
  // Both at one size, the largest that leaves air between them. A name too long for that would make LOST DOG
  // small, so it is left to the words the chat sets under the picture.
  const sizeWith = (t) => whole(loud(t ? `${words}   ${t}` : words), s.w - pad * 2, accented(loud(t)) ? 100 : 112, faceFor(loud(t)));
  const other = [f.name, f.town].find((t) => t && sizeWith(t) >= 78) || '';
  const size = sizeWith(other);
  // One baseline for both, low enough for an accent over a capital to stay inside the bar.
  const base = top + bar / 2 + ((accented(loud(other)) ? ACCENT : CAP.Anton) * size) / 2;
  if (f.photo) s.photo(0, 0, s.w, top, { least: 1.45 });
  else facts(s, { ...f, name: other === f.name ? '' : f.name, qr: false }, 60, 44, s.w - 120, top - 80, { k: 2, look: 44 });
  s.rect(0, top, s.w, bar, COLORS.head.bg);
  shout(s, words, 0, top, s.w, bar, { pad, fill: COLORS.head.ink, max: size, anchor: 'start', role: 'head', base });
  if (other) shout(s, other, 0, top, s.w, bar, { pad, fill: COLORS.head.ink, max: size, anchor: 'end', role: 'name', base });
  return s;
}

function square(f) {
  const s = sheet('square');
  const pad = 44;
  const w = s.w - pad * 2;
  const headH = 178;
  const strip = f.place || f.day ? 84 : 0;
  const c = callFor(f, w, 1.3);
  const callH = Math.round(c.h);
  const mid = s.h - headH - strip - callH;
  if (f.photo) s.photo(0, 0, s.w, mid, { least: 1.3 });
  else facts(s, { ...f, name: '', qr: false }, pad, 50, w, mid - 80, { k: 2.4, look: 44 });
  headAndName(s, f, 0, mid, s.w, headH, { pad });
  if (strip) where(s, f, pad, mid + headH, w, strip, { label: 22, gap: 22 });
  call(s, f, c, pad, mid + headH + strip, w, callH);
  return s;
}

/** An app lays its own buttons over the foot of a story, so nothing that matters is in the last 230 px. */
function story(f) {
  const s = sheet('story');
  const pad = 58;
  const w = s.w - pad * 2;
  const headH = 262;
  const clear = 210;
  const c = callFor(f, w, 1.5);
  const callH = Math.round(c.h) + clear;
  // Without a photo the look is in its place, large.
  const look = fitText(f.photo ? f.look : '', { maxW: w, maxH: 108, max: 38, min: 24, lead: 1.32, maxLines: 3 });
  const row = f.name || f.reward || f.medication ? 116 : 0;
  const strip = f.place || f.day ? 104 : 0;
  const info = 26 + row + (look.h ? look.h + 12 : 0) + strip + 10;
  const mid = s.h - headH - info - callH;
  if (f.photo) s.photo(0, 0, s.w, mid);
  else facts(s, { ...f, name: '', reward: '', qr: false }, pad, 280, w, mid - 320, { k: 3, look: 46 });
  head(s, f, 0, mid, s.w, headH, { pad });
  let y = mid + headH + 26;
  if (row) {
    const label = f.reward || (f.medication ? 'Needs medication' : '');
    const words = loud(label);
    const tw = label ? Math.min(400, widthOf(words, 88 * 0.72, faceFor(words)) + 88 * 0.6) : 0;
    if (label) tag(s, label, s.w - pad - tw, y + 6, tw, 88, f.reward ? { role: 'reward' } : { bg: NAVY, ink: YELLOW, role: 'medication' });
    if (f.name) name(s, f.name, pad, y, { maxW: w - (tw ? tw + 26 : 0), maxH: 104, max: 98, maxLines: 2 });
    y += row;
  }
  if (look.h) y += lines(s, look, pad, y, { lead: 1.32, maxW: w, role: 'look' }) + 12;
  if (strip) where(s, f, pad, y, w, strip, { label: 28, gap: 28 });
  call(s, f, c, pad, s.h - callH, w, callH, { foot: clear });
  return s;
}

const MAKE = { letter, poster, half, og, square, story };

/**
 * @param {'letter'|'poster'|'half'|'og'|'square'|'story'} which
 * @param {object} f what is known of the pet (./normalize.js `flyerFacts`):
 *   found, word ("dog"), name, reward ("$500 reward"), medication, look, health, act, short ("Do not chase"),
 *   day ("July 6"), dayLong ("Monday, July 6"), dayWord ("about"), place, street, town, phone, email, link,
 *   photo, qr, map (whether there is one)
 */
export function layout(which, f) {
  return MAKE[which]({ word: 'pet', name: '', reward: '', look: '', health: '', act: '', door: '', short: '', day: '', dayLong: '', dayWord: '', place: '', street: '', town: '', phone: '', email: '', link: '', ...f });
}
