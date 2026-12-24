'use client';

/**
 * The map of one search, and the whole screen: everything else floats on
 * it. Founder, 2026-12-23: "Should feel like a video game. And the
 * information should be clear."
 *
 * So the map is the board, and it says what has been done without a word
 * read. Ground nobody has searched lies dark. A search lights its area,
 * and the light goes out again over a day, because a pet can walk back
 * onto ground that was searched (app/lib/searchRecord.js: the light is
 * drawn from what the area's searches still count for, never as a fixed
 * colour). An area someone is on is yellow. Everything outside the ground
 * of the search is darker still, so the eye stays on the ground.
 *
 * One mark is larger than all the others and beats: where the pet was
 * last seen. Founder, the same day: "If they were last seen, why the hell
 * would the circles be ... where they were originally lost?" The map
 * opens on that mark and the ground round it; the ground from earlier in
 * the search is a faint dashed line.
 *
 * The rest of what people did is on it too (founder, 2026-12-24: "should
 * we not see where the flyers have been posted?"): a small sheet of paper
 * where a flyer is up, a small house where somebody asked. `show` leaves
 * one kind of thing on the map and takes the others off, so that which
 * side has none can be read at a glance.
 *
 * A label never says "searched" without how long ago. Every label is
 * built from DOM nodes with textContent: a place and a witness's note are
 * typed by members of the public, and Leaflet sets a string label with
 * innerHTML.
 */
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { SATELLITE_ATTRIBUTION, SATELLITE_LABELS_URL, SATELLITE_URL, TILE_MAX_ZOOM, TILE_URL, tileLayerOptions } from '@/app/lib/maps/tiles';
import { agoShort, areaStatus, isSeenCircle, searchStrength } from '@/app/lib/searchRecord';
import { inOutline } from '@/app/lib/searchMarks';
import { dayAndTime } from '@/app/lib/timeWords';

const NAVY = '#020617';
const YELLOW = '#fde047';
const GREEN = '#34d399';
const WHITE = '#ffffff';
/** How dark ground nobody has searched lies, and how dark everything outside the search. */
const DARK = 0.42;
const OUTSIDE = 0.74;

function label(title, line) {
  const root = document.createElement('div');
  const b = document.createElement('b');
  b.textContent = title;
  root.appendChild(b);
  if (line) {
    const span = document.createElement('span');
    span.textContent = line;
    root.appendChild(span);
  }
  return root;
}

function mark(L, { size, className }) {
  return L.divIcon({ className: '', html: `<span class="${className}"><i></i><i></i><b></b></span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}

/** What a mark says on pointing at it: "Flyer, put up yesterday" and by whom, where names are sent. */
function pinLabel(pin, now) {
  const did = pin.kind === 'DOORS' ? 'Asked at this home' : 'Flyer put up';
  return label(`${did} ${agoShort(pin.at, now)}`, pin.by ? `by ${pin.by}` : '');
}

/** What an area says while the map shows one kind of mark: how many are in it. */
function marksIn(area, pins, kind) {
  const n = pins.filter((p) => p.kind === kind && inOutline(p, area.outline)).length;
  if (kind === 'DOORS') return n ? `${n} ${n === 1 ? 'home' : 'homes'} asked` : 'No homes asked yet';
  return n ? `${n} ${n === 1 ? 'flyer' : 'flyers'}` : 'No flyers yet';
}
const KIND_SHOWN = { flyers: 'FLYERS', homes: 'DOORS' };

/** The line round a set of points, for the edge of the ground of the search: [[lat, lng], ...]. */
function edgeOf(points) {
  const pts = points.map(([lat, lng]) => [lng, lat]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return [];
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(pts), ...half(pts.slice().reverse())].map(([lng, lat]) => [lat, lng]);
}

/** Who is on an area, for someone who is sent names; otherwise how many. */
function stateOf(area, now) {
  if (area.mine) return isSeenCircle(area) ? 'You said you would go here' : 'You are searching it';
  const names = (area.who || []).map((w) => w.name).filter(Boolean);
  if (area.status === 'IN_PROGRESS' && names.length) {
    const shown = names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ');
    return `${shown} ${names.length === 1 ? 'is' : 'are'} ${isSeenCircle(area) ? 'there' : 'searching it'} now`;
  }
  return areaStatus(area, now);
}

export default function SearchMap({
  last,
  lost,
  sightings = [],
  areas = [],
  pins = [],
  show = 'all',
  marking = null,
  marks = [],
  onMark = null,
  onUnmark = null,
  onPickPin = null,
  playing = false,
  timeZone = null,
  now = Date.now(),
  picked = null,
  hot = null,
  picking = false,
  onPickArea = null,
  placing = false,
  place = null,
  placeWords = 'You saw the pet here',
  onPlace = null,
  fit = [],
  fitKey = '',
  pad = null,
  base = 'photo',
}) {
  const box = useRef(null);
  const made = useRef(null);
  const handlers = useRef({});
  handlers.current = { onPickArea, onPlace, placing, picking, marking, onMark, onUnmark, onPickPin };

  // The map itself, once.
  useEffect(() => {
    let stop = false;
    import('leaflet').then(({ default: L }) => {
      if (stop || !box.current || made.current) return;
      const map = L.map(box.current, {
        zoomControl: false,
        attributionControl: true,
        zoomSnap: 0.25,
        // Drawn well past the edges of the screen, so the ground stays dark while the view moves to a new sighting.
        renderer: L.svg({ padding: 1.2 }),
      }).setView([last?.lat || 0, last?.lng || 0], 16);
      map.attributionControl.setPrefix(false);
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      const ground = L.layerGroup().addTo(map);
      const onTop = L.layerGroup().addTo(map);
      map.on('click', (event) => {
        const at = { lat: event.latlng.lat, lng: event.latlng.lng };
        if (handlers.current.marking && handlers.current.onMark) handlers.current.onMark(at);
        else if (handlers.current.placing && handlers.current.onPlace) handlers.current.onPlace(at);
      });
      // Zoomed far out, the names of the areas would lie on top of each other, so they are left off.
      const far = () => box.current?.classList.toggle('mc-far', map.getZoom() < 14.5);
      map.on('zoomend', far);
      made.current = { L, map, ground, onTop, fitted: null, tiles: [], base: null, flying: false, waiting: null };
      far();
      box.current.dispatchEvent(new CustomEvent('mc-map-ready'));
    });
    return () => {
      stop = true;
      if (made.current) {
        made.current.map.remove();
        made.current = null;
      }
    };
    // The map is made once; what is on it is drawn below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // What is on it, drawn again whenever the search changes.
  useEffect(() => {
    let tries = 0;
    let timer = null;
    const draw = () => {
      const m = made.current;
      if (!m) {
        if (tries++ < 50) timer = setTimeout(draw, 100);
        return;
      }
      // While the view is on its way somewhere, anything drawn new would land beside its place: it waits.
      if (m.flying) {
        m.waiting = draw;
        return;
      }
      const { L, map, ground, onTop } = m;

      // The picture under everything: the ground from above, or the street map, both drawn dark.
      if (m.base !== base) {
        m.tiles.forEach((layer) => map.removeLayer(layer));
        m.tiles =
          base === 'streets'
            ? [L.tileLayer(TILE_URL, tileLayerOptions({ dark: true }))]
            : [L.tileLayer(SATELLITE_URL, { attribution: SATELLITE_ATTRIBUTION, maxZoom: TILE_MAX_ZOOM, className: 'mc-photo' }), L.tileLayer(SATELLITE_LABELS_URL, { maxZoom: TILE_MAX_ZOOM, className: 'mc-roads' })];
        m.tiles.forEach((layer) => layer.addTo(map));
        m.base = base;
      }

      ground.clearLayers();
      onTop.clearLayers();

      // Everything outside the ground of the search, darker than any of it.
      const near = areas.filter((a) => !a.earlier && Array.isArray(a.outline) && a.outline.length >= 3);
      const edge = edgeOf((near.length ? near : areas).flatMap((a) => a.outline || []));
      if (edge.length >= 3) {
        L.polygon(
          [
            [
              [-89, -360],
              [-89, 360],
              [89, 360],
              [89, -360],
            ],
            edge,
          ],
          { stroke: false, fillColor: NAVY, fillOpacity: OUTSIDE, fillRule: 'evenodd', interactive: false }
        ).addTo(ground);
      }

      // The ground: the faint ground from earlier first, so the ground round where the pet was last seen lies on top.
      const ordered = [...areas].sort((a, b) => Number(b.earlier || false) - Number(a.earlier || false));
      // One kind of mark on its own: the areas are only their edges, and say how many of it they hold.
      const only = KIND_SHOWN[show] || null;
      const plain = Boolean(only) || show === 'sightings';
      for (const area of ordered) {
        if (!Array.isArray(area.outline) || area.outline.length < 3) continue;
        const on = area.status === 'IN_PROGRESS';
        const strength = searchStrength(area, now);
        const chosen = picked === area.id || hot === area.id;
        const none = only && !area.earlier && !isSeenCircle(area) && marksIn(area, pins, only).startsWith('No ');
        let look;
        if (plain) look = none ? { color: YELLOW, weight: 3, opacity: 1, dashArray: '2 8', lineCap: 'round', fillColor: YELLOW, fillOpacity: 0.1 } : { color: WHITE, weight: 1, opacity: area.earlier ? 0.2 : 0.45, fillColor: NAVY, fillOpacity: area.earlier ? 0.001 : 0.2 };
        else if (chosen || area.mine) look = { color: YELLOW, weight: 3.5, opacity: 1, fillColor: YELLOW, fillOpacity: 0.26 };
        else if (area.earlier) look = { color: strength > 0 ? GREEN : WHITE, weight: 1, opacity: 0.4, dashArray: '3 6', fillColor: GREEN, fillOpacity: strength > 0 ? 0.05 + 0.2 * strength : 0.001 };
        // Someone is on it now: its edge moves.
        else if (on) look = { color: YELLOW, weight: 2.5, opacity: 1, fillColor: YELLOW, fillOpacity: 0.1 };
        // A search lights the ground, and the light goes out as the search fades.
        else if (strength > 0) look = { color: GREEN, weight: 2, opacity: 0.4 + 0.6 * strength, fillColor: NAVY, fillOpacity: DARK * (1 - strength) };
        else look = { color: WHITE, weight: 1.25, opacity: 0.5, fillColor: NAVY, fillOpacity: DARK };
        if (!plain && strength > 0 && !area.earlier && !on && !chosen && !area.mine) {
          L.polygon(area.outline, { stroke: false, fillColor: GREEN, fillOpacity: 0.06 + 0.16 * strength, interactive: false }).addTo(ground);
        }
        const shape = L.polygon(area.outline, { ...look, className: plain ? '' : area.mine ? 'mc-mine' : on && !chosen ? 'mc-busy' : '' });
        shape.on('click', (event) => {
          if (handlers.current.placing || handlers.current.marking) return;
          L.DomEvent.stopPropagation(event);
          if (handlers.current.onPickArea) handlers.current.onPickArea(area.id);
        });
        shape.on('mouseover', () => {
          if (handlers.current.placing || handlers.current.marking || chosen || area.mine) return;
          shape.setStyle(handlers.current.picking && !area.full ? { color: YELLOW, weight: 3, opacity: 1, fillColor: YELLOW, fillOpacity: 0.18 } : { weight: look.weight + 1.25, opacity: 1 });
        });
        shape.on('mouseout', () => shape.setStyle(look));
        // The circle round a sighting is named by its pin.
        if (!isSeenCircle(area) && show !== 'sightings' && !(plain && area.earlier) && !playing) {
          shape.bindTooltip(label(area.name, only ? marksIn(area, pins, only) : stateOf(area, now)), { permanent: !area.earlier, sticky: Boolean(area.earlier), direction: 'center', className: `mc-tip${area.earlier ? ' mc-tip-faint' : ''}`, interactive: false });
        }
        shape.addTo(ground);
      }

      // Where a flyer is up and where somebody asked at a home.
      for (const pin of pins) {
        const flyer = pin.kind === 'FLYERS';
        if (show === 'areas' || show === 'sightings' || (only && pin.kind !== only)) continue;
        const [w, h] = flyer ? (only ? [15, 19] : [10, 13]) : only ? [17, 17] : [11, 11];
        const el = document.createElement('span');
        el.className = `mc-pin ${flyer ? 'mc-flyer' : 'mc-home'}`;
        L.marker([pin.lat, pin.lng], { icon: L.divIcon({ className: '', html: el, iconSize: [w, h], iconAnchor: [w / 2, h / 2] }), interactive: !playing && !marking && !placing && !picking, keyboard: false, zIndexOffset: -500 })
          .bindTooltip(pinLabel(pin, now), { direction: 'top', offset: [0, -h / 2], className: 'mc-tag mc-tag-quiet' })
          .on('click', (event) => {
            L.DomEvent.stopPropagation(event);
            if (handlers.current.placing || handlers.current.marking) return;
            if (handlers.current.onPickPin) handlers.current.onPickPin(pin.id);
          })
          .addTo(onTop);
      }
      // The places somebody is marking now, before they are saved. Pressing one takes it off.
      marks.forEach((at, i) => {
        const el = document.createElement('span');
        el.className = `mc-pin mc-draft ${marking === 'DOORS' ? 'mc-home' : 'mc-flyer'}`;
        const size = marking === 'DOORS' ? [20, 20] : [18, 23];
        L.marker([at.lat, at.lng], { icon: L.divIcon({ className: '', html: el, iconSize: size, iconAnchor: [size[0] / 2, size[1] / 2] }), zIndexOffset: 1500 })
          .on('click', (event) => {
            L.DomEvent.stopPropagation(event);
            if (handlers.current.onUnmark) handlers.current.onUnmark(i);
          })
          .addTo(onTop);
      });

      // Where the pet has been, in order, joined by a dotted line: the way it has moved.
      const seen = [...sightings].filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng)).sort((a, b) => new Date(a.at) - new Date(b.at));
      const hasLost = Number.isFinite(lost?.lat) && Number.isFinite(lost?.lng);
      const path = [...(hasLost ? [[lost.lat, lost.lng]] : []), ...seen.map((s) => [s.lat, s.lng])];
      if (path.length > 1) L.polyline(path, { color: YELLOW, weight: 2.5, opacity: 0.75, dashArray: '1 9', lineCap: 'round', interactive: false }).addTo(onTop);

      // Where the pet was lost, small, unless that is still where it was last seen.
      const lastIsLost = last?.kind !== 'seen';
      if (hasLost && !lastIsLost) {
        L.marker([lost.lat, lost.lng], { icon: mark(L, { size: 14, className: 'mc-spot mc-spot-hollow' }), interactive: false })
          .bindTooltip(label(`Lost ${lost.at ? dayAndTime(lost.at, timeZone, now) : ''}`.trim()), { permanent: true, direction: 'top', offset: [0, -9], className: 'mc-tag mc-tag-quiet' })
          .addTo(onTop);
      }
      // Each earlier sighting, small: its time and the witness's words on pointing at it.
      for (const s of seen) {
        if (!lastIsLost && s.id === last.id) continue;
        L.marker([s.lat, s.lng], { icon: mark(L, { size: 14, className: 'mc-spot' }) })
          .bindTooltip(label(`Seen ${dayAndTime(s.at, timeZone, now)}`, [s.place, s.note && show !== 'sightings' ? `"${s.note}"` : ''].filter(Boolean).join('. ')), { permanent: show === 'sightings', direction: 'top', offset: [0, -9], className: 'mc-tag mc-tag-quiet' })
          .addTo(onTop);
      }
      // Where the pet was last seen: the one large mark on the map, and what the search is centered on.
      if (Number.isFinite(last?.lat) && Number.isFinite(last?.lng)) {
        L.marker([last.lat, last.lng], { icon: mark(L, { size: 22, className: 'mc-beacon' }), zIndexOffset: 1000, interactive: false })
          .bindTooltip(label(last.title || `Last seen ${agoShort(last.at, now)}`, last.place || ''), { permanent: true, direction: 'top', offset: [0, -16], className: 'mc-tag' })
          .addTo(onTop);
      }

      // The place someone is marking for a sighting of their own.
      if (place && Number.isFinite(place.lat)) {
        L.marker([place.lat, place.lng], { icon: mark(L, { size: 26, className: 'mc-beacon mc-beacon-new' }), zIndexOffset: 2000, interactive: false })
          .bindTooltip(label(placeWords), { permanent: true, direction: 'top', offset: [0, -18], className: 'mc-tag mc-tag-new' })
          .addTo(onTop);
      }

      // The view moves only when what the person is looking at changes, never on a plain refresh. The cards float
      // over the left of the map, so the ground is fitted into what is left of it.
      if (m.fitted !== fitKey && fit.length) {
        const first = m.fitted === null;
        m.fitted = fitKey;
        const bounds = L.latLngBounds(fit);
        if (bounds.isValid()) {
          // On a narrow window the card is along the bottom instead, and takes about half the height.
          const wide = (box.current?.clientWidth || 0) >= 1024;
          const tall = box.current?.clientHeight || 0;
          const room = { paddingTopLeft: wide && pad ? [pad.left, pad.top] : [16, 160], paddingBottomRight: wide && pad ? [pad.right, pad.bottom] : [16, Math.round(tall * 0.5)], maxZoom: 17 };
          if (first) map.fitBounds(bounds, { ...room, animate: false });
          else {
            m.flying = true;
            map.once('moveend', () => {
              m.flying = false;
              const next = m.waiting;
              m.waiting = null;
              if (next) next();
            });
            map.flyToBounds(bounds, { ...room, duration: 0.9 });
          }
        }
      }
    };
    draw();
    return () => clearTimeout(timer);
    // `fit` is read when `fitKey` changes: the key says what is being looked at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areas, pins, show, marking, marks, playing, placing, picking, sightings, last, lost, picked, hot, place, placeWords, fitKey, now, timeZone, base]);

  // Leaflet keeps its own classes on the element it draws in, so that element's class never changes here:
  // what does change sits on the element round it.
  return (
    <div className={`mc-map h-full w-full ${placing || marking ? 'mc-placing' : ''} ${picking ? 'mc-picking' : ''}`}>
      <div ref={box} className="h-full w-full bg-midnight-950" role="application" aria-label="Map of the search" />
    </div>
  );
}
