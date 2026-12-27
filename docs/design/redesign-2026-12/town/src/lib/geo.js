// Geometry helpers for the mock maps. Nothing here is product code: the
// real site draws Leaflet tiles. The mockups draw a stylised Austin as SVG.
//
// Two spaces, both in miles:
//   grid space  what the streets are authored in (avenues run straight up)
//   true space  miles east and north of the origin; the grid is tilted in it,
//               as Austin's is, so nothing on the map is graph paper
const ROT = (11 * Math.PI) / 180;
const C = Math.cos(ROT);
const S = Math.sin(ROT);

/** grid -> true */
const G = (x, y) => [x * C + y * S, -x * S + y * C];
/** true -> grid */
const invG = (e, n) => [e * C - n * S, e * S + n * C];

function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n1 = (v) => (Math.round(v * 10) / 10).toString();
const P = (p) => `${n1(p[0])} ${n1(p[1])}`;

/** A straight polyline. */
const line = (pts) => 'M' + pts.map(P).join('L');

/** A smooth line through points (Catmull-Rom as cubic Beziers). */
function smooth(pts, closed = false) {
  if (pts.length < 3) return line(pts);
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${P(pts[0])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return d + (closed ? 'Z' : '');
}

/** Length of a polyline in its own units. */
function lengthOf(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

/** The point and the direction (radians) a fraction of the way along a polyline. */
function along(pts, t) {
  const total = lengthOf(pts);
  let want = total * t;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (want <= seg || i === pts.length - 1) {
      const k = seg ? Math.min(1, want / seg) : 0;
      return {
        p: [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k],
        a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]),
      };
    }
    want -= seg;
  }
  return { p: pts[0], a: 0 };
}

/** A point at a compass bearing (degrees, 0 is north, clockwise) and a distance from a centre, y down. */
const polar = (c, r, bearing) => {
  const b = (bearing * Math.PI) / 180;
  return [c[0] + r * Math.sin(b), c[1] - r * Math.cos(b)];
};

/** The outline of a ring sector between two bearings. r0 = 0 gives a wedge. */
function sector(c, r0, r1, b0, b1) {
  const sweep = ((b1 - b0) % 360 + 360) % 360;
  const large = sweep > 180 ? 1 : 0;
  const a = polar(c, r1, b0), b = polar(c, r1, b1);
  if (!r0) return `M${P(c)}L${P(a)}A${n1(r1)} ${n1(r1)} 0 ${large} 1 ${P(b)}Z`;
  const d = polar(c, r0, b1), e = polar(c, r0, b0);
  return `M${P(a)}A${n1(r1)} ${n1(r1)} 0 ${large} 1 ${P(b)}L${P(d)}A${n1(r0)} ${n1(r0)} 0 ${large} 0 ${P(e)}Z`;
}

module.exports = { ROT, G, invG, prng, n1, P, line, smooth, lengthOf, along, polar, sector };
