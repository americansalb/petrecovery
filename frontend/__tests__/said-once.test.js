/**
 * Founder, 2026-12-29, of the force's page and a pet's as they then stood:
 * "I still see needs, disccusionm cuttered page, lots of overlap seems
 * unfocused, the photo is not centeerd , Sarama is not same as logo seems
 * like another dog".
 *
 * What is needed and the discussion being said once is held by
 * force-today.test.js, beside the tests of the cards that are left. This
 * file holds the rest: Sarama is the logo's own picture on these pages,
 * the pet's photo is shown whole, and the pet's card does not repeat the
 * count the search's card gives.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const TABS = 'app/rescue-forces/[id]/(tabs)';
const PET = 'app/cases/[caseNumber]';

describe('Sarama is the dog in the logo', () => {
  const face = read('app/components/SaramaFace.js');

  test('her picture on these pages is the logo\'s own file', () => {
    expect(face).toMatch(/src="\/brand\/logo-192\.png"/);
    expect(fs.existsSync(path.join(root, 'public/brand/logo-192.png'))).toBe(true);
    // Decoration: the words beside it are hers, so a screen reader is not told of a picture.
    expect(face).toMatch(/alt="" aria-hidden="true"/);
  });

  test('the force\'s page, the pet\'s page and the box to ask her draw no other dog', () => {
    for (const file of [`${TABS}/PetsTab.js`, `${PET}/components/OwnerDesk.js`, `${PET}/CasePageClient.js`, 'app/components/AskSarama.js']) {
      const source = read(file);
      expect(source).not.toMatch(/SaramaPose|mission-control\/components\/Sarama|saramaArt/);
    }
    for (const file of [`${TABS}/PetsTab.js`, `${PET}/components/OwnerDesk.js`, 'app/components/AskSarama.js']) {
      expect(read(file)).toMatch(/import SaramaFace from '@\/app\/components\/SaramaFace';/);
    }
  });
});

describe('a pet\'s photo is shown whole', () => {
  const page = read(`${PET}/CasePageClient.js`);
  const from = page.indexOf('function Photo(');
  const photo = page.slice(from, page.indexOf('\nfunction ', from + 20));

  test('the photo is fitted inside its room, never cut to fill it', () => {
    // On the live page a photo cut to fill the room had lost a dog's head.
    expect(photo).toMatch(/className="relative h-full w-full object-contain"/);
    // What the photo leaves of its room is the same photo out of focus, and is not read out.
    expect(photo).toMatch(/<img src=\{src\} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" \/>/);
    expect(photo.match(/object-cover/g)).toHaveLength(1);
  });

  test('on a laptop\'s short window the photo gives up height, so the slide is on the first screen', () => {
    expect(page).toMatch(/const PHOTO_ROOM = 'h-\[196px\] \[@media\(max-height:800px\)\]:h-\[140px\]';/);
    expect(photo).toMatch(/\$\{short \? 'h-\[132px\]' : PHOTO_ROOM\}/);
    // While the pet loads the room is the same, so nothing jumps when the photo arrives.
    const waiting = page.slice(page.indexOf('function Skeleton('), page.indexOf('function Photo('));
    expect(waiting.match(/\$\{PHOTO_ROOM\}/g)).toHaveLength(2);
  });
});

describe('the pet\'s card does not repeat the search\'s card', () => {
  test('how many areas are taken and searched is said by "The search for Max" alone on a computer', () => {
    const page = read(`${PET}/CasePageClient.js`);
    const card = page.slice(page.indexOf('<Photo c={c} alt={`Photo of ${title}`}'), page.indexOf('<div id={ACTIONS_ID}'));
    expect(card).not.toMatch(/groundWords\(search\)/);
    // The search's own card still says it, and a phone's sheet still has its line.
    expect(page).toMatch(/<Fold label="The search, area by area" note=\{groundWords\(search\) \|\| 'No area has been searched yet'\}>/);
  });
});

describe('beside the map, for someone helping: the search, then one line each', () => {
  const page = read(`${PET}/CasePageClient.js`);

  test('the other ways to help and what happened are folded, on a phone and on a computer', () => {
    // On a laptop the right side was four screens long, with 21 buttons (founder, 2026-12-29: "cuttered page, lots
    // of overlap seems unfocused"). Folded, never taken away: whoever runs the search has had it so since the 28th.
    expect(page).toMatch(/const folded = canSearch && !isOwner;/);
    expect(page).toMatch(/const helpFold = folded \? \(\s*<Fold label="Other ways to help"[^\n]*>\s*\{help\}\s*<\/Fold>\s*\) : \(\s*help\s*\);/);
    expect(page).toMatch(/const happenedFold = folded \? \(\s*<Fold label="What happened" note=\{seenCount\}>\s*\{activity\}\s*<\/Fold>\s*\) : \(\s*activity\s*\);/);
    expect(page.match(/happenedFold\}/g)).toHaveLength(2);
    expect(page.match(/helpFold\}/g)).toHaveLength(2);
    // Under a line that names it the part has no heading of its own, and no second way to the slide's search.
    expect(page.match(/bare=\{ownSearch \|\| folded\}/g)).toHaveLength(2);
  });

  test('a page with no search to run (a found pet, a pet that is home) keeps them open: they are what it is for', () => {
    expect(page).toMatch(/const canSearch = ready && runsOnPetPage\(c\);/);
  });

  test('the line says what someone is waiting on, and that comes first when it opens', () => {
    expect(page).toMatch(/note=\{\[needed \? `\$\{needed\} needed` : '', room\?\.party \? 'A search party' : ''\]\.filter\(Boolean\)\.join\(' · '\) \|\| 'By car, from home, with gear'\}/);
    const help = read(`${PET}/components/HowToHelp.js`);
    const body = help.slice(help.indexOf('  return (\n    // `bare`'));
    expect(body.indexOf('{party && (')).toBeLessThan(body.indexOf('{bare && intake}'));
    expect(body.indexOf('{needs.length > 0 && (\n            <ul')).toBeLessThan(body.indexOf('{bare && intake}'));
  });

  test('"Give me a job" is not a yellow slab', () => {
    const intake = read(`${PET}/components/HelpIntake.js`);
    expect(intake).not.toMatch(/bg-flash-|border-flash-/);
    expect(intake).toMatch(/const PRIMARY =\s*'[^']*bg-midnight-900[^']*text-white/);
  });
});
