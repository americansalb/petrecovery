/**
 * Where a search is run from, so every link to a search opens that place.
 *
 * Founder, 2026-12-27, on the links that took him to the search screen:
 * "I don't want to have to go to another page. I should be able to do
 * everything I need to from this as a rescuer, from this page." The search
 * of an open lost pet has been on the pet's own page since 2026-12-28, for
 * the people helping and for whoever runs it. Asked that day whether the
 * owner's emailed link and the strip under the bar should open the pet's
 * page instead of the search screen, he answered "Pet page links".
 *
 * On 2026-12-29, told that the share link, the flyer's link, the report
 * form's last screen and a force's post still opened the search screen, he
 * answered "make it 100%". So every link to a search is built here and
 * nowhere else:
 *
 *   an open lost pet      the pet's page, /cases/<caseNumber>, where its
 *                         search is run
 *   a found pet, or a     the pet's page too. There is no search to run:
 *   search that is over   the search screen had one card for these, and
 *                         its button was the way to this page
 *   an open lost pet      the search screen: the pet's page has no ground
 *   with no place on      to give. New reports always have a place, so
 *   the map               this is an old report
 *
 * The rule reads the report and nothing about the person, so a link
 * answers the same whoever opens it. Pure: every answer is tested
 * (__tests__/lib/search-home.test.js). The pet's page asks the same
 * function whether it runs the search (CasePageClient.js, `canSearch`), so
 * the two cannot come apart.
 */
import { caseStatus } from '@/app/lib/caseLabels';

/** The pet's own page. */
export function petPage(caseNumber) {
  return `/cases/${encodeURIComponent(String(caseNumber))}`;
}

/** The search screen. `ref` is the case number, or the search's id where a row has no number. */
export function searchScreen(ref) {
  return `/mission-control?mission=${encodeURIComponent(String(ref))}`;
}

const placed = (value) => value != null && Number.isFinite(Number(value));

/**
 * Whether the pet's own page runs this search: a lost pet whose search is
 * open, with a place on the map. `pet` is a report as the database or the
 * public API gives it ({ status, resolution, reportType, lastSeenLatitude,
 * lastSeenLongitude }).
 */
export function runsOnPetPage(pet) {
  if (!pet) return false;
  return caseStatus(pet).key === 'lost' && placed(pet.lastSeenLatitude) && placed(pet.lastSeenLongitude);
}

/**
 * The address a link to this search opens. A link is about something, and
 * where the pet's page runs the search it opens on that thing, so nobody is
 * sent to a page to go and find what they were told of:
 *
 *   `area`  the key of one area of the search. The pet's page opens that
 *           area's card and takes nothing (a link that is copied and
 *           opened later must not take ground for anyone).
 *   `talk`  the link is about a word someone wrote. The pet's page brings
 *           what was written in front of its reader (`talkAsked` below).
 *           On a phone it is otherwise a scroll below the first screen.
 *   `seen`  the link is for someone who saw the pet. It opens on the card
 *           that sends a sighting.
 *
 * The search screen has an address for a sighting's form and none for the
 * other two, so there those are left off.
 */
export function searchHome(pet, { area = '', talk = false, seen = false } = {}) {
  const number = pet?.caseNumber ? String(pet.caseNumber) : '';
  const noGround = !pet || (caseStatus(pet).key === 'lost' && !runsOnPetPage(pet));
  if (!number || noGround) return `${searchScreen(number || pet?.id || '')}${seen ? '&action=sighting' : ''}`;
  if (!runsOnPetPage(pet)) return petPage(number);
  const about = seen ? '?seen=1' : area ? `?search=${encodeURIComponent(String(area))}` : talk ? '?talk=1' : '';
  return `${petPage(number)}${about}`;
}

/** Whether the address asks for the talk: `?talk=1`, from the notice of a word (app/lib/searchTalk.js). */
export function talkAsked(query = '') {
  return new URLSearchParams(query).get('talk') === '1';
}
