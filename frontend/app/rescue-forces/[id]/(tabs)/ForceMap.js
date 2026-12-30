'use client';

/**
 * A Rescue Force's map (client-only Leaflet): its area, its pets, and the
 * ground of each open search.
 *
 * The area is outlined in yellow over a dark edge, and everything outside
 * it is dimmed, so "inside the yellow line" is the force's area at a
 * glance. The outline is the town's (customBoundary), or the force's
 * circle. Each pet is its photo in a ring of its color (app/lib/petColors.js),
 * with a check mark when it is home. A pin opens the pet's page.
 *
 * A search's circle is a few hundred metres across, which at the size of a
 * town is smaller than the pet's own pin. So from far out a lost pet's pin
 * wears a dial: the middle and the sides of its search, each green by how
 * lately it was searched (the search screen's own `searchStrength`, which
 * fades over a day) and dashed where someone has taken it. A dot on the
 * rim is the way the latest sighting lies. The dial is a picture of the
 * search, not a map of it. Zoomed in (`CLOSE_ZOOM` and past it) the dial
 * goes and the ground itself is drawn to scale, each area saying on hover
 * when it was last searched.
 *
 * One search is drawn at a time: the open pet's, or else the pet the card
 * is about. Drawn all at once, the searches of pets lost near each other
 * lay across one another (founder, 2026-12-27, of the live map: "thsi is
 * unnaceptable"). And pins that would cover each other at the zoom the map
 * is at are one pin with a count; a tap lists the pets, each of which opens
 * in place (app/lib/pinStacks.js).
 *
 * Nothing here places another person: the site knows who took an area and
 * when, not where anyone is (founder, 2026-12-26). A taken area says
 * "taken" and how long ago. The one dot that is a person is the reader's
 * own, while they are out on an area they took (`pet.me`): their own
 * browser's reading, handed in by the page, drawn for them and sent
 * nowhere (founder, 2026-12-27: "i just need quick access to my controls
 * and see my location"). This file reads no position itself.
 *
 * While someone says where they saw the pet (`pet.placing`), a tap on the
 * map is the place and its pin can be dragged (`onPlace`, `pet.pin`): the
 * sighting's card on the pet's page has no map of its own, because this
 * is the map (founder, 2026-12-27: "Sighting in page").
 *
 * An area of the search that is drawn can be tapped (`onArea`): the pet's
 * page opens that area's card in place, so someone can pick ground from
 * the map (founder, 2026-12-27: "It should be simple ... like I can click
 * here"). `pet.mark` names the area to search next, the one whose card is
 * open and the one this person took, and each is drawn so.
 *
 * A pet's page is this same map flown in to the pet (founder, 2026-12-27:
 * "They have to be like a part of one"). `pet` names the open pet: the map
 * flies to its search, draws its ground whatever the zoom, writes each
 * side's name and when it was searched on the ground itself, and marks
 * every place the pet was seen. When `pet` goes, the map flies back out to
 * the whole area. A pet no force has yet is drawn the same way, with no
 * area round it (`force` null).
 *
 * The forces around this one are on the map too (`around`), each one's
 * ground in a quiet line of its own with its name and how many pets it is
 * looking for, and ours in the yellow line (founder, 2026-12-27: "we
 * should be showing adjacent rescue forces as well ... but highlighting
 * ours ... since pets don't respect boundaries"). A name keeps to the part
 * of the map no panel covers, at the edge towards the force it names, so
 * a neighbour whose ground is off the screen is still one tap away
 * (`onForce`). The names go while a pet is open or the map is in close,
 * and a phone, whose map has no room for them, lists the forces under the
 * map instead.
 *
 * Pet names come from reports, and a force's name from whoever started
 * it, so pins, labels and the words shown on hover are DOM nodes with
 * text and attributes set one by one, never HTML strings (Leaflet sets a
 * string it is given as HTML). The dial is numbers only.
 */

import { agoWords } from '@/app/lib/glance';
import { SATELLITE_ATTRIBUTION, SATELLITE_LABELS_URL, SATELLITE_URL, TILE_MAX_ZOOM, TILE_URL, tileLayerOptions } from '@/app/lib/maps/tiles';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PET_COLOR } from '@/app/lib/petColors';
import { RING, heartOf, outlineOf, pointAt } from '@/app/lib/searchCircle';
import { lostWords, placeNames } from '@/app/lib/nearNames';
import { placeGroundLabels, wordBoxes, wordsAcross } from '@/app/lib/groundLabels';
import { stackPins, stackKey, stackParts } from '@/app/lib/pinStacks';
import { ME_NEAR_M, ME_VIEW_M } from '@/app/lib/areaSearch';
import { timeAgo } from '@/app/lib/caseLabels';

const WORLD = [
  [89, -179.99],
  [89, 179.99],
  [-89, 179.99],
  [-89, -179.99],
];

/** From this zoom in, a search's ground is drawn to scale and the dial is put away. */
export const CLOSE_ZOOM = 15;
const GREEN = '#059669';
const TAKEN = '#0f766e';
/** The area to search next, and the one whose card is open. */
const NEXT = '#ca8a04';
const PICKED = '#a16207';

/** A pin's color is what the pet is (app/lib/petColors.js). `tint`: the one animal of its own page, where there is nothing to tell it from. */
const pinColor = (pet) => pet.tint || PET_COLOR[pet.status] || PET_COLOR.closed;

/** A circle as a ring of [lat, lng], for a force with no town outline. */
function circleRing(lat, lng, miles, steps = 72) {
  const dLat = miles / 69;
  const dLng = miles / (69 * Math.cos((lat * Math.PI) / 180));
  const ring = [];
  for (let i = 0; i < steps; i++) {
    const a = (2 * Math.PI * i) / steps;
    ring.push([lat + dLat * Math.sin(a), lng + dLng * Math.cos(a)]);
  }
  return ring;
}

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

/** A small line icon of one path, made as nodes. */
function lineIcon(d, size, width, className) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const set = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: className };
  Object.entries(set).forEach(([name, value]) => svg.setAttribute(name, String(value)));
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.appendChild(path);
  return svg;
}
const SHIELD = 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z';
const CHEVRON = 'm9 18 6-6-6-6';
const EYE = 'M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6';

/**
 * How many neighbouring forces the map names. On a phone it names none: the map there is a few fingers tall and
 * our own area fills the room its buttons leave, so a name lay on our own ground and on the pets' pins. A phone
 * lists the forces around under the map instead (PetsTab.js); their ground is drawn on both.
 */
const NEAR_SHOWN = 6;

/**
 * A neighbouring force's name on the map, a link to its page: its name
 * and how many pets it is looking for, beside a shield.
 */
function nearChip(n) {
  const link = node('a', 'rf-near');
  link.href = `/rescue-forces/${encodeURIComponent(n.id)}`;
  link.setAttribute('aria-label', `${n.name}, ${lostWords(n.lost)}`);
  const badge = node('span', 'rf-near-badge');
  badge.appendChild(lineIcon(SHIELD, 15, 2, 'rf-near-shield'));
  link.appendChild(badge);
  const words = node('span', 'rf-near-words');
  words.appendChild(node('span', 'rf-near-name', n.name));
  words.appendChild(node('span', `rf-near-lost ${n.lost > 0 ? 'is-some' : 'is-none'}`, lostWords(n.lost)));
  link.appendChild(words);
  link.appendChild(lineIcon(CHEVRON, 15, 2.4, 'rf-near-go'));
  // A plain click is the marker's (which ignores the click ending a drag).
  link.addEventListener('click', (e) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) e.preventDefault();
  });
  return link;
}


/** The way from one point to another, in degrees clockwise from north. */
function bearing(from, to) {
  const dLat = to.lat - from.lat;
  const dLng = (to.lng - from.lng) * Math.cos((from.lat * Math.PI) / 180);
  return ((Math.atan2(dLng, dLat) * 180) / Math.PI + 360) % 360;
}

const at = (cx, cy, r, deg) => {
  const t = (deg * Math.PI) / 180;
  return `${(cx + r * Math.sin(t)).toFixed(1)} ${(cy - r * Math.cos(t)).toFixed(1)}`;
};

/** An arc of the dial, from bearing `a` clockwise to `b`, a degree and a half shy at each end so neighbours do not touch. */
function arc(r, a, b) {
  const span = (((b - a) % 360) + 360) % 360 || 360;
  if (span >= 360) return `M${at(50, 50, r, 0)} A${r} ${r} 0 1 1 ${at(50, 50, r, 180)} A${r} ${r} 0 1 1 ${at(50, 50, r, 360)}`;
  const from = a + 1.5;
  const to = a + span - 1.5;
  return `M${at(50, 50, r, from)} A${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${at(50, 50, r, to)}`;
}

/**
 * The dial round a lost pet's pin: one arc to an area. The middle is the
 * ring next to the photo, the sides the wide ring, the outer areas (once a
 * search is widened) the thin one outside. Numbers only: nothing a person
 * typed goes into this markup.
 */
function dialFor(search) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'rf-dial');
  svg.setAttribute('aria-hidden', 'true');
  const RINGS = { [RING.MIDDLE]: [26.5, 5], [RING.SIDE]: [36, 10], [RING.OUTER]: [45, 5] };
  let html = '';
  for (const area of search.areas) {
    const spec = RINGS[area.ring];
    if (!spec) continue;
    const [r, w] = spec;
    const d = arc(r, area.a, area.b);
    html += `<path d="${d}" fill="none" stroke="#0f172a" stroke-opacity="0.32" stroke-width="${w + 1.5}"/>`;
    if (area.taken) {
      html += `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="${w}"/><path class="rf-taken" d="${d}" fill="none" stroke="${TAKEN}" stroke-width="${w}" stroke-dasharray="5 3"/>`;
    } else if (area.strength > 0) {
      html += `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="${w}"/><path d="${d}" fill="none" stroke="${GREEN}" stroke-opacity="${(0.25 + 0.7 * area.strength).toFixed(2)}" stroke-width="${w}"/>`;
    } else {
      html += `<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="0.92" stroke-width="${w}"/>`;
    }
  }
  if (search.seen?.fresh) {
    const way = bearing(search.center, search.seen);
    const [x, y] = at(50, 50, 44, way).split(' ');
    html += `<circle cx="${x}" cy="${y}" r="4.5" fill="${PET_COLOR.seen}" stroke="#ffffff" stroke-width="2"/>`;
  }
  svg.innerHTML = html;
  return svg;
}

/** "Taken 12 minutes ago", with who where names go: what the site knows about a taken area. */
function takenWords(area) {
  const ago = timeAgo(area.since);
  const who = Array.isArray(area.who) && area.who.length ? area.who.slice(0, 2).join(' and ') : '';
  return who ? `${who} took it ${ago}` : `Taken ${ago}`;
}

/** What an area says on hover: its name, and when it was last searched or taken. */
function areaWords(area) {
  if (area.taken) return `${area.name}: ${takenWords(area).replace(/^Taken/, 'taken')}`;
  if (area.searchedAt) return `${area.name}: ${area.strength > 0 ? 'searched' : 'last searched'} ${timeAgo(area.searchedAt)}`;
  return `${area.name}: not searched yet`;
}

/** When an area was searched or taken, in a few words, to write on the ground under its name. */
function areaState(area, mine = false) {
  if (mine) return 'your area';
  if (area.taken) return takenWords(area).replace(/^Taken/, 'taken');
  if (area.searchedAt) return `${area.strength > 0 ? 'searched' : 'last searched'} ${timeAgo(area.searchedAt)}`;
  return 'not searched yet';
}

/** A pet's own page. An animal someone saw and does not have (`url`) has one of another kind: /seen/[id]. */
const hrefOf = (pet) => pet.url || `/cases/${encodeURIComponent(pet.caseNumber)}`;

function pinFor(pet, search) {
  const link = node('a', `force-pet-pin is-${pet.status}`);
  link.href = hrefOf(pet);
  link.setAttribute('aria-label', `${pet.name}, ${pet.when}`);
  link.title = pet.name;
  link.style.borderColor = pinColor(pet);
  if (pet.photo) {
    const img = node('img');
    img.alt = '';
    img.src = pet.photo;
    img.addEventListener('error', () => {
      img.remove();
      link.appendChild(node('span', 'force-pet-letter', (pet.name || '?').charAt(0).toUpperCase()));
    });
    link.appendChild(img);
  } else {
    link.appendChild(node('span', 'force-pet-letter', (pet.name || '?').charAt(0).toUpperCase()));
  }
  // A plain click is the marker's (which ignores the click ending a drag).
  link.addEventListener('click', (e) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) e.preventDefault();
  });
  const wrap = node('div', 'force-pet-wrap');
  wrap.style.setProperty('--rf-pin', pinColor(pet));
  if (search?.areas?.length) wrap.appendChild(dialFor(search));
  wrap.appendChild(link);
  if (pet.status === 'home') wrap.appendChild(node('span', 'force-pet-check'));
  // Shown beside the pin while this pet is the one the card is about.
  if (search?.seen?.fresh) wrap.appendChild(node('span', 'rf-map-label is-seen', `Seen ${timeAgo(search.seen.at)}`));
  const taken = search?.areas?.find((a) => a.taken && a.ring !== RING.SEEN);
  if (taken) wrap.appendChild(node('span', 'rf-map-label is-taken', `${taken.name}: ${takenWords(taken).replace(/^Taken/, 'taken')}`));
  return wrap;
}

/** Pets on one spot: the first one's pin, up to two more showing behind it, and how many there are. */
function stackFor(members) {
  const wrap = pinFor(members[0], null);
  wrap.classList.add('is-stack');
  const link = wrap.querySelector('a.force-pet-pin');
  link.setAttribute('aria-label', `${members.length} pets here: ${members.map((m) => m.name).join(', ')}`);
  link.title = `${members.length} pets here`;
  const behind = members.slice(1, 3);
  behind.forEach((m, i) => {
    const face = node('span', 'force-pet-behind');
    face.style.setProperty('--i', String(i + 1));
    face.style.borderColor = PET_COLOR[m.status] || PET_COLOR.closed;
    if (m.photo) {
      const img = node('img');
      img.alt = '';
      img.src = m.photo;
      img.addEventListener('error', () => img.remove());
      face.appendChild(img);
    }
    wrap.insertBefore(face, wrap.firstChild);
  });
  wrap.style.setProperty('--behind', String(behind.length));
  wrap.appendChild(node('span', 'force-pet-count', String(members.length)));
  return wrap;
}

/** The pets of a stack as a list. A row is a link to the pet's page; a plain tap opens the pet in place. */
function listFor(members, open) {
  const box = node('div', 'rf-stack-list');
  box.appendChild(node('div', 'rf-stack-title', `${members.length} pets here`));
  members.forEach((m) => {
    const row = node('a', 'rf-stack-row');
    row.href = hrefOf(m);
    if (m.photo) {
      const img = node('img');
      img.alt = '';
      img.src = m.photo;
      img.addEventListener('error', () => img.replaceWith(node('span', 'rf-stack-letter', (m.name || '?').charAt(0).toUpperCase())));
      row.appendChild(img);
    } else {
      row.appendChild(node('span', 'rf-stack-letter', (m.name || '?').charAt(0).toUpperCase()));
    }
    const words = node('span', 'rf-stack-words');
    words.appendChild(node('b', '', m.name));
    words.appendChild(node('span', `is-${m.status}`, m.when));
    row.appendChild(words);
    row.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(m);
    });
    box.appendChild(row);
  });
  return box;
}

/**
 * The ground of one search, to scale: each area an outline filled by how
 * lately it was searched. `named`: the search of the pet that is open, whose
 * sides say their name and when they were searched on the ground itself.
 *
 * `mark` ({ next, picked, mine }, each an area's key or null): the area to
 * search next has a yellow edge, the one whose card is open is yellow, and
 * the one this person took is drawn as taken at once, before the page has
 * read the search again. `tap(key, caseId)`: an area that is tapped.
 *
 * `mark.screen`: this person is out on `mine` and the search has their whole
 * screen. Their area leads; the rest of the ground is drawn quietly, green
 * still by how lately it was searched, and no words are written on it.
 */
function groundFor(search, group, named = false, { mark = null, tap = null } = {}) {
  const screen = Boolean(mark?.screen);
  for (const area of search.areas) {
    const center = area.center || search.center;
    const seen = area.ring === RING.SEEN;
    const mine = Boolean(mark?.mine) && mark.mine === area.key;
    const picked = Boolean(mark?.picked) && mark.picked === area.key;
    const next = Boolean(mark?.next) && mark.next === area.key;
    const fill = area.strength > 0 ? { fillColor: GREEN, fillOpacity: 0.16 + 0.5 * area.strength } : null;
    const quiet = screen && !mine && !picked;
    const style = picked
      ? { color: PICKED, opacity: 1, weight: 3.5, fillColor: '#facc15', fillOpacity: 0.3 }
      : mine && screen
        ? // The yellow it was when they pressed Start: it is the same area, and a new color read as a new place.
          { color: NEXT, opacity: 1, weight: 4, fillColor: '#facc15', fillOpacity: 0.22 }
        : quiet
          ? seen
            ? { color: PET_COLOR.seen, opacity: 0.35, weight: 1, fill: false }
            : { color: '#0f172a', opacity: 0.28, weight: 1, ...(fill ? { fillColor: GREEN, fillOpacity: fill.fillOpacity * 0.6 } : { fillColor: '#ffffff', fillOpacity: 0.25 }) }
          : area.taken || mine
            ? { color: TAKEN, opacity: 1, weight: 3, dashArray: '8 5', fillColor: TAKEN, fillOpacity: 0.18, className: 'rf-taken' }
            : next
              ? { color: NEXT, opacity: 1, weight: 3, ...(fill || { fillColor: '#facc15', fillOpacity: 0.22 }), className: 'rf-next' }
              : seen
                ? { color: PET_COLOR.seen, opacity: 0, weight: 1, fillColor: PET_COLOR.seen, fillOpacity: 0.05 }
                : { color: '#0f172a', opacity: named ? 0.6 : 0.4, weight: named ? 1.5 : 1, ...(fill || { fillColor: '#ffffff', fillOpacity: 0.5 }) };
    const shape = L.polygon(outlineOf(area, center), { ...style, lineJoin: 'round' });
    // As a node of text, never a string: Leaflet reads a string as HTML, and the circle round a sighting is
    // named after the pet ("Where Max was seen"), in whatever its report called it.
    shape.bindTooltip(node('span', '', mine ? `${area.name}: your area` : areaWords(area)), { sticky: true, className: 'rf-tip', direction: 'top' });
    if (tap) {
      shape.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        tap(area.key, search.caseId);
      });
    }
    // Its edge is wider than its neighbours', which are drawn after it: it goes over them.
    if (picked || mine || next) shape.on('add', () => shape.bringToFront());
    // Where the area whose card is open is, and the one this person took: the map shows it if it is off the
    // screen (a pet can be seen a mile from where it was lost, and that circle is an area too).
    if (picked) group.rfPicked = { key: area.key, bounds: shape.getBounds() };
    if (mine) group.rfMine = { key: area.key, bounds: shape.getBounds() };
    group.addLayer(shape);
    // With the search on the whole screen, words are only on their own area: colour says the rest (founder,
    // 2026-12-28: "there are stil la lot of distrcting text"). On the page every area is named, as before.
    // What an area is to the reader, in words that need no key (founder, 2026-12-30: "make it CLEAR peopel are dumber
    // thanme"): where to search, where someone already is, what was searched lately. The rest of the ground is bare.
    const tells = mine ? 'Your area' : next || picked ? 'Search here' : area.taken ? 'Taken' : area.strength > 0 ? `Searched ${agoWords(area.searchedAt)}` : '';
    if (named && tells && (mine || next || picked) && (seen || area.ring === RING.MIDDLE)) {
      // A whole circle has its pet's or its sighting's pin in the middle of it: its words stand on its top edge.
      const flag = node('span', `rf-flag ${mine ? 'is-mine' : ''}`, tells);
      const top = pointAt(center, area.to || 120, 0);
      group.addLayer(L.marker([top.lat, top.lng], { icon: L.divIcon({ className: '', html: flag, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: LABEL_RISE + 50 }));
    } else if (named && tells && !seen && area.ring !== RING.MIDDLE && (!screen || mine || picked)) {
      // The middle is under the pet's own pin; the panel beside the map says when it was searched.
      const heart = heartOf(area, center);
      const label = node('span', `rf-ground-label is-area is-age ${mine ? 'is-held' : next || picked ? 'is-next' : area.taken ? 'is-held' : 'is-green'}`);
      label.title = `${area.name}: ${areaState(area, mine)}`;
      label.appendChild(node('span', '', tells));
      // Over a neighbour's pin, never under it: two pets lost from one home stand a few steps apart, and a pin
      // across the words left "ot searched" (seen on the live page, 2026-12-27). The open pet's own pin is
      // kept clear of by where the words are placed.
      const marker = L.marker([heart.lat, heart.lng], { icon: L.divIcon({ className: '', html: label, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: LABEL_RISE });
      group.addLayer(marker);
      // Kept with what places it: where the words stand depends on how large the search is on the screen.
      if (!group.rfLabels) group.rfLabels = [];
      group.rfLabels.push({ marker, el: label, center, heart, ring: area.ring, from: area.from, to: area.to, span: (((area.b - area.a) % 360) + 360) % 360 || 360 });
    } else if (area.taken && !seen && !quiet && area.ring !== RING.MIDDLE) {
      // Never on the middle: its heart is the pet's own pin, and the pin lay across the words ("Tak ow", seen on
      // the pet's page and in the search view, 2026-12-29). The middle's row in the panel says it is taken and when.
      const heart = heartOf(area, center);
      const label = node('span', 'rf-ground-label is-taken', takenWords(area));
      group.addLayer(L.marker([heart.lat, heart.lng], { icon: L.divIcon({ className: '', html: label, iconSize: [0, 0] }), interactive: false, keyboard: false }));
    }
  }
  if (named && !screen) {
    const lost = node('span', 'rf-ground-label is-lost', 'Lost here');
    group.addLayer(L.marker([search.center.lat, search.center.lng], { icon: L.divIcon({ className: '', html: lost, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: LABEL_RISE }));
  }
  if (search.seen?.fresh) {
    const wrap = node('div', 'rf-ground-seen');
    wrap.appendChild(node('span', 'rf-seen-dot'));
    const words = node('span', 'rf-ground-label is-seen');
    words.title = `Seen ${timeAgo(search.seen.at)}`;
    words.appendChild(lineIcon(EYE, 16, 2.4, 'rf-seen-eye'));
    words.appendChild(node('span', '', `Seen ${agoWords(search.seen.at)}`));
    wrap.appendChild(words);
    // Over other pets' pins, like the words on the sides: a pin across it left "Seen 1 ... ago".
    group.addLayer(L.marker([search.seen.lat, search.seen.lng], { icon: L.divIcon({ className: '', html: wrap, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: LABEL_RISE }));
    // The words on the side it is in keep clear of it (placeLabels).
    group.rfSeen = { at: [search.seen.lat, search.seen.lng], el: wrap };
  }
}

/**
 * The words on the open pet's ground, placed for the zoom the map is at: clear of the pet's own pin, and only
 * where their ring has room for them (`placeGroundLabels`).
 */
function placeLabels(map, group) {
  const labels = group?.rfLabels;
  if (!labels?.length) return;
  // Where the pet was last seen has a dot and a label of its own, drawn to the right of the dot (force.css).
  const avoid = [];
  if (group.rfSeen) {
    const at = map.project(group.rfSeen.at);
    const wide = group.rfSeen.el.querySelector('.rf-ground-label')?.offsetWidth || 0;
    avoid.push({ x1: at.x - 9, x2: at.x + (wide ? 14 + wide : 9), y1: at.y - 12, y2: at.y + 11 });
  }
  const sized = labels.map((l) => ({ ring: l.ring, from: l.from, to: l.to, span: l.span, c: map.project(l.center), h: map.project(l.heart), w: l.el.offsetWidth || 84, tall: l.el.offsetHeight || 30 }));
  const spots = placeGroundLabels(sized, { avoid });
  labels.forEach((l, i) => {
    l.el.style.visibility = spots[i].show ? '' : 'hidden';
    if (spots[i].show) l.marker.setLatLng(map.unproject(L.point(spots[i].x, spots[i].y)));
  });
  // Kept for the pin in the middle of them, which makes room where other pets share its spot (foldStacks).
  group.rfWords = wordBoxes(sized, spots);
}

/**
 * Pets on the spot of the pet whose search is drawn show behind its pin, to the east of it, with their count.
 * The words on that ground keep clear of a pin, and a stack is wider than one: on a phone the east side's
 * "Not searched yet" ran under the pets behind ("lot searched yet", seen on the live page, 2026-12-27). So
 * where the words need that room the pets behind are put away and the count keeps to the pin (`stackParts`).
 * With room, as on a computer, and on every other stack, nothing changes.
 */
function foldStacks(map, group, markers) {
  const drawn = group && map.hasLayer(group) ? markers.get(group.rfOne) || null : null;
  new Set(markers.values()).forEach((marker) => {
    const stack = marker.rfStack;
    if (!stack) return;
    const parts = marker === drawn ? stackParts(map.project(marker.getLatLng()), { behind: stack.behind, countWide: stack.count.offsetWidth }) : null;
    stack.wrap.classList.toggle('is-folded', Boolean(parts) && wordsAcross(group.rfWords || [], parts));
  });
}

/** How far the words on the open pet's ground stand above the pins of other pets (a lost pet's is at 200). */
const LABEL_RISE = 800;

/** From this zoom in, the ground of the pet that is open is drawn: its search can be wider than a phone at CLOSE_ZOOM. */
const PET_ZOOM = 13;
/** How far round a pet with no search yet the map shows, in metres. */
const PET_REACH = 400;
/** On a phone the map goes in until the search is this many times its own reach across: all of it, and little else. */
const PHONE_FIT = 2.08;

/**
 * `stage`: the map is the page (the Pets tab), with panels over it, so it
 * leaves room for them when it fits the area. `focus` ({ id, n }) flies to
 * that pet's search; `home` (a number that goes up) back to the whole
 * area. `onClose(bool)` says when the map has gone in close or come back.
 *
 * `pet`: the pet whose page is open, or null:
 * { id, lat, lng, near (fly in close: a search still open), sightings: [{ id, at, lat, lng, address }],
 *   mark ({ next, picked, mine }: areas' keys), me ({ lat, lng, accuracy }: the reader's own place),
 *   aerial (the photo from above in place of the drawn map),
 *   ring (meters: the block a place that is given roughly lies in, drawn round it),
 *   placing (a sighting's place is being put on the map), pin ({ lat, lng, by }: where it is so far, and
 *   whether it was put by hand on the map, 'map', or came from a typed street or the phone's own reading) }.
 * `onArea(key, caseId)`: an area of the search that is drawn was tapped.
 * `onPlace({ lat, lng })`: while `pet.placing`, the map was tapped or the pin dragged there.
 */
export default function ForceMap({ force = null, pets, shown, onOpen, wide = false, stage = false, ground = null, selected = null, onSelect = null, lit = false, focus = null, home = 0, follow = false, onClose = null, pet = null, onArea = null, onPlace = null, around = null, onForce = null, onUrl = null }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const pinsRef = useRef(null);
  const wrapsRef = useRef(new Map());
  const markersRef = useRef(new Map());
  const groundRef = useRef(null);
  const litRef = useRef(null);
  const outlineRef = useRef(null);
  const boundsRef = useRef(null);
  const openRef = useRef(onOpen);
  const selectRef = useRef(onSelect);
  const closeRef = useRef(onClose);
  const petRef = useRef(pet);
  const areaRef = useRef(onArea);
  const placeRef = useRef(onPlace);
  const pinRef = useRef(null);
  const seenRef = useRef(null);
  const meRef = useRef(null);
  const aroundRef = useRef(around);
  const toForceRef = useRef(onForce);
  const urlRef = useRef(onUrl);
  // The marked area the map last moved for, and whether it went out past the pet's search to show it.
  const markedRef = useRef({ key: null, out: false });
  const wasPet = useRef(null);
  // Which pins are gathered depends on the zoom, so a zoom that changes what overlaps makes the pins again.
  const [restack, setRestack] = useState(0);
  const builtRef = useRef('');
  const restackRef = useRef(null);
  openRef.current = onOpen;
  selectRef.current = onSelect;
  closeRef.current = onClose;
  petRef.current = pet;
  areaRef.current = onArea;
  placeRef.current = onPlace;
  toForceRef.current = onForce;
  urlRef.current = onUrl;

  const padding = () =>
    stage && petRef.current?.screen
      ? // A search has the screen: one card, in the corner of a computer and at the foot of a phone.
        wide
        ? { paddingTopLeft: [424, 76], paddingBottomRight: [40, 40] }
        : // The card's height as it stands on the screen (Stage.js marks it), never more than the map can spare.
          { paddingTopLeft: [24, 64], paddingBottomRight: [24, Math.min((typeof document !== 'undefined' && document.querySelector('[data-rf-sheet]')?.offsetHeight) || 280, Math.round((typeof window !== 'undefined' ? window.innerHeight : 660) * 0.6))] }
      : stage && wide
      ? // Room for the panels: one column on the left, and a second on the right when the window is wide enough for it.
        { paddingTopLeft: [424, 84], paddingBottomRight: [typeof window !== 'undefined' && window.innerWidth >= 1280 ? 380 : 24, 84] }
      : stage
        ? // On a phone: the pills at the top, and at the foot the duty switch (the force) or, for a pet, the edge
          // of the sheet. The pet's own pill is in the corner, beside the round of its search.
          { paddingTopLeft: [16, 60], paddingBottomRight: [16, petRef.current ? 44 : 116] }
        : { padding: wide ? [24, 24] : [10, 10] };

  // A pet opens in place. A post of an animal someone saw is a page of its own.
  const openPin = (p) => (p.url ? urlRef.current?.(p.url) : openRef.current(p.caseNumber));

  /** The pins that would cover each other at the zoom the map is at, gathered (app/lib/pinStacks.js). */
  const stacksNow = () => {
    const map = mapRef.current;
    if (!map) return [];
    const points = [];
    pets.forEach((p, i) => {
      // The pet whose page is open is on the map whatever the filters say, while its search is open.
      const open = pet?.near && p.id === pet.id;
      if (p.lat == null || p.lng == null || (!shown.has(p.status) && !open)) return;
      const at = map.latLngToLayerPoint([p.lat, p.lng]);
      // The open pet leads its stack, then lost pets, then found ones, then pets that are home.
      points.push({ id: p.id, x: at.x, y: at.y, rank: (open ? -1 : p.status === 'lost' ? 0 : p.status === 'found' ? 1 : 2) * 1000 + i });
    });
    return stackPins(points);
  };
  restackRef.current = () => {
    if (stackKey(stacksNow()) !== builtRef.current) setRestack((n) => n + 1);
  };

  /** The part of the map that no panel covers, as the padding has it. */
  const clearView = () => {
    const map = mapRef.current;
    const pad = padding();
    const from = pad.paddingTopLeft || pad.padding || [0, 0];
    const to = pad.paddingBottomRight || pad.padding || [0, 0];
    const size = map.getSize();
    return L.latLngBounds(map.containerPointToLatLng(from), map.containerPointToLatLng([size.x - to[0], size.y - to[1]]));
  };

  /** Where the map goes for a pet: round its search, or round the pet when nobody has searched yet. */
  const petBounds = (p) => {
    const search = (ground?.searches || []).find((s) => s.caseId === p.id);
    const own = search ? search.areas.filter((a) => a.ring !== RING.SEEN) : [];
    const center = own.length ? search.center : { lat: p.lat, lng: p.lng };
    const reach = own.length ? Math.max(150, ...own.map((a) => a.to)) : PET_REACH;
    // On a phone the search takes the room there is: its sides need 82 px from the middle to say when they were
    // searched beside the pet's pin (app/lib/groundLabels.js).
    return L.latLng(center.lat, center.lng).toBounds(reach * (stage && !wide ? PHONE_FIT : 2.3));
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
      // On a phone the page scrolls past the map: one finger scrolls the
      // page, two fingers zoom the map.
      dragging: wide || !L.Browser.mobile,
      scrollWheelZoom: wide,
      // Where the map is the page, the area fills the room it has instead of stopping at a whole zoom level.
      ...(stage ? { zoomSnap: 0.25, zoomDelta: 0.5 } : {}),
    });
    L.tileLayer(TILE_URL, tileLayerOptions({ calm: true })).addTo(map);
    // Where the map is the page, its own buttons keep to the left: on a phone the right is for the pill that
    // steps through the pets, on a computer for the panels.
    L.control.attribution({ position: stage && !wide ? 'bottomleft' : 'bottomright', prefix: false }).addTo(map);
    L.control.zoom({ position: stage ? 'bottomleft' : wide ? 'topright' : 'bottomright' }).addTo(map);
    // The neighbours' names sit over the ground and under the pets' pins.
    map.createPane('rfNear').style.zIndex = 550;
    const rings = !force
      ? []
      : Array.isArray(force.area) && force.area.length > 0
        ? force.area
        : force.lat != null
          ? [circleRing(force.lat, force.lng, force.radiusMiles || 5)]
          : [];
    if (rings.length > 0) {
      // Everything outside the area, dimmed: the world with the area cut out.
      L.polygon([WORLD, ...rings], {
        stroke: false,
        fillColor: '#0f172a',
        fillOpacity: 0.3,
        interactive: false,
      }).addTo(map);
      // The forces around, under our own line: each one's ground a shade lighter than ground no force covers,
      // in a quiet line of its own. Drawn once with the area: neighbours do not change while the page is open.
      for (const n of aroundRef.current || []) {
        const theirs = Array.isArray(n.area) && n.area.length > 0 ? n.area : n.lat != null && n.lng != null ? [circleRing(n.lat, n.lng, n.radiusMiles || 5)] : [];
        if (!theirs.length) continue;
        L.polygon(theirs, { stroke: false, fillColor: '#f8fafc', fillOpacity: 0.3, interactive: false }).addTo(map);
        L.polygon(theirs, { color: '#ffffff', opacity: 0.85, weight: 5, fill: false, lineJoin: 'round', interactive: false }).addTo(map);
        L.polygon(theirs, { color: '#64748b', opacity: 1, weight: 2, fill: false, lineJoin: 'round', interactive: false }).addTo(map);
      }
      // The yellow line: a soft glow, a dark edge, then the line itself.
      const layers = [
        { color: '#facc15', opacity: 0.35, weight: 12 },
        { color: '#0f172a', opacity: 1, weight: 5 },
        { color: '#facc15', opacity: 1, weight: 2.5, className: stage ? 'rf-outline' : undefined },
      ].map((style) => L.polygon(rings, { ...style, fill: false, lineJoin: 'round', interactive: false }).addTo(map));
      outlineRef.current = { rings, top: layers[2] };
      // The line draws itself in: its length is called 100, whatever it is on screen (force.css draws it as
      // one dash of 100). Leaflet makes the line's path only once the map has a view, which is after this, so
      // the length is given when the path is made. Given too early it was never set, the dash was 100 px, and
      // the line ran yellow and black by turns round the whole town (founder, 2026-12-27: "Why are the
      // boundaries ... alternating in color between black and yellow? What does that mean?"). It means nothing.
      if (stage) {
        const top = layers[2];
        const measure = () => top.getElement()?.setAttribute('pathLength', '100');
        top.on('add', measure);
        measure();
      }
      boundsRef.current = L.latLngBounds(rings.flat());
    }
    // A page opened on a pet starts there, with no flight: the flight is for going from the force to a pet.
    const first = petRef.current;
    if (first?.near && first.lat != null && first.lng != null) {
      map.fitBounds(petBounds(first), { ...padding(), maxZoom: 17 });
      wasPet.current = first.id;
      containerRef.current.classList.add('is-pet');
    } else if (boundsRef.current) {
      map.fitBounds(boundsRef.current, padding());
    } else if (first?.lat != null && first.lng != null) {
      map.setView([first.lat, first.lng], 12);
    } else {
      map.setView([39.5, -98.35], 4);
    }
    const near = () => {
      const close = map.getZoom() >= (petRef.current?.near ? PET_ZOOM : CLOSE_ZOOM);
      containerRef.current?.classList.toggle('is-close', close);
      const layer = groundRef.current;
      if (layer) {
        if (close && !map.hasLayer(layer)) layer.addTo(map);
        if (!close && map.hasLayer(layer)) layer.remove();
        if (close) placeLabels(map, layer);
      }
      foldStacks(map, layer, markersRef.current);
      closeRef.current?.(close);
      restackRef.current?.();
    };
    // A new zoom or a new size of window is a new size of search on the screen, so its words are placed again.
    map.on('zoomend resize', near);
    mapRef.current = map;
    mapRef.current.rfNear = near;
    return () => {
      map.remove();
      mapRef.current = null;
      pinsRef.current = null;
      groundRef.current = null;
      litRef.current = null;
      seenRef.current = null;
      meRef.current = null;
      pinRef.current = null;
      wrapsRef.current = new Map();
    };
    // Built once; pins, ground and light follow below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The photo from above, over the drawn map while it is asked for, with the roads written on it.
  const aerial = Boolean(pet?.aerial);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !aerial) return undefined;
    const layers = [
      L.tileLayer(SATELLITE_URL, { maxZoom: TILE_MAX_ZOOM, attribution: SATELLITE_ATTRIBUTION, zIndex: 2 }),
      L.tileLayer(SATELLITE_LABELS_URL, { maxZoom: TILE_MAX_ZOOM, zIndex: 3 }),
    ].map((layer) => layer.addTo(map));
    const box = containerRef.current;
    box?.classList.add('is-aerial');
    return () => {
      layers.forEach((layer) => layer.remove());
      box?.classList.remove('is-aerial');
    };
  }, [aerial]);

  // The pins, each lost pet's with the dial of its search. Pets on one spot are one pin with a count.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pinsRef.current) pinsRef.current.remove();
    const searchOf = new Map((ground?.searches || []).map((s) => [s.caseId, s]));
    const byId = new Map(pets.map((p) => [p.id, p]));
    const wraps = new Map();
    const markers = new Map();
    const group = L.layerGroup();
    const stacks = stacksNow();
    builtRef.current = stackKey(stacks);
    stacks.forEach((stack) => {
      const members = stack.ids.map((id) => byId.get(id)).filter(Boolean);
      const head = members[0];
      const many = members.length > 1;
      const wrap = many ? stackFor(members) : pinFor(head, head.status === 'lost' ? searchOf.get(head.id) : null);
      const marker = L.marker([head.lat, head.lng], {
        icon: L.divIcon({ className: '', html: wrap, iconSize: [42, 42], iconAnchor: [21, 21] }),
        keyboard: false, // the link inside takes focus
        riseOnHover: true,
        zIndexOffset: head.status === 'lost' ? 200 : 0,
      });
      marker.rfRest = head.status === 'lost' ? 200 : 0;
      // What a stack takes up beside its pin, for the words on the ground around it (foldStacks).
      marker.rfStack = many ? { wrap, behind: wrap.querySelectorAll('.force-pet-behind').length, count: wrap.querySelector('.force-pet-count') } : null;
      // On a computer a click on a stack lists its pets, and a click on one of them opens it in place. On a
      // phone the map is too small to hold a list under its own buttons: a tap opens the pet that leads the
      // stack, and the pet's own screen steps on to the next.
      if (many && wide) {
        marker.bindPopup(listFor(members, (m) => {
          map.closePopup();
          openPin(m);
          // A long list scrolls in its box, and the map moves to show it clear of the buttons over the map.
        }), { className: 'rf-stack-pop', closeButton: false, offset: [0, -16], minWidth: 220, maxWidth: 260, maxHeight: 236, autoPanPaddingTopLeft: [12, 64], autoPanPaddingBottomRight: [12, 28] });
      } else {
        marker.on('click', () => openPin(head));
      }
      marker.on('mouseover', () => selectRef.current?.(head.id));
      members.forEach((m) => {
        wraps.set(m.id, wrap);
        markers.set(m.id, marker);
      });
      group.addLayer(marker);
    });
    group.addTo(map);
    pinsRef.current = group;
    wrapsRef.current = wraps;
    markersRef.current = markers;
    // New pins: the one whose search is drawn makes room for the words on its ground again.
    foldStacks(map, groundRef.current, markers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pets, shown, ground, pet?.id, pet?.near, restack]);

  // The names of the forces around. They are placed again whenever the map moves, so they keep to the room
  // the panels leave, on the side their force is on.
  useEffect(() => {
    const map = mapRef.current;
    const list = (around || []).filter((n) => n && n.id && n.lat != null && n.lng != null).slice(0, NEAR_SHOWN);
    if (!map || !stage || !wide || !force || list.length === 0) return undefined;
    const group = L.layerGroup();
    const items = list.map((n) => {
      const el = nearChip(n);
      const marker = L.marker([n.lat, n.lng], {
        icon: L.divIcon({ className: 'rf-near-wrap', html: el, iconSize: [0, 0], iconAnchor: [0, 0] }),
        pane: 'rfNear',
        keyboard: false, // the link inside takes focus
      });
      marker.on('click', () => toForceRef.current?.(n.id));
      group.addLayer(marker);
      return { n, el, marker };
    });
    group.addTo(map);
    const place = () => {
      const size = map.getSize();
      const pad = padding();
      const from = pad.paddingTopLeft || pad.padding || [0, 0];
      const to = pad.paddingBottomRight || pad.padding || [0, 0];
      const box = { l: from[0] + 8, t: from[1] + 2, r: size.x - to[0] - 8, b: size.y - to[1] - 2 };
      // What floats over the top of the map can be taller than the room kept for it: a pet's homecoming is
      // told there for two days (PetsTab.js marks it). The names start under it.
      const over = document.querySelector('[data-rf-over="top"]');
      if (over && containerRef.current) {
        const foot = over.getBoundingClientRect().bottom - containerRef.current.getBoundingClientRect().top;
        if (foot > 0) box.t = Math.max(box.t, foot + 8);
      }
      const mid = boundsRef.current ? map.latLngToContainerPoint(boundsRef.current.getCenter()) : L.point(size.x / 2, size.y / 2);
      // Our own area's box on the screen: a force whose middle is on our ground is named at the edge, not across it.
      const nw = boundsRef.current ? map.latLngToContainerPoint(boundsRef.current.getNorthWest()) : null;
      const se = boundsRef.current ? map.latLngToContainerPoint(boundsRef.current.getSouthEast()) : null;
      const ours = nw && se ? { l: nw.x, t: nw.y, r: se.x, b: se.y } : null;
      const spots = placeNames(
        items.map(({ n, el }) => {
          const at = map.latLngToContainerPoint([n.lat, n.lng]);
          return { w: el.offsetWidth || 200, h: el.offsetHeight || 40, x: at.x, y: at.y };
        }),
        box,
        mid,
        ours
      );
      items.forEach(({ el, marker }, i) => {
        const spot = spots[i];
        el.classList.toggle('is-out', !spot);
        if (spot) marker.setLatLng(map.containerPointToLatLng(L.point(spot.x, spot.y)));
      });
    };
    place();
    map.on('move zoomend resize', place);
    return () => {
      map.off('move zoomend resize', place);
      group.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [around, wide, stage]);

  // The ground to scale: kept ready, and on the map only from close in.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (groundRef.current) groundRef.current.remove();
    groundRef.current = null;
    if (!ground?.searches?.length || !shown.has('lost')) return;
    const group = L.layerGroup();
    // One search at a time: the open pet's, or else the pet the card is about. Drawn all at once, the searches
    // of pets lost near each other lay across one another (founder, 2026-12-27, of four on one street: "the
    // circles are extremely confusing", "thsi is unnaceptable").
    const one = pet?.near ? pet.id : selected;
    const drawn = ground.searches.filter((search) => search.caseId === one);
    const tap = onArea ? (key, caseId) => areaRef.current?.(key, caseId) : null;
    drawn.forEach((search) => groundFor(search, group, true, { mark: pet?.near && search.caseId === pet.id ? pet.mark || null : null, tap }));
    // Whose ground this is: its pin makes room for the words where other pets share its spot (foldStacks).
    group.rfOne = one;
    groundRef.current = group;
    // The area whose card is open, or the one this person took, is brought onto the screen when it is not on
    // it, with the pet's own search still in view; and the map goes back to the search when it is let go.
    const marked = pet?.near ? group.rfPicked || group.rfMine || null : null;
    if ((marked?.key || null) !== markedRef.current.key) {
      const pad = padding();
      if (marked && !clearView().contains(marked.bounds)) {
        map.flyToBounds(petBounds(pet).extend(marked.bounds), { ...pad, maxZoom: 17, duration: 0.7 });
        markedRef.current = { key: marked.key, out: true };
      } else if (!marked && markedRef.current.out && pet?.near && pet.lat != null) {
        map.flyToBounds(petBounds(pet), { ...pad, maxZoom: 17, duration: 0.7 });
        markedRef.current = { key: null, out: false };
      } else {
        markedRef.current = { key: marked?.key || null, out: markedRef.current.out && Boolean(marked) };
      }
    }
    map.rfNear?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ground, shown, pet?.id, pet?.near, selected, pet?.mark?.next, pet?.mark?.picked, pet?.mark?.mine, Boolean(pet?.mark?.screen), Boolean(onArea)]);

  // A search takes the whole screen, or gives it back: the map has a new size, and on a phone one finger now
  // moves it, because there is no page under it to scroll. It goes to their own area, and back to the search.
  // A phone that reads the tab again while its owner is out opens on the view before the search is read: the
  // map goes to their area once it is known, and after that it is theirs to move.
  const wasScreen = useRef(false);
  const wentTo = useRef(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const on = Boolean(pet?.screen);
    const turned = on !== wasScreen.current;
    const found = on && Boolean(pet?.mark?.mine) && pet.mark.mine !== wentTo.current;
    if (!on) wentTo.current = null;
    if (!turned && !found) return undefined;
    wasScreen.current = on;
    if (turned && !wide && L.Browser.mobile) {
      if (on) map.dragging.enable();
      else map.dragging.disable();
    }
    // After the page has laid the new size out.
    const settle = setTimeout(() => {
      map.invalidateSize({ animate: false });
      const mine = on ? groundRef.current?.rfMine : null;
      if (mine) {
        wentTo.current = mine.key;
        map.flyToBounds(mine.bounds, { ...padding(), maxZoom: 18, duration: 0.6 });
      } else if (turned && pet?.near && pet.lat != null) map.flyToBounds(petBounds(pet), { ...padding(), maxZoom: 17, duration: 0.6 });
    }, 80);
    return () => clearTimeout(settle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(pet?.screen), pet?.id, pet?.mark?.mine]);

  // The pet that is open: the map flies to it, and back out to the whole area when it closes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const id = pet?.id || null;
    // Leaflet keeps its own classes on this node, so this one is set by hand and never through React's className.
    containerRef.current?.classList.toggle('is-pet', Boolean(pet));
    if (id === wasPet.current) return;
    const had = wasPet.current;
    wasPet.current = id;
    if (pet?.near && pet.lat != null && pet.lng != null) {
      map.flyToBounds(petBounds(pet), { ...padding(), maxZoom: 17, duration: 0.9 });
    } else if (had && boundsRef.current) {
      map.flyToBounds(boundsRef.current, { ...padding(), duration: 0.9 });
    }
    map.rfNear?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet?.id, pet?.near]);

  // Where the place is given to about a block and no closer (an animal someone saw, app/lib/seenAnimals.js).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pet?.ring || pet.lat == null) return undefined;
    const ring = L.circle([pet.lat, pet.lng], { radius: pet.ring, color: pet.tint || PET_COLOR.seen, weight: 2, fillColor: pet.tint || PET_COLOR.seen, fillOpacity: 0.16, interactive: false }).addTo(map);
    return () => ring.remove();
  }, [pet?.ring, pet?.tint, pet?.lat, pet?.lng]);

  // Every place the open pet was seen. The newest, while the search still follows it, is drawn with the ground.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (seenRef.current) seenRef.current.remove();
    seenRef.current = null;
    const seen = pet?.sightings || [];
    if (!seen.length) return;
    const search = (ground?.searches || []).find((s) => s.caseId === pet.id);
    const drawn = search?.seen?.fresh ? search.seen.at : null;
    const group = L.layerGroup();
    seen.forEach((s) => {
      if (s.lat == null || s.lng == null || (drawn && s.at === drawn)) return;
      const dot = node('span', 'rf-seen-dot is-past');
      const marker = L.marker([s.lat, s.lng], { icon: L.divIcon({ className: '', html: dot, iconSize: [14, 14], iconAnchor: [7, 7] }), keyboard: false });
      // A node of text again: the place is whatever the person who saw the pet typed.
      marker.bindTooltip(node('span', '', `Seen ${timeAgo(s.at)}${s.address ? ` near ${s.address}` : ''}`), { className: 'rf-tip', direction: 'top', offset: [0, -6] });
      group.addLayer(marker);
    });
    group.addTo(map);
    seenRef.current = group;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet?.id, pet?.sightings, ground]);

  // Where a sighting is being put: a tap anywhere on the map is the place. An area under the tap does not open
  // its card while this is on (the page hands in no `onArea` then), so the tap reaches the map.
  const placing = Boolean(pet?.placing && onPlace);
  useEffect(() => {
    const map = mapRef.current;
    const box = containerRef.current;
    if (!map || !box) return undefined;
    // Leaflet keeps its own classes on this node, so this one is set by hand.
    box.classList.toggle('is-placing', placing);
    if (!placing) return undefined;
    const tapped = (e) => placeRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    map.on('click', tapped);
    return () => {
      map.off('click', tapped);
      box.classList.remove('is-placing');
    };
  }, [placing]);
  // And its pin: orange, as every sighting on the site is, and dragged to move it.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const at = placing && pet.pin && Number.isFinite(pet.pin.lat) && Number.isFinite(pet.pin.lng) ? [pet.pin.lat, pet.pin.lng] : null;
    if (!at) {
      if (pinRef.current) pinRef.current.remove();
      pinRef.current = null;
      return;
    }
    if (pinRef.current) {
      pinRef.current.setLatLng(at);
    } else {
      const marker = L.marker(at, { icon: L.divIcon({ className: '', html: node('span', 'rf-seen-pin'), iconSize: [30, 38], iconAnchor: [15, 36] }), draggable: true, keyboard: false, zIndexOffset: 1500 });
      marker.on('dragend', () => {
        const to = marker.getLatLng();
        placeRef.current?.({ lat: to.lat, lng: to.lng });
      });
      marker.addTo(map);
      pinRef.current = marker;
    }
    // A street that was typed, or the phone's own reading, can be off the screen: the map takes it in with the
    // search. A pin put by hand is where the person is looking, and the map never moves under their finger.
    if (pet.pin.by !== 'map' && !clearView().contains(at)) map.flyToBounds(petBounds(pet).extend(at), { ...padding(), maxZoom: 17, duration: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placing, pet?.pin?.lat, pet?.pin?.lng, pet?.pin?.by]);

  // The reader's own place, while they are out on an area they took: one blue dot, for them. The page hands it
  // in from their own browser (useMyPlace.js); nobody else's place is known to the site or drawn here.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const me = pet?.me && pet.lat != null && map.distance([pet.me.lat, pet.me.lng], [pet.lat, pet.lng]) <= ME_NEAR_M ? pet.me : null;
    if (!me) {
      if (meRef.current) meRef.current.remove();
      meRef.current = null;
      return;
    }
    const at = [me.lat, me.lng];
    if (meRef.current) {
      meRef.current.rfDot.setLatLng(at);
      meRef.current.rfAround.setLatLng(at).setRadius(me.accuracy || 0);
      return;
    }
    const dot = node('span', 'rf-me');
    dot.appendChild(node('span', 'rf-me-halo'));
    dot.appendChild(node('span', 'rf-me-dot'));
    const rfDot = L.marker(at, { icon: L.divIcon({ className: '', html: dot, iconSize: [22, 22], iconAnchor: [11, 11] }), interactive: false, keyboard: false, zIndexOffset: 1200 });
    // How sure the reading is: the ground the person may be on.
    const rfAround = L.circle(at, { radius: me.accuracy || 0, stroke: false, fillColor: '#2563eb', fillOpacity: 0.1, interactive: false });
    meRef.current = L.layerGroup([rfAround, rfDot]).addTo(map);
    meRef.current.rfDot = rfDot;
    meRef.current.rfAround = rfAround;
    // The first reading: the map takes in the person with the search, if they are near it and off the screen.
    // From further away the map stays on the search, which would be too small to read with them in it.
    const mine = groundRef.current?.rfMine?.bounds || null;
    const near = [L.latLng(pet.lat, pet.lng), mine?.getCenter()].filter(Boolean).some((spot) => map.distance(at, spot) <= ME_VIEW_M);
    if (near && !clearView().contains(at)) {
      const all = petBounds(pet).extend(at);
      map.flyToBounds(mine ? all.extend(mine) : all, { ...padding(), maxZoom: 17, duration: 0.7 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet?.id, pet?.me?.lat, pet?.me?.lng, pet?.me?.accuracy]);

  // Which pet the card is about.
  useEffect(() => {
    // Several pets can share one pin (a stack), so the ring goes on the pin that holds the pet, once.
    const on = wrapsRef.current.get(selected) || null;
    new Set(wrapsRef.current.values()).forEach((wrap) => wrap.classList.toggle('is-selected', wrap === on));
    // The pet the card is about stands over its neighbours, with its dial at full size.
    const top = markersRef.current.get(selected) || null;
    new Set(markersRef.current.values()).forEach((marker) => marker.setZIndexOffset(marker === top ? 1000 : marker.rfRest || 0));
    const map = mapRef.current;
    // With a pet's page open the map is flown to that pet, and a pan would stop the flight: the pan is for
    // looking through the force's cards.
    if (!map || !follow || !selected || petRef.current) return;
    const one = pets.find((p) => p.id === selected);
    if (one?.lat != null && map.getZoom() < CLOSE_ZOOM) map.panTo([one.lat, one.lng], { animate: true, duration: 0.5 });
    // The pins are made again when a pet's page opens or closes (above), so the ring is put back on then too:
    // a pet opened from the row the pointer was on is already the one selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, pets, shown, ground, pet?.id, pet?.near, restack]);

  // On duty: the area is lit.
  useEffect(() => {
    const map = mapRef.current;
    const outline = outlineRef.current;
    if (!map || !outline) return;
    outline.top.getElement()?.classList.toggle('rf-lit', lit);
    if (lit && !litRef.current) {
      litRef.current = L.polygon(outline.rings, { stroke: false, fillColor: '#fde047', fillOpacity: 0.14, interactive: false }).addTo(map);
      litRef.current.bringToBack();
    } else if (!lit && litRef.current) {
      litRef.current.remove();
      litRef.current = null;
    }
  }, [lit]);

  // Fly to one search, or back to the whole area.
  useEffect(() => {
    const map = mapRef.current;
    const search = focus ? (ground?.searches || []).find((s) => s.caseId === focus.id) : null;
    if (!map || !search) return;
    const reach = Math.max(150, ...search.areas.filter((a) => a.ring !== RING.SEEN).map((a) => a.to));
    map.flyToBounds(L.latLng(search.center.lat, search.center.lng).toBounds(reach * 2.3), { ...padding(), maxZoom: 17, duration: 0.9 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !home || !boundsRef.current) return;
    map.flyToBounds(boundsRef.current, { ...padding(), duration: 0.9 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home]);

  return (
    <div
      ref={containerRef}
      className={`force-map h-full w-full ${stage ? 'is-stage' : ''}`}
      aria-label={force ? `Map of ${force.name}'s area and its pets` : 'Map of where this pet was last seen'}
    />
  );
}
