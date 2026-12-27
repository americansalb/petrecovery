const k = require('./kit');
const { IMG, I, stamp, avatar, dial } = k;

const doors = k.DOORS;

const roll = k.MAX_ROLL;

const notice = `<article class="notice hero__lead">
  <a class="photo photo--shade notice__photo on-photo" href="/cases/AUS-2026-0001">
    <img src="${IMG.max}" alt="Max, a golden retriever in a purple harness, lying on a bed" style="object-position:62% 40%">
    ${stamp('lost', 'Lost', '3 h 35 min')}
    <div class="photo__cap">
      <h2 class="petname">Max</h2>
      <p>Golden retriever, 4 years. Purple harness.</p>
    </div>
  </a>
  <div class="card notice__panel">
    <div class="only-phone">${k.maxMap({ w: 356, h: 296, scale: 530, lostTag: false, labels: [{ text: 'S Lamar Blvd', x: 0.264, y: 0.2, rot: 68 }] })}</div>
    <div class="only-desk">${k.maxMap({ w: 362, h: 300, scale: 540, lostTag: false, labels: [{ text: 'S Lamar Blvd', x: 0.27, y: 0.185, rot: 68 }] })}</div>
    <div class="notice__body">
      <p class="small soft">Lost <span class="mono">6:05 am</span> today at Kinney Ave and Hether St.</p>
      ${roll}
      <a class="btn btn--ink btn--block" href="/join/AUS-2026-0001">Help look for Max</a>
    </div>
  </div>
</article>`;

const pets = `<div class="pets">
  <a class="pet" href="/cases/AUS-2026-0002">
    <div class="photo on-photo"><img src="${IMG.olive}" alt="Olive, a cream cat with blue eyes" style="object-position:55% 22%">${stamp('lost', 'Lost', '2 days')}</div>
    <div class="pet__body">
      <p class="pet__stamp">${stamp('lost', 'Lost', '2 days')}</p>
      <h3 class="pet__name">Olive</h3>
      <p class="pet__line">Cream cat with blue eyes. Hyde Park.</p>
      <div class="strip">${dial(32, k.OLIVE_AREAS)}<span>Nobody is out looking. East side searched yesterday <span class="mono">4:10 pm</span>.</span></div>
    </div>
  </a>
  <a class="pet" href="/cases/AUS-2026-F003">
    <div class="photo on-photo"><img src="${IMG.poodle}" alt="A small apricot poodle on a tiled floor" style="object-position:50% 35%">${stamp('found', 'Found', 'Fri 5:40 pm')}</div>
    <div class="pet__body">
      <p class="pet__stamp">${stamp('found', 'Found', 'Fri 5:40 pm')}</p>
      <h3 class="pet__name">Small apricot poodle</h3>
      <p class="pet__line">No collar. S Congress Ave and Oltorf St.</p>
      <div class="strip">${avatar('Luis')}<span><b>Luis</b> is keeping him at home. Is he yours?</span></div>
    </div>
  </a>
  <a class="pet" href="/cases/AUS-2026-0000">
    <div class="photo on-photo"><img src="${IMG.daisy}" alt="Daisy, a yellow Labrador, lying under a table" style="object-position:40% 55%">${stamp('home', 'Home', 'Wed')}</div>
    <div class="pet__body">
      <p class="pet__stamp">${stamp('home', 'Home', 'Wed')}</p>
      <h3 class="pet__name">Daisy</h3>
      <p class="pet__line">Yellow Labrador. Missing 2 days in Bouldin Creek.</p>
      <div class="strip">${avatar('Sarah')}<span><b>Sarah</b> saw her from the sidewalk on Mary St.</span></div>
    </div>
  </a>
</div>`;

const wide = (w, h, scale) => k.mapSVG({
  w, h, scale, cx: k.YOU.x - (w < 400 ? 0.14 : 0.02), cy: k.YOU.y,
  alt: 'A one mile alert circle round a spot in ZIP 78704. Max was lost inside it.',
  labels: [{ text: 'Zilker Park', x: -0.62, y: 0.66 }, { text: 'Lady Bird Lake', x: 0.95, y: 0.89, rot: 4 }, { text: 'S Congress Ave', x: 1.385, y: -0.5, rot: -90 }, { text: 'Bouldin Creek', x: 0.93, y: 0.19, kind: 'area' }],
  alert: { ...k.YOU, r: 1 },
  searches: [{ x: 0, y: 0, areas: k.MAX_AREAS, thin: true }], lost: [{ x: 0, y: 0, small: true }], you: [k.YOU],
  lines: [{ a: [0.03, -0.01], b: [k.YOU.x, k.YOU.y] }],
  tags: [
    { kind: 'place', anchor: 't', x: k.YOU.x, y: k.YOU.y, dy: 12, text: '78704' },
    { kind: 'place', cls: 'tag--lostpt', anchor: 'r', x: -R, y: 0, dx: -8, text: 'Max', time: '0.4 mi' },
    { kind: 'place', x: k.YOU.x + 0.707, y: k.YOU.y + 0.707, text: 'Alert circle, 1 mile' },
  ],
});
const R = 0.25;

const body = `
<section class="wrap hero">
  <div class="hero__say">
    <p class="dateline"><b>Austin, Texas</b><span class="sep"></span>Sat, Dec 26<a href="/towns">Change town</a></p>
    <h1 class="h1">Two pets are missing in Austin.</h1>
    <p class="lead">Report a lost pet and neighbors nearby get a text with its photo. Each helper is given one area to search.</p>
    ${doors}
  </div>
  ${notice}
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">Also in Austin this week</h2><a class="link tap" href="/nearby">All pets on the map</a></div>
  ${pets}
</section>

<section class="band" id="help">
  <div class="wrap vol">
    <div class="vol__say">
      <p class="kicker">Volunteer</p>
      <h2 class="h2">Get a text when a pet is lost near you</h2>
      <div class="sarama sarama--tall"><img src="${IMG.sarama}" alt="Sarama, the search dog"><p>When a pet goes missing inside your circle, I send you its photo, how far away it is and one area to search.</p></div>
      <form class="vol__form" action="/volunteer">
        <label class="field"><span class="field__label">Street or ZIP</span><input class="input" value="78704" inputmode="text"></label>
        <button class="btn btn--paper" type="submit">Set my circle</button>
      </form>
      <p class="vol__who"><span class="avatars">${avatar('Dana')}${avatar('Sarah')}${avatar('Mike')}${avatar('Jo')}</span><span class="small soft"><b>Dana</b>, <b>Sarah</b>, <b>Mike</b>, <b>Jo</b> and 2 more have alerts on within a mile of 78704.</span></p>
    </div>
    <figure class="vol__map">
      <div class="only-phone">${wide(356, 300, 132)}</div>
      <div class="only-desk">${wide(618, 470, 208)}</div>
      <figcaption class="small">Max was lost inside this circle at <span class="mono">6:05 am</span>. Everyone with alerts on here was sent his photo.</figcaption>
    </figure>
  </div>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">What you get when you report a lost pet</h2></div>
  <div class="gets">
    <figure class="get get--flyer"><div class="get__img"><img src="art/flyer.png" alt="A printed flyer for Max with his photo, a phone number and a QR code"></div><figcaption><b>A flyer and share pictures</b><span>Made from your report, ready to print.</span></figcaption></figure>
    <figure class="get get--phone"><div class="get__img"><img src="art/pet-phone-top.png" alt="Max's page on a phone"></div><figcaption><b>A page for your pet</b><span>The QR code on the flyer opens it. Sightings come to you.</span></figcaption></figure>
    <figure class="get get--desk"><div class="get__img"><img src="art/desk-map.png" alt="The search desk: a map of the circle of ground, the people on it and when each area was searched"></div><figcaption><b>A search your neighbors join</b><span>Each helper gets one area. You see what was searched and when.</span></figcaption></figure>
  </div>
  <p class="gets__go"><a class="btn btn--ink" href="/report/lost">Report a lost pet</a><span class="small soft">7 short screens. No account.</span></p>
</section>

<section class="wrap sec also">
  <div class="also__col">
    <p class="kicker">Health Book</p>
    <h3 class="h3">Your pet's medications, vaccines and weight</h3>
    <p class="soft">If your pet goes missing, the saved profile becomes the lost report.</p>
    <a class="link tap" href="/pets">Start a Health Book</a>
  </div>
  <div class="also__col">
    <p class="kicker">Shelters and rescues</p>
    <h3 class="h3">The shelter portal</h3>
    <p class="soft">Intake, stray holds and medical records. Each stray is checked against lost reports nearby. What shelters pay: $0.</p>
    <a class="link tap" href="/for-shelters">See the shelter portal</a>
  </div>
</section>
`;

module.exports = k.page({ title: 'Lost and found pets in Austin, Texas · ReunitePets', at: 'home', body });
