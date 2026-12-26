'use client';

/**
 * The script game's map when Apple will not draw one.
 *
 * A script round is played on Apple Maps like the rest of the game
 * (AppleScriptMap). This is what happens when it cannot be: the MapKit
 * token this repository ships is locked to the reunitepets.org origin,
 * so on localhost, on a preview deployment or on a clone with an empty
 * environment MapKit refuses, and the day's quota can refuse as well.
 * The round is a sentence and a pin, so it needs a map with edges on it
 * and nothing else. This one is drawn from files already in the bundle:
 * no key, no account, no quota, and nothing fetched from anyone while a
 * round is played.
 *
 * It was the map this screen shipped with, on CARTO's raster tiles
 * until those stopped being free without a key: in September 2026 every
 * tile came back stamped "API KEY REQUIRED". A world outline needs no
 * tile server. The country polygons the server already scores with
 * (Natural Earth 1:110m, the world-atlas package) are drawn here as
 * vector shapes, and the country names come from Natural Earth's own
 * label anchors.
 *
 * **Countries are named, nothing smaller is.** Reading a country from
 * its silhouette is a different game and a worse one: this round asks
 * which language, not whether you can pick Paraguay out of a line-up.
 * A state or a city name would hand over the answer, so the map has
 * neither, and that is the only reason the world is drawn without them.
 *
 * Same contract as AppleScriptMap so the play client does not care
 * which it has: tap to pin, and on the reveal draw where the language
 * is spoken, because the answer is an area rather than a point.
 *
 * If the outline chunk cannot be loaded (a captive network on a first
 * visit), a latitude and longitude grid is drawn in its place and
 * `onMapTrouble` fires so the screen can say so. A round on a grid is
 * harder than a round on a map, but it is still a round; a round on an
 * empty rectangle is a bug report.
 */

import 'leaflet/dist/leaflet.css';
import './script-round.css';
import { useEffect, useRef, useState } from 'react';
import { chooseLabels } from '../../lib/countryLabels';
import { revealMapPadding } from '../../lib/mapFit';
import KeyboardMap from '../KeyboardMap';

const ANSWER = '#16a34a';
const GUESS = '#e08c0a';
// Warm land on a pale sea, matching script-round.css. A map reads
// better as paper than as a hole in the dark.
const LAND = { fillColor: '#f7f2e7', fillOpacity: 1, color: '#cbbda6', weight: 0.7, opacity: 1 };
const MIN_ZOOM = 0;
// 1:110m coastlines are simplified; past this they read as polygons
// rather than coasts, and nothing in the round needs closer.
const MAX_ZOOM = 7;

function showWorld(map) {
  map.stop();
  const size = map.getSize();
  if (size.x < 32 || size.y < 32) return;
  map.fitBounds([[-55, -180], [75, 180]], { padding: [12, 12], animate: false });
}

/**
 * Take a map down with nothing left running.
 *
 * remove() deletes the panes but not what is still moving them, and each
 * of these threw afterwards, reading a pane that was gone: a zoom ending
 * on its own timer; a flick, which starts its glide a frame after the
 * finger lifts; and the pan back inside maxBounds, which stop() itself
 * sets going again by firing moveend, leaving a frame loop nothing can
 * cancel. They happen when a round ends under a map that is moving.
 */
export function closeMap(map) {
  try {
    map.setMaxBounds(null);
    map.stop();
    map.remove();
  } catch {
    /* already gone */
  }
  map._panAnim?.off();
  map._animatingZoom = false;
  map.panBy = () => map;
}

/**
 * The world's outline and the names on it, loaded once per page. The
 * outline is the same polygon set the server scores with, so what the
 * player pins on is what the answer is measured against.
 */
let worldPromise = null;
function loadWorld() {
  if (!worldPromise) {
    worldPromise = Promise.all([
      import('world-atlas/countries-110m.json'),
      import('topojson-client'),
      import('@/app/lib/geo/data/country-labels.json'),
    ]).then(([atlas, topojson, labels]) => {
      const topology = atlas.default || atlas;
      return {
        land: splitAtAntimeridian(topojson.feature(topology, topology.objects.countries)),
        labels: (labels.default || labels).labels || [],
      };
    });
    // A failed load is not cached: the next mount tries again.
    worldPromise.catch(() => {
      worldPromise = null;
    });
  }
  return worldPromise;
}

/**
 * Cut every ring where it crosses the antimeridian.
 *
 * Russia and Fiji have rings that run off one edge of the world and
 * come back on the other. Drawn flat, the segment between those two
 * points is a line straight across the map, and the world outline grew
 * three of them. Splitting the ring at the jump leaves each piece on
 * its own side, which is what the eye expects and what the old raster
 * tiles did for us.
 */
function splitAtAntimeridian(collection) {
  const cut = (ring) => {
    const jumps = [];
    for (let i = 1; i < ring.length; i++) {
      if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) jumps.push(i);
    }
    if (!jumps.length) return [ring];
    // A ring is a loop, and its start point is wherever the data happens
    // to begin. Cutting in place leaves the piece before the first
    // crossing and the piece after the last one as separate polygons,
    // although they are the same piece of land either side of an
    // arbitrary seam: Leaflet then closes each back to that start point
    // and draws a chord through the country. Rotating the ring to begin
    // at a crossing makes the wrap-around join itself.
    const closed =
      ring.length > 3 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
    const open = closed ? ring.slice(0, -1) : ring.slice();
    const start = jumps[0] % open.length;
    const rotated = open.slice(start).concat(open.slice(0, start));

    const parts = [];
    let part = [rotated[0]];
    for (let i = 1; i < rotated.length; i++) {
      if (Math.abs(rotated[i][0] - rotated[i - 1][0]) > 180) {
        if (part.length >= 3) parts.push(part);
        part = [];
      }
      part.push(rotated[i]);
    }
    if (part.length >= 3) parts.push(part);
    return parts.length ? parts : [ring];
  };
  const polygons = (coords, type) => (type === 'Polygon' ? [coords] : coords);
  return {
    ...collection,
    features: collection.features.map((feature) => {
      const { type, coordinates } = feature.geometry || {};
      if (type !== 'Polygon' && type !== 'MultiPolygon') return feature;
      const out = [];
      for (const polygon of polygons(coordinates, type)) {
        for (const ring of polygon) for (const piece of cut(ring)) out.push([piece]);
      }
      return { ...feature, geometry: { type: 'MultiPolygon', coordinates: out } };
    }),
  };
}

/** A marker that needs no image file, so there are no 404s for Leaflet's default icons. */
function dot(L, color, label) {
  return L.divIcon({
    className: '',
    html: `<div class="wg-pin" style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fffdf8;box-shadow:0 2px 8px rgba(43,38,32,.35)" title="${label}"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

/**
 * A player's pin in a room: their colour, with their initials in it.
 * Built as an element rather than a string of markup, because a player's
 * name is whatever they typed.
 */
function playerDot(L, { color, label, title }) {
  const node = document.createElement('div');
  node.className = 'wg-player-pin';
  node.style.backgroundColor = color;
  node.textContent = label || '';
  node.title = title || '';
  return L.divIcon({ className: '', html: node, iconSize: [26, 26], iconAnchor: [13, 13] });
}

/**
 * Country names, shown from the zoom Natural Earth's cartographers set,
 * and only where there is room for them (app/geo/lib/countryLabels.js).
 *
 * Recomputed on pan as well as zoom, because what fits depends on where
 * the map is looking: two names that collide in the middle of the
 * screen are two names with space around them once one of them is near
 * an edge.
 */
function addLabels(L, map, rows) {
  const markers = new Map(
    rows.map((row) => [
      row,
      L.marker([row.y, row.x], {
        icon: L.divIcon({
          className: '',
          html: `<span class="wg-country-label${row.z <= 2 ? ' wg-country-label--big' : ''}">${row.n}</span>`,
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
        pane: 'labels',
      }),
    ])
  );
  const shown = new Set();
  const sync = () => {
    const size = map.getSize();
    const kept = new Set(
      chooseLabels(rows, {
        zoom: map.getZoom(),
        width: size.x,
        height: size.y,
        project: (lat, lng) => {
          try {
            return map.latLngToContainerPoint([lat, lng]);
          } catch {
            return null;
          }
        },
      })
    );
    for (const [row, marker] of markers) {
      const wanted = kept.has(row);
      if (wanted === shown.has(row)) continue;
      if (wanted) {
        marker.addTo(map);
        shown.add(row);
      } else {
        map.removeLayer(marker);
        shown.delete(row);
      }
    }
  };
  map.on('zoomend', sync);
  map.on('moveend', sync);
  sync();
  return () => {
    map.off('zoomend', sync);
    map.off('moveend', sync);
  };
}

// One empty list for every render that has none, so the effects below are
// never handed a "new" one.
const NOBODY = [];

/**
 * `mates` are a room's teammates who have locked in, shown while you are
 * still choosing. `results` are everybody's guesses at a room's reveal,
 * and take the place of the single `guess` of a solo round. Both are
 * `{ lat, lng, color, label, title }`; results may carry `nearestPoint`.
 * `mark` is `{ color, label }`, and puts your own pin in those too.
 */
export default function LeafletScriptMap({ pin, onPin, answer = null, guess = null, nearestPoint = null, selectedRegion = null, mode = 'guess', className = '', onMapTrouble, mates = NOBODY, results = NOBODY, mark = null }) {
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const leafletRef = useRef(null);
  const pinRef = useRef(null);
  const drawnRef = useRef([]);
  const fitRevealRef = useRef(null);
  const onPinRef = useRef(onPin);
  const onTroubleRef = useRef(onMapTrouble);
  // Leaflet arrives in its own chunk, so the map does not exist on the
  // first render. The effects below wait for this rather than for their
  // own props to change: this map can be mounted into a round that is
  // already at its reveal, when Apple refuses mid-game, and the answer
  // still has to be drawn.
  const [ready, setReady] = useState(false);
  const markColor = mark?.color || '';
  const markLabel = mark?.label || '';
  const interactiveRef = useRef(mode === 'guess');
  onPinRef.current = onPin;
  onTroubleRef.current = onMapTrouble;
  interactiveRef.current = mode === 'guess';

  useEffect(() => {
    if (typeof window === 'undefined' || !hostRef.current || mapRef.current) return undefined;
    let cancelled = false;
    let stopLabels = null;
    // The map exists as soon as Leaflet does, and the land is painted on
    // when its chunk lands, the way tiles used to stream in: a tap
    // before then is still a tap on the map, and nothing waits on the
    // larger file.
    loadWorld().catch(() => null);
    import('leaflet').then((mod) => {
      const L = mod.default || mod;
      if (cancelled || !hostRef.current || mapRef.current) return;
      const map = L.map(hostRef.current, {
        // The world once, not tiled sideways forever: a pin at the same
        // place on a repeated world would score differently.
        worldCopyJump: false,
        maxBounds: [[-85, -180], [85, 180]],
        maxBoundsViscosity: 1,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        zoomControl: false,
        zoomSnap: 0.25,
        keyboard: false,
        attributionControl: true,
      }).setView([20, 0], 2);
      showWorld(map);
      L.control.zoom({ position: 'bottomleft' }).addTo(map);
      map.on('click', (event) => {
        if (!interactiveRef.current) return;
        onPinRef.current?.({ lat: event.latlng.lat, lng: event.latlng.lng });
      });
      leafletRef.current = L;
      mapRef.current = map;
      setReady(true);

      // Land below the overlays, names above them but below the answer:
      // a country's name should not be hidden by the shape drawn on it,
      // and should not cover the pin either.
      map.createPane('land').style.zIndex = 350;
      map.createPane('labels').style.zIndex = 450;
      map.getPane('labels').style.pointerEvents = 'none';
      loadWorld()
        .then(({ land, labels }) => {
          if (cancelled || mapRef.current !== map) return;
          // A few thousand vertices pan and zoom faster on a canvas than
          // as SVG, and the land is not interactive, so a tap on a
          // country is a tap on the map.
          L.geoJSON(land, {
            pane: 'land',
            style: LAND,
            interactive: false,
            renderer: L.canvas({ pane: 'land', padding: 0.5 }),
            attribution: 'Natural Earth',
          }).addTo(map);
          stopLabels = addLabels(L, map, labels);
        })
        .catch(() => {
          if (cancelled || mapRef.current !== map) return;
          drawGraticule(L, map);
          onTroubleRef.current?.();
        });
    });
    return () => {
      cancelled = true;
      stopLabels?.();
      if (mapRef.current) closeMap(mapRef.current);
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // The pin being placed.
  useEffect(() => {
    if (!ready || !hostRef.current || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      const map = mapRef.current;
      if (!map) return;
      map.stop();
      map.invalidateSize({ pan: false });
      if (interactiveRef.current && !pinRef.current) showWorld(map);
      else fitRevealRef.current?.(false);
    });
    observer.observe(hostRef.current);
    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    if (pinRef.current) {
      map.removeLayer(pinRef.current);
      pinRef.current = null;
    }
    if (!pin || mode !== 'guess') return;
    pinRef.current = L.marker([pin.lat, pin.lng], { icon: markColor ? playerDot(L, { color: markColor, label: markLabel, title: 'Your guess' }) : dot(L, GUESS, 'Your guess'), keyboard: false }).addTo(map);
  }, [pin, mode, ready, markColor, markLabel]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L || mode !== 'guess') return undefined;
    const markers = mates.map((mate) =>
      L.marker([mate.lat, mate.lng], { icon: playerDot(L, mate), keyboard: false, interactive: false }).addTo(map)
    );
    return () => {
      if (mapRef.current === map) markers.forEach((marker) => map.removeLayer(marker));
    };
  }, [mates, mode, ready]);

  // The reveal: where the language is spoken, and how far off the pin was.
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    for (const layer of drawnRef.current) map.removeLayer(layer);
    drawnRef.current = [];
    fitRevealRef.current = null;
    if (mode !== 'result' || !answer) {
      // A new clue starts with the whole world, not the previous answer.
      if (mode === 'guess') {
        showWorld(map);
      }
      return;
    }

    const drawn = [];
    let focusedShape = null;
    for (const region of answer.regions || []) {
      const style = { color: ANSWER, weight: 2, fillColor: ANSWER, fillOpacity: 0.22, className: 'wg-region' };
      // South Asian languages are drawn as the states, districts and
      // divisions they are spoken in, clipped where a language covers
      // part of one; the rest of the corpus is still a disc, and says
      // so by being one (app/lib/geo/server/regions.js).
      const shape = region.rings
        ? L.polygon(region.rings.map((ring) => ring.map(([lng, lat]) => [lat, lng])), style)
        : L.circle([region.lat, region.lng], { ...style, radius: region.radiusKm * 1000 });
      drawn.push(shape.addTo(map).bindTooltip(`${region.name} (${answer.name})`));
      if (answer.regions.indexOf(region) === selectedRegion) focusedShape = shape;
    }
    for (const g of results) {
      const nearest = g.nearestPoint || nearestRegion(g, answer.regions || []);
      if (nearest) {
        drawn.push(L.polyline([[g.lat, g.lng], [nearest.lat, nearest.lng]], { color: g.color, weight: 2.5, dashArray: '6 6', className: 'wg-line' }).addTo(map));
      }
      drawn.push(L.marker([g.lat, g.lng], { icon: playerDot(L, g), keyboard: false }).addTo(map));
    }
    if (guess && !results.length) {
      drawn.push(L.marker([guess.lat, guess.lng], { icon: dot(L, GUESS, 'Your guess'), keyboard: false }).addTo(map));
      // To the nearest point on the region's edge when the server
      // measured one, which is where the language actually starts;
      // otherwise to the nearest region's middle.
      const nearest = nearestPoint || nearestRegion(guess, answer.regions || []);
      if (nearest) {
        drawn.push(
          L.polyline(
            [
              [guess.lat, guess.lng],
              [nearest.lat, nearest.lng],
            ],
            { color: GUESS, weight: 2.5, dashArray: '6 6', className: 'wg-line' }
          ).addTo(map)
        );
      }
    }
    drawnRef.current = drawn;

    try {
      const group = L.featureGroup(focusedShape ? [focusedShape] : drawn);
      const bounds = group.getBounds();
      const fit = (animate = true) => {
        const size = map.getSize();
        const padding = revealMapPadding(size.x, size.y);
        if (!bounds.isValid() || !padding) return;
        map.stop();
        const options = { ...padding, maxZoom: MAX_ZOOM, duration: 0.9, easeLinearity: 0.2, animate };
        if (animate) map.flyToBounds(bounds, options);
        else map.fitBounds(bounds, options);
      };
      fitRevealRef.current = fit;
      // Restoration can mount directly into a reveal while layout is settling.
      // An immediate fit is deterministic; an in-flight fly can be cancelled by
      // Leaflet's resize handling and leave the answer offscreen.
      fit(false);
    } catch (error) {
      console.warn('[Script map] Could not frame the answer', error?.message || error);
    }
  }, [answer, guess, results, nearestPoint, selectedRegion, mode, ready]);

  return <KeyboardMap className={className} interactive={mode === 'guess' && Boolean(onPin)} label={mode === 'guess' ? 'Guess map' : 'Answer map'}
    pan={(x, y) => mapRef.current?.panBy([x * 80, y * 80], { animate: false })}
    zoom={(direction) => mapRef.current?.setZoom(mapRef.current.getZoom() + direction, { animate: false })}
    place={() => {
      const center = mapRef.current?.getCenter();
      if (!center) return null;
      const point = { lat: Math.max(-85, Math.min(85, center.lat)), lng: Math.max(-180, Math.min(180, center.lng)) };
      onPinRef.current?.(point);
      return point;
    }}>
    <div ref={hostRef} className="h-full w-full" style={{ background: '#dce9f2', '--wg-label': '#6a6050' }} data-script-map="leaflet" data-map-mode={mode} />
  </KeyboardMap>;
}

/**
 * A bare latitude and longitude grid, drawn when the outline does not
 * load.
 *
 * It is not a map, but it is not nothing: the equator, the tropics and
 * the meridians are enough to place a pin roughly where you mean, so a
 * round stays answerable on a network that lost the one chunk.
 */
function drawGraticule(L, map) {
  const line = (points, weight, color) => L.polyline(points, { color, weight, opacity: 0.5, interactive: false }).addTo(map);
  for (let lng = -180; lng <= 180; lng += 30) {
    line([[-85, lng], [85, lng]], lng === 0 ? 1.5 : 0.75, lng === 0 ? '#8a7f6c' : '#b6a892');
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    line([[lat, -180], [lat, 180]], lat === 0 ? 1.5 : 0.75, lat === 0 ? '#8a7f6c' : '#b6a892');
  }
  // The tropics, which are where most of the world's languages are.
  for (const lat of [23.44, -23.44]) line([[lat, -180], [lat, 180]], 0.75, '#c8bba4');
}

/** Straight-line nearest by squared degrees: only used to draw a line. */
function nearestRegion(from, regions) {
  let best = null;
  let bestScore = Infinity;
  for (const region of regions) {
    const score = (region.lat - from.lat) ** 2 + (region.lng - from.lng) ** 2;
    if (score < bestScore) {
      bestScore = score;
      best = region;
    }
  }
  return best;
}
