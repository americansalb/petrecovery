/**
 * Candidate points for a round, per mode.
 *
 * A source hands out {lat, lng, country, radiusKm} candidates one at a
 * time from a seeded generator. The probe (Google) or the browser
 * (Apple) then tests them in order. Seeded sources are deterministic,
 * which is all a daily challenge or a challenge link needs.
 *
 * Server only.
 */

import { createRng, randomPointInDisk, randomSeedString, roundSeed, weightedIndex } from '../random';
import { WORLD_SIZE_KM } from '../distance';
import { RADIUS_PRESETS } from '../modes';
import { APPLE_COVERAGE, APPLE_COVERAGE_2026, citiesFor } from '../coverage';
import { challengeWindow } from './challenges';
import { countryByCode, getCountries } from './countries';

export class GeoSamplerError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'GeoSamplerError';
    this.code = code;
  }
}

/**
 * How far out an Apple city spot lands: r = radius * u**APPLE_SPREAD.
 *
 * 1.5 rather than the 0.5 that is uniform over the disk's area. It cuts
 * the draws past half the radius from three in four to about one in
 * three, so the first spot the browser tries is far more often a street
 * Apple has driven. The edge of the city is still reachable, so a round
 * in an outer suburb is still possible; it is just no longer the common
 * case, and the common case was costing four seconds a miss.
 */
export const APPLE_SPREAD = 1.5;

/**
 * Boards that open from this moment draw from the 2026-12-26 list.
 *
 * Everybody on a daily, a cup or a ranked board plays the same places, and
 * the places come from the board's own seed, so a board already open has to
 * go on drawing from the list it opened with or it holds two sets of them.
 */
export const EVEN_DRAW_FROM = Date.UTC(2027, 0, 1);

/** Which countries a seed draws from, and how much each country's size counts. */
export function drawFor(seed) {
  const opened = challengeWindow(String(seed || '').replace('-', ':'))?.start;
  if (opened !== undefined && opened < EVEN_DRAW_FROM) return { covered: APPLE_COVERAGE_2026, power: 0.5 };
  // The square root gave Canada, the United States and Australia 53% of
  // all rounds between them, and players asked why it was only America.
  // The fourth root leaves big countries the likeliest and no more than
  // about one round in eleven each.
  return { covered: APPLE_COVERAGE, power: 0.25 };
}

/** Search radius for a country: the preset, shrunk for small countries. */
export function radiusForCountry(country, presetKm) {
  const area = country?.areaKm2 || 0;
  if (!area) return Math.min(presetKm, 5);
  return Math.min(presetKm, Math.max(1, 0.25 * Math.sqrt(area)));
}

/**
 * Apple Look Around is city streets, and only city streets: no
 * countryside, no photo spheres, and no server-side probe. So on Apple
 * every mode is a draw from the curated city list (app/lib/geo/coverage.js),
 * filtered by what the mode asks for, and the browser tries the drawn
 * spots in order until Look Around loads one. The list is the whole
 * Apple world; adding a covered city to it is how that world grows.
 *
 *   balanced,  a covered country first, weighted by the fourth root of
 *   daily, cup,  its area (drawFor, above), then one of its cities
 *   ranked,
 *   streak
 *
 * There were continent and country modes too, drawing from one part of
 * the list. They are retired (app/lib/geo/modes.js, RETIRED_MODES),
 * because choosing a place showed the player what is covered.
 */
function appleSource(config, rng, presetKm) {
  const { covered, power } = drawFor(config.seed);
  const cities = citiesFor('apple', covered);
  if (!cities.length) throw new GeoSamplerError('no_cities', 'No cities for Apple Look Around');
  const byCountry = new Map();
  for (const city of cities) {
    if (!byCountry.has(city.country)) byCountry.set(city.country, []);
    byCountry.get(city.country).push(city);
  }
  const spot = (city) => {
    // Toward the middle of the city, where Look Around actually is. See
    // randomPointInDisk: the uniform-over-area default put three draws
    // in four past half the radius, each miss cost a four-second browser
    // timeout, and a round took a median of eleven seconds to start.
    const point = randomPointInDisk(rng, city, city.radiusKm, { spread: APPLE_SPREAD });
    return { lat: point.lat, lng: point.lng, country: countryByCode(city.country), city: city.name, radiusKm: Math.min(presetKm, 2) };
  };
  const fromCountries = (countries) => {
    const pool = countries.filter((c) => byCountry.has(c.cca2));
    if (!pool.length) return null;
    const weights = pool.map((c) => Math.max(1, c.areaKm2 || 1) ** power);
    return () => {
      const list = byCountry.get(pool[weightedIndex(rng, weights)].cca2);
      return spot(list[Math.floor(rng() * list.length)]);
    };
  };

  let next = null;
  switch (config.mode) {
    case 'balanced':
    case 'daily':
    case 'cup':
    case 'ranked':
    case 'streak':
    // A room made before the region modes were retired carries its old
    // mode in the config it was created with, and plays World.
    case 'continent':
    case 'country':
      next = fromCountries(getCountries().filter((c) => c.cca2 && covered.has(c.cca2)));
      break;
    default:
      throw new GeoSamplerError('unknown_mode', `${config.mode} is not a mode Apple Look Around can play`);
  }
  if (!next) throw new GeoSamplerError('empty_pool', 'No covered countries to sample from');
  return next;
}

/**
 * Build a candidate source for one round.
 * Returns { next(), stats, sizeKm, rng }.
 */
export function createCandidateSource(config, roundIndex = 0) {
  const seed = config.seed ? roundSeed(config.seed, roundIndex) : `${randomSeedString()}-${Date.now()}-${roundIndex}`;
  const rng = createRng(seed);
  const presetKm = RADIUS_PRESETS[config.radius]?.km ?? RADIUS_PRESETS.standard.km;
  const stats = { skippedWater: 0 };

  // One imagery, so one source: the curated city list, drawn by mode
  // (appleSource above). The Google branch that used to live here, with
  // its land sampler, its off-coverage pool and its covered-country
  // gate, went with Google.
  // Every mode draws from the whole list, so every round is scored at
  // world scale. A country or continent round used to be scored against
  // that place's own box.
  const next = appleSource(config, rng, presetKm);
  return { next, stats, sizeKm: WORLD_SIZE_KM, rng };
}
