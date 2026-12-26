'use strict';
const { A, icon, mark, chip, page, dial } = require('../parts');
const { groundChart } = require('../chart');
const { MAX, OLIVE, BEAGLE } = require('../data');

function searchChart(view) {
  const desk = view === 'desk';
  const c = groundChart(desk
    ? { id: 'pd', W: 600, H: 568, ppf: 0.186, ox: 300, oy: 288, search: MAX, labels: 'none', half: 316, names: { 'W 45th St': 1330, 'Shoalwood Ave': -1560, 'Burnet Rd': -640, 'W 41st St': 1380, 'Shoal Creek': -1420 } }
    : { id: 'pp', W: 390, H: 384, ppf: 0.1135, ox: 195, oy: 194, search: MAX, labels: 'letters', names: { 'W 45th St': 1180, 'Burnet Rd': -640, 'Shoal Creek': -1380 } });
  const plain = (at, name, sub, extra = '') => `<span class="tag tag--plain" style="${at}${extra}">${name}<small>${sub}</small></span>`;
  const words = desk
    ? plain(c.atPolar(0.7, 0), 'North', '1 h ago, most of it')
      + plain(c.atPolar(0.69, 82), 'East', 'Sarah, since 11:51')
      + plain(c.atPolar(0.66, 232), 'South', 'not searched')
      + plain(c.atPolar(0.7, 270), 'West', 'not searched')
      + plain(c.lost, 'Middle', '22 min ago', ';transform:translate(-50%,22px)')
    : `<span class="tag tag--on" style="${c.atPolar(0.72, 84)}">Sarah</span>`;
  return `<figure class="chart ${desk ? 'only-desk' : 'only-phone'}" style="aspect-ratio:${c.W}/${c.H}">${c.svg}
    <span class="tag tag--lost" style="${c.lost};transform:translate(-50%,${desk ? '-36px' : '-34px'})">Lost here 9:06 am</span>
    <span class="tag tag--seen" style="${c.seen[0]};transform:translate(16px,-50%)">Seen 11:54 am</span>
    ${words}
  </figure>`;
}

/** A square code for the flyer: the look of one, not a code that scans. */
function qr(size = 84) {
  const n = 25; let seed = 11, d = '';
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const eye = (x, y) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  const inEye = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inEye(x, y) && rnd() < 0.47) d += `M${x} ${y}h1v1h-1z`;
  return `<svg width="${size}" height="${size}" viewBox="-1 -1 ${n + 2} ${n + 2}" aria-hidden="true"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><path fill="#0A1A33" fill-rule="evenodd" d="${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}${d}"/></svg>`;
}

const logRow = (time, kind, html) => `<li class="log__row"><span class="fact">${time}</span>${kind ? mark(kind, 14) : '<span class="log__dot"></span>'}<div>${html}</div></li>`;

const body = `
<div class="pp">
  <div class="pp__strip only-desk"><a class="link-go" href="home.html">${icon('chev', 18, 'flip')}Lost &amp; found near Austin</a><span class="mono">Case AUS-2026-0001 · 30.312°N 97.746°W · Updated 12:06 pm</span></div>
  <div class="pp__grid">

    <section class="pp__id" aria-label="Max">
      <figure class="pp__photo"><img src="${MAX.photo}" alt="Max, a golden retriever, lying down with his tongue out">${chip('lost', 'Lost · 3 hours', true)}<figcaption class="mono only-phone">AUS-2026-0001</figcaption></figure>
      <div class="pp__name">
        <div><h1 class="pp__h1">Max</h1><p class="pp__desc">Golden retriever, male, 4 years. Purple harness.</p></div>
        <a class="pp__dial only-phone" href="#search" aria-label="Max's search">${dial({ size: 60, search: MAX, bezel: false })}</a>
      </div>
      <p class="pp__where">${icon('pin', 20)}<span>Last seen <b>today 9:06 am</b> at W 43rd St and Shoalwood Ave, Rosedale.</span></p>
      <a class="seenbar" href="#search">${mark('seen', 16)}<span><b>Seen 11:54 am</b> on Ramsey Ave, 12 minutes ago</span>${icon('chev', 18)}</a>
      <div class="pp__act">
        <a class="btn btn--next btn--lg btn--block" href="#">${icon('eye', 22)}I've seen Max</a>
        <div class="two"><a class="btn btn--ink" href="#search">${icon('ring', 20)}Help search</a><a class="btn btn--line" href="#">${icon('share', 20)}Share</a></div>
        <a class="btn btn--line btn--block callrow" href="#">${icon('phone', 20)}<span>Call Avery</span><span class="fact">(512) 555-0100</span></a>
      </div>
      <aside class="ifsee">
        <h2 class="mono">If you see Max</h2>
        <p>Do not chase him or call out. Crouch sideways, toss food if you have some, and call Avery with the exact spot.</p>
        <p class="ifsee__med">${icon('alert', 18)}<span>Needs insulin twice a day. The next dose is at 8 pm.</span></p>
      </aside>
    </section>

    <section class="pp__search" id="search" aria-label="The search">
      <header class="pp__sh"><h2 class="d3">Max's search</h2><p class="mono">A quarter mile · 5 areas</p></header>
      <div class="pp__chart">${searchChart('desk')}${searchChart('phone')}
        <div class="legend"><span>${mark('none')}Not searched</span><span>${mark('next')}Given out next</span><span>${mark('on')}Being searched</span><span>${mark('done')}Searched, fades over a day</span><span>${mark('seen')}Round a sighting</span></div>
      </div>
      <div class="goal"><p><b>2 of 5</b> areas searched in the last 12 hours or being searched now.</p><div class="goal__bar" role="img" aria-label="2 searched, 1 being searched, 2 not searched"><i class="is-done"></i><i class="is-done"></i><i class="is-on"></i><i></i><i></i></div></div>
      <ul class="ground">
        <li>${mark('done', 16, 0.72)}<b>The middle</b><span>Searched 22 min ago, all of it. Twice today.</span></li>
        <li>${mark('done', 16, 0.45)}<b>North side</b><span>Searched 1 h ago, most of it. Not the yards on W 45th St.</span></li>
        <li>${mark('on', 16)}<b>East side</b><span>Sarah has been searching it since 11:51 am.</span></li>
        <li>${mark('next', 16)}<b>South side</b><span>Not searched. Max was seen here at 11:54 am.</span></li>
        <li>${mark('none', 16)}<b>West side</b><span>Not searched.</span></li>
      </ul>
      <div class="pp__join"><a class="btn btn--ink btn--lg btn--block" href="#">I can search an area</a><p class="btn-note">You get the south side. About 45 minutes on foot.</p></div>
    </section>

    <section class="pp__log" aria-label="What happened">
      <header class="pp__sh"><h2 class="d3">What happened</h2><p class="mono">4 people have joined</p></header>
      <ol class="log">
        ${logRow('11:58 am', 'on', '<p><b>Dana</b> went to where Max was seen.</p>')}
        ${logRow('11:54 am', 'seen', '<p><b>Seen on Ramsey Ave</b> near W 41st St.</p><p class="log__q">Golden dog in a purple harness, trotting south on the sidewalk.</p><p class="log__by">A neighbor, very sure</p>')}
        ${logRow('11:51 am', 'on', '<p><b>Sarah</b> started the east side.</p>')}
        ${logRow('11:44 am', 'done', '<p><b>Mike</b> searched the middle, all of it.</p>')}
        ${logRow('11:05 am', 'done', '<p><b>Mike</b> searched the north side, most of it.</p>')}
        ${logRow('10:02 am', '', '<p><b>Avery</b>, to everyone:</p><p class="log__q">Max is microchipped and very food motivated. Please do not chase him.</p>')}
        ${logRow('9:15 am', '', '<p>Search opened. Flyer made.</p>')}
        ${logRow('9:06 am', 'lost', '<p><b>Max ran out the front door</b> on W 43rd St.</p>')}
      </ol>
    </section>
  </div>

  <div class="pp__more">
    <section class="pp__about">
      <h2 class="d3">About Max</h2>
      <dl class="spec">
        <div><dt class="mono">Look for</dt><dd>A purple harness. A white patch on the chest.</dd></div>
        <div><dt class="mono">With people</dt><dd>Friendly with people he knows. Runs when chased.</dd></div>
        <div><dt class="mono">Comes to</dt><dd>His name, a shaken food bag, a car door opening.</dd></div>
        <div><dt class="mono">May head for</dt><dd>Ramsey Park. He walks there every day.</dd></div>
        <div><dt class="mono">Chip</dt><dd>Microchipped. A vet or a shelter can scan it.</dd></div>
        <div><dt class="mono">Reward</dt><dd>$500, paid once Max is home.</dd></div>
      </dl>
    </section>

    <section class="pp__flyer">
      <h2 class="d3">The flyer</h2>
      <div class="flyerrow">
        <div class="flyer" aria-label="Max's flyer">
          <p class="flyer__head">LOST DOG</p>
          <img src="${MAX.photo}" alt="">
          <p class="flyer__name">MAX</p>
          <p class="flyer__line">Golden retriever. Purple harness.</p>
          <p class="flyer__line"><b>Do not chase. Call:</b></p>
          <p class="flyer__tel">(512) 555-0100</p>
          <div class="flyer__foot">${qr(52)}<span>Seen him? Scan to say where.</span></div>
        </div>
        <div class="flyerrow__act">
          <p class="body-2">Made when the search opened. The code on it opens this page.</p>
          <a class="btn btn--line btn--block" href="#">${icon('print', 20)}Print the flyer</a>
          <a class="btn btn--line btn--block" href="#">${icon('share', 20)}Share picture</a>
        </div>
      </div>
    </section>

    <section class="pp__near">
      <h2 class="d3">Also missing near Austin</h2>
      <ul class="rows">
        <li><a class="rowlink rowlink--img rowlink--dial" href="#"><img src="${OLIVE.photo}" alt=""><span class="rowlink__t">Olive ${chip('lost', 'Lost · 2 days')}</span><span class="rowlink__s">Gray and white cat. Bouldin Creek, 4.3 mi.</span>${dial({ size: 44, search: OLIVE, bezel: false })}${icon('chev', 20)}</a></li>
        <li><a class="rowlink rowlink--img rowlink--dial" href="#"><img src="${BEAGLE.photo}" alt=""><span class="rowlink__t">Beagle ${chip('found', 'Found · 3 hours')}</span><span class="rowlink__s">Male, older, no collar. E 12th St, 3.1 mi.</span><span></span>${icon('chev', 20)}</a></li>
      </ul>
      <p class="mono pp__case">Case AUS-2026-0001 · Opened Sat Dec 26, 9:15 am · Austin Rescue Force</p>
    </section>
  </div>
</div>
`;

module.exports = () => ({ pet: page({ title: 'Max is lost in Rosedale, Austin · ReunitePets', current: 'board', body }) });
