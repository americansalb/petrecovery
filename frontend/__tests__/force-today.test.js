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
 *  - The buttons are the lit ones he picked over the flat yellow ("clip-art
 *    looking", then "I like the button but make it more highlighted").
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
import { groundWords, pickPet, seenWords } from '@/app/lib/forceToday';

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

  test('the main action is solid with depth, its words plain on it, a light that follows the pointer and no arrow', () => {
    // It was dark glass with a lit edge and a yellow glow behind the words. Founder, 2026-12-27: "a little too
    // highlighted. It's hard to read almost. I like the tracking of the mouse and all that", and "the arrow
    // still looks like clip art". He was shown a solid one (yellow on a navy card, navy on white) on the canvas.
    const beam = css.slice(css.indexOf('.rf-beam {'), css.indexOf('.rf-go {'));
    expect(beam).toMatch(/\.rf-beam \{[^}]*color: #0f172a;[^}]*background: linear-gradient\(180deg, #fde047, #facc15 62%, #eab308\);/);
    expect(beam).toMatch(/\.rf-beam\.is-ink \{[^}]*color: #ffffff;[^}]*background: linear-gradient\(180deg, #1e293b, #0f172a\);/);
    expect(beam).toMatch(/\.rf-beam::before \{[^}]*radial-gradient\(140px 90px at var\(--mx, 50%\) var\(--my, -60%\), var\(--shine\), transparent 70%\)/);
    // Nothing glows behind the words, nothing spins, and there is no arrow in a disc.
    expect(beam).not.toMatch(/text-shadow|conic-gradient|animation/);
    expect(css).not.toMatch(/rf-cap|rf-spin/);
    const lit = kit.slice(kit.indexOf('export function Lit('), kit.indexOf('export function Ghost('));
    expect(lit).not.toMatch(/ArrowRight|arrow/);
    expect(lit).toMatch(/tone === 'ink' \? 'is-ink' : ''/);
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
    // "Help search" opens the pet here with its search started. It left for another screen until 2026-12-27
    // (founder: "it still seems to take us to a different page when I try to help for a dog").
    expect(tab).toMatch(/<Lit href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=1`\} onClick=\{search\}/);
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
    expect(row).toMatch(/href=\{petPath\(pet\.caseNumber\)\}/);
    expect(row).toMatch(/if \(plainClick\(e\)\) \{\s*e\.preventDefault\(\);\s*onOpen\(pet\.caseNumber\);/);
    // Before 2026-12-27 a member's row went straight to the search. The row opens the pet now, so the way to
    // the search rides on the row: founder, 2026-12-26, "You're trying to add friction?". It is still one tap,
    // and the search it opens is on the pet's page here, not on another screen.
    expect(row).toMatch(/\{toMap && \(\s*<Link\s+href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=1`\}/);
    expect(row).toMatch(/onOpen\(pet\.caseNumber, \{ search: '1' \}\);/);
    expect(row).not.toMatch(/mission-control/);
    expect(row).toMatch(/aria-label=\{`Help search for \$\{pet\.name\}`\}/);
    expect(tab).toMatch(/toMap=\{Boolean\(viewer\.isMember\) && pet\.status === 'lost'\}/);
    // The main button on the card is the other one-tap way in, for everyone.
    expect(tab).toMatch(/<Lit href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=1`\} onClick=\{search\} size=\{compact \? 'md' : 'lg'\}/);
    expect(tab).toMatch(/onOpen=\{openPet\}/);
    // A pin opens its pet; a pin that holds several pets lists them, and a row opens the pet (pin-stacks.test.js).
    expect(read(`${TABS}/ForceMap.js`)).toMatch(/marker\.on\('click', \(\) => openRef\.current\(head\.caseNumber\)\)/);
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
    expect(tab).toMatch(/`\/api\/rescue-forces\/\$\{force\.id\}\/needs\/\$\{need\.id\}`, \{ action \}/);
    expect(tab).toMatch(/`\/api\/rescue-forces\/\$\{force\.id\}\/posts\/\$\{party\.id\}\/going`, \{ going: !going \}/);
    expect(tab).toMatch(/`\/api\/rescue-forces\/\$\{force\.id\}\/posts`, \{ content: text\.trim\(\), caseId: null \}/);
    for (const words of ['I will do it', 'Done', "I can&apos;t after all", 'I am going', 'You are going', 'Write something to the group']) expect(tab).toContain(words);
  });

  test('what only a member may read stays a member\'s: where a party meets, and the discussion', () => {
    const today = read('app/lib/forceToday.js');
    expect(today).toMatch(/place: member \? partyRow\.eventPlace \|\| null : null/);
    expect(today).toMatch(/member\s*\?\s*prisma\.squadPost\.findMany/);
    expect(today).toMatch(/readForceGround\(lost, \{ withNames: member, now \}\)/);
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
    expect(css).toMatch(/@media \(min-width: 1024px\) \{\s*\.rf-hero-slot \{\s*height: 442px;\s*flex: none;/);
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
