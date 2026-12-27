'use strict';
const { A, I, chip, page, pet } = require('../lib/parts');
const S = require('../lib/scenes');

const PLACES = [['Downtown', 2.55, 0.25, 1], ['Zilker', -3.3, -0.55, 0], ['East Austin', 3.6, -1.75, 0], ['Barton Hills', -3.9, -2.3, 0], ['Montopolis', 3.9, -3.2, 0]];

const body = `
<main>
  <header class="head">
    <div class="head__ctx"><span class="label">${I.pin.replace('width="24" height="24"', 'width="16" height="16"')}Near 78704, Austin</span><a href="#">Change</a></div>
    <h1 class="head__h">Nothing is missing near you</h1>
    <p class="head__p">The last one, Pepper, went home on Tuesday.</p>
  </header>

  <figure class="ground-fig">${S.townNow({ w: 390, h: 176, s: 33, cx: -0.42, cy: -1.36, quiet: true, you: [-0.42, -1.62], ring: 2, ringLabel: 'Your circle, 2 miles', places: PLACES, shields: false, lake: [3.2, -1.0] })}</figure>

  <section class="ask">
    <div class="ask__row">
      <label class="field"><span class="field__label">Mobile number</span><span class="field__box is-focus">(512) 555-0117</span></label>
      <div class="field"><span class="field__label">How far from you</span><div class="seg"><span>1 mile</span><span class="is-on">2 miles</span><span>5 miles</span></div></div>
    </div>
    <a class="btn btn--next btn--wide" href="#">Text me when a pet is lost near me</a>
    <p class="ask__note">One text for each pet lost inside your circle. Reply STOP to end them.</p>
  </section>

  <h2 class="rows__h">The text you get</h2>
  <div class="sms">
    <p class="sms__from">ReunitePets, 7:49 am</p>
    <p class="sms__bubble">Biscuit, a golden retriever, was lost 0.6 mi from you at 7:40 am. Can you search an area? reunitepets.org/s/biscuit</p>
  </div>

  <h2 class="rows__h">While it is quiet</h2>
  <div class="rows">
    <a class="row" href="#"><b>Before you go out</b>${I.chev}<p>How to search, and what to do when you see the pet. 4 minutes.</p></a>
    <a class="row" href="#"><b>Save your own pet's profile</b>${I.chev}<p>If your pet goes missing, the report is already filled in.</p></a>
    <a class="row" href="#"><b>Bring a neighbor</b>${I.chev}<p>Nobody else on your block gets these texts yet.</p></a>
  </div>

  <h2 class="rows__h">The last search near you</h2>
  <div class="rows"><div style="padding:0 var(--g)">
    ${pet({ photo: 'cat-4.jpg', kind: 'home', status: 'Home', since: 'Tuesday', far: '1.1 mi', name: 'Pepper', what: 'tabby and white cat', where: 'Missing 2 days. Found on Chicon St, two blocks from home.', state: '<span>3 neighbors searched 6 areas.</span>' })}
  </div></div>
  <div style="height:28px"></div>
</main>`;

module.exports = () => page({ title: 'Help: nothing is missing near you', body, here: 'help', noFoot: true });
