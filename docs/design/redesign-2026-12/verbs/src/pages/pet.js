'use strict';
const M = require('../lib/map');
const { A, I, chip, page, pet, BISCUIT, MISO } = require('../lib/parts');
const S = require('../lib/scenes');

/** A code square for the flyer: drawn, not a working code. */
function qr() {
  let s = 77;
  const r = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
  let d = '';
  const eye = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#0B1528"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#0B1528"/>`;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const inEye = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    if (!inEye && r() < 0.48) d += `M${x} ${y}h1v1h-1z`;
  }
  return `<svg viewBox="0 0 21 21" shape-rendering="crispEdges" aria-hidden="true"><rect width="21" height="21" fill="#fff"/><path d="${d}" fill="#0B1528"/>${eye(0, 0)}${eye(14, 0)}${eye(0, 14)}</svg>`;
}

const mini = (areas) => M.dial({ size: 26, areas, letters: false, bg: false, lost: false });

const LEGEND = `<div class="legend"><span><i class="lg-next"></i>Given out next</span><span><i class="lg-none"></i>Not searched</span><span><i class="lg-busy"></i>Being searched</span><span><i class="lg-done"></i>Searched just now</span><span><i class="lg-fade"></i>Fades over a day</span><span><i class="lg-seen"></i>Round a sighting</span></div>`;

const AREAS = `
<ul class="areas">
  <li class="area">${S.areaGlyph('mid')}<div><b>The middle</b><span>Searched 54 min ago by Mike. 35 min, all of it.</span></div></li>
  <li class="area">${S.areaGlyph('n')}<div><b>North side</b><span class="is-on">Priya is searching it now, since 9:41 am.</span></div></li>
  <li class="area">${S.areaGlyph('e')}<div><b>East side</b><span>Not searched yet. Given out next. About 45 min.</span></div></li>
  <li class="area">${S.areaGlyph('s')}<div><b>South side</b><span>Searched 1 h 44 min ago by Sam. 25 min, about half. The yards behind W Johanna St were not reached.</span></div></li>
  <li class="area">${S.areaGlyph('w')}<div><b>West side</b><span>Not searched yet.</span><span class="is-seen">Biscuit was seen here at 9:52 am.</span></div></li>
</ul>`;

const body = `
<main class="petpage">
  <div class="petpage__main">
    <div class="hero"><img src="${A}/dog-retriever-golden.jpg" alt="Biscuit, a golden retriever, lying on a bed with his tongue out"></div>
    <div class="id">
      <div class="id__k">${chip('lost', 'Lost')}<span class="since">2 h 24 min</span><span class="data case">AUS-2026-0214</span></div>
      <h1 class="id__name">Biscuit</h1>
      <p class="id__what">Golden retriever, male, 6 years, 68 lb</p>
      <p class="id__where">Lost 7:40 am today at S 3rd St and W Mary St.</p>
      <a class="seenbar" href="#log">${I.eye}Seen 9:52 am on W Annie St<span>12 min ago</span></a>
      <div class="acts">
        <a class="btn btn--next btn--wide btn--split" href="member.html">I can search an area ${I.arrow}</a>
        <a class="btn btn--wide" href="#">${I.eye}I've seen Biscuit</a>
        <div class="two"><a class="btn btn--quiet" href="#">${I.share}Share</a><a class="btn btn--quiet" href="#">${I.phone}Call Dana</a><a class="btn btn--quiet only-desk" href="#">${I.print}Print the flyer</a></div>
      </div>
    </div>

    <section class="ifsee">
      <h2>If you see Biscuit</h2>
      <p>Don't chase or call out. Sit down, look away and tap I've seen Biscuit. Dana's voice is what he comes to.</p>
    </section>

    <section class="block">
      <h2 class="block__h">The search</h2>
      <p class="block__p">A quarter mile round where Biscuit was lost, in 5 areas. A helper is given the area that needs it most.</p>
      <figure class="block__fig only-phone">${S.biscuitGround({ w: 390, h: 368, s: 0.118, cy: 30, skipLabels: ['W Annie St', 'W Johanna St', 'W Mary St', 'S 3rd St', 'W Monroe St'], seenAnchor: 'b' })}</figure>
      <div class="only-phone">${LEGEND}</div>
      ${AREAS}
    </section>

    <section class="block" id="log">
      <h2 class="block__h">What happened</h2>
      <ol class="log">
        <li class="is-seen"><time>9:52 am</time><div><b>Seen on W Annie St near S 5th St</b><p>"Trotting west on the sidewalk, blue collar on." A neighbor, very sure.</p></div></li>
        <li><time>9:41 am</time><div><b>Priya started the north side</b></div></li>
        <li><time>9:10 am</time><div><b>Mike searched the middle</b><p>35 min, all of it. Nothing seen.</p></div></li>
        <li><time>8:20 am</time><div><b>Sam searched the south side</b><p>25 min, about half.</p></div></li>
        <li><time>8:05 am</time><div><b>Dana, to everyone</b><p>"Biscuit is chipped and shy with strangers. He comes to cheese. Please don't chase him."</p></div></li>
        <li><time>7:48 am</time><div><b>Search opened</b><p>Flyer and share pictures made.</p></div></li>
        <li><time>7:40 am</time><div><b>Lost at S 3rd St and W Mary St</b><p>Went out through the side gate.</p></div></li>
      </ol>
    </section>

    <section class="block">
      <h2 class="block__h">About Biscuit</h2>
      <dl class="facts">
        <div><dt>With strangers</dt><dd>Shy. Do not call him.</dd></div>
        <div><dt>Wearing</dt><dd>Blue collar with a bone tag</dd></div>
        <div><dt>Microchip</dt><dd>Yes</dd></div>
        <div><dt>Comes to</dt><dd>Cheese, and Dana's voice</dd></div>
        <div><dt>Owner</dt><dd>Dana, (512) 555-0142</dd></div>
      </dl>
    </section>

    <section class="block">
      <h2 class="block__h">The flyer</h2>
      <div class="kit">
        <div class="flyer"><div class="flyer__top">LOST DOG</div><img src="${A}/dog-retriever-golden.jpg" alt=""><div class="flyer__n">BISCUIT</div><div class="flyer__t">Do not chase</div><div class="flyer__b"><span>(512) 555-0142</span>${qr()}</div></div>
        <div class="kit__acts"><a class="btn btn--wide" href="#">${I.print}Print it</a><a class="btn btn--wide btn--quiet" href="#">${I.share}Post the picture</a><p class="block__p" style="margin:2px 0 0">The code on it opens this page.</p></div>
      </div>
    </section>

    <section class="block block--paper">
      <h2 class="block__h">Also missing near here</h2>
      <div style="margin-top:6px">${pet({ photo: 'cat-1.jpg', status: 'Lost', since: '13 h', far: '3.9 mi away', name: 'Miso', what: 'cream cat, tan ears', where: 'Avenue G and E 43rd St, Hyde Park', state: `${mini(MISO)}<span>Nobody is searching yet.</span>` })}</div>
    </section>
  </div>

  <aside class="petpage__map" aria-label="The search on the map">
    ${S.biscuitGround({ w: 820, h: 836, s: 0.25, cx: -80, cy: -40, skipLabels: ['W Annie St', 'W Johanna St'], seenAnchor: 'l', scale: 'top-right' })}
    <div class="mapsum">${M.dial({ size: 64, areas: BISCUIT, letters: false, sight: { far: 0.56, brg: 290 } })}<div><b>2 of 5 areas searched</b><span>Priya is out now. The east side is next.</span></div></div>
    <div class="mapkey">${LEGEND}</div>
  </aside>
</main>`;

module.exports = () => page({ title: 'Biscuit, lost golden retriever, Bouldin Creek, Austin', body, here: '' });
