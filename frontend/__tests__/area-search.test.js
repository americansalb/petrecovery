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
 * The main action was a button until 2026-12-28. Of every one drawn he
 * said "you keep making the same types of buttons with different colors,
 * and I think you need to get out of that mindset of button", and he
 * picked the slide, and the owner's search on this page, with "Build one
 * page". So an area is taken by sliding and said to be searched by
 * sliding, and the pet's owner searches here like anyone
 * (__tests__/one-page.test.js holds the owner's page).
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
  test('the main action of a lost pet is on this page, on a computer and on a phone', () => {
    expect(page).toMatch(/\{!seeing\.open && <AreaButton flow=\{flow\} name=\{name\} fallbackHref=\{missionHref\} ownerName=\{contactName \|\| 'the owner'\} \/>\}\s*\{stepCard\(true\)\}/);
    expect(page).toMatch(/\{!seeing\.open && <AreaButton id=\{SEARCH_ID\} flow=\{flow\} name=\{seenName\} fallbackHref=\{missionHref\} size="md" head=\{false\} dark=\{false\} ownerName=\{callWho\} \/>\}/);
    // On a phone a step of the search rides first in the sheet, under the map.
    expect(page).toMatch(/\{stepCard\(false\)\}\s*\{top\}/);
    // No button that says "Help search" is a link to the search screen any more.
    expect(code(page)).not.toMatch(/<Lit href=\{missionHref\}[^>]*>\s*<span className="truncate">Help search/);
  });

  test('where there is ground to give it is a slide: it names the area to search next and takes it', () => {
    const button = part(steps, 'export function AreaButton(', '/** One area:');
    expect(button).toMatch(/<Slide id=\{id\} idle=\{slideLabel\(next\)\} done=\{heldLabel\(next\)\} tone="teal" dark=\{dark\} size=\{size\} onDone=\{\(\) => flow\.go\(next\.key\)\} busy=\{flow\.going\} \/>/);
    // The search screen is the way only where this page has no search to run: a search with no ground to give.
    expect(button).toMatch(/if \(!flow\.on \|\| \(flow\.ready && !flow\.has\)\) \{\s*return \(\s*<Ghost href=\{fallbackHref\} tint="plain" size="lg" dark=\{dark\}>/);
    expect(button.match(/href=/g)).toHaveLength(1);
    // Not a button, and never a yellow one ("get out of that mindset of button").
    expect(button).not.toMatch(/<Lit /);
    expect(code(steps)).not.toMatch(/'sun'|"sun"|bg-flash-/);
    // While the areas are on their way the slide's place is held, so the card does not change shape under a finger.
    expect(button).toMatch(/if \(flow\.reading\) \{\s*return \(\s*<p role="status"/);
    expect(hook).toMatch(/reading: Boolean\(on && caseId && started && !board && !failed\),/);
  });

  test('the search on the force\'s page opens the pet in place with its search started', () => {
    expect(shell).toMatch(/\(caseNumber, \{ search = '', seen = false, take = false \} = \{\}\) => \{/);
    expect(shell).toMatch(/const url = `\$\{petPath\(caseNumber\)\}\$\{seen \? '\?seen=1' : search \? `\?search=\$\{encodeURIComponent\(search\)\}` : ''\}`;/);
    // The pet's page reads it from the address, so a link someone was sent opens the search too.
    expect(page).toMatch(/const asked = searchAsked\(window\.location\.search\);\s*if \(!asked\) return;\s*if \(asked\.key && takeAsked\(caseNumber\)\) goArea\.current\(asked\.key, \{ unwarned: true \}\);\s*else openArea\(asked\.key\);/);
    // An area tapped on the force's own map opens its pet with that area's card.
    expect(tab).toMatch(/const tapArea = \(key, caseId\) => \{\s*const pet = pets\.find\(\(p\) => p\.id === caseId\);\s*if \(pet\) openPet\(pet\.caseNumber, \{ search: key \}\);/);
    expect(tab).toMatch(/onArea=\{inPet \? view\.onArea \|\| null : tapArea\}/);
  });

  test('the slide on the force\'s card takes the area on the pet\'s page, and a link never does', () => {
    // The card is gone by the time the area is taken, so its slide never stays "done": the pet's page says how it went.
    expect(tab).toMatch(/const take = \(\) => \{\s*onOpen\(pet\.caseNumber, \{ search: next\.key, take: true \}\);\s*return false;\s*\};/);
    expect(tab).toMatch(/<Slide href=\{`\$\{petPath\(pet\.caseNumber\)\}\?search=\$\{encodeURIComponent\(next\.key\)\}`\} idle=\{compact \? slideLabelShort\(next\) : slideLabel\(next\)\} size=\{compact \? 'md' : 'lg'\} onDone=\{take\} \/>/);
    // That it was slid is kept in the tab's memory for a few seconds and read once. It is never in the address,
    // which is what gets copied and sent: a link opens the area's card and takes nothing for whoever opens it.
    expect(shell).toMatch(/if \(take && search\) askTake\(caseNumber\);/);
    const context = read(`${TABS}/forceContext.js`);
    expect(context).toMatch(/const TAKE_KEPT_MS = 15000;\s*let take = null;/);
    expect(context).toMatch(/export function takeAsked\(caseNumber\) \{\s*const mine = take && take\.caseNumber === caseNumber && Date\.now\(\) - take\.at < TAKE_KEPT_MS;\s*if \(mine \|\| \(take && Date\.now\(\) - take\.at >= TAKE_KEPT_MS\)\) take = null;\s*return Boolean\(mine\);/);
    expect(code(context)).not.toMatch(/localStorage|sessionStorage|document\.cookie|location\.search/);
    expect(code(shell)).not.toMatch(/[?&]take=/);
    expect(code(page)).not.toMatch(/[?&]take=|get\('take'\)/);
    expect(code(read('app/lib/areaSearch.js'))).not.toMatch(/get\('take'\)/);
  });

  test('an area on the map or in the list opens its card: "like I can click here"', () => {
    expect(map).toMatch(/if \(tap\) \{\s*shape\.on\('click', \(e\) => \{\s*L\.DomEvent\.stopPropagation\(e\);\s*tap\(area\.key, search\.caseId\);/);
    expect(page).toMatch(/const pickArea = hasGround && flow\.has && !flow\.held && !flow\.just && !seeing\.open \? openArea : null;/);
    expect(page).toMatch(/<SearchCard search=\{search\} name=\{name\} onPick=\{pickArea\} trail=\{isOwner \? null : flow\.trail\} bare=\{ownSearch\} \/>/);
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
    // (`bare`: the page of someone running the search, whose way to search is that page's slide.)
    expect(help).toMatch(/\{lost && onSearch && !bare && \(\s*<button type="button" onClick=\{\(\) => onSearch\(\)\}/);
    expect(help).toMatch(/\{lost && !onSearch && !bare && \(\s*<Link\s+href=\{searchHref\}/);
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
    expect(page).toMatch(/const groundStarted = canSearch && Boolean\(\(room\?\.search \|\| ground\?\.searches\?\.find\(\(s\) => s\.caseId === c\.id\)\)\?\.started\);/);
    // The one person whose page reads it at once is its owner: this page is where they run the search, as the
    // search screen was, and who the owner is comes from the page's data (their account or the owner's key).
    expect(page).toMatch(/started: ownSearch \|\| groundStarted,/);
    expect(page).toMatch(/const ownSearch = canSearch && c\.viewerIsOwner === true;/);
    expect(hook).toMatch(/if \(on && caseId && started && !readAt\.current\) load\(\);/);
    // Asking to search reads it, and the page then reads its ground again to draw the areas.
    const opener = hook.slice(hook.indexOf('const open = useCallback('), hook.indexOf('const close = useCallback('));
    expect(opener).toMatch(/const first = !readAt\.current;/);
    expect(opener).toMatch(/if \(!data\) data = await readNow\(\);/);
    expect(opener).toMatch(/if \(first \|\| \(there && have\)\) changed\.current\?\.\(\);/);
    // A card opened on a board that was read reads nothing more, unless it is for an area that board does not
    // have: the search is then asked whether it has it now (__tests__/slide-gives-its-area.test.js).
    expect(opener).toMatch(/if \(!first && \(!asked \|\| asking\.current === asked \|\| areaByKey\(areasOf\(have\), asked\)\)\) return;/);
    // Nothing else reads a board that has not been read: not the page coming back to the front, not signing in.
    expect(hook).toMatch(/document\.visibilityState === 'visible' && readAt\.current && Date\.now\(\) - readAt\.current > AGAIN_MS/);
    expect(hook).toMatch(/if \(on && caseId && readAt\.current\) load\(\);/);
    // Until then there is no area to slide for: a plain pill asks for help by the pet's name and opens the search here.
    expect(steps).toMatch(/if \(!next\) \{\s*return \(\s*<Ghost id=\{id\} onClick=\{\(\) => flow\.open\(\)\} tint="plain" size="lg" dark=\{dark\}>\s*<span className="truncate">Help search for \{name\}<\/span>/);
    // The slide reads a board that was not read yet, and tells the page so its map draws the areas.
    expect(hook).toMatch(/if \(!data\) \{\s*data = await readNow\(\);[\s\S]{0,460}if \(data\) changed\.current\?\.\(\);/);
    // `readNow` is the board's read, with the answer of a newer read where one took its place.
    expect(hook).toMatch(/const readNow = useCallback\(async \(\) => \{\s*let data = await load\(\);/);
  });

  test('the pet\'s owner searches here like anyone: their page is not a link to another screen', () => {
    // Founder, 2026-12-27, as the owner of the live test pets: "I click on open Tiffany's search, and then it
    // takes me to another page ... I should be able to do everything I need to from this as a rescuer, from
    // this page". Until 2026-12-28 the owner was left out of the search here.
    // Which pets the page searches for is one rule, in one place: the links the site sends about a search ask the
    // same rule where to land (app/lib/searchHome.js). It names nobody: the owner is not left out of it.
    expect(page).toMatch(/const canSearch = ready && runsOnPetPage\(c\);/);
    const rule = require('fs').readFileSync(require('path').join(__dirname, '..', 'app/lib/searchHome.js'), 'utf8');
    expect(rule).toMatch(/return caseStatus\(pet\)\.key === 'lost' && placed\(pet\.lastSeenLatitude\) && placed\(pet\.lastSeenLongitude\);/);
    expect(rule).not.toMatch(/viewerIsOwner|isOwner|reporterId/);
    const own = part(page, '  if (ownSearch) {\n    // Their own pet', '  } else if (open && isOwner) {');
    expect(own).toMatch(/<AreaButton flow=\{flow\} name=\{name\} fallbackHref=\{missionHref\} \/>\s*\{stepCard\(true\)\}\s*\{plainPage && ownerLinks\(true\)\}/);
    expect(own).not.toMatch(/<Lit href=\{missionHref\}|Open the search/);
    // "Open Max's search" is left only where this page has no search to run: a report with no place on the map.
    expect(page).toMatch(/\} else if \(open && isOwner\) \{\s*\/\/ The owner of a report with no search on this page/);
    // What the search screen has that this page does not yet is one quiet link, under everything else.
    expect(page).toMatch(/const deskLink = ownSearch \? \(\s*<a href=\{missionHref\} className="flex min-h-\[52px\] shrink-0 items-center gap-3 rounded-2xl bg-white px-4 py-2 ring-1 ring-midnight-200">/);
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
    expect(hook).toMatch(/if \(!data\.viewer\?\.waiver\) \{\s*setStage\('join'\);\s*return false;\s*\}/);
    expect(hook).toMatch(/if \(result\.code === 'NOT_JOINED' \|\| result\.code === 'WAIVER_NOT_ACCEPTED'\) \{\s*setStage\('join'\);\s*return false;\s*\}/);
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
    expect(hook).toMatch(/if \(!\(await readTrained\(\)\)\) \{\s*setStage\('before'\);\s*return false;\s*\}\s*trainedHere\.current = true;\s*const result = await change\(\{ unit: 'area', id: area\.id, action: 'claim' \}\);/);
    // Its own button gives them the area they slid for.
    expect(hook).toMatch(/if \(picked && canTake\(picked\)\) return claim\(picked\);/);
    // The board never reads the training (search-screen-rules.test.js), so it can never refuse an area for it.
    expect(read('app/api/mission/[missionId]/board/route.js')).not.toMatch(/trained/);
  });

  test('the slide takes an area only after the tick and "Before you go out", in that order', () => {
    const go = part(hook, 'const go = useCallback(', "/** The slide on an area's own card");
    const order = ['if (!data.viewer?.waiver) {', 'if (!(await readTrained())) {', "action: 'claim'"].map((words) => go.indexOf(words));
    for (const at of order) expect(at).toBeGreaterThan(0);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Each of those steps ends the slide without the area: it answers true only once the area is theirs.
    expect(go.match(/return true;/g)).toHaveLength(1);
    expect(go).toMatch(/setStage\('look'\);\s*return true;\s*\} finally \{\s*setGoing\(false\);/);
    // And a slide stays done only on exactly `true`: an area that could not be taken never reads as taken.
    const kit = read(`${TABS}/kit.js`);
    expect(kit).toMatch(/if \(alive\.current\) setPhase\(ok === true \? 'done' : 'idle'\);/);
    expect(kit).toMatch(/try \{\s*ok = await onDone\?\.\(\);\s*\} catch \{\s*ok = false;\s*\}/);
  });

  test('the card that gives an area names what the map shows in it, above the slide, and says nothing where the map shows nothing', () => {
    expect(area).toMatch(/const caution = cautionLines\(area\);/);
    expect(area.indexOf('<Caution lines={caution} t={t} />')).toBeGreaterThan(0);
    expect(area.indexOf('<Caution lines={caution} t={t} />')).toBeLessThan(area.indexOf('<Slide idle={slideLabel(area)}'));
    expect(area.indexOf('<Slide idle={slideLabel(area)}')).toBeGreaterThan(0);
    // The page's own slide gives an area too, and says it above itself.
    const button = part(steps, 'export function AreaButton(', '/** One area:');
    expect(button.indexOf('<Caution lines={cautionLines(next)} t={t} />')).toBeGreaterThan(0);
    expect(button.indexOf('<Caution lines={cautionLines(next)} t={t} />')).toBeLessThan(button.indexOf('<Slide id={id}'));
    expect(steps).toMatch(/function Caution\(\{ lines, t \}\) \{\s*if \(!lines\.length\) return null;/);
    // No standing caution, no disclaimer, and never a word that ground is safe.
    expect(code(steps)).not.toMatch(/\bis safe\b|\bsafe to\b|no hazards|at your own risk|disclaimer/i);
  });

  test('an area taken from the force\'s card is given by the card that says it is theirs, which says the caution in the open', () => {
    // The force's card keeps one height on a computer, and a caution is never cut or shortened to fit. So that
    // card has none, its slide says so to the pet's page, and the card that then gives the area says it above
    // its own slide instead of under More.
    expect(tab).not.toMatch(/<Caution|cautionLines/);
    expect(page).toMatch(/if \(asked\.key && takeAsked\(caseNumber\)\) goArea\.current\(asked\.key, \{ unwarned: true \}\);/);
    expect(hook).toMatch(/async \(key = null, \{ unwarned: quiet = false \} = \{\}\) => \{/);
    expect(hook).toMatch(/setUnwarned\(quiet && area \? area\.key : null\);/);
    const taken = part(steps, 'function TakenStep(', '/**\n * After the slide');
    expect(taken).toMatch(/const told = caution\.length > 0 && flow\.unwarned === area\.key;/);
    const open = taken.indexOf('{told && <Caution lines={caution} t={t} />}');
    expect(open).toBeGreaterThan(0);
    expect(open).toBeLessThan(taken.indexOf('<Slide idle={SEARCHED_SLIDE}'));
    // Said once: under More only when it was not said in the open.
    expect(taken).toMatch(/\{!told && <Caution lines=\{caution\} t=\{t\} \/>\}/);
    // The page's own slides said it before the area was taken, so they ask for nothing more.
    expect(steps).toMatch(/onDone=\{\(\) => flow\.go\(next\.key\)\}/);
    expect(hook).toMatch(/const take = useCallback\(\(\) => \(picked && canTake\(picked\) \? go\(picked\.key\) : Promise\.resolve\(false\)\), \[picked, go\]\);/);
  });

  test('where to look is the site\'s brief, word for word: the card writes no advice of its own', () => {
    expect(steps).toMatch(/const lines = briefFor\(\{ way: 'foot', pet \}\);/);
    expect(area).toMatch(/const \[, look, call, never\] = lines;/);
    expect(code(steps)).not.toMatch(/Look low|Do not call|don't chase|shake a treat/i);
  });

  test('the debrief is asked after every search: how much of it, and what could not be reached', () => {
    expect(hook).toMatch(/const result = await change\(\{ unit: 'area', id: held\.id, action: 'searched' \}\);/);
    expect(hook).toMatch(/setStage\('look'\);\s*setJust\(done\);\s*return true;/);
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
  const taken = part(steps, 'function TakenStep(', '/**\n * After the slide');
  const [top, more] = taken.split('<div id="rf-area-more"');

  test('the two controls are on the card', () => {
    expect(top).toMatch(/I&apos;ve seen \{seenName\}/);
    // "I searched it" is a slide too, in the green a search is drawn in.
    expect(top).toMatch(/<Slide idle=\{SEARCHED_SLIDE\} done=\{SEARCHED_DONE\} tone="green" dark=\{dark\} size="md" onDone=\{flow\.searched\} disabled=\{flow\.busy\} \/>/);
    expect(top.match(/<Slide /g)).toHaveLength(1);
    expect(top.match(/<Ghost /g)).toHaveLength(1);
    expect(top).not.toMatch(/<Lit /);
  });

  test('everything else is one tap away and out of the way', () => {
    for (const words of ['Call {callWho}', 'Flyer', 'I can&apos;t go after all', '{look}', '{never}']) {
      expect(top).not.toContain(words);
      expect(more).toContain(words);
    }
    // The caution is under More unless this card is the one that gave the area (the test above).
    expect(more).toContain('{!told && <Caution lines={caution} t={t} />}');
    expect(top.match(/<Caution/g)).toHaveLength(1);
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

describe('the main action\'s words are never cut', () => {
  // Seen at 375px on 2026-12-27: the force's card read "Go to where Whiskers was s...". The main action names
  // the area to search, so its words take a second line before they are cut.
  const css = read(`${TABS}/force.css`);
  // A rule by the selector that starts its line: `.rf-slide-words {` is also the end of a longer selector.
  const ruleOf = (selector) => css.slice(css.indexOf(`\n${selector} {`), css.indexOf('}', css.indexOf(`\n${selector} {`)));

  test('a slide\'s words wrap onto a second line, clear of the thumb and of the arrows', () => {
    const words = ruleOf('.rf-slide-words > span');
    for (const line of ['display: -webkit-box;', 'overflow: hidden;', '-webkit-line-clamp: 2;', 'text-wrap: balance;']) expect(words).toContain(line);
    // Clear of the thumb on the left and of the arrows on the right: a line that just fit ran into both
    // ("Slide to go to where Perfy was seen", the force's card, 2026-12-28).
    expect(ruleOf('.rf-slide-words')).toContain('padding: 0 52px 0 calc(var(--h) + 6px);');
    // Two lines of its type fit the track at every size: 2 x 15px x 1.15 is under 44px.
    expect(ruleOf('.rf-slide-words')).toContain('font-size: 15px;');
    expect(ruleOf('.rf-slide-words')).toContain('line-height: 1.15;');
    expect(ruleOf('.rf-slide.is-sm')).toContain('--h: 44px;');
  });

  test('a short track gives the arrows\' room to the words, and the phone\'s deck says a sighting\'s circle shortly', () => {
    // A card of the phone's deck on a 320px phone has a track of 222px: three and four lines under a
    // two-line clamp, until the arrows went and the words got shorter.
    expect(css).toMatch(/\.rf-slide \{\s*container-type: inline-size;\s*\}\s*@container \(max-width: 300px\) \{\s*\.rf-slide > \.rf-slide-chev \{\s*display: none;\s*\}\s*\.rf-slide > \.rf-slide-words:not\(\.is-done\) \{\s*padding-right: 16px;\s*\}\s*\}/);
    expect(tab).toMatch(/idle=\{compact \? slideLabelShort\(next\) : slideLabel\(next\)\}/);
    expect(code(tab)).not.toMatch(/<span className="truncate">\{next \? /);
    expect(code(steps)).not.toMatch(/<span className="truncate">\{next \? /);
  });

  test('the pill that stands in where there is nothing to slide for keeps its words on one line it can hold', () => {
    // "Help search for Max" before a search has its areas, "See the found dog": short, and the slide's height.
    expect(read(`${TABS}/kit.js`)).toMatch(/const cls = `rf-ghost is-\$\{tint\} \$\{dark \? 'is-dark' : 'is-light'\} \$\{size === 'lg' \? 'is-pill h-12 px-5' : 'h-11 px-4'\} text-\[15px\] \$\{className\}`;/);
  });
});

describe('the game came with the search onto the pet\'s page', () => {
  // CLAUDE.md, "Sarama guides, and helping is a game": paw prints for an area searched and for its debrief, ranks,
  // and one goal the whole team sees. Nothing for speed, for the answer given, or for going near the animal, and
  // no board of who has the most.
  const debriefStep = steps.slice(steps.indexOf('function DebriefStep'), steps.indexOf('\n}\n', steps.indexOf('function DebriefStep')));

  test('the debrief card shows the prints the search left, and one more once it is answered', () => {
    expect(debriefStep).toMatch(/const paws = pawsLeft\(flow\.just\);/);
    expect(debriefStep).toMatch(/\{!own && <PawRow count=\{paws\.search\} words=\{`paw prints on \$\{name\}'s search`\} dark=\{dark\} \/>\}/);
    expect(debriefStep).toMatch(/\{covered && !own && <PawRow count=\{paws\.debrief\} words="paw print for telling us how it went" dark=\{dark\} \/>\}/);
    // The one print is for the debrief, not for its answer: it does not depend on which answer was given.
    expect(debriefStep).not.toMatch(/covered === 'ALL' &&[^\n]*PawRow|PawRow[^\n]*covered ===/);
    expect(steps).toMatch(/function PawRow\(\{ count, words, dark \}\) \{\s*if \(!\(count > 0\)\) return null;/);
    expect(steps).toMatch(/<DebriefStep key=\{flow\.just\.id\} flow=\{flow\} t=\{t\} dark=\{dark\} name=\{name\} own=\{own\} \/>/);
  });

  test('to whoever runs the search nothing cheers: their pet is missing', () => {
    // CLAUDE.md, "Sarama guides": "To the person running the search she is calm and nothing cheers". The owner
    // searches here since 2026-12-28, so their debrief has no prints and no thanks, and their page no count.
    expect(debriefStep).toMatch(/\{!own && <p className=\{`text-\[15px\] font-medium leading-\[21px\] \$\{t\.body\}`\}>Thank you\.<\/p>\}/);
    expect(debriefStep).toMatch(/\{own \? 'Noted\.' : 'Noted\. Thank you\.'\}/);
    expect(page).toMatch(/trail=\{isOwner \? null : flow\.trail\}/);
    expect(page).toMatch(/own=\{isOwner\}/);
  });

  test('the prints are the board\'s own count: the page works none out and keeps none', () => {
    expect(hook).toMatch(/trail: board\?\.trail \|\| null,/);
    expect(code(hook)).not.toMatch(/pawsFor|trailOf|localStorage|sessionStorage/);
    expect(page).toMatch(/<SearchCard search=\{search\} name=\{name\} onPick=\{pickArea\} trail=\{isOwner \? null : flow\.trail\} bare=\{ownSearch\} \/>/);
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
