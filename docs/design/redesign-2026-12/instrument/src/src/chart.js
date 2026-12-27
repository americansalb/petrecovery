'use strict';
/* The chart: every map in this direction is drawn here, as SVG, from the same few rules.
   townChart   a town at about ten miles across. A search is drawn as its dial, the way a chart draws an airfield.
   groundChart a neighborhood at about half a mile across. The dial is the ground itself.
   dial        the search as an instrument: the circle of ground, area by area.
   Everything is cut to the frame when it is drawn, so nothing in the page runs past its edge. */

const n1 = (n) => String(Math.round(n * 10) / 10);
const P = (p) => `${n1(p[0])} ${n1(p[1])}`;
const poly = (pts, close) => (pts.length ? 'M' + pts.map(P).join('L') + (close ? 'Z' : '') : '');

/* ------------------------------------------------------------------ geometry */

/** A smooth line through points (Catmull-Rom), as a dense run of points. */
function flatten(pts, step = 3) {
  if (pts.length < 3) return pts.slice();
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n, m = 1 - t;
      out.push([m * m * m * p1[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * p2[0], m * m * m * p1[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * p2[1]]);
    }
  }
  return out;
}

/** One segment cut to a box (Liang-Barsky), or null when it lies outside. */
function clipSeg(a, b, box) {
  const [x0, y0, x1, y1] = box;
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  const edge = (p, q) => { if (p === 0) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
  if (!edge(-dx, a[0] - x0) || !edge(dx, x1 - a[0]) || !edge(-dy, a[1] - y0) || !edge(dy, y1 - a[1])) return null;
  return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
}

/** A run of points cut to a box: the pieces left inside, as one path. */
function lineIn(pts, box) {
  let d = '', last = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const s = clipSeg(pts[i], pts[i + 1], box);
    if (!s) { last = null; continue; }
    if (last && Math.abs(last[0] - s[0][0]) < 0.01 && Math.abs(last[1] - s[0][1]) < 0.01) d += `L${P(s[1])}`;
    else d += `M${P(s[0])}L${P(s[1])}`;
    last = s[1];
  }
  return d;
}

/** A polygon cut to a box (Sutherland-Hodgman). */
function polyIn(pts, box) {
  const [x0, y0, x1, y1] = box;
  const cut = (list, inside, cross) => {
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const a = list[i], b = list[(i + 1) % list.length], ia = inside(a), ib = inside(b);
      if (ia && ib) out.push(b); else if (ia && !ib) out.push(cross(a, b)); else if (!ia && ib) { out.push(cross(a, b)); out.push(b); }
    }
    return out;
  };
  const atX = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
  const atY = (y) => (a, b) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
  let l = pts;
  l = cut(l, (p) => p[0] >= x0, atX(x0)); if (!l.length) return [];
  l = cut(l, (p) => p[0] <= x1, atX(x1)); if (!l.length) return [];
  l = cut(l, (p) => p[1] >= y0, atY(y0)); if (!l.length) return [];
  l = cut(l, (p) => p[1] <= y1, atY(y1));
  return l;
}

/** A line given a width: the polygon of its two sides. w is a number, or a function of the point's index. */
function band(pts, w) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const h = (typeof w === 'function' ? w(i, pts.length) : w) / 2;
    L.push([pts[i][0] - dy * h, pts[i][1] + dx * h]); R.push([pts[i][0] + dy * h, pts[i][1] - dx * h]);
  }
  return L.concat(R.reverse());
}
const bandIn = (pts, w, box) => poly(polyIn(band(pts, w), box), true);

/** A point r from a centre on a bearing, clockwise from north. */
const polar = (cx, cy, r, b) => { const t = (b * Math.PI) / 180; return [cx + r * Math.sin(t), cy - r * Math.cos(t)]; };
const circlePts = (cx, cy, r, n = 180) => Array.from({ length: n + 1 }, (_, i) => polar(cx, cy, r, (i * 360) / n));

function wedge(cx, cy, r0, r1, a, b) {
  const span = (((b - a) % 360) + 360) % 360 || 360;
  const large = span > 180 ? 1 : 0;
  return `M${P(polar(cx, cy, r1, a))}A${n1(r1)} ${n1(r1)} 0 ${large} 1 ${P(polar(cx, cy, r1, a + span))}L${P(polar(cx, cy, r0, a + span))}A${n1(r0)} ${n1(r0)} 0 ${large} 0 ${P(polar(cx, cy, r0, a))}Z`;
}
const disc = (cx, cy, r) => `M${n1(cx - r)} ${n1(cy)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;

/* ------------------------------------------------------------------ the search */

const SIDES = { n: [315, 45], e: [45, 135], s: [135, 225], w: [225, 315] };
const MID_RATIO = 34 / 92; // the middle against the edge of the search, as the desk's dial draws it

/** The five areas of a search as paths, round a centre, with an edge radius R in px. */
function areas(cx, cy, R, search) {
  const r = R * MID_RATIO;
  const rank = (k) => { const st = search.areas[k].state; return k === search.next && st !== 'on' ? 3 : st === 'on' ? 2 : st === 'done' ? 1 : 0; };
  const keys = ['w', 's', 'e', 'n', 'mid'].sort((a, b) => rank(a) - rank(b));
  let out = '';
  for (const k of keys) {
    const a = search.areas[k];
    const d = k === 'mid' ? disc(cx, cy, r) : wedge(cx, cy, r, R, SIDES[k][0], SIDES[k][1]);
    const isNext = k === search.next && a.state !== 'on';
    const cls = a.state === 'on' ? 'a-on' : a.state === 'done' ? 'a-done' : isNext ? 'a-next' : 'a-none';
    const op = a.state === 'done' ? ` style="fill-opacity:${(0.1 + 0.62 * (a.strength || 0)).toFixed(2)}"` : '';
    out += `<path class="a ${cls}${isNext && a.state === 'done' ? ' a-next-edge' : ''}"${op} d="${d}"/>`;
  }
  return out;
}

/** The dial on its own. size in px. */
function dial({ size = 64, search, bezel = size >= 88, letters = size >= 120, cls = '', title = '' }) {
  const V = bezel ? 244 : 200;
  const c = V / 2, R = 92;
  const k = size / V; // px per unit
  const u = (px) => px / k; // a length in px, in the dial's units
  let g = '';
  if (bezel) {
    g += `<circle class="d-bezel" cx="${c}" cy="${c}" r="${n1(c - u(0.75))}"/>`;
    for (let b = 0; b < 360; b += 15) {
      const long = b % 90 === 0;
      g += `<path class="d-tick${long ? ' d-tick-l' : ''}" d="M${P(polar(c, c, c - u(long ? 9 : 5.5), b))}L${P(polar(c, c, c - u(1), b))}"/>`;
    }
  }
  g += areas(c, c, R, search);
  if (letters) {
    for (const [k2, L] of [['n', 'N'], ['e', 'E'], ['s', 'S'], ['w', 'W']]) {
      const [x, y] = polar(c, c, (R * (1 + MID_RATIO)) / 2, (SIDES[k2][0] + 45) % 360);
      g += `<text class="d-letter" x="${n1(x)}" y="${n1(y)}" font-size="${n1(u(13))}" text-anchor="middle" dominant-baseline="central">${L}</text>`;
    }
  }
  for (const s of search.sightings || []) {
    const [x, y] = polar(c, c, R * Math.min(1, s.dist), s.bearing);
    if (size >= 56) g += `<circle class="d-seen-ring" cx="${n1(x)}" cy="${n1(y)}" r="${n1(Math.max(R * 0.22, u(6)))}"/>`;
    g += `<circle class="d-seen" cx="${n1(x)}" cy="${n1(y)}" r="${n1(Math.max(6, u(2.6)))}"/>`;
  }
  g += `<circle class="d-lost" cx="${c}" cy="${c}" r="${n1(Math.max(7, u(3)))}"/>`;
  return `<svg class="dial ${cls}" width="${size}" height="${size}" viewBox="0 0 ${V} ${V}" role="img" aria-label="${title || search.aria}">${g}</svg>`;
}

/* ------------------------------------------------------------------ the town */

// Miles east and north of the Texas Capitol. Drawn to be believable, not to navigate by.
const AUSTIN = {
  lake: [[-5.6, 3.4], [-4.6, 2.7], [-4.0, 2.62], [-3.4, 2.4], [-2.95, 1.9], [-2.73, 1.36], [-2.6, 0.95], [-2.35, 0.5], [-2.05, 0.15], [-1.84, -0.06], [-1.6, -0.35], [-1.37, -0.55], [-0.95, -0.62], [-0.53, -0.79], [-0.26, -0.9], [0.02, -1.22], [0.29, -1.64], [0.62, -1.74], [1.0, -1.64], [1.59, -1.68], [2.2, -1.84], [3.0, -1.72], [3.8, -1.98], [4.6, -2.3], [5.8, -2.2]],
  lakeW: [0.09, 0.09, 0.1, 0.1, 0.1, 0.11, 0.13, 0.14, 0.14, 0.15, 0.16, 0.17, 0.15, 0.15, 0.15, 0.16, 0.18, 0.2, 0.2, 0.18, 0.07, 0.07, 0.07, 0.07, 0.07],
  creeks: [
    [[-4.4, -2.9], [-3.6, -2.25], [-3.0, -1.8], [-2.55, -1.3], [-2.2, -1.02], [-1.85, -0.74], [-1.55, -0.6], [-1.37, -0.55]], // Barton
    [[-0.78, 5.6], [-0.66, 4.6], [-0.6, 3.6], [-0.62, 2.9], [-0.6, 2.54], [-0.72, 1.9], [-0.76, 1.2], [-0.69, 0.47], [-0.6, -0.1], [-0.72, -0.66]], // Shoal
    [[0.62, 2.8], [0.42, 1.9], [0.25, 1.1], [0.32, 0.3], [0.22, -0.5], [0.12, -1.3]], // Waller
    [[2.9, 2.6], [2.4, 1.2], [2.3, 0.0], [2.1, -1.0], [1.9, -1.72]], // Boggy
    [[-1.3, -4.6], [-1.15, -3.4], [-0.95, -2.4], [-0.72, -1.6], [-0.56, -0.86]], // West Bouldin
  ],
  parks: [
    [[-2.42, -0.5], [-2.25, -0.2], [-1.86, -0.24], [-1.5, -0.42], [-1.42, -0.62], [-1.62, -0.84], [-1.82, -0.98], [-2.26, -0.9]], // Zilker
    [[-0.84, 1.15], [-0.66, 1.2], [-0.6, 0.5], [-0.56, 0.2], [-0.74, 0.18], [-0.82, 0.6]], // Pease
    [[-4.4, -2.7], [-3.5, -1.95], [-2.9, -1.45], [-2.5, -1.02], [-2.3, -1.12], [-2.8, -1.75], [-3.4, -2.35], [-4.3, -3.1]], // Barton Creek greenbelt
    [[1.3, -1.86], [1.9, -1.9], [2.3, -2.1], [2.2, -2.5], [1.5, -2.4]], // Guerrero
    [[1.95, 1.2], [2.35, 1.25], [2.4, 1.6], [2.0, 1.62]], // Mueller
    [[-3.2, 3.5], [-2.6, 3.2], [-2.3, 3.6], [-2.6, 4.1], [-3.1, 4.0]], // above Lake Austin
  ],
  hwy: [
    { n: '1', at: [-0.95, 3.52], pts: [[-0.35, 6.6], [-0.57, 5.4], [-0.93, 4.13], [-0.97, 2.9], [-1.24, 2.19], [-1.72, 0.8], [-1.84, -0.06], [-2.2, -0.8], [-2.7, -1.4], [-3.13, -1.84], [-3.6, -2.6], [-3.95, -3.6], [-4.3, -5]] },
    { n: '35', at: [1.0, 1.08], pts: [[2.75, 6.6], [2.35, 4.44], [2.02, 3.26], [1.81, 2.23], [1.2, 1.36], [0.62, 0.37], [0.31, -0.57], [0.29, -1.7], [0.1, -2.3], [0.02, -2.88], [-0.57, -3.84], [-0.85, -5.2]] },
    { n: '183', at: [-1.1, 5.72], pts: [[-5.2, 7.0], [-2.6, 6.2], [-0.35, 5.5], [1.2, 4.85], [2.35, 4.44], [3.6, 3.3], [4.3, 1.6], [4.55, -0.4], [4.3, -2.6], [3.8, -4.4]] },
    { n: '290', at: [3.5, 3.3], pts: [[2.02, 3.26], [3.2, 3.3], [4.6, 3.38], [6, 3.5]] },
    { n: '71', at: [1.6, -3.76], pts: [[-5.4, -3.3], [-3.6, -3.55], [-0.57, -3.84], [1.2, -3.78], [2.8, -3.6], [4.3, -3.0], [6, -2.8]] },
    { n: '360', at: [-4.17, 0.9], pts: [[-5.0, 4.9], [-4.6, 3.6], [-4.3, 2.0], [-4.12, 0.4], [-3.9, -1.2], [-3.6, -2.6]] },
  ],
  art: [
    [[1.63, 4.78], [0.83, 3.57], [0.35, 2.6], [-0.2, 2.0], [-0.34, 1.47], [-0.69, 0.37], [-0.74, 0.12], [-0.85, -0.42], [-0.95, -0.62], [-1.0, -0.82], [-1.59, -2.08], [-2.78, -3.22], [-3.5, -4.3]], // Lamar
    [[0, 0], [-0.13, -0.45], [-0.26, -0.9], [-0.74, -2.43], [-1.35, -3.57], [-1.8, -4.8]], // Congress
    [[-0.42, -0.84], [-0.25, 0.4], [-0.07, 1.06], [0.44, 2.47], [0.7, 3.2], [0.83, 3.57]], // Guadalupe
    [[-0.15, 2.2], [-0.02, 2.85], [0.05, 3.8], [0.3, 4.9], [0.56, 5.75], [0.7, 6.6]], // Burnet
    [[-0.97, 2.9], [-0.6, 2.75], [-0.02, 2.62], [0.44, 2.47], [1.0, 2.3], [1.5, 2.2]], // 45th
    [[-1.24, 2.19], [-0.6, 2.1], [-0.2, 2.0], [0.6, 1.85], [1.3, 1.72]], // 38th
    [[-2.6, 1.0], [-1.72, 0.8], [-0.69, 0.37], [0, 0.22], [0.62, 0.1]], // Enfield and 15th
    [[-0.66, 0.62], [0.0, 0.5], [0.62, 0.37], [1.8, 0.42], [3.2, 0.55]], // MLK
    [[-1.9, 0.2], [-1.3, -0.22], [-0.85, -0.36], [0.31, -0.57], [1.4, -0.75], [2.7, -0.95]], // 5th, 6th, 7th
    [[-1.0, -0.5], [-0.4, -0.72], [0.1, -1.02], [0.42, -1.22], [1.2, -1.3], [2.2, -1.38]], // Cesar Chavez
    [[-2.3, -0.62], [-1.6, -0.72], [-1.0, -0.82], [-0.4, -0.98], [0.2, -1.95], [1.2, -2.25], [2.6, -2.45]], // Barton Springs and Riverside
    [[-0.53, -0.79], [-0.72, -1.6], [-0.95, -2.5], [-1.6, -3.7], [-2.0, -4.8]], // South 1st
    [[-2.1, -1.95], [-1.59, -2.08], [-0.74, -2.43], [0.02, -2.88], [1.5, -3.1], [2.8, -3.2]], // Oltorf
    [[0.9, 3.75], [1.81, 2.23], [2.35, 0.9], [2.55, -0.4], [2.45, -1.4]], // Airport
    [[-0.93, 4.13], [0.05, 3.8], [0.83, 3.57], [2.02, 3.26]], // Koenig
    [[-0.93, 4.13], [-2.2, 4.6], [-3.6, 5.3], [-5, 5.6]], // 2222 west
    [[-2.0, -0.42], [-3.2, -0.3], [-4.12, 0.1], [-5.4, 0.3]], // Bee Cave
  ],
  minor: [
    [[-2.25, 1.9], [-2.22, 1.2], [-2.3, 0.6]], [[-2.4, 1.32], [-1.5, 1.05], [-0.72, 0.9]], [[-2.7, 1.2], [-1.9, 0.2]],
    [[-0.72, 0.95], [-0.1, 0.95], [0.55, 0.86], [1.2, 0.9]], [[0.55, 0.9], [0.66, 2.0], [0.78, 3.2]], [[0.35, -0.9], [0.5, 0.6], [0.72, 1.6], [1.2, 2.4]],
    [[0.05, -0.05], [0.62, -0.15], [1.25, -0.1], [2.6, -0.3]], [[0.7, 0.8], [2.2, 1.2], [3.5, 1.9]], [[0.9, 2.9], [1.81, 2.62], [3.2, 2.4]],
    [[1.75, 0.6], [1.66, -0.8], [1.6, -1.68], [1.5, -3.2]], [[1.25, 0.5], [1.25, -1.3]], [[-0.62, 2.0], [-0.64, 4.0], [-0.76, 5.0]],
    [[0.05, 3.4], [0.7, 3.2], [1.4, 3.0]], [[-0.57, 5.4], [0.56, 5.3], [1.3, 5.0]], [[-1.02, -0.9], [-1.3, -1.6], [-1.6, -2.1]],
    [[-2.2, -1.02], [-2.05, -1.5], [-2.1, -1.95], [-2.5, -2.9]], [[0.02, -1.22], [-0.2, -1.7], [-0.3, -2.6]], [[0.6, -1.9], [0.7, -3.0], [0.6, -3.8]],
    [[-3.6, 1.8], [-3.0, 1.2], [-2.6, 1.0]], [[-3.1, -0.3], [-3.0, -1.2], [-3.13, -1.84]], [[2.4, 2.4], [3.3, 1.2], [3.5, 0.2], [3.4, -1.2]],
    [[-1.6, 3.4], [-1.24, 2.19]], [[-1.9, 4.2], [-1.6, 3.4], [-0.97, 2.9]], [[-2.2, 2.6], [-1.24, 2.19]], [[1.2, 4.85], [1.3, 3.9], [1.4, 3.0]],
    [[-1.59, -2.08], [-2.4, -2.3], [-3.13, -1.84]], [[-0.95, -2.5], [-1.9, -2.9], [-2.78, -3.22]], [[2.2, -1.38], [2.3, -2.4], [2.2, -3.4]],
  ],
  districts: {
    DOWNTOWN: [-0.02, -0.5], 'HYDE PARK': [0.95, 2.72], TARRYTOWN: [-1.95, 1.42], ZILKER: [-1.96, -0.6], 'EAST AUSTIN': [2.2, -0.95],
    'TRAVIS HEIGHTS': [0.25, -2.72], MUELLER: [2.75, 1.42], ALLANDALE: [-0.85, 4.62], 'BARTON HILLS': [-2.95, -2.62], WESTLAKE: [-3.5, 0.45],
    CRESTVIEW: [1.3, 4.22], 'SOUTH LAMAR': [-1.9, -2.6], MONTOPOLIS: [3.2, -2.5], ROSEDALE: [-0.3, 2.3], 'BOULDIN CREEK': [-1.2, -1.45], BRENTWOOD: [0.45, 3.9],
  },
  water: { 'LADY BIRD LAKE': [1.02, -1.47], 'LAKE AUSTIN': [-3.65, 2.72] },
};

const LAT0 = 30.2747, LNG0 = -97.7404, MI_LAT = 69.0, MI_LNG = 59.6;
const CAPS_W = 10.4; // a capital of a 13 px label with its spacing, in px

/**
 * A town chart. Returns { svg, W, H, at } where at([x, y]) gives a place in percent of the frame,
 * for words laid over it in HTML.
 */
function townChart(o) {
  const { W, H, cx = 0, cy = 0, s, id = 'tc', districts = [], water = ['LADY BIRD LAKE'], place = {}, fine = false, shields = ['1', '35', '183'], grat = true,
    searches = [], found = [], you = null, ring = null, leaders = [], scale = true, north = true } = o;
  const X = (x) => W / 2 + (x - cx) * s, Y = (y) => H / 2 - (y - cy) * s;
  const pt = (p) => [X(p[0]), Y(p[1])];
  const box = [0, 0, W, H];
  const line = (pts) => lineIn(flatten(pts.map(pt)), box);
  let g = `<defs><pattern id="${id}-dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="0.7" class="c-dot"/></pattern></defs>`;
  g += `<rect class="c-ground" width="${W}" height="${H}"/>`;

  // the grid of the chart: a line every 0.05 of a degree
  const xs = [], ys = [];
  if (grat) {
    for (let i = 0; i <= 10; i++) { const lng = -98.0 + i * 0.05, x = X((lng - LNG0) * MI_LNG); if (x > 0 && x < W) { xs.push([x, lng]); g += `<path class="c-grat" d="M${n1(x)} 0V${H}"/>`; } }
    for (let i = 0; i <= 7; i++) { const lat = 30.1 + i * 0.05, y = Y((lat - LAT0) * MI_LAT); if (y > 0 && y < H) { ys.push([y, lat]); g += `<path class="c-grat" d="M0 ${n1(y)}H${W}"/>`; } }
  }
  for (const p of AUSTIN.parks) { const d = poly(polyIn(p.map(pt), box), true); if (d) g += `<path class="c-park" fill="url(#${id}-dots)" d="${d}"/>`; }

  // water: the lake as a band with an edge, creeks as lines
  const lakePts = flatten(AUSTIN.lake.map(pt), 4);
  const lakeW = (extra) => (i, n) => { const f = (i / (n - 1)) * (AUSTIN.lakeW.length - 1), a = Math.floor(f), b = Math.min(AUSTIN.lakeW.length - 1, a + 1); return (AUSTIN.lakeW[a] + (AUSTIN.lakeW[b] - AUSTIN.lakeW[a]) * (f - a)) * s + extra; };
  g += `<path class="c-water-edge-f" d="${bandIn(lakePts, lakeW(1.8), box)}"/><path class="c-water-f" d="${bandIn(lakePts, lakeW(0), box)}"/>`;
  for (const c of AUSTIN.creeks) g += `<path class="c-creek" d="${line(c)}"/>`;

  if (fine) {
    // the downtown grid, turned 16 degrees as Congress Avenue is
    const a = (16 * Math.PI) / 180, ux = Math.sin(a), uy = Math.cos(a), vx = Math.cos(a), vy = -Math.sin(a);
    let d = '';
    for (let i = -5; i <= 6; i++) { const b = [-0.13 + vx * i * 0.115, -0.42 + vy * i * 0.115]; d += lineIn([pt([b[0] - ux * 0.52, b[1] - uy * 0.52]), pt([b[0] + ux * 0.92, b[1] + uy * 0.92])], box); }
    for (let j = -4; j <= 8; j++) { const b = [-0.13 + ux * j * 0.115, -0.42 + uy * j * 0.115]; d += lineIn([pt([b[0] - vx * 0.62, b[1] - vy * 0.62]), pt([b[0] + vx * 0.72, b[1] + vy * 0.72])], box); }
    g += `<path class="c-fine" d="${d}"/>`;
  }
  g += `<path class="c-minor" d="${AUSTIN.minor.map(line).join('')}"/>`;
  g += `<path class="c-art" d="${AUSTIN.art.map(line).join('')}"/>`;
  const hw = AUSTIN.hwy.map((h) => flatten(h.pts.map(pt), 4));
  g += `<path class="c-hwy-edge-f" d="${hw.map((p) => bandIn(p, 4.4, box)).join('')}"/><path class="c-hwy-f" d="${hw.map((p) => bandIn(p, 2.2, box)).join('')}"/>`;

  // words on the chart
  const words = (name, at, cls) => {
    const [x, y] = pt(place[name] || at), half = (name.length * CAPS_W) / 2;
    if (x - half < 8 || x + half > W - 8 || y < 30 || y > H - 22) return '';
    return `<text class="c-label ${cls}" x="${n1(x)}" y="${n1(y)}" text-anchor="middle">${name}</text>`;
  };
  for (const name of water) g += words(name, AUSTIN.water[name], 'c-label-w');
  for (const name of districts) g += words(name, AUSTIN.districts[name], 'c-label-d');
  for (const h of AUSTIN.hwy) {
    if (!shields.includes(h.n)) continue;
    const [x, y] = pt(place['hwy' + h.n] || h.at); const w = h.n.length * 7.8 + 9;
    if (x < 20 || x > W - 20 || y < 20 || y > H - 20) continue;
    g += `<rect class="c-shield" x="${n1(x - w / 2)}" y="${n1(y - 9)}" width="${n1(w)}" height="18" rx="2"/><text class="c-shield-t" x="${n1(x)}" y="${n1(y + 0.5)}" text-anchor="middle" dominant-baseline="central">${h.n}</text>`;
  }

  // the alert area of the person looking: a dotted circle
  if (ring) {
    const [x, y] = pt(ring.at);
    g += `<path class="c-ring-f" d="${poly(polyIn(circlePts(x, y, ring.mi * s), box), true)}"/><path class="c-ring" d="${lineIn(circlePts(x, y, ring.mi * s), box)}"/>`;
    if (ring.label) { const [lx, ly] = polar(x, y, ring.mi * s, ring.labelAt ?? 62); g += `<text class="c-mono c-halo" x="${n1(lx + (ring.dx ?? 7))}" y="${n1(ly + (ring.dy ?? 0))}" text-anchor="${ring.anchor || 'start'}" dominant-baseline="central">${ring.label}</text>`; }
  }
  for (const l of leaders) {
    const a = pt(l.from), b = pt(l.to);
    g += `<path class="c-lead${l.dash ? ' c-lead-d' : ''}" d="${lineIn([a, b], box)}"/>`;
    if (l.label) { const t = l.t ?? 0.5, mx = a[0] + (b[0] - a[0]) * t, my = a[1] + (b[1] - a[1]) * t; g += `<text class="c-mono c-dist c-halo" x="${n1(mx + (l.dx ?? 7))}" y="${n1(my + (l.dy ?? 0))}" text-anchor="${l.anchor || 'start'}" dominant-baseline="central">${l.label}</text>`; }
  }

  // found pets: a blue diamond
  for (const f of found) { const [x, y] = pt(f.at); g += `<path class="c-found" d="M${n1(x)} ${n1(y - 9)}L${n1(x + 9)} ${n1(y)}L${n1(x)} ${n1(y + 9)}L${n1(x - 9)} ${n1(y)}Z"/>`; }
  // each open search: its dial, at a fixed size
  for (const q of searches) {
    const [x, y] = pt(q.at); const R = q.r || 19;
    g += `<g class="sym"><circle class="c-sym" cx="${n1(x)}" cy="${n1(y)}" r="${n1(R + 5)}"/>${areas(x, y, R, q.search)}`;
    for (const sg of q.search.sightings || []) { const [sx, sy] = polar(x, y, R * Math.min(1, sg.dist), sg.bearing); g += `<circle class="d-seen" cx="${n1(sx)}" cy="${n1(sy)}" r="3.2"/>`; }
    g += `<circle class="d-lost" cx="${n1(x)}" cy="${n1(y)}" r="3.4"/></g>`;
  }
  if (you) { const [x, y] = pt(you.at); g += `<circle class="c-you-halo" cx="${n1(x)}" cy="${n1(y)}" r="8.5"/><circle class="c-you" cx="${n1(x)}" cy="${n1(y)}" r="4"/>`; }

  // the frame: ticks every hundredth of a degree, figures on the grid lines
  if (grat) {
    let t = '';
    for (let i = 0; i <= 50; i++) { const x = X((-98.0 + i * 0.01 - LNG0) * MI_LNG); if (x > 2 && x < W - 2) t += `M${n1(x)} 0v5M${n1(x)} ${H}v-5`; }
    for (let i = 0; i <= 35; i++) { const y = Y((30.1 + i * 0.01 - LAT0) * MI_LAT); if (y > 2 && y < H - 2) t += `M0 ${n1(y)}h5M${W} ${n1(y)}h-5`; }
    g += `<path class="c-tick" d="${t}"/>`;
    for (const [x, lng] of xs) if (x > 8 && x < W - 96) g += `<text class="c-mono c-edge" x="${n1(x + 5)}" y="18">${Math.abs(lng).toFixed(2)}°W</text>`;
    for (const [y, lat] of ys) if (y > 44 && y < H - 40) g += `<text class="c-mono c-edge" x="9" y="${n1(y - 6)}">${lat.toFixed(2)}°N</text>`;
  }
  if (scale) {
    const mi = scale === true ? 1 : scale, w = mi * s, x0 = 12, y0 = H - 14;
    g += `<path class="c-scale" d="M${x0} ${y0 - 5}v5h${n1(w)}v-5M${n1(x0 + w / 2)} ${y0 - 3}v3"/><text class="c-mono c-halo" x="${n1(x0 + w + 6)}" y="${y0 - 1}">${mi} MI</text>`;
  }
  if (north) g += `<g transform="translate(${W - 22} 24)"><path class="c-north" d="M0 -11L5 6L0 2.5L-5 6Z"/><text class="c-mono c-halo" x="0" y="21" text-anchor="middle">N</text></g>`;
  g += `<rect class="c-frame" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}"/>`;
  const pc = ([x, y]) => `left:${((x / W) * 100).toFixed(2)}%;top:${((y / H) * 100).toFixed(2)}%`;
  return { W, H, svg: `<svg class="chart__svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`, at: (p) => pc(pt(p)), px: pt };
}

/* ---------------------------------------------------------------- the ground */

// Rosedale, in feet from where Max was lost (W 43rd St and Shoalwood Ave). u runs along the numbered streets
// (east south east), v along the avenues (north north east): the grid there is turned about 25 degrees.
const TH = (25 * Math.PI) / 180;
const uv = (u, v) => [u * Math.cos(TH) + v * Math.sin(TH), -u * Math.sin(TH) + v * Math.cos(TH)];
const FAR = 4200;
const ROSEDALE = {
  avenues: [
    { name: 'Shoalwood Ave', u: 0 }, { name: 'Sinclair Ave', u: 300 }, { name: 'Ramsey Ave', u: 600 }, { name: 'Rosedale Ave', u: 900 }, { name: 'Bellvue Ave', u: 1200 },
    { name: 'Burnet Rd', u: 1650, main: true }, { name: '', u: 1960 }, { name: '', u: 2260 }, { name: '', u: 2560 }, { name: '', u: 2860 }, { name: '', u: 3160 },
    { name: 'Jefferson St', u: -1120, v0: -FAR, v1: 240 }, { name: '', u: -1420, v0: -FAR, v1: 240 }, { name: 'Bull Creek Rd', u: -1900, main: true }, { name: '', u: -2250 }, { name: '', u: -2600 }, { name: '', u: -2950 },
  ],
  streets: [
    { name: 'W 47th St', v: 1560 }, { name: 'W 46th St', v: 1180 }, { name: 'W 45th St', v: 800, main: true, u0: -FAR }, { name: 'W 44th St', v: 400 }, { name: 'W 43rd St', v: 0 },
    { name: 'W 42nd St', v: -530 }, { name: 'W 41st St', v: -1060 }, { name: 'W 40th St', v: -1590 }, { name: 'W 39th St', v: -2100, u0: -FAR }, { name: 'W 38th St', v: -2620, main: true, u0: -FAR },
    { name: '', v: 1940 }, { name: '', v: 2320 }, { name: '', v: 2700 }, { name: '', v: -3100, u0: -FAR }, { name: '', v: -3560, u0: -FAR },
  ],
  shoalBlvd: [[-560, FAR], [-560, 2700], [-520, 1900], [-540, 1200], [-500, 600], [-520, 0], [-560, -600], [-520, -1200], [-540, -1900], [-500, -2700], [-520, -FAR]],
  creek: [[-760, FAR], [-760, 2700], [-800, 2000], [-705, 1540], [-790, 1120], [-865, 700], [-765, 300], [-805, -100], [-880, -500], [-790, -900], [-845, -1300], [-765, -1800], [-820, -2700], [-800, -FAR]],
  parks: [
    [[-1760, 280], [-1010, 280], [-1010, 1500], [-1760, 1500]], // the park west of the creek
    [[930, -500], [1170, -500], [1170, -30], [930, -30]], // Ramsey Park
  ],
  medical: [[1330, -FAR], [1330, -2700], [1380, -1700], [1500, -900], [1650, -300]],
};

/** Houses along the avenues, block by block. The same every time: no dice. */
function houses() {
  const R = ROSEDALE; let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const us = [-520, 0, 300, 600, 900, 1200, 1650, 1960, 2260, 2560, 2860, 3160];
  const vs = [-3560, -3100, -2620, -2100, -1590, -1060, -530, 0, 400, 800, 1180, 1560, 1940, 2320, 2700];
  const out = [];
  const inPark = (u, v) => R.parks.some((p) => u > p[0][0] - 10 && u < p[1][0] + 10 && v > p[0][1] - 10 && v < p[2][1] + 10);
  for (let i = 0; i < us.length - 1; i++) {
    for (let j = 0; j < vs.length - 1; j++) {
      const u0 = us[i], u1 = us[i + 1], v0 = vs[j], v1 = vs[j + 1];
      const big = u0 >= 1650; // past Burnet Rd: shops and offices
      const step = big ? 150 : 62;
      for (let v = v0 + 44; v + (big ? 100 : 40) < v1 - 30; v += step) {
        for (const side of [0, 1]) {
          const w = big ? 80 + rnd() * 50 : 36 + rnd() * 14, h = big ? 80 + rnd() * 40 : 34 + rnd() * 12, set = (big ? 46 : 40) + rnd() * 10;
          const a = side ? u1 - set - w : u0 + set, b = v + rnd() * 8;
          if (rnd() < 0.06 || inPark(a + w / 2, b + h / 2)) continue;
          out.push([[a, b], [a + w, b], [a + w, b + h], [a, b + h]]);
        }
      }
    }
  }
  // west of the creek: fewer, larger
  for (let v = -3500; v < 200; v += 86) for (const a of [-1120, -1420, -1900, -2250, -2600]) { if (rnd() < 0.12) continue; const w = 44 + rnd() * 16, h = 40 + rnd() * 14; out.push([[a + 40, v], [a + 40 + w, v], [a + 40 + w, v + h], [a + 40, v + h]]); if (a > -1300) continue; out.push([[a - 40 - w, v + 8], [a - 40, v + 8], [a - 40, v + 8 + h], [a - 40 - w, v + 8 + h]]); }
  for (let v = 1700; v < 2700; v += 90) for (const a of [-1900, -2250, -2600]) { if (rnd() < 0.15) continue; const w = 44 + rnd() * 16, h = 40 + rnd() * 14; out.push([[a + 40, v], [a + 40 + w, v], [a + 40 + w, v + h], [a + 40, v + h]]); }
  return out;
}
const HOUSES = houses();

/**
 * The ground of one search. ppf: pixels per foot. ox, oy: where the lost point sits in the frame, in px.
 * names: which streets are named, as { 'W 45th St': t } with t the place along the street to write it.
 */
function groundChart(o) {
  const { W, H, ppf, ox = W / 2, oy = H / 2, search, id = 'gc', names = {}, half = false, R_FT = 1320, labels = 'letters', seenRing = 300, scale = 500, north = true, ticks = true, plain = false } = o;
  const X = (x) => ox + x * ppf, Y = (y) => oy - y * ppf;
  const pt = (p) => [X(p[0]), Y(p[1])];
  const UV = (u, v) => pt(uv(u, v));
  const R = ROSEDALE;
  const box = [0, 0, W, H];
  const sw = Math.max(4.6, 34 * ppf), mw = Math.max(7, 56 * ppf);
  let g = `<defs><pattern id="${id}-dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="0.7" class="c-dot"/></pattern></defs>`;
  g += `<rect class="c-ground" width="${W}" height="${H}"/>`;
  for (const p of R.parks) { const d = poly(polyIn(p.map(([u, v]) => UV(u, v)), box), true); if (d) g += `<path class="c-park" fill="url(#${id}-dots)" d="${d}"/>`; }
  // the creek and the green along it
  const creek = flatten(R.creek.map(([u, v]) => UV(u, v)), 4);
  const cw = Math.max(3.4, 26 * ppf);
  g += `<path class="c-park" fill="url(#${id}-dots)" d="${bandIn(creek, 300 * ppf, box)}"/>`;
  g += `<path class="c-water-edge-f" d="${bandIn(creek, cw + 1.6, box)}"/><path class="c-water-f" d="${bandIn(creek, cw, box)}"/>`;
  // houses
  let hd = '';
  for (const h of HOUSES) { const q = h.map(([u, v]) => UV(u, v)); if (q.every(([x, y]) => x > -40 && x < W + 40 && y > -40 && y < H + 40)) hd += poly(polyIn(q, box), true); }
  g += `<path class="c-bldg" d="${hd}"/>`;
  // streets: every edge first, then every surface, so crossings join
  const segs = [];
  for (const a of R.avenues) segs.push({ p: [UV(a.u, a.v0 ?? -FAR), UV(a.u, a.v1 ?? FAR)], main: a.main });
  for (const s of R.streets) segs.push({ p: [UV(s.u0 ?? -520, s.v), UV(FAR, s.v)], main: s.main });
  segs.push({ p: flatten(R.shoalBlvd.map(([u, v]) => UV(u, v)), 4) });
  segs.push({ p: flatten(R.medical.map(([u, v]) => UV(u, v)), 4), main: true });
  g += `<path class="c-st-edge-f" d="${segs.map((s) => bandIn(s.p, (s.main ? mw : sw) + 1.5, box)).join('')}"/>`;
  g += `<path class="c-st-f" d="${segs.map((s) => bandIn(s.p, s.main ? mw : sw, box)).join('')}"/>`;
  // street names, written along the street
  if (!plain) {
    for (const a of R.avenues) if (names[a.name] !== undefined) { const [x, y] = UV(a.u, names[a.name]); g += `<text class="c-label c-label-s" transform="translate(${n1(x)} ${n1(y)}) rotate(-65)" text-anchor="middle" dy="-${n1((a.main ? mw : sw) / 2 + 3)}">${a.name}</text>`; }
    for (const s of R.streets) if (names[s.name] !== undefined) { const [x, y] = UV(names[s.name], s.v); g += `<text class="c-label c-label-s" transform="translate(${n1(x)} ${n1(y)}) rotate(25)" text-anchor="middle" dy="-${n1((s.main ? mw : sw) / 2 + 3)}">${s.name}</text>`; }
    if (names['Shoal Creek'] !== undefined) { const [x, y] = UV(-800, names['Shoal Creek']); g += `<text class="c-label c-label-w" transform="translate(${n1(x)} ${n1(y)}) rotate(-65)" text-anchor="middle" dy="-8">SHOAL CREEK</text>`; }
    if (names['Ramsey Park'] !== undefined) { const [x, y] = UV(1050, -265); g += `<text class="c-label c-label-s" x="${n1(x)}" y="${n1(y)}" text-anchor="middle" dominant-baseline="central">Ramsey Park</text>`; }
  }

  // the search
  const [cx, cy] = pt([0, 0]); const Rpx = R_FT * ppf;
  if (half) { g += `<path class="c-half" d="${lineIn(circlePts(cx, cy, Rpx * 2, 240), box)}"/>`; const [hx, hy] = polar(cx, cy, Rpx * 2, half === true ? 38 : half); g += `<text class="c-mono c-halo" x="${n1(hx + 7)}" y="${n1(hy)}" dominant-baseline="central">1/2 MI</text>`; }
  g += `<g class="search">${areas(cx, cy, Rpx, search)}</g>`;
  const at = {};
  for (const [k, [a]] of Object.entries(SIDES)) at[k] = polar(cx, cy, (Rpx * (1 + MID_RATIO)) / 2, (a + 45) % 360);
  at.mid = [cx, cy];
  if (labels === 'letters') for (const [k, L] of [['n', 'N'], ['e', 'E'], ['s', 'S'], ['w', 'W']]) g += `<text class="c-area c-halo" x="${n1(at[k][0])}" y="${n1(at[k][1])}" text-anchor="middle" dominant-baseline="central">${L}</text>`;
  const seen = [];
  for (const sg of search.sightings || []) {
    const [x, y] = polar(cx, cy, Rpx * sg.dist, sg.bearing);
    seen.push([x, y]);
    g += `<circle class="c-seen-ring" cx="${n1(x)}" cy="${n1(y)}" r="${n1(seenRing * ppf)}"/><circle class="c-seen-halo" cx="${n1(x)}" cy="${n1(y)}" r="13"/><circle class="c-seen" cx="${n1(x)}" cy="${n1(y)}" r="9"/><text class="c-seen-n" x="${n1(x)}" y="${n1(y + 0.5)}" text-anchor="middle" dominant-baseline="central">${sg.n || 1}</text>`;
  }
  g += `<circle class="c-lost-halo" cx="${n1(cx)}" cy="${n1(cy)}" r="12"/><circle class="c-lost" cx="${n1(cx)}" cy="${n1(cy)}" r="6.5"/>`;
  if (ticks) {
    let t = ''; const st = 100 * ppf;
    for (let x = ((ox % st) + st) % st; x < W; x += st) if (x > 2 && x < W - 2) t += `M${n1(x)} 0v4M${n1(x)} ${H}v-4`;
    for (let y = ((oy % st) + st) % st; y < H; y += st) if (y > 2 && y < H - 2) t += `M0 ${n1(y)}h4M${W} ${n1(y)}h-4`;
    g += `<path class="c-tick" d="${t}"/>`;
  }
  if (scale) { const w = scale * ppf, x0 = 12, y0 = H - 14; g += `<path class="c-scale" d="M${x0} ${y0 - 5}v5h${n1(w)}v-5M${n1(x0 + w / 2)} ${y0 - 3}v3"/><text class="c-mono c-halo" x="${n1(x0 + w + 6)}" y="${y0 - 1}">${scale} FT</text>`; }
  if (north) g += `<g transform="translate(${W - 22} 24)"><path class="c-north" d="M0 -11L5 6L0 2.5L-5 6Z"/><text class="c-mono c-halo" x="0" y="21" text-anchor="middle">N</text></g>`;
  g += `<rect class="c-frame" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}"/>`;
  const pc = ([x, y]) => `left:${((x / W) * 100).toFixed(2)}%;top:${((y / H) * 100).toFixed(2)}%`;
  return {
    W, H,
    svg: `<svg class="chart__svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`,
    area: (k) => pc(at[k]), lost: pc([cx, cy]), seen: seen.map(pc), px: { at, cx, cy, Rpx, seen },
    atFt: (x, y) => pc(pt([x, y])), atPolar: (frac, bearing) => pc(polar(cx, cy, Rpx * frac, bearing)), atUV: (u, v) => pc(UV(u, v)),
  };
}

module.exports = { dial, townChart, groundChart, areas, polar, wedge, disc, SIDES, MID_RATIO };
