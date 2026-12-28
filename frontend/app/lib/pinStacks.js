/**
 * Pets whose pins would lie on top of one another at the size the map is
 * drawn at, gathered into stacks.
 *
 * Founder, 2026-12-27, of six pets lost on one street: "the circles, when
 * we have pets overlapping, the circles are extremely confusing. I don't
 * know what's going on there. You have to have a more elegant way to
 * display it", and of the live map, "thsi is unnaceptable". Those six are
 * test pets, but two pets lost from one home stand on the same spot for
 * real. So pins that would cover each other become one pin with a count,
 * and a tap lists the pets (app/rescue-forces/[id]/(tabs)/ForceMap.js).
 * The same map draws one search at a time, the pet the card is about.
 *
 * Pure: points on the screen in, stacks out.
 */

/** Pins are 42 px across: two whose middles are nearer than this cover most of each other. */
export const STACK_REACH = 40;

/**
 * `points`: [{ id, x, y, rank }] in screen pixels. The lower `rank` leads a
 * stack: the pet whose page is open, then lost pets, then the rest.
 * Returns [{ ids: [the one that leads, ...the rest], x, y }], in an order
 * that does not change with the order the points came in.
 */
export function stackPins(points, { reach = STACK_REACH } = {}) {
  const sorted = [...points].sort((a, b) => a.rank - b.rank || String(a.id).localeCompare(String(b.id)));
  const stacks = [];
  for (const p of sorted) {
    const home = stacks.find((s) => Math.hypot(s.x - p.x, s.y - p.y) < reach);
    if (home) home.ids.push(p.id);
    else stacks.push({ ids: [p.id], x: p.x, y: p.y });
  }
  return stacks;
}

/** How a stack is drawn, in pixels (force.css, which a test reads against these). */
const PIN = 42; // a pin, across
const STEP = 9; // each pet behind shows this much further east
const COUNT = 22; // the count: how tall, and the least it is across
const COUNT_UP = 8; // how far its top is above the pin's
const COUNT_IN = 28; // unfolded: its left, from the pin's left, before the pets behind
const COUNT_OUT = 8; // folded: how far its right is past the pin's right

/**
 * What a stack takes up on the screen beside its own pin: the pets that
 * show behind it, to the east, and its count. `at`: the middle of the pin.
 * `behind`: how many pets show behind (ForceMap.js shows two at most).
 * `countWide`: the count as measured, which grows with its digits.
 * `folded`: the pets behind are put away and the count keeps to the pin.
 * Returns boxes { x1, y1, x2, y2 }.
 *
 * On the live page of 2026-12-27 a phone's "Not searched yet" ran under
 * the pets behind the open pet's pin ("lot searched yet"): the words keep
 * clear of the pin (app/lib/groundLabels.js), and a stack is wider than a
 * pin. So where the words on the ground need that room, the stack folds
 * to its pin and its count, which stand inside what the words keep clear
 * of, and the words stay where they were.
 */
export function stackParts(at, { behind = 0, countWide = COUNT, folded = false } = {}) {
  const wide = Math.max(COUNT, countWide);
  const top = at.y - PIN / 2 - COUNT_UP;
  if (folded) {
    const right = at.x + PIN / 2 + COUNT_OUT;
    return [{ x1: right - wide, x2: right, y1: top, y2: top + COUNT }];
  }
  const parts = [];
  if (behind > 0) parts.push({ x1: at.x - PIN / 2 + STEP, x2: at.x + PIN / 2 + behind * STEP, y1: at.y - PIN / 2, y2: at.y + PIN / 2 });
  const left = at.x - PIN / 2 + COUNT_IN + behind * STEP;
  parts.push({ x1: left, x2: left + wide, y1: top, y2: top + COUNT });
  return parts;
}

/** One line that changes only when the stacks do: the pins are made again when it does, and not before. */
export const stackKey = (stacks) => stacks.map((s) => s.ids.join('+')).join('|');
