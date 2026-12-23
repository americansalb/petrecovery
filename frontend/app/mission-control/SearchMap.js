'use client';

/**
 * The map of one search. It shows four things and nothing else: where the
 * pet was last seen, where it was before that, the ground of the search in
 * areas, and what has been done on each area and how long ago.
 *
 * Founder, 2026-12-23: "If they were last seen, why the hell would the
 * circles be ... where they were originally lost?" The map opens on where
 * the pet was last seen and the ground round it. The first circle, round
 * where the pet was lost, is drawn faint once the pet has been seen away
 * from it.
 *
 * A search fades: the green of an area is drawn from what its searches
 * still count for (app/lib/searchRecord.js), never as a fixed colour, and
 * a label never says "searched" without how long ago.
 *
 * Every label is built from DOM nodes with textContent. A place and a
 * witness's note are typed by members of the public, and Leaflet sets a
 * string label with innerHTML.
 */
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { TILE_URL, tileLayerOptions } from '@/app/lib/maps/tiles';
import { agoShort, areaStatus, isSeenCircle, searchStrength } from '@/app/lib/searchRecord';
import { dayAndTime } from '@/app/lib/timeWords';

const INK = '#0f172a';
const YELLOW = '#fde047';
const GREEN = '#059669';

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

function dot(L, { size, fill, ring, hollow = false }) {
  return L.divIcon({
    className: '',
    html: `<span style="display:block;box-sizing:border-box;width:${size}px;height:${size}px;border-radius:9999px;background:${hollow ? '#fff' : fill};border:${ring}px solid ${INK};box-shadow:0 1px 4px rgba(15,23,42,0.35)"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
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

export default function SearchMap({ last, lost, sightings = [], areas = [], timeZone = null, now = Date.now(), picked = null, onPickArea = null, placing = false, place = null, placeWords = 'You saw the pet here', onPlace = null, fit = [], fitKey = '' }) {
  const box = useRef(null);
  const made = useRef(null);
  const handlers = useRef({ onPickArea, onPlace, placing });
  handlers.current = { onPickArea, onPlace, placing };

  // The map itself, once.
  useEffect(() => {
    let stop = false;
    import('leaflet').then(({ default: L }) => {
      if (stop || !box.current || made.current) return;
      const map = L.map(box.current, { zoomControl: false, attributionControl: true }).setView([last?.lat || 0, last?.lng || 0], 16);
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      L.tileLayer(TILE_URL, tileLayerOptions({ calm: true })).addTo(map);
      const ground = L.layerGroup().addTo(map);
      const pins = L.layerGroup().addTo(map);
      map.on('click', (event) => {
        if (handlers.current.placing && handlers.current.onPlace) handlers.current.onPlace({ lat: event.latlng.lat, lng: event.latlng.lng });
      });
      // Zoomed far out, the names of the areas would lie on top of each other, so they are left off.
      const far = () => box.current?.classList.toggle('mc-far', map.getZoom() < (box.current.clientWidth < 600 ? 16 : 15));
      map.on('zoomend', far);
      made.current = { L, map, ground, pins, fitted: null };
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
      const { L, map, ground, pins } = m;
      ground.clearLayers();
      pins.clearLayers();

      // The ground: faint ones first, so the ground round where the pet was last seen lies on top.
      const ordered = [...areas].sort((a, b) => Number(b.earlier || false) - Number(a.earlier || false));
      for (const area of ordered) {
        if (!Array.isArray(area.outline) || area.outline.length < 3) continue;
        const on = area.status === 'IN_PROGRESS';
        const strength = searchStrength(area, now);
        const isPicked = picked === area.id;
        const shape = L.polygon(area.outline, {
          color: INK,
          weight: isPicked || area.mine ? 3 : 1.25,
          opacity: isPicked || area.mine ? 1 : area.earlier ? 0.3 : 0.65,
          dashArray: area.earlier && !isPicked ? '4 5' : null,
          fillColor: isPicked || on ? YELLOW : GREEN,
          fillOpacity: isPicked ? 0.4 : on ? 0.3 : strength > 0 ? 0.08 + 0.4 * strength : 0.001,
        });
        shape.on('click', (event) => {
          if (handlers.current.placing) return;
          L.DomEvent.stopPropagation(event);
          if (handlers.current.onPickArea) handlers.current.onPickArea(area.id);
        });
        // The circle round a sighting is named by its pin.
        if (!isSeenCircle(area)) {
          shape.bindTooltip(label(area.name, stateOf(area, now)), { permanent: true, direction: 'center', className: `mc-tip${area.earlier ? ' mc-tip-faint' : ''}`, interactive: false });
        }
        shape.addTo(ground);
      }

      // Where the pet has been, in order, joined by a thin line: the way it has moved.
      const seen = [...sightings].filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng)).sort((a, b) => new Date(a.at) - new Date(b.at));
      const hasLost = Number.isFinite(lost?.lat) && Number.isFinite(lost?.lng);
      const path = [...(hasLost ? [[lost.lat, lost.lng]] : []), ...seen.map((s) => [s.lat, s.lng])];
      if (path.length > 1) L.polyline(path, { color: INK, weight: 2, opacity: 0.45, dashArray: '2 7', interactive: false }).addTo(pins);

      // Where the pet was lost, small, unless that is still where it was last seen.
      const lastIsLost = last?.kind !== 'seen';
      if (hasLost && !lastIsLost) {
        L.marker([lost.lat, lost.lng], { icon: dot(L, { size: 12, ring: 3, hollow: true }), interactive: false })
          .bindTooltip(label(`Lost ${lost.at ? dayAndTime(lost.at, timeZone, now) : ''}`.trim()), { permanent: true, direction: 'top', offset: [0, -8], className: 'mc-pin-tip mc-pin-tip-quiet' })
          .addTo(pins);
      }
      // Each earlier sighting, small: its time and the witness's words on pointing at it.
      for (const s of seen) {
        if (!lastIsLost && s.id === last.id) continue;
        L.marker([s.lat, s.lng], { icon: dot(L, { size: 12, fill: INK, ring: 0 }) })
          .bindTooltip(label(`Seen ${dayAndTime(s.at, timeZone, now)}`, [s.place, s.note ? `"${s.note}"` : ''].filter(Boolean).join('. ')), { direction: 'top', offset: [0, -8], className: 'mc-pin-tip mc-pin-tip-quiet' })
          .addTo(pins);
      }
      // Where the pet was last seen: the one large mark on the map, and what the search is centered on.
      if (Number.isFinite(last?.lat) && Number.isFinite(last?.lng)) {
        L.marker([last.lat, last.lng], { icon: dot(L, { size: 20, fill: YELLOW, ring: 4 }), zIndexOffset: 1000, interactive: false })
          .bindTooltip(label(last.title || `Last seen ${agoShort(last.at, now)}`, last.place || ''), { permanent: true, direction: 'top', offset: [0, -12], className: 'mc-pin-tip' })
          .addTo(pins);
      }

      // The place someone is marking for a sighting of their own.
      if (place && Number.isFinite(place.lat)) {
        L.marker([place.lat, place.lng], { icon: dot(L, { size: 22, fill: YELLOW, ring: 5 }), zIndexOffset: 2000, interactive: false })
          .bindTooltip(label(placeWords), { permanent: true, direction: 'top', offset: [0, -13], className: 'mc-pin-tip' })
          .addTo(pins);
      }

      // The view moves only when what the person is looking at changes, never on a plain refresh.
      if (m.fitted !== fitKey && fit.length) {
        m.fitted = fitKey;
        const bounds = L.latLngBounds(fit);
        if (bounds.isValid()) map.fitBounds(bounds.pad(0.12), { maxZoom: 17, animate: false });
      }
    };
    draw();
    return () => clearTimeout(timer);
    // `fit` is read when `fitKey` changes: the key says what is being looked at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areas, sightings, last, lost, picked, place, placeWords, fitKey, now, timeZone]);

  // Leaflet keeps its own classes on the element it draws in, so that element's class never changes here:
  // what does change sits on the element round it.
  return (
    <div className={`mc-map h-full w-full ${placing ? 'mc-placing' : ''}`}>
      <div ref={box} className="h-full w-full bg-midnight-100" role="application" aria-label="Map of the search" />
    </div>
  );
}
