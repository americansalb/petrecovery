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
import { stackPins, stackKey, STACK_REACH } from '@/app/lib/pinStacks';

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
    expect(map).toMatch(/import \{ stackPins, stackKey \} from '@\/app\/lib\/pinStacks';/);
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
    expect(map).toMatch(/row\.href = `\/cases\/\$\{encodeURIComponent\(m\.caseNumber\)\}`;/);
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
