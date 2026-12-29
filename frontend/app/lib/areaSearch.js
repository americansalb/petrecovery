/**
 * Searching a pet's ground from the pet's own page.
 *
 * Founder, 2026-12-27, having tapped "Help search" and landed on another
 * screen: "It feels too much like I'm going onto a different platform when
 * I begin searching for a single pet. I don't understand why I can't just
 * do it within the carpenter pet rescue", and when the map had been fixed
 * and the button still left the page, "it still seems to take us to a
 * different page when I try to help for a dog". So someone helping picks
 * an area, takes it and says it is searched without leaving the pet's
 * page. The board is the search's own (GET and PATCH
 * /api/mission/[id]/board): one record of who took what and when,
 * whichever screen it was done from.
 *
 * These are that flow's words and choices, with nothing of the screen in
 * them. An area is never called searched without when, and nobody is said
 * to be on one: it was taken so long ago (founder, 2026-12-26).
 */
import { RING, inWords, rankAreas } from '@/app/lib/searchCircle';
import { timeAgo } from '@/app/lib/caseLabels';
import { hazardLines, searchStrength } from '@/app/mission-control/lib/ground';
import { PAWS, rankOf, nextRank } from '@/app/lib/trail';

/**
 * The game (app/lib/trail.js; founder, 2026-11-13: "This has to feel like a
 * fun game and drive engagement, not feel like a chore"). The search screen
 * showed a helper the paw prints a search leaves, their own count and rank
 * on the pet's search, and the team's. When searching moved onto the pet's
 * page (2026-12-27) none of that came with it. These are the same counts
 * and the same words, for the pet's page. Nothing is worked out here: the
 * prints are the record of searches, counted by the board.
 *
 * `pawsLeft`: what the search just made leaves, and what its debrief adds.
 * A search far shorter than the area takes leaves none, and neither does a
 * debrief on it: nothing is paid for speed.
 */
export function pawsLeft(just) {
  if (!just || just.short) return { search: 0, debrief: 0 };
  return { search: PAWS.SEARCH, debrief: PAWS.DEBRIEF };
}

const prints = (n) => `${n} paw ${n === 1 ? 'print' : 'prints'}`;

/** "You have 7 paw prints on Max's search. Scout. 1 more to Tracker.", or '' before the first print. */
export function myTrailLine(trail, name) {
  const mine = trail?.mine;
  if (!(mine?.paws > 0)) return '';
  const next = nextRank(mine.paws);
  return `You have ${prints(mine.paws)} on ${name}'s search. ${rankOf(mine.paws)}.${next ? ` ${next.need} more to ${next.name}.` : ''}`;
}

/** "3 helpers have left 12 paw prints on this search.", or '' while there are none. The team's count: there is no board of who has the most. */
export function teamTrailLine(trail) {
  if (!(trail?.paws > 0)) return '';
  return `${trail.helpers === 1 ? '1 helper has' : `${trail.helpers} helpers have`} left ${prints(trail.paws)} on this search.`;
}

/** The debrief's answer to "How much of it did you cover?", as the search keeps it (app/lib/searchZones.js, COVERED). */
export const COVER_CHOICES = [
  ['ALL', 'All of it'],
  ['MOST', 'Most of it'],
  ['PART', 'Part of it'],
];

/**
 * Someone out on an area sees their own place on the pet's map only this
 * near the pet, in metres. Further off it would be a dot on another map,
 * and the card says so instead.
 */
export const ME_NEAR_M = 20000;
/**
 * And the map moves to take them in only when they are this near the pet
 * or the area they took, in metres. From further off, showing them would
 * mean zooming out until the search could not be read.
 */
export const ME_VIEW_M = 1500;

/**
 * Where someone's own place stands to a search: 'near' (the map shows
 * them with it), 'away' (their dot is drawn, off the view the map keeps)
 * or 'far' (not drawn). `spots`: the pet's place and the heart of the
 * area they took, as { lat, lng }; `apart(a, b)` gives metres.
 */
export function placeToSearch(me, spots = [], apart = () => Infinity) {
  if (!me) return null;
  const off = Math.min(...spots.filter((p) => p && typeof p.lat === 'number' && typeof p.lng === 'number').map((p) => apart(p, me)));
  if (!(off <= ME_NEAR_M)) return 'far';
  return off <= ME_VIEW_M ? 'near' : 'away';
}

const isSeen = (area) => area?.ring === RING.SEEN;

/** The area this person is on, if they took one. */
export const heldArea = (areas = []) => areas.find((a) => a.mine) || null;

/** The area the next person who asks is given: the first in the order ground is given out in (rankAreas). */
export function nextArea(areas = []) {
  return rankAreas(areas)[0] || null;
}

/** The area with this key, as the map names it when it is tapped. */
export const areaByKey = (areas = [], key = '') => areas.find((a) => a.key === key) || null;

/**
 * The areas in an order someone can find their way in: the middle, the
 * sides round from north, the outer areas the same way, then the circles
 * round sightings, the latest sighting first.
 */
export function inOrder(areas = []) {
  const turn = (a) => ((Number(a.a) || 0) + 45) % 360;
  const seenAt = (a) => (a.sightingAt ? new Date(a.sightingAt).getTime() : 0);
  return [...areas].sort((x, y) => Number(isSeen(x)) - Number(isSeen(y)) || (isSeen(x) ? seenAt(y) - seenAt(x) : x.ring - y.ring || turn(x) - turn(y)));
}

/** The ground a search's main action leads to: "Search the south side", "Go to where Max was seen". The slide says "Slide to" before it. */
export function searchLabel(area) {
  if (!area) return '';
  return `${isSeen(area) ? 'Go to' : 'Search'} ${inWords(area.name)}`;
}

/**
 * The same where there is room for few words (a phone's pinned bar, beside
 * "I've seen"): the circle round a sighting is "Go to the sighting",
 * whatever the pet is called. "Go to where Princess Peach was seen" does
 * not fit two lines of half a phone's width.
 */
export function searchLabelShort(area) {
  if (!area) return '';
  return isSeen(area) ? 'Go to the sighting' : searchLabel(area);
}

/**
 * What the slide that takes an area says: "Slide to search the south side",
 * "Slide to go to where Max was seen". The main action of a search is a
 * slide (founder, 2026-12-28, "Build one page"; the why is in
 * app/rescue-forces/[id]/(tabs)/kit.js), and its words are what the main
 * button's were, so the area it names is the same one everywhere.
 */
export function slideLabel(area) {
  const words = searchLabel(area);
  return words ? `Slide to ${words.charAt(0).toLowerCase()}${words.slice(1)}` : '';
}

/** The same in few words, for a phone's pinned bar: "Slide to go to the sighting". */
export function slideLabelShort(area) {
  const words = searchLabelShort(area);
  return words ? `Slide to ${words.charAt(0).toLowerCase()}${words.slice(1)}` : '';
}

/**
 * What the card says when a slide, a tap or a link named an area the search no longer has. Nothing was taken:
 * the card that opened is the area to search next ("Search next" is over its name), with its own slide. The
 * circle round a sighting leaves a search when newer sightings take its place, when the sighting is three days
 * old, or when the person who sent it takes it back; the card does not guess which. One short line, so that
 * on a phone the slide under it stays on the screen. `key` is the area's key as it was asked for.
 */
export function goneLine(key = '') {
  return /^seen-/.test(String(key || '')) ? 'That sighting is no longer part of this search.' : 'That area is no longer part of this search.';
}

/** What that slide says once the area is theirs: "You have the south side", and for the circle round a sighting "The sighting is yours". */
export function heldLabel(area) {
  if (!area) return '';
  return isSeen(area) ? 'The sighting is yours' : `You have ${inWords(area.name)}`;
}

/**
 * The slide that says an area was searched, and what it says once it is
 * across. No thanks on it: the pet's owner slides it too, and to whoever
 * runs the search nothing cheers. The debrief that follows thanks a helper.
 */
export const SEARCHED_SLIDE = 'Slide when you have searched it';
export const SEARCHED_DONE = 'Down as searched';

/** Whether this person can take the area: not theirs already, and not the circle round a sighting that has its one person. */
export const canTake = (area) => Boolean(area) && !area.mine && !area.full;

/**
 * How an area stands, in one line for its card: taken and when, searched
 * and when, down for another look, or not searched. "Searched" holds while
 * the search still counts (it fades over a day); after that it is "last
 * searched".
 */
export function areaLine(area, now = Date.now()) {
  if (!area) return '';
  // Every circle round a sighting is "Where Max was seen": when it was seen tells one from another.
  const seen = isSeen(area) && area.sightingAt ? `Seen ${timeAgo(area.sightingAt, now)}. ` : '';
  const people = area.on || 0;
  if (people > 0) {
    const first = timeAgo(area.claimedAt, now);
    if (people === 1) return `${seen}${first ? `Taken ${first}` : 'Taken'}`;
    return `${seen}${first ? `${people} people have taken it, the first ${first}` : `${people} people have taken it`}`;
  }
  const when = area.searchedAt ? timeAgo(area.searchedAt, now) : '';
  if (area.again) return `${seen}${when ? `Down for another look. Last searched ${when}` : 'Down for another look'}`;
  if (area.searchCount > 0 && when) return `${seen}${searchStrength(area, now) > 0 ? 'Searched' : 'Last searched'} ${when}`;
  return `${seen}${isSeen(area) ? 'Nobody has gone there yet' : 'Not searched yet'}`;
}

/**
 * When this person took the area they are on: "You took it 3 minutes ago".
 * Said only while they are the one person on it, since the board keeps
 * when the first person took an area and not each one after.
 */
export function mineLine(area, now = Date.now()) {
  if (!area?.mine || (area.on || 0) !== 1) return '';
  const when = timeAgo(area.claimedAt, now);
  return when ? `You took it ${when}` : '';
}

/** Why the circle round a sighting cannot be taken: it has its one person. */
export function fullLine(area, now = Date.now()) {
  if (!area?.full) return '';
  const when = timeAgo(area.claimedAt, now);
  return `One person goes to a sighting, and someone took it${when ? ` ${when}` : ''}.`;
}

/** Where an area is: how far it reaches and which way, and the streets to find it by. Streets are landmarks, never a route. */
export function whereLine(area) {
  if (!area?.reach) return '';
  const marks = (area.landmarks || []).slice(0, 2);
  return `${area.reach}${marks.length ? `, around ${marks.join(' and ')}` : ''}.`;
}

/** How long the area takes: "About 30 minutes". */
export function minutesLine(area) {
  const minutes = Number(area?.minutes);
  return Number.isFinite(minutes) && minutes > 0 ? `About ${minutes} minutes` : '';
}

/**
 * The one caution an area's card carries: what the map shows in it that
 * someone on foot should know of, each with what to do (the search's own
 * words, app/mission-control/lib/ground.js). Empty where the map shows
 * nothing, and the card then says nothing: it never says an area is safe.
 */
export function cautionLines(area) {
  return hazardLines(area, { advice: true });
}

/**
 * The people running the search asked this person for the area: "Avery
 * asked you to search it." They ask from the pet's page (founder,
 * 2026-12-27: "how I can delegate tasks"), so the page of the person asked
 * says it, by the slide that takes the area. The name is the board's, and
 * where it has none the search screen's own words stand.
 */
export function askedLine(area) {
  if (!area?.askedOfMe) return '';
  return `${area.askedBy || 'The people running the search'} asked you to ${isSeen(area) ? 'go there' : 'search it'}.`;
}

/**
 * Whose a word is and when, for the person it was written to: "Avery, 12
 * minutes ago", and their own answer "You, 5 minutes ago". `word` is the
 * search picture's (app/lib/searchTalk.js, wordsForPerson).
 */
export function wordHead(word, now = Date.now()) {
  if (!word) return '';
  const who = word.mine ? 'You' : word.from || 'The people running the search';
  const when = timeAgo(word.at, now);
  return when ? `${who}, ${when}` : who;
}

/** Which area the address asks for: `?search=1` is the next one, `?search=<key>` that area. Null: no search asked for. */
export function searchAsked(query = '') {
  const value = new URLSearchParams(query).get('search');
  if (!value) return null;
  return value === '1' ? { key: null } : { key: value };
}
