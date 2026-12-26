const k = require('./kit');
const { IMG, I, stamp, avatar, dial, sarama, who } = k;

const sw = (hex, name, role, dark = false, extra = '') => `<div class="sw"><div class="sw__c ${dark ? 'is-dark' : ''}" style="background:${hex}">${extra}</div><p class="sw__n">${name}</p><p class="mono">${hex}</p><p class="fine soft">${role}</p></div>`;
const spec = (label, cls, text, meta) => `<div class="ty"><p class="mono quiet">${label}<br>${meta}</p><p class="${cls}">${text}</p></div>`;
const sec = (n, title, note, inner) => `<section class="sys"><header class="sys__h"><p class="kicker">${n}</p><h2 class="h3">${title}</h2>${note ? `<p class="small soft">${note}</p>` : '<span></span>'}</header><div class="sys__b">${inner}</div></section>`;
const fade = (g, label) => `<figure class="fade">${dial(64, { north: g == null ? {} : { g } }, { dot: true })}<figcaption class="mono">${label}</figcaption></figure>`;

const two = k.mapSVG({
  w: 584, h: 420, scale: 182, cx: k.YOU.x - 0.05, cy: k.YOU.y,
  alt: "Someone's alert circle, one mile round their home, with a lost pet's search circle inside it.",
  labels: [{ text: 'Zilker Park', x: -0.62, y: 0.66 }, { text: 'Lady Bird Lake', x: 1.25, y: 0.86, rot: 4 }, { text: 'S Congress Ave', x: 1.385, y: -0.7, rot: -90 }, { text: 'Bouldin Creek', x: 0.93, y: 0.19, kind: 'area' }],
  alert: { ...k.YOU, r: 1 },
  searches: [{ x: 0, y: 0, areas: k.MAX_AREAS, thin: true }], lost: [{ x: 0, y: 0, small: true }], you: [k.YOU],
  lines: [{ a: [0.03, -0.01], b: [k.YOU.x, k.YOU.y] }],
  tags: [
    { kind: 'place', anchor: 't', x: k.YOU.x, y: k.YOU.y, dy: 12, text: 'Home' },
    { kind: 'place', cls: 'tag--lostpt', anchor: 'r', x: -0.25, y: 0, dx: -8, text: 'Max', time: '0.4 mi' },
    { kind: 'place', x: k.YOU.x + 0.707, y: k.YOU.y + 0.707, text: 'Your alerts, 1 mile' },
  ],
});
const close = k.maxMap({ w: 584, h: 420, scale: 660, names: true, labels: [{ text: 'S Lamar Blvd', x: 0.3, y: 0.2, rot: 68 }, { text: 'Hether St', x: -0.37, y: 0.008 }, { text: 'Garner Ave', x: -0.37, y: 0.108 }, { text: 'Collier St', x: -0.37, y: -0.112 }, { text: 'W Mary St', x: 0.36, y: -0.133 }] });

const petCol = `<a class="pet" href="#">
  <div class="photo on-photo"><img src="${IMG.olive}" alt="" style="object-position:55% 22%">${stamp('lost', 'Lost', '2 days')}</div>
  <div class="pet__body"><h3 class="pet__name">Olive</h3><p class="pet__line">Cream cat with blue eyes. Hyde Park.</p>
  <div class="strip">${dial(32, k.OLIVE_AREAS)}<span>Nobody is out looking. East side searched yesterday <span class="mono">4:10 pm</span>.</span></div></div></a>`;
const petRow = (img, pos, st, name, line, strip) => `<a class="pet" href="#"><div class="photo"><img src="${img}" alt="" style="object-position:${pos}"></div>
  <div class="pet__body"><p class="pet__stamp">${st}</p><h3 class="pet__name">${name}</h3><p class="pet__line">${line}</p><div class="strip">${strip}</div></div></a>`;

const body = `
<div class="wrap sysdoc">
<header class="sys-top">
  <p class="kicker">ReunitePets redesign<span class="sep"></span>The Neighbors direction<span class="sep"></span>Design system</p>
  <h1 class="h1">Home Ground</h1>
  <ol class="sys-rules">
    <li><b>Yellow is the next step.</b> One yellow thing to a screen, and it is what to do next.</li>
    <li><b>Only two things are round:</b> a person and a circle of ground. Everything else has corners of 3 to 8 px.</li>
    <li><b>First names are bold.</b> Times, distances and case numbers are in the mono face.</li>
  </ol>
</header>

${sec('01', 'The two circles', 'The signature. A lost pet has a search circle, cut into areas. A neighbor has an alert circle round home. A pet lost inside your circle is sent to you, and your name goes on the area you take.', `
  <div class="sig">
    <figure>${two}<figcaption class="small soft"><b>Far.</b> Why you were told: the search is inside your alert circle. Dashed is yours, solid is the pet's.</figcaption></figure>
    <figure>${close}<figcaption class="small soft"><b>Close.</b> Who is on which area. A dark name is out now, a light name searched earlier, with the time.</figcaption></figure>
  </div>
  <div class="sig2">
    <div>
      <p class="sys__lab">A search fades over 24 hours</p>
      <div class="fades">${fade(1, 'just now')}${fade(0.75, '6 h ago')}${fade(0.5, '12 h ago')}${fade(0.25, '18 h ago')}${fade(null, '24 h: gone')}</div>
    </div>
    <div>
      <p class="sys__lab">The dial, on every lost pet</p>
      <div class="dials">
        <div class="strip">${dial(40, {})}<span><b>Not searched.</b> Nobody is out looking.</span></div>
        <div class="strip">${dial(40, { south: { now: true } })}<span><b>Being searched.</b> Dashed green.</span></div>
        <div class="strip">${dial(40, { west: { next: true } })}<span><b>Given out next.</b> Heavy edge.</span></div>
        <div class="strip">${dial(40, k.MAX_AREAS)}<span><b>Max at 9:40 am.</b> All four at once.</span></div>
      </div>
    </div>
    <div>
      <p class="sys__lab">Names and places on a map</p>
      <div class="tagrow">
        <span class="tag tag--person tag--out"><span class="i">D</span>Dana</span>
        <span class="tag tag--person"><span class="i">S</span>Sarah <em>8:10</em></span>
        <span class="tag tag--place tag--lostpt">Lost here <em>6:05 am</em></span>
        <span class="tag tag--place tag--seenpt">Seen <em>8:52 am</em></span>
        <span class="tag tag--place">Home</span>
      </div>
    </div>
  </div>`)}

${sec('02', 'Color', 'Navy is ink. Paper is ground. Yellow is spent once a screen. The four status colors mean one thing each, everywhere.', `
  <div class="sws">
    ${sw('#0B1730', 'Midnight navy', 'The bar, text, the strong button', true)}
    ${sw('#36425C', 'Ink 70', 'Secondary text', true)}
    ${sw('#566176', 'Ink 55', 'Quiet text, 5.3 to 1 on paper', true)}
    ${sw('#F5F1E8', 'Paper', 'The page')}
    ${sw('#ECE6D8', 'Paper 2', 'Sunken ground, land on a map')}
    ${sw('#FFFEFA', 'Sheet', 'A card')}
    ${sw('#DAD3C2', 'Line', 'Every hairline')}
    ${sw('#FFD01A', 'Flashlight', 'The next step, and nothing else')}
    ${sw('#D3261C', 'Lost', 'A lost pet, where it was lost', true)}
    ${sw('#0B6FB8', 'Found', 'A found pet', true)}
    ${sw('#0B7A5B', 'Home', 'Home, always with a check. Searched ground.', true, `<span class="sw__check">${I.check}</span>`)}
    ${sw('#C74A06', 'Seen', 'A sighting', true)}
    ${sw('#0A0D14', 'Desk', 'The control room ground', true)}
    ${sw('#11151E', 'Desk panel', 'A panel on the desk', true)}
  </div>`)}

${sec('03', 'Type', 'Three faces the site already ships. Nothing is set under 13 px.', `
  <div class="tys">
    ${spec('Headline', 'h1', 'Two pets are missing in Austin.', 'Bricolage Grotesque 700<br>66/64, phone 36/38')}
    ${spec('Pet name', 'petname', 'Max', 'Bricolage Grotesque 800<br>84/76, phone 44/42')}
    ${spec('Section', 'h2', 'Also in Austin this week', 'Bricolage Grotesque 700<br>40/44, phone 26/30')}
    ${spec('Card title', 'h3', 'Who is looking', 'Bricolage Grotesque 700<br>22/28, phone 20/26')}
    ${spec('Lead', 'lead', 'Report a lost pet and neighbors nearby get a text with its photo. Each helper is given one area to search.', 'Instrument Sans 400<br>19/30, phone 17/26')}
    ${spec('Body', '', '<b>Dana</b> is searching the south side. <b>Sarah</b> searched the east side.', 'Instrument Sans 400, names 700<br>16/24')}
    ${spec('Small', 'small soft', 'You get one area, about 45 minutes. Next is the west side.', 'Instrument Sans 400<br>14/20')}
    ${spec('Floor', 'fine quiet', 'A text for each pet lost inside your circle. Reply STOP to end them.', 'Instrument Sans 400<br>13/18')}
    ${spec('Figures', 'mono', '6:05 am &nbsp; 0.4 mi &nbsp; 500 to 1,300 ft &nbsp; AUS-2026-0001', 'JetBrains Mono 500<br>13/18')}
  </div>`)}

${sec('04', 'Buttons, inputs, stamps', 'Corners 6 px, edges 1.5 px ink. Heights 52 px on a phone, 48 px on a computer, never under 44.', `
  <div class="ctl">
    <div class="ctl__col">
      <p class="sys__lab">Buttons</p>
      <a class="btn btn--go">I can search an area</a>
      <a class="btn btn--ink">Help look for Max</a>
      <a class="btn btn--line">${I.share}Share</a>
      <a class="btn btn--line btn--seen">${I.eye}I've seen Max</a>
      <div style="display:flex;gap:8px"><a class="btn btn--line btn--sm">Reply</a><button class="btn" disabled>Sent</button></div>
      <p class="fine soft">Yellow: the next step. Navy: the strong second. Outline: the rest. The orange eye marks a sighting.</p>
    </div>
    <div class="ctl__col">
      <p class="sys__lab">Inputs</p>
      <label class="field"><span class="field__label">Street or ZIP</span><input class="input" value="78704"><span class="field__hint">Your circle is drawn round this spot.</span></label>
      <label class="field"><span class="field__label">Mobile number</span><input class="input is-focus" value="(512) 555-01"></label>
      <label class="field"><span class="field__label">Mobile number</span><input class="input is-error" value="(512) 555"><span class="field__error">That number is 3 digits short.</span></label>
      <div class="field"><span class="field__label">How far from home</span><div class="seg"><button type="button">Half a mile</button><button type="button" aria-pressed="true">1 mile</button><button type="button">2 miles</button></div></div>
    </div>
    <div class="ctl__col">
      <p class="sys__lab">Status stamps</p>
      <div class="stamps">${stamp('lost', 'Lost', '3 h 35 min')}${stamp('found', 'Found', 'Fri 5:40 pm')}${stamp('home', 'Home', 'Wed')}${stamp('seen', 'Seen', '8:52 am')}</div>
      <p class="fine soft">A stamp is the status and its time. Never a status without its age.</p>
      <p class="sys__lab" style="margin-top:20px">Filter chips</p>
      <div class="stamps"><button class="chip" aria-pressed="true">All</button><button class="chip">Dogs</button><button class="chip">Cats</button><button class="chip">Other</button></div>
      <p class="sys__lab" style="margin-top:20px">Sarama</p>
      ${sarama('First look around your own home: your yard, under your porch or deck, your shed and your garage.')}
      <p class="fine soft">36 px, one line, under a card's own heading, only where she says something the card does not.</p>
    </div>
  </div>`)}

${sec('05', 'People', 'The roll says who is on a search, by first name. A dark disc is out now.', `
  <div class="ppl">
    <div class="card card__pad"><h3 class="h3">Who is looking</h3><ul class="roll">${who('Dana', 'Searching the south side', '9:12 am', true)}${who('Jo', 'Joined. No area yet.', '9:31 am')}${who('Sarah', 'Searched the east side, all of it', '8:10 am')}</ul></div>
    <div><p class="sys__lab">What happened</p><ol class="log">
      <li><time class="mono">9:12 am</time><div class="what"><b>Dana</b> started on the south side.</div></li>
      <li><time class="mono">8:52 am</time><div class="what"><span class="dot dot--seen"></span> <b>Seen</b> at Bluebonnet Ln and Garner Ave.</div></li>
      <li><time class="mono">6:05 am</time><div class="what"><span class="dot dot--lost"></span> <b>Lost.</b> Max got out of the yard.</div></li>
    </ol></div>
  </div>`)}

${sec('06', 'A pet card', 'Photo first, no box. A column on a computer, a row on a phone. A lost pet always carries the dial.', `
  <div class="cards">
    <div class="cards__col">${petCol}</div>
    <div class="cards__rows as-phone"><div class="pets">
      ${petRow(IMG.max, '62% 30%', stamp('lost', 'Lost', '3 h 35 min'), 'Max', 'Golden retriever, purple harness. Zilker, <span class="mono">0.4 mi</span> from you.', `${dial(32, k.MAX_AREAS)}<span><b>Dana</b> and <b>Mike</b> are out.</span>`)}
      ${petRow(IMG.poodle, '50% 35%', stamp('found', 'Found', 'Fri 5:40 pm'), 'Small apricot poodle', 'No collar. S Congress Ave and Oltorf St.', `${avatar('Luis')}<span><b>Luis</b> is keeping him at home.</span>`)}
      ${petRow(IMG.daisy, '38% 60%', stamp('home', 'Home', 'Wed'), 'Daisy', 'Yellow Labrador. Home after 2 days.', `${avatar('Sarah')}<span><b>Sarah</b> saw her from the sidewalk.</span>`)}
    </div></div>
  </div>`)}

${sec('07', 'A page header', 'Place and time first, then one sentence that says what is true here now. Subtabs sit under the bar.', `
  <div class="heads">
    <div class="head">
      <p class="dateline"><b>Austin, Texas</b><span class="sep"></span>Sat, Dec 26<a href="#">Change town</a></p>
      <p class="h1 h1--spec">Two pets are missing in Austin.</p>
    </div>
    <div class="head">
      <p class="dateline"><b>Volunteer</b><span class="sep"></span>Austin Rescue Force<a href="#">Change</a></p>
      <p class="h1 h1--spec">No pets are reported missing near you.</p>
      <nav class="subtabs"><a aria-current="page">Now</a><a>Needs</a><a>Discussion</a></nav>
    </div>
  </div>`)}

${sec('08', 'The top bar and the tab bar', 'One of each, the same on every route for every person. Nothing in them is yellow. Only the last slot of the top bar knows who you are.', `
  <div class="chrome">
    <p class="sys__lab">Computer, signed out</p>
    <div class="spec-bar">${k.bar({ at: 'nearby' })}</div>
    <p class="sys__lab" style="margin-top:20px">Computer, a member</p>
    <div class="spec-bar">${k.bar({ at: 'nearby', member: 'Priya' })}</div>
    <div class="chrome__phone">
      <div><p class="sys__lab">Phone, top</p><div class="spec-bar spec-bar--phone">${k.bar({})}</div></div>
      <div><p class="sys__lab">Phone, tab bar</p><div class="spec-tabs">${k.tabs({ at: 'nearby' })}</div></div>
      <div><p class="sys__lab">Account menu (a member)</p><div class="card menu"><p class="menu__me">${avatar('Priya', 'avatar--out')}<span><b>Priya</b><br><span class="fine quiet">Bouldin Creek, Austin</span></span></p><a>My searches</a><a>Messages</a><a>Alert circle</a><a>My pets</a><a>My shelter</a><a>The Hub</a><a>Account</a><a>Sign out</a></div></div>
    </div>
  </div>`)}

${sec('09', 'Empty states', 'A quiet town is the usual case. Say what is true, then the one thing to do. No zeros in boxes.', `
  <div class="empties">
    <div class="empty"><img src="${IMG.sarama}" alt=""><div><p class="empty__t">No pets are reported missing in Lockhart.</p><p class="soft">The nearest search is Max, in Austin, <span class="mono">29 mi</span> away.</p><a class="link tap" href="#">See Max</a></div></div>
    <div class="empty"><span class="ring ring--xl"></span><div><p class="empty__t">Nobody within a mile has alerts on yet.</p><p class="soft">You would be the first on your street.</p><a class="link tap" href="#">Set my alert circle</a></div></div>
  </div>`)}

${sec('10', 'One family', 'The same circle and the same names on the light public page, the light phone search and the dark desk. Round corners and the mascot stay off the desk.', `
  <div class="fam">
    <figure><div class="fam__img fam__img--phone"><img src="art/pet-phone.png" alt="A pet's page on a phone"></div><figcaption class="small soft"><b>A pet's page.</b> Paper, photo first.</figcaption></figure>
    <figure><div class="fam__img fam__img--phone"><img src="art/search-phone.png" alt="The helper's search screen on a phone"></div><figcaption class="small soft"><b>The search, on a phone.</b> Light.</figcaption></figure>
    <figure><div class="fam__img"><img src="art/desk.png" alt="The desk on a computer"></div><figcaption class="small soft"><b>The desk.</b> A control room: near-black, hairlines, corners of 3 px.</figcaption></figure>
  </div>`)}
</div>
`;

module.exports = `${k.head('Design system · Home Ground · ReunitePets')}
<body class="sysbody">
${body}
</body></html>`;
