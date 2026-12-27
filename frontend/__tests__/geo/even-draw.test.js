/**
 * Players asked why Street was only the USA. It was not, but the United
 * States, Canada and Australia were 53% of all rounds. This holds the draw
 * to a mix a player would call the world, and holds boards that were already
 * open to the places they opened with.
 */
import { createCandidateSource, drawFor, EVEN_DRAW_FROM } from '@/app/lib/geo/server/sampler';
import { APPLE_COVERAGE, APPLE_COVERAGE_2026, CITIES } from '@/app/lib/geo/coverage';
import { countryByCode } from '@/app/lib/geo/server/countries';

const DRAWS = 6000;
function shares() {
  const count = {};
  for (let i = 0; i < DRAWS; i++) {
    const { cca2 } = createCandidateSource({ mode: 'balanced', radius: 'standard', seed: `mix${i}` }, 0).next().country;
    count[cca2] = (count[cca2] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(count).map(([cc, n]) => [cc, n / DRAWS]));
}

test('no country is more than one round in ten, and English-speaking ones are a minority', () => {
  const share = shares();
  expect(Math.max(...Object.values(share))).toBeLessThan(1 / 10);
  expect(share.US + share.CA + share.AU).toBeLessThan(0.28);
  expect(['US', 'CA', 'AU', 'NZ', 'GB', 'IE'].reduce((sum, cc) => sum + share[cc], 0)).toBeLessThan(0.42);
  expect(Object.keys(share).sort()).toEqual([...APPLE_COVERAGE].sort());
});

test('every covered country is known by name and has a city to land in', () => {
  for (const cc of APPLE_COVERAGE) {
    expect({ cc, known: Boolean(countryByCode(cc)), city: CITIES.some((c) => c.country === cc) }).toEqual({ cc, known: true, city: true });
  }
});

test('a board that opened under the old list keeps drawing from it', () => {
  for (const seed of ['daily-2026-12-31', 'cup-2026-W53', 'ranked-2026-12-31T23']) {
    expect({ seed, covered: drawFor(seed).covered }).toEqual({ seed, covered: APPLE_COVERAGE_2026 });
  }
  for (const seed of ['daily-2027-01-01', 'cup-2027-W01', 'ranked-2027-01-01T00', 'abc123', undefined]) {
    expect({ seed, covered: drawFor(seed).covered }).toEqual({ seed, covered: APPLE_COVERAGE });
  }
  expect(APPLE_COVERAGE_2026.size).toBe(23);
  expect(new Date(EVEN_DRAW_FROM).toISOString()).toBe('2027-01-01T00:00:00.000Z');
});

test('the places on a running board did not move', () => {
  // Drawn with the code as it was the day before the change.
  const { lat, lng, country } = createCandidateSource({ mode: 'daily', radius: 'standard', seed: 'daily-2026-12-26' }, 0).next();
  expect({ cc: country.cca2, lat: lat.toFixed(4), lng: lng.toFixed(4) }).toEqual({ cc: 'DK', lat: '56.2011', lng: '10.2142' });
});
