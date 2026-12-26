'use strict';
const { A, icon, mark, chip, page, dial } = require('../parts');
const { townChart, groundChart } = require('../chart');
const { MAX, OLIVE, BEAGLE, PEPPER, BISCUIT } = require('../data');

function heroChart(view) {
  const desk = view === 'desk';
  const c = townChart(desk
    ? { id: 'hd', W: 648, H: 572, cx: 0.1, cy: 0.5, s: 59, fine: true, districts: ['DOWNTOWN', 'TARRYTOWN', 'ZILKER', 'EAST AUSTIN', 'TRAVIS HEIGHTS', 'MUELLER', 'ALLANDALE', 'WESTLAKE', 'BARTON HILLS', 'CRESTVIEW', 'MONTOPOLIS'], shields: ['1', '35', '183', '290', '71', '360'], water: ['LADY BIRD LAKE'],
        searches: [{ at: MAX.at, search: MAX, r: 21 }, { at: OLIVE.at, search: OLIVE, r: 21 }], found: [{ at: BEAGLE.at }] }
    : { id: 'hp', W: 390, H: 304, cx: 0.1, cy: 0.42, s: 40.6, districts: ['DOWNTOWN', 'TARRYTOWN', 'MUELLER'], shields: ['35'], water: [],
        searches: [{ at: MAX.at, search: MAX, r: 18 }, { at: OLIVE.at, search: OLIVE, r: 18 }], found: [{ at: BEAGLE.at }] });
  const call = (p, side, sub) => `<a class="callout callout--${side}" style="${c.at(p.at)}" href="pet.html"><img src="${p.photo}" alt=""><span><b>${p.name}</b><span>${sub}</span></span></a>`;
  return `<figure class="chart ${desk ? 'only-desk' : 'only-phone'}" style="aspect-ratio:${c.W}/${c.H}">${c.svg}
    ${call(MAX, 'r', 'Lost 9:06 am')}
    ${call(OLIVE, desk ? 'l' : 'r', 'Lost Thu 9:30 pm')}
    <span class="tag tag--mono" style="${c.at(BEAGLE.at)};transform:translate(15px,-50%)">${desk ? 'Beagle, found 8:40 am' : 'Found 8:40 am'}</span>
  </figure>`;
}

function howChart(view) {
  const desk = view === 'desk';
  const c = groundChart(desk
    ? { id: 'gd', W: 723, H: 580, ppf: 0.166, ox: 372, oy: 296, search: MAX, half: 52, names: { 'W 45th St': 1500, 'W 43rd St': -1560, 'Shoalwood Ave': -1620, 'Burnet Rd': -700, 'Ramsey Ave': 1320, 'W 41st St': 1560, 'Shoal Creek': 1500, 'Ramsey Park': 1 } }
    : { id: 'gp', W: 390, H: 388, ppf: 0.1125, ox: 195, oy: 196, search: MAX, names: { 'W 45th St': 1380, 'Burnet Rd': -1000, 'Shoal Creek': -1380 }, scale: 500 });
  const pins = [
    ['1', c.atPolar(1.0, 303)],
    ['2', c.atPolar(0.7, desk ? 205 : 208)],
    ['3', c.atPolar(0.7, 345)],
    ['4', c.atPolar(0.82, 171)],
  ];
  return `<div class="how__chart ${desk ? 'only-desk' : 'only-phone'}"><figure class="chart" style="aspect-ratio:${c.W}/${c.H}">${c.svg}
    <span class="tag tag--lost" style="${c.lost};transform:translate(-50%,-190%)">Lost here 9:06 am</span>
    <span class="tag tag--on" style="${c.atPolar(0.72, 84)}">Sarah</span>
    <span class="tag tag--seen" style="${c.seen[0]};transform:translate(${desk ? '18px,-50%' : '16px,-50%'})">Seen 11:54 am</span>
    ${pins.map(([n, at], i) => `<span class="pin-n" style="${at}${i === 3 ? ';transform:translate(-50%,' + (desk ? '120%' : '110%') + ')' : ''}">${n}</span>`).join('')}
  </figure>
  <div class="legend"><span>${mark('none')}Not searched</span><span>${mark('next')}Given out next</span><span>${mark('on')}Being searched</span><span>${mark('done')}Searched, fades over a day</span><span>${mark('seen')}Round a sighting</span></div></div>`;
}

const body = `
<section class="hero">
  <div class="hero__copy">
    <p class="locator"><span class="mono">Near Austin, TX</span><a href="#">Change</a></p>
    <h1 class="d1">Search and rescue<br>for lost pets</h1>
    <p class="lead">A lost pet gets a search: a circle of ground split into areas. Neighbors each search one.</p>
    <nav class="doors" aria-label="Start here">
      <a class="door door--next" href="#">${mark('lost', 20)}<span><span class="door__t">My pet is lost</span><span class="door__s">Start a search. A few minutes, no account.</span></span>${icon('arrow', 20)}</a>
      <a class="door" href="#">${mark('found', 20)}<span><span class="door__t">I found a pet</span><span class="door__s">Post a photo and the place.</span></span>${icon('arrow', 20)}</a>
      <a class="door" href="help-active.html">${mark('dial', 22)}<span><span class="door__t">I want to help</span><span class="door__s">2 pets are missing near Austin.</span></span>${icon('arrow', 20)}</a>
    </nav>
  </div>
  <div class="hero__chart">
    ${heroChart('desk')}${heroChart('phone')}
    <p class="chart__cap"><span class="mono">Austin, TX · 12:06 pm</span><span class="mono">${mark('lost', 14)}<b>2</b> lost</span><span class="mono">${mark('found', 14)}<b>1</b> found</span></p>
  </div>
</section>

<div class="sec-band">
<section class="sec" id="board">
  <header class="sec__head">
    <p class="mono">Within 5 miles of Austin</p>
    <h2 class="d2">Missing near you</h2>
  </header>
  <div class="board">
    <div class="board__head mono"><span></span><span>Pet</span><span>Lost</span><span>Search</span><span>Latest</span><span></span></div>

    <article class="row">
      <a class="row__photo" href="pet.html"><img src="${MAX.photo}" alt="Max, a golden retriever"></a>
      <div class="row__who">${chip('lost', 'Lost · 3 h')}<h3 class="row__name"><a href="pet.html">Max</a></h3><p class="row__desc">${MAX.desc}</p></div>
      <p class="row__when"><span class="fact">Today 9:06 am</span><span class="fact">Rosedale</span></p>
      <div class="row__search">${dial({ size: 64, search: MAX, bezel: false, cls: 'only-desk' })}${dial({ size: 48, search: MAX, bezel: false, cls: 'only-phone' })}<div><p><b>2 of 5</b> areas searched</p><p>4 people are searching</p></div></div>
      <p class="row__latest">${mark('seen', 14)}<span>Seen 11:54 am on Ramsey Ave</span></p>
      <div class="row__act"><a class="btn btn--line btn--sm btn--seen" href="#">${icon('eye', 20)}I've seen Max</a><a class="link-go" href="help-active.html">Help search ${icon('arrow', 18)}</a></div>
    </article>

    <article class="row">
      <a class="row__photo" href="#"><img src="${OLIVE.photo}" alt="Olive, a gray and white cat"></a>
      <div class="row__who">${chip('lost', 'Lost · 2 days')}<h3 class="row__name"><a href="#">Olive</a></h3><p class="row__desc">${OLIVE.desc}</p></div>
      <p class="row__when"><span class="fact">Thu 9:30 pm</span><span class="fact">Bouldin Creek</span></p>
      <div class="row__search">${dial({ size: 64, search: OLIVE, bezel: false, cls: 'only-desk' })}${dial({ size: 48, search: OLIVE, bezel: false, cls: 'only-phone' })}<div><p>Last searched over a day ago</p><p>Nobody is searching now</p></div></div>
      <p class="row__latest body-2"><span>No sightings</span></p>
      <div class="row__act"><a class="btn btn--line btn--sm btn--seen" href="#">${icon('eye', 20)}I've seen Olive</a><a class="link-go" href="#">Help search ${icon('arrow', 18)}</a></div>
    </article>

    <article class="row">
      <a class="row__photo" href="#"><img src="${BEAGLE.photo}" alt="A beagle found on E 12th St"></a>
      <div class="row__who">${chip('found', 'Found · 3 h')}<h3 class="row__name"><a href="#">Beagle</a></h3><p class="row__desc">Male, older, no collar</p></div>
      <p class="row__when"><span class="fact">Today 8:40 am</span><span class="fact">E 12th St at Chicon St</span></p>
      <div class="row__search" style="grid-template-columns:1fr"><div><p>With the person who found him</p><p>Checked against 2 lost reports</p></div></div>
      <p class="row__latest body-2"><span>Nobody has claimed him</span></p>
      <div class="row__act"><a class="btn btn--line btn--sm" href="#">This is my pet</a></div>
    </article>
  </div>
  <p class="homeline">${mark('home', 16)}<span><b>Pepper is home.</b> Found on Dec 14, two days after he was lost in Hyde Park.</span></p>
  <a class="link-go board__more" href="#">All lost and found pets near Austin ${icon('arrow', 18)}</a>
</section>
</div>

<div class="sec-band sec--wash">
<section class="sec" id="how">
  <header class="sec__head">
    <p class="mono">Max's search · today 12:06 pm</p>
    <h2 class="d2">How a search works</h2>
  </header>
  <div class="how">
    ${howChart('desk')}${howChart('phone')}
    <ol class="steps">
      <li class="step"><span class="step__n">1</span><div><h3>The search is a circle of ground</h3><p>A quarter mile around where the pet was last seen, cut into five areas. The owner can widen it to half a mile.</p></div></li>
      <li class="step"><span class="step__n">2</span><div><h3>Each helper gets one area</h3><p>Ask to help and you are given the area that needs it most. It takes 30 to 45 minutes on foot.</p></div></li>
      <li class="step"><span class="step__n">3</span><div><h3>A search fades in 24 hours</h3><p>Green is searched ground. A pet can walk back onto it, so the green fades and the area comes up again.</p></div></li>
      <li class="step"><span class="step__n">4</span><div><h3>A sighting goes on the map</h3><p>The owner gets the place and the time. One person goes to it, not a group.</p></div></li>
    </ol>
    <figure class="screen how__desk">
      <div class="screen__bar"><span class="mono">Mission Control · AUS-2026-0001</span><span class="mono only-desk">The owner's screen on a computer</span></div>
      <div class="screen__crop"><img src="${A}/mission-control.jpg" alt="Mission Control for Max's search: the map with five areas, and the four people who have joined"></div>
      <figcaption>Whoever runs the search sees every area, person and sighting on one screen.</figcaption>
    </figure>
  </div>
</section>
</div>

<div class="sec-band">
<section class="sec" id="alerts">
  <div class="alertbox">
    <div>
      <header class="sec__head">
        <p class="mono">Volunteer</p>
        <h2 class="d2">Get a text when a pet is lost near you</h2>
        <p class="lead">Set an alert area around your home. The text has the photo, the place and one button to help.</p>
      </header>
      <form class="alertform" onsubmit="return false">
        <div class="alertform__row">
          <label class="field"><span>ZIP code</span><input class="input input--mono" value="78756" inputmode="numeric"></label>
          <div class="field"><span>Alert me within</span><div class="seg"><span>1 mi</span><span>3 mi</span><span class="is-on">5 mi</span></div></div>
        </div>
        <button class="btn btn--ink btn--lg">Set my alert area</button>
      </form>
      <p class="btn-note">6 people near Austin get these texts today. A search starts with five areas and one person on each.</p>
    </div>
    <div class="sms" aria-label="The text a volunteer gets">
      <div class="sms__head"><img src="${A}/logo-192.png" alt=""><b>ReunitePets</b><span class="mono">Text · 9:12 am</span></div>
      <div class="sms__body"><img src="${MAX.photo}" alt=""><div><p><b>Max, a golden retriever, is lost 0.7 mi from you.</b> Last seen 9:06 am at W 43rd St and Shoalwood Ave.</p><span class="fact">reunitepets.org/max</span></div></div>
      <div class="sms__foot"><span class="btn btn--line btn--block" aria-hidden="true">I can search an area</span></div>
    </div>
  </div>
</section>
</div>

<div class="pair">
  <div>
    <p class="mono">Before a pet is lost</p>
    <h2 class="d2">Health Book</h2>
    <p>Medications, vaccines and weight in one place. If your pet is ever lost, the saved profile becomes the lost report.</p>
    <div class="record">
      <div class="record__head"><img src="${BISCUIT.photo}" alt=""><div><b>Biscuit</b><span>Miniature poodle, 6 years</span></div><span class="mono">Today</span></div>
      <div class="record__row"><span class="mono">8:00 am</span><span>Apoquel 16 mg</span><span class="given">${icon('check', 16)}Given 8:02</span></div>
      <div class="record__row"><span class="mono">8:00 pm</span><span>Apoquel 16 mg</span><span class="due">Due</span></div>
      <div class="record__row"><span class="mono">Rabies</span><span>Due Mar 3, 2027</span><span></span></div>
      <div class="record__row"><span class="mono">Chip</span><span class="fact">985 141 000 318 204</span><span></span></div>
    </div>
    <div><a class="btn btn--line" href="#">Start a Health Book</a><p class="btn-note">Free, no card.</p></div>
  </div>
  <div>
    <p class="mono">Shelters and rescues</p>
    <h2 class="d2">Shelters near Austin</h2>
    <p>A lost pet is often taken to a shelter. Call each one near you on the first day.</p>
    <div class="record places">
      <div class="record__row"><span><b>Austin Pets Alive!</b><small>1156 W Cesar Chavez St</small></span><span class="fact">1.3 mi</span><a class="btn btn--line btn--sm" href="#">${icon('phone', 18)}Call</a></div>
      <div class="record__row"><span><b>Austin Animal Center</b><small>7201 Levander Loop</small></span><span class="fact">4.1 mi</span><a class="btn btn--line btn--sm" href="#">${icon('phone', 18)}Call</a></div>
      <div class="record__row"><span><b>Austin Humane Society</b><small>124 W Anderson Ln</small></span><span class="fact">5.6 mi</span><a class="btn btn--line btn--sm" href="#">${icon('phone', 18)}Call</a></div>
    </div>
    <div><a class="link-go" href="#">Run a shelter? See the shelter portal ${icon('arrow', 18)}</a><p class="btn-note" style="margin-top:0">Intake, stray holds, medical records and adoptions. What shelters pay: $0.</p></div>
  </div>
</div>
`;

module.exports = () => page({ title: 'ReunitePets: search and rescue for lost pets', current: 'home', body });
