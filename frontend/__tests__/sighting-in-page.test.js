/**
 * A sighting is sent from the pet's own page.
 *
 * Founder, 2026-12-27, asked what to build once searching had been moved
 * onto the page (area-search.test.js): "Sighting in page". Until then
 * "I've seen Max" opened a sheet whose one way to send a sighting was a
 * link to the search screen, the same kind of leaving he had just called
 * out ("it still seems to take us to a different page").
 *
 * The card asks what that screen's form asks and sends it to the same
 * route. This fails the moment "I've seen" leaves the page again, the card
 * sends something it does not say it sends, a place is sent that the
 * person did not put there, or the card starts writing advice of its own.
 * The words are held by __tests__/lib/sighting-words.test.js.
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
const card = read(`${PET}/components/SeenSteps.js`);
const hook = read(`${PET}/components/useSighting.js`);
const map = read(`${TABS}/ForceMap.js`);
const tab = read(`${TABS}/PetsTab.js`);
const shell = read(`${TABS}/ForceShell.js`);

describe('"I\'ve seen" never leaves the page', () => {
  test('every "I\'ve seen" on a lost pet\'s page opens the card here', () => {
    // On a computer and on a phone, on the card of someone out on an area, and in the phone's pinned bar.
    expect(page.match(/onClick=\{openSeen\}/g).length).toBeGreaterThanOrEqual(4);
    // (Not for the pet's owner, who searches here since 2026-12-28: theirs would be sent to themself.)
    expect(page).toMatch(/onSeen=\{isOwner \? null : openSeen\}/);
    // The card takes the place the search's cards take: the pet's navy card on a computer, the top of the sheet on a phone.
    expect(page).toMatch(/const stepCard = \(dark\) =>\s*seeing\.open \? \(\s*<SeenCard/);
    expect(page).toMatch(/\{stepCard\(false\)\}\s*\{top\}/);
    expect(page).toMatch(/\{stepCard\(true\)\}/);
  });

  test('the older sheet is kept only where the page has no map to tap', () => {
    // A lost pet with a place, and anyone but its owner: the card. A found pet, or a report with no place: the sheet.
    // The owner searches on this page since 2026-12-28, so "can search" no longer says "is not the owner":
    // `canSee` does. The route a sighting goes to tells the owner of it, and theirs would be sent to themself.
    expect(page).toMatch(/const canSee = canSearch && !ownSearch;/);
    expect(page).toMatch(/const seeing = useSighting\(\{ caseId: canSee \? c\.id : null, caseNumber: canSee \? c\.missionNumber \|\| caseNumber : '', on: canSee, onSent: afterSighting \}\);/);
    expect(page).toMatch(/const openSeen = useCallback\(\(\) => \(canSee \? startSeeing\(\) : setSheet\('sighting'\)\), \[canSee, startSeeing\]\);/);
    expect(code(page).match(/setSheet\('sighting'\)/g)).toHaveLength(2);
    expect(page).toMatch(/if \(key === 'lost' && canSee\) startSeeing\(\);\s*else if \(key === 'lost' \|\| key === 'found'\) setSheet\('sighting'\);/);
    expect(page).toContain('<SightingSheet');
  });

  test('"I\'ve seen" on the force\'s page opens the pet in place with the card', () => {
    expect(tab).toMatch(/<Ghost href=\{`\$\{petPath\(pet\.caseNumber\)\}\?seen=1`\} onClick=\{seen\} tint="seen"/);
    expect(shell).toMatch(/const url = `\$\{petPath\(caseNumber\)\}\$\{seen \? '\?seen=1' : /);
    // A link that a plain click handles in place.
    expect(read(`${TABS}/kit.js`)).toMatch(/<Link href=\{href\} prefetch=\{false\} onClick=\{onClick\} className=\{cls\} \{\.\.\.rest\}>/);
  });

  test('?seen=1 opens it once for each time the pet is opened, not again when the page reads the pet after a send', () => {
    expect(page).toMatch(/if \(!ready\) \{\s*seenAsked\.current = null;\s*return;\s*\}\s*if \(seenAsked\.current === caseId\) return;\s*seenAsked\.current = caseId;/);
    // After a send the pet is read again without the page going back to its skeleton.
    const refresh = page.slice(page.indexOf('const refreshPet = useCallback('), page.indexOf('}, [caseNumber]);', page.indexOf('const refreshPet = useCallback(')));
    expect(refresh).toMatch(/setGot\(\(g\) => \(g\.ref === caseNumber \? \{ ref: caseNumber, c: data \} : g\)\);/);
    expect(refresh).not.toMatch(/setState\(/);
    expect(page).toMatch(/const afterSighting = useCallback\(\(\) => \{\s*refreshPet\(\);\s*loadRoom\(\);/);
    // A search nobody has opened is not set out by a sighting either.
    expect(page).toMatch(/if \(flowReady\) reloadFlow\(\);/);
  });
});

describe('the card asks what the search screen\'s form asks, and sends it to the same route', () => {
  test('a place and a time, to the public sighting route', () => {
    expect(hook).toMatch(/ask\(`\/api\/public\/missions\/\$\{encodeURIComponent\(caseNumber\)\}\/sighting`, \{\s*method: 'POST',/);
    expect(hook).toMatch(/body: JSON\.stringify\(\{ lat: where\.lat, lng: where\.lng, address: where\.address \|\| '', minutesAgo: minutes, sure: 'LIKELY' \}\),/);
    // The same body the search screen sends.
    expect(read('app/mission-control/SearchScreen.js')).toMatch(/minutesAgo: minutes,\s*sure: 'LIKELY',/);
    // Nothing else of the person goes with it: no name, no number, and not the reading of the blue dot.
    expect(code(hook)).not.toMatch(/\bname:|phone|myPlace|useMyPlace/);
    expect(code(hook).match(/method: 'POST'/g)).toHaveLength(1);
  });

  test('the card says what it sends, and the browser remembers which sighting it sent', () => {
    expect(card).toMatch(/\{whatIsSent\(signedIn\)\}/);
    expect(card).toMatch(/got the place and the time\{signedIn \? ', in your name\. Not your number\.' : ', not your name or number\.'\}/);
    // The search screen reads the same memory, so it still shows what the owner did about it.
    expect(hook).toMatch(/import \{ saveMySighting \} from '@\/app\/mission-control\/lib\/identity';/);
    expect(hook).toMatch(/if \(caseId\) saveMySighting\(caseId, mine\);/);
  });

  test('nothing is sent without a place, and a street typed and not picked is not one', () => {
    expect(hook).toMatch(/if \(!canSend\(where, unpicked\)\) \{/);
    // It is sent by sliding, in a sighting's own orange, and the slide cannot be worked until there is a place.
    expect(card).toMatch(/<Slide id=\{SEEN_SEND_ID\} idle=\{sendSlide\(ownerName\)\} done="Sent" tone="orange" mark="eye" dark=\{dark\} size="md" onDone=\{seeing\.send\} disabled=\{!seeing\.ready\} busy=\{seeing\.busy\} \/>/);
    // The slide stays done only if it was sent: the hook answers true once the route has it, and false for anything else.
    const send = hook.slice(hook.indexOf('const send = useCallback(async () => {'), hook.indexOf('return { on: Boolean(on)'));
    expect(send.match(/return true;/g)).toHaveLength(1);
    expect(send.match(/return false;/g).length).toBeGreaterThanOrEqual(3);
    expect(send).toMatch(/if \(busy\) return false;/);
    expect(hook).toMatch(/const typed = useCallback\(\(text\) => \{\s*const some = Boolean\(String\(text \|\| ''\)\.trim\(\)\);\s*setUnpicked\(some\);\s*if \(some\) setWhere\(null\);/);
    // A tap on the map while a street is typed is the place.
    expect(hook).toMatch(/if \(from === 'map'\) setUnpicked\(false\);/);
  });

  test('when is one of the form\'s four choices, as a row of radio buttons', () => {
    expect(card).toMatch(/import \{ WHEN, placedWords, sendSlide, sentWords, whatIsSent \} from '@\/app\/lib\/sightingWords';/);
    expect(card).toMatch(/<div role="radiogroup" aria-labelledby="rf-seen-when"/);
    expect(card).toMatch(/role="radio"\s*aria-checked=\{on\}\s*onClick=\{\(\) => seeing\.setMinutes\(w\.minutes\)\}/);
  });

  test('the card writes no advice of its own: how to behave near the pet is the owner\'s answer, on the page', () => {
    expect(code(card)).not.toMatch(/chase|call out|crouch|approach|Look low|treat|leash/i);
    expect(page).toMatch(/c\.finderGuide && !ownSearch && \(\s*<FinderGuide name=\{name\} guide=\{c\.finderGuide\}/);
  });

  test('the owner\'s number is on the card in digits, before and after sending', () => {
    expect(card.match(/\{phone\.display\}<\/span>/g)).toHaveLength(2);
    expect(card).toMatch(/Best if you can see \{name\} right now\./);
    expect(card).toMatch(/<Lit href=\{`tel:\$\{phone\.tel\}`\}/);
  });

  test('once sent: what the owner did about it, read while the card is open, and the same send again', () => {
    expect(hook).toMatch(/ask\(`\/api\/mission\/\$\{encodeURIComponent\(caseNumber\)\}\/picture`, \{ cache: 'no-store' \}\)/);
    expect(hook).toMatch(/setReport\(\{ ownerSeenAt: mine\.ownerSeenAt \|\| null, ownerGoingAt: mine\.ownerGoingAt \|\| null, etaMinutes: mine\.etaMinutes \|\| null \}\);/);
    // Only while the card is open and the page is in front, and not for ever.
    expect(hook).toMatch(/if \(!open \|\| !sentId \|\| !caseNumber\) return undefined;/);
    expect(hook).toMatch(/if \(Date\.now\(\) - since > WATCH_FOR_MS\) clearInterval\(timer\);\s*else if \(document\.visibilityState === 'visible'\) look\(\);/);
    expect(card).toMatch(/<Ghost onClick=\{seeing\.start\} tint="seen"/);
    expect(card).toMatch(/I see \{seenName\} again/);
  });
});

describe('the map above the card is where the place is put', () => {
  test('a tap on the map is the place, and its pin can be dragged', () => {
    expect(page).toMatch(/const placing = seeing\.open && !seeing\.sent;/);
    expect(page).toMatch(/onPlace: placing \? seeing\.place : null/);
    expect(page).toMatch(/pin: placing && seeing\.where \? \{ lat: seeing\.where\.lat, lng: seeing\.where\.lng, by: seeing\.where\.from \} : null,/);
    // A pin put by hand never moves the map under the finger. A typed street or the phone's own reading, which
    // can be off the screen, is taken in with the search.
    expect(map).toMatch(/if \(pet\.pin\.by !== 'map' && !clearView\(\)\.contains\(at\)\) map\.flyToBounds\(petBounds\(pet\)\.extend\(at\)/);
    expect(map).toMatch(/const placing = Boolean\(pet\?\.placing && onPlace\);/);
    expect(map).toMatch(/const tapped = \(e\) => placeRef\.current\?\.\(\{ lat: e\.latlng\.lat, lng: e\.latlng\.lng \}\);\s*map\.on\('click', tapped\);/);
    expect(map).toMatch(/draggable: true, keyboard: false, zIndexOffset: 1500 \}\);\s*marker\.on\('dragend', \(\) => \{/);
    // The map listens only while a sighting is being placed.
    expect(map).toMatch(/if \(!placing\) return undefined;/);
    expect(map).toMatch(/map\.off\('click', tapped\);/);
  });

  test('an area under the tap does not open its card while a sighting is being placed', () => {
    expect(page).toMatch(/const pickArea = hasGround && flow\.has && !flow\.held && !flow\.just && !seeing\.open \? openArea : null;/);
    // The map stops a tap at an area only when the page takes area taps.
    expect(map).toMatch(/if \(tap\) \{\s*shape\.on\('click', \(e\) => \{\s*L\.DomEvent\.stopPropagation\(e\);/);
  });

  test('a tapped shape is not boxed by the browser', () => {
    const css = read(`${TABS}/force.css`);
    expect(css).toMatch(/\.force-map path\.leaflet-interactive:focus \{\s*outline: none;\s*\}/);
    expect(css).toMatch(/\.force-map \.rf-seen-pin::before \{[^}]*background: #ea580c;/);
  });

  test('the phone\'s own reading is a place only when its owner asks, on a phone, and holds to the search\'s rule', () => {
    expect(card).toMatch(/<button type="button" onClick=\{\(\) => picker\.current\?\.locate\(\)\} className=\{way\}>/);
    expect(card).toMatch(/Use where I am/);
    expect(card).toMatch(/canLocate=\{narrow\}/);
    expect(card).toMatch(/maxAccuracy=\{SIGHTING_ACCURACY_METERS\}/);
    expect(card).toMatch(/onLocated=\{\(spot\) => seeing\.place\(spot, 'here'\)\}/);
    // The card reads no position itself: the shared picker does, on that tap and never on opening.
    expect(code(card)).not.toMatch(/navigator\.geolocation|watchPosition|getCurrentPosition/);
    expect(code(hook)).not.toMatch(/navigator\.geolocation|watchPosition|getCurrentPosition/);
    // And the blue dot of someone out searching is a different reading, which is never sent (area-search.test.js).
    expect(code(card)).not.toMatch(/useMyPlace|myPlace/);
  });

  test('a street can be typed instead, with the picker the reports use and no second map', () => {
    expect(card).toMatch(/import LocationPicker from '@\/app\/components\/report\/LocationPicker';/);
    expect(card).toMatch(/mapless\s*search=\{typing\}/);
    expect(card).toMatch(/onQuery=\{seeing\.typed\}/);
  });
});

describe('on a phone the send button is in reach', () => {
  test('it is pinned above the tab bar until the card\'s own is on the screen, and waits for a place like that one', () => {
    expect(page).toMatch(/\} else if \(placing\) \{[\s\S]{0,400}<StickyActions watchId=\{SEEN_SEND_ID\} compact>\s*<Slide idle=\{sendSlide\(contactName \|\| 'the owner'\)\} done="Sent" tone="orange" mark="eye" size="sm" dark=\{false\} onDone=\{seeing\.send\} disabled=\{!seeing\.ready\} busy=\{seeing\.busy\} className="min-w-0 flex-1" \/>/);
    expect(card).toMatch(/export const SEEN_SEND_ID = 'rf-seen-send';/);
    // The page's own pinned bar steps aside for the card.
    expect(page).toMatch(/if \(status\.key === 'lost' && !isOwner && plainPage && hasGround\) \{/);
  });
});
