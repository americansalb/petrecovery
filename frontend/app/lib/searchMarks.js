/**
 * What the marks of a search say: how many flyers are up, how many homes
 * were asked, and which side has no flyer yet (app/lib/searchPins.js
 * keeps the marks). Pure, so the screen can work it out from what the
 * board sent.
 */
import { isSeenCircle } from '@/app/lib/searchRecord';

/** Whether a point is inside an area's outline, [[lat, lng], ...]. */
export function inOutline(point, outline = []) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [aLat, aLng] = outline[i];
    const [bLat, bLng] = outline[j];
    if (aLat > point.lat !== bLat > point.lat && point.lng < ((bLng - aLng) * (point.lat - aLat)) / (bLat - aLat) + aLng) inside = !inside;
  }
  return inside;
}

/** { flyers, homes }: how many marks of each kind. */
export function markCounts(pins = []) {
  return { flyers: pins.filter((p) => p.kind === 'FLYERS').length, homes: pins.filter((p) => p.kind === 'DOORS').length };
}

/**
 * The side of the ground round where the pet was last seen that has no
 * flyer, or null: { id, name } of the first such area. Null too while no
 * flyer is up anywhere, because then every side is missing one and there
 * is nothing to single out.
 */
export function flyerGap(areas = [], pins = []) {
  const flyers = pins.filter((p) => p.kind === 'FLYERS');
  if (!flyers.length) return null;
  const ground = areas.filter((a) => a && !a.earlier && !isSeenCircle(a) && Array.isArray(a.outline) && a.outline.length >= 3);
  const bare = ground.find((a) => !flyers.some((p) => inOutline(p, a.outline)));
  return bare ? { id: bare.id, name: bare.name } : null;
}
