'use client';

/**
 * The globe a screen stands on, and the map a round is played on.
 *
 * `pose="horizon"` is scenery: the Earth rising from the foot of the screen,
 * lit by a sun and turning. `pose="map"` is the round: the whole globe,
 * evenly lit and clear of cloud, to drag, pinch and tap. It is one canvas
 * for the whole game (engine.js), so going from one to the other is a flight
 * and not a page load.
 *
 * It needs no key, costs nothing per view, and names countries only
 * (borders.js). In a browser with no WebGL a round falls back to the flat
 * map, and a horizon is a plain dark sky.
 */

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import KeyboardMap from '../KeyboardMap';
import { inkOn } from '../../lib/ink';
import { chooseLabels } from '../../lib/countryLabels';
import { RAD, arc, boundingCap, disc, project, skyFor, unit, unproject, viewFor, wrapLng, zoomOf } from '../../lib/globe';
import { REVEAL } from '../../lib/motion';
import { reducedMotion, sharedEarth, strokeLines, traceArc, traceArea } from './engine';
import { loadBorders, loadNames } from './borders';
import './earth.css';

const FlatMap = dynamic(() => import('../script/LeafletScriptMap'), { ssr: false });

const NOBODY = [];
const NO_INSET = { top: 0, right: 0, bottom: 0, left: 0 };
/** What the whole world is seen from. The same for every player and every round. */
const HOME = { lng: 32, lat: 16 };
const DAY = [-0.42, 0.66, 0.5];
const NIGHT = [-0.5, 0.62, -0.62];
const CLOSEST = 4200;
const TAP_SLOP = 9;
/** The radius on the screen, in pixels, under which an area of the answer gets a pin. */
const SPOT = 15;
/** The widest an answer can be, from its middle in radians, and still be shown whole. */
const WHOLE = 0.8;

/** The part of the box no panel covers. */
function free(box, inset) {
  const { top = 0, right = 0, bottom = 0, left = 0 } = inset || NO_INSET;
  const width = Math.max(120, box.width - left - right);
  const height = Math.max(120, box.height - top - bottom);
  return { width, height, cx: left + width / 2, cy: top + height / 2 };
}
const homeRadius = (area) => Math.max(60, Math.min(area.width * 0.5, area.height * 0.48));

function nearestRing(rings, point) {
  let best = null;
  let most = -2;
  const [x, y, z] = unit(point.lng, point.lat);
  for (const ring of rings) {
    for (const p of ring) {
      const dot = p[0] * x + p[1] * y + p[2] * z;
      if (dot > most) {
        most = dot;
        best = ring;
      }
    }
  }
  return best;
}

export default function Earth(props) {
  const [earth, setEarth] = useState(undefined);
  useEffect(() => setEarth(sharedEarth()), []);
  if (earth === undefined) return <div className={`pe-earth ${props.className || ''}`} data-pose={props.pose} />;
  if (!earth) return props.pose === 'map' ? <Flat {...props} /> : <div className={`pe-earth ${props.className || ''}`} data-pose="horizon" aria-hidden="true" />;
  return <Globe {...props} earth={earth} />;
}

/** No WebGL: the flat map, in the part of the screen the globe would have had. */
function Flat({ inset = NO_INSET, className = '', ...rest }) {
  return (
    <div className={`pe-earth ${className}`} data-pose="map" style={{ paddingTop: inset.top, paddingRight: inset.right, paddingBottom: inset.bottom, paddingLeft: inset.left }}>
      <FlatMap {...rest} />
    </div>
  );
}

function Globe({
  earth,
  pose = 'horizon',
  className = '',
  // Horizon: the place that is in the middle of what can be seen of it, and
  // sound rings round it. Where it sits is the style sheet's business
  // (earth.css, --crest, --swell, --aside), so a page can move it at a
  // breakpoint, and so its edge is on the screen before any script runs.
  face = null,
  rings = false,
  // Its night side, with the lights of the cities: for a screen with words
  // down the whole of it.
  night = false,
  // Anything that moves the horizon when it changes: a room's phase.
  scene = '',
  // Map
  inset = NO_INSET,
  pin = null,
  onPin,
  mark = null,
  mates = NOBODY,
  mode = 'guess',
  answer = null,
  place = null,
  guess = null,
  results = NOBODY,
  // The end of a game: every round's guess and answer, numbered.
  rounds = NOBODY,
  nearestPoint = null,
  selectedRegion = null,
  onMapTrouble,
}) {
  const hostRef = useRef(null);
  const pinsRef = useRef(null);
  const namesRef = useRef(null);
  const bordersRef = useRef({ small: null, fine: null });
  const revealRef = useRef(null);
  const movedRef = useRef(false);
  const live = useRef({});
  live.current = { pose, inset, mode, onPin, face, onMapTrouble };
  const map = pose === 'map';
  const guessing = map && mode === 'guess' && Boolean(onPin);

  const share = (name) => parseFloat(getComputedStyle(hostRef.current).getPropertyValue(name)) || 0;
  // The stars this screen has behind the Earth (earth.css, --sky), whichever
  // side of it is facing you. Dragging goes round the Earth instead, so there
  // they slide past.
  const starry = (view) => ({ ...view, sky: skyFor(share('--sky'), view.lng) });

  /** Where this pose wants the globe. */
  const rest = () => {
    const { box } = earth;
    const now = live.current;
    if (now.pose === 'map') {
      const area = free(box, now.inset);
      return starry({ ...HOME, r: homeRadius(area), cx: area.cx, cy: area.cy });
    }
    const r = Math.max(160, Math.min(box.width * share('--swell'), box.height * share('--tall')));
    const crest = box.height * share('--crest');
    // How far round from the middle of the disc the middle of the visible
    // part is, so the place asked for is the place that is seen.
    const seen = Math.min(r, (box.height - crest) * 0.42);
    const tilt = Math.asin(Math.max(0, Math.min(1, (r - seen) / r))) / RAD;
    return starry({
      lng: now.face ? now.face[0] : earth.view.lng,
      lat: Math.max(-80, (now.face ? now.face[1] : 30) - tilt),
      r,
      cx: box.width * share('--aside'),
      cy: crest + r,
    });
  };

  // Move in, for as long as this screen is up.
  useEffect(() => {
    const host = hostRef.current;
    const first = !earth.view.r;
    const leave = earth.lend(host, host);
    const settle = (ms) => {
      if (!earth.box.width) return;
      if (revealRef.current?.frame) revealRef.current.frame(ms);
      else earth.fly(rest(), { ms });
    };
    if (first) settle(0);
    if (earth.lost) live.current.onMapTrouble?.();
    earth.onTrouble = () => live.current.onMapTrouble?.();
    const watch = new ResizeObserver(() => {
      const was = earth.box;
      earth.resize();
      // It says so once at the start, which would cut short the flight here.
      if (earth.box === was) return;
      movedRef.current = false;
      settle(0);
    });
    watch.observe(host);
    return () => {
      watch.disconnect();
      leave();
    };
    // A round's map sits in a keyboard target of its own (below), so the
    // node changes with the pose. `rest` reads from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earth, map]);

  // The light: day and cloud for scenery, clear and even for a round.
  useEffect(() => {
    earth.wanted.cloudy = map ? 0 : 1;
    earth.wanted.sunlit = map ? 0 : 1;
    earth.wanted.rings = !map && rings ? 1 : 0;
    earth.sunAt = night && !map ? NIGHT : DAY;
    if (!earth.pictured) earth.sun = earth.sunAt;
    earth.spinning = !map;
    earth.wake();
  }, [earth, map, rings, night]);

  // Scenery: turn to whatever it is asked to face.
  const [faceLng, faceLat] = face || [];
  useEffect(() => {
    if (map || !earth.box.width) return;
    earth.fly(rest(), { ms: 1500 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earth, map, faceLng, faceLat, scene]);

  // Borders and names, once there is a round.
  useEffect(() => {
    if (!map) return undefined;
    let alive = true;
    loadBorders('small').then((lines) => {
      if (!alive) return;
      bordersRef.current.small = lines;
      earth.wake();
    }).catch(() => {});
    return () => {
      alive = false;
    };
  }, [earth, map]);

  // The answer: its areas, and a line from every guess to the nearest of them.
  const shown = useMemo(() => {
    if (!map || mode !== 'result' || !(answer || place || rounds.length)) return null;
    const areas = (answer?.regions || []).map((region) => ({
      rings: region.rings ? region.rings.map((ring) => ring.map(([lng, lat]) => unit(lng, lat))) : [disc(region)],
    }));
    const every = areas.flatMap((area) => area.rings);
    const spots = areas.map((area) => boundingCap(area.rings.flat())).filter(Boolean);
    if (rounds.length) {
      const played = rounds.filter((r) => r.guess && r.answer);
      return {
        areas, every, spots,
        guesses: rounds.flatMap((r) => [r.guess, r.answer]).filter(Boolean),
        lines: played.map((r) => ({ from: r.guess, to: r.answer, points: arc(r.guess, r.answer) })),
      };
    }
    const guesses = results.length ? results : guess ? [{ ...guess, nearestPoint }] : [];
    const lines = guesses.map((g) => {
      let to = place || g.nearestPoint;
      if (!to && every.length) {
        const ring = nearestRing(every, g);
        const [x, y, z] = unit(g.lng, g.lat);
        const p = ring.reduce((best, q) => (q[0] * x + q[1] * y + q[2] * z > best[0] * x + best[1] * y + best[2] * z ? q : best));
        to = { lng: Math.atan2(p[0], p[2]) / RAD, lat: Math.asin(p[1]) / RAD };
      }
      return to ? { from: g, to, color: g.color, points: arc(g, to) } : null;
    }).filter(Boolean);
    return { areas, every, spots, guesses, lines };
  }, [map, mode, answer, place, guess, results, rounds, nearestPoint]);

  // Fly to the answer, or home for a new clue.
  useEffect(() => {
    if (!map) {
      revealRef.current = null;
      return;
    }
    movedRef.current = false;
    if (!shown) {
      revealRef.current = null;
      if (earth.box.width) earth.fly(rest(), { ms: 1300 });
      return;
    }
    const cap = () => {
      if (selectedRegion !== null && shown.areas[selectedRegion]) return boundingCap(shown.areas[selectedRegion].rings.flat());
      const points = shown.guesses.map((g) => unit(g.lng, g.lat));
      if (place) points.push(unit(place.lng, place.lat));
      for (const line of shown.lines) points.push(unit(line.to.lng, line.to.lat));
      // Everywhere it is spoken, when that fits on the side facing you. A
      // language spoken on three continents would be a picture of the globe,
      // so there it is the area each guess was measured to.
      const all = shown.areas.length ? boundingCap([...points, ...shown.every.flat()]) : null;
      if (all && all.angle < WHOLE) return all;
      const rings = shown.lines.length ? new Set(shown.lines.map((line) => nearestRing(shown.every, line.to))) : shown.every.slice(0, 1);
      for (const ring of rings) if (ring) points.push(...ring);
      return boundingCap(points);
    };
    const seen = cap();
    const frame = (ms = 1500) => {
      if (!earth.box.width || !seen) return;
      const area = free(earth.box, live.current.inset);
      const least = homeRadius(area);
      earth.fly(starry(viewFor(seen, area, { least, most: CLOSEST, fill: 0.74 })), { ms, lift: ms ? 0.18 : 0 });
    };
    revealRef.current = { ...shown, frame, at: revealRef.current?.key === shown ? revealRef.current.at : performance.now(), key: shown };
    frame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earth, map, shown, selectedRegion, place]);

  // A panel came or went: keep the globe in what is left.
  const { top = 0, right = 0, bottom = 0, left = 0 } = inset;
  useEffect(() => {
    if (!map || !earth.box.width) return;
    if (revealRef.current) revealRef.current.frame(700);
    else if (!movedRef.current) earth.fly(rest(), { ms: earth.view.r ? 700 : 0 });
    else {
      const area = free(earth.box, live.current.inset);
      earth.fly({ cx: area.cx, cy: area.cy }, { ms: 400 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earth, map, top, right, bottom, left]);

  // Everything drawn over the picture, once a frame.
  useEffect(() => {
    let names = null;
    const tags = new Map();
    let settledAt = 0;
    let wasFlying = true;
    if (map) loadNames().then((rows) => { names = rows; earth.wake(); }).catch(() => {});

    const nameCountries = () => {
      const { view, box } = earth;
      const layer = namesRef.current;
      if (!layer || !names) return;
      const kept = new Set(chooseLabels(names, {
        zoom: zoomOf(view.r),
        width: box.width,
        height: box.height,
        project: (lat, lng) => {
          const p = project(lng, lat, view);
          return p.z > 0.32 ? p : null;
        },
      }));
      for (const [row, tag] of tags) {
        if (kept.has(row)) continue;
        tag.remove();
        tags.delete(row);
      }
      for (const row of kept) {
        if (tags.has(row)) continue;
        const tag = document.createElement('span');
        tag.className = `wg-country-label${row.z <= 2 ? ' wg-country-label--big' : ''}`;
        tag.textContent = row.n;
        layer.append(tag);
        tags.set(row, tag);
      }
    };

    earth.onFrame = (pen, now) => {
      const { view, box } = earth;
      let busy = false;
      if (map) {
        const zoom = zoomOf(view.r);
        if (zoom > 3.4 && !bordersRef.current.fine && !bordersRef.current.asked) {
          bordersRef.current.asked = true;
          loadBorders('fine').then((lines) => { bordersRef.current.fine = lines; earth.wake(); }).catch(() => { bordersRef.current.asked = false; });
        }
        const lines = (zoom > 3.2 && bordersRef.current.fine) || bordersRef.current.small;
        if (lines) {
          pen.lineJoin = 'round';
          strokeLines(pen, lines.borders, view, box);
          pen.lineWidth = Math.min(1.3, 0.55 + zoom * 0.12);
          pen.strokeStyle = 'rgba(255,255,255,0.5)';
          pen.stroke();
          if (!earth.pictured) {
            strokeLines(pen, lines.coast, view, box);
            pen.strokeStyle = 'rgba(160,205,255,0.8)';
            pen.stroke();
          }
        }
        const reveal = revealRef.current;
        if (reveal) {
          const since = reducedMotion() ? 9999 : now - reveal.at;
          const glow = Math.min(1, Math.max(0, (since - REVEAL.lineDelayMs) / 600));
          if (glow > 0 && reveal.every.length) {
            pen.beginPath();
            for (const ring of reveal.every) traceArea(pen, ring, view);
            pen.globalAlpha = glow;
            pen.fillStyle = 'rgba(255,90,54,0.38)';
            pen.fill();
            pen.lineWidth = 2;
            pen.strokeStyle = '#ff8a6b';
            pen.stroke();
            pen.globalAlpha = 1;
          }
          pen.lineCap = 'round';
          reveal.lines.forEach((l, i) => {
            const part = Math.min(1, Math.max(0, (since - REVEAL.lineDelayMs - i * 90) / REVEAL.lineMs));
            if (!part) return;
            traceArc(pen, l.points, view, 1 - (1 - part) ** 3);
            pen.lineWidth = 4.5;
            pen.strokeStyle = 'rgba(0,0,0,0.35)';
            pen.stroke();
            pen.lineWidth = 2.25;
            pen.strokeStyle = '#fff';
            pen.stroke();
          });
          if (since < REVEAL.landMs + reveal.lines.length * 90 + 100) busy = true;
        }
        const flying = earth.flying() || earth.held || earth.gliding;
        if (flying) wasFlying = true;
        else if (wasFlying || (names && !settledAt)) {
          wasFlying = false;
          if (names) settledAt = now;
          nameCountries();
        }
        for (const [row, tag] of tags) {
          const p = project(row.x, row.y, view);
          tag.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`;
          tag.style.opacity = p.z > 0.2 ? 1 : 0;
        }
      }
      for (const node of pinsRef.current?.children || []) {
        const p = project(Number(node.dataset.lng), Number(node.dataset.lat), view);
        node.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
        // An area big enough to be seen needs no pin to find it by.
        const seen = p.z > 0 && !(Number(node.dataset.angle) * view.r > SPOT);
        node.style.visibility = seen ? 'visible' : 'hidden';
      }
      return busy;
    };
    earth.wake();
    return () => {
      tags.forEach((tag) => tag.remove());
      earth.onFrame = null;
    };
  }, [earth, map]);

  // A new pin has to be put where it belongs before it is painted.
  useEffect(() => {
    earth.wake();
  }, [earth, pin, mates, results, rounds, guess, place, mode]);

  // Fingers, mouse and wheel.
  useEffect(() => {
    const host = hostRef.current;
    if (!map) return undefined;
    const fingers = new Map();
    let tapped = null;
    let lastTap = { at: 0, x: 0, y: 0 };
    let push = { x: 0, y: 0, at: 0 };
    let span = 0;
    const spot = (event) => {
      const box = host.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const limits = () => {
      const least = homeRadius(free(earth.box, live.current.inset)) * 0.92;
      return [least, CLOSEST];
    };
    const turnBy = (dx, dy) => {
      const { view } = earth;
      view.lng = wrapLng(view.lng - dx / (view.r * RAD * Math.max(0.35, Math.cos(view.lat * RAD))));
      view.lat = Math.max(-84, Math.min(84, view.lat + dy / (view.r * RAD)));
    };
    /** Bigger or smaller about a point, which stays where it is. */
    const zoomAt = (factor, x, y) => {
      const { view } = earth;
      const [least, most] = limits();
      const before = unproject(x, y, view);
      view.r = Math.max(least, Math.min(most, view.r * factor));
      const after = before && unproject(x, y, view);
      if (after) {
        const cap = 40;
        view.lng = wrapLng(view.lng + Math.max(-cap, Math.min(cap, wrapLng(before.lng - after.lng))));
        view.lat = Math.max(-84, Math.min(84, view.lat + Math.max(-cap, Math.min(cap, before.lat - after.lat))));
      }
    };
    const taken = () => {
      movedRef.current = true;
      earth.stop();
      earth.step = null;
      earth.gliding = false;
    };
    earth.zoomBy = (factor) => {
      taken();
      const { view } = earth;
      const [least, most] = limits();
      earth.fly({ r: Math.max(least, Math.min(most, view.r * factor)) }, { ms: 260 });
    };

    const down = (event) => {
      if (event.target.closest('button, a') || (event.pointerType === 'mouse' && event.button !== 0)) return;
      host.setPointerCapture?.(event.pointerId);
      const at = spot(event);
      fingers.set(event.pointerId, at);
      earth.step = null;
      earth.gliding = false;
      earth.held = true;
      push = { x: 0, y: 0, at: event.timeStamp };
      tapped = fingers.size === 1 ? { ...at, at: event.timeStamp } : null;
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        span = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (event) => {
      const was = fingers.get(event.pointerId);
      if (!was) return;
      const at = spot(event);
      if (tapped && Math.hypot(at.x - tapped.x, at.y - tapped.y) < TAP_SLOP) return;
      if (tapped) {
        tapped = null;
        taken();
        earth.held = true;
      }
      fingers.set(event.pointerId, at);
      const dx = at.x - was.x;
      const dy = at.y - was.y;
      if (fingers.size === 1) {
        turnBy(dx, dy);
        const dt = Math.max(8, event.timeStamp - push.at);
        push = { x: push.x * 0.6 + (dx / dt) * 0.4, y: push.y * 0.6 + (dy / dt) * 0.4, at: event.timeStamp };
      } else {
        const [a, b] = [...fingers.values()];
        const now = Math.hypot(a.x - b.x, a.y - b.y);
        turnBy(dx / 2, dy / 2);
        if (span > 0 && now > 0) zoomAt(now / span, (a.x + b.x) / 2, (a.y + b.y) / 2);
        span = now;
      }
      earth.wake();
    };
    const up = (event) => {
      if (!fingers.delete(event.pointerId)) return;
      if (fingers.size) {
        push = { x: 0, y: 0, at: event.timeStamp };
        return;
      }
      earth.held = false;
      if (tapped && event.type === 'pointerup' && event.timeStamp - tapped.at < 700) {
        const { x, y } = tapped;
        const double = event.timeStamp - lastTap.at < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 28;
        lastTap = { at: event.timeStamp, x, y };
        const point = unproject(x, y, earth.view);
        if (point && live.current.mode === 'guess') live.current.onPin?.(point);
        if (double) {
          taken();
          const { view } = earth;
          const start = { ...view };
          zoomAt(2, x, y);
          const to = { ...view };
          Object.assign(view, start);
          earth.fly(to, { ms: 320 });
        }
      } else if (Math.hypot(push.x, push.y) > 0.12 && event.timeStamp - push.at < 60 && !reducedMotion()) {
        earth.gliding = true;
        earth.step = (dt) => {
          turnBy(push.x * dt * 1000, push.y * dt * 1000);
          const slow = Math.exp(-dt * 4.2);
          push = { ...push, x: push.x * slow, y: push.y * slow };
          if (Math.hypot(push.x, push.y) > 0.01) return true;
          earth.gliding = false;
          earth.step = null;
          return true;
        };
      }
      tapped = null;
      earth.wake();
    };
    let quiet = 0;
    const wheel = (event) => {
      event.preventDefault();
      const at = spot(event);
      taken();
      earth.gliding = true;
      zoomAt(Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.0022)), at.x, at.y);
      earth.wake();
      clearTimeout(quiet);
      quiet = setTimeout(() => {
        earth.gliding = false;
        earth.wake();
      }, 140);
    };
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    host.addEventListener('wheel', wheel, { passive: false });
    return () => {
      clearTimeout(quiet);
      earth.held = false;
      earth.gliding = false;
      earth.step = null;
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
      host.removeEventListener('wheel', wheel);
    };
  }, [earth, map]);

  const people = results.length ? results : NOBODY;
  const globe = (
    <div
      ref={hostRef}
      className={`pe-earth ${className}`}
      data-pose={pose}
      data-script-map={map ? 'earth' : undefined}
      data-map-mode={map ? mode : undefined}
      aria-hidden={map ? undefined : 'true'}
    >
      {map ? (
        <>
          <div ref={namesRef} className="pe-earth-names" aria-hidden="true" />
          <div ref={pinsRef} className="pe-earth-pins">
            {mode === 'guess' ? mates.map((mate) => <Person key={`${mate.lng},${mate.lat}`} {...mate} />) : null}
            {mode === 'guess' && pin ? <Pin key={`${pin.lng},${pin.lat}`} at={pin} color={mark?.color} label={mark?.label} title="Your guess" /> : null}
            {mode === 'result' && guess && !people.length && !rounds.length ? <Pin at={guess} title="Your guess" still /> : null}
            {mode === 'result' ? people.map((one) => <Person key={`${one.title}-${one.lng}`} {...one} />) : null}
            {mode === 'result' ? rounds.map((r, i) => (r.guess ? <Pin key={`g${i}`} at={r.guess} label={String(i + 1)} title={`Round ${i + 1}, your guess`} still /> : null)) : null}
            {mode === 'result' ? rounds.map((r, i) => (r.answer ? <Pin key={`a${i}`} at={r.answer} label={String(i + 1)} answer title={`Round ${i + 1}, the place`} /> : null)) : null}
            {shown?.spots.map((spot) => <Pin key={`s${spot.lng},${spot.lat}`} at={spot} angle={spot.angle} answer title="Spoken here" />)}
            {mode === 'result' && place ? <Pin at={place} answer title={place.title || 'The place'} /> : null}
          </div>
          <div className="pe-earth-zoom">
            <button type="button" onClick={() => earth.zoomBy?.(1.8)} aria-label="Zoom in"><Plus size={18} aria-hidden="true" /></button>
            <button type="button" onClick={() => earth.zoomBy?.(1 / 1.8)} aria-label="Zoom out"><Minus size={18} aria-hidden="true" /></button>
          </div>
        </>
      ) : null}
    </div>
  );
  if (!map) return globe;
  return (
    <KeyboardMap
      interactive={guessing}
      label={mode === 'guess' ? 'Guess map' : 'Answer map'}
      pan={(x, y) => {
        movedRef.current = true;
        const { view } = earth;
        const by = 70 / (view.r * RAD);
        earth.fly({ lng: view.lng + x * by, lat: Math.max(-84, Math.min(84, view.lat - y * by)) }, { ms: 0 });
      }}
      zoom={(direction) => earth.zoomBy?.(direction > 0 ? 1.6 : 1 / 1.6)}
      place={() => {
        const point = unproject(earth.view.cx, earth.view.cy, earth.view);
        if (point) onPin?.(point);
        return point;
      }}
    >
      {globe}
    </KeyboardMap>
  );
}

/** The pin from the picture: a white drop with a black eye, or a player's colour with their initials. */
function Pin({ at, angle, color = '', label = '', title, answer = false, still = false }) {
  return (
    <span className="pe-earth-pin" data-lng={at.lng} data-lat={at.lat} data-angle={angle}>
      <span className="wg-pin" data-answer={answer || undefined} data-still={still || undefined} title={title} style={color ? { '--pin': color, '--pin-ink': inkOn(color) } : undefined}>
        <svg viewBox="0 0 32 42" aria-hidden="true">
          <path d="M16 41C13 31 1.5 27 1.5 15.5a14.5 14.5 0 0 1 29 0C30.5 27 19 31 16 41Z" />
          {label ? null : <circle cx="16" cy="15.5" r="5" />}
        </svg>
        {label ? <b>{label}</b> : null}
      </span>
    </span>
  );
}

function Person({ lat, lng, color, label, title }) {
  return (
    <span className="pe-earth-pin" data-lng={lng} data-lat={lat}>
      <span className="wg-player-pin" title={title} style={{ backgroundColor: color, color: inkOn(color) }}>{label}</span>
    </span>
  );
}
