// pet: a lost pet's page. The most shared screen: flyer QR codes and links
// in chats land here. One file, phone and computer. On a computer the photo
// and the search sit side by side, so the page fills the window.
const I = require('../lib/icons');
const A = require('../lib/austin');
const { dial } = require('../lib/map');
const { frame } = require('../lib/frame');
const { doc, img } = require('../lib/chrome');
const S = require('../lib/scene');
const parts = require('./parts');

const B = S.pets.biscuit;

const css = `
.only-desk{display:none}
.pp-photo{position:relative;height:240px;background:var(--sunk)}
.pp-photo img{width:100%;height:100%;object-fit:cover;object-position:58% 30%}
.pp-photo .chip{position:absolute;left:16px;bottom:12px;height:28px;padding:0 10px;font-size:14px}
.pp-id{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:start;padding:14px 16px 0}
.pp-id h1{font-size:30px;line-height:34px}
.pp-id p{margin-top:2px;font:400 15px/21px var(--f-text);color:var(--ink-2)}
.pp-id p.when{color:var(--ink);font-weight:500}
.pp-id .dialbox{text-decoration:none;margin-top:2px}
.pp-acts{display:grid;gap:8px;padding:12px 16px 0}
.pp-acts .pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.call{justify-content:flex-start;gap:10px}
.call span{margin-left:auto;font:600 16px/1 var(--f-head);font-variant-numeric:tabular-nums}
.pp-acts .note{margin-top:6px}

.panel{overflow:hidden}
.panel-map{height:300px;border:0;border-bottom:var(--hair)}
.areas{display:grid}
.areas li{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:48px;padding:6px 14px}
.areas li+li{border-top:var(--hair)}
.areas b{font:600 15px/20px var(--f-head)}
.areas span{font:400 14px/20px var(--f-text);color:var(--ink-2)}
.areas em{font:400 14px/20px var(--f-text);font-style:normal;color:var(--ink-2);text-align:right;font-variant-numeric:tabular-nums}
.areas em.is-seen{color:var(--seen-ink);font-weight:600}
.sq{display:block;width:18px;height:18px;border-radius:3px;box-shadow:inset 0 0 0 1px var(--dial-line)}
.sq-2{background:rgba(15,122,75,.6)}.sq-1{background:rgba(15,122,75,.46)}
.sq-now{box-shadow:none;background:rgba(15,122,75,.1);outline:2px dashed var(--home);outline-offset:-2px}
.sq-next{box-shadow:inset 0 0 0 2.5px var(--ink)}
.panel-foot{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 14px;border-top:var(--hair)}
.panel-foot p{font:400 14px/20px var(--f-text);color:var(--ink-2)}
.panel-foot p b{display:block;font:600 15px/20px var(--f-head);color:var(--ink)}

.log .dot-lost,.log .dot-seen,.log .dot-home{box-shadow:0 0 0 3px var(--surface)}
.logcard{padding:4px 14px}
.kit{display:grid;grid-template-columns:auto auto minmax(0,1fr);gap:12px;align-items:end;padding:14px}
.kit figure{display:grid;gap:6px}
.kit figcaption{font:400 13px/18px var(--f-text);color:var(--ink-2)}
.kit-btns{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.flyer{width:124px;height:160px;display:grid;grid-template-rows:auto 1fr auto;background:#fff;box-shadow:0 0 0 1px var(--line-2);overflow:hidden}
.flyer b{display:block;padding:3px 0;background:var(--lost);color:#fff;font:700 15px/18px var(--f-head);letter-spacing:.06em;text-align:center}
.flyer img{width:100%;height:100%;object-fit:cover;object-position:58% 25%;min-height:0}
.flyer div{display:grid;grid-template-columns:minmax(0,1fr) 30px;gap:2px 4px;align-items:center;padding:4px 6px 5px}
.flyer strong{font:700 15px/18px var(--f-head)}
.flyer span{grid-column:1/-1;font:700 14px/16px var(--f-head);white-space:nowrap;font-variant-numeric:tabular-nums}
.sharepic{position:relative;width:124px;height:124px;overflow:hidden;box-shadow:0 0 0 1px var(--line-2)}
.sharepic img{width:100%;height:100%;object-fit:cover;object-position:58% 20%}
.sharepic div{position:absolute;left:0;right:0;bottom:0;padding:4px 6px 5px;background:var(--lost);color:#fff}
.sharepic strong{display:block;font:700 14px/16px var(--f-head)}
.sharepic span{display:block;font:500 13px/15px var(--f-head)}
.about{padding:2px 14px}
.caseline{margin:20px 16px 0;font:500 13px/18px var(--f-data);color:var(--ink-3)}

@media(min-width:1024px){
  .only-phone{display:none!important}
  .only-desk{display:block}
  .pp{max-width:1240px;margin:0 auto;padding:28px 32px 0;display:grid;grid-template-columns:520px minmax(0,1fr);gap:0 40px;align-items:start}
  .pp>*{grid-column:1}
  .pp-photo{height:372px;border-radius:var(--r);overflow:hidden}
  .pp-photo .chip{left:14px;bottom:14px}
  .pp-id{padding:18px 0 0}
  .pp-id h1{font-size:40px;line-height:44px}
  .pp-acts{padding:14px 0 0}
  .pp-search{grid-column:2;grid-row:1/span 3;padding:0!important}
  .pp-search .sect-head{display:none}
  .panel-map{height:440px}
  .pp .sect{padding:40px 0 0}
  .pp-kit,.pp-near{grid-column:2}
  .pp-log{grid-row:4}.pp-kit{grid-row:4}
  .pp-about{grid-row:5}.pp-near{grid-row:5}
  .kit{grid-template-columns:auto auto minmax(0,1fr);gap:20px;padding:20px}
  .flyer{width:150px;height:194px}.sharepic{width:150px;height:150px}
  .kit-btns{grid-column:3;grid-template-columns:1fr;align-self:end}
  .caseline{grid-column:1/-1;margin:28px 0 0}
}
`;

const qr = () => {
  // a stand-in for the flyer's QR code: three finders and a field of modules, the same every build
  let s = 7, cells = '';
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) {
    const inFinder = (x < 6 && y < 6) || (x > 10 && y < 6) || (x < 6 && y > 10);
    if (!inFinder && rnd() > 0.52) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  const finder = (x, y) => `<rect x="${x}" y="${y}" width="5" height="5"/><rect x="${x + 1}" y="${y + 1}" width="3" height="3" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="1" height="1"/>`;
  return `<svg width="30" height="30" viewBox="0 0 17 17" fill="#0B1730" shape-rendering="crispEdges" aria-hidden="true">${cells}${finder(0, 0)}${finder(12, 0)}${finder(0, 12)}</svg>`;
};

/** Biscuit's search, close in: every area, where he was lost and where he was seen. */
function searchMap() {
  const build = (ppm) => (p) => {
    const c = p.pt(...B.at), seen = p.pt(...B.seen.at);
    const s = S.searchOn(p, B, { veil: 0.45 });
    return {
      under: s.under, over: S.areaNames(c, s.R, s.r0) + s.over,
      chips: S.chip(c, 'Lost here 2:40 pm', { align: 'center', above: true, gap: 12, href: false }) + S.chip(seen, '<i class="dot dot-seen"></i>Seen 5:12 pm', { gap: 14 }),
      reserve: [S.box(c, s.r0 + 6), S.box([c[0], c[1] - (s.R + s.r0) / 2], 40, 14), S.box([c[0], c[1] + (s.R + s.r0) / 2], 40, 14), S.box([c[0] + (s.R + s.r0) / 2, c[1]], 30, 14), S.box([c[0] - (s.R + s.r0) / 2, c[1]], 30, 14), [seen[0] - 10, seen[1] - 18, seen[0] + 150, seen[1] + 18], [c[0] - 80, c[1] - 52, c[0] + 80, c[1] - 12]],
    };
  };
  return frame({ id: 'pet-phone', cx: B.at[0], cy: B.at[1] - 0.01, ppm: 440, level: 'hood', w: 356, h: 300, slack: [50, 20], cls: 'panel-map only-phone', build: build(440) })
    + frame({ id: 'pet-desk', cx: B.at[0] + 0.02, cy: B.at[1] - 0.01, ppm: 640, level: 'hood', w: 614, h: 440, slack: [60, 20], cls: 'panel-map only-desk', build: build(640) });
}

function pet() {
  const body = `
<main class="pp">
  <div class="pp-photo"><img src="${B.photo}" alt="Biscuit, a golden retriever, lying on a bed"><span class="chip chip-solid"><i></i>Lost 3 hours ago</span></div>

  <header class="pp-id">
    <div>
      <h1 class="t-h1">Biscuit</h1>
      <p>Golden retriever · male · 3 years</p>
      <p>Wearing a purple harness</p>
      <p class="when">Lost 2:40 pm today on W 43rd St</p>
    </div>
    <a class="dialbox" href="#search">${parts.dialBiscuit(72)}<b>2 of 5</b><span>areas today</span></a>
  </header>

  <div class="pp-acts">
    <a class="strip strip-seen" href="#search"><i class="dot dot-seen"></i>Seen 5:12 pm on Ramsey Ave${I.chev(18)}</a>
    <a class="btn btn-next btn-lg btn-block" href="#">${I.eye(22)}I've seen Biscuit</a>
    <div class="pair"><a class="btn btn-solid" href="help-active.html">Help search</a><a class="btn btn-line" href="#">${I.share(20)}Share</a></div>
    <a class="btn btn-line btn-block call" href="#">${I.phone(20)}Call Avery<span>(512) 555-0142</span></a>
    <div class="note"><h3>If you see Biscuit</h3><p>Do not call him, walk toward him or stare. He runs from strangers. Sit down, look away, and phone Avery with where you are.</p></div>
  </div>

  <section class="sect pp-search" id="search">
    <div class="sect-head"><h2 class="t-h2">The search</h2></div>
    <div class="card panel">
      ${searchMap()}
      <ul class="areas">
        <li><i class="sq sq-2"></i><div><b>Middle</b> <span>searched, all of it</span></div><em>2 h 32 min ago</em></li>
        <li><i class="sq sq-1"></i><div><b>East side</b> <span>searched, most of it</span></div><em>54 min ago</em></li>
        <li><i class="sq sq-now"></i><div><b>North side</b> <span>being searched</span></div><em>since 5:31 pm</em></li>
        <li><i class="sq sq-next"></i><div><b>South side</b> <span>not searched</span></div><em class="is-seen">seen 5:12 pm</em></li>
        <li><i class="sq"></i><div><b>West side</b> <span>not searched</span></div><em>today</em></li>
      </ul>
      <div class="panel-foot"><p><b>The south side needs someone</b>About 40 minutes on foot.</p><a class="btn btn-solid btn-sm" href="help-active.html">Take it</a></div>
    </div>
  </section>

  <section class="sect pp-log">
    <div class="sect-head"><h2 class="t-h2">What happened</h2></div>
    <div class="card logcard"><ol class="log">
      <li><time>5:31 pm</time><i class="dot"></i><p>Someone started searching the north side.</p></li>
      <li><time>5:12 pm</time><i class="dot dot-seen"></i><p><b>Seen on Ramsey Ave</b> near W 41st St.<q>Trotting south with the harness on. Did not stop.</q></p></li>
      <li><time>4:58 pm</time><i class="dot dot-home"></i><p>East side searched, most of it.<q>Two back yards could not be reached.</q></p></li>
      <li><time>3:20 pm</time><i class="dot dot-home"></i><p>Middle searched, all of it.</p></li>
      <li><time>2:52 pm</time><i class="dot"></i><p>Reported lost. 6 people within a mile were told.</p></li>
      <li><time>2:40 pm</time><i class="dot dot-lost"></i><p><b>Got out</b> through a side gate on W 43rd St.</p></li>
    </ol></div>
  </section>

  <section class="sect pp-kit">
    <div class="sect-head"><h2 class="t-h2">Flyer and share pictures</h2></div>
    <div class="card kit">
      <figure><div class="flyer"><b>LOST DOG</b><img src="${B.photo}" alt=""><div><strong>Biscuit</strong>${qr()}<span>(512) 555-0142</span></div></div><figcaption>Flyer, letter size</figcaption></figure>
      <figure><div class="sharepic"><img src="${B.photo}" alt=""><div><strong>Lost: Biscuit</strong><span>Rosedale, Austin</span></div></div><figcaption>For a post or a text</figcaption></figure>
      <div class="kit-btns"><a class="btn btn-line" href="#">${I.print(20)}Print flyers</a><a class="btn btn-line" href="#">${I.share(20)}Send a picture</a></div>
    </div>
  </section>

  <section class="sect pp-about">
    <div class="sect-head"><h2 class="t-h2">About Biscuit</h2></div>
    <div class="card about"><dl class="facts">
      <div><dt>Looks like</dt><dd>Golden, 68 lb, feathered tail</dd></div>
      <div><dt>Wearing</dt><dd>Purple harness, no tag</dd></div>
      <div><dt>Microchip</dt><dd>Yes</dd></div>
      <div><dt>With strangers</dt><dd>Runs. Do not call him.</dd></div>
      <div><dt>Likes</dt><dd>Hot dogs, a squeaky ball</dd></div>
      <div><dt>Reported by</dt><dd>Avery, his owner</dd></div>
    </dl></div>
  </section>

  <section class="sect pp-near">
    <div class="sect-head"><h2 class="t-h2">Also missing near here</h2><a href="home.html">Austin now</a></div>
    ${parts.cardMochi()}
  </section>

  <p class="caseline">AUS-2026-0412 · lost at 30.3142, -97.7451</p>
</main>`;
  return doc({ title: 'Biscuit, lost in Rosedale, Austin', body, css, current: 'near' });
}

module.exports = { pet };
