/**
 * The names of the Rescue Forces around one, on its map: what a name says
 * and where it goes (app/rescue-forces/[id]/(tabs)/ForceMap.js draws them,
 * app/lib/forceAround.js reads the forces).
 *
 * Founder, 2026-12-27: "we should be showing adjacent rescue forces as well
 * when people are looking at this, but highlighting ours". A neighbour's
 * ground is often off the screen, or under a panel, so its name keeps to
 * the room the panels leave, on the side its force is on. Plain numbers in
 * and out: nothing of the map or the screen is read here.
 */

/** "3 lost", "1 lost", "No pets lost": how many lost pets a neighbouring force is looking for. */
export const lostWords = (n) => (n > 0 ? `${n} lost` : 'No pets lost');

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Where each neighbour's name goes, in the map's own pixels. `items` are
 * `{ w, h, x, y }`: the name's size and where its force is on the screen.
 * `box` is the room names keep to ({ l, t, r, b }) and `origin` the middle
 * of our own area. A force that is on the screen is named where it is.
 * One that is off it is named at the edge of the room, on the straight
 * line from our area to it. A name that would lie over one already placed
 * goes beside it along that edge, or one row further in, and is left out
 * when there is no room. Returns a list as long as `items`: `{ x, y }` or
 * null.
 */
export function placeNames(items, box, origin) {
  const placed = [];
  return items.map((item) => {
    const { w, h } = item;
    const room = { l: box.l + w / 2, t: box.t + h / 2, r: box.r - w / 2, b: box.b - h / 2 };
    if (room.r < room.l || room.b < room.t) return null;
    const o = { x: clamp(origin.x, room.l, room.r), y: clamp(origin.y, room.t, room.b) };
    let s = 1;
    if (item.x > room.r) s = Math.min(s, (room.r - o.x) / (item.x - o.x));
    if (item.x < room.l) s = Math.min(s, (room.l - o.x) / (item.x - o.x));
    if (item.y > room.b) s = Math.min(s, (room.b - o.y) / (item.y - o.y));
    if (item.y < room.t) s = Math.min(s, (room.t - o.y) / (item.y - o.y));
    const first = { x: o.x + (item.x - o.x) * s, y: o.y + (item.y - o.y) * s };
    const free = (c) =>
      c.x >= room.l - 0.5 && c.x <= room.r + 0.5 && c.y >= room.t - 0.5 && c.y <= room.b + 0.5 &&
      !placed.some((q) => Math.abs(c.x - q.x) < (w + q.w) / 2 + 6 && Math.abs(c.y - q.y) < (h + q.h) / 2 + 4);
    // At the sides a name moves up or down; anywhere else it moves sideways, and a full row sends it a row in.
    const upright = (first.x <= room.l + 1 || first.x >= room.r - 1) && first.y > room.t + 1 && first.y < room.b - 1;
    const inward = upright ? (first.x <= (room.l + room.r) / 2 ? 1 : -1) : first.y <= (room.t + room.b) / 2 ? 1 : -1;
    let spot = null;
    for (let row = 0; row < 3 && !spot; row += 1) {
      const base = upright ? { x: first.x + inward * row * (w + 8), y: first.y } : { x: first.x, y: first.y + inward * row * (h + 6) };
      const tries = [base];
      for (const q of placed) {
        if (upright) {
          const step = (h + q.h) / 2 + 6;
          tries.push({ x: base.x, y: q.y + step }, { x: base.x, y: q.y - step });
        } else {
          const step = (w + q.w) / 2 + 8;
          tries.push({ x: q.x + step, y: base.y }, { x: q.x - step, y: base.y });
        }
      }
      const away = (c) => Math.abs(c.x - base.x) + Math.abs(c.y - base.y);
      spot = tries.filter(free).sort((p, q) => away(p) - away(q))[0] || null;
    }
    if (!spot) return null;
    placed.push({ x: spot.x, y: spot.y, w, h });
    return spot;
  });
}
