// home: the homepage for a signed-out visitor. One file, phone and computer.
// The page IS the town: its map, who is missing, what needs someone. Reporting
// and helping are three doors on that board.
const fs = require('fs');
const path = require('path');
const I = require('../lib/icons');
const A = require('../lib/austin');
const { dial } = require('../lib/map');
const { frame } = require('../lib/frame');
const { doc, img } = require('../lib/chrome');
const S = require('../lib/scene');
const parts = require('./parts');

const css = `
.only-desk{display:none}
.town-head{padding:12px 16px 16px}
.place{display:inline-flex;align-items:center;gap:6px;min-height:44px;margin:-2px 0 0 -2px;font:600 15px/1 var(--f-head);text-decoration:none}
.place .ic{width:18px;height:18px}
.place u{margin-left:4px;font-weight:500;color:var(--ink-2);text-decoration-color:var(--line-2);text-underline-offset:3px}
.town-head h1{margin-top:0}
.town-head p{margin-top:8px;max-width:48ch}
.town-map .map{height:244px}
.map-when{position:absolute;z-index:3;left:12px;top:12px;transform:none}
.map-key{padding:10px 16px 0}
.doors{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:14px 16px 0}
.doors .btn-next{grid-column:1/-1}
.doors small{grid-column:1/-1;font:400 13px/18px var(--f-text);color:var(--ink-2)}
.map-filter,.map-first{display:none}
.jobs h2{margin-bottom:12px}
.jobs-more{display:flex;align-items:center;gap:6px;min-height:48px;padding:0 14px;border-top:var(--hair);font:600 15px/1 var(--f-head);text-decoration:none}
.jobs-more .ic{width:18px;height:18px}

/* get told: the helper's standing door, on midnight */
.band{margin-top:32px;padding:32px 16px 36px;background:var(--paper);color:var(--ink)}
.band .t-body{color:var(--ink-2)}
.told-map{height:236px;margin-top:16px;border-color:var(--line)!important}
.told-form{display:grid;gap:12px;margin-top:16px}
.told-fact{display:flex;gap:8px;align-items:flex-start;font:400 14px/20px var(--f-text);color:var(--ink-2)}
.told-fact .ic{width:18px;height:18px;margin-top:1px;color:var(--ink-3)}
.sms{margin-top:12px;padding:12px 14px}
.sms header{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.sms b{font:600 13px/18px var(--f-head)}
.sms time{font:400 13px/18px var(--f-text);color:var(--ink-3)}
.sms p{margin-top:4px;font:400 15px/22px var(--f-text)}
.sms u{text-decoration-color:var(--line-2);text-underline-offset:3px}

/* how a search works */
.how-map{height:348px}
.how-key{display:grid;gap:0;margin-top:4px}
.how-key li{display:grid;grid-template-columns:28px minmax(0,1fr);gap:12px;padding:14px 0}
.how-key li+li{border-top:var(--hair)}
.how-key b{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--ink);color:var(--paper);font:700 13px/1 var(--f-head)}
.how-key h3{font:600 16px/22px var(--f-head)}
.how-key p{margin-top:2px;font:400 15px/22px var(--f-text);color:var(--ink-2)}
.num{position:absolute;z-index:2;display:grid;place-items:center;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:var(--ink);color:#fff;font:700 13px/1 var(--f-head);box-shadow:0 0 0 2.5px #fff}
.screens{display:grid;gap:12px;margin-top:20px}
.screens figure{border:var(--hair);border-radius:var(--r);overflow:hidden;background:var(--surface)}
.screens img{width:100%}
.screens .is-phone{display:grid;grid-template-columns:132px minmax(0,1fr);align-items:center}
.screens .is-phone img{border-right:var(--hair)}
.screens figcaption{padding:12px 14px;font:400 14px/20px var(--f-text);color:var(--ink-2)}
.screens figcaption b{display:block;font:600 15px/20px var(--f-head);color:var(--ink)}
.screens .is-desk figcaption{border-top:var(--hair)}

/* before it happens, and shelters */
.book{margin-top:16px;display:grid;grid-template-columns:96px minmax(0,1fr)}
.book img{width:96px;height:100%;min-height:150px;object-fit:cover;border-radius:var(--r) 0 0 var(--r)}
.book .facts{padding:4px 14px}
.book .facts>div{padding:8px 0}
.shel{margin-top:16px}
.shel a{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:12px;min-height:64px;padding:8px 8px 8px 14px;text-decoration:none}
.shel a+a{border-top:var(--hair)}
.shel h3{font:600 16px/20px var(--f-head)}
.shel p{font:400 13px/18px var(--f-text);color:var(--ink-2)}
.shel .call{display:grid;place-items:center;width:44px;height:44px;border-radius:var(--r);color:var(--ink)}
.portal{margin-top:12px;font:400 15px/22px var(--f-text);color:var(--ink-2)}

@media(min-width:1024px){
  .only-phone{display:none!important}
  .only-desk{display:block}
  .town{display:grid;grid-template-columns:560px minmax(0,1fr);grid-template-rows:auto auto auto 1fr;border-bottom:var(--hair)}
  .town>*{grid-column:1}
  .town-head{padding:22px 32px 0}
  .town-head h1{font-size:38px;line-height:42px;margin-top:4px}
  .town-head p{margin-top:10px;font-size:16px;line-height:24px}
  .town-map{grid-column:2;grid-row:1/span 5;position:relative;min-height:calc(100vh - 64px);border-left:var(--hair);overflow:hidden}
  .town-map .map{position:absolute;inset:0;height:auto;border:0}
  .doors{padding:20px 32px 0}
  .town .sect{padding:26px 32px 0}
  .town .sect.is-last{padding-bottom:32px}
  .town .sect-head{margin-bottom:12px}
  .town .t-h2{font-size:20px;line-height:26px}
  .jobs{grid-column:2;grid-row:1/span 5;z-index:4;align-self:start;justify-self:end;width:340px;margin:16px;padding:0!important;background:var(--surface);border-radius:var(--r);box-shadow:var(--float)}
  .jobs h2{margin:0;padding:14px 14px 10px;font-size:17px!important;line-height:22px!important}
  .jobs .card{border:0;border-top:var(--hair);border-radius:0 0 var(--r) var(--r)}
  .map-filter{position:absolute;z-index:3;left:16px;top:16px;display:flex;gap:8px}
  .map-filter a{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 12px;border-radius:var(--r);background:var(--surface);box-shadow:var(--float);font:600 14px/1 var(--f-head);text-decoration:none}
  .map-filter a.is-off{color:var(--ink-3);background:rgba(255,255,255,.88)}
  .map-filter em{font:600 14px/1 var(--f-head);font-style:normal;color:var(--ink-3)}
  .map-filter .ic{width:15px;height:15px;color:var(--home)}
  .map-when{left:16px;top:64px}
  .map-first{display:block;position:absolute;z-index:3;left:0;right:0;top:0;height:calc(100vh - 64px);pointer-events:none}
  .map-first>*{pointer-events:auto}
  .map-legend{left:16px;bottom:16px}
  .map-tools{right:16px;bottom:16px}

  .band{margin-top:0;padding:64px 0 72px}
  .told{display:grid;grid-template-columns:420px minmax(0,1fr);grid-template-rows:auto 1fr;gap:0 64px}
  .told-text{grid-column:1;grid-row:1}
  .told-side{grid-column:2;grid-row:1/span 2;position:relative}
  .told-form{grid-column:1;grid-row:2;margin-top:24px;align-content:start}
  .told-map{height:100%;min-height:460px;margin-top:0}
  .sms{position:absolute;right:20px;bottom:20px;width:330px;margin:0;box-shadow:var(--float);border:0}
  .how{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:56px;align-items:start}
  .how-map{height:520px}
  .how-key{margin-top:-14px}
  .screens{grid-template-columns:minmax(0,1fr) minmax(0,2.62fr);gap:24px;margin-top:40px;align-items:stretch}
  .screens .is-phone{grid-template-columns:200px minmax(0,1fr)}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:56px}
  .book{grid-template-columns:150px minmax(0,1fr)}
  .book img{width:150px}
}
`;

/** The town from a phone: two searches and you, in one glance. */
function phoneMap(quiet) {
  const when = `<span class="mchip mchip-quiet map-when">${I.sun(14)}5:52 pm · light until 8:31 pm</span>`;
  return frame({
    id: quiet ? 'home-phone-quiet' : 'home-phone', cx: 0.31, cy: -0.14, ppm: 175, w: 390, h: 244, slack: [45, 18], cls: 'only-phone', extra: when,
    build: (p) => {
      const b = p.pt(...S.pets.biscuit.at), m = p.pt(...S.pets.mochi.at), you = p.pt(...A.places.you);
      const whenBox = [0, 0, 250, 46];
      if (quiet) {
        const R = 0.5 * 175;
        return {
          under: S.alertRing(you, R), over: S.youDot(you),
          chips: S.chip(you, 'You', { cls: 'mchip-quiet', align: 'center', gap: 14, href: false }) + S.chip([you[0], you[1] - R], 'Half a mile', { cls: 'mchip-quiet', align: 'center', above: true, gap: -14, href: false }),
          reserve: [whenBox, S.box(you, 34, 26), [you[0] - 44, you[1] - R - 30, you[0] + 44, you[1] - R + 4]],
        };
      }
      const sb = S.searchOn(p, S.pets.biscuit), sm = S.searchOn(p, S.pets.mochi, { minR: 20 });
      return {
        under: sb.under + sm.under, over: sb.over + sm.over + S.youDot(you),
        chips: S.chip(b, '<i class="dot dot-lost"></i>Biscuit <em>3 h</em>', { gap: sb.R + 8 }) + S.chip(m, '<i class="dot dot-lost"></i>Mochi <em>22 h</em>', { align: 'left', gap: sm.R + 8 }) + S.chip(you, 'You', { cls: 'mchip-quiet', align: 'center', gap: 14, href: false }),
        reserve: [whenBox, S.box(b, 50), [b[0] + 44, b[1] - 18, b[0] + 160, b[1] + 18], S.box(m, 26), [m[0] - 140, m[1] - 18, m[0] - 20, m[1] + 18], S.box(you, 30, 24)],
      };
    },
  });
}

/** The town from a computer: the whole board on the map. The frame is the first screen; the ground runs on below it. */
function deskMap(quiet) {
  const W = 880, H = 836, ppm = 230;
  const filter = quiet
    ? `<a href="#" class="is-off"><i class="dot dot-lost"></i>Missing <em>0</em></a><a href="#" class="is-off"><i class="dot dot-found"></i>Found <em>0</em></a><a href="#">${I.check(15)}Home again <em>1</em></a><a href="#" class="is-off">Shelters</a>`
    : `<a href="#"><i class="dot dot-lost"></i>Missing <em>2</em></a><a href="#"><i class="dot dot-found"></i>Found <em>1</em></a><a href="#">${I.check(15)}Home again <em>1</em></a><a href="#" class="is-off">Shelters</a>`;
  const extra = `<nav class="map-filter" aria-label="Show on the map">${filter}</nav>
  <span class="mchip mchip-quiet map-when">${I.sun(14)}Sat 5:52 pm · light until 8:31 pm</span>
  <div class="map-first"><div class="map-legend">${parts.legend(quiet)}</div>
  <div class="map-tools"><a class="map-tool" href="#" aria-label="Go to where I am">${I.locate(20)}</a><a class="map-tool" href="#" aria-label="Closer">${I.plus(20)}</a></div></div>`;
  return frame({
    id: quiet ? 'home-desk-quiet' : 'home-desk', cx: 0.42, cy: -0.2, ppm, w: W, h: H, slack: [80, 0], below: 420, top: true, cls: 'only-desk', extra,
    build: (p) => {
      const b = p.pt(...S.pets.biscuit.at), m = p.pt(...S.pets.mochi.at), you = p.pt(...A.places.you), poodle = p.pt(...A.places.poodle), pepper = p.pt(...A.places.pepper);
      const floats = [[0, 0, 480, 108], [0, H - 70, 560, H], [W - 80, H - 130, W, H]];
      if (quiet) {
        return {
          under: S.alertRing(you, ppm), over: S.homeDot(pepper) + S.youDot(you, 7),
          chips: S.chip(pepper, 'Pepper is home <em>Mon</em>', { gap: 16 }) + S.chip(you, 'You', { cls: 'mchip-quiet', align: 'center', gap: 16, href: false }) + S.chip([you[0], you[1] - ppm], '1 mile', { cls: 'mchip-quiet', align: 'center', above: true, gap: -14, href: false }),
          reserve: [...floats, [W - 330, 0, W, 60], S.box(you, 34, 26), [pepper[0] - 14, pepper[1] - 18, pepper[0] + 170, pepper[1] + 18], [you[0] - 44, you[1] - ppm - 30, you[0] + 44, you[1] - ppm + 4]],
        };
      }
      const sb = S.searchOn(p, S.pets.biscuit), sm = S.searchOn(p, S.pets.mochi, { minR: 24 });
      return {
        under: sb.under + sm.under, over: sb.over + sm.over + S.foundDot(poodle) + S.homeDot(pepper) + S.youDot(you, 7),
        chips: S.chip(b, '<i class="dot dot-lost"></i>Biscuit <em>3 h</em>', { gap: sb.R + 10 }) + S.chip(m, '<i class="dot dot-lost"></i>Mochi <em>22 h</em>', { gap: sm.R + 10 }) + S.chip(poodle, '<i class="dot dot-found"></i>Found poodle <em>9:15 am</em>', { align: 'left', gap: 14 }) + S.chip(pepper, 'Pepper is home <em>Mon</em>', { gap: 16 }) + S.chip(you, 'You', { cls: 'mchip-quiet', align: 'center', gap: 16, href: false }),
        reserve: [...floats, [W - 372, 0, W, 330], S.box(b, 64), [b[0] + 58, b[1] - 18, b[0] + 180, b[1] + 18], S.box(m, 30), [m[0] + 24, m[1] - 18, m[0] + 150, m[1] + 18], S.box(you, 34, 26), [poodle[0] - 200, poodle[1] - 18, poodle[0] + 12, poodle[1] + 18], [pepper[0] - 14, pepper[1] - 18, pepper[0] + 170, pepper[1] + 18]],
      };
    },
  });
}

const have = (f) => fs.existsSync(path.join(__dirname, '..', f));

function home({ quiet = false } = {}) {
  const head = quiet
    ? `<h1 class="t-h1">No pets are reported missing in Austin</h1><p class="t-body muted">When one is, neighbors each search one area of ground round where it was lost. This map shows what has been searched.</p>`
    : `<h1 class="t-h1">2 pets are missing in Austin</h1><p class="t-body muted">Neighbors each search one area of ground. Green is ground searched in the last day.</p>`;

  const board = quiet
    ? `<section class="sect"><div class="card"><div class="empty">${dial(56, {}, { empty: true })}<h3>No search is open within 5 miles of you</h3><p>Turn on alerts and we text you the day one opens.</p><a class="link-row" href="#told">Turn on alerts${I.down(18)}</a></div></div></section>
<section class="sect"><div class="sect-head"><h2 class="t-h2">The nearest search</h2></div><div class="card">${parts.rowRocky()}</div></section>
<section class="sect is-last"><div class="sect-head"><h2 class="t-h2">Home again</h2></div><div class="card">${parts.rowPepper()}</div></section>`
    : `<section class="sect"><div class="sect-head"><h2 class="t-h2">Missing now</h2><span class="count">2</span><a href="#">All lost and found</a></div>
<div class="stack">${parts.cardBiscuit()}${parts.cardMochi()}</div></section>
<section class="sect jobs"><h2 class="t-h2">Needs someone in the next hour</h2><div class="card">${parts.jobs(['south', 'flyers', 'yards'])}<a class="jobs-more" href="help-active.html">All 5 jobs near you${I.arrow(18)}</a></div></section>
<section class="sect is-last"><div class="sect-head"><h2 class="t-h2">Found, and home again</h2></div><div class="card">${parts.rowPoodle()}${parts.rowPepper()}</div></section>`;

  const sms = quiet
    ? `<div class="card sms"><header><b>The text you get</b><time>Last Saturday, 8:22 am</time></header><p>ReunitePets: Pepper, a border terrier, was lost at 8:10 am on W 34th St, 0.4 mi from you. The middle needs someone first. <u>reunitepets.org/p/4TR9XK</u></p></div>`
    : `<div class="card sms"><header><b>The text you get</b><time>Today, 2:52 pm</time></header><p>ReunitePets: Biscuit, a golden retriever, was lost at 2:40 pm on W 43rd St, 0.6 mi from you. The middle needs someone first. <u>reunitepets.org/p/K7M2QD</u></p></div>`;

  const screens = have('shots/search-phone.phone.png') && have('shots/desk.desk.png')
    ? `<div class="screens">
    <figure class="is-phone"><img src="shots/search-phone.phone.png" alt="The search screen on a phone: the map, the area a helper is given, and one button."><figcaption><b>On a helper's phone</b>The area, where to look in it, and one button.</figcaption></figure>
    <figure class="is-desk"><img src="shots/desk.desk.png" alt="The desk on a computer: every area, sighting and person on one dark map."><figcaption><b>On the desk, for whoever runs the search</b>Every area, every sighting and who is out, on one map.</figcaption></figure>
  </div>` : '';

  const body = `
<main>
<div class="town">
  <header class="town-head">
    <a class="place" href="#">${I.pin(18)}Austin, TX<u>Change</u></a>
    ${head}
  </header>
  <div class="town-map">${phoneMap(quiet)}${deskMap(quiet)}</div>
  <div class="map-key only-phone">${parts.legend(quiet, false)}</div>
  <div class="doors">
    <a class="btn btn-next btn-lg" href="#">My pet is lost</a>
    <a class="btn btn-line" href="#"><i class="dot dot-found"></i>I found a pet</a>
    <a class="btn btn-solid" href="${quiet ? 'help-quiet.html' : 'help-active.html'}">I want to help</a>
    <small>Reporting is 7 short steps. No account needed.</small>
  </div>
  ${board}
</div>

<section class="band navy" id="told"><div class="page"><div class="told">
  <div class="told-text">
    <h2 class="t-h2">Get told when a pet is lost near you</h2>
    <p class="t-body" style="margin-top:8px">Pick a place and a distance. When a pet is lost inside the circle, we text you its page and the area that needs someone.</p>
  </div>
  <div class="told-side">${parts.toldMap(quiet)}${sms}</div>
  <div class="told-form">
    <label class="field"><b>Home address or ZIP</b><span class="input">${I.pin(20)}78756</span></label>
    <div class="field"><b>How far</b><div class="seg"><a href="#">Half a mile</a><a href="#" class="is-on">1 mile</a><a href="#">2 miles</a></div></div>
    <a class="btn btn-solid btn-block" href="#">Turn on alerts</a>
    <p class="told-fact">${I.user(18)}<span>6 people within a mile of here get these alerts now.</span></p>
  </div>
</div></div></section>

<div class="page">
<section class="sect">
  <div class="sect-head"><h2 class="t-h2">How a search works</h2></div>
  <div class="how">
    ${parts.howMap()}
    <ol class="how-key">
      <li><b>1</b><div><h3>A circle of ground</h3><p>A quarter mile round where a dog was lost, less for a cat. Five areas.</p></div></li>
      <li><b>2</b><div><h3>One area each</h3><p>A helper gets one area to search on foot. About 30 to 45 minutes.</p></div></li>
      <li><b>3</b><div><h3>Green fades</h3><p>Searched ground goes green, then fades over 24 hours. A pet can walk back.</p></div></li>
      <li><b>4</b><div><h3>A sighting goes to the owner</h3><p>With its time and place. One person goes there, never a group.</p></div></li>
    </ol>
  </div>
  ${screens}
</section>

<div class="two">
<section class="sect">
  <div class="sect-head"><h2 class="t-h2">Save your pet's profile before you need it</h2></div>
  <p class="t-body muted">A photo, the chip number, how your pet is with strangers. If your pet goes missing, the report starts already filled in.</p>
  <div class="card book"><img src="${img('cat-1.jpg')}" alt="Luna, a cream cat">
    <dl class="facts"><div><dt>Luna</dt><dd>Cat, 6 years</dd></div><div><dt>Microchip</dt><dd class="t-data">985112004771203</dd></div><div><dt>With strangers</dt><dd>Hides</dd></div><div><dt>Collar</dt><dd>None</dd></div></dl>
  </div>
  <a class="link-row" href="#" style="margin-top:8px">Start a Health Book${I.arrow(18)}</a>
  <p class="t-small">It also keeps medications, vaccines and weight. Free, no card.</p>
</section>
<section class="sect">
  <div class="sect-head"><h2 class="t-h2">Shelters near Austin</h2><a href="#">All 12</a></div>
  <p class="t-body muted">A lost pet is often taken to a shelter. Call the nearest ones on the first day.</p>
  <div class="card shel">
    <a href="#"><div><h3>Austin Pets Alive</h3><p>1156 W Cesar Chavez St</p></div><span class="fig">2.7<i> mi</i></span><span class="call">${I.phone(20)}</span></a>
    <a href="#"><div><h3>Austin Humane Society</h3><p>124 W Anderson Ln</p></div><span class="fig">3.0<i> mi</i></span><span class="call">${I.phone(20)}</span></a>
    <a href="#"><div><h3>Austin Animal Center</h3><p>7201 Levander Loop</p></div><span class="fig">6.4<i> mi</i></span><span class="call">${I.phone(20)}</span></a>
  </div>
  <p class="portal">Run a shelter or rescue? The shelter portal costs $0. <a class="link" href="#">See the portal</a></p>
</section>
</div>
</div>
</main>`;
  return doc({ title: quiet ? 'ReunitePets: Austin, nothing missing' : 'ReunitePets: Austin right now', body, css, current: 'near' });
}

module.exports = { home, css };
