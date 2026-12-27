'use strict';
/** Shared parts: the bar, the tab bar, the footer, icons, chips, and the search data every screen draws from. */
const M = require('./map');

const A = 'file:///tmp/claude-0/s/133163079455/scratchpad/mock-assets';

/* ---------- icons: inline, one weight ---------- */
const svg = (d, vb = 24, extra = '') => `<svg viewBox="0 0 ${vb} ${vb}" width="${vb}" height="${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  go: `<svg class="verb__go" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="3.2" aria-hidden="true"><path d="M4 17h24M18.5 7.5 28 17l-9.5 9.5"/></svg>`,
  arrow: svg('<path d="M4 12h15M13 6l6 6-6 6"/>'),
  chev: svg('<path d="m9 5 7 7-7 7"/>'),
  down: svg('<path d="m6 9 6 6 6-6"/>'),
  pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.400-6.5 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>'),
  eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', 24, 'class="eye"'),
  check: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 6.400 2.700 2.700L10 3.400"/></svg>`,
  share: svg('<path d="M12 15V3.500M7.500 7.500 12 3l4.500 4.500M5 12.500V20h14v-7.500"/>'),
  phone: svg('<path d="M5 4h4l1.500 4.500-2.200 1.500a11 11 0 0 0 5.700 5.700l1.500-2.200L20 15v4a1.500 1.500 0 0 1-1.500 1.500C10.500 20.500 3.500 13.500 3.500 5.500A1.500 1.500 0 0 1 5 4z"/>'),
  print: svg('<path d="M7 9V3.500h10V9M7 17.500H4.500v-7h15v7H17M7 14.500h10v6H7z"/>'),
  msg: svg('<path d="M4 5h16v11H9.500L5 19.500V16H4z"/>'),
  bell: svg('<path d="M6 16.500V11a6 6 0 1 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/>'),
  book: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>'),
  paw: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><ellipse cx="6.300" cy="10.200" rx="2" ry="2.700"/><ellipse cx="10.200" cy="6.200" rx="2" ry="2.800"/><ellipse cx="14.800" cy="6.200" rx="2" ry="2.800"/><ellipse cx="18.700" cy="10.200" rx="2" ry="2.700"/><path d="M12.500 11.500c2.600 0 5 3.200 5 5.600 0 1.700-1.300 2.500-2.700 2.500-1 0-1.600-.5-2.300-.5s-1.300.500-2.300.500c-1.400 0-2.700-.800-2.700-2.500 0-2.400 2.400-5.600 5-5.600z"/></svg>`,
  clock: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'),
  alert: svg('<path d="M12 4 21 19.500H3z"/><path d="M12 10v4.500M12 17v.300"/>'),
  copy: svg('<path d="M9 9h10.500v10.500H9z"/><path d="M5 15V4.500h10.500"/>'),
};
// Tidy the icon paths: numbers were written with three decimals for clarity; keep them as they are.

/* ---------- status ---------- */
const chip = (kind, text) => {
  const mark = { lost: '<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="4" fill="currentColor"/></svg>', found: '<svg viewBox="0 0 12 12"><path d="M6 1 11 6 6 11 1 6z" fill="currentColor"/></svg>', home: I.check, seen: '<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="2.600" fill="currentColor"/><circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" stroke-width="1.300" stroke-dasharray="2 1.600"/></svg>', on: '<svg viewBox="0 0 12 12"><path d="M6 6 10.200 1.800A6 6 0 0 1 10.200 10.200Z" fill="currentColor"/><circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" stroke-width="1.300"/></svg>', plain: '' }[kind];
  return `<span class="chip chip--${kind}">${mark}${text}</span>`;
};

/* ---------- the search everything draws from: Biscuit, lost 7:40 am, now 10:04 am ---------- */
const BISCUIT = { mid: { state: 'done', strength: 0.95 }, n: { state: 'busy' }, e: { state: 'next' }, s: { state: 'done', strength: 0.4 }, w: { state: 'none' } };
const MISO = { mid: { state: 'next' }, n: { state: 'none' }, e: { state: 'none' }, s: { state: 'none' }, w: { state: 'none' } };
const SEEN = { wx: -830, wy: 240 }; // W Annie St near S 5th St, in feet from where Biscuit was lost

/* ---------- the bar and the tab bar: one source, so no two screens can differ ---------- */
const VERBS = [
  ['lost', 'I lost a pet', 'Lost a pet', 'lost.html'],
  ['found', 'I found a pet', 'Found a pet', 'found.html'],
  ['help', 'I want to help', 'Help', 'help-active.html'],
];
function bar({ here = '', member = null }) {
  const acct = member
    ? `<a class="bar__me" href="member.html" aria-label="Your account"><span>${member}</span><b>${member[0]}</b></a>`
    : `<a class="bar__signin" href="#">Sign in</a><a class="bar__join" href="#">Join</a>`;
  return `<header class="bar">
  <a class="bar__brand" href="home.html"><img src="${A}/logo-192.png" alt="">ReunitePets</a>
  <nav class="bar__verbs" aria-label="Main">${VERBS.map(([k, say, , href]) => `<a href="${href}"${here === k ? ' class="is-here"' : ''}>${M.picto(k, 20)}${say}</a>`).join('')}</nav>
  <div class="bar__acct">${acct}</div>
</header>`;
}
function tabs({ here = '' }) {
  const items = [['home', 'Home', 'home.html'], ...VERBS.map(([k, , short, href]) => [k, short, href])];
  return `<nav class="tabs" aria-label="Main">${items.map(([k, label, href]) => `<a href="${href}"${here === k ? ' class="is-here"' : ''}>${M.picto(k)}${label}</a>`).join('')}</nav>`;
}
function foot() {
  return `<footer class="foot">
  <div class="foot__brand"><img src="${A}/logo-192.png" alt="">ReunitePets <span>Search and rescue for lost pets</span></div>
  <div class="foot__say">${VERBS.map(([, say, , href]) => `<a href="${href}">${say}</a>`).join('')}</div>
  <div class="foot__more"><a href="#">Health Book</a><a href="#">Shelters and rescues</a><a href="#">The Hub</a><a href="#">How to search</a><a href="#">About</a></div>
  <div class="foot__legal"><span>© 2026 ReunitePets</span><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></div>
</footer>`;
}

function page({ title, body, here = '', member = null, cls = '', noFoot = false, extraHead = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="verbs.css">
${extraHead}
</head>
<body class="${cls}">
${bar({ here, member })}
${body}
${noFoot ? '' : foot()}
${tabs({ here })}
</body>
</html>
`;
}

/* ---------- a pet in a list ---------- */
function pet({ photo, kind = 'lost', status, since, far = '', name, what, where, state = '', href = '#' }) {
  return `<a class="pet" href="${href}">
  <img class="pet__photo" src="${A}/${photo}" alt="">
  <div>
    <div class="pet__top">${chip(kind, status)}<span class="since">${since}</span>${far ? `<span class="pet__far">${far}</span>` : ''}</div>
    <h3 class="pet__name">${name} <span>${what}</span></h3>
    <p class="pet__where">${where}</p>
    ${state ? `<p class="pet__state">${state}</p>` : ''}
  </div>
</a>`;
}

const sarama = (line) => `<div class="sarama"><img src="${A}/sarama-480.png" alt="Sarama"><p>${line}</p></div>`;

module.exports = { A, I, chip, BISCUIT, MISO, SEEN, VERBS, bar, tabs, foot, page, pet, sarama, svg };
