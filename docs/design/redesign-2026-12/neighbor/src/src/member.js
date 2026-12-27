const k = require('./kit');
const { IMG, I, stamp, avatar, dial, sarama } = k;

const two = k.mapSVG({
  w: 356, h: 204, scale: 92, cx: k.YOU.x - 0.1, cy: k.YOU.y,
  alt: "Your alert circle, one mile round your home, with Max's search inside it 0.4 miles away.",
  labels: [{ text: 'Zilker Park', x: -0.85, y: 0.62 }, { text: 'Lady Bird Lake', x: 1.5, y: 0.83, rot: 4 }],
  alert: { ...k.YOU, r: 1 },
  searches: [{ x: 0, y: 0, areas: k.MAX_AREAS, thin: true }], lost: [{ x: 0, y: 0, small: true }], you: [k.YOU],
  lines: [{ a: [0.03, -0.01], b: [k.YOU.x, k.YOU.y] }],
  tags: [
    { kind: 'place', anchor: 't', x: k.YOU.x, y: k.YOU.y, dy: 12, text: 'Home' },
    { kind: 'place', cls: 'tag--lostpt', anchor: 'r', x: -0.25, y: 0, dx: -8, text: 'Max', time: '0.4 mi' },
    { kind: 'place', anchor: 'r', x: k.YOU.x, y: k.YOU.y, dx: 160, dy: 76, text: 'Your alerts, 1 mile' },
  ],
});
const paws = (n, of) => Array.from({ length: of }, (_, i) => `<span class="paw ${i < n ? 'is-on' : ''}">${I.paw}</span>`).join('');

const body = `
<section class="wrap pagehead">
  <p class="dateline"><b>Bouldin Creek, Austin</b><span class="sep"></span>Sat 9:40 am</p>
  <h1 class="h1">Max is missing 0.4 miles from your home.</h1>
</section>

<section class="wrap">
  <article class="card notice__panel needs">
    <a class="needs__top" href="/cases/AUS-2026-0001">
      <div class="photo"><img src="${IMG.max}" alt="Max, a golden retriever in a purple harness" style="object-position:62% 30%"></div>
      <div class="needs__id">
        ${stamp('lost', 'Lost', '3 h 35 min')}
        <h2 class="needs__name">Max</h2>
        <p class="small soft">Golden retriever, purple harness. <b>Avery</b>'s dog.</p>
      </div>
    </a>
    ${two}
    <div class="notice__body">
      <div class="strip" style="margin-top:8px">${dial(36, k.MAX_AREAS)}<span><b>Dana</b> and <b>Mike</b> are out. The west side has not been searched.</span></div>
      <a class="btn btn--go btn--block" href="/join/AUS-2026-0001">I can search an area</a>
      <p class="fine quiet" style="margin-top:-4px">About 45 minutes. You would get the west side, where Max was seen at <span class="mono">8:52 am</span>.</p>
      ${sarama('First look around your own home: your yard, under your porch or deck, your shed and your garage.')}
      <a class="btn btn--line btn--seen btn--block" href="/cases/AUS-2026-0001#seen">${I.eye}I've seen Max</a>
    </div>
  </article>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">Also waiting for you</h2></div>
  <div class="rows rows--q">
    <a href="/messages/avery"><span><span class="mono rows__m">9:20 am</span><br><span class="rows__t"><b>Avery</b> wrote to you</span><br><span class="rows__s">Was the side gate on Mary St open yesterday?</span></span><span class="btn btn--line btn--sm">Reply</span></a>
    <a href="/mission-control?mission=AUS-2026-0002"><span><span class="mono rows__m">Fri 4:10 pm</span><br><span class="rows__t">Your debrief on Olive's east side</span><br><span class="rows__s">3 questions about what you covered.</span></span><span class="btn btn--line btn--sm">Answer</span></a>
    <a href="/pets/biscuit"><span><span class="mono rows__m">Due 8:00 pm</span><br><span class="rows__t"><b>Biscuit</b>: Apoquel 16 mg</span><br><span class="rows__s">From his Health Book.</span></span><span class="btn btn--line btn--sm">Open</span></a>
  </div>
</section>

<section class="wrap sec">
  <div class="sec__head"><h2 class="h2">Your trail</h2></div>
  <div class="card card__pad trail">
    <p class="trail__n"><b>4</b> paw prints on Olive's search</p>
    <p class="trail__paws" aria-label="4 of 8 paw prints">${paws(4, 8)}</p>
    <p class="small soft">You are a <b>Scout</b>. 4 more and you are a <b>Tracker</b>: one more area searched and its debrief.</p>
    <div class="strip trail__goal">${dial(36, k.OLIVE_AREAS)}<span><b>Olive's map is fading.</b> 1 of 5 areas searched in the last 12 hours.</span></div>
  </div>
</section>

<section class="wrap sec">
  <div class="rows">
    <a href="/account/alerts"><span><span class="rows__t">Your alert circle</span><br><span class="rows__s">1 mile round home. Texts are on.</span></span><span class="link">Change</span></a>
    <a href="/pets"><span><span class="rows__t">Your pets</span><br><span class="rows__s"><b>Biscuit</b>, border terrier. Health Book up to date.</span></span><span class="link">Open</span></a>
  </div>
</section>
`;

module.exports = k.page({ title: 'Home · ReunitePets', at: 'home', member: 'Priya', body, footer: false });
