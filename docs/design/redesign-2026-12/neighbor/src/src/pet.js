const k = require('./kit');
const { IMG, I, stamp, avatar, dial, who } = k;

const roster = `<ul class="roll">
  ${who('Avery', "Max's owner. Runs the search.", '6:05 am')}
  ${who('Dana', 'Searching the south side', '9:12 am', true)}
  ${who('Mike', 'At the spot where Max was seen', '8:58 am', true)}
  ${who('Jo', 'Joined. No area yet.', '9:31 am')}
  ${who('Sarah', 'Searched the east side, all of it', '8:10 am')}
</ul>`;

const log = `<ol class="log">
  <li><time class="mono">9:31 am</time><div class="what"><b>Jo</b> joined the search.</div></li>
  <li><time class="mono">9:12 am</time><div class="what"><b>Dana</b> started on the south side.</div></li>
  <li><time class="mono">8:52 am</time><div class="what"><span class="dot dot--seen"></span> <b>Seen</b> at Bluebonnet Ln and Garner Ave, 900 ft west of where Max was lost. <q>Golden dog in a purple harness, walking north.</q> <b>Mike</b> went there.</div></li>
  <li><time class="mono">8:10 am</time><div class="what"><b>Sarah</b> searched the east side. All of it, 45 minutes.</div></li>
  <li><time class="mono">7:02 am</time><div class="what"><b>Avery</b>: <q>Max is microchipped and he loves food. Please do not chase him.</q></div></li>
  <li><time class="mono">6:12 am</time><div class="what">Max's photo was sent to the 6 neighbors with alerts on within a mile.</div></li>
  <li><time class="mono">6:05 am</time><div class="what"><span class="dot dot--lost"></span> <b>Lost.</b> Max got out of the yard at Kinney Ave and Hether St.</div></li>
</ol>`;

const key = `<div class="map__key"><span><i class="key key--fresh"></i>Searched this morning</span><span><i class="key key--now"></i>Being searched</span><span><i class="key key--next"></i>Given out next</span></div>`;

const others = `<div class="pets pets--2">
  <a class="pet" href="/cases/AUS-2026-0002">
    <div class="photo on-photo"><img src="${IMG.olive}" alt="Olive, a cream cat with blue eyes" style="object-position:55% 22%">${stamp('lost', 'Lost', '2 days')}</div>
    <div class="pet__body">
      <p class="pet__stamp">${stamp('lost', 'Lost', '2 days')}</p>
      <h3 class="pet__name">Olive</h3>
      <p class="pet__line">Cream cat with blue eyes. Hyde Park, <span class="mono">3.1 mi</span> from here.</p>
      <div class="strip">${dial(32, k.OLIVE_AREAS)}<span>Nobody is out looking.</span></div>
    </div>
  </a>
  <a class="pet" href="/cases/AUS-2026-F003">
    <div class="photo on-photo"><img src="${IMG.poodle}" alt="A small apricot poodle on a tiled floor" style="object-position:50% 35%">${stamp('found', 'Found', 'Fri 5:40 pm')}</div>
    <div class="pet__body">
      <p class="pet__stamp">${stamp('found', 'Found', 'Fri 5:40 pm')}</p>
      <h3 class="pet__name">Small apricot poodle</h3>
      <p class="pet__line">No collar. S Congress Ave and Oltorf St, <span class="mono">1.4 mi</span> from here.</p>
      <div class="strip">${avatar('Luis')}<span><b>Luis</b> is keeping him at home.</span></div>
    </div>
  </a>
</div>`;

const body = `
<article class="petpage">
  <div class="wrap petpage__crumb only-desk"><a class="tap link" href="/nearby">${I.back.replace('<svg', '<svg width="18" height="18" style="margin-right:6px"')}Nearby</a><span class="kicker">Austin, Texas<span class="sep"></span>Case AUS-2026-0001</span></div>
  <div class="wrap petpage__top">
    <div class="photo petpage__photo on-photo">
      <img src="${IMG.max}" alt="Max, a golden retriever in a purple harness, lying on a bed" style="object-position:58% 35%">
      <a class="petpage__back only-phone" href="/nearby" aria-label="Back to Nearby">${I.back}</a>
      ${stamp('lost', 'Lost', '3 h 35 min')}
    </div>
    <div class="petpage__id">
      <h1 class="petname">Max</h1>
      <p class="petpage__breed">Golden retriever · 4 years · purple harness</p>
      <p class="soft">Lost <span class="mono">6:05 am</span> today at Kinney Ave and Hether St, Zilker. Posted by <b>Avery</b>, his owner.</p>
      <div class="strip petpage__strip">${dial(36, k.MAX_AREAS)}<span><b>Dana</b> and <b>Mike</b> are out looking. 2 of 5 areas searched this morning.</span></div>
      <div class="petpage__acts">
        <a class="btn btn--go btn--block" href="#seen">${I.eye}I've seen Max</a>
        <div class="btn-row btn-row--2">
          <a class="btn btn--ink" href="#search">Help look</a>
          <a class="btn btn--line" href="#share">${I.share}Share</a>
        </div>
        <a class="btn btn--line btn--block petpage__call" href="tel:+15125550100">${I.phone}<span>Call Avery</span><span class="mono">(512) 555-0100</span></a>
      </div>
      <section class="advice" aria-labelledby="adv">
        <h2 class="h3" id="adv">If you see Max</h2>
        <p>Don't chase or call out. Sit down, look away and tap <b>I've seen Max</b>. He is afraid of men and loud noises.</p>
        <p class="advice__med"><span class="kicker">Medical</span><span>Needs insulin by <span class="mono">8:00 pm</span> today.</span></p>
      </section>
    </div>
  </div>

  <section class="wrap sec petpage__search" id="search">
    <div class="petpage__map">
      <div class="sec__head"><h2 class="h2">The search</h2><span class="small soft only-desk">A quarter mile round where Max was lost, in 5 areas.</span></div>
      <div class="only-phone">${k.maxMap({ w: 356, h: 330, scale: 540, labels: [{ text: 'S Lamar Blvd', x: 0.262, y: 0.2, rot: 68 }], lostTag: false })}</div>
      <div class="only-desk">${k.maxMap({ w: 758, h: 560, scale: 800, names: true, key: false, barRight: 52, labels: [{ text: 'Kinney Ave', x: 0.008, y: 0.172, rot: -90 }, { text: 'S Lamar Blvd', x: 0.292, y: 0.27, rot: 68 }, { text: 'Bluebonnet Ln', x: -0.232, y: -0.285, rot: -90 }, { text: 'Hether St', x: -0.395, y: 0.007 }, { text: 'Garner Ave', x: -0.395, y: 0.107 }, { text: 'Collier St', x: -0.395, y: -0.113 }, { text: 'W Mary St', x: 0.36, y: -0.133 }, { text: 'Treadwell St', x: -0.14, y: 0.307 }] })}</div>
      <p class="petpage__keyline small soft"><span><i class="key key--fresh"></i>Searched this morning</span><span><i class="key key--now"></i>Being searched</span><span><i class="key key--next"></i>Given out next</span></p>
    </div>
    <div class="petpage__side">
      <div class="card card__pad">
        <h3 class="h3">Who is looking</h3>
        ${roster}
        <div style="margin-top:10px">${k.sarama('First look around your own home: your yard, under your porch or deck, your shed and your garage.')}</div>
        <a class="btn btn--ink btn--block" href="/join/AUS-2026-0001" style="margin-top:12px">I can search an area</a>
        <p class="fine quiet" style="margin-top:8px">You get one area, about 45 minutes. Next is the west side.</p>
      </div>
    </div>
  </section>

  <section class="wrap sec petpage__more">
    <div>
      <div class="sec__head"><h2 class="h2">What happened</h2></div>
      ${log}
      <a class="link tap" href="#all">Show all 9</a>
    </div>
    <div>
      <div class="sec__head"><h2 class="h2">Also near here</h2></div>
      ${others}
    </div>
  </section>
  <p class="wrap petpage__case mono only-phone">Case AUS-2026-0001</p>
</article>
`;

module.exports = k.page({ title: 'Max, lost golden retriever in Zilker, Austin · ReunitePets', at: 'nearby', body });
