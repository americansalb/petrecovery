'use strict';
/** The maps each screen uses, built from lib/map.js with the same search drawn on all of them. */
const M = require('./map');
const { BISCUIT, MISO } = require('./parts');

const SEEN_G = [-690, 320]; // W Annie St near S 5th St, on the street grid

/** A search drawn small on the town map: a white disc, the circle and its areas, the lost point. */
function searchMark(p, areas, theme = 'paper', R = 15) {
  const T = M.THEMES[theme];
  return `<circle cx="${M.f(p[0])}" cy="${M.f(p[1])}" r="${R + 6}" fill="${T.surface}" stroke="rgba(11,21,40,.28)" stroke-width="1"/>${M.circle({ c: p, R, areas, theme, scaleStroke: 0.8 })}<circle cx="${M.f(p[0])}" cy="${M.f(p[1])}" r="4" fill="${T.lost}" stroke="${T.surface}" stroke-width="1.6"/>`;
}

/** The town with what is open in it: two searches and one found pet. Each has a face on the map. */
function townNow({ w, h, s, cx, cy, size = 'card', places = null, quiet = false, you = null, ring = 0, ringLabel = '', shields = true, lake = [1.55, -0.93] }) {
  const A = 'file:///tmp/claude-0/s/133163079455/scratchpad/mock-assets';
  return M.town({
    w, h, s, cx, cy, places, shields, lake,
    overlay: ({ P, T }) => {
      let o = '';
      if (you) {
        const y = P(you[0], you[1]);
        if (ring) {
          o += `<circle cx="${M.f(y[0])}" cy="${M.f(y[1])}" r="${M.f(ring * s)}" fill="${T.ink}" fill-opacity=".05" stroke="${T.ink}" stroke-width="1.8" stroke-dasharray="2 6" stroke-linecap="round"/>`;
          if (ringLabel) o += M.tag([y[0], y[1] - ring * s], ringLabel, { anchor: 't', dx: -14, maxX: w });
        }
        o += `<circle cx="${M.f(y[0])}" cy="${M.f(y[1])}" r="7" fill="${T.ink}" stroke="#fff" stroke-width="2.5"/>`;
        o += M.tag(y, 'You', { anchor: 'r', dx: 12, maxX: w });
      }
      if (quiet) return o;
      const b = P(-0.42, -1.62);
      const m = P(0.38, 3.15);
      const k = P(1.95, 0.7);
      const lead = (p, len, dir = 1) => `<path d="M ${M.f(p[0] + dir * 21)} ${M.f(p[1])} h ${dir * len}" stroke="${T.ink}" stroke-width="1.2"/>`;
      if (size === 'card') {
        const card = (photo, kind, chipText, since, name, what, state) => `<img src="${A}/${photo}" alt=""><span><span class="mcard__k"><span class="chip chip--${kind}">${chipText}</span><i>${since}</i></span><b>${name} <u>${what}</u></b><em>${state}</em></span>`;
        o += lead(b, 14) + lead(m, 14) + lead(k, 14, -1);
        o += M.tag(b, card('dog-retriever-golden.jpg', 'lost', 'Lost', '2 h 24 min', 'Biscuit', 'golden retriever', '1 person searching. <s>Seen 12 min ago.</s>'), { dx: 34, cls: 'mcard', hgt: 92, w: 372, maxX: w });
        o += M.tag(m, card('cat-1.jpg', 'lost', 'Lost', '13 h', 'Miso', 'cream cat, tan ears', 'Nobody is searching yet.'), { dx: 34, cls: 'mcard', hgt: 92, w: 330, maxX: w });
        o += M.tag(k, card('dog-husky.jpg', 'found', 'Found', 'yesterday', 'Husky', 'black and white', 'Luis has him. No collar.'), { dx: 34, anchor: 'l', cls: 'mcard', hgt: 92, w: 330, maxX: w });
      } else {
        const face = (photo, name, since) => `<img src="${A}/${photo}" alt=""><b>${name}</b>${since ? `<i>${since}</i>` : ''}`;
        o += M.tag(b, face('dog-retriever-golden.jpg', 'Biscuit', '2 h'), { dx: 25, cls: 'mface', hgt: 44, maxX: w });
        o += M.tag(m, face('cat-1.jpg', 'Miso', '13 h'), { dx: 25, cls: 'mface', hgt: 44, maxX: w });
        o += M.tag(k, face('dog-husky.jpg', 'Found', ''), { dx: 20, cls: 'mface', hgt: 44, maxX: w });
      }
      o += searchMark(b, BISCUIT) + searchMark(m, MISO);
      o += `<circle cx="${M.f(k[0])}" cy="${M.f(k[1])}" r="16" fill="#fff" stroke="rgba(11,21,40,.28)" stroke-width="1"/>` + M.foundDot(k, 'paper', 8);
      return o;
    },
  });
}

/**
 * Biscuit's search on the streets. notes: numbered marks for the explainer.
 * who: show who is on an area. theme: paper or console.
 */
function biscuitGround({ w, h, s, cx = 0, cy = 0, theme = 'paper', notes = false, names = true, who = true, lostTag = 'Lost here 7:40 am', seenTag = 'Seen 9:52 am', seenAnchor = 'l', scale = true, houses = true, labels = true, skipLabels = [], you = null, youAnchor = 'b', seenN = '', areas = BISCUIT, extra = null }) {
  return M.neighborhood({
    w, h, s, cx, cy, theme, houses, labels, skipLabels,
    under: ({ P }) => M.circle({ c: P(0, 0), R: 1320 * s, areas, theme, names: false }),
    overlay: ({ P, GP, T, w }) => {
      const c = P(0, 0);
      const R = 1320 * s;
      const sp = GP(...SEEN_G);
      let o = '';
      if (names) {
        const r0 = R * 0.37;
        const lab = (txt, p) => `<text x="${M.f(p[0])}" y="${M.f(p[1])}" text-anchor="middle" dominant-baseline="central" font-family="Instrument, sans-serif" font-size="13" font-weight="700" fill="${T.ink}" stroke="${theme === 'console' ? '#0B0E13' : '#fff'}" stroke-opacity=".9" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round">${txt}</text>`;
        o += lab('North', M.at(c, (r0 + R) / 2 + 12, 22)) + lab('East', M.at(c, (r0 + R) / 2 + 6, 80)) + lab('South', M.at(c, (r0 + R) / 2 + 8, 166)) + lab('West', M.at(c, (r0 + R) / 2 + 12, 258)) + lab('Middle', [c[0] + r0 * 0.1, c[1] + r0 * 0.56]);
      }
      o += M.seenDot(sp, theme, 300 * s, seenN);
      o += M.lostDot(c, theme, Math.max(6, Math.min(8, 30 * s)));
      if (who) o += M.tag(M.at(c, R * 0.69, -16), 'Priya', { anchor: 'b', dx: 2, cls: 'mtag--on', maxX: w });
      if (lostTag) o += M.tag(c, lostTag, { anchor: 'r', dx: 14, maxX: w });
      if (seenTag) o += M.tag(sp, seenTag, { anchor: seenAnchor, dx: 14, cls: 'mtag--seen', maxX: w });
      if (you) {
        const y = GP(...you);
        o += `<circle cx="${M.f(y[0])}" cy="${M.f(y[1])}" r="7" fill="${T.ink}" stroke="#fff" stroke-width="2.5"/>` + M.tag(y, 'You', { anchor: youAnchor, dx: 12, maxX: w });
      }
      if (notes) {
        const n = (i, p) => M.tag(p, String(i), { anchor: 't', dx: -17, cls: 'mtag--n', w: 40, maxX: w });
        o += n(1, M.at(c, R * 1.0, 62)) + n(2, M.at(c, R * 0.86, -36)) + n(3, M.at(c, R * 0.62, 204)) + n(4, [sp[0] - 300 * s * 0.7, sp[1] - 300 * s * 0.7 + 8]);
      }
      if (extra) o += extra({ P, GP, T, c, R, w });
      if (scale) o += M.furniture({ w, h, s, T, side: scale === 'right' || scale === 'top-right' ? 'right' : 'left', yUp: scale === 'top-right' ? h - 40 : 16 });
      return o;
    },
  });
}

module.exports = { townNow, biscuitGround, searchMark, SEEN_G };

/** One area's own mark for a list: the dial with only that area lit. */
function areaGlyph(key, areas = BISCUIT, theme = 'paper', size = 28) {
  const only = { mid: { state: 'none' }, n: { state: 'none' }, e: { state: 'none' }, s: { state: 'none' }, w: { state: 'none' } };
  only[key] = areas[key];
  return M.dial({ size, areas: only, theme, letters: false, bg: false, lost: false, title: 'Area' });
}

/** The desk, drawn as it is on a computer: the dial and the figures, the map, and the ground area by area. */
function desk({ notes = true, mapW = 700, mapH = 520, s = 0.168 } = {}) {
  const A = 'file:///tmp/claude-0/s/133163079455/scratchpad/mock-assets';
  const { chip } = require('./parts');
  const rows = [
    ['mid', 'The middle', 'Searched 54 min ago by Mike. 35 min, all of it.', '9:10 am'],
    ['n', 'North side', 'Priya is searching it now.', 'since 9:41 am'],
    ['e', 'East side', 'Not searched yet. Given out next.', 'about 45 min'],
    ['s', 'South side', 'Searched 1 h 44 min ago by Sam. 25 min, about half.', '8:20 am'],
    ['w', 'West side', 'Not searched yet. Biscuit was seen here.', '9:52 am'],
  ];
  const people = [['P', 'Priya', 'Searching the north side since 9:41 am', 'on'], ['M', 'Mike', 'Free since 9:10 am. Searched the middle.', ''], ['S', 'Sam', 'Free since 8:20 am. 0.3 mi from the sighting.', '']];
  return `<div class="desk console">
  <div class="desk__top"><img src="${A}/dog-retriever-golden.jpg" alt=""><b>Biscuit</b>${chip('lost', 'Lost')}<span class="desk__who">Dana's dog, golden retriever</span><span class="desk__seen">Seen 9:52 am on W Annie St</span><span class="data">AUS-2026-0214 &nbsp; 30.2493 N &nbsp; 97.7577 W</span></div>
  <div class="desk__body">
    <div class="desk__side">
      <div class="desk__sum">${M.dial({ size: 132, areas: BISCUIT, theme: 'console', sight: { far: 0.56, brg: 290 } })}<div><div class="desk__big">2 <small>of 5</small></div><div class="desk__cap">areas searched</div></div></div>
      <div class="desk__figs"><div><b>2 h 24</b><span>missing</span></div><div class="is-on"><b>1</b><span>searching</span></div><div class="is-seen"><b>1</b><span>sighting</span></div></div>
      <div class="desk__need"><span class="desk__needk">Sighting, 12 minutes ago</span><b>Seen on W Annie St near S 5th St</b><p>860 ft from where Biscuit was lost. Nobody has gone there yet. One person goes to a sighting.</p><span class="btn">Ask Sam to go</span></div>
      <div class="desk__people"><span class="desk__h">People, 3</span>${people.map(([i, n, what, on]) => `<div class="desk__person${on ? ' is-on' : ''}"><i>${i}</i><div><b>${n}</b><span>${what}</span></div></div>`).join('')}</div>
    </div>
    <div class="desk__map">
      ${biscuitGround({ w: mapW, h: mapH, s, cy: -150, cx: -40, theme: 'console', notes, lostTag: 'Lost here 7:40 am', seenTag: '', scale: false, skipLabels: ['W Annie St', 'W Johanna St', 'W Monroe St', 'W Live Oak St'] })}
      <div class="desk__ctl"><span class="is-on">Map</span><span>Satellite</span><span>The whole search</span></div>
      <div class="desk__key"><span><i class="lg-next"></i>Given out next</span><span><i class="lg-none"></i>Not searched</span><span><i class="lg-busy"></i>Being searched</span><span><i class="lg-done"></i>Searched just now</span><span><i class="lg-fade"></i>Fades over a day</span><span><i class="lg-seen"></i>Round a sighting</span></div>
    </div>
    <div class="desk__panel">
      <div class="desk__tabs"><span>People 3</span><span class="is-on">Ground</span><span>Sightings 1</span><span>Messages</span></div>
      <ul class="desk__rows">${rows.map(([k, name, what, when]) => `<li>${areaGlyph(k, BISCUIT, 'console')}<div><b>${name}</b><span>${what}</span></div><i>${when}</i></li>`).join('')}</ul>
      <div class="desk__far"><b>Further out</b><span>A quarter mile to half a mile. 8 more areas. Not part of the search yet.</span></div>
    </div>
  </div>
</div>`;
}

module.exports.areaGlyph = areaGlyph;
module.exports.desk = desk;
