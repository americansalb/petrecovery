// Three real things a report makes, drawn in this direction's system:
// the flyer, the helper's search screen on a phone (light) and the desk (dark).
const k = require('./kit');
const { IMG, I, stamp, avatar, dial, sarama, who } = k;

// A QR-looking block (not a working code).
function qr(size) {
  const n = 25, c = size / n; let s = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><rect width="${size}" height="${size}" fill="#fff"/>`;
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const finder = (x, y) => (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (finder(x, y)) continue; if (rnd() > 0.52) s += `<rect x="${(x * c).toFixed(2)}" y="${(y * c).toFixed(2)}" width="${(c + 0.3).toFixed(2)}" height="${(c + 0.3).toFixed(2)}" fill="#0B1730"/>`; }
  for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) s += `<rect x="${fx * c}" y="${fy * c}" width="${7 * c}" height="${7 * c}" fill="#0B1730"/><rect x="${(fx + 1) * c}" y="${(fy + 1) * c}" width="${5 * c}" height="${5 * c}" fill="#fff"/><rect x="${(fx + 2) * c}" y="${(fy + 2) * c}" width="${3 * c}" height="${3 * c}" fill="#0B1730"/>`;
  return s + '</svg>';
}

const flyer = `${k.head('Flyer for Max')}
<body style="background:#8a8679;padding:24px">
<div class="flyer" id="flyer">
  <div class="flyer__band">Lost dog</div>
  <div class="flyer__photo"><img src="${IMG.max}" alt="" style="object-position:55% 38%"></div>
  <div class="flyer__body">
    <div class="flyer__name">Max</div>
    <p class="flyer__desc">Golden retriever, 4 years. Purple harness.</p>
    <p class="flyer__where">Lost Sat, Dec 26 near Kinney Ave and Hether St.</p>
    <p class="flyer__do">If you see him, don't chase or call out.</p>
    <div class="flyer__foot">
      <div><p class="flyer__call">Call or text Avery</p><p class="flyer__num">(512) 555-0100</p><p class="flyer__url">reunitepets.org/max</p></div>
      <div class="flyer__qr">${qr(132)}<p>Seen him? Scan.</p></div>
    </div>
  </div>
</div>
</body></html>`;

const area = { west: { next: true } };
const search = `${k.head("Max's search · ReunitePets")}
<body class="srch">
<header class="srch__top">
  <a class="srch__back" href="/cases/AUS-2026-0001" aria-label="Back to Max's page">${I.back}</a>
  <img class="srch__thumb" src="${IMG.max}" alt="" style="object-position:62% 30%">
  <div><p class="srch__name">Max ${stamp('lost', 'Lost')}</p><p class="small soft"><b>Avery</b>'s dog, golden retriever</p></div>
  <a class="btn btn--line btn--sm" href="#photo">Photo</a>
</header>
<p class="srch__now"><span class="dot dot--seen"></span>Seen 8:52 am at Bluebonnet Ln and Garner Ave.</p>
${k.maxMap({ w: 390, h: 318, scale: 560, cx: -0.045, cy: -0.005, pad: -1, lostTag: false, labels: [{ text: 'S Lamar Blvd', x: 0.25, y: 0.21, rot: 68 }], bar: true }).replace('class="map ', 'class="map srch__map ')}
<section class="srch__sheet">
  <p class="kicker">Your area</p>
  <h1 class="h2">The west side</h1>
  <p class="soft"><span class="mono">500 to 1,300 ft</span> west of where Max was lost. About 45 minutes.</p>
  ${sarama('Max was seen here at 8:52. Look low from the sidewalk: under parked cars, under porches and decks, along fences and hedges.')}
  <a class="btn btn--go btn--block" href="#start">I'm there. Start</a>
  <a class="btn btn--line btn--seen btn--block" href="#seen">${I.eye}I've seen Max</a>
</section>
</body></html>`;

const row = (name, what, when, cls = '') => `<li class="dk-who ${cls}"><span class="dk-av">${name[0]}</span><span><b>${name}</b><br><span class="dk-q">${what}</span></span><span class="dk-mono dk-q">${when}</span></li>`;
const bar = (g) => `<span class="dk-bar"><i style="width:${Math.round(g * 100)}%"></i></span>`;
const desk = `${k.head("Max's search, the desk · ReunitePets")}
<body class="dk">
<header class="dk-top">
  <a class="dk-back" href="/cases/AUS-2026-0001" aria-label="Back to Max's page">${I.back}</a>
  <img class="dk-thumb" src="${IMG.max}" alt="" style="object-position:62% 30%">
  <div><p class="dk-name">Max <span class="dk-lost">Lost</span></p><p class="dk-q">Your dog, golden retriever</p></div>
  <p class="dk-now"><span class="dot dot--seen"></span>Seen 8:52 am at Bluebonnet Ln and Garner Ave</p>
  <p class="dk-mono dk-q dk-case">AUS-2026-0001<span></span>30.25562, -97.76655<span></span>Sat Dec 26, 9:40 am</p>
</header>
<div class="dk-grid">
  <aside class="dk-col">
    <section class="dk-sec dk-dial">
      ${dial(104, k.MAX_AREAS, { ink: '#D5D9E2', green: '38,190,140', open: '#11151E', dotColor: '#F0463A' })}
      <div><p class="dk-fig">2<span> of 5</span></p><p class="dk-q">areas searched or being searched in the last 12 hours</p></div>
    </section>
    <section class="dk-sec dk-figs">
      <div><p class="dk-fig dk-fig--s">3 h 35 min</p><p class="dk-q">missing</p></div>
      <div><p class="dk-fig dk-fig--s">2</p><p class="dk-q">out now</p></div>
      <div><p class="dk-fig dk-fig--s dk-seen">1</p><p class="dk-q">sighting</p></div>
    </section>
    <section class="dk-sec">
      <p class="dk-label">Next</p>
      <p class="dk-next">Give <b>Jo</b> the west side. Max was seen there at 8:52 am and nobody has searched it.</p>
      <a class="btn btn--go btn--block dk-btn" href="#give">Give Jo the west side</a>
      <a class="dk-link" href="#pick">Pick another area</a>
    </section>
    <section class="dk-sec">
      <p class="dk-label">Sighting 1</p>
      <p><span class="dk-mono">8:52 am</span>, Bluebonnet Ln and Garner Ave, <span class="dk-mono">900 ft</span> west of where Max was lost.</p>
      <p class="dk-q" style="margin-top:6px">“Golden dog in a purple harness, walking north.” <b style="color:#E7E9EE">Mike</b> has been there since 8:58 am.</p>
    </section>
  </aside>
  <main class="dk-mapwrap">
    ${k.maxMap({ w: 768, h: 843, scale: 1010, theme: 'desk', names: true, cy: -0.02, pad: -1, barTop: true, labels: [{ text: 'Kinney Ave', x: 0.008, y: 0.33, rot: -90 }, { text: 'S Lamar Blvd', x: 0.292, y: 0.27, rot: 68 }, { text: 'Bluebonnet Ln', x: -0.232, y: -0.31, rot: -90 }, { text: 'Hether St', x: -0.32, y: 0.006 }, { text: 'Garner Ave', x: -0.32, y: 0.106 }, { text: 'Collier St', x: -0.32, y: -0.114 }, { text: 'Treadwell St', x: -0.2, y: 0.306 }, { text: 'Ford St', x: -0.32, y: -0.234 }] })}
    <div class="dk-tools"><span class="is-on">Map</span><span>Satellite</span><span>The whole search</span></div>
    <div class="dk-key"><span><i class="k1"></i>Searched, fades over a day</span><span><i class="k2"></i>Being searched</span><span><i class="k3"></i>Given out next</span><span><i class="k4"></i>Round a sighting</span></div>
  </main>
  <aside class="dk-col">
    <nav class="dk-tabs"><span class="is-on">People 4</span><span>Ground</span><span>Sightings 1</span><span>Messages</span></nav>
    <section class="dk-sec">
      <p class="dk-label">Out now</p>
      <ul>${row('Dana', 'South side', 'since 9:12 am', 'is-out')}${row('Mike', 'Where Max was seen', 'since 8:58 am', 'is-out')}</ul>
      <p class="dk-label" style="margin-top:18px">Free</p>
      <ul>${row('Jo', 'Joined 9:31 am. No area yet.', '')}</ul>
      <p class="dk-label" style="margin-top:18px">Earlier</p>
      <ul>${row('Sarah', 'East side, all of it', '7:25 to 8:10 am')}</ul>
    </section>
    <section class="dk-sec">
      <p class="dk-label">Ground</p>
      <table class="dk-table">
        <tr><th>Area</th><th>Last searched</th><th>By</th><th>Strength</th></tr>
        <tr><td>East side</td><td class="dk-mono">8:10 am</td><td>Sarah</td><td>${bar(0.9)}</td></tr>
        <tr><td>The middle</td><td class="dk-mono">6:30 am</td><td>You, marked</td><td>${bar(0.5)}</td></tr>
        <tr><td>South side</td><td class="dk-mono">now</td><td>Dana</td><td>${bar(0.2)}</td></tr>
        <tr><td>West side</td><td class="dk-q">not yet</td><td></td><td>${bar(0)}</td></tr>
        <tr><td>North side</td><td class="dk-q">not yet</td><td></td><td>${bar(0)}</td></tr>
      </table>
    </section>
  </aside>
</div>
</body></html>`;

module.exports = { flyer, search, desk };
