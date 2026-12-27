'use strict';
const M = require('../lib/map');
const { A, I, chip, bar, tabs, pet, sarama, BISCUIT, MISO } = require('../lib/parts');
const S = require('../lib/scenes');

/* A phone-wide specimen is shown in a frame of its own, so it is laid out exactly as on a phone. */
const shell = (inner) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="verbs.css"><style>body{padding-bottom:0;background:#fff;overflow:hidden}.bar,.tabs{position:relative}</style></head><body>${inner}</body></html>`;
const frame = (inner, w, h) => `<iframe class="sys__frame" title="specimen" width="${w}" height="${h}" style="width:${w}px;height:${h}px" srcdoc="${shell(inner).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`;

const one = (key, state) => { const a = { mid: { state: 'none' }, n: { state: 'none' }, e: { state: 'none' }, s: { state: 'none' }, w: { state: 'none' } }; a[key] = state; return a; };
const mini = (areas) => M.dial({ size: 26, areas, letters: false, bg: false, lost: false });

const switchPhone = `
<div class="where"><span>Search and rescue for lost pets</span><a class="where__place" href="#">${I.pin}Austin, Texas<u>Change</u></a></div>
<a class="verb verb--next" href="#"><h2 class="verb__say">I lost a pet ${I.go}</h2><p class="verb__then">7 short screens, no account. You get a flyer and a search your neighbors can join.</p></a>
<a class="verb" href="#"><h2 class="verb__say">I found a pet ${I.go}</h2><p class="verb__then">Add a photo and the place. You are shown lost pets nearby that match.</p></a>
<a class="verb" href="#"><h2 class="verb__say">I want to help ${I.go}</h2><p class="verb__then"><b><i class="dot"></i>2 pets are missing near Austin right now.</b> One area to search, about 45 minutes.</p></a>`;
const switchQuiet = `
<a class="verb" href="#"><h2 class="verb__say">I want to help ${I.go}</h2><p class="verb__then"><b>Nothing is missing near Austin right now.</b> Get a text when a pet is lost near you.</p></a>
<a class="verb verb--next" href="#"><h2 class="verb__say">I lost a pet ${I.go}</h2><p class="verb__then"><b>Biscuit's search is open.</b> Seen 12 min ago on W Annie St. Go to the search.</p></a>`;

const sw = (hex, name, role, extra = '') => `<div class="sw"><i style="background:${hex};${extra}"></i><b>${name}</b><code>${hex}</code><span>${role}</span></div>`;
const type = (sample, style, spec) => `<div class="type"><div style="${style}">${sample}</div><div class="sys__spec">${spec}</div></div>`;

const fieldAreas = { ...BISCUIT, e: { state: 'busy' } };

const body = `
<main class="sys">
  <header class="sys__top">
    <div><span class="sys__kick">ReunitePets design system, one sheet</span><h1>Three verbs</h1></div>
    <p><b>I lost a pet. I found a pet. I want to help.</b> Those three sentences are the first screen, the bar and the tab bar. One tap later a person has a short list of what to do now. There is one yellow thing on a screen, and it is the next step.</p>
  </header>

  <section class="sys__sec sys__sec--sheet">
    <div class="sys__name"><b>The verb row</b><span>Signature, part one. A sentence a person can say, a line of what happens next, an arrow.</span></div>
    <div>
      <div class="sys__row">
        <div class="sys__item">${frame(switchPhone, 390, 452)}<span class="sys__cap"><b>The switchboard.</b> The top row is the one yellow thing on the home page. The third row carries what is true in this town right now.</span></div>
        <div class="sys__item">${frame(switchQuiet, 390, 292)}<span class="sys__cap"><b>The line under the sentence changes with the facts.</b> A town with nothing missing, and an owner whose search is open. The sentence never changes.</span>
          <div style="margin-top:28px;width:520px;border:1px solid var(--line-2)"><a class="verb verb--next" href="#" style="padding:26px 32px 28px;border:0"><h2 class="verb__say" style="font-size:64px;line-height:64px">I lost a pet ${I.go}</h2></a></div>
          <span class="sys__cap"><b>On a computer</b> the sentence is set at 80 px and the three rows fill the left half of the first screen.</span>
        </div>
      </div>
    </div>
  </section>

  <section class="sys__sec">
    <div class="sys__name"><b>The circle of ground</b><span>Signature, part two. The search itself, drawn the same way at every size.</span></div>
    <div>
      <div class="sys__row" style="align-items:center;gap:56px">
        <div class="sys__item">${M.dial({ size: 232, areas: BISCUIT, sight: { far: 0.56, brg: 290 } })}</div>
        <div class="sys__item">
          <div class="sys__sub">What an area can be</div>
          <div class="fade">${[['none', 'Not searched', { state: 'none' }], ['next', 'Given out next', { state: 'next' }], ['busy', 'Being searched', { state: 'busy' }], ['done', 'Searched', { state: 'done', strength: 1 }]].map(([, t, st]) => `<div>${M.dial({ size: 92, areas: one('e', st), letters: false, lost: false })}<span>${t}</span></div>`).join('')}<div>${M.dial({ size: 92, areas: {}, letters: false, lost: false, sight: { far: 0.6, brg: 90 } })}<span>Round a sighting</span></div></div>
          <div class="sys__sub">A search fades over 24 hours</div>
          <div class="fade">${[[1, 'just now'], [0.72, '6 h ago'], [0.46, '12 h ago'], [0.22, '18 h ago'], [0, '24 h ago']].map(([k, t]) => `<div>${M.dial({ size: 92, areas: one('s', k ? { state: 'done', strength: k } : { state: 'none' }), letters: false })}<span>${t}</span></div>`).join('')}</div>
          <span class="sys__cap" style="max-width:62ch">A pet can walk back onto searched ground, so green does not stay. A short or partial search starts fainter. The age is always written beside it. The strength is drawn, never shown as a number.</span>
        </div>
      </div>
      <div class="sys__row" style="align-items:flex-end">
        <div class="sys__item"><div class="pictos"><div>${M.picto('home', 48)}Home</div><div>${M.picto('lost', 48)}Lost a pet</div><div>${M.picto('found', 48)}Found a pet</div><div>${M.picto('help', 48)}Help</div></div><span class="sys__cap"><b>Pictograms cut from the dial:</b> a point in a circle, a found pet in a circle, one area of a circle.</span></div>
        <div class="sys__item"><div class="marks">
          <span><svg width="40" height="40" viewBox="0 0 40 40">${M.lostDot([20, 20])}</svg>Where the pet was lost</span>
          <span><svg width="40" height="40" viewBox="0 0 40 40">${M.foundDot([20, 20], 'paper', 9)}</svg>A found pet</span>
          <span><svg width="56" height="56" viewBox="0 0 56 56">${M.seenDot([28, 28], 'paper', 22)}</svg>A sighting</span>
          <span><svg width="44" height="44" viewBox="0 0 44 44">${S.searchMark([22, 22], BISCUIT)}</svg>A search, on the town map</span>
        </div><span class="sys__cap"><b>Marks on a map.</b> Each has its own shape as well as its own color.</span></div>
      </div>
    </div>
  </section>

  <section class="sys__sec sys__sec--sheet">
    <div class="sys__name"><b>Type</b><span>Three faces the site already ships and hosts itself. Nothing under 13 px.</span></div>
    <div>
      ${type('I want to help', 'font:800 80px/80px var(--f-say);letter-spacing:-.045em', 'Verb, computer<br>Bricolage Grotesque 800, 80/80, -0.045em')}
      ${type('I found a pet', 'font:800 44px/46px var(--f-say);letter-spacing:-.04em', 'Verb, phone<br>Bricolage Grotesque 800, 44/46, -0.04em')}
      ${type('Needs you now', 'font:800 34px/36px var(--f-say);letter-spacing:-.035em', 'Page title, pet name<br>Bricolage Grotesque 800, 34/36 (56/58 computer)')}
      ${type('The search', 'font:800 26px/28px var(--f-say);letter-spacing:-.03em', 'Section title<br>Bricolage Grotesque 800, 26/28')}
      ${type('2 of 5 areas searched', 'font:700 18px/24px var(--f-text)', 'Heading<br>Instrument Sans 700, 18/24')}
      ${type('A helper is given the area that needs it most. Several people can search one area.', 'font:400 16px/24px var(--f-text);color:var(--ink-2);max-width:44ch', 'Body<br>Instrument Sans 400, 16/24')}
      ${type('Searched 54 min ago by Mike. 35 min, all of it.', 'font:400 15px/21px var(--f-text);color:var(--ink-2)', 'Small<br>Instrument Sans 400, 15/21')}
      ${type('NEAR 78704, AUSTIN', 'font:600 13px/16px var(--f-text);letter-spacing:.06em;color:var(--ink-3)', 'Label, the smallest text<br>Instrument Sans 600, 13/16, +0.06em, caps')}
      ${type('2 h 24 min &nbsp; 0.6 mi &nbsp; 9:52 am &nbsp; AUS-2026-0214 &nbsp; 30.2493 N', 'font:500 13px/18px var(--f-data);word-spacing:-.3em', 'Figures: times, distances, case numbers<br>JetBrains Mono 500, 13/18')}
    </div>
  </section>

  <section class="sys__sec">
    <div class="sys__name"><b>Color</b><span>Each color means one thing. Yellow is the next step and nothing else: no yellow in the bar, no yellow tint, no yellow icon.</span></div>
    <div>
      <div class="sys__sub">The identity</div>
      <div class="swatches">${sw('#0B1528', 'Midnight', 'The bar, the footer, ink')}${sw('#FFC72C', 'Flash', 'The next step. One on a screen.')}${sw('#F0B400', 'Flash, pressed', 'The same button, held')}${sw('#F6F4EE', 'Paper', 'The page')}${sw('#FFFFFF', 'Sheet', 'A row, a card, a sheet')}${sw('#EEEBE2', 'Wash', "An inset, Sarama's line")}</div>
      <div class="sys__sub">Text and lines</div>
      <div class="swatches">${sw('#0B1528', 'Ink', 'Text. 18:1 on a sheet')}${sw('#36425A', 'Ink 2', 'Secondary text. 9.9:1')}${sw('#5A657C', 'Ink 3', 'Labels, captions. 5.9:1')}${sw('#DDD9CD', 'Line', 'Every hairline')}${sw('#8C887B', 'Line 2', 'The edge of a control. 3.5:1')}</div>
      <div class="sys__sub">One meaning each</div>
      <div class="swatches">${sw('#D7261E', 'Lost', 'A lost pet, where it was lost')}${sw('#1B63D6', 'Found', 'A found pet')}${sw('#0B7D55', 'Home', 'Home. Always with a check mark')}${sw('#C2470A', 'Seen', 'A sighting (dot: #E8590C)')}${sw('#0C6F68', 'On it', 'A person searching now')}${sw('#2E9B75', 'Searched', 'Searched ground. Fades over 24 h', 'background:linear-gradient(90deg,#2E9B75,rgba(46,155,117,.12))')}</div>
      <div class="sys__sub">The desk, the control room</div>
      <div class="swatches">${sw('#07090C', 'Ground', 'Behind everything')}${sw('#0D1014', 'Surface', 'A panel')}${sw('#161A20', 'Raised', 'A control, a figure')}${sw('#E9EDF2', 'Ink', 'Text, a step lighter')}${sw('#8D98A6', 'Muted', 'Labels')}${sw('#2DD4BF', 'On it', 'The same meanings, lifted for the dark: lost #EF4444, seen #FB923C, home #34D399')}</div>
    </div>
  </section>

  <section class="sys__sec sys__sec--sheet">
    <div class="sys__name"><b>Buttons and inputs</b><span>One filled button, and it is yellow. Everything else is an outline or a link. 52 px tall, 44 px at the least.</span></div>
    <div>
      <div class="sys__row" style="align-items:center">
        <div class="sys__item"><a class="btn btn--next btn--split" href="#" style="width:300px">I can search an area ${I.arrow}</a><span class="sys__cap">The next step</span></div>
        <div class="sys__item"><a class="btn btn--next" href="#" style="width:200px;background:var(--flash-press);border-color:var(--flash-press)">Text me</a><span class="sys__cap">Pressed</span></div>
        <div class="sys__item"><a class="btn" href="#">${I.eye}I've seen Biscuit</a><span class="sys__cap">A sighting: the eye is orange</span></div>
        <div class="sys__item"><a class="btn" href="#">Start a profile</a><span class="sys__cap">Second</span></div>
        <div class="sys__item"><a class="btn btn--quiet" href="#">${I.share}Share</a><span class="sys__cap">Quiet</span></div>
        <div class="sys__item"><a class="link" href="#">I can't right now</a><span class="sys__cap">A link, 44 px tall</span></div>
      </div>
      <div class="sys__row">
        <div class="sys__item" style="width:300px"><label class="field"><span class="field__label">Mobile number</span><span class="field__box is-empty">(512) 555-0100</span><span class="field__hint">One text for each pet lost inside your circle.</span></label></div>
        <div class="sys__item" style="width:300px"><label class="field"><span class="field__label">Mobile number</span><span class="field__box is-focus">(512) 555-0117</span><span class="field__hint">The box you are in has a navy edge and ring.</span></label></div>
        <div class="sys__item" style="width:300px"><div class="field"><span class="field__label">How far from you</span><div class="seg"><span>1 mile</span><span class="is-on">2 miles</span><span>5 miles</span></div><span class="field__hint">A choice of a few: the chosen one is navy.</span></div></div>
      </div>
    </div>
  </section>

  <section class="sys__sec">
    <div class="sys__name"><b>Status</b><span>A word on its color, with its own mark. The time beside it is always there.</span></div>
    <div>
      <div class="sys__row" style="align-items:center">
        <div class="marks"><span>${chip('lost', 'Lost')}<span class="since">2 h 24 min</span></span><span>${chip('found', 'Found')}<span class="since">yesterday 5:40 pm</span></span><span>${chip('home', 'Home')}<span class="since">Tuesday, after 2 days</span></span><span>${chip('seen', 'Seen')}<span class="since">12 min ago</span></span><span>${chip('on', 'Searching')}<span class="since">since 9:41 am</span></span></div>
      </div>
      <div class="sys__row" style="align-items:center">
        <div class="marks"><span class="mtag">Lost here 7:40 am</span><span class="mtag mtag--seen">Seen 9:52 am</span><span class="mtag mtag--on">Priya</span><span class="mtag mface"><img src="${A}/cat-1.jpg" alt=""><b>Miso</b><i>13 h</i></span>
        <span class="mtag mcard"><img src="${A}/dog-retriever-golden.jpg" alt=""><span><span class="mcard__k">${chip('lost', 'Lost')}<i>2 h 24 min</i></span><b>Biscuit <u>golden retriever</u></b><em>1 person searching. <s>Seen 12 min ago.</s></em></span></span></div>
      </div>
      <span class="sys__cap">Tags on a map: a place, a sighting, a person, a pet on a phone, a pet on a computer.</span>
    </div>
  </section>

  <section class="sys__sec sys__sec--sheet">
    <div class="sys__name"><b>A pet in a list</b><span>Photo, status and time, name, place, and where its search stands.</span></div>
    <div class="sys__row">
      <div class="sys__item" style="width:400px">
        ${pet({ photo: 'dog-retriever-golden.jpg', status: 'Lost', since: '2 h 24 min', far: '0.6 mi', name: 'Biscuit', what: 'golden retriever', where: 'S 3rd St and W Mary St, Bouldin Creek', state: `${mini(BISCUIT)}<span>1 person searching. <em>Seen 12 min ago.</em></span>` })}
        ${pet({ photo: 'dog-husky.jpg', kind: 'found', status: 'Found', since: 'yesterday 5:40 pm', far: '2.9 mi', name: 'Husky', what: 'black and white, no collar', where: 'Boggy Creek Greenbelt, East Austin. Luis has him.' })}
        ${pet({ photo: 'cat-4.jpg', kind: 'home', status: 'Home', since: 'Tuesday', far: '1.1 mi', name: 'Pepper', what: 'tabby and white cat', where: 'Missing 2 days. Found on Chicon St.', state: '<span>3 neighbors searched 6 areas.</span>' })}
      </div>
      <div class="sys__item" style="width:390px">
        <div class="card"><div class="empty">${M.dial({ size: 72, areas: {}, letters: false, lost: false })}<p class="empty__h" style="margin-top:8px">Nothing is missing near Austin</p><p class="empty__p">The last one, Pepper, went home on Tuesday.</p><a class="btn btn--wide" href="#" style="margin-top:10px">${I.bell}Text me when a pet is lost near me</a></div></div>
        <span class="sys__cap"><b>An empty state</b> says the fact, then offers the one thing worth doing. No drawing of a sad animal, no zeros in boxes.</span>
      </div>
    </div>
  </section>

  <section class="sys__sec">
    <div class="sys__name"><b>Page header</b><span>Where and when in small caps, the title, one line at most.</span></div>
    <div class="sys__row">
      <div class="sys__item">${frame(`<header class="head"><div class="head__ctx"><span class="label">${I.pin.replace('width="24" height="24"', 'width="16" height="16"')}Near 78704, Austin</span><a href="#">Change</a></div><h1 class="head__h">2 pets are missing near you</h1></header>`, 390, 150)}<span class="sys__cap">Phone</span></div>
      <div class="sys__item" style="width:640px;border:1px solid var(--line-2)"><header class="head" style="border-bottom:0"><div class="head__ctx"><span class="label">${I.pin.replace('width="24" height="24"', 'width="16" height="16"')}Near 78704, Austin</span><a href="#">Change</a></div><h1 class="head__h">2 pets are missing near you</h1></header></div>
    </div>
  </section>

  <section class="sys__sec sys__sec--sheet">
    <div class="sys__name"><b>The bar and the tab bar</b><span>The same for every person on every route. No yellow in either. Only the account slot differs for a member.</span></div>
    <div>
      <div class="sys__item" style="border:1px solid var(--line-2)">${bar({ here: 'help' })}</div>
      <span class="sys__cap">Computer, signed out, on Help. The three links never change.</span>
      <div class="sys__item" style="border:1px solid var(--line-2);margin-top:24px">${bar({ here: '', member: 'Sam' })}</div>
      <span class="sys__cap">Computer, a member. The account menu holds: My searches, My pets (the Health Book), Messages, My circle and texts, Settings, Sign out.</span>
      <div class="sys__row" style="margin-top:28px">
        <div class="sys__item">${frame(bar({ here: 'help' }), 390, 56)}<span class="sys__cap">Phone, the bar</span></div>
        <div class="sys__item">${frame(tabs({ here: 'help' }), 390, 64)}<span class="sys__cap">Phone, the tab bar: Home, Lost a pet, Found a pet, Help</span></div>
      </div>
    </div>
  </section>

  <section class="sys__sec">
    <div class="sys__name"><b>One family</b><span>The same search in three finishes: the public page, the phone search screen, the desk.</span></div>
    <div class="fam">
      <div class="fam__p">
        <div class="job__photo"><img src="${A}/dog-retriever-golden.jpg" alt="" style="height:150px"><span class="on-photo">${chip('lost', 'Lost')}<span class="since">2 h 24 min</span></span></div>
        <div class="fam__b">
          <div class="fam__h">Biscuit</div>
          <div class="state">${M.dial({ size: 76, areas: BISCUIT, letters: false, sight: { far: 0.56, brg: 290 } })}<div><b>2 of 5 areas searched</b><span>Priya is out now. The east side is next.</span><em>Seen 12 min ago on W Annie St.</em></div></div>
          <a class="btn btn--next btn--wide btn--split" href="#">I can search an area ${I.arrow}</a>
          <a class="btn btn--wide" href="#">${I.eye}I've seen Biscuit</a>
        </div>
        <div class="fam__t"><b>Public pages</b>Paper ground, navy ink, hairlines. Light on every device.</div>
      </div>
      <div class="fam__p">
        ${S.biscuitGround({ w: 326, h: 168, s: 0.054, cx: 0, cy: 0, areas: fieldAreas, names: false, who: false, lostTag: '', seenTag: '', scale: false, labels: false, extra: ({ c, R, w }) => M.tag(M.at(c, R * 0.7, 90), 'You', { anchor: 'b', dx: 2, cls: 'mtag--on', maxX: w }) })}
        <div class="sheetgrip"></div>
        <div class="fam__b" style="padding-top:8px">
          <div><span class="label">Your area, 12 min so far</span><div class="fam__h" style="margin-top:4px">The east side</div></div>
          <div class="fam__hz">${I.alert}<span>S 1st St is a main road: cross at a light. East Bouldin Creek runs through here: look from the street.</span></div>
          ${sarama('Look low from the sidewalk: under parked cars, under porches and decks, along fences. Ask at the door before a yard.')}
          <a class="btn btn--next btn--wide" href="#">I've searched it</a>
        </div>
        <div class="fam__t"><b>The phone search screen</b>The same light finish as the pet's page it opens from. One yellow button. Sarama, 36 px, says where to look.</div>
      </div>
      <div class="fam__p console">
        <div class="desk__top"><img src="${A}/dog-retriever-golden.jpg" alt=""><b>Biscuit</b>${chip('lost', 'Lost')}<span class="data">AUS-2026-0214</span></div>
        <div class="fam__b">
          <div class="desk__sum">${M.dial({ size: 132, areas: BISCUIT, theme: 'console', sight: { far: 0.56, brg: 290 } })}<div><div class="desk__big">2 <small>of 5</small></div><div class="desk__cap">areas searched</div></div></div>
          <div class="desk__figs" style="margin-top:0"><div><b>2 h 24</b><span>missing</span></div><div class="is-on"><b>1</b><span>searching</span></div><div class="is-seen"><b>1</b><span>sighting</span></div></div>
          <div class="desk__need" style="margin-top:0"><span class="desk__needk">Next</span><b>Ask Sam to go to the sighting</b><p>W Annie St near S 5th St. One person goes to a sighting.</p><span class="btn">Ask Sam to go</span></div>
        </div>
        <div class="fam__t"><b>The desk</b>Near-black, hairlines, 2 to 4 px corners, figures in columns. Sarama's next step is words here, never her picture.</div>
      </div>
    </div>
  </section>

  <section class="sys__sec sys__sec--sheet">
    <div class="sys__name"><b>Rules</b><span>Shape, edges, shadow and movement.</span></div>
    <div class="rules">
      <div><div class="shape"><i style="border-radius:4px;width:40px;height:26px"></i><i style="border-radius:6px"></i><i style="border-radius:10px;width:72px;height:52px"></i></div><b>Corners: 4, 6, 10</b><p>4 px for chips and map tags, 6 px for buttons and inputs, 10 px for cards and figures. Rows that span the screen have none. On the desk: 2 to 4 px.</p></div>
      <div><div class="shape"><i style="width:120px;height:40px;border:1px solid var(--line);border-radius:6px"></i></div><b>Edges, not shadows</b><p>A card is a 1 px hairline on paper. The only shadow is under what floats over a map: a tag, a sheet, a control.</p></div>
      <div><div class="shape"><i style="width:120px;height:40px;border:0;border-radius:6px;background:linear-gradient(90deg,#2E9B75,rgba(46,155,117,.1))"></i></div><b>Movement</b><p>Presses and hovers: 160 ms, ease out. A sheet: 240 ms. A new sighting rings once. The green fades in real time, over a day. Nothing bounces, and nothing cheers on the owner's screens.</p></div>
      <div><div class="shape"><i style="width:44px;height:44px;border-style:dashed;border-radius:6px"></i><i style="width:auto;height:auto;border:0;background:none;font:600 13px/16px var(--f-text)">13 px</i></div><b>Floors</b><p>No text under 13 px. No tap target under 44 px. Text contrast 4.5:1 or more. Every status has a shape or a word, never color alone.</p></div>
    </div>
  </section>
</main>`;

module.exports = () => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Three verbs: the design system on one sheet</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="verbs.css">
<style>body{padding-bottom:0}</style>
</head>
<body>
${body}
</body>
</html>
`;
