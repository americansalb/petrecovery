// Shared pieces: icons, the one top bar, the one tab bar, the footer, and the
// state of Max's search, so every screen draws the same morning.
const { mapSVG, dial } = require('./map');

const A = 'file:///tmp/claude-0/s/133163079455/scratchpad/mock-assets';
const IMG = {
  max: `${A}/dog-retriever-golden.jpg`,
  olive: `${A}/cat-1.jpg`,
  poodle: `${A}/dog-poodle-miniature.jpg`,
  daisy: `${A}/dog-labrador.jpg`,
  biscuit: `${A}/dog-terrier-border.jpg`,
  husky: `${A}/dog-husky.jpg`,
  logo: `${A}/logo-192.png`,
  sarama: `${A}/sarama-480.png`,
};

const ic = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  home: ic('<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/>'),
  nearby: ic('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/><path d="m5.99 5.99 3.75 3.75M18.01 5.99l-3.75 3.75M5.99 18.01l3.75-3.75M18.01 18.01l-3.75-3.75"/>'),
  plus: ic('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.25"'),
  torch: ic('<path d="M9.2 21h5.6v-8.2l2.7-3.3V6.5h-11v3L9.2 12.8z"/><path d="M6.5 9.5h11M12 14v2.2"/><path d="M12 1.8v1.7M7.2 2.6l.9 1.5M16.8 2.6l-.9 1.5" stroke-width="1.6"/>'),
  tag: ic('<path d="M3.5 12.6V5a1.5 1.5 0 0 1 1.5-1.5h7.6L21 11.9l-8.6 8.6z"/><circle cx="8" cy="8" r="1.4"/>'),
  eye: ic('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  share: ic('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>'),
  phone: ic('<path d="M5 3.5h3.2l1.6 4.2-2.1 1.5a12 12 0 0 0 7.1 7.1l1.5-2.1 4.2 1.6V19a1.5 1.5 0 0 1-1.5 1.5C10.5 20.5 3.5 13.5 3.5 5A1.5 1.5 0 0 1 5 3.5z"/>'),
  arrow: ic('<path d="M4 12h15M13.5 6.5 19 12l-5.5 5.5"/>', 'stroke-width="2"'),
  chev: ic('<path d="m9 5.5 6.5 6.5L9 18.5"/>', 'stroke-width="2"'),
  back: ic('<path d="M20 12H5M10.5 6.5 5 12l5.5 5.5"/>', 'stroke-width="2"'),
  check: ic('<path d="m4.5 12.5 5 5 10-11"/>', 'stroke-width="3"'),
  caret: ic('<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>', 'stroke-width="2"'),
  print: ic('<path d="M7 8.5v-5h10v5M7 17H4.5v-7a1.5 1.5 0 0 1 1.5-1.5h12a1.5 1.5 0 0 1 1.5 1.5v7H17"/><path d="M7 14h10v6.5H7z"/>'),
  paw: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="6.2" cy="10.4" rx="2" ry="2.7" transform="rotate(-18 6.2 10.4)"/><ellipse cx="10" cy="6.3" rx="2" ry="2.8" transform="rotate(-6 10 6.3)"/><ellipse cx="14.6" cy="6.5" rx="2" ry="2.8" transform="rotate(8 14.6 6.5)"/><ellipse cx="18.2" cy="10.8" rx="2" ry="2.7" transform="rotate(20 18.2 10.8)"/><path d="M12.2 11.2c3 0 5.6 3.2 5.6 5.8 0 1.9-1.5 2.8-3.2 2.5-1-.2-1.6-.6-2.4-.6s-1.5.4-2.5.6c-1.7.3-3.2-.6-3.2-2.5 0-2.6 2.7-5.8 5.7-5.8z"/></svg>`,
};

function head(title) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="components.css">
<link rel="stylesheet" href="pages.css">
</head>`;
}

// THE top bar. The same markup on every route for every person. The only
// slot that knows who you are is the last one: Sign in, or the account menu.
function bar({ at = '', member = null } = {}) {
  const link = (href, key, label) => `<a href="${href}"${at === key ? ' aria-current="page"' : ''}>${label}</a>`;
  const end = member
    ? `<button class="bar__me" aria-haspopup="menu" aria-label="Account menu, ${member}"><span class="avatar">${member[0]}</span><span class="bar__me-name">${member}</span>${I.caret.replace('<svg', '<svg width="16" height="16"')}</button>`
    : `<a class="bar__sign" href="/sign-in">Sign in</a>`;
  return `<header class="bar">
  <div class="bar__in">
    <a class="bar__brand" href="/"><img src="${IMG.logo}" alt=""><span>ReunitePets</span></a>
    <nav class="bar__nav" aria-label="Main">
      ${link('/nearby', 'nearby', 'Nearby')}
      ${link('/volunteer', 'volunteer', 'Volunteer')}
      ${link('/pets', 'pets', 'My pets')}
      ${link('/shelters', 'shelters', 'Shelters')}
    </nav>
    <div class="bar__end">
      <a class="bar__report" href="/report">Report a pet</a>
      ${end}
    </div>
  </div>
</header>`;
}

// THE phone tab bar. Five places, the same for everyone.
function tabs({ at = '' } = {}) {
  const tab = (href, key, label, icon, cls = '') => `<a class="tab ${cls}" href="${href}"${at === key ? ' aria-current="page"' : ''}>${icon}<span>${label}</span></a>`;
  return `<nav class="tabs" aria-label="Main">
  ${tab('/', 'home', 'Home', I.home)}
  ${tab('/nearby', 'nearby', 'Nearby', I.nearby)}
  <a class="tab tab--report" href="/report"><span class="tab__plate">${I.plus}</span><span>Report</span></a>
  ${tab('/volunteer', 'volunteer', 'Volunteer', I.torch)}
  ${tab('/pets', 'pets', 'My pets', I.tag)}
</nav>`;
}

function foot() {
  return `<footer class="foot">
  <div class="wrap">
    <div class="foot__grid">
      <div class="foot__brand"><img src="${IMG.logo}" alt="">ReunitePets</div>
      <div><p class="foot__h">Report</p><a href="/report/lost">A lost pet</a><br><a href="/report/found">A found pet</a></div>
      <div><p class="foot__h">Near you</p><a href="/nearby">Lost and found</a><br><a href="/volunteer">Volunteer</a><br><a href="/shelters">Shelters</a></div>
      <div><p class="foot__h">More</p><a href="/pets">Health Book</a><br><a href="/for-shelters">Shelter portal</a><br><a href="/hub">The Hub</a><br><a href="/about">About</a></div>
    </div>
    <div class="foot__legal"><a href="/privacy">Privacy</a><a href="/legal/terms">Terms</a><a href="/contact">Contact</a><span style="margin-left:auto">© 2026 ReunitePets</span></div>
  </div>
</footer>`;
}

const page = ({ title, at, member, body, footer = true }) => `${head(title)}
<body>
${bar({ at, member })}
<main>
${body}
</main>
${footer ? foot() : '<div class="tabs-space"></div>'}
${tabs({ at })}
</body>
</html>
`;

// ---------- Max's search at 9:40 am, Saturday December 26 ----------
// Middle: marked by Avery at 6:30. East: Sarah, 7:25 to 8:10. South: Dana, out now.
// West: not searched, Max was seen there at 8:52, Mike went to that spot. North: not searched.
const MAX_AREAS = { middle: { g: 0.5 }, east: { g: 0.9 }, south: { now: true }, west: { next: true }, north: {} };
const OLIVE_AREAS = { middle: { g: 0.12 }, east: { g: 0.28 }, south: {}, west: {}, north: { next: true } };
const SEEN = { x: -0.165, y: 0.075 };
const YOU = { x: 0.44, y: -0.15 };

const stamp = (kind, label, time) => `<span class="stamp stamp--${kind}"><b>${kind === 'home' ? I.check : ''}${label}</b>${time ? `<i>${time}</i>` : ''}</span>`;
const sarama = (line) => `<div class="sarama"><img src="${IMG.logo}" alt="Sarama"><p>${line}</p></div>`;
const avatar = (n, cls = '') => `<span class="avatar ${cls}">${n[0]}</span>`;
// One line of the roll: a first name, what they are doing, and since when.
const who = (name, what, when, out = false) => `<li class="roll__row">${avatar(name, out ? 'avatar--out' : '')}<span class="roll__who"><b>${name}</b><span>${what}</span></span><span class="mono roll__when">${when}</span></li>`;
const MAX_ROLL = `<ul class="roll">
  ${who('Dana', 'Searching the south side', '9:12 am', true)}
  ${who('Mike', 'At the spot where Max was seen', '8:58 am', true)}
  ${who('Sarah', 'Searched the east side', '8:10 am')}
</ul>`;

// The close map: the circle of ground and the names on it.
function maxMap({ w, h, scale, theme, names = false, labels = true, key = false, bar = true, cy = 0, cx = 0, lostTag = true, sarahDx = 4, next = null, extra = [], pad, barTop = false, barRight = null }) {
  const L = labels === true ? [
    { text: 'Kinney Ave', x: 0.012, y: 0.31, rot: -90 },
    { text: 'S Lamar Blvd', x: 0.262, y: 0.2, rot: 68 },
    { text: 'Bluebonnet Ln', x: -0.228, y: -0.29, rot: -90 },
  ] : (labels || []);
  return mapSVG({
    w, h, scale, theme, cx, cy, pad,
    alt: "Map of Max's search: a circle of ground a quarter mile round Kinney Ave and Hether St, cut into five areas, with the names of the people searching.",
    labels: L,
    searches: [{ x: 0, y: 0, areas: next ? { ...MAX_AREAS, ...next } : MAX_AREAS, names }],
    seen: [{ ...SEEN, r: 0.06 }],
    lost: [{ x: 0, y: 0 }],
    tags: [
      ...(lostTag ? [{ kind: 'place', cls: 'tag--lostpt', anchor: 'b', x: 0, y: 0, dy: -13, text: 'Lost here', time: '6:05 am' }] : []),
      { kind: 'place', cls: 'tag--seenpt', anchor: 'b', x: SEEN.x, y: SEEN.y, dy: -13, dx: -6, text: 'Seen', time: '8:52 am' },
      { kind: 'person', out: true, x: SEEN.x, y: SEEN.y, dy: 24, dx: -8, text: 'Mike' },
      { kind: 'person', out: true, x: 0.0, y: -0.172, text: 'Dana' },
      { kind: 'person', x: 0.175, y: 0.0, dx: sarahDx, text: 'Sarah', time: '8:10' },
      ...extra,
    ],
    bar: bar ? { miles: 500 / 5280, text: '500 ft', top: barTop, right: barRight } : null,
    key: key ? `<div class="map__key"><span><i class="key key--fresh"></i>Searched</span><span><i class="key key--now"></i>Being searched</span><span><i class="key key--next"></i>Given out next</span></div>` : '',
  });
}

const DOORS = `<nav class="doors" aria-label="Start here">
  <a class="door door--go" href="/report/lost"><span class="dot dot--lost"></span><span><span class="door__t">My pet is lost</span><span class="door__s">Start a search now. No account.</span></span>${I.arrow}</a>
  <a class="door" href="/report/found"><span class="dot dot--found"></span><span><span class="door__t">I found a pet</span><span class="door__s">Post a photo. See lost pets that match.</span></span>${I.arrow}</a>
  <a class="door" href="/volunteer"><span class="ring"></span><span><span class="door__t">I want to help</span><span class="door__s">Get a text when a pet is lost near you.</span></span>${I.arrow}</a>
</nav>`;


module.exports = { DOORS, who, MAX_ROLL, IMG, I, head, bar, tabs, foot, page, stamp, sarama, avatar, maxMap, mapSVG, dial, MAX_AREAS, OLIVE_AREAS, SEEN, YOU };
