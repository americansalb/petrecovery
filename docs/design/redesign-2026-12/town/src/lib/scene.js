// The one afternoon every mockup shows, so no two screens disagree.
//
// Austin, a Saturday, 5:52 pm, light until 8:31 pm. Two pets are missing.
//   Biscuit  golden retriever, lost 2:40 pm from a yard on W 43rd St in Rosedale.
//            Middle searched 2:55 to 3:20 pm (all of it), east side 4:20 to 4:58 pm
//            (most of it), someone on the north side since 5:31 pm, seen 5:12 pm on
//            Ramsey Ave in the south side, which nobody has searched.
//   Mochi    grey and white cat, lost 7:30 pm yesterday from Avenue B in Hyde Park.
//            The middle was searched last night and has nearly faded. Nobody is out.
// One found dog (a small apricot poodle, Burnet Rd, 9:15 am) and one pet home
// again (Pepper, Monday). Six people within a mile get alerts.
const A = require('./austin');
const { dialParts, centerDot, seenDot, dial } = require('./map');
const { img } = require('./chrome');
const { n1 } = require('./geo');

const MI = { dogEdge: 0.2485, dogMid: 0.0932, catEdge: 0.0932, catMid: 0.0311, seen: 0.0932 };

const pets = {
  biscuit: {
    key: 'biscuit', name: 'Biscuit', photo: img('dog-retriever-golden.jpg'), kind: 'Golden retriever', hood: 'Rosedale',
    at: A.places.biscuit, edge: MI.dogEdge, mid: MI.dogMid,
    areas: { middle: { s: 0.8 }, east: { s: 0.62 }, north: { now: true }, south: { next: true }, west: {} },
    seen: { at: A.places.biscuitSeen, bearing: 167, dist: 0.86 },
  },
  mochi: {
    key: 'mochi', name: 'Mochi', photo: img('cat-4.jpg'), kind: 'Grey and white cat', hood: 'Hyde Park',
    at: A.places.mochi, edge: MI.catEdge, mid: MI.catMid,
    areas: { middle: { s: 0.1, next: true }, north: {}, east: {}, south: {}, west: {} },
  },
};

/** A search drawn on a base map: { under, over, c, R }. minR keeps a cat's small circle readable from town height. */
function searchOn(base, pet, o = {}) {
  const c = base.pt(...pet.at);
  const R = Math.max(pet.edge * base.ppm, o.minR || 0);
  const r0 = R * (pet.mid / pet.edge);
  const big = R > 90;
  const under = dialParts(c, R, r0, o.areas || pet.areas, { veil: o.veil === undefined ? (big ? 0.42 : 0.6) : o.veil, hair: big ? 1.25 : 1, live: true });
  let over = '';
  if (pet.seen && o.seen !== false) over += seenDot(base.pt(...pet.seen.at), big ? 7 : 3.6, big && o.seenRing !== false ? MI.seen * base.ppm : 0);
  over += centerDot(c, o.center || 'lost', big ? 7 : R > 30 ? 4 : 3.2);
  return { under, over, c, R, r0 };
}

/** The words Middle, North, East, South, West set on a big search circle. */
function areaNames(c, R, r0) {
  const at = (r, b) => [c[0] + r * Math.sin((b * Math.PI) / 180), c[1] - r * Math.cos((b * Math.PI) / 180)];
  const mid = (R + r0) / 2;
  const t = (p, s) => `<text class="map-area" x="${n1(p[0])}" y="${n1(p[1])}" text-anchor="middle" dy="4.5">${s}</text>`;
  return t(at(mid, 0), 'North') + t(at(mid, 90), 'East') + t(at(mid, 180), 'South') + t(at(mid, 270), 'West') + t([c[0], c[1] + r0 * 0.56], 'Middle');
}

/** You: a navy dot with a pale ring for how well the phone knows where it is. */
function youDot(p, r = 6) {
  return `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r * 2.8}" fill="var(--ink)" fill-opacity=".1"/><circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}" fill="var(--ink)" stroke="var(--dial-ground)" stroke-width="2.5"/>`;
}
/** A found pet: a blue point. */
function foundDot(p, r = 7) {
  return `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}" fill="var(--found)" stroke="var(--dial-ground)" stroke-width="2.5"/>`;
}
/** A pet that is home: green, and always the check. */
function homeDot(p, r = 9) {
  return `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}" fill="var(--home)" stroke="var(--dial-ground)" stroke-width="2.5"/><path d="M${n1(p[0] - r * 0.42)} ${n1(p[1] + r * 0.02)}l${n1(r * 0.3)} ${n1(r * 0.32)}l${n1(r * 0.56)} ${n1(-r * 0.62)}" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
}
/** The circle someone is told about: a plain dashed ring with four ticks. Not a search, so it has no areas. */
function alertRing(c, R) {
  let ticks = '';
  for (const b of [0, 90, 180, 270]) {
    const s = Math.sin((b * Math.PI) / 180), k = -Math.cos((b * Math.PI) / 180);
    ticks += `M${n1(c[0] + (R - 5) * s)} ${n1(c[1] + (R - 5) * k)}L${n1(c[0] + (R + 5) * s)} ${n1(c[1] + (R + 5) * k)}`;
  }
  return `<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(R)}" fill="var(--ink)" fill-opacity=".045" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="2 5" stroke-linecap="round"/><path d="${ticks}" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="round"/>`;
}

/** A label on the map, in HTML so the type is the page's own. align: where the chip sits from its point. */
function chip(p, html, o = {}) {
  const dx = o.align === 'left' ? 'calc(-100% - ' + (o.gap || 10) + 'px)' : o.align === 'center' ? '-50%' : (o.gap || 10) + 'px';
  const dy = o.align === 'center' ? (o.above ? 'calc(-100% - ' + (o.gap || 10) + 'px)' : (o.gap || 10) + 'px') : '-50%';
  const tag = o.href === false ? 'span' : 'a';
  return `<${tag} class="mchip${o.cls ? ' ' + o.cls : ''}"${tag === 'a' ? ' href="#"' : ''} style="left:${n1(p[0])}px;top:${n1(p[1])}px;--dx:${dx};--dy:${dy}">${html}</${tag}>`;
}

/** A box round a point, for keeping street names clear of it. */
const box = (p, hw, hh = hw) => [p[0] - hw, p[1] - hh, p[0] + hw, p[1] + hh];

module.exports = { pets, MI, searchOn, areaNames, youDot, foundDot, homeDot, alertRing, chip, box, dial };
