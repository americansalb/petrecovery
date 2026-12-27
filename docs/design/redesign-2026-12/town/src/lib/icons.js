// Inline icons: 24 px grid, 1.75 px round strokes, no fills except where a
// shape is a solid mark (the paw). One function per icon; size is the box.
const wrap = (d, size = 24, extra = '') => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

const I = {
  // the search circle: also the "Near me" tab
  dial: (s) => wrap('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.4"/><path d="M14.4 9.6l4-4M9.6 9.6l-4-4M14.4 14.4l4 4M9.6 14.4l-4 4"/>', s),
  // a flashlight: helping
  torch: (s) => wrap('<path d="M9 21h6v-9.5l2.2-3V5.5H6.8v3l2.2 3z"/><path d="M6.8 8.5h10.4"/><path d="M12 13.2v2.6"/><path d="M12 1.2v1.6M6.2 2.4l.9 1.4M17.8 2.4l-.9 1.4"/>', s),
  plus: (s) => wrap('<path d="M12 5v14M5 12h14"/>', s, 'stroke-width="2.25"'),
  paw: (s) => `<svg class="ic" width="${s || 24}" height="${s || 24}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="6.1" cy="10.4" rx="2" ry="2.6" transform="rotate(-18 6.1 10.4)"/><ellipse cx="10" cy="6.3" rx="2" ry="2.7" transform="rotate(-6 10 6.3)"/><ellipse cx="14.4" cy="6.3" rx="2" ry="2.7" transform="rotate(6 14.4 6.3)"/><ellipse cx="18.2" cy="10.4" rx="2" ry="2.6" transform="rotate(18 18.2 10.4)"/><path d="M12.2 11.3c-2.7 0-5.2 2.7-5.2 5.3 0 1.7 1.3 2.7 2.9 2.7 1 0 1.5-.4 2.3-.4s1.3.4 2.3.4c1.6 0 2.9-1 2.9-2.7 0-2.6-2.5-5.3-5.2-5.3z"/></svg>`,
  pawLine: (s) => wrap('<ellipse cx="6.1" cy="10.6" rx="1.6" ry="2.2" transform="rotate(-18 6.1 10.6)"/><ellipse cx="10" cy="6.6" rx="1.6" ry="2.3" transform="rotate(-6 10 6.6)"/><ellipse cx="14.4" cy="6.6" rx="1.6" ry="2.3" transform="rotate(6 14.4 6.6)"/><ellipse cx="18.2" cy="10.6" rx="1.6" ry="2.2" transform="rotate(18 18.2 10.6)"/><path d="M12.2 12c-2.5 0-4.7 2.4-4.7 4.7 0 1.5 1.1 2.4 2.6 2.4.9 0 1.4-.4 2.1-.4s1.2.4 2.1.4c1.5 0 2.6-.9 2.6-2.4 0-2.3-2.2-4.7-4.7-4.7z"/>', s, 'stroke-width="1.5"'),
  more: (s) => wrap('<path d="M4 7h16M4 12h16M4 17h16"/>', s),
  search: (s) => wrap('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', s),
  share: (s) => wrap('<path d="M12 15V3.5M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>', s),
  phone: (s) => wrap('<path d="M6.6 3.5h2.6l1.5 4-2 1.5a12 12 0 0 0 6.3 6.3l1.5-2 4 1.5v2.6A2.1 2.1 0 0 1 18.4 19.5 15 15 0 0 1 4.5 5.6 2.1 2.1 0 0 1 6.6 3.5z"/>', s),
  eye: (s) => wrap('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', s),
  check: (s) => wrap('<path d="M5 12.5l4.5 4.5L19 7.5"/>', s, 'stroke-width="2.25"'),
  chev: (s) => wrap('<path d="M9 5l7 7-7 7"/>', s),
  down: (s) => wrap('<path d="M6 9l6 6 6-6"/>', s),
  arrow: (s) => wrap('<path d="M4 12h15M13 6l6 6-6 6"/>', s),
  bell: (s) => wrap('<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/>', s),
  camera: (s) => wrap('<path d="M4 8h3.2l1.5-2.2h6.6L16.8 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.3"/>', s),
  sheet: (s) => wrap('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>', s),
  clock: (s) => wrap('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', s),
  sun: (s) => wrap('<circle cx="12" cy="12" r="3.6"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M5.6 18.4l1.5-1.5M16.9 7.1l1.5-1.5"/>', s),
  locate: (s) => wrap('<path d="M20.5 3.5L3.5 10.6l6.8 3.1 3.1 6.8z"/>', s),
  pin: (s) => wrap('<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>', s),
  msg: (s) => wrap('<path d="M4 5h16v11H9.5L5 19.5V16H4z"/>', s),
  house: (s) => wrap('<path d="M3.5 11.5L12 4l8.5 7.5"/><path d="M6 10v9.5h12V10"/><path d="M10 19.5v-5h4v5"/>', s),
  print: (s) => wrap('<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="1"/><path d="M7 14h10v6.5H7z"/>', s),
  walk: (s) => wrap('<circle cx="13" cy="4.5" r="1.7"/><path d="M10 21l2-6-2.5-2.5 1-5 3 1.5 2 3h3"/><path d="M10.5 7.5L7.5 9.5v3M12.5 15l2 2.5V21"/>', s),
  user: (s) => wrap('<circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>', s),
  x: (s) => wrap('<path d="M6 6l12 12M18 6L6 18"/>', s),
  layers: (s) => wrap('<path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8z"/><path d="M3.5 12.5l8.5 4.5 8.5-4.5"/>', s),
  pill: (s) => wrap('<rect x="3.2" y="8.2" width="17.6" height="7.6" rx="3.8" transform="rotate(-35 12 12)"/><path d="M9.8 8.9l4.4 6.2"/>', s),
  qr: (s) => wrap('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM20 14v1M14 19.5v.5"/>', s),
};

module.exports = I;
