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
 * gone, and this file keeps them gone. The screen of 2026-12-22 was deleted
 * on 2026-12-23; what the new screen does with a pick is asserted where it
 * is built.
 */
// The job picker reads rows through these, which this file never calls.
jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: {} }));
jest.mock('@/app/lib/forceNeeds', () => ({ __esModule: true, listNeeds: jest.fn() }));
jest.mock('@/app/lib/petRoom', () => ({ __esModule: true, nextParty: jest.fn() }));
jest.mock('@/app/lib/searchZones', () => ({ __esModule: true, openAreas: jest.fn() }));

import fs from 'fs';
import path from 'path';
import { rankJobs } from '@/app/lib/jobs';
import { briefFor } from '@/app/lib/brief';
import { SAFETY_RULES, searchTraining } from '@/app/lib/safetyRules';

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
    for (const file of files.filter((f) => f.startsWith('app/mission-control/'))) {
      const said = code(read(file));
      expect({ file, bad: said.match(/Take care in this area|is a main road|rail line (runs|crosses)|Stay well back from|Keep away from the (water|road|tracks)/) }).toEqual({ file, bad: null });
    }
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
