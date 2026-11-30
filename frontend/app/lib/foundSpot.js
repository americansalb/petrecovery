/**
 * Where and when a lost pet was found, as the owner says it on the
 * "<Pet> is home" sheet (app/mission-control/components/overlays/MarkReunitedModal.js).
 *
 * Both are optional. They are kept on the case (Case.foundLatitude,
 * foundLongitude, foundWhen) so the distance a lost pet was found from where
 * it got out can be counted, by kind of pet and by how it is with people:
 * the number the search simulation is checked against. No page shows the
 * spot; only the export for that work reads it (app/lib/searchExport.js).
 *
 * The place is asked only when someone found the pet out there: the owner
 * searching, or someone who brought it back. A pet that came home by itself
 * was found at home, and one at a shelter was found wherever it was picked
 * up, which the owner does not know.
 */

/** The answers that mean someone found the pet somewhere: the place is asked for these. */
export const ASKS_WHERE = ['FOUND_BY_OWNER', 'REUNITED'];

/** When it was found, as chips; null is "not said". */
export const FOUND_WHEN = [
  { value: 'TODAY', label: 'Today' },
  { value: 'YESTERDAY', label: 'Yesterday' },
  { value: 'EARLIER', label: 'Before that' },
];
const WHEN_IDS = FOUND_WHEN.map((w) => w.value);

/** Whether the sheet asks where the pet was, for this answer to "How did it end?". */
export function asksWhere(resolution) {
  return ASKS_WHERE.includes(resolution);
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * The columns to write from a request body, for a search being marked home
 * with `resolution`: { foundLatitude, foundLongitude, foundWhen }, each only
 * when given and sound. A place for an answer that does not ask for one, or
 * a place that is not on the earth, is left out rather than refused: the
 * search still ends.
 */
export function foundSpotFrom(body, resolution) {
  const out = {};
  const spot = body && typeof body.foundAt === 'object' && body.foundAt ? body.foundAt : null;
  const lat = spot ? Number(spot.lat) : NaN;
  const lng = spot ? Number(spot.lng) : NaN;
  if (asksWhere(resolution) && finite(lat) && finite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)) {
    // Five places, about a metre: as close as a phone can say, and no closer.
    out.foundLatitude = Math.round(lat * 1e5) / 1e5;
    out.foundLongitude = Math.round(lng * 1e5) / 1e5;
  }
  if (WHEN_IDS.includes(body?.foundWhen)) out.foundWhen = body.foundWhen;
  return out;
}
