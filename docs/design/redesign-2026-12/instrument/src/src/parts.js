'use strict';
/* The pieces every screen shares: the bar, the tab bar, the footer, icons, marks, chips. */
const { dial } = require('./chart');

const A = '/tmp/claude-0/s/133163079455/scratchpad/mock-assets';

const ICONS = {
  home: '<path d="M4 11.2 12 4l8 7.2V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  torch: '<path d="M7.5 3h9v3.2c0 1.7-2 2-2 4V20a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-9.8c0-2-2-2.3-2-4z"/><path d="M7.5 6.2h9M12 12.2v2.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  share: '<path d="M12 15V3.5M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>',
  phone: '<path d="M5.5 4h3.6l1.7 4.6-2.2 1.5a11.5 11.5 0 0 0 5.3 5.3l1.5-2.2 4.6 1.7v3.6a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 4 5.6 1.5 1.5 0 0 1 5.5 4z"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.500a2.2 2.2 0 0 0 4 0"/>',
  print: '<path d="M7 8V4h10v4M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2"/><path d="M7 14h10v6H7z"/>',
  msg: '<path d="M4 5h16v11H9.500L4 20z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
  alert: '<path d="M12 4 21 20H3z"/><path d="M12 10v4.200M12 17v.1"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  locate: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.500v3M12 18.500v3M2.5 12h3M18.5 12h3"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  book: '<path d="M5 5.500A2.5 2.5 0 0 1 7.5 3H19v15H7.500A2.5 2.5 0 0 0 5 20.500z"/><path d="M5 20.500A2.5 2.5 0 0 0 7.5 21H19v-3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  ring: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/><path d="m5.990 5.990 3.750 3.750M18.010 5.990l-3.750 3.750M5.990 18.010l3.750-3.750M18.010 18.010l-3.750-3.750"/>',
  car: '<path d="M4 16v-3.500l2-5h12l2 5V16M4 16h16M4 16v2.500M20 16v2.5"/><circle cx="7.5" cy="13.5" r=".8" fill="currentColor"/><circle cx="16.5" cy="13.5" r=".8" fill="currentColor"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
};
const icon = (name, size = 20, cls = '') => `<svg class="i ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

/** The marks of the chart, reused wherever a state is named. One shape and one color to a meaning. */
const MARKS = {
  lost: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="var(--lost)" fill-opacity=".2"/><circle cx="8" cy="8" r="4.2" fill="var(--lost)" stroke="var(--sheet)" stroke-width="1.4"/></svg>`,
  found: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 14.5 8 8 14.5 1.5 8z" fill="var(--found)" stroke="var(--sheet)" stroke-width="1.2"/></svg>`,
  home: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7.2" fill="var(--home)"/><path d="m4.7 8.3 2.2 2.2 4.4-4.7" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seen: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.7" fill="var(--seen)" fill-opacity=".14" stroke="var(--seen)" stroke-width="1.2" stroke-dasharray="2.6 2"/><circle cx="8" cy="8" r="3.2" fill="var(--seen)"/></svg>`,
  on: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="1" fill="var(--on)" fill-opacity=".16" stroke="var(--on)" stroke-width="1.5" stroke-dasharray="3 2.2"/></svg>`,
  done: (s, op = 0.7) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="1" fill="var(--done)" fill-opacity="${op}" stroke="var(--done-ink)" stroke-width="1.1"/></svg>`,
  none: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="1" fill="var(--ink)" fill-opacity=".04" stroke="var(--ink)" stroke-opacity=".55" stroke-width="1.1"/></svg>`,
  next: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="1" fill="var(--ink)" fill-opacity=".1" stroke="var(--ink)" stroke-width="2.2"/></svg>`,
  ring: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="var(--ink)" stroke-width="1.3" stroke-dasharray="1.5 2.7" stroke-linecap="round"/><circle cx="8" cy="8" r="2.3" fill="var(--ink)"/></svg>`,
  dial: (s) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="var(--ink)" stroke-width="1.2"><circle cx="8" cy="8" r="6.9"/><circle cx="8" cy="8" r="2.6"/><path d="m3.120 3.120 3.040 3.040M12.880 3.120 9.840 6.160M3.120 12.880l3.040-3.040M12.880 12.880 9.840 9.840"/></svg>`,
};
const mark = (kind, size = 14, arg) => MARKS[kind](size, arg);

const chip = (kind, text, solid = false) => `<span class="chip${solid ? ' chip--solid chip--' + kind : ''}">${solid ? '' : mark(kind, 12)}${text}</span>`;

const paw = (on = true, size = 18) => `<svg class="paw${on ? ' is-on' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="5.6" cy="10.4" rx="2" ry="2.7" transform="rotate(-18 5.6 10.4)"/><ellipse cx="9.7" cy="6.3" rx="2" ry="2.8" transform="rotate(-6 9.7 6.3)"/><ellipse cx="14.3" cy="6.3" rx="2" ry="2.8" transform="rotate(6 14.3 6.3)"/><ellipse cx="18.4" cy="10.4" rx="2" ry="2.7" transform="rotate(18 18.4 10.4)"/><path d="M12 11.600c-3 0-5.6 2.7-5.6 5.2 0 1.7 1.2 2.6 2.7 2.6 1.3 0 1.9-.6 2.9-.6s1.6.6 2.9.6c1.5 0 2.7-.9 2.7-2.6 0-2.5-2.6-5.2-5.6-5.200z"/></svg>`;

/* ------------------------------------------------------------------ chrome */

// The bar's links, in order. The same for every person on every route.
const LINKS = [
  { key: 'board', label: 'Lost &amp; found', href: 'board.html' },
  { key: 'volunteer', label: 'Volunteer', href: 'help-active.html' },
  { key: 'shelters', label: 'Shelters', href: '#' },
  { key: 'book', label: 'Health Book', href: '#' },
];
// The phone's tab bar, in order. The same for every person on every route.
const TABS = [
  { key: 'home', label: 'Home', icon: 'home', href: 'home.html' },
  { key: 'board', label: 'Lost &amp; found', icon: 'search', href: '#' },
  { key: 'volunteer', label: 'Volunteer', icon: 'torch', href: 'help-active.html' },
];

function bar({ current = '', member = null } = {}) {
  const slot = member
    ? `<a class="bar__me" href="member.html" aria-label="${member.name}: account, ${member.count} need you"><span class="bar__count">${member.count}</span><span class="avatar">${member.name[0]}</span></a>`
    : '<a class="bar__sign" href="#">Sign in</a>';
  return `<header class="bar"><div class="bar__in">
  <a class="brand" href="home.html"><img src="${A}/logo-192.png" width="36" height="36" alt=""><span>ReunitePets</span></a>
  <nav class="bar__links" aria-label="Main">${LINKS.map((l) => `<a href="${l.href}"${l.key === current ? ' aria-current="page"' : ''}>${l.label}</a>`).join('')}</nav>
  <div class="bar__right"><a class="bar__report" href="#">${icon('plus', 18)}Report a pet</a>${slot}<button class="bar__menu" aria-label="Menu">${icon('menu', 24)}</button></div>
</div></header>`;
}

function tabs({ current = '' } = {}) {
  return `<nav class="tabs" aria-label="Main">${TABS.map((t) => `<a class="tab${t.key === current ? ' is-on' : ''}" href="${t.href}"${t.key === current ? ' aria-current="page"' : ''}>${icon(t.icon, 24)}<span>${t.label}</span></a>`).join('')}<a class="tab tab--report" href="#"><span>${icon('plus', 20)}Report</span></a></nav>`;
}

function footer() {
  return `<footer class="foot"><div class="foot__in">
  <div class="foot__brand"><a class="brand" href="home.html"><img src="${A}/logo-192.png" width="36" height="36" alt=""><span>ReunitePets</span></a><p>Search and rescue for lost pets, run by neighbors.</p></div>
  <nav aria-label="Search"><h2 class="mono">Search</h2><a href="#">Report a lost pet</a><a href="#">Report a found pet</a><a href="#">Lost &amp; found</a><a href="#">Volunteer</a></nav>
  <nav aria-label="More"><h2 class="mono">More</h2><a href="#">Health Book</a><a href="#">Shelters near you</a><a href="#">Shelter portal</a><a href="#">The Hub</a></nav>
  <nav aria-label="ReunitePets"><h2 class="mono">ReunitePets</h2><a href="#">About</a><a href="#">Contact</a><a href="#">Privacy</a><a href="#">Terms</a></nav>
  <p class="foot__legal mono">© 2026 ReunitePets.org · support@petrecovery.org</p>
</div></footer>`;
}

function page({ title, current = '', member = null, body, cls = '', chrome = true, foot = true }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="components.css">
<script>if (/full/.test(location.search)) document.documentElement.classList.add('is-full');</script>
</head>
<body class="${cls}">
${chrome ? bar({ current, member }) : ''}
<main>
${body}
</main>
${foot ? footer() : ''}
${chrome ? tabs({ current }) : ''}
</body>
</html>
`;
}

module.exports = { A, icon, mark, chip, paw, bar, tabs, footer, page, dial, LINKS, TABS };
