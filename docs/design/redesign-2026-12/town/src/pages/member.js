// member: the signed-in home. The same route as the homepage ("Near me"),
// led by one list that answers "what needs me right now?". Dana lives in
// Rosedale, searched the east side for Biscuit an hour ago, and has a cat, Luna.
const I = require('../lib/icons');
const { dial } = require('../lib/map');
const { doc, img } = require('../lib/chrome');
const S = require('../lib/scene');
const parts = require('./parts');

const B = S.pets.biscuit, M = S.pets.mochi;

const css = `
.me{max-width:560px;margin:0 auto}
.me .phead h1{display:flex;align-items:center;gap:10px}
.need{padding:14px}
.need-top{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:12px;align-items:center}
.need-top img{width:44px;height:44px;border-radius:50%;object-fit:cover}
.kind{display:block;font:500 13px/18px var(--f-text);color:var(--ink-2)}
.need h2{font:700 19px/24px var(--f-head);letter-spacing:-.015em}
.need .figs{margin-top:12px}
.need .btn-next{margin-top:14px}
.need .cant{display:flex;justify-content:center;margin-top:2px}
.nrow{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:12px;align-items:center;min-height:72px;padding:10px 10px 10px 14px;text-decoration:none}
.nrow+.nrow{border-top:var(--hair)}
.nrow>img,.nrow>.who{width:44px;height:44px;border-radius:50%;object-fit:cover}
.who{display:grid;place-items:center;background:var(--sunk);font:700 16px/1 var(--f-head);color:var(--ink)}
.nrow h3{font:600 16px/21px var(--f-head)}
.nrow p{font:400 14px/20px var(--f-text);color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nrow .ic{width:18px;height:18px;color:var(--ink-3)}
.nrow .btn{margin-right:4px}
.later{margin-top:12px}
.later-h{margin:20px 0 8px;font:600 15px/20px var(--f-head);color:var(--ink-2)}
.circle{overflow:hidden}
.circle .told-map{height:200px;border:0;border-bottom:var(--hair);border-radius:0}
.circle-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 6px 10px 14px}
.circle-row b{display:block;font:600 15px/20px var(--f-head)}
.circle-row span{display:block;font:400 13px/18px var(--f-text);color:var(--ink-2)}
.trail{padding:14px}
.paws{display:flex;align-items:center;gap:5px;color:var(--ink)}
.paws .ic{width:22px;height:22px}
.paws .off{color:var(--line-2)}
.paws b{margin-left:8px;font:700 15px/20px var(--f-head)}
.trail p{margin-top:8px;font:400 14px/20px var(--f-text);color:var(--ink-2)}
.trail p b{font-weight:600;color:var(--ink)}
.goal{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center;margin-top:12px;padding-top:12px;border-top:var(--hair)}
.goal p{margin:0}
.now .prow{grid-template-columns:56px minmax(0,1fr) auto}
`;

const paws = (on, of) => Array.from({ length: of }, (_, i) => (i < on ? I.paw(22) : I.pawLine(22).replace('class="ic"', 'class="ic off"'))).join('');

function member() {
  const askDial = dial(56, B.areas, { seen: B.seen, live: true });
  const body = `
<main class="me">
<header class="phead">
  <div class="phead-place">${I.pin(18)}Rosedale, Austin<a href="#">Change</a></div>
  <h1 class="t-h1">Needs you<span class="count">3</span></h1>
</header>

<section class="sect" style="padding-top:14px">
  <article class="card need">
    <div class="need-top"><img src="${B.photo}" alt=""><div><span class="kind">Avery asked you · 6 min ago</span><h2>Search the south side for Biscuit</h2></div>${askDial}</div>
    <ul class="figs"><li><b>0.6 mi</b><span>from you</span></li><li><b>40 min</b><span>on foot</span></li><li><b>8:31 pm</b><span>light until</span></li></ul>
    <a class="btn btn-next btn-lg btn-block" href="search-phone.html">Start the south side</a>
    <div class="cant"><a class="link-row" href="#">I can't right now</a></div>
  </article>

  <div class="card later">
    <a class="nrow" href="#"><img src="${B.photo}" alt=""><div><span class="kind">Your search · 54 min ago</span><h3>Say how the east side went</h3><p>3 questions. One more paw print.</p></div>${I.chev(18)}</a>
    <a class="nrow" href="#"><span class="who">A</span><div><span class="kind">Avery · 5:20 pm</span><h3>Thank you for the east side</h3><p>He was just seen on Ramsey, heading south.</p></div>${I.chev(18)}</a>
  </div>

  <h2 class="later-h">Later today</h2>
  <div class="card">
    <a class="nrow" href="#"><img src="${img('cat-1.jpg')}" alt=""><div><span class="kind">Luna · due 8:00 pm</span><h3>Apoquel 16 mg</h3><p>From Luna's Health Book</p></div>${I.chev(18)}</a>
  </div>
</section>

<section class="sect">
  <div class="sect-head"><h2 class="t-h2">Your circle</h2></div>
  <div class="card circle">
    ${parts.toldMap(false, { phoneOnly: true, theme: 'day', who: 'Home', cls: '' })}
    <div class="circle-row"><div><b>1 search inside your circle</b><span>Texts and app alerts · 1 mile round W 39th St</span></div><a class="btn btn-line btn-sm" href="#">Change</a></div>
  </div>
</section>

<section class="sect">
  <div class="sect-head"><h2 class="t-h2">Your paw prints</h2></div>
  <div class="card trail">
    <div class="paws">${paws(3, 8)}<b>3 of 8</b></div>
    <p><b>Scout</b> on Biscuit's search. 5 more to Tracker. An area searched leaves 3, its debrief 1.</p>
    <div class="goal">${dial(48, { middle: { s: 0.8 }, east: { s: 0.62 }, north: { now: true }, south: {}, west: {} }, { live: true })}<p><b>The team's goal: keep the map green.</b> 3 of 5 areas searched in the last 12 hours or being searched now.</p></div>
  </div>
</section>

<section class="sect now">
  <div class="sect-head"><h2 class="t-h2">Austin now</h2><a href="home.html">Map</a></div>
  <div class="card">
    <a class="prow" href="pet.html"><img src="${B.photo}" alt="Biscuit"><div><h3><span class="chip chip-lost"><i></i>Lost 3 h</span>Biscuit</h3><p>Rosedale · 0.6 mi · south side needs someone</p></div>${parts.dialBiscuit(40)}</a>
    <a class="prow" href="#"><img src="${M.photo}" alt="Mochi"><div><h3><span class="chip chip-lost"><i></i>Lost 22 h</span>Mochi</h3><p>Hyde Park · 1.7 mi · nobody is out</p></div>${parts.dialMochi(40)}</a>
  </div>
</section>
</main>`;
  return doc({ title: 'Near me: needs you', body, css, current: 'near', member: { count: 3, initial: 'D' } });
}

module.exports = { member };
