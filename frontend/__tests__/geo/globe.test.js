/**
 * The globe's arithmetic (app/geo/lib/globe.js). A pin goes where the
 * finger was, the answer goes where the place is, and the two are drawn by
 * the same projection: if it is off, every score on the screen is a lie.
 */
import fs from 'fs';
import path from 'path';
import { arc, between, boundingCap, disc, project, skyFor, skyward, toLngLat, unit, unproject, viewFor, wrapLng } from '@/app/geo/lib/globe';

const view = { lng: 32, lat: 16, r: 180, cx: 195, cy: 300 };
const near = (a, b, digits = 6) => {
  expect(wrapLng(a.lng - b.lng)).toBeCloseTo(0, digits);
  expect(a.lat).toBeCloseTo(b.lat, digits);
};
const angle = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));

test('the place a view looks at is in the middle of it', () => {
  const p = project(view.lng, view.lat, view);
  expect(p.x).toBeCloseTo(view.cx);
  expect(p.y).toBeCloseTo(view.cy);
  expect(p.z).toBeCloseTo(1);
});

test('north is up and east is right', () => {
  expect(project(32, 26, view).y).toBeLessThan(view.cy);
  expect(project(42, 16, view).x).toBeGreaterThan(view.cx);
});

test('a tap gives back the place that is drawn there, all over the near side and over the date line', () => {
  for (const [lng, lat] of [[32, 16], [2.35, 48.86], [77.2, 28.6], [18.4, -33.9], [70, 60]]) {
    const p = project(lng, lat, view);
    near(unproject(p.x, p.y, view), { lng, lat });
  }
  const pacific = { lng: 179, lat: -10, r: 900, cx: 200, cy: 200 };
  const fiji = project(-178, -17.7, pacific);
  near(unproject(fiji.x, fiji.y, pacific), { lng: -178, lat: -17.7 });
});

test('a tap off the edge of the Earth is no place, and the far side is known to be the far side', () => {
  expect(unproject(view.cx + view.r + 1, view.cy, view)).toBeNull();
  expect(project(-148, -16, view).z).toBeLessThan(0);
});

test('places survive the trip to the ball and back', () => {
  for (const [lng, lat] of [[0, 0], [-122.4, 37.8], [179.9, -16], [-179.9, 66]]) near(toLngLat(unit(lng, lat)), { lng, lat });
});

describe('framing the answer', () => {
  const guess = unit(11, 4);
  const cape = [[17, -35], [30, -35], [30, -26], [17, -26]].map(([lng, lat]) => unit(lng, lat));
  const area = { width: 390, height: 300, cx: 195, cy: 210 };

  test('the circle round the guess and the answer holds every point of both', () => {
    const cap = boundingCap([guess, ...cape]);
    const middle = unit(cap.lng, cap.lat);
    for (const p of [guess, ...cape]) expect(angle(middle, p)).toBeLessThanOrEqual(cap.angle + 0.03);
  });

  test('a border with hundreds of points does not pull it away from a guess with one', () => {
    const border = Array.from({ length: 400 }, (_, i) => unit(17 + (i % 20) * 0.1, -35 + i * 0.01));
    const cap = boundingCap([guess, ...border]);
    const middle = unit(cap.lng, cap.lat);
    const far = Math.max(...border.map((p) => angle(middle, p)));
    expect(Math.abs(angle(middle, guess) - far)).toBeLessThan(0.05);
  });

  test('every point is on the screen, in the part no panel covers', () => {
    const cap = boundingCap([guess, ...cape]);
    const seen = viewFor(cap, area, { least: 140, most: 4200, fill: 0.74 });
    for (const [lng, lat] of [[11, 4], [17, -35], [30, -35], [30, -26]]) {
      const p = project(lng, lat, seen);
      expect(p.z).toBeGreaterThan(0);
      expect(Math.abs(p.x - area.cx)).toBeLessThan(area.width / 2);
      expect(Math.abs(p.y - area.cy)).toBeLessThan(area.height / 2);
    }
  });

  test('a near miss goes in close, but never past the closest it can be seen', () => {
    const cap = boundingCap([unit(10.2, 56.15), unit(10.21, 56.16)]);
    expect(viewFor(cap, area, { least: 140, most: 4200 }).r).toBe(4200);
  });

  test('guesses on both sides of the world get the whole globe, and nothing that is not a number', () => {
    const cap = boundingCap([unit(0, 0), unit(180, 0), unit(90, 10), unit(-90, -10)]);
    const seen = viewFor(cap, area, { least: 140, most: 4200 });
    expect(seen.r).toBe(140);
    for (const n of Object.values(seen)) expect(Number.isFinite(n)).toBe(true);
  });

  test('two places exactly opposite do not divide by nothing', () => {
    const cap = boundingCap([unit(20, 30), unit(-160, -30)]);
    for (const n of Object.values(cap)) expect(Number.isFinite(n)).toBe(true);
    for (const p of arc({ lng: 20, lat: 30 }, { lng: -160, lat: -30 })) for (const n of p) expect(Number.isFinite(n)).toBe(true);
  });
});

test('the line starts at the guess, ends at the answer and leaves the ground between them', () => {
  const line = arc({ lng: 10, lat: 50 }, { lng: 100, lat: -5 });
  near(toLngLat(line[0]), { lng: 10, lat: 50 });
  near(toLngLat(line[line.length - 1]), { lng: 100, lat: -5 });
  expect(line[0][3]).toBeCloseTo(1);
  expect(line[32][3]).toBeGreaterThan(1.1);
});

test('a circle on the ground is as wide as it says', () => {
  const middle = unit(18, -33);
  for (const p of disc({ lng: 18, lat: -33, radiusKm: 500 })) expect(angle(middle, p) * 6371).toBeCloseTo(500, 3);
});

test('a flight over the date line goes the short way', () => {
  const half = between({ ...view, lng: 170 }, { ...view, lng: -170 }, 0.5);
  expect(Math.abs(wrapLng(half.lng - 180))).toBeLessThan(1e-9);
});

describe('the sky behind it', () => {
  const file = fs.readFileSync(path.join(process.cwd(), 'public/geo/sky/stars.bin'));
  const stars = Array.from({ length: file.length / 8 }, (_, i) => ({
    at: [0, 2, 4].map((k) => file.readInt16LE(i * 8 + k) / 32767),
    magnitude: file.readUInt8(i * 8 + 7) / 10 - 2,
  }));
  // Where a star is on the screen, for a view of the Earth, from its middle.
  const seen = (star, v) => {
    const { right, up, back } = skyward(v);
    const by = (axis) => star.at[0] * axis[0] + star.at[1] * axis[1] + star.at[2] * axis[2];
    return { x: by(right), y: by(up), z: by(back) };
  };
  // Right ascension and declination in degrees (J2000), as any atlas has them.
  const ATLAS = {
    Sirius: [101.287, -16.716, -1.44],
    Canopus: [95.988, -52.696, -0.62],
    Vega: [279.235, 38.784, 0.03],
    Betelgeuse: [88.793, 7.407, 0.45],
    Polaris: [37.955, 89.264, 1.97],
  };

  test.each(Object.entries(ATLAS))('%s is where it is, and as bright as it is', (name, [ra, dec, magnitude]) => {
    // Looking at the Earth from opposite the star puts it dead behind.
    const v = { lng: 77, lat: -dec, sky: skyFor(ra, 77) };
    const behind = stars.filter((s) => seen(s, v).z < -0.99998);
    expect(behind.map((s) => s.magnitude).sort((a, b) => a - b)[0]).toBeCloseTo(magnitude, 0);
  });

  test('north is up in the sky and it is not mirrored: Betelgeuse is up and to the left of Rigel', () => {
    const v = { lng: 0, lat: 0, sky: skyFor(83.6, 0) };
    const star = (ra, dec) => {
      const straight = { lng: 0, lat: -dec, sky: skyFor(ra, 0) };
      return stars.filter((s) => seen(s, straight).z < -0.99998).sort((a, b) => a.magnitude - b.magnitude)[0];
    };
    const betelgeuse = seen(star(88.793, 7.407), v);
    const rigel = seen(star(78.634, -8.202), v);
    expect(betelgeuse.y).toBeGreaterThan(rigel.y);
    expect(betelgeuse.x).toBeLessThan(rigel.x);
  });

  test('the Earth can be sent round without the stars going the long way', () => {
    const from = { lng: 170, lat: 0, r: 100, cx: 0, cy: 0, sky: 10 };
    const to = { lng: -170, lat: 0, r: 100, cx: 0, cy: 0, sky: 40 };
    const half = between(from, to, 0.5);
    expect(wrapLng(half.lng)).toBeCloseTo(-180, 6);
    // Ground and sky together: 180 at the start, -130 at the end, -155 between.
    expect(wrapLng(half.lng + half.sky)).toBeCloseTo(-155, 6);
  });
});
