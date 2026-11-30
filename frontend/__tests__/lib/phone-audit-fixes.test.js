/**
 * What a deep check of the phone release (#439) found, held fixed.
 *
 * The report form stopped asking size, other colors, health and the reward
 * before posting (2026-11-17), so most reports now carry a MEDIUM placeholder
 * size, have the other colors added later, and are redrawn after the
 * answers. These are the places that did not follow.
 */
const fs = require('fs');
const path = require('path');

jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: {} }));

const { caseSize, caseDescription } = require('@/app/lib/caseLabels');
const { colorWithOthers } = require('@/app/lib/caseDetails');
const { sectionFor } = require('@/app/lib/adviceFor');
const { drawRoom, holdingDrawSlot, resetOpenRedraw, OPEN_REDRAW_REST_MS } = require('@/app/lib/cascade/redrawOnOpen');

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

describe("the pet's page does not print a size it was never told", () => {
  test('the MEDIUM placeholder is not a size', () => {
    expect(caseSize({ petSize: 'MEDIUM', details: { sizeUnknown: true } })).toBe('');
    expect(caseSize({ petSize: 'LARGE', details: { size: 'LARGE', sizeUnknown: false } })).toBe('Large');
    expect(caseSize({ petSize: 'MEDIUM' })).toBe('Medium');
  });

  test('the public page data sends no size for the placeholder', () => {
    expect(read('app/api/public/missions/[caseNumber]/route.js')).toMatch(/petSize: knownSize\(missionData\) \|\| null/);
  });
});

describe('adding the other colors keeps the page and the color line right', () => {
  test("the form's own description line stays hidden after the color line grows", () => {
    const c = { petDescription: 'Brown Dog', petSpecies: 'DOG', petColor: 'Brown, White' };
    expect(caseDescription(c)).toBe('');
    expect(caseDescription({ ...c, petDescription: 'Indoor cat. Brown Dog' })).toBe('Indoor cat.');
  });

  test('colors on the line from before the question are never dropped by an answer', () => {
    // A saved pet posted as "Brown, White, Tan", never asked: picking Black adds to it.
    expect(colorWithOthers('Brown, White, Tan', ['Black'], [])).toBe('Brown, White, Tan, Black');
    expect(colorWithOthers('Brown, White', ['NONE'], [])).toBe('Brown, White');
    // A later answer replaces only what the last answer put there.
    expect(colorWithOthers('Brown, White, Tan, Black', ['Gray'], ['Black'])).toBe('Brown, White, Tan, Gray');
    expect(colorWithOthers('Brown, White', ['NONE'], ['White'])).toBe('Brown');
  });

  test('the edit route passes the last answer', () => {
    expect(read('app/api/missions/[missionId]/route.js')).toMatch(/colorWithOthers\(existing\.petColor, merged\.otherColors, normalizeDetails\(existing\.details \|\| \{\}\)\.otherColors\)/);
  });
});

describe("a cat's advice follows the owner's answer to \"Does it go outside?\"", () => {
  const NOW = Date.UTC(2026, 10, 20, 12);
  const ago = (h) => new Date(NOW - h * 3600000).toISOString();

  test('OUTDOOR gets the outdoor cat, INDOOR the indoor cat, whatever an older description says', () => {
    expect(sectionFor({ petSpecies: 'CAT', indoor: 'OUTDOOR', lastSeenAt: ago(2) }, NOW).scenario).toBe('outdoor_cat_missing');
    expect(sectionFor({ petSpecies: 'CAT', indoor: 'INDOOR', petDescription: 'Outdoor access cat.', lastSeenAt: ago(2) }, NOW).scenario).toBe('indoor_cat_escaped');
    expect(sectionFor({ petSpecies: 'CAT', petDescription: 'Outdoor access cat.', lastSeenAt: ago(2) }, NOW).scenario).toBe('outdoor_cat_missing');
  });

  test('the search picture carries the answer and every advice call passes it', () => {
    expect(read('app/lib/searchPicture.js')).toMatch(/indoor: pet\.details\?\.indoor/);
    for (const file of ['app/mission-control/steps/Owner.js', 'app/mission-control/desktop/Know.js']) {
      const calls = read(file).match(/adviceFor\(\{[^}]*\}/g) || [];
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) expect(call).toMatch(/indoor: picture\.pet\?\.indoor/);
    }
  });
});

describe('the redraw after an owner answers waits its turn (CLAUDE.md: flyers are never redrawn all at once)', () => {
  // The server's memory is read, not assumed: a test worker can be over the limit on its own, so it is pinned here.
  const MB = 1024 * 1024;
  let memory;
  beforeEach(() => {
    resetOpenRedraw();
    memory = jest.spyOn(process, 'memoryUsage').mockReturnValue({ rss: 200 * MB, heapTotal: 0, heapUsed: 0, external: 0, arrayBuffers: 0 });
  });
  afterEach(() => memory.mockRestore());

  test('with too little memory, nothing is drawn', () => {
    memory.mockReturnValue({ rss: 900 * MB, heapTotal: 0, heapUsed: 0, external: 0, arrayBuffers: 0 });
    expect(drawRoom()).toBe('no-room');
  });

  test('one drawing at a time, then a rest', async () => {
    expect(drawRoom()).toBe('go');
    let during;
    await holdingDrawSlot(async () => {
      during = drawRoom();
    });
    expect(during).toBe('busy');
    expect(drawRoom()).toBe('resting');
    expect(drawRoom(Date.now() + OPEN_REDRAW_REST_MS + 1000)).not.toBe('busy');
  });

  test('redrawLater draws only through that slot', () => {
    const src = read('app/lib/cascade/redrawLater.js');
    expect(src).toMatch(/drawRoom\(\)/);
    expect(src).toMatch(/holdingDrawSlot\(\(\) => regenerateCaseAssets\(/);
    expect(src.match(/regenerateCaseAssets\(/g)).toHaveLength(1);
  });
});

describe("the pet's page and the search screen count and show only what is true", () => {
  test('a sighting ruled not the pet stays off the public page, as on the search screen', () => {
    expect(read('app/api/public/missions/[caseNumber]/route.js')).toMatch(/witnessState: \{ not: 'NOT_THE_PET' \}/);
  });

  test("the owner's neighbor count leaves out the alerts sent to the owner", () => {
    expect(read('app/lib/searchPicture.js')).toMatch(/userId: \{ not: pet\.reporterId \}/);
  });
});

describe('the search screen', () => {
  const screen = read('app/mission-control/SearchScreen.js');
  const owner = read('app/mission-control/steps/Owner.js');

  test('an owner out on an area keeps "I searched it" and "I am stopping" when a sighting comes in', () => {
    const line = screen.split('\n').find((l) => l.includes('<OwnerSighting '));
    expect(line).toMatch(/mine=\{mine\} onSearched=\{walked\} onStop=\{stopWalking\}/);
    const card = owner.slice(owner.indexOf('export function OwnerSighting'));
    expect(card).toMatch(/I searched it/);
    expect(card).toMatch(/I am stopping/);
  });

  test("the owner's searched time is the screen's record, and the next step stays after a search", () => {
    expect(screen).toMatch(/doneAt=\{doneAt\}\s*\n\s*onDebrief/);
    expect(owner).not.toMatch(/setDoneAt\(done \? Date\.now\(\)/);
    const doneCard = owner.slice(owner.indexOf('You searched {done'), owner.indexOf('You searched {done') + 900);
    expect(doneCard).toMatch(/<NextStep /);
  });

  test('a helper with no name is not thanked as "A"', () => {
    expect(read('app/mission-control/steps/Helper.js')).toMatch(/given !== 'A helper'/);
  });
});
