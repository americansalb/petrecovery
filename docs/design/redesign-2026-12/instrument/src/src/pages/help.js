'use strict';
const { A, icon, mark, chip, page, dial } = require('../parts');
const { townChart } = require('../chart');
const { MAX, OLIVE, BEAGLE, PEPPER, LUNA, YOU } = require('../data');

/** The volunteer's own chart: where they are, their alert area, and what is open inside it. */
function areaChart({ active, id }) {
  const c = townChart({
    id, W: 390, H: 286, cx: 0.05, cy: 1.14, s: 36, districts: active ? [] : ['DOWNTOWN'], shields: [], water: [], grat: true, scale: 1,
    ring: { at: YOU.at, mi: 5, label: '5 MI', labelAt: 118, dx: -8, dy: -2, anchor: 'end' },
    you: { at: YOU.at },
    searches: active ? [{ at: MAX.at, search: MAX, r: 13 }, { at: OLIVE.at, search: OLIVE, r: 13 }] : [],
    found: active ? [{ at: BEAGLE.at }] : [],
    leaders: active ? [{ from: YOU.at, to: OLIVE.at, dash: true }] : [],
  });
  const tags = active
    ? `<span class="tag tag--plain" style="${c.at(YOU.at)};transform:translate(12px,-50%)">You</span>
       <a class="callout callout--l callout--sm" style="${c.at(MAX.at)}" href="pet.html"><span><b>Max</b><span>0.7 mi</span></span></a>
       <a class="callout callout--r callout--sm" style="${c.at(OLIVE.at)}" href="#"><span><b>Olive</b><span>4.9 mi</span></span></a>`
    : `<span class="tag tag--plain" style="${c.at(YOU.at)};transform:translate(12px,-50%)">You</span>`;
  return `<figure class="chart" style="aspect-ratio:${c.W}/${c.H}">${c.svg}${tags}</figure>`;
}

const sarama = (line) => `<div class="sarama"><img src="${A}/sarama-480.png" width="40" height="40" alt="Sarama, the search dog"><p>${line}</p></div>`;

const active = `
<div class="split"><div class="split__a">
<header class="phead">
  <p class="locator"><span class="mono">Within 5 mi of 78756</span><a href="#">Change</a></p>
  <h1 class="d2">2 pets are missing near you</h1>
</header>
<div class="phead__chart">${areaChart({ active: true, id: 'ha' })}</div>
</div><div class="split__b">

<section class="jobs" aria-label="Searches near you">
  <article class="job job--first">
    <div class="job__top">
      <a class="job__photo" href="pet.html"><img src="${MAX.photo}" alt="Max, a golden retriever"></a>
      <div class="job__who">${chip('lost', 'Lost · 3 hours')}<h2 class="job__name"><a href="pet.html">Max</a></h2><p>${MAX.desc}</p><p class="fact">0.7 mi from you · Rosedale</p></div>
    </div>
    <div class="job__state">${dial({ size: 56, search: MAX, bezel: false })}<div><p><b>2 of 5</b> areas searched in the last 12 hours.</p><p class="t-seen">${mark('seen', 14)} Seen 11:54 am on Ramsey Ave</p></div></div>
    ${sarama('Max runs when chased. If you see him, do not call out. Crouch sideways, toss food if you have some, and call Avery.')}
    <a class="btn btn--next btn--lg btn--block" href="#">I can search an area</a>
    <p class="btn-note">You get the south side. About 45 minutes on foot.</p>
    <div class="job__more"><a class="btn btn--line btn--seen" href="#">${icon('eye', 20)}I've seen Max</a><a class="btn btn--line" href="#">${icon('share', 20)}Share</a></div>
  </article>

  <article class="job">
    <div class="job__top">
      <a class="job__photo" href="#"><img src="${OLIVE.photo}" alt="Olive, a gray and white cat"></a>
      <div class="job__who">${chip('lost', 'Lost · 2 days')}<h2 class="job__name"><a href="#">Olive</a></h2><p>${OLIVE.desc}</p><p class="fact">4.9 mi from you · Bouldin Creek</p></div>
    </div>
    <div class="job__state">${dial({ size: 56, search: OLIVE, bezel: false })}<div><p>Last searched over a day ago.</p><p class="body-2">Nobody is searching now.</p></div></div>
    <a class="btn btn--line btn--block" href="#">See Olive's search</a>
  </article>
</section>

<section class="sec sec--rule">
  <h2 class="d3">From home</h2>
  <ul class="rows">
    <li><a class="rowlink" href="#"><span class="rowlink__t">Share Max's flyer</span><span class="rowlink__s">Post it to your neighborhood group.</span><span class="mono">2 min</span>${icon('chev', 20)}</a></li>
    <li><a class="rowlink" href="#"><span class="rowlink__t">Call a shelter for Olive</span><span class="rowlink__s">Ask if a gray and white cat came in since Thursday.</span><span class="mono">5 min</span>${icon('chev', 20)}</a></li>
  </ul>
</section>

<section class="sec sec--rule sec--wash">
  <h2 class="d3">Get a text for the next one</h2>
  <p class="body-2 gap-1">A pet reported missing within 5 miles of 78756 is sent to your phone with its photo and the place.</p>
  <a class="btn btn--ink btn--block gap-3" href="help-quiet.html">Set my alert area</a>
</section>
</div></div>
`;

const quiet = `
<div class="split"><div class="split__a">
<header class="phead">
  <p class="locator"><span class="mono">Within 5 mi of 78756</span><a href="#">Change</a></p>
  <h1 class="d2">No pets are reported missing near you</h1>
</header>
<div class="phead__chart">${areaChart({ active: false, id: 'hq' })}<p class="chart__cap"><span class="mono">Checked 12:06 pm</span><span class="mono"><b>0</b> lost</span><span class="mono"><b>0</b> found</span></p></div>
</div><div class="split__b">

<section class="sec">
  <a class="btn btn--next btn--lg btn--block" href="#">Text me when a pet is lost here</a>
  <p class="btn-note">6 people near Austin get these texts. A search starts with five areas and one person on each.</p>
  <div class="sms gap-4" aria-label="The text a volunteer gets">
    <div class="sms__head"><img src="${A}/logo-192.png" alt=""><b>ReunitePets</b><span class="mono">What the text looks like</span></div>
    <div class="sms__body"><img src="${MAX.photo}" alt=""><div><p><b>Max, a golden retriever, is lost 0.7 mi from you.</b> Last seen 9:06 am at W 43rd St and Shoalwood Ave.</p><span class="fact">reunitepets.org/max</span></div></div>
  </div>
</section>

<section class="sec sec--rule">
  <h2 class="d3">What you can do today</h2>
  ${sarama('If you see a loose pet, do not chase it. Take a photo from where you stand and post it with the place.')}
  <ul class="rows gap-2">
    <li><a class="rowlink" href="#"><span class="rowlink__t">Before you go out</span><span class="rowlink__s">How to search an area, and what to do when you see the pet.</span><span class="mono">5 min</span>${icon('chev', 20)}</a></li>
    <li><a class="rowlink rowlink--img" href="#"><img src="${LUNA.photo}" alt=""><span class="rowlink__t">Share Luna's flyer</span><span class="rowlink__s">A husky missing in Round Rock, 17 mi from you. Her search needs people who live there.</span><span class="mono">2 min</span>${icon('chev', 20)}</a></li>
    <li><a class="rowlink" href="#"><span class="rowlink__t">Post a pet you found</span><span class="rowlink__s">A photo and the place. It is checked against lost reports nearby.</span><span class="mono">2 min</span>${icon('chev', 20)}</a></li>
    <li><a class="rowlink" href="#"><span class="rowlink__t">Bring a neighbor</span><span class="rowlink__s">Send the link to someone on your street.</span><span class="mono">1 min</span>${icon('chev', 20)}</a></li>
  </ul>
</section>

<section class="sec sec--rule sec--wash">
  <p class="mono">Austin Rescue Force</p>
  <h2 class="d3 gap-1">Searches in your town</h2>
  <ul class="rows gap-2">
    <li><a class="rowlink rowlink--img" href="#"><img src="${PEPPER.photo}" alt=""><span class="rowlink__t">Pepper is home ${mark('home', 16)}</span><span class="rowlink__s">Lost in Hyde Park on Dec 12. Found two days later, 4 houses from home.</span><span class="mono">Dec 14</span>${icon('chev', 20)}</a></li>
    <li><a class="rowlink" href="#"><span class="rowlink__t">Discussion</span><span class="rowlink__s">6 members. Nobody has posted yet.</span><span class="mono"></span>${icon('chev', 20)}</a></li>
  </ul>
</section>
</div></div>
`;

module.exports = () => ({
  'help-active': page({ title: 'Volunteer: 2 pets are missing near you', current: 'volunteer', body: active }),
  'help-quiet': page({ title: 'Volunteer: no pets are reported missing near you', current: 'volunteer', body: quiet }),
});
