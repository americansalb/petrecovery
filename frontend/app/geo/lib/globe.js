/**
 * The arithmetic of a globe on a flat screen (components/earth).
 *
 * A view is `{ lng, lat, r, cx, cy }`: the point facing you in degrees, the
 * globe's radius and its middle in CSS pixels. The picture (engine.js) and
 * everything drawn over it use this one projection, so a pin sits on the
 * place it was put.
 */

export const RAD = Math.PI / 180;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
export const wrapLng = (lng) => ((((lng + 180) % 360) + 360) % 360) - 180;

/** A place as a point on a ball of radius one. */
export function unit(lng, lat) {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lng * RAD), Math.sin(lat * RAD), c * Math.cos(lng * RAD)];
}
export function toLngLat([x, y, z]) {
  return { lng: Math.atan2(x, z) / RAD, lat: Math.asin(clamp(y, -1, 1)) / RAD };
}

/** The turn a view asks for, worked out once a frame. */
export function turn({ lng, lat }) {
  return { sl: Math.sin(lng * RAD), cl: Math.cos(lng * RAD), sp: Math.sin(lat * RAD), cp: Math.cos(lat * RAD) };
}
/** A point on the ball after the turn: right, up, and toward you. */
export function facing(x, y, z, t) {
  const c = z * t.cl + x * t.sl;
  return [x * t.cl - z * t.sl, y * t.cp - c * t.sp, y * t.sp + c * t.cp];
}

/** Where a place is on the screen, and how squarely it faces you (below 0 it is round the back). */
export function project(lng, lat, view) {
  const [x, y, z] = facing(...unit(lng, lat), turn(view));
  return { x: view.cx + x * view.r, y: view.cy - y * view.r, z };
}

/** The place under a point of the screen, or null off the edge of the Earth. */
export function unproject(x, y, view) {
  const u = (x - view.cx) / view.r;
  const v = (view.cy - y) / view.r;
  const d = u * u + v * v;
  if (d > 1) return null;
  const z = Math.sqrt(1 - d);
  const { sl, cl, sp, cp } = turn(view);
  const c = z * cp - v * sp;
  return toLngLat([u * cl + c * sl, v * cp + z * sp, c * cl - u * sl]);
}

/** Web map zoom for a radius, so rules written for flat maps still hold. */
export const zoomOf = (r) => Math.log2((r * 2 * Math.PI) / 256);

/** The circle on the ball that holds every point: its middle, and its size in radians. */
export function boundingCap(points) {
  if (!points.length) return null;
  const sum = [0, 0, 0];
  for (const p of points) for (let i = 0; i < 3; i++) sum[i] += p[i];
  let length = Math.hypot(...sum);
  let middle = length > 1e-6 ? sum.map((n) => n / length) : points[0];
  // The average leans toward wherever the points are thickest (a long border
  // has hundreds, a pin has one). Step toward the farthest until it is centred.
  let far = 0;
  for (let step = 0; step < 60; step++) {
    let farthest = null;
    let least = 2;
    for (const p of points) {
      const dot = p[0] * middle[0] + p[1] * middle[1] + p[2] * middle[2];
      if (dot < least) {
        least = dot;
        farthest = p;
      }
    }
    far = Math.acos(clamp(least, -1, 1));
    const by = 0.5 / (step + 2);
    middle = middle.map((n, i) => n + (farthest[i] - n) * by);
    length = Math.hypot(...middle) || 1;
    middle = middle.map((n) => n / length);
  }
  return { ...toLngLat(middle), angle: far };
}

/** The view that shows a cap inside a free area of this size. */
export function viewFor(cap, { width, height, cx, cy }, { least, most, fill = 0.8 }) {
  const half = (Math.min(width, height) / 2) * fill;
  const angle = Math.max(0.004, cap.angle);
  const r = angle > 1.25 ? least : half / Math.sin(angle);
  return { lng: cap.lng, lat: clamp(cap.lat, -78, 78), r: clamp(r, least, most), cx, cy };
}

/**
 * A line from one place to another over the ground, as points on the ball
 * lifted by `h`: higher in the middle, and higher the farther it goes.
 */
export function arc(from, to, steps = 64) {
  const a = unit(from.lng, from.lat);
  const b = unit(to.lng, to.lat);
  const w = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  const s = Math.sin(w);
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [p, q] = s < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * w) / s, Math.sin(t * w) / s];
    out.push([a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, 1 + Math.sin(Math.PI * t) * w * 0.14]);
  }
  return out;
}

/** A circle on the ground, for a language drawn as a disc. */
export function disc({ lng, lat, radiusKm }, steps = 72) {
  const m = unit(lng, lat);
  const angle = Math.min(1.5, radiusKm / 6371);
  // Any two directions square to the middle and to each other.
  const east = [Math.cos(lng * RAD), 0, -Math.sin(lng * RAD)];
  const north = [m[1] * east[2] - m[2] * east[1], m[2] * east[0] - m[0] * east[2], m[0] * east[1] - m[1] * east[0]];
  const ring = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push(m.map((n, k) => n * Math.cos(angle) + (east[k] * Math.cos(a) + north[k] * Math.sin(a)) * Math.sin(angle)));
  }
  return ring;
}

/** Part of the way from one view to another, the short way round. */
export function between(a, b, t) {
  const mix = (p, q) => p + (q - p) * t;
  return {
    lng: a.lng + wrapLng(b.lng - a.lng) * t,
    lat: mix(a.lat, b.lat),
    r: Math.exp(mix(Math.log(a.r), Math.log(b.r))),
    cx: mix(a.cx, b.cx),
    cy: mix(a.cy, b.cy),
  };
}
