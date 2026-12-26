// Pieces more than one page uses: the board's cards and rows, the jobs, the
// map key, and the two drawings (the circle you are told about, and how a
// search works).
const I = require('../lib/icons');
const A = require('../lib/austin');
const { dial } = require('../lib/map');
const { frame } = require('../lib/frame');
const { img } = require('../lib/chrome');
const S = require('../lib/scene');

const B = S.pets.biscuit, M = S.pets.mochi;

function legend(quiet, full = true) {
  if (quiet) return `<div class="legend"><span><i class="sw" style="box-shadow:inset 0 0 0 1.5px var(--ink);background:rgba(11,23,48,.06)"></i>1 mile round you</span><span><i class="sw" style="background:var(--home)"></i>Home again</span></div>`;
  return `<div class="legend"><span><i class="sw sw-ground"></i>Searched${full ? ', fading over a day' : ' today'}</span><span><i class="sw sw-now"></i>${full ? 'Being searched now' : 'Out now'}</span><span><i class="sw sw-next"></i>Needs someone</span></div>`;
}

const dialBiscuit = (size = 64) => dial(size, B.areas, { seen: B.seen, live: true });
const dialMochi = (size = 64) => dial(size, M.areas, {});

function cardBiscuit() {
  return `<article class="pet">
  <a class="pet-photo" href="pet.html"><img src="${B.photo}" alt="Biscuit, a golden retriever"></a>
  <a class="pet-body" href="pet.html"><span class="chip chip-lost"><i></i>Lost 3 hours ago</span><span class="pet-name">Biscuit</span><span class="pet-meta">Golden retriever</span><span class="pet-meta">Rosedale · <b>0.6 mi</b> away</span></a>
  <div class="pet-dial dialbox">${dialBiscuit(64)}<b>2 of 5</b><span>areas today</span></div>
  <a class="pet-foot" href="help-active.html"><i class="dot dot-seen"></i><span>Seen 5:12 pm on Ramsey Ave. The south side needs someone.</span><b>Help search${I.chev(16)}</b></a>
</article>`;
}

function cardMochi() {
  return `<article class="pet">
  <a class="pet-photo" href="#"><img src="${M.photo}" alt="Mochi, a grey and white cat with a red collar"></a>
  <a class="pet-body" href="#"><span class="chip chip-lost"><i></i>Lost 22 hours ago</span><span class="pet-name">Mochi</span><span class="pet-meta">Grey and white cat</span><span class="pet-meta">Hyde Park · <b>1.7 mi</b> away</span></a>
  <div class="pet-dial dialbox">${dialMochi(64)}<b>1 of 5</b><span>21 h ago</span></div>
  <a class="pet-foot" href="#"><span>Nobody is out. Last night's search has nearly faded.</span><b>Help search${I.chev(16)}</b></a>
</article>`;
}

const JOBS = {
  south: ['40', 'Search the south side', '<b>Biscuit</b> · on foot · 0.6 mi from you'],
  flyers: ['20', 'Put up 10 flyers on Burnet Rd', '<b>Biscuit</b> · the flyer is ready to print'],
  camera: ['10', 'Check your doorbell camera', '<b>Biscuit</b> · 2:30 to 6 pm, Ramsey Ave or W 41st St'],
  yards: ['5', 'Look in your own yard and shed', '<b>Mochi</b> · if you live on Avenue A to D'],
  share: ['1', "Send Mochi's page to your street", '<b>Mochi</b> · 1.7 mi from you'],
};
function jobs(keys) {
  return keys.map((k) => {
    const [t, h, p] = JOBS[k];
    return `<a class="job" href="#"><time><b>${t}</b>min</time><div><h3>${h}</h3><p>${p}</p></div>${I.chev(18)}</a>`;
  }).join('');
}

const rowPoodle = () => `<a class="prow" href="#"><img src="${img('dog-poodle-miniature.jpg')}" alt="A small apricot poodle"><div><h3><span class="chip chip-found"><i></i>Found</span>Small apricot poodle</h3><p>Burnet Rd near W 49th St · 9:15 am today · no collar</p></div>${I.chev(18)}</a>`;
const rowPepper = () => `<a class="prow" href="#"><img src="${img('dog-terrier-border.jpg')}" alt="Pepper, a border terrier"><div><h3><span class="chip chip-home">${I.check(14)}Home</span>Pepper</h3><p>Found Monday in a garage on W 34th St, after 2 days.</p></div>${I.chev(18)}</a>`;
const rowRocky = () => `<a class="prow" href="#"><img src="${img('dog-boxer.jpg')}" alt="Rocky, a boxer"><div><h3><span class="chip chip-lost"><i></i>Lost 2 days</span>Rocky</h3><p>Boxer · Round Rock · 18 mi north of you</p></div>${I.chev(18)}</a>`;

/** The circle a person is told about, with what is inside it today. Two drawings: a phone's and a computer's. */
function toldMap(quiet, o = {}) {
  const theme = o.theme || 'navy';
  const one = (id, w, h, ppm, cls, shift, phone) => frame({
    id: `${id}${quiet ? '-quiet' : ''}-${theme}`, theme, cx: A.places.you[0] + shift, cy: A.places.you[1], ppm, level: 'town', w, h, slack: [60, 20], cls: `is-framed told-map ${cls}`,
    build: (p) => {
      const c = p.pt(...A.places.you), b = p.pt(...B.at), m = p.pt(...M.at);
      const R = ppm * 1;
      const mileAt = phone ? [c[0], c[1] + R] : [c[0], c[1] - R];
      const reserve = [S.box(c, 30, 26), S.box(mileAt, 44, 18)];
      let under = S.alertRing(c, R), over = '', chips = '';
      if (!quiet) {
        const sb = S.searchOn(p, B, { minR: 22 }), sm = S.searchOn(p, M, { minR: 16 });
        under += sb.under; over += sb.over;
        const told = '<i class="dot dot-lost"></i>Biscuit <em>told 2:52 pm</em>';
        chips += phone ? S.chip([b[0], b[1] - sb.R], told, { align: 'center', above: true, gap: 8 }) : S.chip(b, told, { gap: sb.R + 8 });
        reserve.push(S.box(b, sb.R + 6), phone ? [b[0] - 90, b[1] - sb.R - 40, b[0] + 90, b[1] - sb.R] : [b[0] + 20, b[1] - 18, b[0] + 230, b[1] + 18]);
        if (!phone) {
          under += sm.under; over += sm.over;
          chips += S.chip([m[0], m[1] + sm.R], 'Mochi <em>outside</em>', { cls: 'mchip-quiet', align: 'center', gap: 8, href: false });
          reserve.push(S.box(m, 30, 44));
        }
      }
      if (!phone) reserve.push([w / 2, h / 2 + 60, w, h]);
      over += S.youDot(c, 6);
      chips += S.chip(mileAt, '1 mile', { cls: 'mchip-quiet', align: 'center', above: true, gap: -14, href: false });
      chips += S.chip(c, o.who || 'You', { cls: 'mchip-quiet', align: 'center', gap: 14, href: false });
      return { under, over, chips, reserve };
    },
  });
  if (o.phoneOnly) return one('told-phone', 358, 236, 100, o.cls || '', 0, true);
  return one('told-phone', 358, 236, 100, 'only-phone', 0, true) + one('told-desk', 692, 460, 172, 'only-desk', 0.95, false);
}

/** How a search works, as the search itself: Biscuit's circle with four numbered marks. */
function howMap() {
  const one = (id, w, h, ppm, cls) => frame({
    id, cx: B.at[0], cy: B.at[1], ppm, level: 'hood', w, h, slack: [50, 20], cls: `is-framed how-map ${cls}`,
    build: (p) => {
      const c = p.pt(...B.at), seen = p.pt(...B.seen.at);
      const R = B.edge * ppm, r0 = B.mid * ppm;
      const s = S.searchOn(p, B, { veil: 0.45 });
      const at = (r, b) => [c[0] + r * Math.sin((b * Math.PI) / 180), c[1] - r * Math.cos((b * Math.PI) / 180)];
      const num = (q, n) => `<b class="num" style="left:${q[0].toFixed(1)}px;top:${q[1].toFixed(1)}px">${n}</b>`;
      return {
        under: s.under, over: S.areaNames(c, R, r0) + s.over,
        chips: S.chip(c, 'Lost here 2:40 pm', { align: 'center', above: true, gap: 12, href: false }) + num(at(R, 318), 1) + num(at(R * 0.7, 205), 2) + num(at(R * 0.72, 68), 3) + num([seen[0] + 20, seen[1] - 18], 4),
        reserve: [S.box(c, r0 + 4), [c[0] - 60, c[1] - R * 0.76, c[0] + 60, c[1] - R * 0.56], [c[0] - 60, c[1] + R * 0.56, c[0] + 60, c[1] + R * 0.82], S.box(seen, 60, 22), [c[0] + r0, c[1] - 16, c[0] + R, c[1] + 16], [c[0] - R, c[1] - 16, c[0] - r0, c[1] + 16]],
      };
    },
  });
  return one('how-phone', 358, 348, 500, 'only-phone') + one('how-desk', 720, 520, 760, 'only-desk');
}

function emptyTown() {
  return `<div class="empty">${dial(64, {}, { empty: true })}<h3>Nothing to search for today</h3><p>That is the usual day. Set a circle round your home and we text you when a pet is lost inside it.</p><a class="btn btn-solid" href="help-quiet.html">Get told when a pet is lost near me</a></div>`;
}

module.exports = { legend, cardBiscuit, cardMochi, jobs, JOBS, rowPoodle, rowPepper, rowRocky, toldMap, howMap, emptyTown, dialBiscuit, dialMochi };
