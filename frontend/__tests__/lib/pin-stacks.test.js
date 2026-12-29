/**
 * Pets that share a spot are one pin with a count, never pins and circles
 * piled on each other.
 *
 * Founder, 2026-12-27: "the circles, when we have pets overlapping, the
 * circles are extremely confusing ... You have to have a more elegant way
 * to display it", and of the live map with four searches drawn across each
 * other, "thsi is unnaceptable".
 */
import fs from 'fs';
import path from 'path';
import { stackPins, stackKey, stackParts, STACK_REACH } from '@/app/lib/pinStacks';

const at = (id, x, y, rank = 0) => ({ id, x, y, rank });
const read = (file) => fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');

describe('pins that would cover each other', () => {
  test('pets on one spot are one stack, and pets apart stay apart', () => {
    const stacks = stackPins([at('a', 100, 100), at('b', 104, 98), at('c', 100, 100), at('far', 400, 300)]);
    expect(stacks.map((s) => s.ids)).toEqual([['a', 'b', 'c'], ['far']]);
  });

  test('two pins just clear of each other are two pins', () => {
    expect(stackPins([at('a', 0, 0), at('b', STACK_REACH, 0)])).toHaveLength(2);
    expect(stackPins([at('a', 0, 0), at('b', STACK_REACH - 1, 0)])).toHaveLength(1);
  });

  test('the pet whose page is open leads its stack, then lost pets', () => {
    const stacks = stackPins([at('home', 10, 10, 2000), at('lost', 12, 10, 1), at('open', 11, 11, -1)]);
    expect(stacks).toHaveLength(1);
    expect(stacks[0].ids).toEqual(['open', 'lost', 'home']);
    // The stack stands where the pet that leads it is.
    expect(stacks[0]).toMatchObject({ x: 11, y: 11 });
  });

  test('the same pets make the same stacks whatever order they come in', () => {
    const pets = [at('a', 0, 0, 1), at('b', 5, 5, 1), at('c', 300, 0, 0), at('d', 302, 3, 2), at('e', 600, 600, 1)];
    const key = stackKey(stackPins(pets));
    expect(stackKey(stackPins([...pets].reverse()))).toBe(key);
    expect(stackKey(stackPins([pets[2], pets[4], pets[0], pets[3], pets[1]]))).toBe(key);
    expect(key).toBe('c+d|a+b|e');
  });

  test('zoomed in, a stack comes apart: the same pets, further apart on the screen', () => {
    const far = [at('a', 100, 100), at('b', 110, 100), at('c', 118, 104)];
    expect(stackPins(far)).toHaveLength(1);
    // Eight times closer in, every distance is eight times as long.
    expect(stackPins(far.map((p) => ({ ...p, x: p.x * 8, y: p.y * 8 })))).toHaveLength(3);
  });

  test('no pets, no stacks', () => {
    expect(stackPins([])).toEqual([]);
    expect(stackKey([])).toBe('');
  });
});

describe('the map draws it that way', () => {
  const map = read('app/rescue-forces/[id]/(tabs)/ForceMap.js');
  const css = read('app/rescue-forces/[id]/(tabs)/force.css');

  test('pins are gathered for the zoom the map is at, and again when the zoom changes what overlaps', () => {
    expect(map).toMatch(/import \{ stackPins, stackKey, stackParts \} from '@\/app\/lib\/pinStacks';/);
    expect(map).toMatch(/const stacks = stacksNow\(\);\s*builtRef\.current = stackKey\(stacks\);/);
    expect(map).toMatch(/return stackPins\(points\);/);
    expect(map).toMatch(/if \(stackKey\(stacksNow\(\)\) !== builtRef\.current\) setRestack\(\(n\) => n \+ 1\);/);
  });

  test('a stack is one pin with its count, and a tap lists the pets, each opening in place', () => {
    expect(map).toMatch(/function stackFor\(members\)/);
    expect(map).toMatch(/node\('span', 'force-pet-count', String\(members\.length\)\)/);
    expect(map).toMatch(/marker\.bindPopup\(listFor\(members, /);
    expect(css).toMatch(/\.force-pet-count\s*\{/);
    expect(css).toMatch(/\.rf-stack-row\s*\{/);
    // A row is a link to the pet's page that opens it in place on a plain click.
    // An animal someone saw and nobody has (`url`) is a page of its own (seen-animals.test.js).
    expect(map).toMatch(/const hrefOf = \(pet\) => pet\.url \|\| `\/cases\/\$\{encodeURIComponent\(pet\.caseNumber\)\}`;/);
    expect(map).toMatch(/row\.href = hrefOf\(m\);/);
    expect(map).toMatch(/const openPin = \(p\) => \(p\.url \? urlRef\.current\?\.\(p\.url\) : openRef\.current\(p\.caseNumber\)\);/);
  });

  test('one search is drawn at a time: the open pet\'s, or the pet the card is about', () => {
    expect(map).toMatch(/const one = pet\?\.near \? pet\.id : selected;/);
    expect(map).toMatch(/const drawn = ground\.searches\.filter\(\(search\) => search\.caseId === one\);/);
    expect(map).not.toMatch(/ground\.searches\.forEach\(\(search\) => groundFor/);
  });

  test('where the pet was seen stands over other pets\' pins', () => {
    expect(map).toMatch(/html: wrap, iconSize: \[0, 0\] \}\), interactive: false, keyboard: false, zIndexOffset: LABEL_RISE \}\)/);
  });
});

/**
 * A stack is wider than a pin, and the words on a search's ground keep clear of a pin. On the live page of
 * 2026-12-27 a phone's "Not searched yet" ran under the pets behind the open pet's pin ("lot searched yet").
 * Where the words need that room the pets behind are put away and the count stays. That the words then stand
 * clear at every size is held by __tests__/lib/ground-labels.test.js.
 */
describe('what a stack takes up beside its pin', () => {
  const map = read('app/rescue-forces/[id]/(tabs)/ForceMap.js');
  const css = read('app/rescue-forces/[id]/(tabs)/force.css');
  const pin = { x: 100, y: 100 };

  test('the pets behind show to the east, nine pixels each, and the count sits on the corner past them', () => {
    expect(stackParts(pin, { behind: 2, countWide: 22 })).toEqual([
      { x1: 88, x2: 139, y1: 79, y2: 121 },
      { x1: 125, x2: 147, y1: 71, y2: 93 },
    ]);
    expect(stackParts(pin, { behind: 1, countWide: 22 })).toEqual([
      { x1: 88, x2: 130, y1: 79, y2: 121 },
      { x1: 116, x2: 138, y1: 71, y2: 93 },
    ]);
    // A count of two digits is wider, and one not measured yet is the least it can be.
    expect(stackParts(pin, { behind: 2, countWide: 30 })[1]).toEqual({ x1: 125, x2: 155, y1: 71, y2: 93 });
    expect(stackParts(pin, { behind: 2, countWide: 0 })[1]).toEqual({ x1: 125, x2: 147, y1: 71, y2: 93 });
    expect(stackParts(pin, { behind: 2 })[1]).toEqual({ x1: 125, x2: 147, y1: 71, y2: 93 });
  });

  test('folded, it is the pin and its count, which keeps to the pin however many digits it has', () => {
    expect(stackParts(pin, { behind: 2, countWide: 22, folded: true })).toEqual([{ x1: 107, x2: 129, y1: 71, y2: 93 }]);
    expect(stackParts(pin, { behind: 1, countWide: 30, folded: true })).toEqual([{ x1: 99, x2: 129, y1: 71, y2: 93 }]);
    // Nothing of a folded stack is further from the middle of the pin than the words keep (32 px east, 32 px north).
    for (const countWide of [22, 30, 38]) {
      const [count] = stackParts({ x: 0, y: 0 }, { behind: 2, countWide, folded: true });
      expect(count.x2).toBeLessThan(32);
      expect(count.y1).toBeGreaterThan(-32);
    }
  });

  test('those are the sizes the stylesheet draws', () => {
    const rule = (selector) => {
      const from = css.indexOf(`\n${selector} {`);
      expect(from).toBeGreaterThan(-1);
      return css.slice(from, css.indexOf('}', from));
    };
    const behind = rule('.force-pet-wrap.is-stack .force-pet-behind');
    expect(behind).toMatch(/top: 0;\s*left: calc\(var\(--i\) \* 9px\);\s*width: 42px;\s*height: 42px;/);
    const count = rule('.force-pet-wrap .force-pet-count');
    expect(count).toMatch(/top: -8px;\s*left: calc\(28px \+ var\(--behind, 1\) \* 9px\);\s*min-width: 22px;\s*height: 22px;/);
    expect(rule('.force-pet-wrap.is-stack.is-folded .force-pet-behind')).toMatch(/display: none;/);
    expect(rule('.force-pet-wrap.is-stack.is-folded .force-pet-count')).toMatch(/left: auto;\s*right: -8px;/);
    // The map shows two pets behind at most, and says how many it showed.
    expect(map).toMatch(/const behind = members\.slice\(1, 3\);/);
    expect(map).toMatch(/marker\.rfStack = many \? \{ wrap, behind: wrap\.querySelectorAll\('\.force-pet-behind'\)\.length, count: wrap\.querySelector\('\.force-pet-count'\) \} : null;/);
  });

  test('the pin of the pet whose search is drawn folds where the words on its ground need the room, and no other', () => {
    // The words as they were placed are kept, and whose ground it is.
    expect(map).toMatch(/group\.rfWords = wordBoxes\(sized, spots\);/);
    expect(map).toMatch(/group\.rfOne = one;/);
    // Only the pin in the middle of a ground that is on the map, measured as it is drawn.
    expect(map).toMatch(/const drawn = group && map\.hasLayer\(group\) \? markers\.get\(group\.rfOne\) \|\| null : null;/);
    expect(map).toMatch(/const parts = marker === drawn \? stackParts\(map\.project\(marker\.getLatLng\(\)\), \{ behind: stack\.behind, countWide: stack\.count\.offsetWidth \}\) : null;/);
    expect(map).toMatch(/stack\.wrap\.classList\.toggle\('is-folded', Boolean\(parts\) && wordsAcross\(group\.rfWords \|\| \[\], parts\)\);/);
    // Asked again at every zoom, after the words are placed, and when the pins are made again.
    expect(map).toMatch(/if \(close\) placeLabels\(map, layer\);\s*\}\s*foldStacks\(map, layer, markersRef\.current\);/);
    expect(map).toMatch(/markersRef\.current = markers;\s*\/\/[^\n]*\n\s*foldStacks\(map, groundRef\.current, markers\);/);
  });
});
