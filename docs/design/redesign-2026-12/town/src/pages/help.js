// help: where the person who wants to help lands. Two states of one page:
//   active  a pet is missing nearby: the page is one job, sized in minutes, with one yellow button
//   quiet   nothing is happening: the page sets up the text for the day there is, and what to do meanwhile
const I = require('../lib/icons');
const A = require('../lib/austin');
const { dial } = require('../lib/map');
const { frame } = require('../lib/frame');
const { doc, img } = require('../lib/chrome');
const S = require('../lib/scene');
const parts = require('./parts');

const B = S.pets.biscuit;

const css = `
.help{max-width:560px;margin:0 auto}
.lead{overflow:hidden}
.lead-map{height:212px;border:0;border-bottom:var(--hair)}
.lead-body{padding:14px 14px 16px}
.lead-pet{display:flex;align-items:center;gap:10px;text-decoration:none}
.lead-pet img{width:40px;height:40px;border-radius:50%;object-fit:cover}
.lead-pet b{display:block;font:600 15px/20px var(--f-head)}
.lead-pet span{display:block;font:400 13px/18px var(--f-text);color:var(--ink-2)}
.lead-pet .chip{margin-left:auto}
.lead h2{margin-top:12px}
.lead .where{margin-top:4px;color:var(--ink-2)}
.lead .figs{margin-top:14px}
.lead .sarama{margin-top:14px}
.lead .btn-next{margin-top:16px}
.lead .other{display:flex;justify-content:center;margin-top:4px}
.alerts-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 12px 12px 14px}
.alerts-row h3{font:600 16px/20px var(--f-head)}
.alerts-row p{font:400 13px/18px var(--f-text);color:var(--ink-2)}

.told-map{height:196px;border:0;border-bottom:var(--hair);border-radius:0}
.setup{overflow:hidden}
.setup-body{display:grid;gap:14px;padding:16px 14px}
.setup .t-body{margin-top:-8px;color:var(--ink-2)}
.told-fact{display:flex;gap:8px;align-items:flex-start;font:400 14px/20px var(--f-text);color:var(--ink-2)}
.told-fact .ic{width:18px;height:18px;margin-top:1px;color:var(--ink-3)}
.sms{padding:12px 14px}
.sms header{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.sms b{font:600 13px/18px var(--f-head)}
.sms time{font:400 13px/18px var(--f-text);color:var(--ink-3)}
.sms p{margin-top:4px;font:400 15px/22px var(--f-text)}
.sms u{text-decoration-color:var(--line-2);text-underline-offset:3px}
.todo .job time b{font-size:22px}
.todo .box{display:grid;place-items:center;width:24px;height:24px;border:1.5px solid var(--line-2);border-radius:4px}
.far{padding:0 14px 14px}
`;

/** Biscuit's circle with the south side picked out: the area this person would be given. */
function leadMap() {
  const ppm = 372;
  return frame({
    id: 'help-lead', cx: B.at[0], cy: B.at[1] - 0.012, ppm, level: 'hood', w: 356, h: 212, slack: [60, 20], cls: 'lead-map',
    build: (p) => {
      const c = p.pt(...B.at), seen = p.pt(...B.seen.at);
      const s = S.searchOn(p, B, { veil: 0.5, seenRing: false });
      return {
        under: s.under, over: S.areaNames(c, s.R, s.r0) + s.over,
        chips: S.chip(seen, '<i class="dot dot-seen"></i>Seen 5:12 pm', { gap: 12 }),
        reserve: [S.box(c, s.R + 4), [seen[0], seen[1] - 18, seen[0] + 150, seen[1] + 18]],
      };
    },
  });
}

function active() {
  return `
<main class="help">
<header class="phead">
  <div class="phead-place">${I.pin(18)}Rosedale, Austin<a href="#">Change</a></div>
  <h1 class="t-h1">Help near you</h1>
  <p class="t-body muted">2 searches within 2 miles. Light until 8:31 pm.</p>
</header>

<section class="sect" style="padding-top:16px">
  <article class="card lead">
    ${leadMap()}
    <div class="lead-body">
      <a class="lead-pet" href="pet.html"><img src="${B.photo}" alt=""><div><b>Biscuit</b><span>Golden retriever, purple harness</span></div><span class="chip chip-lost"><i></i>Lost 3 h</span></a>
      <h2 class="t-h2">Search the south side</h2>
      <p class="t-body where">Ramsey Ave to Rosedale Ave, from W 42nd St down to W 40th St.</p>
      <ul class="figs"><li><b>0.6 mi</b><span>from you</span></li><li><b>40 min</b><span>on foot</span></li><li><b>1</b><span>person out now</span></li></ul>
      <div class="sarama"><img src="${img('sarama-480.png')}" alt="Sarama"><p>Biscuit runs from strangers. If you see him, do not call him or walk toward him. Sit down, look away and phone Avery.</p></div>
      <a class="btn btn-next btn-lg btn-block" href="search-phone.html">I can search the south side</a>
      <div class="other"><a class="link-row" href="#">Give me a different area</a></div>
    </div>
  </article>
</section>

<section class="sect">
  <div class="sect-head"><h2 class="t-h2">Other jobs in the next hour</h2></div>
  <div class="card">${parts.jobs(['flyers', 'camera', 'yards', 'share'])}</div>
</section>

<section class="sect">
  <div class="sect-head"><h2 class="t-h2">Also missing near you</h2></div>
  ${parts.cardMochi()}
</section>

<section class="sect">
  <div class="card alerts-row"><div><h3>Alerts are off</h3><p>Get a text when a pet is lost within a mile of you.</p></div><a class="btn btn-line btn-sm" href="help-quiet.html">Turn on alerts</a></div>
</section>
</main>`;
}

function quiet() {
  return `
<main class="help">
<header class="phead">
  <div class="phead-place">${I.pin(18)}Rosedale, Austin<a href="#">Change</a></div>
  <h1 class="t-h1">Help near you</h1>
  <p class="t-body muted">No pets are reported missing within 5 miles.</p>
</header>

<section class="sect" style="padding-top:16px">
  <article class="card setup">
    ${parts.toldMap(true, { phoneOnly: true, theme: 'day', cls: '' })}
    <div class="setup-body">
      <h2 class="t-h2">Get told when a pet is lost near you</h2>
      <p class="t-body">We text you its page and the area that needs someone.</p>
      <label class="field"><b>Home address or ZIP</b><span class="input">${I.pin(20)}W 39th St, Austin 78756</span></label>
      <div class="field"><b>How far</b><div class="seg"><a href="#">Half a mile</a><a href="#" class="is-on">1 mile</a><a href="#">2 miles</a></div></div>
      <a class="btn btn-next btn-lg btn-block" href="#">Turn on alerts</a>
      <p class="told-fact">${I.user(18)}<span>6 people within a mile of here get these alerts now.</span></p>
      <div class="sarama"><img src="${img('sarama-480.png')}" alt="Sarama"><p>When a pet is lost inside your circle, I pick the area that most needs someone and send it to you.</p></div>
    </div>
  </article>
</section>

<section class="sect">
  <div class="card sms"><header><b>The text you get</b><time>Last Saturday, 8:22 am</time></header><p>ReunitePets: Pepper, a border terrier, was lost at 8:10 am on W 34th St, 0.4 mi from you. The middle needs someone first. <u>reunitepets.org/p/4TR9XK</u></p></div>
</section>

<section class="sect todo">
  <div class="sect-head"><h2 class="t-h2">Be ready before it happens</h2></div>
  <div class="card">
    <a class="job" href="#"><time><b>4</b>min</time><div><h3>Read "Before you go out"</h3><p>How to search without scaring a pet off</p></div><span class="box"></span></a>
    <a class="job" href="#"><time><b>1</b>min</time><div><h3>Say what you can bring</h3><p>A doorbell camera, a humane trap, a car</p></div><span class="box"></span></a>
    <a class="job" href="#"><time><b>2</b>min</time><div><h3>Save your own pet's profile</h3><p>A lost report then starts filled in</p></div><span class="box"></span></a>
  </div>
</section>

<section class="sect">
  <div class="sect-head"><h2 class="t-h2">The nearest search</h2></div>
  <div class="card">${parts.rowRocky()}<div class="far"><a class="btn btn-line btn-block" href="#">${I.share(20)}Send Rocky's page</a></div></div>
</section>

<section class="sect">
  <div class="sect-head"><h2 class="t-h2">Home again near you</h2></div>
  <div class="card">${parts.rowPepper()}</div>
</section>
</main>`;
}

function help({ quiet: q = false } = {}) {
  return doc({ title: q ? 'Help near you: nothing missing' : 'Help near you', body: q ? quiet() : active(), css, current: 'help' });
}

module.exports = { help };
