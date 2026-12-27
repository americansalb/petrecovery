/**
 * Where the names of the forces around go on a force's map
 * (app/lib/nearNames.js). A neighbour's ground is often off the screen or
 * under a panel, so its name keeps to the room the panels leave, on the
 * side its force is on, and two names never lie over each other.
 */

import { lostWords, placeNames } from '@/app/lib/nearNames';

const BOX = { l: 400, t: 100, r: 1000, b: 700 };
const MID = { x: 700, y: 400 };
const name = (x, y, w = 200, h = 40) => ({ x, y, w, h });
const inside = (p, item) => p.x - item.w / 2 >= BOX.l - 1 && p.x + item.w / 2 <= BOX.r + 1 && p.y - item.h / 2 >= BOX.t - 1 && p.y + item.h / 2 <= BOX.b + 1;
const apart = (a, ia, b, ib) => Math.abs(a.x - b.x) >= (ia.w + ib.w) / 2 || Math.abs(a.y - b.y) >= (ia.h + ib.h) / 2;

describe('what a name says', () => {
  test('how many lost pets the force is looking for', () => {
    expect(lostWords(3)).toBe('3 lost');
    expect(lostWords(1)).toBe('1 lost');
    expect(lostWords(0)).toBe('No pets lost');
    expect(lostWords(undefined)).toBe('No pets lost');
  });
});

describe('where a name goes', () => {
  test('a force on the screen is named where it is', () => {
    expect(placeNames([name(620, 300)], BOX, MID)).toEqual([{ x: 620, y: 300 }]);
  });

  test('a force off the screen is named at the edge of the room, on the way to it', () => {
    const [north] = placeNames([name(700, -900)], BOX, MID);
    expect(north).toEqual({ x: 700, y: 120 });
    const [east] = placeNames([name(4000, 400)], BOX, MID);
    expect(east).toEqual({ x: 900, y: 400 });
    // Up and to the right: on the top edge, to the right of the middle.
    const [northEast] = placeNames([name(1300, -800)], BOX, MID);
    expect(northEast.y).toBe(120);
    expect(northEast.x).toBeGreaterThan(700);
    expect(northEast.x).toBeLessThanOrEqual(900);
  });

  test('two forces the same way are named side by side, never one over the other', () => {
    const items = [name(700, -900, 120), name(720, -900, 120)];
    const [a, b] = placeNames(items, BOX, MID);
    expect(a.y).toBe(120);
    expect(b.y).toBe(120);
    expect(apart(a, items[0], b, items[1])).toBe(true);
    expect(inside(b, items[1])).toBe(true);
  });

  test('a full edge sends the next name a row further in, and all of them stay in the room', () => {
    // Each of these is too wide to stand beside another in this room.
    const items = [name(650, -900, 260), name(700, -900, 260), name(750, -900, 260)];
    const spots = placeNames(items, BOX, MID);
    expect(spots.every(Boolean)).toBe(true);
    expect(spots.map((p) => p.y)).toEqual([120, 166, 212]);
    spots.forEach((p, i) => {
      expect(inside(p, items[i])).toBe(true);
      spots.forEach((q, j) => {
        if (i < j) expect(apart(p, items[i], q, items[j])).toBe(true);
      });
    });
    // Three rows in from an edge is as far as names go: a fourth that way is left out, and nothing moves for it.
    const more = placeNames([...items, name(700, -950, 260)], BOX, MID);
    expect(more.slice(0, 3)).toEqual(spots);
    expect(more[3]).toBeNull();
  });

  test('names at a side move up or down, and one with no room at all is left out', () => {
    const items = [name(4000, 400), name(4000, 410), name(4000, 390)];
    const spots = placeNames(items, BOX, MID);
    expect(spots.every(Boolean)).toBe(true);
    expect(spots.every((p) => p.x === 900)).toBe(true);
    expect(new Set(spots.map((p) => p.y)).size).toBe(3);

    const tight = { l: 0, t: 0, r: 210, b: 44 };
    const crowd = [name(100, -50), name(110, -50), name(90, -50)];
    const got = placeNames(crowd, tight, { x: 105, y: 22 });
    expect(got[0]).not.toBeNull();
    expect(got.slice(1)).toEqual([null, null]);
    // No room for even one name: none is placed.
    expect(placeNames([name(0, 0)], { l: 0, t: 0, r: 100, b: 20 }, { x: 50, y: 10 })).toEqual([null]);
  });

  test('a force whose middle is on our own ground is named at the edge, never across the middle of our map', () => {
    // Seen on the live page, 2026-12-27: a second force for the same town was named over our own pets.
    const ours = { l: 450, t: 200, r: 950, b: 600 };
    // To the right of our middle, inside our area: out to the right edge, level with it.
    expect(placeNames([name(800, 400)], BOX, MID, ours)).toEqual([{ x: 900, y: 400 }]);
    // Up and to the left: out along that line to the edge it meets first.
    const [upLeft] = placeNames([name(600, 300)], BOX, MID, ours);
    expect(upLeft.x).toBe(500);
    expect(upLeft.y).toBeCloseTo(200);
    // The same middle as ours has no direction to go in: the foot of the room.
    expect(placeNames([name(700, 400)], BOX, MID, ours)).toEqual([{ x: 700, y: 680 }]);
    expect(placeNames([name(701, 399)], BOX, MID, ours)).toEqual([{ x: 700, y: 680 }]);
    // On the screen and off our ground, a force is still named where it is.
    expect(placeNames([name(520, 150)], BOX, MID, ours)).toEqual([{ x: 520, y: 150 }]);
    // And with no box for our area, nothing changes.
    expect(placeNames([name(800, 400)], BOX, MID)).toEqual([{ x: 800, y: 400 }]);
  });

  test('our own area off to one side still gives every name a place in the room', () => {
    const spots = placeNames([name(-500, 400), name(700, 3000)], BOX, { x: -2000, y: 400 });
    spots.forEach((p) => expect(p).not.toBeNull());
    expect(spots[0].x).toBe(500);
    expect(spots[1].y).toBe(680);
  });
});
