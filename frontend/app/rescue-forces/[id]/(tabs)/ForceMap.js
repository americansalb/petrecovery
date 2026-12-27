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
 * Nothing here places a person: the site knows who took an area and when,
 * not where anyone is (founder, 2026-12-26). A taken area says "taken"
 * and how long ago.
 *
 * A pet's page is this same map flown in to the pet (founder, 2026-12-27:
 * "They have to be like a part of one"). `pet` names the open pet: the map
 * flies to its search, draws its ground whatever the zoom, writes each
 * side's name and when it was searched on the ground itself, and marks
 * every place the pet was seen. When `pet` goes, the map flies back out to
 * the whole area. A pet no force has yet is drawn the same way, with no
 * area round it (`force` null).
 *
 * Pet names come from reports, so pins and labels are DOM nodes with text
 * and attributes set one by one, never HTML strings. The dial is numbers
 * only.
 */

import { TILE_URL, tileLayerOptions } from '@/app/lib/maps/tiles';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PET_COLOR } from '@/app/lib/petColors';
import { RING, heartOf, outlineOf } from '@/app/lib/searchCircle';
import { placeGroundLabels } from '@/app/lib/groundLabels';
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
function areaState(area) {
  if (area.taken) return takenWords(area).replace(/^Taken/, 'taken');
  if (area.searchedAt) return `${area.strength > 0 ? 'searched' : 'last searched'} ${timeAgo(area.searchedAt)}`;
  return 'not searched yet';
}

function pinFor(pet, search) {
  const link = node('a', `force-pet-pin is-${pet.status}`);
  link.href = `/cases/${encodeURIComponent(pet.caseNumber)}`;
  link.setAttribute('aria-label', `${pet.name}, ${pet.when}`);
  link.title = pet.name;
  link.style.borderColor = PET_COLOR[pet.status] || PET_COLOR.closed;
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
  wrap.style.setProperty('--rf-pin', PET_COLOR[pet.status] || PET_COLOR.closed);
  if (search?.areas?.length) wrap.appendChild(dialFor(search));
  wrap.appendChild(link);
  if (pet.status === 'home') wrap.appendChild(node('span', 'force-pet-check'));
  // Shown beside the pin while this pet is the one the card is about.
  if (search?.seen?.fresh) wrap.appendChild(node('span', 'rf-map-label is-seen', `Seen ${timeAgo(search.seen.at)}`));
  const taken = search?.areas?.find((a) => a.taken && a.ring !== RING.SEEN);
  if (taken) wrap.appendChild(node('span', 'rf-map-label is-taken', `${taken.name}: ${takenWords(taken).replace(/^Taken/, 'taken')}`));
  return wrap;
}

/**
 * The ground of one search, to scale: each area an outline filled by how
 * lately it was searched. `named`: the search of the pet that is open, whose
 * sides say their name and when they were searched on the ground itself.
 */
function groundFor(search, group, named = false) {
  for (const area of search.areas) {
    const center = area.center || search.center;
    const seen = area.ring === RING.SEEN;
    const style = area.taken
      ? { color: TAKEN, opacity: 1, weight: 3, dashArray: '8 5', fillColor: TAKEN, fillOpacity: 0.18, className: 'rf-taken' }
      : seen
        ? { color: PET_COLOR.seen, opacity: 0.9, weight: 1.5, fillColor: PET_COLOR.seen, fillOpacity: 0.14 }
        : { color: '#0f172a', opacity: named ? 0.6 : 0.4, weight: named ? 1.5 : 1, fillColor: area.strength > 0 ? GREEN : '#ffffff', fillOpacity: area.strength > 0 ? 0.16 + 0.5 * area.strength : 0.5 };
    const shape = L.polygon(outlineOf(area, center), { ...style, lineJoin: 'round' });
    shape.bindTooltip(areaWords(area), { sticky: true, className: 'rf-tip', direction: 'top' });
    group.addLayer(shape);
    if (named && !seen && area.ring !== RING.MIDDLE) {
      // The middle is under the pet's own pin; the panel beside the map says when it was searched.
      const heart = heartOf(area, center);
      const label = node('span', `rf-ground-label is-area ${area.taken ? 'is-held' : area.strength > 0 ? 'is-green' : ''}`);
      label.appendChild(node('b', '', area.name));
      label.appendChild(node('span', '', areaState(area)));
      // Over a neighbour's pin, never under it: two pets lost from one home stand a few steps apart, and a pin
      // across the words left "ot searched" (seen on the live page, 2026-12-27). The open pet's own pin is
      // kept clear of by where the words are placed.
      const marker = L.marker([heart.lat, heart.lng], { icon: L.divIcon({ className: '', html: label, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: LABEL_RISE });
      group.addLayer(marker);
      // Kept with what places it: where the words stand depends on how large the search is on the screen.
      if (!group.rfLabels) group.rfLabels = [];
      group.rfLabels.push({ marker, el: label, center, heart, ring: area.ring, from: area.from, to: area.to });
    } else if (area.taken && !seen) {
      const heart = heartOf(area, center);
      const label = node('span', 'rf-ground-label is-taken', takenWords(area));
      group.addLayer(L.marker([heart.lat, heart.lng], { icon: L.divIcon({ className: '', html: label, iconSize: [0, 0] }), interactive: false, keyboard: false }));
    }
  }
  if (search.seen?.fresh) {
    const wrap = node('div', 'rf-ground-seen');
    wrap.appendChild(node('span', 'rf-seen-dot'));
    wrap.appendChild(node('span', 'rf-ground-label is-seen', `Seen ${timeAgo(search.seen.at)}`));
    group.addLayer(L.marker([search.seen.lat, search.seen.lng], { icon: L.divIcon({ className: '', html: wrap, iconSize: [0, 0] }), interactive: false, keyboard: false }));
  }
}

/**
 * The words on the open pet's ground, placed for the zoom the map is at: clear of the pet's own pin, and only
 * where their ring has room for them (`placeGroundLabels`).
 */
function placeLabels(map, group) {
  const labels = group?.rfLabels;
  if (!labels?.length) return;
  const spots = placeGroundLabels(
    labels.map((l) => ({ ring: l.ring, from: l.from, to: l.to, c: map.project(l.center), h: map.project(l.heart), w: l.el.offsetWidth || 84, tall: l.el.offsetHeight || 30 }))
  );
  labels.forEach((l, i) => {
    l.el.style.visibility = spots[i].show ? '' : 'hidden';
    if (spots[i].show) l.marker.setLatLng(map.unproject(L.point(spots[i].x, spots[i].y)));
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
 * { id, lat, lng, near (fly in close: a search still open), sightings: [{ id, at, lat, lng, address }] }.
 */
export default function ForceMap({ force = null, pets, shown, onOpen, wide = false, stage = false, ground = null, selected = null, onSelect = null, lit = false, focus = null, home = 0, follow = false, onClose = null, pet = null }) {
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
  const seenRef = useRef(null);
  const wasPet = useRef(null);
  openRef.current = onOpen;
  selectRef.current = onSelect;
  closeRef.current = onClose;
  petRef.current = pet;

  const padding = () =>
    stage && wide
      ? // Room for the panels: one column on the left, and a second on the right when the window is wide enough for it.
        { paddingTopLeft: [424, 84], paddingBottomRight: [typeof window !== 'undefined' && window.innerWidth >= 1280 ? 380 : 24, 84] }
      : stage
        ? // On a phone: the pills at the top, and at the foot the duty switch (the force) or, for a pet, the edge
          // of the sheet. The pet's own pill is in the corner, beside the round of its search.
          { paddingTopLeft: [16, 60], paddingBottomRight: [16, petRef.current ? 44 : 116] }
        : { padding: wide ? [24, 24] : [10, 10] };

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
      closeRef.current?.(close);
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
      wrapsRef.current = new Map();
    };
    // Built once; pins, ground and light follow below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The pins, each lost pet's with the dial of its search.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pinsRef.current) pinsRef.current.remove();
    const searchOf = new Map((ground?.searches || []).map((s) => [s.caseId, s]));
    const wraps = new Map();
    const markers = new Map();
    const group = L.layerGroup();
    pets.forEach((p) => {
      // The pet whose page is open is on the map whatever the filters say, while its search is open.
      const open = pet?.near && p.id === pet.id;
      if (p.lat == null || p.lng == null || (!shown.has(p.status) && !open)) return;
      const wrap = pinFor(p, p.status === 'lost' ? searchOf.get(p.id) : null);
      wraps.set(p.id, wrap);
      const marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: '', html: wrap, iconSize: [42, 42], iconAnchor: [21, 21] }),
        keyboard: false, // the link inside takes focus
        riseOnHover: true,
        zIndexOffset: p.status === 'lost' ? 200 : 0,
      });
      marker.on('click', () => openRef.current(p.caseNumber));
      marker.on('mouseover', () => selectRef.current?.(p.id));
      markers.set(p.id, marker);
      group.addLayer(marker);
    });
    group.addTo(map);
    pinsRef.current = group;
    wrapsRef.current = wraps;
    markersRef.current = markers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pets, shown, ground, pet?.id, pet?.near]);

  // The ground to scale: kept ready, and on the map only from close in.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (groundRef.current) groundRef.current.remove();
    groundRef.current = null;
    if (!ground?.searches?.length || !shown.has('lost')) return;
    const group = L.layerGroup();
    // While a pet's page is open the ground drawn is that pet's alone: its neighbours' searches, which can lie
    // across it, are for the force's own view (seen on the live page, 2026-12-27, with six pets on one street).
    const drawn = pet?.near ? ground.searches.filter((search) => search.caseId === pet.id) : ground.searches;
    drawn.forEach((search) => groundFor(search, group, search.caseId === pet?.id));
    groundRef.current = group;
    map.rfNear?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ground, shown, pet?.id, pet?.near]);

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
      marker.bindTooltip(`Seen ${timeAgo(s.at)}${s.address ? ` near ${s.address}` : ''}`, { className: 'rf-tip', direction: 'top', offset: [0, -6] });
      group.addLayer(marker);
    });
    group.addTo(map);
    seenRef.current = group;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet?.id, pet?.sightings, ground]);

  // Which pet the card is about.
  useEffect(() => {
    wrapsRef.current.forEach((wrap, id) => wrap.classList.toggle('is-selected', id === selected));
    // The pet the card is about stands over its neighbours, with its dial at full size.
    markersRef.current.forEach((marker, id) => marker.setZIndexOffset(id === selected ? 1000 : pets.find((p) => p.id === id)?.status === 'lost' ? 200 : 0));
    const map = mapRef.current;
    // With a pet's page open the map is flown to that pet, and a pan would stop the flight: the pan is for
    // looking through the force's cards.
    if (!map || !follow || !selected || petRef.current) return;
    const one = pets.find((p) => p.id === selected);
    if (one?.lat != null && map.getZoom() < CLOSE_ZOOM) map.panTo([one.lat, one.lng], { animate: true, duration: 0.5 });
    // The pins are made again when a pet's page opens or closes (above), so the ring is put back on then too:
    // a pet opened from the row the pointer was on is already the one selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, pets, shown, ground, pet?.id, pet?.near]);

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
