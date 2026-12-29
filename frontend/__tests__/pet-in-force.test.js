/**
 * A pet's page is its Rescue Force's page flown in to the pet.
 *
 * Founder, 2026-12-27: "the rescue forces page and the individual pet page
 * have to be integrated into a single thing. It has to be a seamless
 * experience. They have to be like a part of one." Before that a pet opened
 * a page of its own that looked nothing like the force's. The design he
 * picked ("Build as drawn") is on the canvas "Rescue Force page redesign",
 * under "New: the force and the pet are one page".
 *
 * What this file holds:
 *  - One screen. The pet's address renders the force's page around the pet,
 *    and opening a pet from the force's page changes the address in place:
 *    the same map stays and flies in, and no page is loaded.
 *  - Nothing the pet's page had is gone (CLAUDE.md: "never ship a page with
 *    less on it than the one it replaces").
 *  - The link preview is still the pet's.
 *  - The Rescue Forces link stays lit through both, on a phone and a computer.
 */

import fs from 'fs';
import path from 'path';
import { petInPath, petPath, plainClick } from '@/app/rescue-forces/[id]/(tabs)/forceContext';

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
/** A file's code without its comments. */
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}|^\s*\/\/.*$/gm, '');
const TABS = 'app/rescue-forces/[id]/(tabs)';
const PET = 'app/cases/[caseNumber]';

describe('which pet is open is the address', () => {
  test('a pet\'s address names the pet, and the force\'s own pages name none', () => {
    expect(petInPath('/cases/AUS-2026-0001')).toBe('AUS-2026-0001');
    expect(petInPath('/cases/AUS-2026-0001/')).toBe('AUS-2026-0001');
    expect(petInPath('/cases/FOUND%2D2026')).toBe('FOUND-2026');
    // An older link carries a case id; the pet's data is read by either.
    expect(petInPath('/cases/cmy40mw6a000w8em47aus0kws')).toBe('cmy40mw6a000w8em47aus0kws');
    for (const other of ['/rescue-forces/abc', '/rescue-forces/abc/needs', '/cases', '/cases/', '/lost-and-found', '', null, undefined]) expect(petInPath(other)).toBeNull();
    // A broken escape in an address does not throw.
    expect(petInPath('/cases/%E0%A4%A')).toBe('%E0%A4%A');
    expect(petPath('AUS-2026-0001')).toBe('/cases/AUS-2026-0001');
    expect(petInPath(petPath('A B/C'))).toBe('A B/C');
  });

  test('a plain click opens in place; a click that asks for a new tab is left to the browser', () => {
    const click = (extra = {}) => ({ defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...extra });
    expect(plainClick(click())).toBe(true);
    for (const extra of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) expect(plainClick(click(extra))).toBe(false);
  });

  test('opening a pet from the force\'s page changes the address in place, and never loads the pet\'s page', () => {
    const shell = code(`${TABS}/ForceShell.js`);
    expect(shell).toMatch(/const petRef = petInPath\(pathname\);/);
    // From the force's view: a new step in the browser's history, marked. From one pet to the next: the same step.
    expect(shell).toMatch(/if \(petInPath\(window\.location\.pathname\)\) window\.history\.replaceState\(\{ rfFromForce: Boolean\(window\.history\.state\?\.rfFromForce\) \}, '', url\);\s*else window\.history\.pushState\(\{ rfFromForce: true \}, '', url\);/);
    // Flying back out steps back over that mark, so the browser's Back and "The whole area" agree; a pet opened
    // straight from a link has no such step behind it, and goes to the force's address.
    expect(shell).toMatch(/if \(window\.history\.state\?\.rfFromForce\) window\.history\.back\(\);\s*else window\.history\.pushState\(null, '', base\);/);
    // Nothing on the force's own view sends the browser to the pet's page.
    const tab = code(`${TABS}/PetsTab.js`);
    expect(tab).not.toMatch(/router\.push\(`\/cases/);
    expect(tab).toMatch(/const openIn = opened\.open;/);
    expect(tab).toMatch(/onOpen=\{openPet\}/);
    // On a phone the page scrolls under the map: a pet opens at its top, and flying out returns to where the
    // person was in the force's page.
    expect(tab).toMatch(/if \(!opened\.ref\) scrolledTo\.current = window\.scrollY;\s*openIn\(caseNumber, how\);/);
    expect(tab).toMatch(/if \(opened\.ref\) window\.scrollTo\(0, 0\);/);
  });

  test('the Pets tab is still the open tab on a pet, and the force\'s row names the pet with the way back', () => {
    const shell = read(`${TABS}/ForceShell.js`);
    expect(shell).toMatch(/const onPets = pathname === base \|\| Boolean\(petRef\);/);
    expect(shell).toMatch(/label: 'Pets', active: pathname === base \|\| Boolean\(pet\.ref\)/);
    expect(shell).toMatch(/aria-label=\{`Back to \$\{force\.name\}`\}/);
    expect(shell).toMatch(/<span aria-current="page"[^>]*>\s*\{petName\}\s*<\/span>/);
  });
});

describe('one screen for the force and the pet', () => {
  const tab = read(`${TABS}/PetsTab.js`);

  test('one stage and one map: the panels change, the map stays and flies', () => {
    expect(tab.match(/<Stage\b/g)).toHaveLength(1);
    expect(tab.match(/<ForceMap\b/g)).toHaveLength(1);
    expect(tab).toMatch(/const view = usePetView\(opened\.ref, \{ deck, ground: today\.ground \}\);/);
    expect(tab).toMatch(/over=\{inPet \? view\.over : forceOver\}\s*left=\{inPet \? view\.left : forceLeft\}\s*right=\{inPet \? view\.right : forceRight\}/);
    expect(tab).toMatch(/pet=\{inPet \? view\.map : null\}/);
    // The map is given once, whatever is open, so React keeps the same one.
    const stage = read(`${TABS}/Stage.js`);
    expect(stage).toMatch(/\{map\}\s*\{over\}/);
    expect(stage).toMatch(/key=\{`left-\$\{scene\}`\}/);
    // What just opened takes the keyboard's place, and the sighting line's "#pet-map" still has a map to go to.
    expect(stage).toMatch(/first\.current\?\.focus\(\{ preventScroll: true \}\);/);
    // Held under the universal navbar. The one other layout is the pet's search view, which covers the screen:
    // its address is listed with the takeovers, so there is no bar to stay under (__tests__/search-view.test.js).
    expect(stage).toMatch(/<div id="pet-map" className=\{screen \? 'absolute inset-0 isolate bg-midnight-100' : 'sticky top-16 /);
  });

  test('the map flies to the pet, draws its search whatever the zoom, and flies back out', () => {
    const map = read(`${TABS}/ForceMap.js`);
    expect(map).toMatch(/map\.flyToBounds\(petBounds\(pet\), \{ \.\.\.padding\(\), maxZoom: 17, duration: 0\.9 \}\);/);
    expect(map).toMatch(/\} else if \(had && boundsRef\.current\) \{\s*map\.flyToBounds\(boundsRef\.current, \{ \.\.\.padding\(\), duration: 0\.9 \}\);/);
    expect(map).toMatch(/const close = map\.getZoom\(\) >= \(petRef\.current\?\.near \? PET_ZOOM : CLOSE_ZOOM\);/);
    // A page opened on a pet starts there: the flight is for going from the force to a pet.
    expect(map).toMatch(/if \(first\?\.near && first\.lat != null && first\.lng != null\) \{\s*map\.fitBounds\(petBounds\(first\)/);
    // Each side of the open pet's search says its name and when it was searched, on the ground.
    expect(map).toMatch(/drawn\.forEach\(\(search\) => groundFor\(search, group, true, \{ mark: pet\?\.near && search\.caseId === pet\.id \? pet\.mark \|\| null : null, tap \}\)\)/);
    // And only that pet's ground is drawn while its page is open: a neighbour's search can lie across it.
    expect(map).toMatch(/const one = pet\?\.near \? pet\.id : selected;\s*const drawn = ground\.searches\.filter\(\(search\) => search\.caseId === one\);/);
    // The words on its sides are placed for the size the search has on the screen, again at every zoom: clear of
    // the pet's own pin, or left out (__tests__/lib/ground-labels.test.js). On a phone the search fills the map.
    expect(map).toMatch(/import \{ placeGroundLabels, wordBoxes, wordsAcross \} from '@\/app\/lib\/groundLabels';/);
    expect(map).toMatch(/if \(close\) placeLabels\(map, layer\);/);
    // Where other pets share the open pet's spot, its pin makes room for those words
    // (__tests__/lib/pin-stacks.test.js).
    expect(map).toMatch(/if \(close\) placeLabels\(map, layer\);\s*\}\s*foldStacks\(map, layer, markersRef\.current\);/);
    expect(map).toMatch(/map\.on\('zoomend resize', near\);/);
    expect(map).toMatch(/toBounds\(reach \* \(stage && !wide \? PHONE_FIT : 2\.3\)\)/);
    // The open pet's pin keeps its ring: the pins are made again when a pet opens, so the ring is put back
    // then too (on the live page, 2026-12-27, a pet opened from the row the pointer was on had none). And no
    // pan follows the card while a pet is open, which would stop the flight to it.
    expect(map).toMatch(/\}, \[selected, pets, shown, ground, pet\?\.id, pet\?\.near, restack\]\);/);
    expect(map).toMatch(/if \(!map \|\| !follow \|\| !selected \|\| petRef\.current\) return;/);
    // The words stand over a neighbour's pin, never under it.
    expect(map).toMatch(/interactive: false, keyboard: false, zIndexOffset: LABEL_RISE \}\);/);
    expect(map).toMatch(/const LABEL_RISE = 800;/);
    // Leaflet keeps its own classes on the map's node: the pet's class is set by hand.
    expect(map).toMatch(/classList\.toggle\('is-pet', Boolean\(pet\)\)/);
    expect(map).not.toMatch(/className=\{`force-map[^`]*\$\{pet/);
  });

  test('a pet\'s address renders the force\'s page around the pet, and the pet alone when no force has it', () => {
    const page = read(`${PET}/page.js`);
    expect(page).toMatch(/const found = await findPetForce\(caseNumber, \{ userId: session\?\.user\?\.id \|\| null \}\);/);
    expect(page).toMatch(/const data = await getForcePage\(found\.forceId\);/);
    expect(page).toMatch(/today: await readForceToday\(found\.forceId, data\)/);
    expect(page).toMatch(/if \(!around\) return <CasePageClient \/>;/);
    expect(page).toMatch(/<ForceShell data=\{around\.data\}>\s*<PetsTab today=\{around\.today\} \/>\s*<\/ForceShell>/);
    // The force's part failing must not take the pet's page down.
    expect(page).toMatch(/\} catch \(error\) \{[\s\S]*?return null;\s*\}/);
  });

  test('the link preview is still the pet\'s own', () => {
    const page = read(`${PET}/page.js`);
    expect(page).toMatch(/export async function generateMetadata\(\{ params \}\)/);
    expect(page).toMatch(/return missionShareMetadata\(caseData, \{\s*canonicalPath: `\/cases\/\$\{caseData\.caseNumber\}`/);
  });

  test('a pet no force has is the same screen on its own', () => {
    const pet = read(`${PET}/CasePageClient.js`);
    const alone = pet.slice(pet.indexOf('export default function CasePageClient()'));
    expect(alone).toMatch(/const view = usePetView\(caseNumber\);/);
    expect(alone).toMatch(/<Stage\s+alone/);
    expect(alone).toMatch(/<ForceMap\s+force=\{null\}/);
    // The way back is Lost & Found, since there is no force to go back to.
    expect(pet).toMatch(/backLabel = 'Lost & Found'/);
  });
});

describe('nothing a pet\'s page had is gone', () => {
  const pet = read(`${PET}/CasePageClient.js`);
  const phone = pet.slice(pet.indexOf('if (narrow) {'), pet.indexOf('--- Computers ---'));
  const computer = pet.slice(pet.indexOf('--- Computers ---'), pet.indexOf('export default function CasePageClient()'));

  test.each([
    ['the owner\'s tools', /<OwnerPanel \{\.\.\.ownerPanelProps\}/],
    ['what the owner wants a finder to know', /<(IfYouSee|FinderGuide)\b/],
    ['how the search stands', /(\{|&& )searchCard\}/],
    ['what happened', /(\{|&& )happenedFold\}/],
    ['the flyers', /\{kit\}/],
    ['the case number', /Case \{caseRefNumber\}/],
    ['the spot in Google Maps', /Open the spot in Google Maps/],
  ])('%s, on a phone and on a computer', (_, pattern) => {
    expect(phone).toMatch(pattern);
    expect(computer).toMatch(pattern);
  });

  test('the page of someone running the search folds all of it under one line each, and takes none of it away', () => {
    // Founder, 2026-12-27: "I don't want to necessarily remove features. I want to make sure that things are
    // clean". So their page leads with the slide, Sarama, the plan and the team, and everything the owner's
    // page had is under it: a line that opens in place, never a link to another screen.
    const folds = pet.slice(pet.indexOf('const ownerFolds = ownSearch ? ('), pet.indexOf('const ownerDesk = (isNarrow)'));
    for (const [label, body] of [['The search, area by area', '{searchCard}'], ['What happened', '{activity}'], ['How people can help', '{help}']]) {
      expect(folds).toContain(`<Fold label="${label}"`);
      expect(folds).toContain(body);
    }
    expect(pet).toMatch(/<Fold id=\{REPORT_ID\} label="Your report"[^>]*>\s*<OwnerPanel \{\.\.\.ownerPanelProps\} reunitedButton=\{false\} bare tell=\{false\} \/>/);
    expect(pet).toMatch(/const ownerSees = ownSearch \? <OwnerSees name=\{name\} guide=\{c\.finderGuide\} phone=\{phone\} onChange=\{openReport\} \/> : null;/);
    expect(pet).toMatch(/<Fold label=\{`About \$\{name\}`\} note=\{descriptor \|\| whereText\}>/);
    // Both screens carry them.
    expect(phone).toMatch(/\{ownSearch \? \(\s*<>\s*\{ownerSees\}\s*\{ownerReport\}\s*\{ownerFolds\}\s*<\/>/);
    expect(computer).toMatch(/\{ownerSees\}\s*\{ownerReport\}/);
    expect(computer).toMatch(/\{ownerDesk\(false\)\}\s*\{ownerFolds\}/);
    // A fold is the browser's own disclosure: it opens with a tap, a click or a key, and a search in the page finds what is in it.
    expect(pet).toMatch(/function Fold\(\{ id = undefined, label, note = '', children \}\) \{\s*return \(\s*<details id=\{id\}/);
    // The word to everyone is on the team's card, so the panel under "Your report" leaves its own out: once on the page.
    expect(read(`${PET}/components/OwnerPanel.js`)).toMatch(/\{tell && \(\s*<form/);
    expect(read(`${PET}/components/OwnerDesk.js`)).toMatch(/<WriteBox label="Tell everyone helping"/);
  });

  test('the ways to help, the search party, the force\'s needs and adding one', () => {
    expect(pet).toMatch(/<HowToHelp\s+name=\{name\}/);
    // For someone helping they are one line that opens in place since 2026-12-29 (said-once.test.js).
    expect(phone).toMatch(/\{signedIn && !isOwner && helpFold\}/);
    expect(computer).toMatch(/\{searchCard\}\s*\{helpFold\}\s*\{happenedFold\}/);
    const help = read(`${PET}/components/HowToHelp.js`);
    for (const words of ['<HelpIntake', 'Search on the map', '<SearchPartyCard', '<NeedCard', 'Add a need', '<WaysToHelp', 'Already done']) expect(help).toContain(words);
  });

  test('every sheet: share, a sighting, marking the pet home, joining the force', () => {
    for (const sheet of ['<ShareSheet', '<SightingSheet', '<MarkReunitedModal', '<JoinForceSheet']) expect(pet).toContain(sheet);
    expect(pet).toMatch(/reportHref=\{reportSightingHref\}/);
  });

  test('the buttons of each kind of page: lost, found, home, closed, and the owner\'s', () => {
    // "Help search" stands where a search has no area to name yet, and opens the search on this page (area-search.test.js).
    expect(read(`${PET}/components/AreaSteps.js`)).toContain('Help search for {name}');
    expect(pet).toMatch(/<AreaButton flow=\{flow\} name=\{name\} fallbackHref=\{missionHref\} \/>/);
    for (const words of ['I&apos;ve seen {name}', 'Call the finder', 'Message the finder', 'Share the good news', 'This search has closed.', 'See pets still missing', 'Share this page', 'Share the link', 'Mark as reunited']) expect(pet).toContain(words);
    // A search with no ground to give falls back to the search screen, which also has what this page does not yet.
    expect(pet).toMatch(/const missionHref = `\/mission-control\?mission=\$\{encodeURIComponent\(caseRefNumber\)\}`;/);
    // A phone pins two bars of buttons: a lost pet's, and a found pet's call button once the card's own is off the screen.
    expect(phone.match(/<StickyActions watchId=\{ACTIONS_ID\} compact>/g)).toHaveLength(1);
    expect(phone.match(/<StickyActions watchId=\{FOUND_CALL_ID\} compact>/g)).toHaveLength(1);
  });

  test('the owner\'s number is always digits someone can read and tap', () => {
    // Eight of ten people in the 2026-11-09 walks looked for the digits and found an icon.
    expect(computer).toMatch(/<a href=\{`tel:\$\{phone\.tel\}`\} aria-label=\{`Call the owner, \$\{phone\.display\}`\}[^>]*>\s*<Phone[^>]*\/>\s*<span className="truncate">\{phone\.display\}<\/span>/);
    expect(phone).toMatch(/<span className="ml-auto shrink-0 whitespace-nowrap font-bold tabular-nums">\{phone\.display\}<\/span>/);
  });

  test('the force\'s other pets are one tap away: the faces under the map, the step on a phone, the strip', () => {
    expect(pet).toMatch(/The whole area/);
    expect(pet).toMatch(/aria-label=\{`Open \$\{p\.name\}`\}/);
    expect(pet).toMatch(/aria-label="The next pet"/);
    expect(pet).toMatch(/<OtherPets force=\{force\} pets=\{room\?\.others\} onOpen=\{openPet\} onAll=\{back\} \/>/);
    const strip = read(`${PET}/components/OtherPets.js`);
    expect(strip).toMatch(/if \(onOpen && plain\(e\)\) \{\s*e\.preventDefault\(\);\s*onOpen\(p\.caseNumber\);/);
  });

  test('someone who is not in the force is shown the force and the one way in', () => {
    expect(pet).toMatch(/const joinRow = force && !member && !isOwner && open && \(/);
    // Quiet, and named for what it is: beside "Help search" it read as a second way to help (founder,
    // 2026-12-27: "Now, how do I help? Do I join that, or do I click the help button").
    expect(pet).toMatch(/<Line onClick=\{\(\) => openJoin\(\)\} className="!h-10 min-h-0 shrink-0 !px-3\.5 !text-sm">\s*Join the force\s*<\/Line>/);
    expect(code(`${PET}/CasePageClient.js`)).not.toMatch(/Join to help/);
  });
});

describe('what the pet\'s page says about the search', () => {
  const pet = code(`${PET}/CasePageClient.js`);

  test('an area was searched so long ago, or taken so long ago: every "searched" has its age', () => {
    expect(pet).toMatch(/area\.taken \? takenWords\(area\) : area\.searchedAt \? `\$\{area\.strength > 0 \? 'Searched' : 'Last searched'\} \$\{timeAgo\(area\.searchedAt\)\}` : 'Not searched yet'/);
    // A name only where the pet's data carries one, which is for members of the force (__tests__/api/pet-room.test.js).
    expect(pet).toMatch(/return who \? `\$\{who\} took it \$\{timeAgo\(area\.since\)\}` : `Taken \$\{timeAgo\(area\.since\)\}`;/);
  });

  test('the estimate is for shading: nothing prints it', () => {
    expect(pet).not.toMatch(/\{[^}]*strength[^}]*\}\s*%|strength\.toFixed|Math\.round\([^)]*strength/);
    expect(pet).not.toMatch(/%\s*(searched|covered|chance|likely)|probab/i);
  });

  test('the owner\'s last word is said as what they said and when, and people are counted by the areas they took', () => {
    const help = code(`${PET}/components/HowToHelp.js`);
    expect(help).toMatch(/'person has' : 'people have'\} taken an area/);
    expect(help).not.toMatch(/searching right now|is \{OWNER_STATUS_WORDS/);
    expect(pet).not.toMatch(/out searching/);
  });

  test('no em dash in the pet\'s page', () => {
    for (const rel of [`${PET}/CasePageClient.js`, `${PET}/page.js`, `${TABS}/Stage.js`, `${TABS}/forceContext.js`]) expect(read(rel)).not.toMatch(/—|–/);
  });
});
