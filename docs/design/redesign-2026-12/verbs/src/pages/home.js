'use strict';
const M = require('../lib/map');
const { A, I, chip, page, pet, BISCUIT, MISO } = require('../lib/parts');
const S = require('../lib/scenes');

const PLACES_PHONE = [['Downtown', 0.02, 0.2, 1], ['Zilker', -2.6, -1.0, 0], ['Tarrytown', -3.0, 1.6, 0], ['Hyde Park', -1.5, 3.3, 0], ['East Austin', 3.3, -0.6, 0], ['Mueller', 3.9, 1.9, 0], ['Montopolis', 4.0, -3.0, 0]];
const PLACES_DESK = [['Downtown', 0.02, 0.3, 1], ['Zilker', -2.2, -0.92, 0], ['Bouldin Creek', -1.25, -1.95, 0], ['South Congress', -1.0, -2.72, 0], ['East Austin', 1.7, -0.25, 0], ['Hyde Park', -0.6, 3.6, 0], ['Mueller', 2.75, 2.95, 0], ['Tarrytown', -2.9, 1.55, 0], ['Travis Heights', 1.2, -1.42, 0], ['Rosedale', -1.75, 3.9, 0], ['Montopolis', 3.4, -2.85, 0], ['Cherrywood', 1.75, 1.75, 0]];

const mini = (areas) => M.dial({ size: 26, areas, letters: false, bg: false, lost: false });

const pets = `
${pet({ photo: 'dog-retriever-golden.jpg', status: 'Lost', since: '2 h 24 min', name: 'Biscuit', what: 'golden retriever', where: 'S 3rd St and W Mary St, Bouldin Creek', state: `${mini(BISCUIT)}<span>1 person searching. <em>Seen 12 min ago.</em></span>`, href: 'pet.html' })}
${pet({ photo: 'cat-1.jpg', status: 'Lost', since: '13 h', name: 'Miso', what: 'cream cat, tan ears', where: 'Avenue G and E 43rd St, Hyde Park', state: `${mini(MISO)}<span>Nobody is searching yet.</span>` })}
${pet({ photo: 'dog-husky.jpg', kind: 'found', status: 'Found', since: 'yesterday 5:40 pm', name: 'Husky', what: 'black and white, no collar', where: 'Boggy Creek Greenbelt, East Austin. Luis has him.' })}`;

const NOTES = `
<ol class="how__notes">
  <li><b>The ground is cut into areas.</b>The middle, four sides, and a ring further out if the search is widened.</li>
  <li><b>Each helper is given one area.</b>They search it, mark it and answer three short questions.</li>
  <li><b>A search fades over 24 hours.</b>A pet can walk back onto ground that was searched.</li>
  <li><b>A sighting goes on the map and to the owner.</b>One person goes to it.</li>
</ol>`;

const body = `
<main>
<h1 class="sr">ReunitePets: search and rescue for lost pets near Austin, Texas</h1>
<div class="first">
  <section class="switch" aria-label="What brings you here">
    <div class="where"><span>Search and rescue for lost pets</span><a class="where__place" href="#">${I.pin}Austin, Texas<u>Change</u></a></div>
    <a class="verb verb--next" href="lost.html">
      <h2 class="verb__say">I lost a pet ${I.go}</h2>
      <p class="verb__then">7 short screens, no account. You get a flyer and a search your neighbors can join.</p>
    </a>
    <a class="verb" href="found.html">
      <h2 class="verb__say">I found a pet ${I.go}</h2>
      <p class="verb__then">Add a photo and the place. You are shown lost pets nearby that match.</p>
    </a>
    <a class="verb verb--live" href="help-active.html">
      <h2 class="verb__say">I want to help ${I.go}</h2>
      <p class="verb__then"><b><i class="dot"></i>2 pets are missing near Austin right now.</b> One area to search, about 45 minutes.</p>
    </a>
  </section>
  <section class="near" aria-label="Missing near Austin">
    <div class="near__map">
      <div class="only-phone">${S.townNow({ w: 390, h: 300, s: 33, cx: 0.75, cy: -0.06, size: 'face', places: PLACES_PHONE, shields: false, lake: [3.9, -1.25] })}</div>
      <div class="only-desk" style="height:100%">${S.townNow({ w: 760, h: 836, s: 88, cx: 0.55, cy: 0.5, places: PLACES_DESK })}</div>
    </div>
    <div class="near__list">${pets}</div>
    <div class="near__more"><a class="btn btn--wide" href="help-quiet.html">${I.bell}Text me when a pet is lost near me</a></div>
  </section>
</div>

<section class="sec sec--sheet how">
  <h2 class="sec__h">How a search works</h2>
  <figure class="how__fig only-phone">${S.biscuitGround({ w: 390, h: 372, s: 0.118, cy: 40, notes: true, lostTag: '', seenTag: '', skipLabels: ['W Monroe St', 'W Annie St', 'W Johanna St', 'W Mary St', 'S 3rd St'] })}</figure>
  <div class="only-desk">${S.desk({ mapW: 692, mapH: 580, s: 0.176 })}<p class="desk__cap2">The desk, as whoever runs the search sees it on a computer. Helpers see their own area on a phone.</p></div>
  ${NOTES}
</section>

<section class="sec">
  <div class="band">
    <div>
      <h2 class="sec__h">Save your pet's profile before you need it</h2>
      <p class="sec__p">Photo, markings, microchip number and vet. If your pet goes missing, the report is already filled in.</p>
      <div class="band__act"><a class="btn" href="#">Start a profile</a><span>Free, no card. Medications, vaccines and weight go in the same book.</span></div>
    </div>
    <div class="book">
      <div class="book__head"><img src="${A}/dog-poodle-miniature.jpg" alt=""><div><b>Olive</b><span>Miniature poodle, apricot, 9 lb</span></div></div>
      <dl>
        <div><dt>Microchip</dt><dd class="data">985 112 004 771 203</dd></div>
        <div><dt>Markings</dt><dd>White patch on the chest</dd></div>
        <div><dt>With strangers</dt><dd>Shy. Comes to a treat bag.</dd></div>
        <div><dt>Vet</dt><dd>Dr. Okafor, (512) 555-0190</dd></div>
      </dl>
    </div>
  </div>
</section>

<a class="line-row" href="#"><div><b>For shelters and rescues</b><span>Intake, stray holds and medical records in one portal. What shelters pay: $0.</span></div>${I.arrow}</a>
</main>`;

module.exports = () => page({ title: 'ReunitePets: search and rescue for lost pets', body, here: 'home' });
