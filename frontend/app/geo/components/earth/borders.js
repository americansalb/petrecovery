/**
 * Country borders and names for the globe, from files already in the bundle.
 *
 * Only the lines between countries: the coast is in the picture. Natural
 * Earth's small outline is what loads first and what a whole globe needs;
 * the fine one replaces it once somebody zooms in. Countries are named and
 * nothing smaller is, because half the languages in the game are called
 * after the state they are spoken in.
 */
import { unit } from '../../lib/globe';

const cache = {};

/** A line as one flat array, with the circle it fits in, so one off the screen costs nothing. */
function line(coordinates) {
  const points = new Float32Array(coordinates.length * 3);
  const sum = [0, 0, 0];
  coordinates.forEach(([lng, lat], i) => {
    const p = unit(lng, lat);
    points.set(p, i * 3);
    for (let k = 0; k < 3; k++) sum[k] += p[k];
  });
  const length = Math.hypot(...sum) || 1;
  const middle = sum.map((n) => n / length);
  let least = 1;
  for (let i = 0; i < points.length; i += 3) least = Math.min(least, points[i] * middle[0] + points[i + 1] * middle[1] + points[i + 2] * middle[2]);
  return { points, middle, size: Math.acos(Math.max(-1, least)) };
}

const FILES = {
  small: () => import('world-atlas/countries-110m.json'),
  fine: () => import('world-atlas/countries-50m.json'),
};

export function loadBorders(size) {
  if (!cache[size]) {
    cache[size] = Promise.all([FILES[size](), import('topojson-client')]).then(([file, topojson]) => {
      const atlas = file.default || file;
      const { countries } = atlas.objects;
      return {
        borders: topojson.mesh(atlas, countries, (a, b) => a !== b).coordinates.map(line),
        // For a globe whose picture did not load.
        coast: topojson.mesh(atlas, countries, (a, b) => a === b).coordinates.map(line),
      };
    });
    // A failed load is not remembered: the next screen asks again.
    cache[size].catch(() => delete cache[size]);
  }
  return cache[size];
}

export function loadNames() {
  cache.names ||= import('@/app/lib/geo/data/country-labels.json').then((file) => (file.default || file).labels || []);
  cache.names.catch(() => delete cache.names);
  return cache.names;
}
