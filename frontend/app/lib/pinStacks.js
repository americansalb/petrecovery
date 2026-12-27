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

/** One line that changes only when the stacks do: the pins are made again when it does, and not before. */
export const stackKey = (stacks) => stacks.map((s) => s.ids.join('+')).join('|');
