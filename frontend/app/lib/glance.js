/**
 * The search in figures and one or two words, for a page that is read at a
 * glance.
 *
 * Founder, 2026-12-30, of the pet's search page: "I feel like we need to
 * transition away from a lot of text to visiual colors and symbols like I
 * need to be able to glance and know - no full sentences please".
 *
 * Each of these stands beside a symbol, and the sentence it stands for is
 * still said to a screen reader and on a pointer's hover, by whoever draws
 * it. Nothing is said shorter than it is true: an age is an age ("3d"),
 * never "searched" on its own, and a count is of what anyone can check.
 */
import { wholeDays } from './elapsed';

const MIN = 60 * 1000;

/** How long ago, in as few letters as it takes: "now", "12m", "3h", "2d", "5w". Empty with no time. */
export function ageShort(at, now = Date.now()) {
  const t = at == null || at === '' ? NaN : new Date(at).getTime();
  if (!Number.isFinite(t)) return '';
  const minutes = Math.floor(Math.max(0, now - t) / MIN);
  if (minutes < 2) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h`;
  const days = wholeDays(now - t);
  return days < 60 ? `${days}d` : `${Math.floor(days / 7)}w`;
}

const KIND_OF_ROAD = /\s+(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|court|ct|place|pl|parkway|pkwy|highway|hwy)\.?(?=$|\s+(?:and|&)\s|,|\s·)/gi;

/** A street or a corner by its name alone: "Lavaca & W 11th" for "Lavaca St and W 11th St". */
export function placeShort(text) {
  const full = String(text || '').split(',')[0].trim();
  const short = full.replace(KIND_OF_ROAD, '').replace(/\s+and\s+/gi, ' & ').trim();
  return short || full;
}

/** An area by its place in the circle: "Middle", "North", "Sighting". */
export function areaShort(area) {
  if (!area) return '';
  if (/^seen-/.test(String(area.key || ''))) return 'Sighting';
  const name = String(area.name || '').replace(/^the\s+/i, '').replace(/\s+side$/i, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** What to do about each thing the map can show in an area, in the fewest words that still say it. */
const DO = { road: 'Cross at crossings', rail: 'Stay off tracks', water: 'Stay on the bank' };
const WHAT = { road: 'Main road', rail: 'Rail line', water: 'Water' };

/** [{ kind, names: "Guadalupe · Lavaca", act: "Cross at crossings" }]: the caution an area's card carries (areaSearch.js, cautionLines). */
export function hazardsShort(area) {
  const held = Array.isArray(area?.hazards) ? area.hazards : [];
  return ['road', 'rail', 'water']
    .map((kind) => {
      const of = held.filter((h) => h.kind === kind);
      if (!of.length) return null;
      const names = [...new Set(of.map((h) => placeShort(h.name)).filter(Boolean))];
      return { kind, names: names.join(' · ') || WHAT[kind], act: DO[kind] };
    })
    .filter(Boolean);
}

/** What the owner's words on how to be with the pet rule out, as symbols can say it. Their own words are one tap away. */
export function behaveShort(text) {
  const t = String(text || '').toLowerCase();
  const no = [];
  if (/\b(don.?t|do not|never)\b[^.]*\bchas/.test(t)) no.push('Chase');
  if (/\b(don.?t|do not|never)\b[^.]*\b(call out|shout|call (them|him|her|it)\b)/.test(t)) no.push('Call out');
  if (/\b(don.?t|do not|never)\b[^.]*\b(grab|touch|reach|corner)/.test(t)) no.push('Grab');
  return no.slice(0, 2);
}

/** Feet up to a quarter mile, then miles: "450 ft", "0.6 mi". */
export function farShort(meters) {
  const m = Number(meters);
  if (!Number.isFinite(m)) return '';
  const feet = m * 3.28084;
  return feet < 1320 ? `${Math.max(50, Math.round(feet / 50) * 50)} ft` : `${(m / 1609.344).toFixed(1)} mi`;
}

/** Which way from one point to another, in degrees from north. */
export function wayFrom(from, to) {
  const rad = Math.PI / 180;
  const y = Math.sin((to.lng - from.lng) * rad) * Math.cos(to.lat * rad);
  const x = Math.cos(from.lat * rad) * Math.sin(to.lat * rad) - Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos((to.lng - from.lng) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
