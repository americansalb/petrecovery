/**
 * Nothing on a flyer or a share picture runs out of its box, is cut, or lies
 * across anything else, whatever the report says.
 *
 * Founder, 2026-11-13, holding a flyer whose email ran across the QR code:
 * "do I need to individually inspect every PDF this should not even be
 * possible". It was possible because a fitted size had a floor: a long
 * email shrank to the floor, was still wider than its column, and an email
 * is one word, so it could not wrap or be cut.
 *
 * Nobody should have to look at each PDF. So this measures the real font
 * files, letter by letter, and lays out every sheet and picture for every
 * awkward name, street, number and email tried here, and looks at every line
 * on each: is it whole, is it inside its box, does it touch another.
 */
import path from 'path';
import * as fontkit from 'fontkit';
import { widthOf, whole, fitText, breakLines, faceFor, loud, CAP, ACCENT } from '@/app/lib/cascade/render/flyers/measure';
import { layout, SHEETS, COLORS } from '@/app/lib/cascade/render/flyers/sheets';

const FONTS = path.join(process.cwd(), 'app', 'lib', 'cascade', 'render', 'fonts');
const open = (file) => fontkit.openSync(path.join(FONTS, file));
const FACE = { Anton: open('Anton-Regular.ttf'), Inter: open('Inter-Bold.ttf'), InterMedium: open('Inter-Medium.ttf') };
/** The real width of `text` in ems, as the font file sets it. Kept, because the same lines are measured many times. */
const measured = new Map();
function realEm(face, text) {
  const key = `${face}|${text}`;
  if (!measured.has(key)) measured.set(key, FACE[face].layout(String(text)).advanceWidth / FACE[face].unitsPerEm);
  return measured.get(key);
}

const EMAILS = [
  'avery@example.org',
  'avery.longlastname@examplerescue.org',
  'wwwwmmmm.wwwwmmmm@mmmmwwww-mmmmwwww.com',
  'MAXIMILIANO.FERNANDEZ.DE.LA.VEGA@UNIVERSIDAD-NACIONAL.EDU.MX',
  'a.very.long.address.with.many.parts.and.dots@a-subdomain.of.another-long-domain.example.co.uk',
  'iiiillll.1111@iiii.li',
  `${'m'.repeat(64)}@${'w'.repeat(60)}.com`,
];
const PHONES = ['512-555-0100', '+52 55 5555 0100', '+44 20 7946 0958 ext. 4400', '5125550100'];
const LINKS = ['reunitepets.org/p/HF27J2', 'reunitepets.org/p/WWWWWW', 'reunitepets.org/p/MMMM88'];
const NAMES = ['Max', 'Tiffany', 'LaloBabo', 'Sir Barksalot the Third of Westminster', 'WWWWWWWWWWWWWWWWWWWW', 'Señor Ñandú Ünïcödé', 'Барсик', ''];
const PLACES = [
  { street: 'Sleepy Hollow Road', town: 'Carpentersville' },
  { street: 'Upper Saddle Mountain Boulevard Northwest', town: 'North Richland Hills' },
  { street: '', town: 'Austin' },
  { street: "Sach\u2019a Yuntas y Avenida Sánchez Bustamante", town: 'La Paz' },
  { street: '', town: '' },
];
const LOOKS = [
  '',
  'Brown and white, tiny.',
  'Cavalier King Charles Spaniel, medium. Light brown, cream, white and dark brown. Red collar, a tag with our number. Dragging a leash. A scar over the left eye and one white back foot. Male, neutered. Senior. Microchipped. Comes to their name and treats or a shaken food bag. Words: sit, come, car.',
];
const ACT = "Don't chase, call out or stare. This dog will run. Sit or crouch sideways, toss food if you have some, and call us right away with the exact spot. This dog is afraid of men and other dogs.";
const HEALTH = 'Needs insulin twice a day. Please call the moment you see this dog.';

describe('the widths the layout reckons with are never narrower than the fonts', () => {
  test('the poster face, and Inter at its boldest', () => {
    for (const text of [...EMAILS, ...PHONES, ...LINKS, ...NAMES, ...LOOKS, ACT, ...PLACES.map((p) => `${p.street}, ${p.town}`)]) {
      if (faceFor(text) === 'Anton') {
        expect(widthOf(text, 1, 'Anton')).toBeGreaterThanOrEqual(realEm('Anton', text));
        expect(widthOf(loud(text), 1, 'Anton')).toBeGreaterThanOrEqual(realEm('Anton', loud(text)));
      }
      expect(widthOf(text, 1, 'Inter')).toBeGreaterThanOrEqual(realEm('Inter', text));
      expect(widthOf(text, 1, 'Inter')).toBeGreaterThanOrEqual(realEm('InterMedium', text));
    }
  });

  test('a name in letters the poster face does not have is set in Inter', () => {
    expect(faceFor('ÑANDÚ')).toBe('Anton');
    expect(faceFor('БАРСИК')).toBe('Inter');
    for (const ch of 'ABCXYZ0189ÑÉÜØŁŽỒ$,.-') expect(FACE.Anton.hasGlyphForCodePoint(ch.codePointAt(0))).toBe(true);
  });
});

describe('a line that has to be read whole has no smallest size', () => {
  test('whatever the text, the size given fits the width asked', () => {
    for (const text of [...EMAILS, ...PHONES, ...LINKS]) {
      for (const maxW of [40, 120, 291, 540]) {
        for (const face of ['Anton', 'Inter']) expect(whole(text, maxW, 34.5, face) * realEm(face, text)).toBeLessThanOrEqual(maxW);
      }
    }
  });

  test('text that wraps loses whole sentences from its end before it is cut, and never runs over', () => {
    const fit = fitText(LOOKS[2], { maxW: 150, maxH: 60, max: 20, min: 9, lead: 1.25 });
    expect(fit.h).toBeLessThanOrEqual(60);
    expect(fit.lines.join(' ')).toMatch(/[.]$/);
    expect(LOOKS[2].startsWith(fit.lines.join(' '))).toBe(true);
    for (const l of fit.lines) expect(realEm('Inter', l) * fit.size).toBeLessThanOrEqual(150);
    expect(breakLines('one two', 10, 5)).toBeNull();
  });
});

/** Where a line's ink is. */
function ink(b) {
  const w = realEm(b.face === 'Anton' ? 'Anton' : b.bold ? 'Inter' : 'InterMedium', b.t) * b.size;
  const up = (/\p{M}/u.test(b.t.normalize('NFD')) && b.t === b.t.toUpperCase() ? ACCENT : CAP[b.face]) * b.size;
  const left = b.anchor === 'middle' ? -w / 2 : b.anchor === 'end' ? -w : 0;
  if (b.turn) return { w, x1: b.x - up, x2: b.x, y1: b.y - w / 2, y2: b.y + w / 2 };
  return { w, x1: b.x + left, x2: b.x + left + w, y1: b.y - up, y2: b.y };
}
const crosses = (a, b, by = 0.5) => a.x1 < b.x2 - by && b.x1 < a.x2 - by && a.y1 < b.y2 - by && b.y1 < a.y2 - by;

function look(which, f) {
  const s = layout(which, f);
  const texts = s.boxes.filter((b) => b.kind === 'text').map((b) => ({ ...b, ...ink(b) }));
  const wrong = [];
  for (const t of texts) {
    if (!(t.size > 0)) wrong.push(`no size: ${t.t}`);
    if (t.maxW != null && t.w > t.maxW + 0.01) wrong.push(`wider than its box: ${t.t} (${t.w.toFixed(1)} in ${t.maxW.toFixed(1)})`);
    if (t.x1 < -0.01 || t.y1 < -0.01 || t.x2 > s.w + 0.01 || t.y2 > s.h + 0.01) wrong.push(`off the sheet: ${t.t}`);
  }
  for (const [i, a] of texts.entries()) for (const b of texts.slice(i + 1)) if (crosses(a, b)) wrong.push(`"${a.t}" lies across "${b.t}"`);
  const pictures = s.boxes.filter((b) => ['photo', 'qr', 'map'].includes(b.kind)).map((b) => ({ ...b, x1: b.x, x2: b.x + b.w, y1: b.y, y2: b.y + b.h }));
  for (const p of pictures) {
    if (p.w <= 0 || p.h <= 0 || p.x1 < -0.01 || p.y1 < -0.01 || p.x2 > s.w + 0.01 || p.y2 > s.h + 0.01) wrong.push(`${p.kind} off the sheet`);
    for (const t of texts) if (crosses(p, t)) wrong.push(`"${t.t}" lies on the ${p.kind}`);
  }
  for (const [i, a] of pictures.entries()) for (const b of pictures.slice(i + 1)) if (crosses(a, b)) wrong.push(`${a.kind} lies on the ${b.kind}`);
  return { s, texts, wrong, said: texts.map((t) => t.t) };
}

const people = [
  ...PHONES.map((phone) => ({ phone, email: '' })),
  ...EMAILS.map((email) => ({ phone: '', email })),
  { phone: PHONES[2], email: EMAILS[4] },
  { phone: PHONES[0], email: EMAILS[6] },
  { phone: '', email: '' },
];

describe('every sheet and picture, for every awkward report', () => {
  for (const which of Object.keys(SHEETS)) {
    test(`${which}: every line whole, in its box, and clear of everything else`, () => {
      const seen = new Set();
      let n = 0;
      for (const [i, who] of people.entries()) {
        for (const [j, name] of NAMES.entries()) {
          for (const [k, place] of PLACES.entries()) {
            for (const [l, looks] of LOOKS.entries()) {
              // Which of the rest are there turns with the counters, so each meets each.
              const turn = i + j * 3 + k * 5 + l * 7;
              const f = {
                found: turn % 5 === 4,
                word: ['dog', 'cat', 'rabbit', 'pet'][turn % 4],
                name,
                reward: ['', '$500 reward', '$12,500 reward', 'Reward'][(turn + k) % 4],
                medication: turn % 3 === 0,
                health: turn % 3 === 0 ? HEALTH : '',
                look: looks,
                act: turn % 2 ? ACT : "Don't chase. A frightened dog runs farther.",
                door: 'Please check your yard, shed and garage, and under your deck.',
                short: turn % 4 === 3 ? '' : 'Do not chase',
                day: k === 2 && l === 0 ? '' : 'September 30',
                dayLong: 'Wednesday, September 30',
                dayWord: ['', 'about', 'before'][turn % 3],
                ...place,
                place: [place.street, place.town].filter(Boolean).join(', '),
                ...who,
                link: LINKS[turn % 3],
                photo: turn % 6 !== 5,
                qr: turn % 7 !== 6,
                map: turn % 2 === 0,
              };
              const { said, wrong, texts } = look(which, f);
              for (const w of wrong) seen.add(`${w} [${name} | ${f.place} | ${who.phone || who.email || f.link}]`);
              // The way to reach the family is there, and whole. A link in a chat opens the page instead.
              if (which !== 'og') {
                const contact = who.phone ? loud(who.phone) : who.email || f.link;
                if (!said.includes(contact)) seen.add(`no whole contact: ${contact}`);
                if (who.phone && who.email && !said.some((t) => t.includes(who.email))) seen.add(`no email: ${who.email}`);
                // And the street, on one line or with its town on the next.
                if (f.place && !texts.filter((t) => t.role === 'place').map((t) => t.t).join(', ').startsWith(loud(f.street || f.town))) seen.add(`no street: ${f.place}`);
              }
              if (!said.some((t) => t.startsWith(f.found ? 'FOUND' : 'LOST'))) seen.add('no head');
              n += 1;
            }
          }
        }
      }
      expect([...seen].slice(0, 12)).toEqual([]);
      expect(n).toBeGreaterThan(1200);
    });
  }
});

describe('the photo is the largest thing on every piece', () => {
  const f = { word: 'dog', name: 'Tiffany', reward: '$500 reward', look: LOOKS[1], day: 'July 6', dayLong: 'Monday, July 6', street: 'Sleepy Hollow Road', town: 'Carpentersville', place: 'Sleepy Hollow Road, Carpentersville', phone: PHONES[0], link: LINKS[0], act: ACT, photo: true, qr: true, map: true };
  // Founder, 2026-12-30: "pet photo is tiny af especially in previews".
  test.each([['letter', 0.25], ['poster', 0.5], ['half', 0.45], ['og', 0.75], ['square', 0.5], ['story', 0.4]])('%s: at least %f of the sheet', (which, share) => {
    const s = layout(which, f);
    const photos = s.boxes.filter((b) => b.kind === 'photo');
    const area = photos.reduce((a, b) => a + b.w * b.h, 0);
    expect(area / (s.w * s.h)).toBeGreaterThan(share);
    for (const b of s.boxes) if (b.kind === 'rect' || b.kind === 'map' || b.kind === 'qr') expect(b.w * b.h).toBeLessThan((photos[0].w * photos[0].h));
  });

  test('LOST DOG is the largest line of a flyer and of a poster, and the number the next', () => {
    for (const which of ['letter', 'poster']) {
      const size = (role) => layout(which, f).boxes.find((b) => b.role === role).size;
      expect(size('head')).toBeGreaterThan(size('contact'));
      expect(size('contact')).toBeGreaterThan(size('name'));
      // Four inches of capitals on a pole: read from across a street.
      expect(size('head') * CAP.Anton).toBeGreaterThan(100);
    }
  });

  test('ten tabs to tear off with the number on each; four with the link when there is no number', () => {
    expect(layout('letter', f).boxes.filter((b) => b.role === 'tab-contact').map((b) => b.t)).toEqual(Array(10).fill(PHONES[0]));
    expect(layout('letter', { ...f, phone: '', email: EMAILS[1] }).boxes.filter((b) => b.role === 'tab-contact').map((b) => b.t)).toEqual(Array(4).fill(LINKS[0]));
  });

  test('a link in a chat is the photo and one bar of words: no map, no number, no small print', () => {
    const s = layout('og', f);
    expect(s.boxes.filter((b) => b.kind === 'text').map((b) => b.t)).toEqual(['LOST DOG', 'TIFFANY']);
    expect(Math.min(...s.boxes.filter((b) => b.kind === 'text').map((b) => b.size))).toBeGreaterThan(75);
    expect(s.boxes.some((b) => ['map', 'qr'].includes(b.kind))).toBe(false);
  });

  test('the colors are in one place: a yellow head with midnight letters, a midnight band with a yellow number', () => {
    expect(COLORS).toEqual({ head: { bg: '#facc15', ink: '#0f172a' }, call: { bg: '#0f172a', ink: '#facc15', soft: '#ffffff' } });
    for (const which of Object.keys(SHEETS)) {
      const fills = new Set(layout(which, f).boxes.map((b) => b.fill).filter(Boolean));
      for (const fill of fills) expect(['#facc15', '#0f172a', '#ffffff', '#334155']).toContain(fill);
    }
  });
});
