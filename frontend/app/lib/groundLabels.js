/**
 * Where the words on a search's ground stand on a map, for the size the
 * search has on the screen right now.
 *
 * A pet's page writes on each side of its search when it was searched
 * ("North side, searched 2 hours ago"). The words belong at the heart of
 * their ground, and the pet's own pin stands in the middle of the search.
 * On a phone the whole search is under 200 px across, so the words of the
 * east and west sides ran under the pin and read "Not searche" (seen on the
 * live page, 2026-12-27). So:
 *
 * - a side's words move out along the line from the middle through their
 *   own heart until they are clear of the pin, and never past the end of
 *   their own ground. Where another ring lies beyond, their middle stays a
 *   little inside it, or they would read as the next area's;
 * - a ring is written on only when every one of its areas has room, clear
 *   of the pin and of words already placed, the inner ring first. A ring
 *   with no room goes without: the panel beside the map lists every area,
 *   and the words come back when the map is zoomed in;
 * - where something else stands on a side, such as the place the pet was
 *   last seen with its own label, that side's words move along their arc
 *   until they are clear of it, and stay inside their own side. On the live
 *   page of 2026-12-27 "Seen 1 hour ago" lay across "South side, not
 *   searched yet". A side that cannot stand clear goes without its words,
 *   that one alone.
 *
 * Pure: pixels in, pixels out. The map hands in the middle of the search
 * and the heart of each area as points on the screen, and each label's
 * measured size.
 */

/** How far from the middle of the pet's pin the nearest edge of a label keeps: the pin with its ring, and a gap. */
export const PIN_CLEAR = 32;
/** The least room between two labels. */
const GAP = 2;
/** Where another ring lies beyond, a label's middle stays this far inside the end of its own ground. */
const INSIDE = 8;

/** How far along its arc a label may move to stand clear of something else, in degrees, in the order tried. */
const TURNS = [0, 14, -14, 28, -28];
/** A label keeps this many degrees inside the ends of its own arc. */
const ARC_EDGE = 10;

const apart = (a, b) => a.x2 + GAP <= b.x1 || b.x2 + GAP <= a.x1 || a.y2 + GAP <= b.y1 || b.y2 + GAP <= a.y1;

/** The boxes of the words that are drawn, as placed: `labels` as handed to `placeGroundLabels`, `spots` as it gave them back. */
export const wordBoxes = (labels, spots) =>
  labels
    .map((l, i) => (spots[i]?.show ? { x1: spots[i].x - l.w / 2, x2: spots[i].x + l.w / 2, y1: spots[i].y - l.tall / 2, y2: spots[i].y + l.tall / 2 } : null))
    .filter(Boolean);

/**
 * Whether any of those words would lie across one of these boxes, or touch it. The map asks it of the pets that
 * show behind the pin of a pet whose search is drawn: where the words need that room, the pets behind are put
 * away (`stackParts` in app/lib/pinStacks.js).
 */
export const wordsAcross = (words, boxes) => words.some((w) => boxes.some((b) => !apart(w, b)));

/** Where a label stands when its line from the middle is turned by `turn` degrees, and whether it has room there. */
function spotOn(l, turn, pinClear, inside) {
  const t = (turn * Math.PI) / 180;
  const hx = l.h.x - l.c.x;
  const hy = l.h.y - l.c.y;
  const dx = hx * Math.cos(t) - hy * Math.sin(t);
  const dy = hx * Math.sin(t) + hy * Math.cos(t);
  const d = Math.hypot(dx, dy);
  if (!d || !(l.from + l.to > 0)) return null;
  const ux = dx / d;
  const uy = dy / d;
  // The least distance at which a box this size, on this line, has every point clear of the pin.
  const need = pinClear + Math.abs(ux) * (l.w / 2) + Math.abs(uy) * (l.tall / 2);
  const at = Math.max(d, need);
  // Where its own ground ends on this line, in pixels: the heart is halfway between `from` and `to`.
  const end = (d * 2 * l.to) / (l.from + l.to);
  const x = l.c.x + ux * at;
  const y = l.c.y + uy * at;
  return { x, y, fits: at <= end - inside, box: { x1: x - l.w / 2, x2: x + l.w / 2, y1: y - l.tall / 2, y2: y + l.tall / 2 } };
}

/**
 * `labels`: [{ ring, from, to (metres from the middle), c: { x, y } (the
 * middle of the search), h: { x, y } (the heart of the area), w, tall,
 * span (how many degrees of arc the area takes; without it the label keeps
 * to its line) }]. `avoid`: boxes { x1, y1, x2, y2 } of whatever else
 * stands on the ground. Returns, in the same order, { show, x, y }: whether
 * the label is drawn, and where its middle goes.
 */
export function placeGroundLabels(labels, { pinClear = PIN_CLEAR, avoid = [] } = {}) {
  const out = labels.map(() => ({ show: false, x: 0, y: 0 }));
  const placed = [];
  const rings = [...new Set(labels.map((l) => l.ring))].sort((a, b) => a - b);
  const outermost = rings[rings.length - 1];
  for (const ring of rings) {
    const spots = [];
    let room = true;
    const inside = ring === outermost ? 0 : INSIDE;
    labels.forEach((l, i) => {
      if (l.ring !== ring) return;
      const straight = spotOn(l, 0, pinClear, inside);
      if (!straight || !straight.fits) {
        room = false;
        return;
      }
      // Along its arc, the first place that is clear of what else stands on the ground and of the words
      // already placed. With nothing in the way that is its own heart.
      const reach = Math.max(0, (l.span || 0) / 2 - ARC_EDGE);
      const clear = (spot) => avoid.every((box) => apart(spot.box, box)) && spots.every((o) => apart(spot.box, o.box));
      const found = TURNS.filter((turn) => Math.abs(turn) <= reach || turn === 0)
        .map((turn) => spotOn(l, turn, pinClear, inside))
        .find((spot) => spot && spot.fits && clear(spot));
      const spot = found || straight;
      spots.push({ i, x: spot.x, y: spot.y, box: spot.box, blocked: !avoid.every((box) => apart(spot.box, box)) });
    });
    if (room) room = spots.every((s, n) => placed.every((p) => apart(s.box, p)) && spots.slice(0, n).every((o) => apart(s.box, o.box)));
    if (!room) continue;
    for (const s of spots) {
      // A side with something across its words and no clear place on its arc goes without, that one alone.
      if (!s.blocked) out[s.i] = { show: true, x: s.x, y: s.y };
      placed.push(s.box);
    }
  }
  return out;
}
