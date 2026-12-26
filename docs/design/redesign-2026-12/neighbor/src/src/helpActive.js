const k = require('./kit');
const { IMG, I, stamp, avatar, dial, sarama } = k;

const body = `
<section class="wrap pagehead">
  <p class="dateline"><b>Volunteer</b><span class="sep"></span>Bouldin Creek, Austin<a href="/towns">Change</a></p>
  <h1 class="h1">Max is missing 0.4 miles from you.</h1>
</section>

<section class="wrap">
  <article class="notice notice--help">
    <a class="photo photo--shade notice__photo on-photo" href="/cases/AUS-2026-0001">
      <img src="${IMG.max}" alt="Max, a golden retriever in a purple harness, lying on a bed" style="object-position:60% 36%">
      ${stamp('lost', 'Lost', '3 h 35 min')}
      <div class="photo__cap">
        <h2 class="petname">Max</h2>
        <p>Golden retriever, 4 years. Purple harness.</p>
      </div>
    </a>
    <div class="strip">${dial(36, k.MAX_AREAS)}<span><b>Dana</b> and <b>Mike</b> are out. The west side has not been searched.</span></div>
    <a class="btn btn--go btn--block" href="/join/AUS-2026-0001">I can search an area</a>
    <p class="fine quiet" style="margin-top:-6px">You get one area, about 45 minutes. Next is the west side.</p>
    <div class="card notice__panel">
      ${k.maxMap({ w: 356, h: 296, scale: 530, lostTag: false, labels: [{ text: 'S Lamar Blvd', x: 0.264, y: 0.2, rot: 68 }] })}
      <div class="notice__body">
        <p class="small soft">Lost <span class="mono">6:05 am</span> today at Kinney Ave and Hether St.</p>
        ${k.MAX_ROLL}
        ${sarama('First look around your own home: your yard, under your porch or deck, your shed and your garage.')}
        <a class="btn btn--line btn--seen btn--block" href="/cases/AUS-2026-0001#seen">${I.eye}I've seen Max</a>
      </div>
    </div>
  </article>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">Other ways to help Max</h2></div>
  <div class="rows">
    <a href="#"><span><span class="rows__t">Call the shelters near Max</span><br><span class="rows__s">4 within 10 miles. About 15 minutes, from home.</span></span>${I.chev.replace('<svg', '<svg width="20" height="20"')}</a>
    <a href="#"><span><span class="rows__t">Post Max in your street's group</span><br><span class="rows__s">The words and the picture are ready to copy.</span></span>${I.chev.replace('<svg', '<svg width="20" height="20"')}</a>
    <a href="#"><span><span class="rows__t">Put up flyers on Barton Springs Rd</span><br><span class="rows__s">The flyer is made. Print 5.</span></span>${I.chev.replace('<svg', '<svg width="20" height="20"')}</a>
  </div>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">Also missing</h2></div>
  <div class="pets">
    <a class="pet" href="/cases/AUS-2026-0002">
      <div class="photo on-photo"><img src="${IMG.olive}" alt="Olive, a cream cat with blue eyes" style="object-position:55% 22%"></div>
      <div class="pet__body">
        <p class="pet__stamp">${stamp('lost', 'Lost', '2 days')}</p>
        <h3 class="pet__name">Olive</h3>
        <p class="pet__line">Cream cat with blue eyes. Hyde Park, <span class="mono">3.1 mi</span> from you.</p>
        <div class="strip">${dial(32, k.OLIVE_AREAS)}<span>Nobody is out looking.</span></div>
      </div>
    </a>
  </div>
</section>

<section class="wrap sec">
  <div class="card card__pad nexttime">
    <span class="ring ring--lg"></span>
    <div><p class="rows__t">Get a text the next time</p><p class="rows__s">A pet reported lost within a mile of you is sent to your phone.</p></div>
    <a class="btn btn--line btn--sm" href="#alerts">Turn on</a>
  </div>
</section>
`;

module.exports = k.page({ title: 'Volunteer near Bouldin Creek, Austin · ReunitePets', at: 'volunteer', body });
