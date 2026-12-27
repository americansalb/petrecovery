'use strict';
/**
 * Maps and the search circle, drawn as SVG for the mockups.
 * Two scenes: a neighborhood (Bouldin Creek, Austin, in feet round where the pet was lost)
 * and the town (central Austin, in miles round downtown). No tiles: every line is drawn here.
 * In the product these would be the site's own map with a house style to match.
 */

const rng = (seed) => {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
};
const f = (n) => String(Math.round(n * 10) / 10);
const pt = (p) => `${f(p[0])} ${f(p[1])}`;
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const THEMES = {
  paper: {
    land: '#EFEDE5', house: '#E2DED2', street: '#FFFFFF', casing: '#D8D4C7', water: '#B5CCDE', waterInk: '#476E8D',
    park: '#D8E4C9', inst: '#E7E2D5', rail: '#9D998C', label: '#5A657C', halo: '#EFEDE5', grid: '#FBFAF6',
    ink: '#0B1528', edge: '#6F798C', lost: '#D7261E', seen: '#E8590C', seenInk: '#C2470A', teal: '#0C6F68',
    green: '#2E9B75', greenEdge: '#1F7D5C', found: '#1B63D6', home: '#0B7D55', surface: '#FFFFFF',
  },
  console: {
    land: '#0B0E13', house: '#12161D', street: '#1D232D', casing: '#0B0E13', water: '#0E1D2B', waterInk: '#5E7F9C',
    park: '#0E1712', inst: '#10141A', rail: '#39414D', label: '#8D98A6', halo: '#0B0E13', grid: '#10141A',
    ink: '#E9EDF2', edge: '#6C7684', lost: '#EF4444', seen: '#FB923C', seenInk: '#FDBA74', teal: '#2DD4BF',
    green: '#34916D', greenEdge: '#6EE7B7', found: '#6AA5FF', home: '#34D399', surface: '#0D1014',
  },
};

/* ---------- geometry helpers ---------- */

/** A point r from c on a bearing clockwise from north, on a screen (y down). */
const at = (c, r, brg) => {
  const t = (brg * Math.PI) / 180;
  return [c[0] + r * Math.sin(t), c[1] - r * Math.cos(t)];
};

/** One area of the circle as a path: a disc for the middle, a wedge of a ring for a side. */
function areaPath(c, r0, r1, a, b) {
  if (r0 <= 0) return `M ${pt(at(c, r1, 0))} A ${f(r1)} ${f(r1)} 0 1 1 ${pt(at(c, r1, 180))} A ${f(r1)} ${f(r1)} 0 1 1 ${pt(at(c, r1, 0))} Z`;
  const span = (((b - a) % 360) + 360) % 360 || 360;
  const large = span > 180 ? 1 : 0;
  return `M ${pt(at(c, r1, a))} A ${f(r1)} ${f(r1)} 0 ${large} 1 ${pt(at(c, r1, a + span))} L ${pt(at(c, r0, a + span))} A ${f(r0)} ${f(r0)} 0 ${large} 0 ${pt(at(c, r0, a))} Z`;
}

/** Catmull-Rom through the points, as a cubic path. */
function smooth(points) {
  if (points.length < 3) return `M ${points.map(pt).join(' L ')}`;
  let d = `M ${pt(points[0])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return d;
}

/* Nothing is drawn past the right edge of a map: lines and shapes are cut there. */
function clipSeg(a, b, xmax) {
  if (a[0] > xmax && b[0] > xmax) return null;
  if (a[0] <= xmax && b[0] <= xmax) return [a, b];
  const t = (xmax - a[0]) / (b[0] - a[0]);
  const m = [xmax, a[1] + t * (b[1] - a[1])];
  return a[0] <= xmax ? [a, m] : [m, b];
}
function clipPoly(pts, xmax) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ain = a[0] <= xmax;
    const bin = b[0] <= xmax;
    if (ain) out.push(a);
    if (ain !== bin) { const t = (xmax - a[0]) / (b[0] - a[0]); out.push([xmax, a[1] + t * (b[1] - a[1])]); }
  }
  return out;
}
function clipLine(pts, xmax) {
  const parts = [];
  let cur = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = clipSeg(pts[i], pts[i + 1], xmax);
    if (!seg) { if (cur.length) parts.push(cur); cur = []; continue; }
    if (!cur.length) cur.push(seg[0]);
    cur.push(seg[1]);
    if (seg[1] !== pts[i + 1]) { parts.push(cur); cur = []; }
  }
  if (cur.length) parts.push(cur);
  return parts;
}
/** Catmull-Rom through the points, as many short straight pieces. */
function sample(points, n = 10) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      out.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]);
    }
  }
  return out;
}
const lines = (parts) => parts.filter((q) => q.length > 1).map((q) => `M ${q.map(pt).join(' L ')}`).join(' ');

/* ---------- the search circle ---------- */

const SIDES = [
  { key: 'n', name: 'North', a: -45, b: 45 },
  { key: 'e', name: 'East', a: 45, b: 135 },
  { key: 's', name: 'South', a: 135, b: 225 },
  { key: 'w', name: 'West', a: 225, b: 315 },
];

/**
 * How an area is painted. state: none | next | busy | done.
 * strength 0..1 is how much a search still counts: it falls to nothing over 24 hours
 * and is less for a short or partial search. It is drawn, never printed.
 */
function paint(area, T, dark) {
  const st = area?.state || 'none';
  if (st === 'busy') return { fill: T.teal, fo: dark ? 0.26 : 0.17, stroke: T.teal, sw: 2, dash: '6 4' };
  if (st === 'done') {
    const k = Math.max(0, Math.min(1, area.strength ?? 1));
    return { fill: T.green, fo: 0.1 + 0.66 * k, stroke: dark ? T.green : T.greenEdge, sw: 1.4 };
  }
  if (st === 'next') return { fill: T.ink, fo: dark ? 0.16 : 0.08, stroke: T.ink, sw: 2.6 };
  return { fill: T.ink, fo: dark ? 0.07 : 0.035, stroke: T.edge, sw: 1.2 };
}

/**
 * The circle and its areas at a place on a screen.
 * c: centre in px. R: the edge in px. areas: { mid, n, e, s, w } each { state, strength }.
 * outer: true draws the ring further out, not yet part of the search.
 */
function circle({ c, R, areas = {}, theme = 'paper', names = false, letters = false, outer = false, scaleStroke = 1, nameSize = 13 }) {
  const T = THEMES[theme];
  const dark = theme === 'console';
  const r0 = R * 0.37;
  let out = '';
  if (outer) {
    out += `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(R * 2)}" fill="none" stroke="${T.edge}" stroke-width="1" stroke-dasharray="2 5" opacity=".8"/>`;
  }
  const order = [...SIDES.map((sd) => ({ ...sd, r0, r1: R })), { key: 'mid', name: 'Middle', r0: 0, r1: r0 }];
  // Unlit areas first, so a heavy edge is never under a neighbour's fill.
  const weight = (k) => ({ none: 0, done: 1, busy: 2, next: 3 }[areas[k]?.state || 'none']);
  order.sort((x, y) => weight(x.key) - weight(y.key));
  for (const ar of order) {
    const p = paint(areas[ar.key], T, dark);
    out += `<path d="${areaPath(c, ar.r0, ar.r1, ar.a || 0, ar.b || 0)}" fill="${p.fill}" fill-opacity="${f(p.fo * 100) / 100}" stroke="${p.stroke}" stroke-width="${f(p.sw * scaleStroke)}"${p.dash ? ` stroke-dasharray="${p.dash}"` : ''} stroke-linejoin="round"/>`;
  }
  if (names || letters) {
    const lab = (txt, p) => `<text x="${f(p[0])}" y="${f(p[1])}" text-anchor="middle" dominant-baseline="central" font-family="Instrument, sans-serif" font-size="${nameSize}" font-weight="700" fill="${T.ink}" ${names ? `stroke="${T.halo}" stroke-width="3" paint-order="stroke" stroke-linejoin="round"` : 'opacity=".78"'}>${txt}</text>`;
    for (const sd of SIDES) out += lab(letters ? sd.name[0] : sd.name, at(c, (r0 + R) / 2 + (names ? 4 : 0), (sd.a + sd.b) / 2));
    if (names) out += lab('Middle', [c[0], c[1] + r0 * 0.52]);
  }
  return out;
}

/** Where the pet was lost: a red dot with a soft ring. */
function lostDot(p, theme = 'paper', r = 7) {
  const T = THEMES[theme];
  return `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r * 2.1)}" fill="${T.lost}" opacity=".18"/><circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r)}" fill="${T.lost}" stroke="${T.surface}" stroke-width="${f(r * 0.38)}"/>`;
}

/** A sighting: an orange dot, and the ground round it one person goes to. */
function seenDot(p, theme = 'paper', ring = 0, n = '') {
  const T = THEMES[theme];
  let out = '';
  if (ring) out += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(ring)}" fill="${T.seen}" fill-opacity=".14" stroke="${T.seen}" stroke-width="2" stroke-dasharray="5 4"/>`;
  out += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${n ? 10 : 6}" fill="${T.seen}" stroke="${T.surface}" stroke-width="2.5"/>`;
  if (n) out += `<text x="${f(p[0])}" y="${f(p[1])}" text-anchor="middle" dominant-baseline="central" font-family="JetBrains, monospace" font-size="13" font-weight="700" fill="#fff">${n}</text>`;
  return out;
}

/** A found pet: a blue diamond, so it is told from a lost one by shape as well as colour. */
function foundDot(p, theme = 'paper', r = 8) {
  const T = THEMES[theme];
  const d = `M ${f(p[0])} ${f(p[1] - r)} L ${f(p[0] + r)} ${f(p[1])} L ${f(p[0])} ${f(p[1] + r)} L ${f(p[0] - r)} ${f(p[1])} Z`;
  return `<path d="${d}" fill="${T.found}" stroke="${T.surface}" stroke-width="2.5" stroke-linejoin="round"/>`;
}

/**
 * A tag on the map: HTML in a foreignObject, so it sizes to its words.
 * anchor: where the tag sits from the point (r right, l left, t above, b below).
 */
function tag(p, html, { anchor = 'r', cls = '', dx = 12, dy = 0, w = 260, hgt = 34, maxX = 1e9 } = {}) {
  let x = p[0] + dx;
  let y = p[1] - hgt / 2 + dy;
  let just = 'flex-start';
  if (anchor === 'l') { x = p[0] - dx - w; just = 'flex-end'; }
  if (anchor === 't') { x = p[0] - w / 2; y = p[1] - hgt - dx + dy; just = 'center'; }
  if (anchor === 'b') { x = p[0] - w / 2; y = p[1] + dx + dy; just = 'center'; }
  if (x < 0) { w += x; x = 0; }
  w = Math.max(10, Math.min(w, maxX - x));
  return `<foreignObject x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${hgt}"><div xmlns="http://www.w3.org/1999/xhtml" class="mtag-box" style="justify-content:${just}"><span class="mtag ${cls}">${html}</span></div></foreignObject>`;
}

/** The standalone dial: the circle without the streets, as the desk draws it. */
function dial({ size = 132, areas = {}, theme = 'paper', letters = true, lost = true, sight = null, bg = true, title = 'The ground of the search, area by area' }) {
  const T = THEMES[theme];
  const c = [100, 100];
  let inner = '';
  if (bg) inner += `<circle cx="100" cy="100" r="97" fill="${theme === 'console' ? '#07090C' : '#FFFFFF'}" stroke="${theme === 'console' ? 'rgba(255,255,255,.1)' : '#DDD9CD'}" stroke-width="1"/>`;
  inner += circle({ c, R: 88, areas, theme, letters: letters && size >= 120, nameSize: Math.ceil((13 * 200) / size), scaleStroke: 200 / size > 2.4 ? 1.6 : 1.15 });
  if (sight) {
    const p = at(c, 88 * sight.far, sight.brg);
    inner += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="15" fill="${T.seen}" fill-opacity=".18" stroke="${T.seen}" stroke-width="2.2" stroke-dasharray="5 4"/><circle cx="${f(p[0])}" cy="${f(p[1])}" r="5.5" fill="${T.seen}" stroke="${T.surface}" stroke-width="2"/>`;
  }
  if (lost) inner += `<circle cx="100" cy="100" r="7" fill="${T.lost}" stroke="${T.surface}" stroke-width="2.6"/>`;
  return `<svg class="dial" width="${size}" height="${size}" viewBox="0 0 200 200" role="img" aria-label="${esc(title)}">${inner}</svg>`;
}

/* ---------- pictograms cut from the dial ---------- */

/** The three verbs and home, 24 px, drawn with the current text colour. */
const PICTO = {
  home: '<path d="M4.5 11 12 4.5 19.5 11v8.5h-5v-5.5h-5v5.5h-5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  lost: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="3.1" fill="currentColor"/>',
  found: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 7.6 16.4 12 12 16.4 7.6 12z" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 12 18.08 5.92A8.6 8.6 0 0 1 18.08 18.08Z" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
};
const picto = (name, size = 24) => `<svg class="picto" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${PICTO[name]}</svg>`;

/* ---------- scene one: the neighborhood ---------- */

const ROT = (6 * Math.PI) / 180; // the street grid sits a few degrees off north
const COS = Math.cos(ROT);
const SIN = Math.sin(ROT);
const toWorld = (gx, gy) => [gx * COS + gy * SIN, -gx * SIN + gy * COS];
const railX = (y) => -1525 + 0.0547 * y;
const lamarX = (y) => -2300 + 0.25 * y;
const creekPts = [[700, 3400], [640, 2400], [560, 1700], [665, 1100], [600, 500], [690, -100], [620, -700], [700, -1300], [640, -2000], [705, -3400]];
function creekX(y) {
  for (let i = 0; i < creekPts.length - 1; i++) {
    const [x0, y0] = creekPts[i];
    const [x1, y1] = creekPts[i + 1];
    if (y <= y0 && y >= y1) return x0 + ((x1 - x0) * (y0 - y)) / (y0 - y1);
  }
  return 650;
}

const NS = [
  ['S Congress Ave', 'major', 2150, -3400, 3400],
  ['Eva St', 'minor', 1800, -3400, 320], ['Eva St', 'minor', 1800, 1600, 3400],
  ['Newton St', 'minor', 1500, -3400, 320], ['Newton St', 'minor', 1500, 1600, 3400],
  ['S 1st St', 'major', 900, -3400, 3400],
  ['S 2nd St', 'minor', 450, -3400, 3400],
  ['S 3rd St', 'minor', 0, -3400, 3400],
  ['Bouldin Ave', 'minor', -400, -1900, 3400],
  ['S 5th St', 'mid', -800, -3400, 3400],
  ['S 6th St', 'minor', -1150, -1900, 2500],
];
const EW = [
  ['Barton Springs Rd', 'major', 2500], ['', 'minor', 2180], ['', 'minor', 1900], ['W James St', 'minor', 1600],
  ['W Gibson St', 'minor', 1280], ['W Elizabeth St', 'minor', 960], ['W Monroe St', 'minor', 640], ['W Annie St', 'minor', 320],
  ['W Mary St', 'mid', 0], ['W Johanna St', 'minor', -320], ['W Milton St', 'minor', -640], ['W Live Oak St', 'mid', -1000],
  ['', 'minor', -1300], ['', 'minor', -1600], ['W Oltorf St', 'major', -1900], ['', 'minor', -2250], ['', 'minor', -2600], ['', 'minor', -2950],
];
const CAMPUS = { x0: 900, x1: 2150, y0: 320, y1: 1600 };
const WIDTH_FT = { minor: 28, mid: 36, major: 58 };

function neighborhood({ w, h, s, cx = 0, cy = 0, theme = 'paper', id = 'n', houses = true, labels = true, labelSet = null, under = () => '', overlay = () => '', radius = 0, skipLabels = [] }) {
  const T = THEMES[theme];
  const P = (wx, wy) => [w / 2 + (wx - cx) * s, h / 2 - (wy - cy) * s];
  const GP = (gx, gy) => P(...toWorld(gx, gy));
  const sw = (cls) => Math.max(cls === 'minor' ? 2.2 : cls === 'mid' ? 3.2 : 5, WIDTH_FT[cls] * s);
  // The part of the world on screen, in grid feet, with a margin.
  const half = (Math.hypot(w, h) / 2 / s) + 200;
  const gcx = cx * COS - cy * SIN;
  const gcy = cx * SIN + cy * COS;
  const on = (gx, gy, m = 0) => Math.abs(gx - gcx) < half + m && Math.abs(gy - gcy) < half + m;

  const segs = [];
  for (const [name, cls, x, y0, y1] of NS) segs.push({ name, cls, a: [x, y0], b: [x, y1] });
  for (const [name, cls, y] of EW) {
    const west = cls === 'major' ? -3600 : name === 'W Mary St' ? lamarX(y) : railX(y) + 70;
    if (cls === 'minor' && y > CAMPUS.y0 && y < CAMPUS.y1) {
      segs.push({ name, cls, a: [west, y], b: [CAMPUS.x0, y] });
    } else segs.push({ name, cls, a: [west, y], b: [3600, y] });
  }
  segs.push({ name: 'S Lamar Blvd', cls: 'major', a: [lamarX(3400), 3400], b: [lamarX(-3400), -3400] });

  let g = `<rect width="${w}" height="${h}" fill="${T.land}"/>`;

  // Greenbelt along the creek, a park and the school grounds.
  const belt = [];
  for (let y = 1780; y >= 330; y -= 120) belt.push(GP(creekX(y) - 150, y));
  for (let y = 330; y <= 1780; y += 120) belt.push(GP(creekX(y) + 130, y));
  const shape = (pts) => { const c = clipPoly(pts, w); return c.length > 2 ? `M ${c.map(pt).join(' L ')} Z` : 'M 0 0'; };
  g += `<path d="${shape(belt)}" fill="${T.park}"/>`;
  const quad = (x0, y0, x1, y1) => shape([GP(x0, y0), GP(x1, y0), GP(x1, y1), GP(x0, y1)]);
  g += `<path d="${quad(-1120, -2240, -830, -1930)}" fill="${T.park}"/>`;
  g += `<path d="${quad(CAMPUS.x0 + 40, CAMPUS.y0 + 30, CAMPUS.x1 - 40, CAMPUS.y1 - 30)}" fill="${T.inst}"/>`;

  // Houses, sheds and garages: the ground a pet hides in.
  if (houses) {
    const r = rng(20261226);
    const xs = [-1150, -800, -400, 0, 450, 900, 1500, 1800, 2150];
    const ys = EW.map((e) => e[2]).sort((a, b) => a - b);
    let d = '';
    const box = (x, y, bw, bd) => { const q = [GP(x, y), GP(x + bw, y), GP(x + bw, y + bd), GP(x, y + bd)]; if (q.some((c) => c[0] > w - 0.5 || c[0] < -40 || c[1] < -40 || c[1] > h + 40)) return; d += `M ${q.map(pt).join(' L ')} Z `; };
    for (let i = -1; i < xs.length - 1; i++) {
      for (let j = 0; j < ys.length - 1; j++) {
        const y0 = ys[j];
        const y1 = ys[j + 1];
        const x0 = i < 0 ? railX((y0 + y1) / 2) + 90 : xs[i];
        const x1 = i < 0 ? xs[0] : xs[i + 1];
        const inCampus = x0 >= CAMPUS.x0 && x1 <= CAMPUS.x1 && y0 >= CAMPUS.y0 && y1 <= CAMPUS.y1;
        const inPark = x0 === -1150 && y1 <= -1900 && y0 >= -2250;
        for (let x = x0 + 46; x < x1 - 70; ) {
          const lot = 52 + r() * 22;
          const hw = 30 + r() * 16;
          const hd = 36 + r() * 20;
          const jit = r() * 14;
          const rows = y1 - y0 > 240 ? [y0 + 44 + jit, y1 - 44 - hd - r() * 14] : [y0 + (y1 - y0 - hd) / 2];
          const shed = r();
          const sx = r();
          for (const [k, y] of rows.entries()) {
            const mid = y + hd / 2;
            if (inCampus || inPark) continue;
            if (Math.abs(x + hw / 2 - creekX(mid)) < 150 && mid > 250 && mid < 1850) continue;
            if (Math.abs(x + hw / 2 - creekX(mid)) < 70) continue;
            if (!on(x, y, 60)) continue;
            if (r() < 0.06) continue;
            box(x, y, hw, hd);
            if (rows.length > 1 && shed < 0.34 && k === 0) box(x + sx * (hw - 14), y + hd + 26 + sx * 20, 15, 17);
          }
          x += lot;
        }
      }
    }
    // A few long roofs on the school grounds and along Lamar.
    if (!labelSet || true) {
      for (const [x, y, bw, bd] of [[1040, 520, 300, 110], [1420, 480, 130, 260], [1100, 820, 180, 90], [1640, 900, 320, 120], [1180, 1160, 420, 100], [1700, 1250, 240, 150]]) if (on(x, y, 300)) box(x, y, bw, bd);
      for (let y = -3200; y < 3300; y += 330) { const x = lamarX(y) + 110; if (on(x, y, 200) && x < railX(y) - 150) box(x, y, 170 + (y % 7) * 12, 120); }
    }
    g += `<path d="${d}" fill="${T.house}"/>`;
  }

  // Water.
  const creek = clipLine(sample(creekPts.map(([x, y]) => GP(x, y))), w);
  g += `<path d="${lines(creek)}" fill="none" stroke="${T.water}" stroke-width="${f(Math.max(3, 34 * s))}" stroke-linecap="round" stroke-linejoin="round"/>`;

  // Streets: casings, then fills, so crossings join.
  const line = (sg, width, col) => { const c = clipSeg(GP(...sg.a), GP(...sg.b), w); return c ? `<path d="M ${pt(c[0])} L ${pt(c[1])}" stroke="${col}" stroke-width="${f(width)}" fill="none" stroke-linecap="butt"/>` : ''; };
  for (const cls of ['minor', 'mid', 'major']) for (const sg of segs) if (sg.cls === cls) g += line(sg, sw(cls) + 2, T.casing);
  for (const cls of ['minor', 'mid', 'major']) for (const sg of segs) if (sg.cls === cls) g += line(sg, sw(cls), T.street);

  // The rail line.
  const rr = clipSeg(GP(railX(3400), 3400), GP(railX(-3400), -3400), w);
  const ra = rr ? rr[0] : [0, 0];
  const rb = rr ? rr[1] : [0, 0];
  if (rr) g += `<path d="M ${pt(ra)} L ${pt(rb)}" stroke="${T.rail}" stroke-width="1.6" fill="none"/><path d="M ${pt(ra)} L ${pt(rb)}" stroke="${T.rail}" stroke-width="6" stroke-dasharray="1.6 7" fill="none"/>`;

  // The search goes under the street names, so a name is never lost in a fill.
  g += under({ P, GP, s, T, w, h });

  // Street names: along the street, never under 13 px.
  if (labels) {
    const deg = (ROT * 180) / Math.PI;
    const want = labelSet || [
      ['W Mary St', -560, 0, 'ew'], ['W Annie St', 200, 320, 'ew'], ['W Monroe St', -560, 640, 'ew'], ['W Johanna St', 200, -320, 'ew'],
      ['W Live Oak St', -560, -1000, 'ew'], ['W Gibson St', 200, 1280, 'ew'], ['W Oltorf St', -200, -1900, 'ew'], ['Barton Springs Rd', -200, 2500, 'ew'],
      ['S 1st St', 900, -820, 'ns'], ['S 3rd St', 0, 830, 'ns'], ['S 5th St', -800, -480, 'ns'], ['S 2nd St', 450, -1450, 'ns'], ['Bouldin Ave', -400, 1440, 'ns'],
      ['S Congress Ave', 2150, -480, 'ns'], ['S Lamar Blvd', lamarX(-900), -900, 'lamar'], ['S 1st St', 900, 1900, 'ns'], ['S 5th St', -800, 1750, 'ns'],
    ];
    for (const [name, gx, gy, dir] of want) {
      if (!on(gx, gy, -160)) continue;
      if (skipLabels.includes(name)) continue;
      const p = GP(gx, gy);
      const halfW = dir === 'ew' ? name.length * 3.7 + 6 : 12;
      const halfH = dir === 'ew' ? 12 : name.length * 3.7 + 6;
      if (p[0] < halfW || p[0] > w - halfW || p[1] < halfH || p[1] > h - halfH) continue;
      const ang = dir === 'ew' ? deg : dir === 'ns' ? deg - 90 : deg - 90 + 14;
      g += `<text x="${f(p[0])}" y="${f(p[1])}" transform="rotate(${f(ang)} ${f(p[0])} ${f(p[1])})" text-anchor="middle" dominant-baseline="central" font-family="Instrument, sans-serif" font-size="13" font-weight="600" fill="${T.label}" stroke="${T.street}" stroke-opacity=".85" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round">${esc(name)}</text>`;
    }
    const cp = GP(creekX(1420) - 10, 1420);
    if (cp[0] > 14 && cp[0] < w - 14 && cp[1] > 70 && cp[1] < h - 70) g += `<text x="${f(cp[0])}" y="${f(cp[1])}" transform="rotate(${f(deg - 90)} ${f(cp[0])} ${f(cp[1])})" text-anchor="middle" dominant-baseline="central" font-family="Instrument, sans-serif" font-size="13" font-weight="600" fill="${T.waterInk}" stroke="${T.park}" stroke-width="3.5" paint-order="stroke">East Bouldin Creek</text>`;
    const sp = GP(1525, 1010);
    if (sp[0] > 70 && sp[0] < w - 70 && sp[1] > 20 && sp[1] < h - 20) g += `<text x="${f(sp[0])}" y="${f(sp[1])}" text-anchor="middle" dominant-baseline="central" font-family="Instrument, sans-serif" font-size="13" font-weight="600" fill="${T.label}" stroke="${T.inst}" stroke-width="3.5" paint-order="stroke">School for the Deaf</text>`;
  }

  g += overlay({ P, GP, s, T, w, h });
  const clip = radius ? ` style="border-radius:${radius}px"` : '';
  return `<svg class="map map--${theme}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMaxYMid slice"${clip} role="img" aria-label="Map">${g}</svg>`;
}

/** North arrow and a scale bar, bottom left. */
function furniture({ w, h, s, T, miles = 0.25, unit = 5280, x = 16, yUp = 16, label = '0.25 mi', side = 'left' }) {
  const len = miles * unit * s;
  if (side === 'right') x = w - len - 78;
  const y = h - yUp;
  return `<g><path d="M ${x} ${y} v -6 M ${x} ${y} h ${f(len)} M ${f(x + len)} ${y} v -6" stroke="${T.ink}" stroke-width="1.5" fill="none"/><text x="${f(x + len + 8)}" y="${y - 1}" font-family="JetBrains, monospace" font-size="13" font-weight="500" fill="${T.ink}" stroke="${T.halo}" stroke-width="3" paint-order="stroke">${label}</text></g>`;
}

/* ---------- scene two: the town ---------- */

const RIVER = [[-5.6, 2.1], [-4.4, 1.6], [-3.5, 0.95], [-2.95, 0.15], [-2.35, -0.45], [-1.6, -0.64], [-0.9, -0.57], [-0.2, -0.64], [0.5, -0.74], [1.3, -0.87], [2.0, -1.02], [2.7, -1.07], [3.3, -1.36], [4.2, -1.62], [5.8, -2.3]];
const CREEKS = [
  [[-4.8, -2.8], [-3.6, -1.9], [-2.9, -1.32], [-2.3, -0.98], [-1.98, -0.6]],
  [[-1.32, 5.2], [-1.26, 3.2], [-1.02, 2.0], [-0.86, 1.0], [-0.56, 0.1], [-0.47, -0.58]],
  [[1.5, 3.2], [1.7, 2.0], [1.92, 1.0], [2.2, 0.2], [2.5, -1.02]],
  [[-0.36, -3.0], [-0.31, -1.6], [-0.26, -0.62]],
];
const ROADS = [
  ['hwy', [[1.12, 5.6], [0.96, 3.2], [0.76, 1.6], [0.63, 0.3], [0.56, -0.7], [0.5, -2.0], [0.3, -3.4], [0.05, -5.6]], '35'],
  ['hwy', [[-1.7, 5.6], [-1.75, 3.6], [-1.9, 2.2], [-2.25, 1.0], [-2.5, 0.0], [-2.75, -0.6], [-3.0, -1.6], [-3.2, -3.0], [-3.3, -5.6]], '1'],
  ['hwy', [[-6, -3.45], [-3.3, -3.3], [-1.0, -3.36], [0.3, -3.4], [2.0, -3.3], [6, -2.95]], '290'],
  ['hwy', [[6, 0.8], [3.9, 1.8], [2.9, 3.2], [2.0, 4.3], [1.2, 5.6]], '183'],
  ['major', [[0.6, 4.6], [1.6, 3.4], [2.1, 2.2], [2.3, 1.2], [2.6, 0.0], [3.3, -0.8]]],
  ['major', [[-0.6, 5.6], [-0.75, 3.5], [-0.95, 2.0], [-0.9, 0.8], [-0.75, 0.0], [-0.8, -0.6], [-1.15, -1.5], [-1.7, -2.6], [-2.1, -3.3], [-2.7, -5.6]]],
  ['major', [[0, 0.85], [0, -0.6], [-0.02, -2.0], [-0.1, -3.4], [-0.22, -5.6]]],
  ['minor', [[-0.3, -0.62], [-0.33, -2.0], [-0.45, -3.4], [-0.62, -5.6]]],
  ['minor', [[-0.25, 0.9], [-0.3, 2.0], [-0.35, 3.3], [-0.45, 4.2], [-0.5, 5.6]]],
  ['minor', [[-1.6, -0.43], [-0.5, -0.4], [0.55, -0.45], [2.0, -0.55], [3.4, -0.6], [5, -0.5]]],
  ['major', [[-2.4, 0.2], [-0.8, 0.02], [0.6, -0.05], [2.2, -0.15], [3.4, -0.3]]],
  ['minor', [[-2.6, 1.15], [-1.0, 0.95], [0.7, 0.85]]],
  ['major', [[-0.9, 1.25], [0.7, 1.15], [2.4, 1.0], [4.0, 1.0], [6, 1.3]]],
  ['major', [[-2.0, 2.75], [-0.6, 2.65], [0.9, 2.6], [1.8, 2.5]]],
  ['minor', [[-2.0, 3.3], [-0.6, 3.2], [0.9, 3.1]]],
  ['major', [[-3.4, 4.5], [-1.0, 4.2], [1.0, 4.0], [2.4, 3.9]]],
  ['minor', [[0.9, 3.6], [2.0, 3.5], [3.2, 3.4], [5, 3.5]]],
  ['minor', [[0.7, 1.75], [1.8, 2.0], [3.0, 2.3], [4.4, 2.7], [6, 3.2]]],
  ['minor', [[0.6, -0.15], [2.0, -0.35], [3.2, -0.75], [4.4, -1.1], [6, -1.3]]],
  ['minor', [[-2.6, -0.95], [-1.6, -0.9], [-0.8, -0.85], [0, -0.82]]],
  ['major', [[-1.9, -2.05], [-0.5, -2.0], [0.5, -2.05], [2.2, -2.2], [3.6, -2.5]]],
  ['major', [[0.0, -0.95], [0.6, -1.25], [1.8, -1.75], [3.2, -2.3], [4.6, -2.6], [6, -2.7]]],
  ['minor', [[2.35, 0.6], [2.3, -0.6], [2.25, -1.7], [2.2, -3.2], [2.1, -5.6]]],
  ['minor', [[-1.1, 5.6], [-1.15, 3.3], [-1.2, 2.7]]],
  ['minor', [[-3.9, 1.3], [-3.3, 0.85], [-2.4, 0.5], [-1.6, 0.25]]],
  ['minor', [[0.3, 5.6], [0.33, 3.0], [0.36, 1.2]]],
  ['minor', [[-1.3, -3.36], [-1.2, -4.4], [-1.25, -5.6]]],
];
const PARKS = [
  [[-2.75, -0.55], [-2.2, -0.52], [-1.72, -0.72], [-1.62, -1.02], [-2.0, -1.3], [-2.6, -1.25], [-2.9, -0.95]],          // Zilker
  [[-1.14, 0.75], [-0.86, 0.8], [-0.92, 1.95], [-1.16, 1.9]],                                                           // Pease
  [[2.15, 2.45], [2.52, 2.5], [2.56, 2.82], [2.18, 2.8]],                                                               // Mueller
  [[2.4, -1.2], [3.2, -1.45], [3.5, -1.95], [2.9, -2.05], [2.35, -1.7]],                                                // Guerrero
  [[-4.6, -2.9], [-3.5, -2.0], [-3.1, -1.6], [-3.4, -1.3], [-4.2, -1.9], [-5.2, -2.6]],                                 // Barton Creek greenbelt
  [[1.75, 0.35], [2.1, 0.4], [2.02, 1.05], [1.8, 1.0]],                                                                 // Boggy Creek
  [[-0.5, -1.02], [0.45, -1.08], [0.4, -0.8], [-0.5, -0.74]],                                                           // shore
  [[-3.6, 2.4], [-2.9, 2.2], [-2.7, 2.9], [-3.3, 3.3]],
];
const INST = [
  [[0.02, 1.3], [0.62, 1.22], [0.66, 2.1], [0.05, 2.18]],          // the university
  [[0.0, -2.75], [0.36, -2.78], [0.34, -3.12], [0.0, -3.1]],
];
const PLACES = [
  ['Downtown', 0.02, 0.28, 1], ['Zilker', -2.2, -0.9, 0], ['Bouldin Creek', -0.72, -1.25, 0], ['South Congress', 0.62, -2.55, 0],
  ['East Austin', 1.55, 0.3, 0], ['Hyde Park', 0.2, 3.55, 0], ['Mueller', 2.75, 2.95, 0], ['Tarrytown', -2.9, 1.55, 0],
  ['Travis Heights', 0.72, -1.42, 0], ['Rosedale', -1.75, 3.9, 0], ['Montopolis', 3.4, -2.85, 0], ['Cherrywood', 1.25, 2.3, 0],
];

function town({ w, h, s, cx = 0, cy = 0, theme = 'paper', overlay = () => '', places = null, shields = true, lake = [1.55, -0.93] }) {
  const T = THEMES[theme];
  const P = (mx, my) => [w / 2 + (mx - cx) * s, h / 2 - (my - cy) * s];
  const path = (pts) => lines(clipLine(sample(pts.map(([x, y]) => P(x, y)), 12), w)) || 'M 0 0';
  const poly = (pts) => { const c = clipPoly(pts.map(([x, y]) => P(x, y)), w); return c.length > 2 ? `M ${c.map(pt).join(' L ')} Z` : 'M 0 0'; };
  const uid = `t${Math.round(w)}${Math.round(h)}${Math.round(s)}`;
  let g = `<rect width="${w}" height="${h}" fill="${T.land}"/>`;

  // The texture of streets, in four patches that sit at slightly different angles.
  const cell = 0.125 * s;
  const patches = [
    [8, [[-7, 6], [-0.9, 6], [-0.9, -6], [-7, -6]]],
    [0, [[-0.9, 6], [0.62, 6], [0.62, -0.6], [-0.9, -0.6]]],
    [-9, [[0.62, 6], [7, 6], [7, -6], [0.62, -6]]],
    [5, [[-0.9, -0.6], [0.62, -0.6], [0.62, -6], [-0.9, -6]]],
  ];
  let defs = '';
  patches.forEach(([rot, pts], i) => {
    defs += `<pattern id="${uid}p${i}" width="${f(cell)}" height="${f(cell * 1.6)}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})"><path d="M 0 0 H ${f(cell)} M 0 0 V ${f(cell * 1.6)}" stroke="${T.grid}" stroke-width="1.1" fill="none"/></pattern>`;
    g += `<path d="${poly(pts)}" fill="url(#${uid}p${i})"/>`;
  });

  for (const p of PARKS) g += `<path d="${poly(p)}" fill="${T.park}" stroke="${T.park}" stroke-width="${f(0.1 * s)}" stroke-linejoin="round"/>`;
  for (const p of INST) g += `<path d="${poly(p)}" fill="${T.inst}"/>`;
  for (const c of CREEKS) g += `<path d="${path(c)}" fill="none" stroke="${T.water}" stroke-width="${f(Math.max(1.6, 0.035 * s))}" stroke-linecap="round"/>`;
  g += `<path d="${path(RIVER)}" fill="none" stroke="${T.water}" stroke-width="${f(0.2 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;

  const width = { minor: Math.max(1.6, 0.028 * s), major: Math.max(2.6, 0.05 * s), hwy: Math.max(4, 0.085 * s) };
  for (const cls of ['minor', 'major', 'hwy']) for (const [c, pts] of ROADS) if (c === cls) g += `<path d="${path(pts)}" fill="none" stroke="${T.casing}" stroke-width="${f(width[cls] + 2)}" stroke-linecap="round"/>`;
  for (const cls of ['minor', 'major', 'hwy']) for (const [c, pts] of ROADS) if (c === cls) g += `<path d="${path(pts)}" fill="none" stroke="${T.street}" stroke-width="${f(width[cls])}" stroke-linecap="round"/>`;

  const inView = (p, m) => p[0] > m && p[0] < w - m && p[1] > 16 && p[1] < h - 16;
  if (shields) {
    for (const [n, x, y] of [['35', 0.86, 2.4], ['35', 0.52, -1.3], ['1', -2.37, 0.55], ['1', -1.74, 4.1], ['290', -2.0, -3.33], ['290', 1.4, -3.33], ['183', 3.4, 2.5]]) {
      const p = P(x, y);
      if (!inView(p, 24)) continue;
      const bw = n.length * 8 + 10;
      g += `<rect x="${f(p[0] - bw / 2)}" y="${f(p[1] - 10)}" width="${bw}" height="20" rx="3" fill="${T.surface}" stroke="${T.label}" stroke-width="1"/><text x="${f(p[0])}" y="${f(p[1] + 0.5)}" text-anchor="middle" dominant-baseline="central" font-family="JetBrains, monospace" font-size="13" font-weight="700" fill="${T.label}">${n}</text>`;
    }
  }
  for (const [name, x, y, big] of places || PLACES) {
    const p = P(x, y);
    if (!inView(p, name.length * 4 + 8)) continue;
    g += `<text x="${f(p[0])}" y="${f(p[1])}" text-anchor="middle" dominant-baseline="central" font-family="Instrument, sans-serif" font-size="${big ? 15 : 13}" font-weight="${big ? 700 : 600}" fill="${big ? T.ink : T.label}" stroke="${T.halo}" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" ${big ? '' : 'letter-spacing=".01em"'}>${esc(name)}</text>`;
  }
  const lp = lake ? P(lake[0], lake[1]) : [-999, -999];
  if (lake && inView(lp, 60)) g += `<text x="${f(lp[0])}" y="${f(lp[1])}" transform="rotate(8 ${f(lp[0])} ${f(lp[1])})" text-anchor="middle" dominant-baseline="central" font-family="Instrument, sans-serif" font-size="13" font-weight="600" fill="${T.waterInk}">Lady Bird Lake</text>`;

  g += overlay({ P, s, T, w, h });
  return `<svg class="map map--${theme}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMaxYMid slice" role="img" aria-label="Map of Austin"><defs>${defs}</defs>${g}</svg>`;
}

module.exports = { THEMES, at, areaPath, smooth, clipSeg, clipPoly, clipLine, sample, circle, lostDot, seenDot, foundDot, tag, dial, picto, PICTO, neighborhood, town, furniture, SIDES, f, esc };
