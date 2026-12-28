/**
 * The words on the sides of an open pet's search never run under the pet's
 * own pin, and a ring with no room for its words goes without them.
 *
 * On the live page, 2026-12-27, a phone showed "Not searche" on the west
 * side and "searched yet" on the east: the whole search is under 200 px
 * across there and the pin stands in its middle.
 */
import { placeGroundLabels, wordBoxes, wordsAcross, PIN_CLEAR } from '@/app/lib/groundLabels';
import { stackParts } from '@/app/lib/pinStacks';
import { areasOf, CIRCLES, RING } from '@/app/lib/searchCircle';

/** The labels of a search drawn `across` pixels wide, each `w` by `tall`, as the map hands them in. */
function labelsOf(circle, { across, w, tall, widened = false }) {
  const reach = widened ? circle.wide : circle.edge;
  const scale = across / 2 / reach; // pixels a metre
  return areasOf(circle, { widened })
    .filter((a) => a.ring !== RING.MIDDLE)
    .map((a) => {
      const span = (((a.b - a.a) % 360) + 360) % 360 || 360;
      const bearing = ((a.a + span / 2) * Math.PI) / 180;
      const d = ((a.from + a.to) / 2) * scale;
      return { key: a.key, ring: a.ring, from: a.from, to: a.to, span, c: { x: 0, y: 0 }, h: { x: Math.sin(bearing) * d, y: -Math.cos(bearing) * d }, w, tall, scale };
    });
}

const boxOf = (l, s) => ({ x1: s.x - l.w / 2, x2: s.x + l.w / 2, y1: s.y - l.tall / 2, y2: s.y + l.tall / 2 });
/** How near the box comes to the middle of the pin. */
const nearest = (b) => Math.hypot(Math.max(b.x1, 0, -b.x2), Math.max(b.y1, 0, -b.y2));
const overlap = (a, b) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

/** Everything that must hold of any placing, whatever the size. */
function expectSound(labels, spots) {
  const shown = labels.map((l, i) => ({ l, s: spots[i] })).filter((x) => x.s.show);
  for (const { l, s } of shown) {
    // Clear of the pin.
    expect(nearest(boxOf(l, s))).toBeGreaterThanOrEqual(PIN_CLEAR - 0.001);
    // On the line from the middle through its own heart, and inside its own ground.
    const far = Math.hypot(s.x, s.y);
    const heart = Math.hypot(l.h.x, l.h.y);
    expect(s.x * l.h.y - s.y * l.h.x).toBeCloseTo(0, 5);
    expect(far).toBeGreaterThanOrEqual(heart - 0.001);
    expect(far).toBeLessThanOrEqual(l.to * l.scale + 0.001);
  }
  // No two run into each other.
  shown.forEach((a, i) => shown.slice(i + 1).forEach((b) => expect(overlap(boxOf(a.l, a.s), boxOf(b.l, b.s))).toBe(false)));
  // A ring is written on whole or not at all.
  for (const ring of new Set(labels.map((l) => l.ring))) {
    const of = labels.map((l, i) => (l.ring === ring ? spots[i].show : null)).filter((v) => v !== null);
    expect(new Set(of).size).toBe(1);
  }
}

const PHONE = { across: 186, w: 84, tall: 30 };
/** The least a search is across on a phone: a map 290 px tall, less the pills and the edge of the sheet, at the worst rounding of the zoom. */
const SMALL_PHONE = { across: 150, w: 84, tall: 30 };
const COMPUTER = { across: 530, w: 150, tall: 32 };

describe('the words on the sides of an open pet\'s search', () => {
  test.each([
    ['a dog', CIRCLES.DOG],
    ['a cat', CIRCLES.CAT],
  ])('on a phone, %s: all four sides say when, and east and west stand clear of the pin', (_, circle) => {
    const labels = labelsOf(circle, PHONE);
    const spots = placeGroundLabels(labels);
    expect(spots.map((s) => s.show)).toEqual([true, true, true, true]);
    expectSound(labels, spots);
    const at = Object.fromEntries(labels.map((l, i) => [l.key, spots[i]]));
    // At their hearts the east and west words would run under the pin: that is the bug.
    const west = labels.find((l) => l.key === 'west');
    expect(nearest(boxOf(west, { x: west.h.x, y: west.h.y }))).toBeLessThan(PIN_CLEAR);
    expect(at.west.x).toBeLessThan(west.h.x);
    expect(at.east.x).toBeGreaterThan(-west.h.x);
    // North and south had room where they were.
    const north = labels.find((l) => l.key === 'north');
    expect(at.north.y).toBeCloseTo(north.h.y, 5);
    expect(at.north.x).toBeCloseTo(0, 5);
  });

  test('on the smallest phone the four sides still say when, out at the edge of their ground', () => {
    for (const circle of [CIRCLES.DOG, CIRCLES.CAT]) {
      const labels = labelsOf(circle, SMALL_PHONE);
      const spots = placeGroundLabels(labels);
      expectSound(labels, spots);
      expect(spots.map((s) => s.show)).toEqual([true, true, true, true]);
    }
  });

  test('on a computer the words stay at the heart of their ground', () => {
    const labels = labelsOf(CIRCLES.DOG, COMPUTER);
    const spots = placeGroundLabels(labels);
    expectSound(labels, spots);
    labels.forEach((l, i) => {
      expect(spots[i].show).toBe(true);
      expect(spots[i].x).toBeCloseTo(l.h.x, 5);
      expect(spots[i].y).toBeCloseTo(l.h.y, 5);
    });
  });

  test('a widened search on a phone has no room for words: the map is the green alone', () => {
    for (const circle of [CIRCLES.DOG, CIRCLES.CAT]) {
      const labels = labelsOf(circle, { ...PHONE, widened: true });
      expect(labels).toHaveLength(12);
      const spots = placeGroundLabels(labels);
      expectSound(labels, spots);
      expect(spots.some((s) => s.show)).toBe(false);
    }
  });

  test('a widened search on a computer names its four sides, which matter most, before the outer ring', () => {
    const labels = labelsOf(CIRCLES.DOG, { ...COMPUTER, widened: true });
    const spots = placeGroundLabels(labels);
    expectSound(labels, spots);
    labels.forEach((l, i) => expect(spots[i].show).toBe(l.ring === RING.SIDE));
  });

  test('zoomed in, every area of a widened search says when', () => {
    const labels = labelsOf(CIRCLES.DOG, { across: 1800, w: 150, tall: 32, widened: true });
    const spots = placeGroundLabels(labels);
    expectSound(labels, spots);
    expect(spots.every((s) => s.show)).toBe(true);
  });

  test('whatever the size of the search on the screen, nothing is under the pin, off its ground or over another', () => {
    for (const circle of [CIRCLES.DOG, CIRCLES.CAT]) {
      for (const widened of [false, true]) {
        for (let across = 60; across <= 2400; across += 35) {
          for (const size of [{ w: 84, tall: 30 }, { w: 84, tall: 15 }, { w: 150, tall: 32 }, { w: 190, tall: 32 }]) {
            const labels = labelsOf(circle, { across, ...size, widened });
            expectSound(labels, placeGroundLabels(labels));
          }
        }
      }
    }
  });

  test('where the pet was last seen lies on a side, that side\'s words move along their arc, clear of it', () => {
    // On the live page, 2026-12-27: "Seen 1 hour ago" lay across "South side, not searched yet".
    const labels = labelsOf(CIRCLES.DOG, COMPUTER);
    const south = labels.find((l) => l.key === 'south');
    // The dot a little east of the south side's heart, with its label to the right of it.
    const seen = { x1: south.h.x + 31, x2: south.h.x + 160, y1: south.h.y - 5, y2: south.h.y + 18 };
    expect(overlap(boxOf(south, { x: south.h.x, y: south.h.y }), seen)).toBe(true);
    const spots = placeGroundLabels(labels, { avoid: [seen] });
    const at = Object.fromEntries(labels.map((l, i) => [l.key, spots[i]]));
    expect(spots.map((s) => s.show)).toEqual([true, true, true, true]);
    // The south side's words are clear of it now, as far from the middle as before, and still on the south side.
    expect(overlap(boxOf(south, at.south), seen)).toBe(false);
    expect(Math.hypot(at.south.x, at.south.y)).toBeCloseTo(Math.hypot(south.h.x, south.h.y), 5);
    const bearing = (Math.atan2(at.south.x, -at.south.y) * 180) / Math.PI;
    expect(Math.abs(Math.abs(bearing) - 180)).toBeLessThanOrEqual(35);
    expect(Math.abs(Math.abs(bearing) - 180)).toBeGreaterThan(0);
    // The other sides stay at their hearts, and nothing runs into anything else.
    for (const key of ['north', 'east', 'west']) {
      const l = labels.find((x) => x.key === key);
      expect(at[key].x).toBeCloseTo(l.h.x, 5);
      expect(at[key].y).toBeCloseTo(l.h.y, 5);
    }
    labels.forEach((a, i) => labels.slice(i + 1).forEach((b, j) => expect(overlap(boxOf(a, spots[i]), boxOf(b, spots[i + 1 + j]))).toBe(false)));
  });

  test('a side with no clear place on its arc goes without its words, that one alone', () => {
    const labels = labelsOf(CIRCLES.DOG, COMPUTER);
    const south = labels.find((l) => l.key === 'south');
    // Something as wide as the whole south side, across where its words go.
    const across = { x1: -400, x2: 400, y1: south.h.y - 60, y2: south.h.y + 60 };
    const spots = placeGroundLabels(labels, { avoid: [across] });
    const shown = Object.fromEntries(labels.map((l, i) => [l.key, spots[i].show]));
    expect(shown).toEqual({ north: true, east: true, south: false, west: true });
  });

  test('with nothing in the way, giving the arc changes nothing', () => {
    for (const size of [PHONE, SMALL_PHONE, COMPUTER]) {
      const labels = labelsOf(CIRCLES.CAT, size);
      const plain = placeGroundLabels(labels.map(({ span, ...l }) => l));
      expect(placeGroundLabels(labels)).toEqual(plain);
    }
  });

  test('a label with nowhere to go is left out, never drawn at the middle', () => {
    const spots = placeGroundLabels([{ ring: 1, from: 0, to: 100, c: { x: 5, y: 5 }, h: { x: 5, y: 5 }, w: 84, tall: 30 }]);
    expect(spots).toEqual([{ show: false, x: 0, y: 0 }]);
    expect(placeGroundLabels([])).toEqual([]);
  });
});

/**
 * Pets lost on one spot are one pin with the others showing behind it, to the east, and a count
 * (app/lib/pinStacks.js). The words keep clear of a pin, and that is wider than one. On the live page of
 * 2026-12-27 a phone's east side read "lot searched yet" under the pets behind the open pet's pin. Where the
 * words need that room the stack folds to its pin and its count, and the words stay where they were.
 */
describe('where other pets share the spot of the pet whose search is drawn', () => {
  const pin = { x: 0, y: 0 };
  /** The search on the phone that showed it: about 170 px across on a screen 390 px wide. */
  const LIVE_PHONE = { across: 170, w: 84, tall: 30 };

  test.each([
    ['a phone', PHONE],
    ['the phone that showed it', LIVE_PHONE],
    ['the smallest phone', SMALL_PHONE],
  ])('on %s the east side\'s words would lie across the pets behind the pin, and no other side\'s', (_, size) => {
    for (const circle of [CIRCLES.DOG, CIRCLES.CAT]) {
      const labels = labelsOf(circle, size);
      const spots = placeGroundLabels(labels);
      expect(wordBoxes(labels, spots)).toHaveLength(4);
      for (const behind of [1, 2]) {
        const open = stackParts(pin, { behind });
        expect(wordsAcross(wordBoxes(labels, spots), open)).toBe(true);
        labels.forEach((l, i) => expect(wordsAcross([boxOf(l, spots[i])], open)).toBe(l.key === 'east'));
        // Folded, the stack is its pin and its count: every side's words are clear of it, where they stood.
        expect(wordsAcross(wordBoxes(labels, spots), stackParts(pin, { behind, folded: true }))).toBe(false);
      }
    }
  });

  test('on a computer the search has room for both: the pets behind stay', () => {
    for (const circle of [CIRCLES.DOG, CIRCLES.CAT]) {
      const labels = labelsOf(circle, COMPUTER);
      const words = wordBoxes(labels, placeGroundLabels(labels));
      expect(words).toHaveLength(4);
      expect(wordsAcross(words, stackParts(pin, { behind: 2 }))).toBe(false);
    }
  });

  test('whatever the size of the search on the screen, no words lie across a folded stack', () => {
    for (const circle of [CIRCLES.DOG, CIRCLES.CAT]) {
      for (const widened of [false, true]) {
        for (let across = 60; across <= 2400; across += 35) {
          for (const size of [{ w: 84, tall: 30 }, { w: 84, tall: 15 }, { w: 150, tall: 32 }, { w: 190, tall: 32 }]) {
            const labels = labelsOf(circle, { across, ...size, widened });
            const words = wordBoxes(labels, placeGroundLabels(labels));
            for (const countWide of [22, 30, 38]) {
              expect(wordsAcross(words, stackParts(pin, { behind: 2, countWide, folded: true }))).toBe(false);
            }
          }
        }
      }
    }
  });

  test('words that are not drawn ask for no room, and words that only touch do', () => {
    // A widened search on a phone has no words on the map: the pets behind stay.
    const labels = labelsOf(CIRCLES.DOG, { ...PHONE, widened: true });
    const words = wordBoxes(labels, placeGroundLabels(labels));
    expect(words).toEqual([]);
    expect(wordsAcross(words, stackParts(pin, { behind: 2 }))).toBe(false);
    // The pets behind a pin reach 39 px east of its middle: words that start there touch them, and words two
    // pixels on are clear.
    const [faces] = stackParts(pin, { behind: 2 });
    expect(faces.x2).toBe(39);
    expect(wordsAcross([{ x1: 39, x2: 120, y1: -15, y2: 15 }], [faces])).toBe(true);
    expect(wordsAcross([{ x1: 41, x2: 120, y1: -15, y2: 15 }], [faces])).toBe(false);
  });
});
