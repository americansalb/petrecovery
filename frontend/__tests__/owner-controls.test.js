/**
 * Everything an owner did on the search screen alone is on their pet's
 * page.
 *
 * Founder, 2026-12-27: "I should be able to do everything I need to from
 * this as a rescuer, from this page". On 2026-12-29, asked whether the site
 * was still a disconnected experience, he was told what still opened the
 * search screen, and answered "make it 100%". The last of it was one quiet
 * line at the foot of the owner's page: "Put an area first, widen the
 * search, see the photo from above". These tests hold where those went,
 * that each is folded and not one more thing in front (his rule: "a
 * cluttered design is a poor design"), and that they are the search's own
 * verbs.
 */
import fs from 'fs';
import path from 'path';
import { areaActs, recordTitle, widerWords } from '@/app/lib/searchDesk';
import { RING } from '@/app/lib/searchCircle';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const PET = 'app/cases/[caseNumber]';
const page = read(`${PET}/CasePageClient.js`);
const steps = read(`${PET}/components/AreaSteps.js`);
const controls = read(`${PET}/components/SearchControls.js`);
const desk = read(`${PET}/components/OwnerDesk.js`);
const hook = read(`${PET}/components/useSearchDesk.js`);
const map = read('app/rescue-forces/[id]/(tabs)/ForceMap.js');
/** The board's own list of what whoever runs a search can do to its ground, read from the file that has it. */
const ZONE_STEER_ACTIONS = JSON.parse(read('app/lib/searchZones.js').match(/export const ZONE_STEER_ACTIONS = (\[[^\]]+\]);/)[1].replace(/'/g, '"'));

const area = (over = {}) => ({ id: 'z1', key: 'side-w', name: 'West side', ring: 1, on: 0, searchCount: 0, again: false, first: false, asked: [], ...over });
const does = (a) => areaActs(a).map((x) => x.do);

describe('steering one area', () => {
  test('ground nobody has searched: helpers can be sent there first, and it can be put down as searched', () => {
    expect(does(area())).toEqual(['first', 'walked']);
  });

  test('sent to first, it can be put back, and the note says what "first" does', () => {
    expect(does(area({ first: true }))).toEqual(['normal', 'walked']);
    expect(areaActs(area({ first: true }))[0].note).toBe('Helpers are sent here first, until it is searched.');
  });

  test('searched ground is asked for again before it is counted again, as the board has it', () => {
    expect(does(area({ searchCount: 2 }))).toEqual(['first', 'again']);
    expect(does(area({ searchCount: 2, again: true }))).toEqual(['first', 'walked']);
  });

  test('with someone on it, only the order changes: they say themselves when it is searched', () => {
    expect(does(area({ on: 1 }))).toEqual(['first']);
    expect(does(area({ on: 1, first: true }))).toEqual(['normal']);
  });

  test('one person goes to a sighting: with someone on it, going or asked, nobody else is sent', () => {
    const seen = { ring: RING.SEEN, name: 'Where Max was seen' };
    expect(areaActs(area(seen)).map((a) => a.label)).toEqual(['Send the next helpers here first', 'Mark it as checked']);
    expect(does(area({ ...seen, on: 1 }))).toEqual([]);
    expect(does(area({ ...seen, asked: [{ holds: true }] }))).toEqual(['walked']);
    expect(does(area({ ...seen, going: true }))).toEqual(['walked']);
    expect(does(area({ ...seen, asked: [{ holds: false }] }))).toEqual(['first', 'walked']);
  });

  test('each is one of the verbs the search has, and nothing is said of ground being safe or done', () => {
    const all = [area(), area({ first: true }), area({ searchCount: 1 }), area({ ring: RING.SEEN })].flatMap(areaActs);
    for (const act of all) {
      expect(ZONE_STEER_ACTIONS).toContain(act.do);
      expect(`${act.label} ${act.note}`).not.toMatch(/safe|cleared|done|is there|out there/i);
    }
    for (const verb of ['widen', 'againAll']) expect(controls).toContain(`desk.steer('${verb}')`);
    expect(areaActs(null)).toEqual([]);
  });
});

describe('widening the search', () => {
  const circle = { edge: 400, wide: 800, widened: false };
  test('says how far, that it is not part of the search yet, and that it stays wide, before it is pressed', () => {
    const us = widerWords(circle, 'Max', 'America/Chicago');
    expect(us.label).toBe('Widen to half a mile');
    expect(us.line).toBe('8 more areas, out to half a mile from where Max was lost. They are not part of the search yet, and a search that is widened stays wide.');
    expect(widerWords(circle, 'Max', 'Europe/Paris').label).toBe('Widen to 800 m');
  });
  test('is offered once', () => {
    expect(widerWords({ ...circle, widened: true }, 'Max')).toBeNull();
    expect(widerWords({ edge: 400, wide: 400 }, 'Max')).toBeNull();
    expect(widerWords(null, 'Max')).toBeNull();
    // Nothing in the search takes the ring out again, which is what the line says.
    expect(ZONE_STEER_ACTIONS.filter((a) => /narrow|unwiden|shrink/i.test(a))).toEqual([]);
  });
});

describe('where they are on the page', () => {
  test('in an area\'s card, folded, for whoever runs the search and nobody else', () => {
    expect(page).toMatch(/desk=\{ownSearch \? desk : null\}/);
    expect(steps).toMatch(/\{desk && areaActs\(area\)\.length > 0 && \(\s*<Fold label="Send helpers here, or mark it searched" t=\{t\}>\s*<AreaControls area=\{area\} desk=\{desk\} t=\{t\} \/>/);
    // The record of the area, which a search manager reads before the next move: when, who, how long, how much of it.
    expect(steps).toMatch(/const record = desk \? areaRecord\(area, desk\.seen\?\.timeZone\) : \[\];/);
    expect(recordTitle(1)).toBe('The search of this area');
    expect(recordTitle(3)).toBe('The last 3 searches of this area');
    expect(steps).toContain('A search counts for less as the hours pass, and for nothing after a day.');
    // They stand under the slide: taking the area is still the card's one main action.
    expect(steps.indexOf('onDone={flow.take}')).toBeLessThan(steps.indexOf('<AreaControls'));
  });

  test('the ring, and another look at all of it, are under the list of areas; what the sightings show is over what happened', () => {
    expect(page).toMatch(/<Fold label="The search, area by area"[^>]*>\s*\{searchCard\}\s*<Wider flow=\{flow\} desk=\{desk\} name=\{name\} species=\{c\.petSpecies\} \/>\s*<\/Fold>/);
    const happened = page.slice(page.indexOf('<Fold label="What happened"'), page.indexOf('<Fold label="How people can help"'));
    expect(happened.indexOf('<Shows ')).toBeGreaterThan(-1);
    expect(happened.indexOf('<Shows ')).toBeLessThan(happened.indexOf('{activity}'));
    // A finding from a study is said with its source.
    expect(controls).toMatch(/\{study\.line\}\{' '\}\s*<a href=\{study\.url\}/);
  });

  test('the site\'s advice for the pet is in the plan, under the line that says whose it is', () => {
    expect(desk).toMatch(/\{advice\?\.steps\.length > 0 && \(\s*<details/);
    expect(desk).toMatch(/\{advice\.source\}/);
    expect(desk).toMatch(/now=\{now\} advice=\{siteAdvice\} \/> : null;/);
  });

  test('no filled button among them, and nothing yellow', () => {
    expect(controls).not.toMatch(/flash|bg-yellow|bg-teal|bg-midnight-9|<Slide|<Lit/);
  });
});

describe('the photo from above', () => {
  test('is a button on the map for whoever runs the search, an icon alone on a phone', () => {
    const button = page.slice(page.indexOf('const fromAbove = ownSearch && ('), page.indexOf('  const over = (', page.indexOf('const fromAbove = ownSearch && (')));
    expect(button).toMatch(/aria-label="The photo from above"/);
    expect(button).toMatch(/aria-pressed=\{aerial === c\.id\}/);
    expect(button).toMatch(/<span className="hidden lg:inline">/);
    // On the page's map and on the search view's.
    expect(page.match(/\{fromAbove\}/g)).toHaveLength(2);
  });

  test('the same map takes the photo and gives it back, from the shared tiles, with their credit', () => {
    expect(page).toMatch(/aerial: aerial === c\.id,/);
    expect(map).toMatch(/L\.tileLayer\(SATELLITE_URL, \{ maxZoom: TILE_MAX_ZOOM, attribution: SATELLITE_ATTRIBUTION, zIndex: 2 \}\)/);
    expect(map).toMatch(/layers\.forEach\(\(layer\) => layer\.remove\(\)\);/);
    // The words on the ground are read over a dark photo too.
    expect(read('app/rescue-forces/[id]/(tabs)/force.css')).toMatch(/\.force-map\.is-aerial \.rf-ground-label\.is-area \{\s*color: #ffffff;/);
  });
});

describe('they are the search\'s own', () => {
  test('one route, which decides for itself who may, and the map is read again after', () => {
    expect(hook).toMatch(/call\(`\$\{url\}\/board`, json\('PATCH', \{ unit: 'area', action, \.\.\.\(area \? \{ id: area\.id \} : \{\}\) \}\)\)/);
    expect(hook).toMatch(/await board\.current\?\.\(\);\s*await ground\.current\?\.\(\);/);
    expect(page).toMatch(/onGround: loadRoom \}\);/);
    expect(read('app/api/mission/[missionId]/board/route.js')).toMatch(/if \(steering && !searcher\.leads\) return NextResponse\.json\(/);
    // Why it was refused, in this page's words: nobody is said to be out there.
    expect(hook).toContain("SOMEONE_ON_IT: 'Someone has that area now. They say so when they have searched it.',");
  });
});
