// The map and the dial, drawn as SVG. Coordinates are miles east and north of
// where Max was lost (Kinney Ave and Hether St, Zilker, Austin). The street
// plan is a believable sketch of the ground between Zilker Park and Bouldin
// Creek, not a survey.

const LIGHT = {
  land: '#ECE6D8', park: '#D5DEC1', water: '#BCD3DF', street: '#FFFDF6', casing: '#D6CDB8',
  rail: '#8B8676', label: '#6A6557', halo: '#ECE6D8', ink: '#0B1730', green: '11,122,91',
  lost: '#D3261C', seen: '#EA5B0C', open: 'rgba(255,254,250,.42)', sheet: '#FFFEFA',
};
const DESK = {
  land: '#0D1118', park: '#101A17', water: '#0A1826', street: '#1C2330', casing: '#0D1118',
  rail: '#3A4250', label: '#7C8595', halo: '#0D1118', ink: '#D5D9E2', green: '38,190,140',
  lost: '#F0463A', seen: '#F97316', open: 'rgba(255,255,255,.03)', sheet: '#11151E',
};

// name, kind, points, label spot {x, y, rot}
const ROADS = [
  ['Loop 1', 'hwy', [[-1.2, 1.4], [-1.22, 0.6], [-1.3, 0.0], [-1.42, -0.7], [-1.5, -1.4]]],
  ['Barton Springs Rd', 'main', [[-1.7, 0.36], [-1.1, 0.42], [-0.6, 0.5], [-0.2, 0.5], [0.36, 0.47], [0.9, 0.44], [1.9, 0.42]]],
  ['S Lamar Blvd', 'main', [[0.66, 1.3], [0.5, 0.8], [0.36, 0.47], [0.2, 0.05], [0.02, -0.4], [-0.22, -0.8], [-0.5, -1.4]]],
  ['W Oltorf St', 'main', [[-0.11, -0.62], [0.5, -0.6], [1.9, -0.58]]],
  ['S 1st St', 'main', [[1.0, 1.3], [0.98, 0.44], [0.95, -0.6], [0.93, -1.4]]],
  ['S Congress Ave', 'main', [[1.4, 1.3], [1.38, 0.4], [1.36, -1.4]]],
  ['Riverside Dr', 'street', [[0.5, 0.74], [1.0, 0.7], [1.9, 0.64]]],
  ['Azie Morton Rd', 'street', [[-0.62, 0.5], [-0.66, 0.1], [-0.75, -0.4], [-0.9, -0.9], [-1.0, -1.4]]],
  ['Barton Hills Dr', 'street', [[-0.66, 0.1], [-1.0, -0.05], [-1.3, -0.3]]],
  // Zilker, west of Lamar
  ['Kinney Ave', 'street', [[0, 0.5], [0, 0.0], [0, -0.36], [0.03, -0.4]]],
  ['Bluebonnet Ln', 'street', [[-0.24, 0.5], [-0.24, -0.1], [-0.27, -0.6], [-0.2, -0.76]]],
  ['Ann Arbor Ave', 'street', [[-0.12, 0.3], [-0.12, -0.36]]],
  ['Jessie St', 'street', [[0.11, 0.48], [0.11, -0.12]]],
  ['Dexter St', 'street', [[-0.62, 0.3], [-0.35, 0.3]]],
  ['', 'street', [[-0.56, 0.4], [-0.56, -0.2]]],
  ['Goodrich Ave', 'street', [[-0.35, 0.4], [-0.35, -0.24]]],
  ['Rabb Rd', 'street', [[-0.46, 0.2], [-0.47, -0.3], [-0.5, -0.62], [-0.62, -0.9]]],
  ['Hether St', 'street', [[-0.46, 0.0], [0.18, 0.0]]],
  ['Garner Ave', 'street', [[-0.46, 0.1], [0.22, 0.1]]],
  ['Juliet St', 'street', [[-0.24, 0.2], [0.26, 0.2]]],
  ['Treadwell St', 'street', [[-0.35, 0.3], [0.29, 0.3]]],
  ['Virginia Ave', 'street', [[-0.35, 0.4], [0.33, 0.4]]],
  ['Collier St', 'street', [[-0.47, -0.12], [0.13, -0.12]]],
  ['Ford St', 'street', [[-0.47, -0.24], [0.08, -0.24]]],
  ['Arpdale St', 'street', [[-0.5, -0.36], [0.03, -0.36]]],
  ['Lund St', 'street', [[-0.5, -0.5], [-0.03, -0.5]]],
  ['', 'street', [[-0.62, -0.2], [-0.47, -0.2]]],
  ['', 'street', [[-0.9, -0.3], [-0.72, -0.34], [-0.5, -0.5]]],
  ['', 'street', [[-1.25, -0.6], [-0.85, -0.62], [-0.62, -0.9]]],
  // Bouldin Creek, east of Lamar
  ['S 5th St', 'street', [[0.63, 0.45], [0.6, -0.6], [0.58, -1.1]]],
  ['S 3rd St', 'street', [[0.8, 0.44], [0.77, -0.6], [0.76, -1.1]]],
  ['W Gibson St', 'street', [[0.3, 0.28], [1.38, 0.26]]],
  ['W Monroe St', 'street', [[0.24, 0.13], [1.38, 0.11]]],
  ['W Annie St', 'street', [[0.5, 0.0], [1.38, -0.02]]],
  ['W Mary St', 'street', [[0.13, -0.14], [1.38, -0.16]]],
  ['W Johanna St', 'street', [[0.5, -0.29], [1.38, -0.31]]],
  ['W Live Oak St', 'street', [[0.44, -0.44], [1.9, -0.46]]],
  ['', 'street', [[0.1, -0.8], [0.6, -0.8], [1.36, -0.82]]],
  ['', 'street', [[-0.1, -1.0], [0.58, -1.0], [1.36, -1.02]]],
  ['', 'street', [[1.16, 0.43], [1.15, -1.1]]],
  ['', 'street', [[1.38, 0.1], [1.9, 0.08]]],
  ['', 'street', [[1.38, -0.2], [1.9, -0.22]]],
  ['', 'street', [[1.62, 0.42], [1.6, -1.1]]],
];
const RAIL = [[0.57, 1.3], [0.5, 0.47], [0.46, 0.0], [0.42, -0.6], [0.37, -1.4]];
const LAKE = [[-1.9, 0.97], [-1.0, 0.93], [-0.4, 0.86], [0.2, 0.84], [0.8, 0.8], [1.9, 0.72], [1.9, 0.96], [0.8, 1.02], [0.2, 1.06], [-0.4, 1.1], [-1.0, 1.14], [-1.9, 1.18]];
const CREEK = [[-1.6, -0.42], [-1.2, -0.15], [-0.95, 0.1], [-0.74, 0.3], [-0.56, 0.42], [-0.44, 0.62], [-0.38, 0.87]];
const POOL = [[-0.66, 0.36], [-0.5, 0.46]];
const BOULDIN = [[0.54, -1.2], [0.52, -0.6], [0.5, -0.2], [0.55, 0.2], [0.6, 0.5], [0.6, 0.82]];
const PARKS = [
  [[-1.22, 0.95], [-0.4, 0.86], [-0.4, 0.55], [-0.62, 0.5], [-0.66, 0.2], [-0.9, 0.08], [-1.24, 0.3]],
  [[0.4, 0.83], [0.98, 0.8], [0.98, 0.52], [0.42, 0.54]],
  [[-0.46, 0.1], [-0.35, 0.1], [-0.35, 0.0], [-0.46, 0.0]],
];


// Geometry is cut to the frame so nothing is drawn past the edge of the map.
function clipSeg(x0, y0, x1, y1, a, b, c, d) {
  let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0;
  const p = [-dx, dx, -dy, dy], q = [x0 - a, c - x0, y0 - b, d - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return null; } else {
      const r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
  }
  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
}
function clipLine(pts, w, h, pad = 2) {
  let d = '', px = null, py = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const c = clipSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], -pad, -pad, w + pad, h + pad);
    if (!c) continue;
    const f = (n) => +n.toFixed(1);
    if (px === null || Math.abs(px - c[0]) > 0.05 || Math.abs(py - c[1]) > 0.05) d += `M${f(c[0])} ${f(c[1])}`;
    d += `L${f(c[2])} ${f(c[3])}`; px = c[2]; py = c[3];
  }
  return d;
}
function clipPoly(pts, w, h, pad = 2) {
  const edges = [[(p) => p[0] >= -pad, (a, b) => [-pad, a[1] + ((b[1] - a[1]) * (-pad - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= w + pad, (a, b) => [w + pad, a[1] + ((b[1] - a[1]) * (w + pad - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= -pad, (a, b) => [a[0] + ((b[0] - a[0]) * (-pad - a[1])) / (b[1] - a[1]), -pad]],
    [(p) => p[1] <= h + pad, (a, b) => [a[0] + ((b[0] - a[0]) * (h + pad - a[1])) / (b[1] - a[1]), h + pad]]];
  let out = pts;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      if (inside(a)) { out.push(a); if (!inside(b)) out.push(cut(a, b)); } else if (inside(b)) out.push(cut(a, b));
    }
    if (!out.length) return '';
  }
  return out.map((p) => `${+p[0].toFixed(1)},${+p[1].toFixed(1)}`).join(' ');
}

const WEDGES = { north: [45, 135], west: [135, 225], south: [225, 315], east: [315, 405] };
const R_OUT = 0.25, R_IN = 0.095; // a quarter mile; 500 ft

const AUSTIN = { roads: ROADS, rail: RAIL, lake: LAKE, creeks: [[CREEK, 9, 3.5], [POOL, 22, 7], [BOULDIN, 5, 2]], parks: PARKS };

// A second sketch: Lockhart, Texas, a small town 29 miles south of Austin, for the quiet-town screens.
const grid = (xs, ys) => [...xs.map((x) => ['', 'street', [[x, -0.82], [x + 0.02, 0.82]]]), ...ys.map((y) => ['', 'street', [[-0.82, y], [0.9, y + 0.02]]])];
const LOCKHART = {
  roads: [
    ['S Colorado St', 'main', [[0.02, 1.6], [0.08, 0.4], [0.1, -0.5], [0.2, -1.6]]],
    ['W San Antonio St', 'main', [[-2.1, -0.08], [-0.6, 0.0], [0.6, 0.02], [2.1, 0.12]]],
    ['', 'street', [[-2.1, 0.9], [-0.82, 0.62]]], ['', 'street', [[0.9, -0.45], [2.1, -0.7]]], ['', 'street', [[-0.82, -0.6], [-1.6, -1.4]]], ['', 'street', [[0.9, 0.62], [1.5, 1.6]]],
    ['', 'street', [[1.1, 0.07], [1.15, -1.3]]], ['', 'street', [[-1.2, -0.04], [-1.25, 1.5]]],
    ...grid([-0.75, -0.6, -0.45, -0.3, -0.15, 0.25, 0.4, 0.55, 0.7, 0.85], [-0.75, -0.6, -0.45, -0.3, -0.15, 0.15, 0.3, 0.45, 0.6, 0.75]),
  ],
  rail: [[-2.1, 0.42], [-0.5, 0.52], [0.6, 0.7], [2.1, 1.15]],
  lake: null,
  creeks: [[[[1.0, 1.6], [0.98, 0.8], [1.12, 0.2], [1.3, -0.4], [1.28, -1.6]], 7, 3]],
  parks: [[[0.95, 0.5], [1.2, 0.45], [1.28, -0.1], [1.05, -0.05]], [[-0.07, 0.07], [0.02, 0.07], [0.02, -0.02], [-0.07, -0.02]]],
};

function mapSVG(o) {
  const T = o.theme === 'desk' ? DESK : LIGHT;
  const G = o.geo === 'lockhart' ? LOCKHART : AUSTIN;
  const { w, h, scale } = o;
  const cx = o.cx || 0, cy = o.cy || 0;
  const X = (x) => +((x - cx) * scale + w / 2).toFixed(1);
  const Y = (y) => +((cy - y) * scale + h / 2).toFixed(1);
  const px = (a) => a.map(([x, y]) => [X(x), Y(y)]);
  const pad = o.pad == null ? 2 : o.pad;
  const line = (a, attrs) => { const d = clipLine(px(a), w, h, pad); return d ? `<path d="${d}" fill="none" ${attrs}/>` : ''; };
  const poly = (a, attrs) => { const p = clipPoly(px(a), w, h, pad); return p ? `<polygon points="${p}" ${attrs}/>` : ''; };
  const zoom = scale >= 300;
  const wStreet = zoom ? Math.max(3.5, scale * 0.011) : 1.6;
  const wMain = zoom ? Math.max(7, scale * 0.02) : 3.6;
  const wHwy = wMain * 1.35;
  const out = [];
  out.push(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${o.alt || 'Map'}">`);
  out.push(`<rect width="${w}" height="${h}" fill="${T.land}"/>`);
  for (const p of G.parks) out.push(poly(p, `fill="${T.park}"`));
  if (G.lake) out.push(poly(G.lake, `fill="${T.water}"`));
  for (const [c, wz, ww] of G.creeks) out.push(line(c, `stroke="${T.water}" stroke-width="${zoom ? wz : ww}" stroke-linejoin="round"`));
  const kinds = { street: wStreet, main: wMain, hwy: wHwy };
  if (T === LIGHT) {
    for (const [, kind, p] of G.roads) if (kind !== 'street') out.push(line(p, `stroke="${T.casing}" stroke-width="${kinds[kind] + 2}" stroke-linejoin="round"`));
  }
  for (const k of ['street', 'main', 'hwy']) {
    for (const [, kind, p] of G.roads) if (kind === k) out.push(line(p, `stroke="${T.street}" stroke-width="${kinds[kind]}" stroke-linejoin="round"`));
  }
  out.push(line(G.rail, `stroke="${T.rail}" stroke-width="1.5"`));
  out.push(line(G.rail, `stroke="${T.rail}" stroke-width="6" stroke-dasharray="1.5 7"`));

  // Street names, only the ones asked for: { text, x, y, rot }
  for (const l of o.labels || []) {
    const big = l.kind === 'area';
    out.push(`<text x="${X(l.x)}" y="${Y(l.y)}" ${l.rot ? `transform="rotate(${l.rot} ${X(l.x)} ${Y(l.y)})"` : ''} text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="${big ? 600 : 500}" ${big ? 'letter-spacing="1.2"' : ''} fill="${T.label}" stroke="${T.halo}" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${big ? l.text.toUpperCase() : l.text}</text>`);
  }

  // Someone's alert circle: dashed, never filled.
  if (o.alert) {
    const a = o.alert;
    out.push(`<circle cx="${X(a.x)}" cy="${Y(a.y)}" r="${(a.r * scale).toFixed(1)}" fill="${T === LIGHT ? 'rgba(255,254,250,.22)' : 'none'}" stroke="${T.ink}" stroke-width="1.75" stroke-dasharray="7 6"/>`);
  }

  // A search: the circle of ground, cut into areas.
  for (const s of o.searches || []) {
    const sx = X(s.x), sy = Y(s.y);
    const ro = (s.rOut || R_OUT) * scale, ri = (s.rIn || R_IN) * scale;
    const P = (r, deg) => { const t = (deg * Math.PI) / 180; return `${(sx + r * Math.cos(t)).toFixed(1)} ${(sy - r * Math.sin(t)).toFixed(1)}`; };
    const wedge = (a0, a1) => `M${P(ro, a0)} A${ro.toFixed(1)} ${ro.toFixed(1)} 0 0 0 ${P(ro, a1)} L${P(ri, a1)} A${ri.toFixed(1)} ${ri.toFixed(1)} 0 0 1 ${P(ri, a0)} Z`;
    const shape = (key) => (key === 'middle' ? `<circle cx="${sx}" cy="${sy}" r="${ri.toFixed(1)}"` : `<path d="${wedge(...WEDGES[key])}"`);
    const lw = s.thin ? 1 : 1.5;
    const st = s.areas || {};
    const order = ['north', 'east', 'south', 'west', 'middle'];
    // fills
    for (const key of order) {
      const a = st[key] || {};
      let fill = T.open;
      if (a.g != null) fill = `rgba(${T.green},${(0.1 + 0.5 * a.g).toFixed(2)})`;
      if (a.now) fill = `rgba(${T.green},.16)`;
      out.push(`${shape(key)} fill="${fill}" stroke="${T.ink}" stroke-width="${lw}" stroke-linejoin="round"/>`);
    }
    for (const key of order) {
      const a = st[key] || {};
      if (a.now) out.push(`${shape(key)} fill="none" stroke="rgb(${T.green})" stroke-width="${s.thin ? 1.5 : 2.5}" stroke-dasharray="${s.thin ? '3 3' : '6 5'}" stroke-linejoin="round"/>`);
    }
    for (const key of order) {
      const a = st[key] || {};
      if (a.next) out.push(`${shape(key)} fill="none" stroke="${T.ink}" stroke-width="${s.thin ? 2 : 3.5}" stroke-linejoin="round"/>`);
    }
    if (s.names) {
      for (const key of ['north', 'east', 'south', 'west']) {
        const [a0, a1] = WEDGES[key]; const t = (((a0 + a1) / 2) * Math.PI) / 180; const r = ro + 14;
        out.push(`<text x="${(sx + r * Math.cos(t)).toFixed(1)}" y="${(sy - r * Math.sin(t)).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="600" letter-spacing="1" fill="${T.ink}" stroke="${T.halo}" stroke-width="3.5" paint-order="stroke" ${key === 'east' ? `transform="rotate(90 ${(sx + r * Math.cos(t)).toFixed(1)} ${(sy - r * Math.sin(t)).toFixed(1)})"` : ''} ${key === 'west' ? `transform="rotate(-90 ${(sx + r * Math.cos(t)).toFixed(1)} ${(sy - r * Math.sin(t)).toFixed(1)})"` : ''}>${key.toUpperCase()}</text>`);
      }
    }
  }

  // The circle round a sighting: one person goes.
  for (const p of o.seen || []) {
    if (p.r) out.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${(p.r * scale).toFixed(1)}" fill="rgba(234,91,12,.12)" stroke="${T.seen}" stroke-width="1.75" stroke-dasharray="5 4"/>`);
  }
  for (const p of o.lines || []) {
    out.push(`<line x1="${X(p.a[0])}" y1="${Y(p.a[1])}" x2="${X(p.b[0])}" y2="${Y(p.b[1])}" stroke="${T.ink}" stroke-width="1.5" stroke-dasharray="2 4" stroke-linecap="round"/>`);
  }
  for (const p of o.seen || []) {
    out.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.small ? 5 : 8.5}" fill="${T.sheet}"/><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.small ? 3.5 : 6}" fill="${T.seen}"/>`);
  }
  for (const p of o.lost || []) {
    out.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.small ? 5.5 : 9.5}" fill="${T.sheet}"/><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.small ? 4 : 6.5}" fill="${T.lost}"/>`);
  }
  for (const p of o.you || []) {
    out.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="8" fill="${T.sheet}"/><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5.5" fill="${T.ink}"/>`);
  }
  out.push('</svg>');

  // Names and places are HTML over the map so they never scale below 13 px.
  const tags = (o.tags || []).map((t) => {
    const cls = ['tag', `tag--${t.kind}`, t.out ? 'tag--out' : '', t.anchor ? `tag--${t.anchor}` : '', t.cls || ''].filter(Boolean).join(' ');
    const left = X(t.x) + (t.dx || 0), top = Y(t.y) + (t.dy || 0);
    const inner = t.kind === 'person'
      ? `<span class="i">${t.text[0]}</span>${t.text}${t.time ? ` <em>${t.time}</em>` : ''}`
      : `${t.text}${t.time ? ` <em>${t.time}</em>` : ''}`;
    return `<span class="${cls}" style="left:${left}px;top:${top}px">${inner}</span>`;
  }).join('');
  const scaleBar = o.bar ? `<span class="map__scale ${o.bar.top ? 'map__scale--top' : ''}"${o.bar.right != null ? ` style="right:${o.bar.right}px"` : ''}><i style="width:${(o.bar.miles * scale).toFixed(0)}px"></i>${o.bar.text}</span>` : '';
  return `<div class="map ${o.theme === 'desk' ? 'map--desk' : ''} ${o.cls || ''}" style="width:${w}px;max-width:100%">${out.join('')}${tags}${scaleBar}${o.key || ''}</div>`;
}

// The dial: the same circle as a glyph. areas: { middle, north, east, south, west } each { g, now, next }.
function dial(size, areas = {}, opt = {}) {
  const c = 20, ro = 18, ri = 7;
  const ink = opt.ink || '#0B1730', green = opt.green || '11,122,91', open = opt.open || '#FFFEFA';
  const P = (r, deg) => { const t = (deg * Math.PI) / 180; return `${(c + r * Math.cos(t)).toFixed(2)} ${(c - r * Math.sin(t)).toFixed(2)}`; };
  const wedge = (a0, a1) => `M${P(ro, a0)} A${ro} ${ro} 0 0 0 ${P(ro, a1)} L${P(ri, a1)} A${ri} ${ri} 0 0 1 ${P(ri, a0)} Z`;
  const shape = (key) => (key === 'middle' ? `<circle cx="${c}" cy="${c}" r="${ri}"` : `<path d="${wedge(...WEDGES[key])}"`);
  const order = ['north', 'east', 'south', 'west', 'middle'];
  let s = `<svg class="dial" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">`;
  for (const key of order) {
    const a = areas[key] || {};
    let fill = open;
    if (a.g != null) fill = `rgba(${green},${(0.12 + 0.55 * a.g).toFixed(2)})`;
    if (a.now) fill = `rgba(${green},.18)`;
    s += `${shape(key)} fill="${fill}" stroke="${ink}" stroke-width="1.25" stroke-linejoin="round"/>`;
  }
  for (const key of order) { const a = areas[key] || {}; if (a.now) s += `${shape(key)} fill="none" stroke="rgb(${green})" stroke-width="2" stroke-dasharray="2.5 2" stroke-linejoin="round"/>`; }
  for (const key of order) { const a = areas[key] || {}; if (a.next) s += `${shape(key)} fill="none" stroke="${ink}" stroke-width="2.75" stroke-linejoin="round"/>`; }
  if (opt.dot !== false) s += `<circle cx="${c}" cy="${c}" r="2.4" fill="${opt.dotColor || '#D3261C'}"/>`;
  s += '</svg>';
  return s;
}

module.exports = { mapSVG, dial, R_OUT, R_IN };
