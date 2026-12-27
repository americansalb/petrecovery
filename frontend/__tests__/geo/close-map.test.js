/** @jest-environment jsdom */
/** A round that ends while its map is still moving must not throw after it. */
import L from 'leaflet';
import { closeMap } from '@/app/geo/components/script/LeafletScriptMap';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function movingMap() {
  const host = document.createElement('div');
  Object.defineProperties(host, { clientWidth: { value: 340 }, clientHeight: { value: 210 } });
  document.body.appendChild(host);
  const map = L.map(host, { maxBounds: [[-85, -180], [85, 180]], zoomControl: false }).setView([20, 0], 3);
  map.panBy([60, 20], { animate: true });
  return map;
}

test('a pan under way, a zoom on its timer and a flick all end quietly', async () => {
  const errors = [];
  const listen = (event) => { errors.push(event.message); event.preventDefault(); };
  window.addEventListener('error', listen);
  const map = movingMap();
  const pan = map._panAnim;
  expect(pan._inProgress).toBe(true);
  map._animatingZoom = true;
  setTimeout(() => map._onZoomTransitionEnd(), 20);
  requestAnimationFrame(() => map.panBy([40, 10], { animate: true }));
  closeMap(map);
  pan._complete(); // the frame loop that got away reaching its end
  await wait(120);
  window.removeEventListener('error', listen);
  expect(errors).toEqual([]);
});

test('closing it twice is fine', () => {
  const map = movingMap();
  closeMap(map);
  expect(() => closeMap(map)).not.toThrow();
});
