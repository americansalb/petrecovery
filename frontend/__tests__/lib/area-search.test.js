/**
 * The words and choices of searching a pet's ground from the pet's own
 * page (app/lib/areaSearch.js).
 *
 * Founder, 2026-12-27: "It feels too much like I'm going onto a different
 * platform when I begin searching for a single pet", "I don't even know how
 * to mark it as search ... It should be simple". So the main action names
 * the area to search next (a slide since 2026-12-28, "Build one page"), and
 * an area's card says how it stands in one line. What these hold: the area offered is the search's own next one,
 * nothing is called searched without when, nobody is said to be anywhere,
 * and a caution appears only where the map shows something.
 */
import {
  COVER_CHOICES, ME_NEAR_M, ME_VIEW_M, areaByKey, areaLine, canTake, cautionLines, fullLine, heldArea, inOrder, mineLine, minutesLine,
  nextArea, placeToSearch, searchAsked, searchLabel, whereLine,
  pawsLeft, myTrailLine, teamTrailLine, searchLabelShort,
  SEARCHED_DONE, SEARCHED_SLIDE, askedLine, heldLabel, slideLabel, slideLabelShort, wordHead,
} from '@/app/lib/areaSearch';
import { RING, rankAreas } from '@/app/lib/searchCircle';

const fs = require('fs');
const path = require('path');

const NOW = new Date('2026-12-27T18:00:00Z').getTime();
const ago = (minutes) => new Date(NOW - minutes * 60000).toISOString();
const area = (over = {}) => ({
  id: 'z1', key: 'side-s', ring: RING.SIDE, name: 'South side', reach: '150 m to 400 m south of where Max was lost', landmarks: [], hazards: [],
  minutes: 30, priority: 6, status: 'UNSEARCHED', on: 0, coming: 0, full: false, mine: false, searchCount: 0, searchedAt: null, claimedAt: null, history: [], ...over,
});

describe('which area', () => {
  const middle = area({ id: 'z0', key: 'middle', ring: RING.MIDDLE, name: 'The middle', priority: 8, searchCount: 1, searchedAt: ago(60), status: 'SEARCHED', history: [{ at: ago(60), minutes: 20, covered: 'ALL' }] });
  const south = area();
  const north = area({ id: 'z2', key: 'side-n', name: 'North side', on: 1, status: 'IN_PROGRESS', claimedAt: ago(12) });
  const all = [middle, north, south];

  test('the area offered next is the first in the order the search gives ground out in', () => {
    expect(nextArea(all)).toBe(rankAreas(all)[0]);
    // Ground nobody has searched and nobody has taken comes before ground with someone on it or searched lately.
    expect(nextArea(all).key).toBe('side-s');
    expect(nextArea([])).toBeNull();
  });

  test('the one this person took, and an area by the key the map names it with', () => {
    expect(heldArea(all)).toBeNull();
    expect(heldArea([middle, { ...south, mine: true }]).key).toBe('side-s');
    expect(areaByKey(all, 'side-n')).toBe(north);
    expect(areaByKey(all, 'nowhere')).toBeNull();
  });

  test('a list of areas is in an order someone can find their way in', () => {
    const side = (key, a) => area({ key, a, b: a + 90 });
    const seen = (key, minutes) => area({ key, ring: RING.SEEN, name: 'Where Max was seen', sightingAt: ago(minutes) });
    const mixed = [seen('seen-old', 900), side('side-w', 225), middle, seen('seen-new', 30), side('side-n', 315), side('side-e', 45), side('side-s', 135)];
    // The middle, the sides round from north, then the circles round sightings, the latest first.
    expect(inOrder(mixed).map((a) => a.key)).toEqual(['middle', 'side-n', 'side-e', 'side-s', 'side-w', 'seen-new', 'seen-old']);
    // The list it was given is left as it was.
    expect(mixed[0].key).toBe('seen-old');
  });

  test('an area can be taken unless it is theirs already or is a sighting\'s circle with its one person', () => {
    expect(canTake(south)).toBe(true);
    // Several people can search one area.
    expect(canTake(north)).toBe(true);
    expect(canTake({ ...south, mine: true })).toBe(false);
    expect(canTake({ ...south, ring: RING.SEEN, full: true })).toBe(false);
    expect(canTake(null)).toBe(false);
  });
});

describe('what the main action says', () => {
  test('it names the ground it leads to', () => {
    expect(searchLabel(area())).toBe('Search the south side');
    expect(searchLabel(area({ name: 'The middle' }))).toBe('Search the middle');
    expect(searchLabel(area({ ring: RING.SEEN, name: 'Where Max was seen' }))).toBe('Go to where Max was seen');
    expect(searchLabel(null)).toBe('');
  });

  test('the slide that takes an area says what sliding does, and names the same ground', () => {
    expect(slideLabel(area())).toBe('Slide to search the south side');
    expect(slideLabel(area({ name: 'The middle' }))).toBe('Slide to search the middle');
    expect(slideLabel(area({ ring: RING.SEEN, name: 'Where Max was seen' }))).toBe('Slide to go to where Max was seen');
    expect(slideLabel(null)).toBe('');
    // Where there is room for few words (a card of the phone's deck), a sighting's circle is said shortly.
    expect(slideLabelShort(area({ ring: RING.SEEN, name: 'Where Princess Peach was seen' }))).toBe('Slide to go to the sighting');
    expect(slideLabelShort(area())).toBe('Slide to search the south side');
    expect(slideLabelShort(null)).toBe('');
  });

  test('once it is across it says whose the area is, and never where anyone is', () => {
    expect(heldLabel(area())).toBe('You have the south side');
    expect(heldLabel(area({ ring: RING.SEEN, name: 'Where Max was seen' }))).toBe('The sighting is yours');
    expect(heldLabel(null)).toBe('');
    for (const words of [heldLabel(area()), heldLabel(area({ ring: RING.SEEN, name: 'Where Max was seen' }))]) expect(words).not.toMatch(/\b(there|here|out|on your way)\b/i);
  });

  test('the slide that says an area was searched thanks nobody: the pet\'s owner slides it too', () => {
    expect(SEARCHED_SLIDE).toBe('Slide when you have searched it');
    expect(SEARCHED_DONE).toBe('Down as searched');
    expect(SEARCHED_DONE).not.toMatch(/thank|great|well done|nice/i);
  });

  test('the debrief offers what the search keeps', () => {
    // The server's own list (app/lib/searchZones.js), read from its source: that file needs a database to load.
    const zones = fs.readFileSync(path.join(__dirname, '..', '..', 'app/lib/searchZones.js'), 'utf8');
    expect(zones).toMatch(/export const COVERED = \['ALL', 'MOST', 'PART'\];/);
    expect(COVER_CHOICES.map(([value]) => value)).toEqual(['ALL', 'MOST', 'PART']);
    expect(COVER_CHOICES.map(([, label]) => label)).toEqual(['All of it', 'Most of it', 'Part of it']);
  });
});

describe('how an area stands, in one line', () => {
  test('not searched, taken and when, searched and when', () => {
    expect(areaLine(area(), NOW)).toBe('Not searched yet');
    expect(areaLine(area({ on: 1, claimedAt: ago(12) }), NOW)).toBe('Taken 12 minutes ago');
    expect(areaLine(area({ on: 2, claimedAt: ago(40) }), NOW)).toBe('2 people have taken it, the first 40 minutes ago');
    expect(areaLine(area({ searchCount: 1, searchedAt: ago(180), history: [{ at: ago(180), minutes: 30, covered: 'ALL' }] }), NOW)).toBe('Searched 3 hours ago');
  });

  test('a search that has faded is the last search, not a searched area', () => {
    // A day and more on, it counts for nothing on the map: the line says when, and does not call the area searched.
    const old = area({ searchCount: 1, searchedAt: ago(26 * 60), history: [{ at: ago(26 * 60), minutes: 30, covered: 'ALL' }] });
    expect(areaLine(old, NOW)).toBe('Last searched 1 day ago');
    expect(areaLine(area({ again: true, searchCount: 1, searchedAt: ago(90) }), NOW)).toBe('Down for another look. Last searched 1 hour ago');
  });

  test('no line calls an area searched without saying when, and none says where a person is', () => {
    const lines = [
      areaLine(area(), NOW),
      areaLine(area({ on: 1, claimedAt: ago(5) }), NOW),
      areaLine(area({ on: 3, claimedAt: ago(5) }), NOW),
      areaLine(area({ searchCount: 2, searchedAt: ago(30), history: [{ at: ago(30), minutes: 30, covered: 'MOST' }] }), NOW),
      areaLine(area({ ring: RING.SEEN, name: 'Where Max was seen', sightingAt: ago(45), on: 1, claimedAt: ago(5) }), NOW),
      mineLine(area({ mine: true, on: 1, claimedAt: ago(3) }), NOW),
      fullLine(area({ ring: RING.SEEN, full: true, claimedAt: ago(5) }), NOW),
    ];
    for (const line of lines) {
      if (/searched/i.test(line) && !/not searched/i.test(line)) expect(line).toMatch(/ago|just now/);
      expect(line).not.toMatch(/\b(is|are) (there|here|out|searching|on it)\b|right now|on (his|her|their) way/i);
    }
  });

  test('every circle round a sighting is "Where Max was seen": when it was seen tells one from another', () => {
    const seen = area({ ring: RING.SEEN, name: 'Where Max was seen', sightingAt: ago(8 * 60) });
    expect(areaLine(seen, NOW)).toBe('Seen 8 hours ago. Nobody has gone there yet');
    expect(areaLine({ ...seen, on: 1, claimedAt: ago(4) }, NOW)).toBe('Seen 8 hours ago. Taken 4 minutes ago');
    expect(fullLine({ ...seen, full: true, claimedAt: ago(4) }, NOW)).toBe('One person goes to a sighting, and someone took it 4 minutes ago.');
    expect(fullLine(seen, NOW)).toBe('');
  });

  test('"You took it" is said only while they are the one person on it', () => {
    expect(mineLine(area({ mine: true, on: 1, claimedAt: ago(3) }), NOW)).toBe('You took it 3 minutes ago');
    // The board keeps when the first person took an area, which is someone else's time once two are on it.
    expect(mineLine(area({ mine: true, on: 2, claimedAt: ago(30) }), NOW)).toBe('');
    expect(mineLine(area({ on: 1, claimedAt: ago(3) }), NOW)).toBe('');
  });

  test('where it is names streets to find it by, and how long it takes', () => {
    expect(whereLine(area())).toBe('150 m to 400 m south of where Max was lost.');
    expect(whereLine(area({ landmarks: ['Elm St', 'Oak Ave', 'Third St'] }))).toBe('150 m to 400 m south of where Max was lost, around Elm St and Oak Ave.');
    expect(whereLine(null)).toBe('');
    expect(minutesLine(area())).toBe('About 30 minutes');
    expect(minutesLine(area({ minutes: null }))).toBe('');
  });
});

describe('the one caution a card carries', () => {
  test('what the map shows in the area, each with what to do', () => {
    const lines = cautionLines(area({ hazards: [{ kind: 'road', name: 'Lavaca Street', what: 'primary' }, { kind: 'water', name: '', what: 'pond' }] }));
    expect(lines).toEqual([
      'Lavaca Street is a main road in this area. Stay off the roadway and cross only at a crossing.',
      'A pond or lake is in this area. Look from the bank or a path, and stay out of the water.',
    ]);
  });

  test('nothing where the map shows nothing, and never a word that the ground is safe', () => {
    expect(cautionLines(area())).toEqual([]);
    expect(cautionLines(null)).toEqual([]);
    const said = cautionLines(area({ hazards: [{ kind: 'rail', name: '', what: 'rail' }] })).join(' ');
    expect(said).toMatch(/rail line/);
    expect(said).not.toMatch(/\bsafe\b|no hazards|nothing to worry/i);
  });
});

describe('a word from the people running the search', () => {
  // They ask someone for an area, and write to them, from the pet's page since 2026-12-28 (founder: "how I can
  // delegate tasks"). The page of the person asked says it by the slide that takes the area.
  test('an area asked of this person says who asked, and what for', () => {
    expect(askedLine(area({ askedOfMe: true, askedBy: 'Avery' }))).toBe('Avery asked you to search it.');
    expect(askedLine(area({ ring: RING.SEEN, name: 'Where Max was seen', askedOfMe: true, askedBy: 'Avery' }))).toBe('Avery asked you to go there.');
    // Where the board gives no name, nobody is named.
    expect(askedLine(area({ askedOfMe: true }))).toBe('The people running the search asked you to search it.');
    // Nothing for an area asked of somebody else, or of nobody.
    expect(askedLine(area())).toBe('');
    expect(askedLine(area({ askedBy: 'Avery' }))).toBe('');
    expect(askedLine(null)).toBe('');
  });

  test('a word is headed by whose it is and how long ago, and their own answer by "You"', () => {
    expect(wordHead({ from: 'Avery', at: ago(12) }, NOW)).toBe('Avery, 12 minutes ago');
    expect(wordHead({ mine: true, from: 'Sarah', at: ago(5) }, NOW)).toBe('You, 5 minutes ago');
    expect(wordHead({ at: ago(5) }, NOW)).toBe('The people running the search, 5 minutes ago');
    expect(wordHead(null, NOW)).toBe('');
  });
});

describe('the main action\'s words where there is room for few', () => {
  test('a sighting\'s circle is "Go to the sighting" whatever the pet is called, and an area keeps its name', () => {
    expect(searchLabelShort({ ring: RING.SEEN, name: 'Where Princess Peach was seen' })).toBe('Go to the sighting');
    expect(searchLabelShort({ ring: RING.SIDE, name: 'South side' })).toBe('Search the south side');
    expect(searchLabelShort({ ring: RING.MIDDLE, name: 'The middle' })).toBe('Search the middle');
    expect(searchLabelShort(null)).toBe('');
    // The full one, where there is room, still names the pet.
    expect(searchLabel({ ring: RING.SEEN, name: 'Where Max was seen' })).toBe('Go to where Max was seen');
  });
});

describe('the game: paw prints on the pet\'s page', () => {
  // Founder, 2026-11-13: "This has to feel like a fun game and drive engagement, not feel like a chore." The
  // search screen showed a helper their paw prints; when searching moved onto the pet's page (2026-12-27) they
  // did not come with it. These are that screen's counts and words (app/lib/trail.js).
  test('a search leaves three and its debrief one more, whatever the answer', () => {
    expect(pawsLeft({ id: 'z', name: 'South side', minutes: 40, short: false })).toEqual({ search: 3, debrief: 1 });
  });

  test('a search far shorter than the area takes leaves none, and neither does a debrief on it: nothing is paid for speed', () => {
    expect(pawsLeft({ id: 'z', name: 'South side', minutes: 40, short: true })).toEqual({ search: 0, debrief: 0 });
    expect(pawsLeft(null)).toEqual({ search: 0, debrief: 0 });
  });

  test('their own prints, their rank, and how far the next one is', () => {
    const mine = (paws) => ({ paws: 30, helpers: 3, mine: { paws } });
    expect(myTrailLine(mine(4), 'Max')).toBe("You have 4 paw prints on Max's search. Scout. 4 more to Tracker.");
    expect(myTrailLine(mine(1), 'Max')).toBe("You have 1 paw print on Max's search. Scout. 7 more to Tracker.");
    expect(myTrailLine(mine(8), 'Max')).toBe("You have 8 paw prints on Max's search. Tracker. 12 more to Trail lead.");
    expect(myTrailLine(mine(24), 'Max')).toBe("You have 24 paw prints on Max's search. Trail lead.");
  });

  test('nothing before the first print, and nothing for someone the board does not know', () => {
    expect(myTrailLine({ paws: 12, helpers: 2, mine: { paws: 0 } }, 'Max')).toBe('');
    expect(myTrailLine({ paws: 12, helpers: 2, mine: null }, 'Max')).toBe('');
    expect(myTrailLine(null, 'Max')).toBe('');
  });

  test('the team is one count: how many helpers and how many prints, never who has the most', () => {
    expect(teamTrailLine({ paws: 12, helpers: 3, mine: null })).toBe('3 helpers have left 12 paw prints on this search.');
    expect(teamTrailLine({ paws: 4, helpers: 1, mine: null })).toBe('1 helper has left 4 paw prints on this search.');
    expect(teamTrailLine({ paws: 1, helpers: 1, mine: null })).toBe('1 helper has left 1 paw print on this search.');
    expect(teamTrailLine({ paws: 0, helpers: 0, mine: null })).toBe('');
    expect(teamTrailLine(null)).toBe('');
    // No name is ever in it.
    expect(teamTrailLine({ paws: 12, helpers: 3, mine: null, who: ['Dana'] })).not.toMatch(/Dana/);
  });
});

describe('the address can ask for the search', () => {
  test('?search=1 is the area to search next, ?search=<key> that area, and anything else is no search', () => {
    expect(searchAsked('?search=1')).toEqual({ key: null });
    expect(searchAsked('?search=side-s')).toEqual({ key: 'side-s' });
    expect(searchAsked('?seen=1&search=middle')).toEqual({ key: 'middle' });
    expect(searchAsked('?seen=1')).toBeNull();
    expect(searchAsked('')).toBeNull();
  });
});

describe('someone\'s own place against the search', () => {
  // Metres between two points on a line of longitude: enough for the rule, and exact to the test.
  const apart = (a, b) => Math.abs(a.lat - b.lat) * 111320;
  const pet = { lat: 30.27, lng: -97.74 };
  const north = (meters) => ({ lat: pet.lat + meters / 111320, lng: pet.lng });

  test('near: the map shows them with the search', () => {
    expect(placeToSearch(north(200), [pet], apart)).toBe('near');
    expect(placeToSearch(north(ME_VIEW_M - 1), [pet], apart)).toBe('near');
  });

  test('away: drawn, off the view the map keeps, so the search stays readable', () => {
    expect(placeToSearch(north(ME_VIEW_M + 50), [pet], apart)).toBe('away');
    expect(placeToSearch(north(ME_NEAR_M - 50), [pet], apart)).toBe('away');
  });

  test('far: not drawn at all', () => {
    expect(placeToSearch(north(ME_NEAR_M + 50), [pet], apart)).toBe('far');
    expect(placeToSearch(north(500), [], apart)).toBe('far');
  });

  test('the area they took counts as much as where the pet was lost: a sighting can be a mile off', () => {
    const taken = north(2400);
    expect(placeToSearch(north(2500), [pet], apart)).toBe('away');
    expect(placeToSearch(north(2500), [pet, taken], apart)).toBe('near');
    expect(placeToSearch(north(2500), [pet, null, undefined], apart)).toBe('away');
  });

  test('no reading, no answer', () => {
    expect(placeToSearch(null, [pet], apart)).toBeNull();
  });
});
