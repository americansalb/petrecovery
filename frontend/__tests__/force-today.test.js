/**
 * The Pets tab of a Rescue Force's page: the map is the page, and what a
 * member can do today floats over it. Built from the canvas "Rescue Force
 * page redesign" in Claude Design, which the founder picked on 2026-12-26
 * ("start replacing the rescue forces with this design, I love it").
 *
 * What this file holds:
 *  - Nobody is said to be anywhere. Founder, the same day: "Don't say they
 *    are there now FYI unless we are literally tracking its gps". The site
 *    takes one reading of a phone's place when a searcher asks for it and
 *    tracks nobody, so the page says who took an area and how long ago.
 *  - The main action of a search is a slide, not a button. He turned down
 *    four buttons ("clip-art looking", "a little too highlighted", "now
 *    the clip art yellow thing is back", then "get out of that mindset of
 *    button") and picked the slide with "Build one page" on 2026-12-28.
 *  - Nothing the old page had is gone, and a pet still opens in one tap:
 *    in place since 2026-12-27, when the founder asked for the force's
 *    page and the pet's page to be one (__tests__/pet-in-force.test.js).
 *  - What Sarama says here keeps her rules, and the words about calling a
 *    pet are the brief's own.
 */

jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: {} }));
jest.mock('@/app/lib/auth', () => ({ __esModule: true, authOptions: {} }));
jest.mock('next-auth', () => ({ __esModule: true, getServerSession: jest.fn(async () => null) }));
jest.mock('@/app/lib/searchBoard', () => ({ __esModule: true, ensureGrid: jest.fn() }));
jest.mock('@/app/lib/push', () => ({ __esModule: true, isPushConfigured: jest.fn(() => false), sendPushToUser: jest.fn() }));

import fs from 'fs';
import path from 'path';
import { forceGuide } from '@/app/lib/forceGuide';
import { groundWords, pickPet, seenWords, whereNext, myPrints, NEXT_SHOWN } from '@/app/lib/forceToday';

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const TABS = 'app/rescue-forces/[id]/(tabs)';
const PET = 'app/cases/[caseNumber]';
// The force's page, and the pet's page that is drawn inside it since 2026-12-27.
const PAGE = [
  `${TABS}/PetsTab.js`, `${TABS}/ForceMap.js`, `${TABS}/ForceShell.js`, `${TABS}/Stage.js`, `${TABS}/Duty.js`, `${TABS}/kit.js`,
  'app/lib/forceGround.js', 'app/lib/forceGuide.js', 'app/lib/forceToday.js',
  `${PET}/CasePageClient.js`, `${PET}/components/HowToHelp.js`, `${PET}/components/PhoneTop.js`, `${PET}/components/OtherPets.js`, 'app/lib/petRoom.js',
  // The search on the pet's page (2026-12-27): its words, its steps and its card. And a sighting's.
  'app/lib/areaSearch.js', `${PET}/components/useAreaSearch.js`, `${PET}/components/AreaSteps.js`, `${PET}/components/stepKit.js`,
  'app/lib/sightingWords.js', `${PET}/components/useSighting.js`, `${PET}/components/SeenSteps.js`,
  // The forces around a force, on its map (2026-12-27).
  'app/lib/forceAround.js', 'app/lib/nearNames.js',
];
/** A file's code and the words it shows, without its comments (which quote the founder). */
const shown = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}|^\s*\/\/.*$/gm, '');

const NOW = new Date('2026-12-26T18:00:00Z').getTime();
const min = (n) => new Date(NOW - n * 60000).toISOString();

describe('nobody is said to be anywhere', () => {
  // Present-tense claims about where a person is or what they are doing this minute.
  // ("This force is looking for a pet" is about the force, and stays.)
  const CLAIMS = /\b(is|are|'s) (here|there|out|searching|walking)\b|\b(here|there|out|searching|walking) (right )?now\b|out looking|on (his|her|their) way/i;

  test.each(PAGE)('%s says no such thing', (rel) => {
    expect(shown(rel)).not.toMatch(CLAIMS);
  });

  test('a taken area is said as who took it and how long ago', () => {
    const map = shown(`${TABS}/ForceMap.js`);
    expect(map).toMatch(/took it \$\{ago\}/);
    expect(map).toMatch(/`Taken \$\{ago\}`/);
    // Nothing is drawn where another person is: the map's markers are pets, sightings and labels on areas. It
    // reads no position itself. The one dot that is a person is the reader's own, handed in by the pet's page
    // while they are out on an area (area-search.test.js).
    expect(map).not.toMatch(/navigator\.geolocation|watchPosition|getCurrentPosition/);
    for (const rel of PAGE) expect(shown(rel)).not.toMatch(/navigator\.geolocation/);
  });

  test('the words about a search count what is known', () => {
    const search = { started: true, total: 5, taken: 1, searched: 3, fresh: 4 };
    expect(groundWords(search, 12)).toBe('1 area taken. 3 of 5 searched in the last 12 hours.');
    expect(groundWords({ ...search, taken: 0 }, 12)).toBe('No area taken. 3 of 5 searched in the last 12 hours.');
    expect(groundWords({ ...search, taken: 2 }, 12)).toBe('2 areas taken. 3 of 5 searched in the last 12 hours.');
    expect(groundWords({ started: false, total: 0 }, 12)).toBe('No area has been searched yet.');
    expect(groundWords(null, 12)).toBe('No area has been searched yet.');
  });

  test('a sighting is said with its age and the street, never a house number', () => {
    expect(seenWords({ at: min(40), address: '4100 Burnet Rd, Austin, TX' }, NOW)).toBe('Seen 40 min ago near Burnet Rd');
    expect(seenWords({ at: min(180), address: null }, NOW)).toBe('Seen 3 h ago');
    // A sighting the search no longer follows is the last time the pet was seen, not news.
    expect(seenWords({ at: min(39 * 24 * 60), address: 'Pine Ln and Pine Hollow Rd, Carpentersville, IL', fresh: false }, NOW)).toBe('Last seen 39 days ago near Pine Ln and Pine Hollow Rd');
    expect(seenWords({ at: min(40), address: null, fresh: true }, NOW)).toBe('Seen 40 min ago');
    expect(seenWords(null, NOW)).toBe('');
  });
});

describe('where to search next, across every lost pet of the force', () => {
  // Founder, 2026-12-27: "where recommended searches are"; picked on the canvas as "Where to search next".
  const pet = (id, name) => ({ id, caseNumber: `N-${id}`, name, photo: `/p/${id}.jpg`, species: 'DOG' });
  const lost = [pet('a', 'Ash'), pet('b', 'Bo'), pet('c', 'Cleo'), pet('d', 'Dot'), pet('e', 'Eve')];
  const side = (key, name, more = {}) => ({ key, name, ring: 1, seen: false, line: 'Not searched yet', needs: true, ...more });

  test('a fresh sighting nobody went to, then a pet nobody has searched for, then an unsearched area, then the oldest search', () => {
    const ground = {
      searches: [
        { caseId: 'a', started: true, seen: null, next: side('east', 'East side', { needs: false, line: 'Last searched 8 hours ago', searchedAt: min(480) }) },
        { caseId: 'b', started: true, seen: null, next: side('south', 'South side') },
        { caseId: 'c', started: false, seen: null, next: null },
        { caseId: 'd', started: true, seen: { at: min(5) }, next: { key: 'seen-s9', name: 'Where Dot was seen', ring: 3, seen: true, needs: true, line: 'Seen 40 minutes ago. Nobody has gone there yet', seenAt: min(40) } },
      ],
    };
    const rows = whereNext(lost, ground, { max: 9, now: NOW });
    expect(rows.map((r) => r.id)).toEqual(['d', 'c', 'b', 'a']);
    // When it was seen is said as the pet's card on the same page says it ("Seen 40 min ago"), not as the
    // area's own line does ("Seen 40 minutes ago"): on the live page the two read "6 h ago" and "5 hours ago".
    expect(rows[0]).toEqual({ id: 'd', caseNumber: 'N-d', name: 'Dot', photo: '/p/d.jpg', species: 'DOG', title: 'Dot: the sighting', note: 'Seen 40 min ago. Nobody has gone there yet.', key: 'seen-s9', go: true });
    expect(whereNext(lost, { searches: [{ caseId: 'd', started: true, seen: null, next: { key: 'seen-s9', name: 'Where Dot was seen', ring: 3, seen: true, needs: true, line: 'Seen 5 hours ago. Nobody has gone there yet', seenAt: min(340) } }] }, { now: NOW })[0].note).toBe('Seen 6 h ago. Nobody has gone there yet.');
    // A search nobody has opened has no area yet: it is set out when someone asks to search, so the row asks for the search.
    expect(rows[1]).toMatchObject({ title: 'Cleo', note: 'Nobody has searched yet.', key: '', go: false });
    expect(rows[2]).toMatchObject({ title: 'Bo: the south side', note: 'Not searched yet.', key: 'south', go: false });
    expect(rows[3]).toMatchObject({ title: 'Ash: the east side', note: 'Last searched 8 hours ago.', key: 'east' });
  });

  test('two sightings: the later one first, by the circle\'s own sighting and not the pet\'s latest', () => {
    const seen = (key, at) => ({ key, name: 'Where it was seen', ring: 3, seen: true, needs: true, line: 'Nobody has gone there yet', seenAt: at });
    const ground = { searches: [{ caseId: 'a', started: true, seen: { at: min(5) }, next: seen('seen-1', min(900)) }, { caseId: 'b', started: true, seen: { at: min(60) }, next: seen('seen-2', min(60)) }] };
    expect(whereNext(lost, ground).map((r) => r.id)).toEqual(['b', 'a']);
  });

  test('among areas all searched, the one searched longest ago first; among unsearched, the pet lost most lately', () => {
    const old = (key, at) => side(key, 'North side', { needs: false, line: 'Last searched a while ago', searchedAt: at });
    const ground = { searches: [{ caseId: 'a', started: true, next: old('north', min(60)) }, { caseId: 'b', started: true, next: old('north', min(600)) }, { caseId: 'd', started: true, next: side('west', 'West side') }, { caseId: 'c', started: true, next: side('east', 'East side') }] };
    expect(whereNext(lost, ground, { max: 9 }).map((r) => r.id)).toEqual(['c', 'd', 'b', 'a']);
  });

  test('a few rows at most, none for a pet with no place on the map or a search with no area to give', () => {
    const ground = { searches: lost.slice(0, 4).map((p) => ({ caseId: p.id, started: true, next: side('south', 'South side') })) };
    expect(whereNext(lost, ground)).toHaveLength(NEXT_SHOWN);
    // Eve is not among the searches (no place on the map), and Ash's search has every area taken.
    const some = { searches: [{ caseId: 'a', started: true, next: null }, { caseId: 'b', started: true, next: side('south', 'South side') }] };
    expect(whereNext(lost, some).map((r) => r.id)).toEqual(['b']);
    expect(whereNext([], some)).toEqual([]);
    expect(whereNext(lost, { searches: [] })).toEqual([]);
  });

  test('a row never says where a person is, or who', () => {
    const ground = { searches: [{ caseId: 'a', started: true, next: side('west', 'West side', { line: 'Taken 12 minutes ago' }) }] };
    const [row] = whereNext(lost, ground);
    expect(row.note).toBe('Taken 12 minutes ago.');
    expect(Object.keys(row).sort()).toEqual(['caseNumber', 'go', 'id', 'key', 'name', 'note', 'photo', 'species', 'title']);
  });
});

describe('where to search next and the forces around, on the page', () => {
  const tab = read(`${TABS}/PetsTab.js`);
  const map = read(`${TABS}/ForceMap.js`);
  const css = read(`${TABS}/force.css`);
  const today = read('app/lib/forceToday.js');

  test('the page reads both with the day, and hands them to the card and the map', () => {
    expect(today).toMatch(/readForcesAround\(data\.force\),/);
    expect(today).toMatch(/next: whereNext\(lost, ground, \{ now \}\),\s*around,/);
    expect(tab).toMatch(/<GoalCard goal=\{today\.ground\.goal\} hours=\{today\.freshHours\} prints=\{today\.prints\} \/>\s*<NextCard rows=\{today\.next\} onOpen=\{openPet\} \/>/);
    expect(tab).toMatch(/around=\{today\.around\}\s*onForce=\{toForce\}/);
  });

  test('a row opens the area it names on the pet\'s page, in place, and is the pet\'s own address for a new tab', () => {
    const card = tab.slice(tab.indexOf('function NextCard'), tab.indexOf('function AroundRow'));
    expect(card).toMatch(/const how = row\.key \|\| '1';/);
    expect(card).toMatch(/href=\{`\$\{petPath\(row\.caseNumber\)\}\?search=\$\{encodeURIComponent\(how\)\}`\}/);
    expect(card).toMatch(/if \(plainClick\(e\)\) \{\s*e\.preventDefault\(\);\s*onOpen\(row\.caseNumber, \{ search: how \}\);/);
    expect(card).toMatch(/\{row\.go \? 'Go' : 'Search'\}/);
    // The area is what a row is for: "Maximilian: the north side" read "Maximilian: the north ..." on one line.
    expect(card).toMatch(/<p className="line-clamp-2 break-words text-\[15px\] font-bold leading-5 text-midnight-900">\{row\.title\}<\/p>/);
    expect(card).not.toMatch(/className="truncate[^"]*">\{row\.title\}/);
    expect(card).toMatch(/if \(!rows\?\.length\) return null;/);
    // The search is on the pet's page: no row leads to the search screen.
    expect(card).not.toMatch(/mission-control/);
  });

  test('the card\'s slide names the area the search would give next, and "Help search" stands where it has none yet', () => {
    expect(tab).toMatch(/\{next \? \(\s*<Slide href=\{[^\n]*idle=\{compact \? slideLabelShort\(next\) : slideLabel\(next\)\}/);
    expect(tab).toMatch(/<Ghost href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=1`\} onClick=\{search\} tint="plain" size="lg">\s*<span className="truncate">Help search for \{pet\.name\}<\/span>/);
    expect(tab.match(/next=\{searchOf\((pet|picked)\)\?\.next \|\| null\}/g)).toHaveLength(2);
  });

  test('the forces around are drawn under our own line, and their ground is not something to tap', () => {
    const theirs = map.indexOf('for (const n of aroundRef.current || [])');
    const ours = map.indexOf("{ color: '#facc15', opacity: 0.35, weight: 12 }");
    const dim = map.indexOf("fillColor: '#0f172a',");
    expect(theirs).toBeGreaterThan(dim);
    expect(ours).toBeGreaterThan(theirs);
    const drawn = map.slice(theirs, ours);
    expect(drawn.match(/L\.polygon\(theirs, \{[^}]*interactive: false \}\)/g)).toHaveLength(3);
    // A force with no outline yet is its circle, as ours is.
    expect(drawn).toMatch(/\[circleRing\(n\.lat, n\.lng, n\.radiusMiles \|\| 5\)\]/);
  });

  test('a name is a link made of nodes, opened by the marker\'s click so a drag that ends on it opens nothing', () => {
    const chip = map.slice(map.indexOf('function nearChip'), map.indexOf('\n}\n', map.indexOf('function nearChip')));
    expect(chip).toMatch(/const link = node\('a', 'rf-near'\);\s*link\.href = `\/rescue-forces\/\$\{encodeURIComponent\(n\.id\)\}`;\s*link\.setAttribute\('aria-label', `\$\{n\.name\}, \$\{lostWords\(n\.lost\)\}`\);/);
    expect(chip).toMatch(/node\('span', 'rf-near-name', n\.name\)/);
    expect(chip).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML/);
    expect(chip).toMatch(/if \(!e\.metaKey && !e\.ctrlKey && !e\.shiftKey && !e\.altKey\) e\.preventDefault\(\);/);
    expect(map).toMatch(/marker\.on\('click', \(\) => toForceRef\.current\?\.\(n\.id\)\);/);
    expect(tab).toMatch(/const toForce = \(id\) => router\.push\(`\/rescue-forces\/\$\{encodeURIComponent\(id\)\}`\);/);
    // A pet still opens in place: the page pushes to another force's address, and to a post of an animal someone
    // saw and nobody has, which is a page of its own and no pet of the force.
    expect(tab.match(/router\.push\(/g)).toHaveLength(2);
    expect(tab).toMatch(/onUrl=\{\(url\) => router\.push\(url\)\}/);
  });

  test('the names keep to the room the panels leave, and go while a pet is open or the map is in close', () => {
    expect(map).toMatch(/map\.on\('move zoomend resize', place\);/);
    expect(map).toMatch(/map\.off\('move zoomend resize', place\);\s*group\.remove\(\);/);
    expect(map).toMatch(/document\.querySelector\('\[data-rf-over="top"\]'\)/);
    // And our own area's box goes in with them, so a force that shares our ground is named at the edge.
    expect(map).toMatch(/const ours = nw && se \? \{ l: nw\.x, t: nw\.y, r: se\.x, b: se\.y \} : null;/);
    expect(map).toMatch(/box,\s*mid,\s*ours\s*\);/);
    expect(tab).toMatch(/<div data-rf-over="top" className="pointer-events-none absolute/);
    expect(css).toMatch(/\.force-map\.is-pet \.rf-near,\s*\.force-map\.is-close \.rf-near \{\s*display: none;/);
    expect(map).toMatch(/map\.createPane\('rfNear'\)\.style\.zIndex = 550;/);
  });

  test('a phone lists the forces around under the map: its map is too small to hold their names', () => {
    expect(map).toMatch(/if \(!map \|\| !stage \|\| !wide \|\| !force \|\| list\.length === 0\) return undefined;/);
    expect(tab).toMatch(/<AroundRow around=\{today\.around\} className="lg:hidden" \/>/);
    const row = tab.slice(tab.indexOf('function AroundRow'), tab.indexOf('function PartyCard'));
    expect(row).toMatch(/href=\{`\/rescue-forces\/\$\{encodeURIComponent\(n\.id\)\}`\}/);
    expect(row).toMatch(/min-h-\[44px\]/);
    expect(row).toMatch(/\{n\.lost > 0 \? `\$\{n\.lost\} lost` : 'No pets lost'\}/);
    expect(row).toMatch(/if \(!around\?\.length\) return null;/);
  });
});

describe('the reader\'s own paw prints, on the force\'s page', () => {
  // The canvas drew "Your paw prints: 12. Tracker on Maximilian's search" in the goal card. A rank is of one pet's
  // search (app/lib/trail.js), so the card names the search they have the most on.
  const lost = [{ id: 'a', caseNumber: 'N-a', name: 'Ash' }, { id: 'b', caseNumber: 'N-b', name: 'Bo' }];
  const visit = (caseId, { covered = 'MOST', minutesOn = 30, areaMinutes = 40, who = 'me' } = {}) => ({ caseId, searcherId: who, outcome: 'SEARCHED', covered, startedAt: min(200 + minutesOn), endedAt: min(200), zone: { minutes: areaMinutes } });

  test('three for a search and one for its debrief, on the search they have the most on', () => {
    const got = myPrints([visit('a'), visit('b'), visit('b', { covered: null })], lost, 'me');
    expect(got).toEqual({ paws: 7, rank: 'Scout', name: 'Bo', caseNumber: 'N-b' });
    expect(myPrints([visit('a'), visit('a')], lost, 'me')).toEqual({ paws: 8, rank: 'Tracker', name: 'Ash', caseNumber: 'N-a' });
  });

  test('with the same count on two searches, the pet lost most lately, which is the page\'s order', () => {
    expect(myPrints([visit('b'), visit('a')], lost, 'me').name).toBe('Ash');
  });

  test('a search far shorter than its area takes leaves none, as on the search\'s own board', () => {
    expect(myPrints([visit('a', { minutesOn: 1 })], lost, 'me')).toBeNull();
    expect(myPrints([visit('a', { minutesOn: 1 }), visit('a')], lost, 'me').paws).toBe(4);
  });

  test('theirs alone: nobody else\'s search counts, and nobody signed out has any', () => {
    expect(myPrints([visit('a', { who: 'someone-else' })], lost, 'me')).toBeNull();
    expect(myPrints([visit('a')], lost, null)).toBeNull();
    expect(myPrints([], lost, 'me')).toBeNull();
    // A search of a pet that is no longer among the force's lost pets names nothing.
    expect(myPrints([visit('z')], lost, 'me')).toBeNull();
  });

  test('the page asks for the reader\'s own searches only, and the card shows nothing before the first print', () => {
    const today = read('app/lib/forceToday.js');
    expect(today).toMatch(/where: \{ caseId: \{ in: lost\.map\(\(p\) => p\.id\) \}, searcherId: userId, outcome: 'SEARCHED', endedAt: \{ not: null \} \},/);
    expect(today).toMatch(/userId && lost\.length\s*\? prisma\.searchZoneVisit/);
    expect(today).toMatch(/prints: myPrints\(myVisits \|\| \[\], lost, userId\),/);
    const tab = read(`${TABS}/PetsTab.js`);
    expect(tab).toMatch(/<GoalCard goal=\{today\.ground\.goal\} hours=\{today\.freshHours\} prints=\{today\.prints\} \/>/);
    expect(tab).toMatch(/\{prints && \(/);
    expect(tab).toMatch(/Your paw prints: \{prints\.paws\}/);
    expect(tab).toMatch(/\{prints\.rank\} on \{prints\.name\}&apos;s search/);
    // One way of counting: the board and the page ask the same question of a finished search.
    const zones = read('app/lib/searchZones.js');
    const helper = zones.slice(zones.indexOf('export function leftNoPrints(visit, areaMinutes) {'), zones.indexOf('\n}\n', zones.indexOf('export function leftNoPrints(visit, areaMinutes) {')));
    expect(helper).toMatch(/return visit\?\.outcome === 'SEARCHED' && pawsForSearch\(minutesSpent\(visit\.startedAt, visit\.endedAt, areaMinutes\), areaMinutes\) === 0;/);
    // The board's own line, which it must match (trail.test.js holds that line).
    expect(zones).toMatch(/short: v\.outcome === 'SEARCHED' && pawsForSearch\(minutesSpent\(v\.startedAt, v\.endedAt, takes\.get\(v\.zoneId\)\), takes\.get\(v\.zoneId\)\) === 0/);
    expect(today).toMatch(/short: leftNoPrints\(v, v\.zone\?\.minutes\)/);
  });
});

describe('which pet the page leads with', () => {
  const lost = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  test('the one seen most lately in the last day', () => {
    const ground = { searches: [{ caseId: 'b', seen: { at: min(40) } }, { caseId: 'c', seen: { at: min(10) } }, { caseId: 'a', seen: null }] };
    expect(pickPet(lost, ground, NOW)).toBe('c');
  });
  test('with no sighting in the last day, the one lost most lately', () => {
    const ground = { searches: [{ caseId: 'b', seen: { at: min(3 * 24 * 60) } }] };
    expect(pickPet(lost, ground, NOW)).toBe('a');
    expect(pickPet([], ground, NOW)).toBeNull();
  });
});

describe('what Sarama says on the page', () => {
  const dog = (temperament) => ({ petName: 'Max', petSpecies: 'DOG', temperament });
  const search = (more = {}) => ({ started: true, total: 5, quiet: ['South side'], ...more });
  const every = [
    forceGuide({ pet: dog('SCARED'), search: search() }),
    forceGuide({ pet: dog('SHY'), search: search() }),
    forceGuide({ pet: dog('DEFENSIVE'), search: search() }),
    forceGuide({ pet: dog('FRIENDLY'), search: search() }),
    forceGuide({ pet: dog('FRIENDLY'), search: search({ quiet: ['South side', 'East side'] }) }),
    forceGuide({ pet: dog('FRIENDLY'), search: search({ quiet: ['North side', 'East side', 'South side', 'West side'] }) }),
    forceGuide({ pet: dog('FRIENDLY'), search: search({ quiet: ['The middle', 'North side', 'East side', 'South side', 'West side'] }) }),
    forceGuide({ pet: dog('FRIENDLY'), search: search({ quiet: [] }) }),
    forceGuide({ pet: dog('FRIENDLY'), search: null }),
    forceGuide({ pet: dog('FRIENDLY'), search: search(), party: { at: min(-3000), going: 4 } }),
    forceGuide({ pet: dog('FRIENDLY'), search: search(), party: { at: min(-3000), going: 0 } }),
    forceGuide({ pet: { petName: 'Luna', petSpecies: 'CAT' }, search: search() }),
  ];

  test('for a dog the owner called wary, the brief\'s own line on calling comes first', () => {
    expect(every[0].say).toBe('Do not call Max, walk toward Max or stare. A scared dog runs from strangers. Look, listen and note where.');
    expect(every[1].say).toBe("Do not call out for Max. A shy dog moves away from a stranger's voice. Look and listen.");
    expect(every[2].say).toMatch(/^Do not call Max or go close\./);
    expect(every[0].pose).toBe('sniff');
  });

  test('otherwise, the sides nobody has searched lately, by name', () => {
    expect(every[3]).toEqual({ pose: 'point', say: 'Nobody has searched the south side in the last 12 hours. That is where I would go next.' });
    expect(every[4].say).toBe('Nobody has searched the south side or the east side in the last 12 hours. That is where I would go next.');
    expect(every[5].say).toMatch(/^Most of the ground has not been searched in the last 12 hours\./);
    expect(every[6].say).toBe('Nobody has searched for Max in the last 12 hours. Any one area helps.');
    expect(every[7].say).toMatch(/A second look at an area still counts\.$/);
    expect(every[8].say).toMatch(/^Nobody has searched for Max on the site yet\./);
  });

  test('a search party is said without a clock time, which is the reader\'s own', () => {
    expect(every[9].say).toMatch(/^A search party meets /);
    expect(every[9].say).toMatch(/4 people are going so far\.$/);
    expect(every[10].say).toMatch(/Nobody has said they are going yet\.$/);
  });

  test('her rules hold: short, as "I" or plain fact, no promise, nobody hurried, no place for a person', () => {
    for (const line of every) {
      expect(line.say.length).toBeLessThan(140);
      expect(line.say).not.toMatch(/—|!|hurry|quick|will find|will be found|guarantee|safe\b/i);
      expect(line.say).not.toMatch(/\b(is|are) (here|there|out)\b|right now/i);
      expect(['sit', 'ask', 'point', 'sniff', 'cheer']).toContain(line.pose);
    }
    expect(forceGuide({})).toBeNull();
  });

  test('her lines for this page are in one file, and the search screen\'s file is left alone', () => {
    const guide = read('app/lib/forceGuide.js');
    expect(guide).toMatch(/from '@\/app\/lib\/brief'/);
    // No screen writes her words itself.
    expect(shown(`${TABS}/PetsTab.js`)).toMatch(/card\.guide\.say/);
    expect(shown(`${TABS}/PetsTab.js`)).not.toMatch(/That is where I would go next|Do not call/);
  });
});

describe('the page\'s buttons', () => {
  const css = read(`${TABS}/force.css`);
  const kit = read(`${TABS}/kit.js`);

  test('the main action of a search is a slide: a track and a thumb, in the colour the thing has on the map', () => {
    // Four buttons stood here. A flat yellow slab ("clip-art looking"), dark glass with a lit edge, the same lit
    // harder ("a little too highlighted. It's hard to read almost"), and solid yellow with depth ("now the clip
    // art yellow thing is back ... Adding a little highlight thing doesn't fix it"). Then, of every button drawn:
    // "you keep making the same types of buttons with different colors, and I think you need to get out of
    // that mindset of button". He picked the slide on the canvas with "Build one page" (2026-12-28).
    expect(kit).toMatch(/export function Slide\(\{ idle, done = '', tone = 'teal', dark = true, mark = 'paw', size = 'lg', onDone = null, href = null, disabled = false, busy = false, complete = false, className = '', \.\.\.rest \}\) \{/);
    const slide = css.slice(css.indexOf('\n.rf-slide {'), css.indexOf('/* ---- The second action'));
    // Teal takes an area, green says it was searched, orange sends a sighting.
    expect(slide).toMatch(/\.rf-slide \{[^}]*--c0: #0f766e;\s*--c1: #14b8a6;/);
    expect(slide).toMatch(/\.rf-slide\.is-green \{\s*--c0: #047857;\s*--c1: #10b981;/);
    expect(slide).toMatch(/\.rf-slide\.is-orange \{\s*--c0: #c2410c;\s*--c1: #f97316;/);
    // Never yellow, in any form: not the track, not the fill, not the thumb.
    expect(slide.replace(/outline: 2px solid #fde047;/, '')).not.toMatch(/#fde047|#facc15|#eab308|250, 204, 21/);
    // A finger moving across is the slide, and one moving down still scrolls the page.
    expect(slide).toMatch(/touch-action: pan-y;/);
    // The thumb is where the finger is while it is held, and across the track once it is let go far enough.
    expect(slide).toMatch(/\.rf-slide-thumb \{[^}]*left: calc\(4px \+ var\(--x\)\);/);
    expect(slide).toMatch(/\.rf-slide\.is-gone \.rf-slide-thumb \{\s*left: calc\(100% - var\(--h\) \+ 4px\);/);
    expect(kit).toMatch(/const SLIDE_FAR = 0\.6;/);
    expect(kit).toMatch(/if \(d\.room > 0 && d\.x >= d\.room \* SLIDE_FAR\) go\(false\);/);
  });

  test('nobody is stopped by a gesture they cannot make: a tap, a click and a key work the slide too', () => {
    // A tap is a click, and a click runs the thumb across. Enter and Space click a button; Space does nothing
    // on a link, so the slide that is a link takes it itself.
    expect(kit).toMatch(/const click = \(e\) => \{[\s\S]{0,420}e\.preventDefault\(\);\s*go\(true\);\s*\};/);
    expect(kit).toMatch(/const key = \(e\) => \{\s*if \(!href \|\| e\.key !== ' '\) return;\s*e\.preventDefault\(\);\s*go\(true\);/);
    expect(kit).toMatch(/<button type="button" disabled=\{disabled\} aria-busy=\{state === 'going' \|\| undefined\} \{\.\.\.shared\}>/);
    // With a key held, or the middle button, a slide that is a link opens its address as any link does.
    expect(kit).toMatch(/if \(href && !plain\(e\)\) return;/);
    // The click a browser sends after a drag is not a second go.
    expect(kit).toMatch(/skipUntil\.current = Date\.now\(\) \+ 400;/);
    // What it says is its name to a screen reader; the fill, the arrows and the thumb are for the eye.
    for (const part of ['rf-slide-fill', 'rf-slide-chev', 'rf-slide-thumb']) expect(kit).toMatch(new RegExp(`<span className="${part}" aria-hidden="true"`));
    // It shows a focus ring, and stops moving for someone who asked for less motion.
    expect(css).toMatch(/\.rf-slide:focus-visible \{\s*outline: 2px solid #fde047;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.rf-slide-knob,\s*\.rf-slide-shimmer,\s*\.rf-slide-chev svg \{\s*animation: none;\s*\}\s*\.rf-slide-fill,\s*\.rf-slide-thumb \{\s*transition: none;/);
    expect(kit).toMatch(/if \(glide && !lessMotion\(\)\) await wait\(SLIDE_GLIDE_MS\);/);
    // Where a system sets its own colors the words are plain, or the light crossing them would leave them see-through.
    expect(css).toMatch(/@media \(forced-colors: active\) \{\s*\.rf-slide-shimmer \{\s*background-image: none;\s*-webkit-text-fill-color: currentColor;/);
  });

  test('a step\'s own button is plain: white on navy, navy on white, and a light only under the pointer', () => {
    // "I like the tracking of the mouse and all that" (founder, 2026-12-27): the light under the pointer stayed.
    const beam = css.slice(css.indexOf('.rf-beam {'), css.indexOf('.rf-go {'));
    expect(beam).toMatch(/\.rf-beam \{[^}]*color: #0f172a;[^}]*background: linear-gradient\(180deg, #ffffff, #e6ebf3\);/);
    expect(beam).toMatch(/\.rf-beam\.is-ink \{[^}]*color: #ffffff;[^}]*background: linear-gradient\(180deg, #1e293b, #0f172a\);/);
    expect(beam).not.toMatch(/background: [^;]*(#fde047|#facc15|#eab308)/);
    // At rest it is plain: a glow left standing at its top edge read as a stain on the white one.
    expect(beam).toMatch(/\.rf-beam::before \{[^}]*opacity: 0;[^}]*radial-gradient\(140px 90px at var\(--mx, 50%\) var\(--my, -60%\), var\(--shine\), transparent 70%\)/);
    expect(beam).toMatch(/@media \(hover: hover\) \{\s*\.rf-beam:hover::before \{\s*opacity: 1;/);
    // Nothing glows behind the words, nothing spins, and there is no arrow in a disc.
    expect(beam).not.toMatch(/text-shadow|conic-gradient|animation/);
    expect(css).not.toMatch(/rf-cap|rf-spin|is-sun/);
    const lit = kit.slice(kit.indexOf('export function Lit('), kit.indexOf('export function Ghost('));
    expect(lit).not.toMatch(/ArrowRight|arrow/);
    expect(lit).toMatch(/tone = 'pale'/);
    expect(lit).toMatch(/tone === 'ink' \? 'is-ink' : ''/);
    expect(kit).not.toMatch(/'sun'/);
    expect(kit).toMatch(/setProperty\('--mx'/);
    expect(kit).toMatch(/export function Lit\b/);
    expect(kit).toMatch(/export function Ghost\b/);
    expect(kit).toMatch(/export function Key\b/);
    expect(kit).toMatch(/export function Line\b/);
  });

  test('nothing moves for someone who asked for less motion', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    for (const name of ['path.rf-taken', 'path.rf-next', '.rf-me-halo', 'path.rf-outline', '.rf-from-left', '.rf-from-right']) expect(reduced).toContain(name);
    expect(reduced).toMatch(/animation: none/);
  });

  test('the line round the force\'s area is one solid yellow line, never yellow and black by turns', () => {
    // Founder, 2026-12-27: "Why are the boundaries of the rescue forces alternating in color between black and
    // yellow? What does that mean?" It meant nothing. The dash that draws the line in was 100 px long, because
    // the line's length was given before Leaflet had made its path, so the dark edge showed in every gap.
    const map = read(`${TABS}/ForceMap.js`);
    expect(map).toMatch(/const measure = \(\) => top\.getElement\(\)\?\.setAttribute\('pathLength', '100'\);\s*top\.on\('add', measure\);\s*measure\(\);/);
    // And the styles dash only a line that has been given its length: without one the line is plain.
    expect(css).toMatch(/\.leaflet-container path\.rf-outline\[pathLength\]\s*\{\s*stroke-dasharray: 100;/);
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/path\.rf-outline\s*\{[^}]*stroke-dasharray/);
  });

  test('every rule is the page\'s own: no other page is restyled', () => {
    const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/^[^@{}\n][^{}]*(?=\{)/gm) || [];
    const foreign = selectors
      .flatMap((s) => s.split(','))
      .map((s) => s.trim())
      .filter((s) => s && !/^(from|to|\d+%)$/.test(s) && !/\.rf-|\.force-map|\.force-pet-wrap/.test(s));
    expect(foreign).toEqual([]);
  });

  test('the help and the sighting are one tap from the page', () => {
    const tab = read(`${TABS}/PetsTab.js`);
    // The search opens the pet here. It left for another screen until 2026-12-27 (founder: "it still seems to
    // take us to a different page when I try to help for a dog"). Where the search has its areas, the slide
    // names the one it would give next and takes it on the pet's page; with a key held it is a link to that
    // area's card. Where it has none yet, the pill opens the search itself ('1'), which the pet's page sets
    // out when it is asked.
    expect(tab).toMatch(/<Slide href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=\$\{encodeURIComponent\(next\.key\)\}`\}/);
    expect(tab).toMatch(/const take = \(\) => \{\s*onOpen\(pet\.caseNumber, \{ search: next\.key, take: true \}\);/);
    expect(tab).toMatch(/const search = \(e\) => \{\s*if \(plainClick\(e\)\) \{\s*e\.preventDefault\(\);\s*onOpen\(pet\.caseNumber, \{ search: '1' \}\);/);
    // And "I've seen" opens the pet here with the sighting's card (founder, 2026-12-27: "Sighting in page").
    expect(tab).toMatch(/<Ghost href=\{`\$\{petPath\(pet\.caseNumber\)\}\?seen=1`\} onClick=\{seen\} tint="seen"/);
    expect(tab).toMatch(/const seen = \(e\) => \{\s*if \(plainClick\(e\)\) \{\s*e\.preventDefault\(\);\s*onOpen\(pet\.caseNumber, \{ seen: true \}\);/);
    // No link on the force's page leads to the search screen any more.
    expect(shown(`${TABS}/PetsTab.js`)).not.toMatch(/\/mission-control\?|href=\{?[`'"]\/mission-control/);
  });
});

describe('nothing the page had is gone', () => {
  const tab = read(`${TABS}/PetsTab.js`);
  const shell = read(`${TABS}/ForceShell.js`);

  test('a pet opens in one tap, in place: a row, a pin and the card, and a member\'s lost pet is still one tap from its search', () => {
    // A row is a link to the pet's own address (a new tab still works), and a plain tap opens the pet here.
    const row = tab.slice(tab.indexOf('function PetRow('), tab.indexOf('/** The shared goal'));
    // An animal someone saw and nobody has (`url`) is a page of its own, and its row is a plain link to it.
    expect(row).toMatch(/href=\{pet\.url \|\| petPath\(pet\.caseNumber\)\}/);
    expect(row).toMatch(/if \(!pet\.url && plainClick\(e\)\) \{\s*e\.preventDefault\(\);\s*onOpen\(pet\.caseNumber\);/);
    // Before 2026-12-27 a member's row went straight to the search. The row opens the pet now, so the way to
    // the search rides on the row: founder, 2026-12-26, "You're trying to add friction?". It is still one tap,
    // and the search it opens is on the pet's page here, not on another screen.
    expect(row).toMatch(/\{toMap && \(\s*<Link\s+href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=1`\}/);
    expect(row).toMatch(/onOpen\(pet\.caseNumber, \{ search: '1' \}\);/);
    expect(row).not.toMatch(/mission-control/);
    expect(row).toMatch(/aria-label=\{`Help search for \$\{pet\.name\}`\}/);
    expect(tab).toMatch(/toMap=\{Boolean\(viewer\.isMember\) && pet\.status === 'lost'\}/);
    // The slide on the card is the other way in, for everyone: one gesture, and a tap works it too.
    expect(tab).toMatch(/<Slide href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=\$\{encodeURIComponent\(next\.key\)\}`\} idle=\{compact \? slideLabelShort\(next\) : slideLabel\(next\)\} size=\{compact \? 'md' : 'lg'\} onDone=\{take\} \/>/);
    expect(tab).toMatch(/onOpen=\{openPet\}/);
    // A pin opens its pet; a pin that holds several pets lists them, and a row opens the pet (pin-stacks.test.js).
    expect(read(`${TABS}/ForceMap.js`)).toMatch(/marker\.on\('click', \(\) => openPin\(head\)\)/);
  });

  test('the filters, the report link, the new force\'s welcome and the things needed are all still here', () => {
    for (const words of ["label: 'Lost'", "label: 'Found'", "label: 'Reunited'", 'Report it', 'Your Rescue Force is set up', 'Inside the yellow line', 'needed']) expect(tab).toContain(words);
    expect(tab).toMatch(/No pets are reported lost or found in this area right now\./);
  });

  test('the force\'s name, members, Member or Join, Share, the way back and the three tabs', () => {
    for (const words of ['All Rescue Forces', 'Join the force', 'Member', 'Waiting to be activated', "label: 'Pets'", "label: 'Needs'", "label: 'Discussion'", 'MembersSheet', 'MemberMenu', 'JoinForceSheet', 'ShareSheet']) expect(shell).toContain(words);
    expect(shell).toMatch(/Led by \$\{leader\.name\}/);
  });

  test('every way in says "Join the force", so nobody takes it for the button that starts a search', () => {
    // Founder, 2026-12-27: "Now, how do I help? Do I join that, or do I click the help button". The bar's button
    // was renamed that day; the members' sheet and the locked Discussion still said "Join to help".
    const strip = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const rel of [`${TABS}/ForceShell.js`, `${TABS}/MembersSheet.js`, `${TABS}/discussion/LockedDiscussion.js`, 'app/components/help/JoinForceSheet.js', 'app/rescue-forces/[id]/JoinForcePanel.js']) {
      expect(strip(rel)).not.toMatch(/Join to help/);
    }
    expect(strip(`${TABS}/MembersSheet.js`)).toMatch(/Join the force\s*<\/button>/);
    expect(strip(`${TABS}/discussion/LockedDiscussion.js`)).toMatch(/Join the force\s*<\/button>/);
  });

  test('duty is one state for the bar, the map and the phone', () => {
    expect(shell).toMatch(/fetch\(`\/api\/rescue-forces\/\$\{force\.id\}\/duty`/);
    expect(shell).toMatch(/hours: dutyUntil \? 0 : 12/);
    const duty = read(`${TABS}/Duty.js`);
    expect(duty).toMatch(/Go on duty and a sighting wakes your phone\./);
    expect(duty).toMatch(/role="switch"/);
    // The hour is the reader's clock: written in the browser, not on the server.
    expect(duty).toMatch(/useEffect\(\(\) => setUntil\(duty\.until \? untilText\(duty\.until\) : ''\), \[duty\.until\]\)/);
    expect(fs.existsSync(path.join(root, TABS, 'DutySwitch.js'))).toBe(false);
  });

  test('the needs, the search party and the discussion act through the routes they always did', () => {
    // The search party is on the Pets tab. What is needed and the discussion are their own tabs, and since
    // 2026-12-29 they are said there alone (below): the same routes, one place each.
    const needs = read(`${TABS}/needs/NeedsTab.js`);
    const composer = read(`${TABS}/discussion/Composer.js`);
    expect(needs).toMatch(/fetch\(`\/api\/rescue-forces\/\$\{force\.id\}\/needs\/\$\{need\.id\}`, \{/);
    expect(needs).toMatch(/body: JSON\.stringify\(\{ action \}\)/);
    expect(tab).toMatch(/`\/api\/rescue-forces\/\$\{force\.id\}\/posts\/\$\{party\.id\}\/going`, \{ going: !going \}/);
    expect(composer).toMatch(/send\(`\/api\/rescue-forces\/\$\{forceId\}\/posts`, \{ content: content\.trim\(\), imageUrl, caseId: petId \|\| null \}\)/);
    for (const words of ['I am going', 'You are going']) expect(tab).toContain(words);
    expect(needs).toContain('I will do it');
    expect(composer).toContain('Write something to the group');
  });

  test('what is needed and the discussion are said once, by their tabs, and where to search next is one line', () => {
    // Founder, 2026-12-27: "at the top I see needs and discussion" beside the cards of the same name, and
    // 2026-12-29, of the page as it then stood: "I still see needs, disccusionm cuttered page, lots of overlap".
    expect(tab).not.toMatch(/function NeedsCard|function TalkCard|<NeedsCard|<TalkCard|Help needed right now|Join to read it/);
    expect(shell).toMatch(/Needs/);
    expect(shell).toMatch(/Discussion/);
    const right = tab.slice(tab.indexOf('const forceRight = ('), tab.indexOf('// One stage for the force and for a pet'));
    expect(right.match(/<[A-Z][A-Za-z]+/g)).toEqual(['<GoalCard', '<NextCard', '<PartyCard', '<AroundRow']);
    // The card the page leads with already names the first area to search, so the rest is one line until asked for.
    const next = tab.slice(tab.indexOf('function NextCard'), tab.indexOf('function AroundRow'));
    expect(next).toMatch(/const \[open, setOpen\] = useState\(false\);/);
    expect(next).toMatch(/aria-expanded=\{open\} aria-controls="rf-next-rows"/);
    expect(next).toMatch(/\{open && \(\s*<div id="rf-next-rows"/);
  });

  test('the card says how a search stands once: where Sarama speaks under it, she says it', () => {
    const card = tab.slice(tab.indexOf('function PetCard('), tab.indexOf('function PetRow('));
    expect(card).toMatch(/const spoken = Boolean\(lost && card\?\.guide && !compact\);/);
    expect(card).toMatch(/\{lost && card\?\.facts && !spoken && </);
    expect(card).toMatch(/\{spoken && \(/);
    // The count is still on the pet's own row of the list under the card.
    const row = tab.slice(tab.indexOf('function PetRow('), tab.indexOf('function GoalCard('));
    expect(row).toMatch(/`\$\{card\.searched\} of \$\{card\.total\} searched in 12 h\.`/);
  });

  test('what only a member may read stays a member\'s: where a party meets, and the discussion', () => {
    const today = read('app/lib/forceToday.js');
    expect(today).toMatch(/place: member \? partyRow\.eventPlace \|\| null : null/);
    expect(today).toMatch(/member\s*\?\s*prisma\.squadPost\.findMany/);
    expect(today).toMatch(/readForceGround\(lost, \{ withNames: member, now \}\)/);
  });
});

describe('the force chat on a phone', () => {
  test('the box to write in stands above the tab bar on the first screen', () => {
    // At 55vh of list the box began under the phone's tab bar: a member opened the chat to "No messages yet"
    // and no way to write one in sight (seen 2026-12-27, walking the members' screens).
    const chat = read('app/rescue-forces/[id]/chat/ChatClient.js');
    expect(chat).toMatch(/className="h-\[42vh\] min-h-\[14rem\] space-y-3 overflow-y-auto p-4 sm:h-\[55vh\] sm:min-h-\[18rem\]"/);
  });
});

describe('house rules', () => {
  test.each([...PAGE, `${TABS}/force.css`, `${TABS}/forceContext.js`])('no em dash in %s', (rel) => {
    expect(read(rel)).not.toMatch(/—|–/);
  });

  test('the map is the page under the navbar, never a bar of its own', () => {
    // The stage (the map under the navbar, the panels over it) is one file for the force's page and a pet's.
    for (const rel of [`${TABS}/Stage.js`, `${TABS}/PetsTab.js`, `${TABS}/ForceShell.js`]) {
      expect(read(rel)).toMatch(/sticky top-16/);
      expect(read(rel)).not.toMatch(/sticky top-0|fixed top-0/);
    }
  });

  test('pointing at a row never moves the list: the card above it keeps one height', () => {
    // On the live page, 2026-12-27: pointing at a row changed the card to that pet, the card's height changed
    // with it, the list jumped under the pointer and the tap landed on another pet, or on none.
    const tab = read(`${TABS}/PetsTab.js`);
    const css = read(`${TABS}/force.css`);
    expect(tab).toMatch(/<div className="rf-hero-slot shrink-0">\s*<PetCard [^>]*\bsteady\b[^>]*className="lg:h-full" \/>/);
    expect(css).toMatch(/@media \(min-width: 1024px\) \{\s*\.rf-hero-slot \{\s*height: 404px;\s*flex: none;/);
    // Its lines are kept to a few and its buttons sit at the foot, so every pet fits the room kept for it.
    const card = tab.slice(tab.indexOf('function PetCard('), tab.indexOf('function PetRow('));
    expect(card.match(/steady \? 'line-clamp-2' : ''/g)).toHaveLength(3);
    expect(card).toMatch(/steady \? 'line-clamp-3' : ''/);
    expect(card).toMatch(/steady \? 'mt-auto' : ''/);
    // Where the column scrolls, the browser must not hold a line of the card still by scrolling the list.
    expect(css).toMatch(/\.rf-hero-slot \{[^}]*overflow-anchor: none;/);
    // A window too short for the card and three rows: the column scrolls as one.
    expect(css).toMatch(/@media \(min-width: 1280px\) and \(max-height: 879px\) \{\s*\.rf-left\.is-force \{\s*overflow-y: auto;/);
    expect(tab).toMatch(/leftClass=\{inPet \? '' : 'is-force'\}/);
  });

  test('a row of the list says its search in a line that fits beside "1 needed"', () => {
    // On the live page "0 of 5 areas searched in 12 h." was cut to "0 of 5 areas sear..." beside the badge.
    const tab = read(`${TABS}/PetsTab.js`);
    expect(tab).toMatch(/\$\{card\.searched\} of \$\{card\.total\} searched in 12 h\./);
    expect(tab).not.toMatch(/areas searched in 12 h/);
  });

  test('the estimate is for shading: no screen prints it', () => {
    const tab = shown(`${TABS}/PetsTab.js`);
    expect(tab).not.toMatch(/strength/);
    expect(tab).not.toMatch(/%\s*(searched|covered|chance|likely)|probab/i);
    // The map uses it for a color and an opacity only.
    const map = shown(`${TABS}/ForceMap.js`);
    expect(map).not.toMatch(/textContent\s*=\s*[^;]*strength|\$\{[^}]*strength[^}]*\}%/);
  });
});
