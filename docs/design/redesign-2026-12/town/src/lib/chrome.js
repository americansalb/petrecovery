// The global chrome, written once and used unchanged by every page:
// the top bar, the phone tab bar and the footer. `current` only moves the
// underline; `member` only fills the one session slot (Sign in, or the bell
// and the account menu's face). Nothing else about either bar can vary.
const I = require('./icons');

const ASSET = '/tmp/claude-0/s/133163079455/scratchpad/mock-assets';
const img = (name) => `${ASSET}/${name}`;

const CENTER_LINKS = Object.freeze([
  ['near', 'Near me'],
  ['help', 'Help'],
  ['lost', 'Lost &amp; found'],
  null, // a hairline: what follows is not search and rescue
  ['shelters', 'Shelters'],
  ['care', 'Pet care'],
]);

const TABS = Object.freeze([
  ['near', 'Near me', 'dial'],
  ['help', 'Help', 'torch'],
  ['report', 'Report', 'plus'],
  ['care', 'Pet care', 'pawLine'],
  ['more', 'More', 'more'],
]);

function topBar({ current = '', member = null } = {}) {
  const links = CENTER_LINKS.map((l) => (l ? `<a class="bar-link" href="#"${l[0] === current ? ' aria-current="page"' : ''}>${l[1]}</a>` : '<span class="bar-sep"></span>')).join('');
  const slot = member
    ? `<a class="bar-bell" href="#" aria-label="Needs you: ${member.count}">${I.bell(22)}<b>${member.count}</b></a><a class="bar-me" href="#" aria-label="Your account"><span>${member.initial}</span></a>`
    : `<a class="bar-signin" href="#">Sign in</a>`;
  return `<header class="bar">
  <a class="bar-brand" href="#"><img src="${img('logo-192.png')}" alt=""><span>ReunitePets</span></a>
  <nav class="bar-links" aria-label="Main">${links}</nav>
  <div class="bar-right"><a class="bar-report" href="#">${I.plus(18)}Report a pet</a>${slot}</div>
</header>`;
}

function tabBar({ current = '' } = {}) {
  return `<nav class="tabs" aria-label="Main">${TABS.map(([key, label, icon]) => {
    if (key === 'report') return `<a class="tab tab-report" href="#"><span class="tab-plus">${I.plus(18)}</span><span>${label}</span></a>`;
    return `<a class="tab" href="#"${key === current ? ' aria-current="page"' : ''}>${I[icon](24)}<span>${label}</span></a>`;
  }).join('')}</nav>`;
}

function footer() {
  return `<footer class="foot"><div class="foot-in">
  <div><div class="foot-brand"><img src="${img('logo-192.png')}" alt="">ReunitePets</div><p>Search and rescue for lost pets, done by the people who live nearby. Free to use.</p></div>
  <div><h4>Do something</h4><ul><li><a href="#">Report a lost pet</a></li><li><a href="#">Report a found pet</a></li><li><a href="#">Help near you</a></li><li><a href="#">Get alerts near home</a></li></ul></div>
  <div><h4>Places</h4><ul><li><a href="#">Austin, TX</a></li><li><a href="#">Find another town</a></li><li><a href="#">Shelters near you</a></li><li><a href="#">Lost &amp; found, everywhere</a></li></ul></div>
  <div><h4>More</h4><ul><li><a href="#">Pet care and the Health Book</a></li><li><a href="#">For shelters and rescues</a></li><li><a href="#">The Hub</a></li><li><a href="#">About</a></li></ul></div>
  <div class="foot-legal"><span>2026 ReunitePets</span><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></div>
</div></footer>`;
}

/** A whole page. css is the page's own few rules; body its markup between the bars. */
function doc({ title, body, css = '', current = '', member = null, bodyClass = '', bars = true, foot = true }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="components.css">
${css ? `<style>\n${css}\n</style>` : ''}
</head>
<body id="full" class="${bars ? 'has-tabs ' : ''}${bodyClass}">
${bars ? topBar({ current, member }) : ''}
${body}
${foot ? footer() : ''}
${bars ? tabBar({ current }) : ''}
</body>
</html>
`;
}

module.exports = { ASSET, img, topBar, tabBar, footer, doc, CENTER_LINKS, TABS };
