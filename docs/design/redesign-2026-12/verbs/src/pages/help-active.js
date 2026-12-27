'use strict';
const M = require('../lib/map');
const { A, I, chip, page, pet, sarama, BISCUIT, MISO } = require('../lib/parts');

const mini = (areas) => M.dial({ size: 26, areas, letters: false, bg: false, lost: false });

const body = `
<main>
  <header class="head">
    <div class="head__ctx"><span class="label">${I.pin.replace('width="24" height="24"', 'width="16" height="16"')}Near 78704, Austin</span><a href="#">Change</a></div>
    <h1 class="head__h">2 pets are missing near you</h1>
  </header>

  <article class="job">
    <a class="job__photo" href="pet.html">
      <img src="${A}/dog-retriever-golden.jpg" alt="Biscuit, a golden retriever, lying on a bed">
      <span class="on-photo on-photo--wide">${chip('lost', 'Lost')}<span class="since">2 h 24 min</span><span class="far">0.6 mi from you</span></span>
    </a>
    <div class="job__body">
      <h2 class="job__name">Biscuit<span>Golden retriever, blue collar. Lost 7:40 am at S 3rd St and W Mary St.</span></h2>
      <div class="state">
        ${M.dial({ size: 76, areas: BISCUIT, letters: false, sight: { far: 0.56, brg: 290 } })}
        <div><b>2 of 5 areas searched</b><span>Priya is out now. The east side is next.</span><em>Seen 12 min ago on W Annie St.</em></div>
      </div>
      <div class="job__go">
        <a class="btn btn--next btn--wide btn--split" href="member.html">I can search an area ${I.arrow}</a>
        <p class="job__note">You are given one area. About 45 minutes.</p>
      </div>
      ${sarama("If you see Biscuit, don't chase or call out. Sit down, look away and tap I've seen Biscuit.")}
      <div class="two"><a class="btn btn--quiet" href="#">${I.eye}I've seen Biscuit</a><a class="btn btn--quiet" href="#">${I.share}Share the flyer</a></div>
    </div>
  </article>

  <div class="rows" style="border-top:0">
    <div style="padding:0 var(--g)">
    ${pet({ photo: 'cat-1.jpg', status: 'Lost', since: '13 h', far: '3.4 mi', name: 'Miso', what: 'cream cat, tan ears', where: 'Avenue G and E 43rd St, Hyde Park', state: `${mini(MISO)}<span>Nobody is searching yet.</span>` })}
    </div>
  </div>

  <h2 class="rows__h">If you cannot go out</h2>
  <div class="rows">
    <a class="row" href="#"><b>Check your own yard, shed and garage</b>${I.chev}<p>And your camera from 7:40 am on, if you live near Bouldin Creek.</p></a>
    <a class="row" href="#"><b>Post Biscuit's picture</b>${I.chev}<p>The picture and the words are made for Nextdoor and Facebook groups.</p></a>
    <a class="row" href="help-quiet.html"><b>Get a text for the next one</b>${I.chev}<p>Texts are off. Turn them on for pets lost within 2 miles of you.</p></a>
  </div>
  <div style="height:28px"></div>
</main>`;

module.exports = () => page({ title: 'Help: 2 pets are missing near you', body, here: 'help', noFoot: true });
