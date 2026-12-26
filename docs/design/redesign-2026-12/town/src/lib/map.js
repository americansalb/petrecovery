// The mock map: a quiet street map of central Austin drawn as SVG, in the
// map tokens of tokens.css (so the same drawing is the day map on a public
// page and the night map on the desk). Two levels of detail:
//   town  a few miles across: arterials named, local streets as texture
//   hood  under a mile across: every street drawn with its name
const { G, prng, n1, P, line, smooth, along, polar, sector, lengthOf } = require('./geo');
const A = require('./austin');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The local streets of one district, as runs in grid space: { a, b, name, ns }. */
function districtRuns(d) {
  const rnd = prng(d.seed || 7);
  const spaced = (lo, hi, step) => {
    const out = [];
    for (let v = lo + step * 0.55; v < hi - step * 0.3; v += step) out.push([v + (rnd() - 0.5) * step * 0.14, '']);
    return out;
  };
  const xs = d.xs || spaced(d.x0, d.x1, d.dx);
  const ys = d.ys || spaced(d.y0, d.y1, d.dy);
  const skip = d.skip || 0;
  const holes = d.holes || [];
  const inHole = (x, y) => holes.some(([hx0, hx1, hy0, hy1]) => x > hx0 && x < hx1 && y > hy0 && y < hy1);
  const cx = (d.x0 + d.x1) / 2, cy = (d.y0 + d.y1) / 2;
  const r = ((d.rot || 0) * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const turn = ([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
  const runs = [];
  const walk = (fixed, nodes, ns, name) => {
    let start = null;
    for (let i = 0; i < nodes.length - 1; i++) {
      const mid = (nodes[i] + nodes[i + 1]) / 2;
      const gone = (skip && rnd() < skip) || (ns ? inHole(fixed, mid) : inHole(mid, fixed));
      if (!gone && start === null) start = nodes[i];
      if ((gone || i === nodes.length - 2) && start !== null) {
        const end = gone ? nodes[i] : nodes[i + 1];
        if (end > start) runs.push({ a: turn(ns ? [fixed, start] : [start, fixed]), b: turn(ns ? [fixed, end] : [end, fixed]), name, ns });
        start = null;
      }
    }
  };
  const yNodes = [d.y0, ...ys.map((v) => v[0]), d.y1];
  const xNodes = [d.x0, ...xs.map((v) => v[0]), d.x1];
  xs.forEach(([x, name]) => walk(x, yNodes, true, name));
  ys.forEach(([y, name]) => walk(y, xNodes, false, name));
  return runs;
}
const RUNS = A.districts.map((d) => ({ id: d.id, runs: districtRuns(d) }));

/** Where a true-space point falls in a view, without drawing anything. */
function proj(view) {
  const { w, h, cx, cy, ppm } = view;
  return { pt: (e, n) => [(e - cx) * ppm + w / 2, (cy - n) * ppm + h / 2], w, h, ppm };
}

/** The map's colours as literals, for a drawing saved as its own file (an image cannot read the page's tokens). Mirrors tokens.css. */
const THEMES = {
  day: { land: '#EAE7DE', street: '#FFFFFF', hwy: '#FFFFFF', casing: '#D7D2C4', 'casing-2': '#C3BDAC', water: '#C2D7E5', park: '#D5E1C7', inst: '#E2DED3', mil: '#DADFCD' },
  navy: { land: '#0F1D3D', street: '#1B2B52', hwy: '#253763', casing: '#0F1D3D', 'casing-2': '#0F1D3D', water: '#081228', park: '#10283A', inst: '#132348', mil: '#11253C' },
  night: { land: '#0F1217', street: '#1D232D', hwy: '#293040', casing: '#0F1217', 'casing-2': '#0F1217', water: '#0A1924', park: '#111C16', inst: '#141922', mil: '#121A17' },
};
/** A drawing of the ground alone as a standalone SVG document. */
function groundFile(view, theme = 'day') {
  const base = baseMap({ ...view, reserve: [[0, 0, view.w, view.h]] });
  const t = THEMES[theme];
  const svg = base.svg.replace(/var\(--map-([a-z0-9-]+)\)/g, (m, k) => t[k] || m);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${view.w}" height="${view.h}" viewBox="0 0 ${view.w} ${view.h}">${svg}</svg>`;
}

/**
 * The base map. view: { w, h, cx, cy, ppm, level, reserve }
 *   cx, cy   the centre, true miles east and north of the origin
 *   ppm      pixels a mile
 *   reserve  [[x0, y0, x1, y1]] boxes no street name may be drawn in
 * Returns { svg, pt } where pt(e, n) is the pixel for a true-space point.
 */
function baseMap(view) {
  const { w, h, cx, cy, ppm } = view;
  const level = view.level || (ppm >= 320 ? 'hood' : 'town');
  const hood = level === 'hood';
  const pt = (e, n) => [(e - cx) * ppm + w / 2, (cy - n) * ppm + h / 2];
  const gp = ([x, y]) => pt(...G(x, y));
  const M = 40;
  const seen = (pts) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    return x1 > -M && x0 < w + M && y1 > -M && y0 < h + M;
  };

  const wMinor = hood ? clamp(ppm * 0.011, 4, 8) : clamp(ppm * 0.0075, 0.9, 1.6);
  const wCol = hood ? clamp(ppm * 0.016, 6, 11) : clamp(ppm * 0.014, 1.8, 3);
  const wArt = hood ? clamp(ppm * 0.022, 8, 14) : clamp(ppm * 0.021, 2.6, 4.2);
  const wHwy = hood ? clamp(ppm * 0.03, 10, 18) : clamp(ppm * 0.032, 4, 6.5);
  const cas = hood ? 2.4 : 1.6;

  const out = [];
  out.push(`<rect width="${w}" height="${h}" fill="var(--map-land)"/>`);

  // local streets
  let dMinor = '';
  const named = [];
  for (const { runs } of RUNS) {
    for (const run of runs) {
      const a = gp(run.a), b = gp(run.b);
      if (!seen([a, b])) continue;
      dMinor += `M${P(a)}L${P(b)}`;
      if (hood && run.name) named.push({ name: run.name, a, b });
    }
  }
  if (hood) out.push(`<path d="${dMinor}" fill="none" stroke="var(--map-casing)" stroke-width="${n1(wMinor + cas)}" stroke-linecap="round"/>`);
  out.push(`<path d="${dMinor}" fill="none" stroke="var(--map-street)" stroke-width="${n1(wMinor)}" stroke-linecap="round"${hood ? '' : ' opacity=".9"'}/>`);

  // parks and campuses over the local streets
  const areaLabels = [];
  for (const a of A.areas) {
    const pts = a.poly.map(gp);
    if (!seen(pts)) continue;
    const fill = a.kind === 'park' ? 'var(--map-park)' : a.kind === 'mil' ? 'var(--map-mil)' : 'var(--map-inst)';
    out.push(`<path d="${line(pts)}Z" fill="${fill}" stroke="${fill}" stroke-width="${hood ? 10 : 4}" stroke-linejoin="round"/>`);
    if (a.label) areaLabels.push({ name: a.name, p: gp(a.label), kind: a.kind });
  }

  // water
  const riverPts = A.river.pts.map(gp);
  out.push(`<path d="${smooth(riverPts)}" fill="none" stroke="var(--map-water)" stroke-width="${n1(A.river.width * ppm)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const c of A.creeks) {
    const pts = c.pts.map(gp);
    if (!seen(pts)) continue;
    out.push(`<path d="${smooth(pts)}" fill="none" stroke="var(--map-water)" stroke-width="${hood ? 7 : 2.2}" stroke-linecap="round"/>`);
  }

  // named roads: every casing, then every fill, so crossings join
  const byClass = { col: [], art: [], hwy: [] };
  for (const r of A.roads) {
    const pts = r.pts.map(gp);
    if (!seen(pts)) continue;
    byClass[r.cls].push({ r, pts, d: smooth(pts) });
  }
  const width = { col: wCol, art: wArt, hwy: wHwy };
  for (const cls of ['col', 'art', 'hwy']) {
    const d = byClass[cls].map((x) => x.d).join('');
    if (!d) continue;
    out.push(`<path d="${d}" fill="none" stroke="var(${cls === 'hwy' ? '--map-casing-2' : '--map-casing'})" stroke-width="${n1(width[cls] + cas * 2)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  for (const cls of ['col', 'art', 'hwy']) {
    const d = byClass[cls].map((x) => x.d).join('');
    if (!d) continue;
    out.push(`<path d="${d}" fill="none" stroke="var(${cls === 'hwy' ? '--map-hwy' : '--map-street'})" stroke-width="${n1(width[cls])}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }

  // names. A name is drawn only where its whole box is free.
  const taken = (view.reserve || []).map((b) => b.slice());
  // win: the part of the canvas a person will see, where the canvas is larger than its frame
  const win = view.window || [0, 0, w, h];
  const free = (box) => box[0] > win[0] + 4 && box[1] > win[1] + 4 && box[2] < win[2] - 4 && box[3] < win[3] - 4 && !taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
  const boxOf = (p, a, len, tall = 16) => {
    const hw = (Math.abs(Math.cos(a)) * len + Math.abs(Math.sin(a)) * tall) / 2 + 3;
    const hh = (Math.abs(Math.sin(a)) * len + Math.abs(Math.cos(a)) * tall) / 2 + 3;
    return [p[0] - hw, p[1] - hh, p[0] + hw, p[1] + hh];
  };
  const labels = [];
  const place = (name, p, a, cls, perChar) => {
    let ang = a;
    while (ang > Math.PI / 2) ang -= Math.PI;
    while (ang <= -Math.PI / 2) ang += Math.PI;
    const box = boxOf(p, ang, name.length * perChar);
    if (!free(box)) return false;
    taken.push(box);
    labels.push(`<text class="${cls}" transform="translate(${P(p)}) rotate(${n1((ang * 180) / Math.PI)})" text-anchor="middle" dy="4.5">${esc(name)}</text>`);
    return true;
  };

  // neighbourhoods first (they are the map's largest words), then roads
  for (const [name, x, y, rank] of A.hoods) {
    if (hood) continue;
    if (rank === 3 && ppm < 165) continue;
    if (rank === 2 && ppm < 110) continue;
    place(name.toUpperCase(), gp([x, y]), 0, 'map-hood', 10.2);
  }
  for (const cls of ['hwy', 'art', 'col']) {
    for (const { r, pts } of byClass[cls]) {
      const ts = hood ? [0.5, 0.25, 0.75, 0.38, 0.62, 0.12, 0.88] : r.labels || [];
      let done = 0;
      for (const t of ts) {
        if (done >= (hood ? 1 : 3)) break;
        const { p, a } = along(pts, t);
        if (p[0] < win[0] + 20 || p[0] > win[2] - 20 || p[1] < win[1] + 14 || p[1] > win[3] - 14) continue;
        if (place(r.name, p, a, 'map-road', 6.6)) done++;
      }
    }
  }
  if (hood) {
    for (const s of named) {
      // the part of the street inside the view
      const inside = [];
      for (let k = 0; k <= 20; k++) {
        const p = [s.a[0] + ((s.b[0] - s.a[0]) * k) / 20, s.a[1] + ((s.b[1] - s.a[1]) * k) / 20];
        if (p[0] > win[0] + 30 && p[0] < win[2] - 30 && p[1] > win[1] + 20 && p[1] < win[3] - 20) inside.push(p);
      }
      if (inside.length < 4) continue;
      const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
      for (const f of [0.5, 0.25, 0.75, 0.12, 0.88]) {
        const p = inside[Math.round((inside.length - 1) * f)];
        if (place(s.name, p, a, 'map-road', 6.6)) break;
      }
    }
  }
  for (const l of areaLabels) {
    if (!hood && ppm < 140) continue;
    place(l.name, l.p, 0, l.kind === 'park' ? 'map-park' : 'map-inst', 6.6);
  }
  return { svg: out.join('\n'), labels: labels.join(''), pt, w, h, ppm };
}

/**
 * A search drawn on a map or as a glyph: the circle of ground in its five
 * areas. areas: { middle, north, east, south, west }, each
 *   { s: 0..1 how much a search of it still counts (1 fresh, 0 faded out),
 *     now: someone is on it, next: where the next person is sent }
 * c is the centre in pixels, R the edge and r0 the middle, in pixels.
 */
const SIDES = [['north', 315, 45], ['east', 45, 135], ['south', 135, 225], ['west', 225, 315]];
function dialParts(c, R, r0, areas = {}, o = {}) {
  const g = [];
  const veil = o.veil === undefined ? 0.5 : o.veil;
  const hair = o.hair || 1;
  const alpha = (s) => (s > 0 ? n1(0.14 + 0.56 * s) : 0);
  if (veil) g.push(`<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(R)}" fill="var(--dial-ground)" fill-opacity="${veil}"/>`);
  // searched ground, fading
  for (const [key, b0, b1] of SIDES) {
    const a = areas[key] || {};
    if (a.s > 0) g.push(`<path d="${sector(c, r0, R, b0, b1)}" fill="var(--home)" fill-opacity="${alpha(a.s)}"/>`);
  }
  const mid = areas.middle || {};
  if (mid.s > 0) g.push(`<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r0)}" fill="var(--home)" fill-opacity="${alpha(mid.s)}"/>`);
  // the cut of the circle
  let cuts = '';
  for (const b of [45, 135, 225, 315]) cuts += `M${P(polar(c, r0, b))}L${P(polar(c, R, b))}`;
  g.push(`<path d="${cuts}" fill="none" stroke="var(--dial-line)" stroke-width="${hair}"/>`);
  g.push(`<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r0)}" fill="none" stroke="var(--dial-line)" stroke-width="${hair}"/>`);
  g.push(`<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(R)}" fill="none" stroke="var(--dial-edge)" stroke-width="${n1(hair * 1.25)}"/>`);
  // someone is on it now
  const dash = o.dash || (R > 60 ? '7 5' : R > 30 ? '4 3' : '2.6 2.2');
  const nowW = R > 60 ? 2.5 : R > 30 ? 2 : 1.6;
  const inset = nowW / 2 + hair / 2 + 0.6;
  for (const [key, b0, b1] of SIDES) {
    if (!(areas[key] || {}).now) continue;
    const pad = (inset / (R * 0.7)) * (180 / Math.PI);
    g.push(`<path d="${sector(c, r0 + inset, R - inset, b0 + pad, b1 - pad)}" fill="var(--home)" fill-opacity=".1" stroke="var(--home)" stroke-width="${nowW}" stroke-dasharray="${dash}" stroke-linejoin="round"${o.live ? ' class="dial-now"' : ''}/>`);
  }
  if (mid.now) g.push(`<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r0 - inset)}" fill="var(--home)" fill-opacity=".1" stroke="var(--home)" stroke-width="${nowW}" stroke-dasharray="${dash}"/>`);
  // where the next person is sent
  const nextW = R > 60 ? 3 : R > 30 ? 2.4 : 2;
  for (const [key, b0, b1] of SIDES) {
    if (!(areas[key] || {}).next) continue;
    g.push(`<path d="${sector(c, r0, R, b0, b1)}" fill="none" stroke="var(--dial-next)" stroke-width="${nextW}" stroke-linejoin="round"/>`);
  }
  if (mid.next) g.push(`<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r0)}" fill="none" stroke="var(--dial-next)" stroke-width="${nextW}"/>`);
  return g.join('');
}

/** The point at the centre of a search: lost, found or home. */
function centerDot(c, kind = 'lost', r = 4) {
  if (kind === 'none') return '';
  if (kind === 'home') {
    return `<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r + 2)}" fill="var(--home)" stroke="var(--dial-ground)" stroke-width="1.5"/><path d="M${n1(c[0] - r * 0.6)} ${n1(c[1])}l${n1(r * 0.42)} ${n1(r * 0.45)}l${n1(r * 0.8)} ${n1(-r * 0.9)}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r)}" fill="var(--${kind})" stroke="var(--dial-ground)" stroke-width="${r > 5 ? 2.5 : 1.5}"/>`;
}

/** A sighting: an orange dot, and with ring > 0 the small circle round it that one person goes to. */
function seenDot(c, r = 4, ring = 0) {
  return (ring ? `<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(ring)}" fill="var(--seen)" fill-opacity=".1" stroke="var(--seen)" stroke-width="1.5" stroke-dasharray="3 3"/>` : '') + `<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r)}" fill="var(--seen)" stroke="var(--dial-ground)" stroke-width="${r > 5 ? 2.5 : 1.5}"/>`;
}

/**
 * The dial by itself, for a card or a row. size in pixels across.
 * o: { center: 'lost' | 'found' | 'home' | 'none', seen: { bearing, dist 0..1 }, empty: draw it dashed (no search here) }
 */
function dial(size, areas = {}, o = {}) {
  const pad = 2.5;
  const R = size / 2 - pad;
  const r0 = R * 0.375;
  const c = [size / 2, size / 2];
  let inner;
  if (o.empty) {
    let cuts = '';
    for (const b of [45, 135, 225, 315]) cuts += `M${P(polar(c, r0, b))}L${P(polar(c, R, b))}`;
    inner = `<g fill="none" stroke="var(--dial-line)" stroke-width="1.25" stroke-dasharray="3 3"><circle cx="${c[0]}" cy="${c[1]}" r="${n1(R)}"/><circle cx="${c[0]}" cy="${c[1]}" r="${n1(r0)}"/><path d="${cuts}"/></g>`;
  } else {
    inner = dialParts(c, R, r0, areas, { veil: 1, hair: size >= 72 ? 1.25 : 1, live: o.live });
    if (o.seen) inner += seenDot(polar(c, R * o.seen.dist, o.seen.bearing), size >= 72 ? 4.5 : 3.2);
    inner += centerDot(c, o.center || 'lost', size >= 72 ? 4 : 2.8);
  }
  // one tick for north, so the glyph reads as a plan of ground and not a chart
  const tick = `<path d="M${n1(c[0])} ${n1(pad - 2.5)}v3.4" stroke="var(--dial-edge)" stroke-width="1.5" stroke-linecap="round"/>`;
  return `<svg class="dial" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${inner}${o.empty ? '' : tick}</svg>`;
}

/**
 * One SVG element: the ground, then what is drawn on the ground (searched
 * areas), then the street names, then the marks that must never be covered.
 */
function mapSvg(base, under = '', over = '', attrs = '') {
  return `<svg class="map-svg" width="${base.w}" height="${base.h}" viewBox="0 0 ${base.w} ${base.h}" ${attrs} aria-hidden="true">${base.svg}${under}${base.labels}${over}</svg>`;
}

module.exports = { baseMap, proj, groundFile, THEMES, dialParts, centerDot, seenDot, dial, mapSvg, esc, SIDES };
