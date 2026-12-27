'use strict';
const { A, icon, mark, chip, paw, page, dial } = require('../parts');
const { townChart } = require('../chart');
const { MAX, OLIVE, BISCUIT, YOU } = require('../data');

function areaMini() {
  const c = townChart({ id: 'mm', W: 132, H: 132, cx: YOU.at[0], cy: YOU.at[1] - 1.1, s: 11.2, districts: [], shields: [], water: [], grat: false, scale: false, north: false,
    ring: { at: YOU.at, mi: 5 }, you: { at: YOU.at } });
  // the two open searches inside the area, as lost marks
  const dot = (p) => `<span class="minidot" style="${c.at(p.at)}"></span>`;
  return `<figure class="chart areamini" style="aspect-ratio:1/1">${c.svg}${dot(MAX)}${dot(OLIVE)}</figure>`;
}

const paws = (on, of) => Array.from({ length: of }, (_, i) => paw(i < on, 22)).join('');

const body = `
<div class="solo">
<header class="phead">
  <p class="mono">Sat Dec 26 · 12:06 pm · Priya</p>
  <h1 class="d2">2 things need you</h1>
</header>

<section class="needs" aria-label="What needs you">
  <article class="need need--first">
    <p class="need__why"><span class="need__n">1</span><span class="mono t-lost"><b>Lost 0.7 mi from you</b> · 3 hours ago</span></p>
    <div class="job__top">
      <a class="job__photo" href="pet.html"><img src="${MAX.photo}" alt="Max, a golden retriever"></a>
      <div class="job__who"><h2 class="job__name"><a href="pet.html">Max</a></h2><p>${MAX.desc}</p><p class="fact">Rosedale · W 43rd St</p></div>
    </div>
    <div class="job__state">${dial({ size: 56, search: MAX, bezel: false })}<div><p>The south side has not been searched. <b>You would be given it.</b></p></div></div>
    <a class="btn btn--next btn--lg btn--block" href="#">I can search an area</a>
    <p class="btn-note">About 45 minutes on foot. Max was seen there at 11:54 am.</p>
    <div class="need__alt"><a class="link" href="#">I've seen Max</a><a class="link" href="#">Not today</a></div>
  </article>

  <article class="need">
    <p class="need__why"><span class="need__n">2</span><span class="mono"><b>Debrief</b> · Olive's search</span></p>
    <div class="need__body">
      <div><h2 class="d4">Say what you covered on the east side</h2><p class="body-2">You searched it yesterday, 5:40 to 6:15 pm. Three questions.</p></div>
      ${dial({ size: 48, search: OLIVE, bezel: false })}
    </div>
    <a class="btn btn--line btn--block" href="#">Give the debrief</a>
  </article>
</section>

<section class="sec sec--rule">
  <h2 class="mono">Later today</h2>
  <ul class="rows gap-2">
    <li><a class="rowlink rowlink--img" href="#"><img src="${BISCUIT.photo}" alt=""><span class="rowlink__t">Biscuit: Apoquel 16 mg</span><span class="rowlink__s">Health Book. The morning dose was given at 8:02.</span><span class="fact">8:00 pm</span>${icon('chev', 20)}</a></li>
    <li><a class="rowlink rowlink--img" href="#"><span class="rowlink__av">R</span><span class="rowlink__t">Renee wrote to you</span><span class="rowlink__s">Thank you for looking last night. I put food out on the porch.</span><span class="fact">9:14 am</span>${icon('chev', 20)}</a></li>
  </ul>
</section>

<section class="sec sec--rule sec--wash">
  <h2 class="mono">Your alert area</h2>
  <div class="areacard gap-2">
    ${areaMini()}
    <dl class="kv">
      <div><dt>Area</dt><dd>5 mi around 78756</dd></div>
      <div><dt>Sent by</dt><dd>Text and push</dd></div>
      <div><dt>Inside it now</dt><dd><b>2</b> lost, <b>1</b> found</dd></div>
      <div><a class="link" href="#">Change</a></div>
    </dl>
  </div>
</section>

<section class="sec sec--rule">
  <h2 class="mono">Your trail</h2>
  <div class="trail gap-2">
    <div class="trail__paws" role="img" aria-label="4 of 8 paw prints">${paws(4, 8)}</div>
    <p><b>4 paw prints</b> on Olive's search. You are a Scout. Tracker at 8.</p>
    <p class="body-2 small">3 for an area searched, 1 for its debrief.</p>
  </div>
</section>

<section class="sec sec--rule">
  <h2 class="mono">Your pets</h2>
  <ul class="rows gap-2">
    <li><a class="rowlink rowlink--img" href="#"><img src="${BISCUIT.photo}" alt=""><span class="rowlink__t">Biscuit</span><span class="rowlink__s">Miniature poodle, 6 years. Rabies due Mar 3.</span><span class="mono">Health Book</span>${icon('chev', 20)}</a></li>
  </ul>
  <a class="link-go gap-1" href="#">${icon('plus', 18)}Add a pet</a>
</section>
</div>
`;

module.exports = () => ({ member: page({ title: 'Home · ReunitePets', current: 'home', member: { name: 'Priya', count: 2 }, body, foot: false }) });
