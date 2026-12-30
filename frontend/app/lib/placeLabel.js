/**
 * A short place name for a last-seen address: "Orlando, FL".
 *
 * Addresses arrive in whatever shape the geocoder that answered gave
 * back. Nominatim's are long and end in a postcode and the country
 * ("13107, Southeast 169th Avenue, Happy Valley, Clackamas County,
 * Oregon, 97086, United States"); Apple's and typed ones are short
 * ("Walmart, 3838 South Semoran Boulevard, Orlando, Florida"). The public
 * case list used to take the last two comma parts as the city and the
 * first two letters of the state, which printed "97086, UN" and
 * "Philadelphia, PE" on nearly every real report, in page titles and in
 * every link preview.
 *
 * So this reads an address from the right: drop the country and the
 * postcode, find the state, then walk left past the county and township
 * to the town. Anything it cannot place returns null, and callers show
 * PIN_ONLY_LABEL or nothing rather than a guess.
 */

import { STATE_ABBR } from '@/app/lib/usStates';
import { looksLikeCoordinates, isNoPlace } from '@/app/lib/maps/reverseLabel';

const US_COUNTRY = /^(united states( of america)?|usa|u\.?s\.?a?\.?)$/i;
const POSTCODE = /^\d{3,6}(-\d{4})?$/;
const STATE_THEN_ZIP = /^([a-z .]+?)\s+\d{5}(-\d{4})?$/i;
const ADMIN_AREA = /\b(county|township|parish|parroquia|borough|census area|municipality|municipio|district|region|province|lga)\b/i;
const STREET_WORD = /\b(street|st|road|rd|avenue|ave|boulevard|blvd|drive|dr|lane|ln|way|court|ct|place|pl|highway|hwy|parkway|pkwy|circle|cir|trail|trl|terrace|ter|route|calle|rue|via|avenida)\b\.?$/i;

const ABBRS = new Set(Object.values(STATE_ABBR));

/** "Florida" or "FL" -> "FL"; anything else -> null. */
function stateOf(part) {
  const lower = part.toLowerCase().replace(/\.$/, '');
  if (STATE_ABBR[lower]) return STATE_ABBR[lower];
  // Two capitals only: "IN" is Indiana, "In" is not a state.
  if (/^[A-Z]{2}$/.test(part) && ABBRS.has(part)) return part;
  return null;
}

/** A house number, a road, a county: not the name of a town. */
function isTownName(part) {
  return !/\d/.test(part) && !ADMIN_AREA.test(part) && !STREET_WORD.test(part);
}

/**
 * @param {string} address
 * @returns {{ city: string, state: string, country: string, label: string } | null}
 */
export function parsePlace(address) {
  if (typeof address !== 'string' || !address.trim() || looksLikeCoordinates(address)) return null;

  let parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  let country = '';
  if (parts.length > 1 && US_COUNTRY.test(parts[parts.length - 1])) {
    country = 'US';
    parts = parts.slice(0, -1);
  }

  // "Austin, TX 78701": split the state off its ZIP, then drop bare postcodes.
  parts = parts
    .map((p) => {
      const m = p.match(STATE_THEN_ZIP);
      return m && stateOf(m[1].trim()) ? m[1].trim() : p;
    })
    .filter((p) => !POSTCODE.test(p));

  let stateIndex = -1;
  for (let i = parts.length - 1; i >= 0; i--) {
    if (stateOf(parts[i])) {
      stateIndex = i;
      break;
    }
  }

  if (stateIndex >= 0) {
    const state = stateOf(parts[stateIndex]);
    const before = parts.slice(0, stateIndex).reverse();
    const city = before.find(isTownName)
      || before.find((p) => ADMIN_AREA.test(p) && !/\d/.test(p))
      || '';
    return {
      city,
      state,
      country: 'US',
      label: city ? `${city}, ${state}` : parts[stateIndex],
    };
  }

  if (country === 'US' || parts.length === 0) return null;

  // Outside the US: the last part is the country, the one before it the
  // region. The town is the nearest plain name left of the region.
  if (parts.length === 1) return isTownName(parts[0]) ? { city: parts[0], state: '', country: '', label: parts[0] } : null;
  const foreign = parts[parts.length - 1];
  const rest = parts.slice(0, -1);
  const candidates = (rest.length > 1 ? rest.slice(0, -1) : rest).reverse();
  const city = candidates.find(isTownName) || '';
  return city ? { city, state: '', country: foreign, label: `${city}, ${foreign}` } : null;
}

/** Just the label, or null. */
export function placeLabel(address) {
  return parsePlace(address)?.label || null;
}

/** A numbered street ("5th St", "42nd St and Broadway") is a street, not a house. */
const ORDINAL = /^\d+(st|nd|rd|th)\b/i;
/** Roads and landmarks whose own name ends in a number: "Highway 290", "County Road 12", "Pier 39", "Calle 26". */
const NUMBERED = /\b(highway|hwy|route|rte|road|rd|ruta|carretera|autopista|interstate|i|us|sr|cr|fm|rm|sh|loop|pier|muelle|exit|salida|gate|puerta|km|terminal|dock|lot|zone|zona|sector|trail|line|calle|carrera|cra|avenida)\s+\d+[a-z]?$/i;

/**
 * A place as it may be shown to people who are not the owner: the street
 * or the landmark, and never a house number, wherever in the address the
 * number is written.
 *
 *   "4001 Ramsey Ave, Austin"        Ramsey Ave
 *   "4001 1/2 Ramsey Ave"            Ramsey Ave
 *   "Hauptstrasse 12, Berlin"        Hauptstrasse
 *   "Av. Insurgentes Sur 1234"       Av. Insurgentes Sur
 *   "5th St and Main St"             5th St and Main St   (a numbered street is a street)
 *   "Highway 290", "Pier 39"         as written           (the number is the name)
 *
 * Where no street can be told apart from a number, the town if the
 * address names one, and otherwise nothing: never the address as typed.
 * Words stored in place of a place ("Marked on the map") are no place.
 */
export function placeOnly(address) {
  const raw = String(address || '').trim();
  if (isNoPlace(raw)) return '';
  let first = raw.split(',')[0].trim().replace(/^near\s+/i, '');
  // A number in front, as North America writes it.
  if (!ORDINAL.test(first)) first = first.replace(/^\d+[a-z]?(\s+\d+\/\d+)?\s+/i, '');
  // A number behind, as most of the world writes it.
  if (!NUMBERED.test(first)) first = first.replace(/\s+\d+[a-z]?$/i, '');
  if (first && (ORDINAL.test(first) || !/^\d/.test(first))) return first;
  return parsePlace(raw)?.label || '';
}

/**
 * Where the pet was lost or found, as a card names it: a town or a city,
 * never a postcode or a street number. This used to take the second-to-last
 * comma part of the address, which for a "Use my location" report is the
 * postcode ("LOST: Mia - 78701").
 *
 * A US address is read the way the pet's page reads it (parsePlace,
 * app/lib/placeLabel.js): "Austin, TX". Elsewhere there is no state to find,
 * so the card names the city or region the address ends in, before the
 * country: "Ciudad de México" from Nominatim's "Calle de Durango 200, Roma
 * Norte, Cuauhtémoc, Ciudad de México, 06700, México". A part with a digit
 * in it is a postcode or a house number and is never the place. Empty when
 * nothing is left: the card then names no place rather than a guess.
 */
export function missionPlace(address) {
  if (typeof address !== 'string' || !address.trim() || looksLikeCoordinates(address)) return '';
  const parsed = parsePlace(address);
  if (parsed?.country === 'US') return parsed.label;
  const all = address.split(',').map((p) => p.trim()).filter(Boolean);
  // A US address with no state in it: the town is the last plain name before the country.
  const us = all.length > 1 && US_COUNTRY.test(all[all.length - 1]);
  const parts = (us ? all.slice(0, -1) : all).filter((p) => !/\d/.test(p) && !(us && /\bcounty\b/i.test(p)));
  if (!parts.length) return '';
  if (us || parts.length < 3) return parts[parts.length - 1];
  return parts[parts.length - 2];
}
