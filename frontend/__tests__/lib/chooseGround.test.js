/**
 * Nobody is given an area of a search. A helper sees every area with when
 * it was last searched and picks their own, and the site names no road,
 * rail line or water in any of them.
 *
 * Founder, 2026-12-22: "Instead of assigning the area to people, we should
 * just simply show them what has not been searched and let them pick what
 * they're going to search. It should be their choice. Because, us telling
 * them stay off roadways and shit, we can't do that, reliably. We can't
 * tell them all the obstacles they need to avoid. They need to look at the
 * map, and they need to know to be safe after making their decision."
 *
 * Until that day the search handed the top-ranked area to whoever asked,
 * and a card named what OpenStreetMap showed in it with what to do about
 * each (app/lib/searchHazards.js, founder rule of 2026-11-12). Both are
 * gone, and this file keeps them gone. What the taps do on the real screen
 * is in __tests__/search-screen-live.test.js ("nobody is given an area").
 */
// The job picker reads rows through these, which this file never calls.
jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: {} }));
jest.mock('@/app/lib/forceNeeds', () => ({ __esModule: true, listNeeds: jest.fn() }));
jest.mock('@/app/lib/petRoom', () => ({ __esModule: true, nextParty: jest.fn() }));
jest.mock('@/app/lib/searchZones', () => ({ __esModule: true, openAreas: jest.fn() }));

import fs from 'fs';
import path from 'path';
import { OWN_DECISION, chooseState, areasToChoose, areaFacts, quietGround } from '@/app/mission-control/lib/ground';
import { rankJobs } from '@/app/lib/jobs';
import { briefFor } from '@/app/lib/brief';
import { SAFETY_RULES, searchTraining } from '@/app/lib/safetyRules';
import { SARAMA } from '@/app/mission-control/lib/sarama';

const FRONTEND = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(FRONTEND, file), 'utf8');
/** Source with its comments taken out, so a rule written in a comment is not read as a breach of it. */
const code = (source) => source.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(full);
    return /\.(js|jsx)$/.test(entry.name) ? [full] : [];
  });
}
const rel = (file) => path.relative(FRONTEND, file).split(path.sep).join('/');

const NOW = new Date('2026-12-22T20:00:00Z').getTime();
const ago = (minutes) => new Date(NOW - minutes * 60000).toISOString();
const area = (key, over = {}) => ({
  id: `z-${key}`, key, ring: key === 'middle' ? 0 : 1, name: key === 'middle' ? 'The middle' : `${key[0].toUpperCase()}${key.slice(1)} side`,
  reach: `150 m to 400 m ${key} of where Max was lost`, landmarks: ['Elm St', 'Oak Ave'], center: { lat: 30.31, lng: -97.74 },
  minutes: 45, priority: 6, status: 'UNSEARCHED', on: 0, coming: 0, searchCount: 0, searchedAt: null, mine: false, full: false, first: false, ...over,
});
const searched = (minutes, over = {}) => ({ status: 'SEARCHED', searchCount: 1, searchedAt: ago(minutes), ...over });

describe('the list a helper picks from', () => {
  test('every area they can take is in it, each with who is on it or when it was last searched', () => {
    const rows = areasToChoose([area('north'), area('south', searched(125)), area('east', { status: 'IN_PROGRESS', on: 1 }), area('west', { status: 'IN_PROGRESS', on: 3 })], { now: NOW });
    expect(rows.map((r) => r.id).sort()).toEqual(['z-east', 'z-north', 'z-south', 'z-west']);
    const by = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(by['z-north']).toMatchObject({ name: 'North side', state: 'Not searched yet', searched: false, minutes: 45 });
    expect(by['z-south']).toMatchObject({ state: 'Searched 2 h ago', searched: true });
    expect(by['z-east'].state).toBe('1 person is searching it now');
    expect(by['z-west'].state).toBe('3 people are searching it now');
    // Where it is, by the streets round it: said once a row is picked.
    expect(by['z-north'].where).toMatch(/north of where Max was lost/);
  });

  test('a search is never said bare: it has its age, and one put up for another look says so', () => {
    expect(chooseState(area('south', searched(30)), NOW)).toBe('Searched 30 min ago');
    expect(chooseState(area('south', searched(60 * 30)), NOW)).toBe('Searched yesterday');
    expect(chooseState(area('south', searched(60 * 5, { status: 'NEEDS_REVISIT' })), NOW)).toBe('Searched 5 h ago, down for another look');
    // "I searched it" seconds after taking a 45 minute area, or part of it covered: the row says so, because the
    // line above the list does not count such a search and the two must not disagree.
    const quick = (minutes, covered = null) => ({ history: [{ at: ago(1), marked: false, minutes, covered }] });
    expect(chooseState(area('south', { ...searched(1), ...quick(0.2) }), NOW)).toBe('Searched just now, for under a minute');
    expect(chooseState(area('south', { ...searched(1), ...quick(4) }), NOW)).toBe('Searched just now, for 4 minutes');
    expect(chooseState(area('south', { ...searched(1), ...quick(40, 'PART') }), NOW)).toBe('Searched just now, part of it');
    expect(chooseState(area('south', { ...searched(1), ...quick(40, 'ALL') }), NOW)).toBe('Searched just now');
    // Searched at a time nobody kept: how often, which is all that is known.
    expect(chooseState(area('south', { status: 'SEARCHED', searchCount: 2 }), NOW)).toBe('Searched twice');
    expect(chooseState(area('seen', { ring: 3 }), NOW)).toBe('Nobody has gone there yet');
    expect(chooseState(null, NOW)).toBe('');
  });

  test('what has not been searched comes before what has, and the owner\'s "first" before both', () => {
    const rows = areasToChoose([area('south', searched(600)), area('north'), area('east', searched(60)), area('west', { first: true, priority: 11 })], { now: NOW });
    expect(rows.map((r) => r.id)).toEqual(['z-west', 'z-north', 'z-south', 'z-east']);
    // The owner's steer is marked as theirs. It is still one row among the rest.
    expect(rows.map((r) => r.first)).toEqual([true, false, false, false]);
  });

  test('the area they are on, and a sighting\'s circle that has its one person, are not offered', () => {
    const rows = areasToChoose([area('north', { mine: true, status: 'IN_PROGRESS', on: 1 }), area('seen', { ring: 3, full: true }), area('south')], { now: NOW });
    expect(rows.map((r) => r.id)).toEqual(['z-south']);
  });

  test('no row is marked as the one to take: a row has nothing that picks it', () => {
    for (const row of areasToChoose([area('north'), area('south')], { now: NOW })) {
      // `tile` and `strength` say how the row's square is drawn, the way the map draws the area: what has happened
      // on it, never which one to take.
      expect(Object.keys(row).sort()).toEqual(['first', 'id', 'minutes', 'name', 'searched', 'state', 'strength', 'tile', 'where']);
      expect(row.tile).toBe('open');
    }
  });
});

describe('the screen takes ground only for an area the person picked', () => {
  const shell = code(read('app/mission-control/SearchScreen.js'));
  const helper = read('app/mission-control/steps/Helper.js');
  const take = shell.slice(shell.indexOf('async function takeStreet('), shell.indexOf('function startWalk() {'));

  test('with no area picked, asking for ground opens the list and claims nothing', () => {
    expect(take).toMatch(/async function takeStreet\(exceptId = null, chosen = null\) \{\s*if \(busy \|\| desk\) return \{ error: '' \};\s*if \(ground && !chosen\) return openChoose\(\);/);
    const open = shell.slice(shell.indexOf('function openChoose() {'), shell.indexOf('const pickOnMap'));
    // Nothing is picked when the list opens, unless this person tapped an area on the map to get here: then that
    // one is, as if they had tapped its row. It is theirs alone to set (tapArea), and a tap takes nothing.
    expect(open).toMatch(/const from = wanted\.current;\s*wanted\.current = null;/);
    expect(open).toMatch(/setChosenId\(from && items\.some\(\(i\) => i\.id === from && !i\.mine && !i\.full\) \? from : null\);\s*go\('choose'\);/);
    expect(open).not.toMatch(/search\.act|claim/);
    expect(shell.match(/wanted\.current = [^n]/g)).toEqual(['wanted.current = i']);
    const tap = shell.slice(shell.indexOf('function tapArea(id) {'), shell.indexOf('const passed = useRef'));
    expect(tap).toMatch(/wanted\.current = id;\s*saidYes\.current = false;/);
    expect(tap).not.toMatch(/search\.act|claim|takeStreet/);
  });

  test('every way to an area names the one area: the list\'s pick, the owner\'s ask the person said yes to, the owner\'s own middle', () => {
    const calls = [...shell.matchAll(/takeStreet\(([^)]*)\)/g)].map((m) => m[1]).filter((args) => !/^exceptId/.test(args));
    expect(calls.sort()).toEqual(['', 'mineRaw.id', 'null, area', 'null, askedRaw', 'null, items.find((i'].sort());
    // `takeStreet()` with nothing is the door to the list (above). `mineRaw.id` is "Different street", for a
    // search from before it was on areas, and is on the street card alone.
    expect(shell).toMatch(/<Street\b[^\n]*onOther=\{\(\) => takeStreet\(mineRaw\.id\)\}/);
    expect(shell).toMatch(/<Area\b[^\n]*onOther=\{openChoose\}/);
    // The owner's ask is taken only when the person pressed "Start" on it.
    expect(shell).toMatch(/if \(ground && askedRaw && saidYes\.current\) return takeStreet\(null, askedRaw\);/);
    // "They need to look at the map": the area they tap fills the map before they say they will search it.
    expect(shell).toMatch(/const chosenArea = useMemo\(\(\) => \(choosing && chosenId \? items\.find\(\(i\) => i\.id === chosenId\) \|\| null : null\), \[choosing, chosenId, items\]\);/);
    expect(shell).toMatch(/if \(chosenArea\) return \[\.\.\.pointsOf\(chosenArea, unit\), \.\.\.selfNear\(chosenArea\.center\)\];/);
    expect(shell).toMatch(/const fitKey = `\$\{chosenArea \? `pick:\$\{chosenArea\.id\}` : lit \?/);
    expect(shell).toMatch(/saidYes\.current = Boolean\(ground && askedRaw\);/);
    // One area is tried, the one picked: no other is taken in its place when it is refused.
    expect(take).toMatch(/const ranked = chosen \? \[chosen\] : rank\(items, here \|\| position, unit\)/);
  });

  test('the list picks none for them, and its yellow button is there only once they have', () => {
    const card = helper.slice(helper.indexOf('export function Choose('), helper.indexOf('export function Area('));
    expect(card).toMatch(/<Heading>Pick an area to search<\/Heading>/);
    expect(card).toMatch(/role="radiogroup"/);
    expect(card).toMatch(/aria-checked=\{on\}/);
    expect(card).toMatch(/\{picked && \(\s*<Primary onClick=\{\(\) => onSearch\(picked\.id\)\} busy=\{busy\}>\s*I&apos;ll search this area\s*<\/Primary>/);
    // Until then the card says how to pick, above the list, so the buttons under it take less of a small phone.
    expect(card).toMatch(/\{rows\.length > 0 && !picked && <p [^>]*>Tap an area in the list or on the map\.<\/p>\}/);
    expect(card.match(/<Primary\b/g)).toHaveLength(1);
    expect(card).not.toMatch(/rows\[0\]|defaultChecked|suggest|recommend|best area/i);
  });

  test('no card says an area was given, assigned or is theirs before they pick', () => {
    for (const file of ['app/mission-control/steps/Helper.js', 'app/mission-control/steps/Owner.js', 'app/mission-control/SearchScreen.js', 'app/mission-control/lib/sarama.js', 'app/mission-control/lib/ground.js', 'app/mission-control/desktop/Ground.js', 'app/mission-control/desktop/Dial.js', 'app/page.js']) {
      const said = code(read(file));
      expect({ file, bad: said.match(/Give me an area|Different area|is given (one|the one|an area)|given out next|sent here first|are sent to|assigned/) }).toEqual({ file, bad: null });
    }
  });
});

describe('after the pick: one sentence, and it is their decision', () => {
  const helper = read('app/mission-control/steps/Helper.js');

  test('the sentence says to look at the map and whose decision it is, and calls nothing safe', () => {
    expect(OWN_DECISION).toBe('Look at the map before you set out. Where you go and how you get there is your decision, and so is your safety.');
    expect(OWN_DECISION).not.toMatch(/is safe|safe to|no (road|hazard|danger)|clear/i);
  });

  test('it is on the card of the area they picked, and nowhere before the pick', () => {
    const areaCard = helper.slice(helper.indexOf('export function Area('), helper.indexOf('export function Street('));
    expect(areaCard.match(/\{OWN_DECISION\}/g)).toHaveLength(1);
    const before = helper.slice(0, helper.indexOf('export function Area('));
    expect(code(before)).not.toMatch(/\{OWN_DECISION\}/);
  });
});

describe('the site names no road, rail line or water in an area', () => {
  const APP = path.join(FRONTEND, 'app');
  const files = walk(APP).map(rel);

  test('nothing reads them from the map any more', () => {
    expect(fs.existsSync(path.join(FRONTEND, 'app/lib/searchHazards.js'))).toBe(false);
    const users = files.filter((file) => /searchHazards|hazardLines|ensureHazards|hazardsStatus|hazardsFrom|\.hazards\b|hazards:/.test(read(file)));
    expect(users).toEqual([]);
  });

  test('the board sends no list of them, and never waits for one', () => {
    expect(read('app/lib/searchZones.js')).not.toMatch(/hazard/i);
    expect(read('app/api/mission/[missionId]/board/route.js')).not.toMatch(/hazard/i);
  });

  test('no card of the search names one, to a helper or to the person running it', () => {
    const facts = areaFacts(area('east', { hazards: [{ kind: 'road', name: 'Calzada de Tlalpan' }] }), { picture: { pet: { name: 'Max' }, sightings: [] }, circle: null, now: NOW }).join(' ');
    expect(facts).not.toMatch(/Tlalpan|main road|rail|water|Take care/i);
    // And never "the map shows nothing here", which reads as "this ground is clear".
    expect(facts).not.toMatch(/map shows (no|nothing)|no main road|nothing on the map/i);
    for (const file of files.filter((f) => f.startsWith('app/mission-control/'))) {
      const said = code(read(file));
      expect({ file, bad: said.match(/Take care in this area|is a main road|rail line (runs|crosses)|Stay well back from|Keep away from the (water|road|tracks)/) }).toEqual({ file, bad: null });
    }
  });

  test('the desk says which area helpers see first, never who is sent where', () => {
    // The key of the desk's map, for ground. (The street board of an older search keeps its own words.)
    const desk = read('app/mission-control/desktop/Command.js');
    expect(desk).toMatch(/\['edge', look\.ink, 'First in the list'\],/);
    expect(desk.match(/'Given out next'/g)).toHaveLength(1);
    expect(desk).toMatch(/\['thick', look\.ink, 'Given out next'\],/);
    expect(quietGround({ areas: [area('north')], people: [] })).toBe('Nobody is out right now. The north side is first in the list helpers pick from.');
    expect(SARAMA.nextArea('the west side')).toBe('When a neighbor offers to search, the west side is first in the list they pick from.');
  });
});

describe('the pet\'s page hands out no area either', () => {
  const block = (key, over = {}) => ({ id: `zone-${key}`, unit: 'area', label: `${key[0].toUpperCase()}${key.slice(1)} side`, status: 'UNSEARCHED', priority: 6, centerLatitude: 30.3148, centerLongitude: -97.7488, minutes: 45, reach: '', landmarks: [], on: 0, coming: 0, searchCount: 0, searchedAt: null, askedOfMe: false, ...over });

  test('"On foot" is a job to pick an area, with none named', () => {
    const [job] = rankJobs({ blocks: [block('north'), block('south', { priority: 10 })], way: 'foot', petName: 'Max' });
    expect(job).toMatchObject({ kind: 'block', unit: 'area', pick: true, id: null, cellIds: [], labels: [], title: 'Pick an area to search' });
    expect(JSON.stringify(job)).not.toMatch(/zone-|north side|south side/i);
  });

  test('taking it opens the list on the search screen and claims nothing', () => {
    const intake = read('app/cases/[caseNumber]/components/HelpIntake.js');
    expect(intake).toMatch(/if \(j\.kind === 'block' && j\.pick\) \{[\s\S]{0,160}?router\.push\(`\$\{missionHref\}&action=walk`\);\s*return;\s*\}\s*if \(j\.kind === 'block'\) \{\s*const claimed = await claimBlocks\(j\);/);
    expect(intake).toMatch(/job\.pick \? 'Show me the areas' :/);
    // And the link opens the list, or the join card first for someone who has not agreed.
    const shell = code(read('app/mission-control/SearchScreen.js'));
    expect(shell).toMatch(/\} else if \(unit === 'area' && !mineRaw\) \{\s*setChosenId\(null\);\s*go\('choose'\);/);
  });
});

describe('what is still said about searching safely, and where', () => {
  const lines = (species, way) => briefFor({ way, pet: { petName: 'Max', petSpecies: species } }).join(' ');

  test('the brief sends people to public ground: the sidewalk or a path, and a yard, shed or garage only after asking', () => {
    for (const species of ['DOG', 'CAT', 'RABBIT']) {
      const said = lines(species, 'foot');
      expect(said).toMatch(/from the sidewalk/);
      expect(said).toMatch(/Ask at the door before you look in a yard, shed or garage\./);
      for (const way of ['foot', 'car', 'gear']) expect(lines(species, way)).not.toMatch(/open garages|in sheds and garages|creek/i);
    }
    expect(lines('DOG', 'car')).toMatch(/pull over before you look at your phone/);
  });

  test('the rules a helper agrees to are general ones, about any road, water or rail line, and name no place', () => {
    const rules = SAFETY_RULES.join(' ');
    expect(rules).toMatch(/Stay out of the road\./);
    expect(rules).toMatch(/never follow an animal into traffic/);
    expect(rules).toMatch(/Stay out of water and drains, off rail lines/);
    expect(rules).toMatch(/phone only when you are standing still/);
    expect(rules).toMatch(/Never enter private property without permission\./);
  });

  test('the training tells them to look at the map of the area they pick, and says nothing about what the site is not', () => {
    const said = searchTraining('Max').map((p) => `${p.title} ${p.text}`).join(' ');
    expect(said).toMatch(/Look at the map of the area you pick before you go\./);
    expect(said).not.toMatch(/the card names|named on the card|not an emergency service|map can leave things out|does not check/);
    expect(said).toMatch(/In an emergency, call your local emergency number/);
  });

  test('the limits are in the waiver, whose text this change did not touch', () => {
    const waiver = require('@/prisma/legal/liability-waiver').LIABILITY_WAIVER_DOC;
    expect(waiver.content).toMatch(/You decide whether to help, where you go, when, how, and for how long\./);
    expect(waiver.content).toMatch(/can be wrong, out of date or incomplete/);
    expect(waiver.content).toMatch(/does not inspect, visit or know the condition of any place/);
  });

  test('the owner advice sends nobody into water, a culvert or a neighbor\'s building', () => {
    const advice = read('app/lib/petAdvice.js');
    expect(advice).not.toMatch(/inside open garages|Check under bridges and in culverts|creek bed, drainage ditch, pond area/);
    expect(advice).toMatch(/Stay out of the water, and do not go into a culvert or a drain\./);
    expect(advice).toMatch(/Ask neighbors to check their own garages and sheds\./);
  });
});
