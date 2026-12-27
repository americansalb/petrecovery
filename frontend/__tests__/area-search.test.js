/**
 * Searching for a pet happens on the pet's own page, inside its Rescue
 * Force's page.
 *
 * Founder, 2026-12-27, after using the live site: "It feels too much like
 * I'm going onto a different platform when I begin searching for a single
 * pet. I don't understand why I can't just do it within the carpenter pet
 * rescue", "I don't even know how to mark it as search ... It should be
 * simple. I thought you made this simple, like I can click here". And when
 * the map had been fixed and the button had not: "it still seems to take us
 * to a different page when I try to help for a dog". He picked the design
 * on the canvas "Rescue Force page redesign" ("search without leaving the
 * page") with "Build as drawn", and of the card for someone out searching:
 * "I feel this is a bit too cluttered", "when actively sarchign it needs to
 * be simple with option for more info", "i just need quick access to my
 * controls and see my location etc".
 *
 * Like the other source-reading tests, this fails the moment a way to help
 * leaves the page again, a step the search asks of everyone is dropped, or
 * a person's place goes anywhere but their own screen. The words are held
 * by __tests__/lib/area-search.test.js.
 */

const fs = require('fs');
const path = require('path');

const FRONTEND = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(FRONTEND, rel), 'utf8');
/** Source with its comments taken out, so a note that quotes an old wording is not read as that wording. */
const code = (source) => source.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const PET = 'app/cases/[caseNumber]';
const TABS = 'app/rescue-forces/[id]/(tabs)';
const page = read(`${PET}/CasePageClient.js`);
const steps = read(`${PET}/components/AreaSteps.js`);
const hook = read(`${PET}/components/useAreaSearch.js`);
const place = read(`${PET}/components/useMyPlace.js`);
const map = read(`${TABS}/ForceMap.js`);
const tab = read(`${TABS}/PetsTab.js`);
const shell = read(`${TABS}/ForceShell.js`);

const part = (source, from, to) => source.slice(source.indexOf(from), source.indexOf(to, source.indexOf(from) + 1));

describe('helping search never leaves the page', () => {
  test('the main button of a lost pet opens the search here, on a computer and on a phone', () => {
    expect(page).toMatch(/<AreaButton flow=\{flow\} name=\{name\} fallbackHref=\{missionHref\} \/>\}\s*\{stepCard\(true\)\}/);
    expect(page).toMatch(/<AreaButton id=\{SEARCH_ID\} flow=\{flow\} name=\{seenName\} fallbackHref=\{missionHref\} size="md" align="start" dark=\{false\} \/>/);
    // On a phone a step of the search rides first in the sheet, under the map.
    expect(page).toMatch(/\{stepCard\(false\)\}\s*\{top\}/);
    // No button that says "Help search" is a link to the search screen any more.
    expect(code(page)).not.toMatch(/<Lit href=\{missionHref\}[^>]*>\s*<span className="truncate">Help search/);
  });

  test('where there is ground to give it is a button, and it names the area to search next', () => {
    const button = part(steps, 'export function AreaButton(', '/** One area:');
    expect(button).toMatch(/<Lit id=\{id\} onClick=\{\(\) => flow\.open\(\)\} size=\{size\} align=\{align\} tone=\{tone\}>\s*<span className=\{`rf-words \$\{align === 'start' \? 'text-left' : 'text-center'\}`\}>\{next \? searchLabel\(next\) : `Help search for \$\{name\}`\}<\/span>/);
    // The search screen is the way only where this page has no search to run: no ground yet, or the pet's owner.
    expect(button).toMatch(/if \(!flow\.on \|\| \(flow\.ready && !flow\.has\)\) \{\s*return \(\s*<Lit href=\{fallbackHref\}/);
    expect(button.match(/href=/g)).toHaveLength(1);
    // Yellow on the navy card, navy on the white sheet.
    expect(button).toMatch(/const tone = dark \? 'sun' : 'ink';/);
  });

  test('"Help search" on the force\'s page opens the pet in place with its search started', () => {
    expect(shell).toMatch(/\(caseNumber, \{ search = '', seen = false \} = \{\}\) => \{/);
    expect(shell).toMatch(/const url = `\$\{petPath\(caseNumber\)\}\$\{seen \? '\?seen=1' : search \? `\?search=\$\{encodeURIComponent\(search\)\}` : ''\}`;/);
    // The pet's page reads it from the address, so a link someone was sent opens the search too.
    expect(page).toMatch(/const asked = searchAsked\(window\.location\.search\);\s*if \(asked\) openArea\(asked\.key\);/);
    // An area tapped on the force's own map opens its pet with that area's card.
    expect(tab).toMatch(/const tapArea = \(key, caseId\) => \{\s*const pet = pets\.find\(\(p\) => p\.id === caseId\);\s*if \(pet\) openPet\(pet\.caseNumber, \{ search: key \}\);/);
    expect(tab).toMatch(/onArea=\{inPet \? view\.onArea \|\| null : tapArea\}/);
  });

  test('an area on the map or in the list opens its card: "like I can click here"', () => {
    expect(map).toMatch(/if \(tap\) \{\s*shape\.on\('click', \(e\) => \{\s*L\.DomEvent\.stopPropagation\(e\);\s*tap\(area\.key, search\.caseId\);/);
    expect(page).toMatch(/const pickArea = hasGround && flow\.has && !flow\.held && !flow\.just && !seeing\.open \? openArea : null;/);
    expect(page).toMatch(/<SearchCard search=\{search\} name=\{name\} onPick=\{pickArea\} trail=\{flow\.trail\} \/>/);
    expect(page).toMatch(/<button type="button" onClick=\{\(\) => onPick\(area\.key\)\}/);
    // The map marks the area to search next, the one whose card is open and the one this person took.
    expect(page).toMatch(/next: plainPage \? flow\.next\?\.key \|\| null : null,/);
    expect(page).toMatch(/mine: flow\.held\?\.key \|\| null,/);
    // And shows an area that is off the screen: a pet can be seen a mile from where it was lost.
    expect(map).toMatch(/if \(marked && !clearView\(\)\.contains\(marked\.bounds\)\) \{\s*map\.flyToBounds\(petBounds\(pet\)\.extend\(marked\.bounds\)/);
  });

  test('"How you can help" stays on the page too', () => {
    expect(page).toMatch(/searchHref=\{missionHref\}\s*onSearch=\{searchHere\}/);
    const help = read(`${PET}/components/HowToHelp.js`);
    expect(help).toMatch(/\{lost && onSearch && \(\s*<button type="button" onClick=\{\(\) => onSearch\(\)\}/);
    expect(help).toMatch(/\{lost && !onSearch && \(\s*<Link\s+href=\{searchHref\}/);
    const intake = read(`${PET}/components/HelpIntake.js`);
    expect(intake).toMatch(/if \(way === 'foot' && onSearch\) \{\s*onSearch\(\);\s*return;\s*\}/);
    expect(intake).toMatch(/if \(claimed && onSearch\) onSearch\(\{ taken: true \}\);\s*else if \(claimed\) router\.push\(missionHref\);/);
  });

  test('the search is the search\'s own board, so an area taken here is taken everywhere', () => {
    expect(hook).toMatch(/send\(`\/api\/mission\/\$\{encodeURIComponent\(caseNumber\)\}\/board`, \{ headers: headers\(\), cache: 'no-store' \}\)/);
    expect(hook).toMatch(/send\(`\$\{url\}\/board`, \{ method: 'PATCH'/);
    for (const action of ['claim', 'release', 'searched', 'debrief']) expect(hook).toContain(`action: '${action}'`);
    // Someone who joined on the search screen is known here, and the other way about: one identity in the browser.
    expect(hook).toMatch(/import \{ deviceKey, readVolunteer, saveVolunteer, volunteerHeaders \} from '@\/app\/mission-control\/lib\/identity';/);
    // The page reads its ground again after each change, so the map shows it.
    expect(page).toMatch(/onChanged: loadRoom,/);
    expect(tab).toMatch(/searches: at >= 0 \? today\.ground\.searches\.map\(\(s, i\) => \(i === at \? own : s\)\) : \[\.\.\.today\.ground\.searches, own\]/);
  });

  test('a search nobody has opened is not set out by someone looking at its page', () => {
    // The first read of a board makes the search's areas and asks the map server, once, for its streets and what
    // stands in them. A visitor or a crawler reading a pet's page must not start that: it waits for someone to ask.
    expect(page).toMatch(/started: canSearch && Boolean\(\(room\?\.search \|\| ground\?\.searches\?\.find\(\(s\) => s\.caseId === c\.id\)\)\?\.started\),/);
    expect(hook).toMatch(/if \(on && caseId && started && !readAt\.current\) load\(\);/);
    // Asking to search reads it, and the page then reads its ground again to draw the areas.
    expect(hook).toMatch(/if \(!readAt\.current\) \{\s*load\(\)\.then\(\(data\) => \{\s*if \(data\) changed\.current\?\.\(\);/);
    // Nothing else reads a board that has not been read: not the page coming back to the front, not signing in.
    expect(hook).toMatch(/document\.visibilityState === 'visible' && readAt\.current && Date\.now\(\) - readAt\.current > AGAIN_MS/);
    expect(hook).toMatch(/if \(on && caseId && readAt\.current\) load\(\);/);
    // Until then the button asks for help by the pet's name, and still opens the search here.
    expect(steps).toMatch(/\{next \? searchLabel\(next\) : `Help search for \$\{name\}`\}/);
  });

  test('the owner\'s desk is still the search screen: this page runs no search for the pet\'s owner', () => {
    expect(page).toMatch(/const canSearch = ready && caseStatus\(c\)\.key === 'lost' && c\.lastSeenLatitude != null && c\.lastSeenLongitude != null && c\.viewerIsOwner !== true;/);
    expect(page).toMatch(/<Lit href=\{missionHref\}>\s*<span className="truncate">\{shortName \? `Open \$\{shortName\}'s search` : 'Open the search'\}<\/span>/);
  });
});

describe('a name from a report is never read as HTML on the map', () => {
  test('the words shown on hover are a node of text: Leaflet sets a string as HTML', () => {
    // The circle round a sighting is named after the pet ("Where Max was seen"), and a sighting's place is
    // whatever was typed. Until 2026-12-27 both went to the map's hover text as strings.
    const tips = code(map).match(/bindTooltip\([^,]{0,14}/g);
    expect(tips.length).toBeGreaterThanOrEqual(2);
    for (const tip of tips) expect(tip).toBe("bindTooltip(node('span'");
    // The list of a stack is built the same way, node by node.
    expect(code(map)).toMatch(/marker\.bindPopup\(listFor\(members,/);
    // The one piece of markup the map writes is the dial, which is numbers.
    expect(code(map).match(/\.innerHTML = /g)).toHaveLength(1);
    expect(code(map)).toMatch(/svg\.innerHTML = html;/);
  });
});

describe('what the search asks of everyone is still asked', () => {
  const join = part(steps, 'function JoinStep(', '/** "Before you go out"');
  const before = part(steps, 'function BeforeStep(', '/** Their own place');
  const area = part(steps, 'function AreaStep(', '/**\n * The tick:');
  const debrief = part(steps, 'function DebriefStep(', '/**\n * Every step after');

  test('the tick is the waiver\'s own sentence, with the rules and the waiver one tap away', () => {
    expect(steps).toMatch(/import \{ SAFETY_RULES, SAFETY_AGREEMENT, searchTraining \} from '@\/app\/lib\/safetyRules';/);
    expect(join).toMatch(/<input type="checkbox" checked=\{agreed\}/);
    expect(join).toMatch(/\{SAFETY_AGREEMENT\}<\/span>/);
    expect(join).toMatch(/Read them/);
    expect(join).toMatch(/\{reading && <ReadSheet rules=\{SAFETY_RULES\} waiver=\{flow\.waiver\} onClose=\{\(\) => setReading\(false\)\} \/>\}/);
    // Nothing goes through without the tick, and the release is not printed on the card.
    expect(join).toMatch(/if \(!agreed\) return setProblem\('Tick the box to say you have read the safety rules and the waiver\.'\);/);
    expect(code(join)).not.toMatch(/hold harmless|assume (all|the) risk|release and|waive any/i);
    // Who sees what, said once and truthfully.
    expect(join).toMatch(/your first name and the area you search\. Nobody sees where you are\./);
  });

  test('the agreement is for the waiver as it reads today, as an adult', () => {
    expect(hook).toMatch(/send\('\/api\/legal\/documents\/liability-waiver'\)/);
    expect(hook).toMatch(/body: JSON\.stringify\(\{ version: waiver\?\.version \|\| undefined, adult: true, caseId \}\)/);
    expect(hook).toMatch(/action: 'JOIN', deviceId: deviceKey\(\), name: first \|\| undefined, waiverAccepted: true, waiverVersion: waiver\?\.version \|\| null, adult: true/);
    // Nobody is given an area without it: the tick comes first, and the server refuses an area to anyone it has not seen agree.
    expect(hook).toMatch(/if \(!viewer\?\.waiver\) \{\s*setStage\('join'\);\s*return;\s*\}/);
    expect(hook).toMatch(/if \(result\.code === 'NOT_JOINED' \|\| result\.code === 'WAIVER_NOT_ACCEPTED'\) return setStage\('join'\);/);
  });

  test('"Before you go out" follows the tick, with one button, and is never called optional', () => {
    expect(hook).toMatch(/\/\/ Agreed\. What to know before going out comes next, and its button gives them their area\.\s*setStage\('before'\);/);
    expect(before).toMatch(/<h2 className=\{`\$\{TITLE\} \$\{t\.head\}`\}>Before you go out<\/h2>/);
    expect(before).toMatch(/\{searchTraining\(name\)\.map\(/);
    expect(before.match(/<Lit /g)).toHaveLength(1);
    expect(before).toMatch(/I understand\. Give me my area/);
    expect(before).not.toMatch(/<Back /);
    expect(code(before)).not.toMatch(/optional|skip|later|not now|maybe/i);
    // Recorded if it can be. Nothing waits on it.
    expect(hook).toMatch(/send\(`\$\{url\}\/trained`, \{ method: 'POST'/);
    // Someone who agreed without it (on joining the patrol, or before it was shown) passes through it before
    // their first area, as on the search screen. The search's picture says whether they have, and a read that
    // fails shows the step again rather than passing over it.
    expect(hook).toMatch(/const res = await send\(`\$\{url\}\/picture`, \{ headers: headers\(\), cache: 'no-store' \}\);\s*if \(!res \|\| !res\.ok\) return false;\s*const data = await readJson\(res\);\s*return Boolean\(data\?\.viewer\?\.trained\);/);
    expect(hook).toMatch(/const trained = await readTrained\(\);\s*setBusy\(false\);\s*if \(!trained\) \{\s*setStage\('before'\);\s*return;\s*\}\s*trainedHere\.current = true;\s*await claim\(picked\);/);
    // The board never reads the training (search-screen-rules.test.js), so it can never refuse an area for it.
    expect(read('app/api/mission/[missionId]/board/route.js')).not.toMatch(/trained/);
  });

  test('the card that gives an area names what the map shows in it, above the button, and says nothing where the map shows nothing', () => {
    expect(area).toMatch(/const caution = cautionLines\(area\);/);
    expect(area.indexOf('<Caution lines={caution} t={t} />')).toBeGreaterThan(0);
    expect(area.indexOf('<Caution lines={caution} t={t} />')).toBeLessThan(area.indexOf('{takeLabel(area)}'));
    expect(steps).toMatch(/function Caution\(\{ lines, t \}\) \{\s*if \(!lines\.length\) return null;/);
    // No standing caution, no disclaimer, and never a word that ground is safe.
    expect(code(steps)).not.toMatch(/\bis safe\b|\bsafe to\b|no hazards|at your own risk|disclaimer/i);
  });

  test('where to look is the site\'s brief, word for word: the card writes no advice of its own', () => {
    expect(steps).toMatch(/const lines = briefFor\(\{ way: 'foot', pet \}\);/);
    expect(area).toMatch(/const \[, look, call, never\] = lines;/);
    expect(code(steps)).not.toMatch(/Look low|Do not call|don't chase|shake a treat/i);
  });

  test('the debrief is asked after every search: how much of it, and what could not be reached', () => {
    expect(hook).toMatch(/const result = await change\(\{ unit: 'area', id: held\.id, action: 'searched' \}\);/);
    expect(hook).toMatch(/return setJust\(done\);/);
    expect(hook).toMatch(/const step = just \? 'debrief' : held \? 'taken' : stage;/);
    expect(debrief).toMatch(/How much of it did you cover\?/);
    expect(debrief).toMatch(/\{COVER_CHOICES\.map\(\(\[value, label\]\) => \(/);
    expect(debrief).toMatch(/Anything you could not get to\?/);
    expect(debrief).toMatch(/const result = await flow\.debrief\(value, words\);/);
    // A search far shorter than the area takes counts for next to nothing on the map, and the card says so:
    // someone who taps "I searched it" a moment after taking an area would otherwise see it stay white.
    expect(hook).toMatch(/done\.short = Boolean\(now && isShortSearch\(now\.history\?\.\[0\], now\)\);/);
    expect(debrief).toMatch(/\{flow\.just\.short && flow\.just\.minutes > 0 && \(/);
    expect(debrief).toMatch(/The area takes about \{flow\.just\.minutes\} minutes\. A search this short barely shows on the map\./);
    // And the area is never called searched bare: the card says it is down as searched, and the map says when.
    expect(debrief).toMatch(/\{capital\(inWords\(flow\.just\.name\)\)\} is down as searched/);
  });
});

describe('out on an area: two controls, and the rest under More', () => {
  const taken = part(steps, 'function TakenStep(', '/**\n * After "I searched it"');
  const [top, more] = taken.split('<div id="rf-area-more"');

  test('the two controls are on the card', () => {
    expect(top).toMatch(/I&apos;ve seen \{seenName\}/);
    expect(top).toMatch(/<Lit onClick=\{flow\.searched\}[^>]*>\s*I searched it\s*<\/Lit>/);
    expect(top.match(/<Lit /g)).toHaveLength(1);
    expect(top.match(/<Ghost /g)).toHaveLength(1);
  });

  test('everything else is one tap away and out of the way', () => {
    for (const words of ['<Caution', 'Call {callWho}', 'Flyer', 'I can&apos;t go after all', '{look}', '{never}']) {
      expect(top).not.toContain(words);
      expect(more).toContain(words);
    }
    expect(top).toMatch(/aria-expanded=\{more\} aria-controls="rf-area-more"/);
    // Closed means not shown. The `hidden` attribute does not close a block whose class sets its display, and
    // on 2026-12-27 everything under More showed while it was closed.
    expect(more).toMatch(/^ className=\{more \? 'flex flex-col gap-2\.5' : 'hidden'\}>/);
    expect(taken).not.toMatch(/hidden=\{/);
    // Nothing else on these cards is closed by an attribute that a display class would beat.
    for (const tag of steps.match(/<[a-z0-9]+[^<>]*\bhidden=\{[^<>]*>/g) || []) expect(tag).not.toMatch(/className="[^"]*\b(flex|grid|block|inline-flex|inline-block)\b/);
    // The owner's number is digits someone can read and tap.
    expect(more).toMatch(/<span className="ml-auto shrink-0 whitespace-nowrap tabular-nums">\{phone\.display\}<\/span>/);
    // Giving the area back records no search.
    expect(hook).toMatch(/const result = await change\(\{ unit: 'area', id: held\.id, action: 'release' \}\);/);
  });

  test('the pinned bar is not laid across a step of the search', () => {
    expect(page).toMatch(/const plainPage = shownStep === 'look';/);
    expect(page).toMatch(/if \(status\.key === 'lost' && !isOwner && plainPage && hasGround\) \{/);
  });
});

describe('the main button\'s words are never cut', () => {
  // Seen at 375px on 2026-12-27: the force's card read "Go to where Whiskers was s...". The button names the area
  // to search, so its words take a second line inside the same button before they are cut.
  test('on the pet\'s page and on the force\'s card the words can wrap, and the button keeps its height', () => {
    const css = read(`${TABS}/force.css`);
    const rule = css.slice(css.indexOf('.rf-beam .rf-words {'), css.indexOf('}', css.indexOf('.rf-beam .rf-words {')));
    for (const line of ['white-space: normal;', '-webkit-line-clamp: 2;', 'display: -webkit-box;', 'overflow: hidden;', 'line-height: 1.15;']) expect(rule).toContain(line);
    const tab = read(`${TABS}/PetsTab.js`);
    expect(tab).toMatch(/<span className=\{`rf-words \$\{compact \? 'text-left' : 'text-center'\}`\}>\{next \? searchLabel\(next\) : `Help search for \$\{pet\.name\}`\}<\/span>/);
    expect(code(tab)).not.toMatch(/<span className="truncate">\{next \? searchLabel/);
    expect(code(steps)).not.toMatch(/<span className="truncate">\{next \? searchLabel/);
    // Two lines of the button's type fit its height: 2 x 17px x 1.15 is under 54px, 2 x 16px x 1.15 under 52px.
    expect(read(`${TABS}/kit.js`)).toMatch(/lg: 'h-\[54px\] rounded-\[14px\] px-\[18px\] text-\[17px\]',\s*md: 'h-\[52px\] rounded-\[14px\] px-\[18px\] text-base',/);
  });
});

describe('the game came with the search onto the pet\'s page', () => {
  // CLAUDE.md, "Sarama guides, and helping is a game": paw prints for an area searched and for its debrief, ranks,
  // and one goal the whole team sees. Nothing for speed, for the answer given, or for going near the animal, and
  // no board of who has the most.
  const debriefStep = steps.slice(steps.indexOf('function DebriefStep'), steps.indexOf('\n}\n', steps.indexOf('function DebriefStep')));

  test('the debrief card shows the prints the search left, and one more once it is answered', () => {
    expect(debriefStep).toMatch(/const paws = pawsLeft\(flow\.just\);/);
    expect(debriefStep).toMatch(/<PawRow count=\{paws\.search\} words=\{`paw prints on \$\{name\}'s search`\} dark=\{dark\} \/>/);
    expect(debriefStep).toMatch(/\{covered && <PawRow count=\{paws\.debrief\} words="paw print for telling us how it went" dark=\{dark\} \/>\}/);
    // The one print is for the debrief, not for its answer: it does not depend on which answer was given.
    expect(debriefStep).not.toMatch(/covered === 'ALL' &&[^\n]*PawRow|PawRow[^\n]*covered ===/);
    expect(steps).toMatch(/function PawRow\(\{ count, words, dark \}\) \{\s*if \(!\(count > 0\)\) return null;/);
    expect(steps).toMatch(/<DebriefStep key=\{flow\.just\.id\} flow=\{flow\} t=\{t\} dark=\{dark\} name=\{name\} \/>/);
  });

  test('the prints are the board\'s own count: the page works none out and keeps none', () => {
    expect(hook).toMatch(/trail: board\?\.trail \|\| null,/);
    expect(code(hook)).not.toMatch(/pawsFor|trailOf|localStorage|sessionStorage/);
    expect(page).toMatch(/<SearchCard search=\{search\} name=\{name\} onPick=\{pickArea\} trail=\{flow\.trail\} \/>/);
    expect(page).toMatch(/const mine = myTrailLine\(trail, name\);\s*const team = teamTrailLine\(trail\);/);
    expect(page).toMatch(/\{mine && <p className="text-sm font-bold leading-5 text-midnight-900">\{mine\}<\/p>\}/);
  });

  test('there is no board of who has the most, no chance and no clock in the game', () => {
    for (const source of [code(steps), code(page), code(read('app/lib/areaSearch.js'))]) {
      expect(source).not.toMatch(/leaderboard|top searcher|most paw|ranking of|fastest|per hour/i);
      expect(source).not.toMatch(/% chance|probab/i);
    }
  });

  test('the prints land gently, and not at all for someone who asked for less motion', () => {
    const css = read(`${TABS}/force.css`);
    expect(css).toMatch(/\.rf-paw \{\s*animation: rf-paw-in 0\.36s/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.rf-paw \{\s*animation: none;/);
  });
});

describe('a searcher sees their own place, and nobody else is ever placed', () => {
  test('it is read from their own browser, only while they are out on an area', () => {
    expect(place).toMatch(/navigator\.geolocation\.watchPosition\(/);
    expect(page).toMatch(/const myPlace = useMyPlace\(flow\.step === 'taken'\);/);
    // Off the moment they are no longer out.
    expect(place).toMatch(/if \(on\) return undefined;\s*stop\(\);\s*setPlace\(null\);/);
    // The browser asks them. A browser that has already said yes is read without a tap.
    expect(place).toMatch(/if \(!cancelled && status\.state === 'granted'\) start\(\);/);
  });

  test('it is sent nowhere and kept nowhere', () => {
    expect(code(place)).not.toMatch(/fetch\(|sendBeacon|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie/);
    // The file that talks to the server knows nothing of anyone's place.
    expect(code(hook)).not.toMatch(/geolocation|coords|latitude|longitude|myPlace|\bme\b/i);
    // The page hands the reading to the map and to the line that says where the dot is, and to nothing else.
    const uses = code(page).split('\n').filter((line) => /myPlace\.place/.test(line)).map((line) => line.trim());
    expect(uses).toEqual([
      "const meWhere = placeToSearch(myPlace.place, [hasCoords ? { lat, lng } : null, flow.held?.center], distanceMeters);",
      "me: flow.step === 'taken' ? myPlace.place : null,",
    ]);
    expect(code(page)).not.toMatch(/JSON\.stringify\([^)]*(myPlace|meWhere|myDot)/);
    expect(code(steps)).not.toMatch(/fetch\(/);
  });

  test('the map reads no position itself, and draws one person: the reader', () => {
    expect(code(map)).not.toMatch(/navigator\.geolocation|watchPosition|getCurrentPosition/);
    expect(code(map).match(/node\('span', 'rf-me'\)/g)).toHaveLength(1);
    expect(map).toMatch(/const me = pet\?\.me && pet\.lat != null && map\.distance\(\[pet\.me\.lat, pet\.me\.lng\], \[pet\.lat, pet\.lng\]\) <= ME_NEAR_M \? pet\.me : null;/);
    // From far off the map stays on the search, which would be too small to read with them in it.
    expect(map).toMatch(/\.some\(\(spot\) => map\.distance\(at, spot\) <= ME_VIEW_M\);/);
    // Nobody else's place is known to the site: the ground it reads has no person in it.
    expect(code(read('app/lib/forceGround.js'))).not.toMatch(/latitude: true[^}]*searcher|searcherLatitude|lastKnown/);
  });

  test('and the screen says whose dot it is', () => {
    expect(steps).toContain('The blue dot is you. Only you see it.');
    expect(page).toMatch(/aria-label="Show where I am on the map"/);
    // Nothing on these screens says where anyone else is.
    for (const source of [steps, hook, place]) {
      expect(code(source)).not.toMatch(/\b(is|are|'s) (here|there|out|searching|walking)\b|\b(here|there|out|searching|walking) (right )?now\b|out looking|on (his|her|their) way/i);
    }
  });
});
