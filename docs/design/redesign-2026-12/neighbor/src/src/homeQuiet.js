// The same home page in a town with no missing pets and nobody signed up yet.
const k = require('./kit');
const { IMG, I, stamp, avatar, dial } = k;

const spot = { x: 0.32, y: -0.22 };
const town = k.mapSVG({
  w: 356, h: 270, scale: 118, geo: 'lockhart', cx: spot.x, cy: spot.y,
  alt: 'A one mile alert circle round a spot in Lockhart, Texas.',
  labels: [{ text: 'W San Antonio St', x: -0.58, y: 0.075, rot: -1 }, { text: 'S Colorado St', x: 0.16, y: -0.92, rot: -84 }, { text: 'Plum Creek', x: 1.3, y: -0.12, rot: 72 }],
  alert: { ...spot, r: 1 }, you: [spot],
  tags: [
    { kind: 'place', anchor: 'r', x: spot.x, y: spot.y, dx: -12, text: '78644' },
    { kind: 'place', x: spot.x + 0.707, y: spot.y + 0.707, text: '1 mile' },
  ],
});

const body = `
<section class="wrap hero">
  <div class="hero__say">
    <p class="dateline"><b>Lockhart, Texas</b><span class="sep"></span>Sat, Dec 26<a href="/towns">Change town</a></p>
    <h1 class="h1">No pets are reported missing in Lockhart.</h1>
    <p class="lead">Report a lost pet and neighbors nearby get a text with its photo. Each helper is given one area to search.</p>
    ${k.DOORS}
  </div>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">The nearest search</h2></div>
  <div class="pets">
    <a class="pet" href="/cases/AUS-2026-0001">
      <div class="photo on-photo"><img src="${IMG.max}" alt="Max, a golden retriever in a purple harness" style="object-position:62% 30%"></div>
      <div class="pet__body">
        <p class="pet__stamp">${stamp('lost', 'Lost', '3 h 35 min')}</p>
        <h3 class="pet__name">Max</h3>
        <p class="pet__line">Golden retriever, purple harness. Austin, <span class="mono">29 mi</span> from Lockhart.</p>
        <div class="strip">${dial(32, k.MAX_AREAS)}<span><b>Dana</b> and <b>Mike</b> are out looking.</span></div>
      </div>
    </a>
  </div>
</section>

<section class="band" id="help">
  <div class="wrap vol">
    <div class="vol__say">
      <p class="kicker">Volunteer</p>
      <h2 class="h2">Get a text when a pet is lost near you</h2>
      <div class="sarama sarama--tall"><img src="${IMG.sarama}" alt="Sarama, the search dog"><p>When a pet goes missing inside your circle, I send you its photo, how far away it is and one area to search.</p></div>
      <form class="vol__form" action="/volunteer">
        <label class="field"><span class="field__label">Street or ZIP</span><input class="input" value="78644" inputmode="text"></label>
        <button class="btn btn--paper" type="submit">Set my circle</button>
      </form>
    </div>
    <figure class="vol__map">
      ${town}
      <figcaption class="small">Nobody within a mile of 78644 has alerts on yet. You would be the first.</figcaption>
    </figure>
  </div>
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

module.exports = k.page({ title: 'Lost and found pets in Lockhart, Texas · ReunitePets', at: 'home', body });
