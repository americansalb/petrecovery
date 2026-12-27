const k = require('./kit');
const { IMG, I, stamp, avatar, dial, sarama } = k;

const ring = k.mapSVG({
  w: 356, h: 208, scale: 92, cx: k.YOU.x, cy: k.YOU.y,
  alt: 'Your alert circle: one mile round your home in Bouldin Creek.',
  labels: [{ text: 'Zilker Park', x: -0.78, y: 0.62 }, { text: 'Lady Bird Lake', x: 1.55, y: 0.83, rot: 4 }, { text: 'S Lamar Blvd', x: -0.19, y: -0.72, rot: 60 }],
  alert: { ...k.YOU, r: 1 }, you: [k.YOU],
  searches: [{ x: 0.86, y: -0.36, thin: true, areas: { middle: { g: 0.04 }, north: { g: 0.02 }, east: { g: 0.04 }, south: { g: 0.02 }, west: { g: 0.03 } } }],
  tags: [
    { kind: 'place', anchor: 'r', x: k.YOU.x, y: k.YOU.y, dx: -12, text: 'You' },
    { kind: 'place', x: k.YOU.x + 0.707, y: k.YOU.y + 0.707, text: '1 mile' },
    { kind: 'place', cls: 'tag--homept', anchor: 't', x: 0.86, y: -0.36, dy: 28, text: 'Daisy, home Wed' },
  ],
});
const chev = I.chev.replace('<svg', '<svg width="20" height="20"');

const body = `
<section class="wrap pagehead">
  <p class="dateline"><b>Volunteer</b><span class="sep"></span>Bouldin Creek, Austin<a href="/towns">Change</a></p>
  <h1 class="h1">No pets are reported missing near you.</h1>
</section>

<section class="wrap">
  <div class="card notice__panel alertcard">
    ${ring}
    <div class="notice__body">
      <h2 class="h3" style="margin-top:6px">Your alert circle</h2>
      ${sarama('When a pet goes missing inside your circle, I send you its photo, how far away it is and one area to search.')}
      <div class="seg" role="group" aria-label="How far from home"><button type="button">Half a mile</button><button type="button" aria-pressed="true">1 mile</button><button type="button">2 miles</button></div>
      <label class="field"><span class="field__label">Mobile number</span><input class="input" inputmode="tel" placeholder="(512) 555-0142"></label>
      <button class="btn btn--go btn--block" type="submit">Text me when a pet is lost here</button>
      <p class="fine quiet" style="margin-top:-4px">A text for each pet lost inside your circle. Reply STOP to end them.</p>
    </div>
  </div>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">Already on alert here</h2></div>
  <p class="vol__who"><span class="avatars on-paper">${avatar('Dana')}${avatar('Sarah')}${avatar('Mike')}${avatar('Jo')}</span><span class="soft"><b>Dana</b>, <b>Sarah</b>, <b>Mike</b>, <b>Jo</b> and 2 more, all within a mile of you.</span></p>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">While it is quiet</h2></div>
  <div class="rows">
    <a href="#"><span><span class="rows__t">Practice on your own block</span><br><span class="rows__s">15 minutes. One area round your home, the same steps as a real search.</span></span>${chev}</a>
    <a href="#"><span><span class="rows__t">Read Before you go out</span><br><span class="rows__s">5 minutes. Every helper reads it before a first search.</span></span>${chev}</a>
    <a href="#"><span><span class="rows__t">Add your own pet</span><br><span class="rows__s">3 minutes. If they get out, the lost report is already written.</span></span>${chev}</a>
  </div>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">The last search near you</h2></div>
  <div class="pets">
    <a class="pet" href="/cases/AUS-2026-0000">
      <div class="photo on-photo"><img src="${IMG.daisy}" alt="Daisy, a yellow Labrador, lying under a table" style="object-position:38% 60%"></div>
      <div class="pet__body">
        <p class="pet__stamp">${stamp('home', 'Home', 'Wed')}</p>
        <h3 class="pet__name">Daisy</h3>
        <p class="pet__line">Yellow Labrador. Home after 2 days.</p>
        <div class="strip">${avatar('Sarah')}<span><b>Sarah</b> saw her from the sidewalk on Mary St. 5 neighbors searched.</span></div>
      </div>
    </a>
  </div>
</section>
`;

module.exports = k.page({ title: 'Volunteer near Bouldin Creek, Austin · ReunitePets', at: 'volunteer', body });
