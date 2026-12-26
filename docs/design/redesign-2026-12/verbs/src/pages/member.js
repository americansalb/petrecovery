'use strict';
const { A, I, chip, page, sarama } = require('../lib/parts');
const S = require('../lib/scenes');

const body = `
<main>
  <header class="head">
    <div class="head__ctx"><span class="label">Saturday, 10:04 am</span><a href="#">2 miles round 78704</a></div>
    <h1 class="head__h">Needs you now</h1>
  </header>

  <article class="need">
    <div class="need__top">
      <div class="need__k">${chip('seen', 'Seen')}<span class="since">12 min ago</span><span class="pet__far">0.3 mi from you</span></div>
      <h2 class="need__h">Biscuit was seen near you</h2>
      <p class="need__p">On W Annie St near S 5th St at 9:52 am, trotting west. Nobody has gone there yet.</p>
    </div>
    <figure class="need__fig">${S.biscuitGround({ w: 390, h: 208, s: 0.071, cx: 0, cy: -20, names: false, who: false, lostTag: '', seenTag: 'Seen 9:52 am', seenAnchor: 'l', scale: false, you: [330, -930], youAnchor: 'r', labels: false, skipLabels: ['W Annie St', 'W Mary St', 'W Johanna St', 'W Monroe St', 'S 3rd St', 'S 2nd St', 'W Live Oak St'] })}</figure>
    <div class="need__do">
      ${sarama("Go on your own and walk. If you see Biscuit, don't call out. Sit down, look away and tap I've seen Biscuit.")}
      <a class="btn btn--next btn--wide btn--split" href="#">I'll go there ${I.arrow}</a>
      <a class="link" href="#">I can't right now</a>
    </div>
  </article>

  <h2 class="rows__h">Also</h2>
  <div class="rows">
    <a class="also" href="pet.html"><span class="also__pic">${S.areaGlyph('s', undefined, 'paper', 30)}</span><div><b>Your search of the south side is fading</b><p>1 h 44 min ago, about half covered.</p></div>${I.chev}</a>
    <a class="also" href="#"><span class="also__pic">${I.msg}</span><div><b>Dana, to everyone, 8:05 am</b><p>"Biscuit is chipped and shy. He comes to cheese."</p></div>${I.chev}</a>
    <a class="also" href="#"><img class="also__pic" src="${A}/cat-1.jpg" alt=""><div><b>Miso, lost 13 h ago</b><p>3.4 mi away, outside your circle. Nobody is searching yet.</p></div>${I.chev}</a>
    <a class="also" href="#"><img class="also__pic" src="${A}/dog-poodle-miniature.jpg" alt=""><div><b>Olive's rabies vaccine is due Jan 9</b><p>From her Health Book.</p></div>${I.chev}</a>
  </div>

  <h2 class="rows__h">Biscuit's search</h2>
  <div class="trail">
    <div class="trail__bar" role="img" aria-label="3 of 5 areas searched in the last 12 hours or being searched now"><i class="is-done"></i><i class="is-on"></i><i></i><i class="is-fading"></i><i></i></div>
    <p>Keep the map green: 3 of 5 areas <span>searched in the last 12 hours or being searched now.</span></p>
    <div class="paws">${I.paw}<span><b>4 paw prints</b> on this search. Scout. 4 more to Tracker.</span></div>
  </div>
  <div style="height:28px"></div>
</main>`;

module.exports = () => page({ title: 'Needs you now', body, here: 'home', member: 'Sam', noFoot: true });
