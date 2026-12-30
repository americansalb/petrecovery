/**
 * The words on a flyer (app/lib/cascade/render/flyers/facts.js), the photos
 * it is given (normalize.js), and how a photo is cut (../cropRect.js). Where
 * each word goes and that it fits is flyer-fit.test.js.
 */

jest.mock('@/app/lib/placeholderEmail', () => ({ __esModule: true, isPlaceholderEmail: (e) => /placeholder|noemail/.test(e || '') }));

import { cropRect } from '@/app/lib/cascade/render/cropRect';
import { normalizeFlyerData, zoneFor } from '@/app/lib/cascade/render/flyers/normalize';
import { flyerPlace, flyerPhone } from '@/app/lib/cascade/render/flyers/facts';

const factsOf = (report, shared = {}) => normalizeFlyerData(report, shared).facts;

describe('cropRect', () => {
  test('a photo that already has the shape is left alone', () => {
    expect(cropRect(1000, 500, { x: 0.5, y: 0.5 }, 2)).toBeNull();
    expect(cropRect(1000, 505, { x: 0.5, y: 0.5 }, 2)).toBeNull();
  });

  test('a wider photo is cut to the frame around the focal point, inside the photo', () => {
    expect(cropRect(1000, 500, { x: 0.9, y: 0.5 }, 1)).toEqual({ left: 500, top: 0, width: 500, height: 500 });
    expect(cropRect(1000, 500, { x: 0.3, y: 0.5 }, 1)).toEqual({ left: 50, top: 0, width: 500, height: 500 });
    expect(cropRect(1000, 500, { x: 0.0, y: 0.5 }, 1)).toEqual({ left: 0, top: 0, width: 500, height: 500 });
  });

  test('a taller photo is cut top and bottom around the focal point', () => {
    expect(cropRect(600, 1200, { x: 0.5, y: 0.2 }, 1)).toEqual({ left: 0, top: 0, width: 600, height: 600 });
    expect(cropRect(600, 1200, { x: 0.5, y: 0.5 }, 1)).toEqual({ left: 0, top: 300, width: 600, height: 600 });
    expect(cropRect(600, 1200, { x: 0.5, y: 1 }, 1)).toEqual({ left: 0, top: 600, width: 600, height: 600 });
  });

  test('the face can sit above the middle of the frame when a layout wants it', () => {
    expect(cropRect(600, 1200, { x: 0.5, y: 0.6 }, 1, 0.5)).toEqual({ left: 0, top: 420, width: 600, height: 600 });
    expect(cropRect(600, 1200, { x: 0.5, y: 0.6 }, 1, 0.45)).toEqual({ left: 0, top: 450, width: 600, height: 600 });
    expect(cropRect(600, 1200, { x: 0.5, y: 0.1 }, 1, 0.45)).toEqual({ left: 0, top: 0, width: 600, height: 600 });
  });

  test('bad input gives no crop', () => {
    expect(cropRect(0, 0, null, 1)).toBeNull();
    expect(cropRect(100, 100, null, 0)).toBeNull();
  });
});

describe('the words on the sheet come from the report', () => {
  const MAX = {
    caseNumber: 'AUS-2026-0001',
    reportType: 'LOST',
    petName: 'Max',
    petSpecies: 'DOG',
    petBreed: 'Golden Retriever',
    petColor: 'Golden',
    petSize: 'LARGE',
    petDescription: 'Friendly 4-year-old golden retriever. White patch on chest.',
    escapeScenario: 'got_spooked',
    lastSeenAddress: '2100 Barton Springs Rd, Austin, TX 78704, United States',
    lastSeenLatitude: 30.2638,
    lastSeenLongitude: -97.7716,
    lastSeenAt: new Date('2026-11-02T18:30:00Z'),
    ownerName: 'Avery Jones',
    ownerPhone: '5125550100',
    ownerEmail: 'avery@example.com',
    hasReward: true,
    rewardAmount: 500,
    pet: { age: 4, microchipId: '985141', distinctiveMarks: 'white patch on the chest', collarInfo: 'blue, with a bone tag' },
  };

  test('what the pet is, what it looks like, when, where and how to call', () => {
    const f = factsOf(MAX);
    expect(f).toMatchObject({
      found: false,
      word: 'dog',
      name: 'Max',
      reward: '$500 reward',
      medication: false,
      health: '',
      day: 'November 2',
      dayLong: 'Monday, November 2',
      dayWord: '',
      phone: '512-555-0100',
      email: 'avery@example.com',
      link: 'reunitepets.org/p/0001',
      short: 'Do not chase',
    });
    expect(f.look).toBe('Golden Retriever, large. Golden. White patch on the chest. Blue, with a bone tag. 4 years old. Microchipped.');
    // No questionnaire on the report: the species' general line, which is "don't chase" either way.
    expect(f.act).toBe("Don't chase. A frightened dog runs farther. Note the exact spot and time and call us right away.");
    expect(factsOf({ ...MAX, hasReward: false, rewardAmount: null }).reward).toBe('');
    expect(factsOf({ ...MAX, rewardAmount: null }).reward).toBe('Reward');
    expect(factsOf({ ...MAX, rewardAmount: 12500 }).reward).toBe('$12,500 reward');
    expect(factsOf({ ...MAX, caseNumber: 'MUN-2026-HF27J2' }).link).toBe('reunitepets.org/p/HF27J2');
  });

  test('the street is named without its house number, and two numbers are never printed as a place', () => {
    // Founder, 2026-12-30: "really good but what about address?". The number is often the owner's own home.
    expect(factsOf(MAX)).toMatchObject({ street: 'Barton Springs Rd', town: 'Austin', place: 'Barton Springs Rd, Austin' });
    const looked = '700, Sleepy Hollow Road, Carpentersville, Kane County, Illinois, 60110, United States';
    expect(flyerPlace(looked)).toEqual({ street: 'Sleepy Hollow Road', town: 'Carpentersville', place: 'Sleepy Hollow Road, Carpentersville' });
    expect(flyerPlace('Austin, TX')).toEqual({ street: '', town: 'Austin', place: 'Austin, TX' });
    for (const address of ['42.1297, -88.3244', '', null]) {
      expect(flyerPlace(address)).toEqual({ street: '', town: '', place: '' });
      // The kit looks the street up for a report that has only a point (runCascade.js).
      expect(flyerPlace(address, 'Sleepy Hollow Road, Carpentersville, Illinois').place).toBe('Sleepy Hollow Road, Carpentersville');
    }
    // And hands it to every drawing: on 2026-12-30 it was looked up and then dropped on the way.
    const read = (file) => require('fs').readFileSync(require('path').join(process.cwd(), 'app/lib/cascade', file), 'utf8');
    expect(read('runCascade.js')).toMatch(/isNoPlace\(caseData\.lastSeenAddress\)\s*\? await reverseGeocodeLabel\(caseData\.lastSeenLatitude, caseData\.lastSeenLongitude, \{ street: true \}\)/);
    for (const action of ['actions/flyers.js', 'actions/social.js']) expect(read(action)).toMatch(/= \{ [^}]*placeLabel \};/);
  });

  test('the date is the local date where the pet was lost, and never a clock time', () => {
    // 8 pm in Austin on the 4th is 2 am UTC on the 5th. The wizard stores a
    // band's middle as the time, so a clock time would be made up anyway.
    expect(factsOf({ ...MAX, lastSeenAt: new Date('2026-11-05T02:00:00Z') }).dayLong).toBe('Wednesday, November 4');
    expect(zoneFor(MAX)).toBe('America/Chicago');
    expect(zoneFor({ lastSeenLatitude: 34.0099, lastSeenLongitude: -118.27 })).toBe('America/Los_Angeles');
    expect(zoneFor({ lastSeenLatitude: -16.5, lastSeenLongitude: -68.15 })).toBe('America/La_Paz');
    // No point on record: Central, the site's home zone, not the server's UTC.
    expect(zoneFor({})).toBe('America/Chicago');
    expect(zoneFor({ lastSeenLatitude: 0, lastSeenLongitude: 0 })).toBe('America/Chicago');
    // Answered in days, there is no one date: about, or before for "longer than a week".
    const ago = (hours) => ({ ...MAX, createdAt: new Date('2026-11-10T18:00:00Z'), lastSeenAt: new Date(Date.parse('2026-11-10T18:00:00Z') - hours * 3600000) });
    expect(factsOf(ago(48))).toMatchObject({ dayWord: 'about', dayLong: 'November 8' });
    expect(factsOf(ago(168))).toMatchObject({ dayWord: 'before', dayLong: 'November 3' });
    expect(factsOf({ ...MAX, lastSeenAt: null })).toMatchObject({ day: '', dayLong: '', dayWord: '' });
  });

  test('a description that only repeats the color and the species is left out', () => {
    const plain = { ...MAX, petBreed: 'Unknown', petSize: null, pet: null };
    expect(factsOf({ ...plain, petColor: 'white, White', petDescription: 'white, White Dog' }).look).toBe('White dog.');
    expect(factsOf({ ...plain, petColor: 'brown, white', petSize: 'TINY', petDescription: 'brown, white DOG' }).look).toBe('Brown and white, tiny.');
    expect(factsOf({ ...plain, petColor: 'Black', petDescription: 'Black lab, limps on the left hind leg' }).look).toBe('Black dog. Black lab, limps on the left hind leg.');
  });

  test('no phone, no email: a placeholder is neither, and a number is written as it is dialed', () => {
    expect(factsOf({ ...MAX, ownerPhone: 'Not provided', ownerEmail: 'x@placeholder.test' })).toMatchObject({ phone: '', email: '' });
    expect(factsOf({ ...MAX, ownerPhone: 'Not provided' })).toMatchObject({ phone: '', email: 'avery@example.com' });
    expect(flyerPhone('(512) 555-0100')).toBe('512-555-0100');
    expect(flyerPhone('+1 512 555 0100')).toBe('512-555-0100');
    expect(flyerPhone('+52 55 5555 0100')).toBe('+52 55 5555 0100');
  });

  test('a found pet has no name on its sheet, and nobody is told to look under a deck for it', () => {
    const f = factsOf({ ...MAX, reportType: 'FOUND', petName: 'Dark brown dog', hasReward: false });
    expect(f).toMatchObject({ found: true, name: '', act: '', door: '', short: '' });
  });

  test('a very long name is said once: the sentences say "this dog"', () => {
    const f = factsOf({ ...MAX, petName: 'Sir Barksalot the Third of Westminster', details: { fears: ['MEN'], health: ['DIABETIC'], healthNote: 'insulin' } });
    expect(f.name).toBe('Sir Barksalot the Third of Westminster');
    expect(f.act).toMatch(/This dog is afraid of men\.$/);
    expect(f.health).toBe('Needs insulin. Please call the moment you see this dog.');
  });

  test('photos carry their shape and focal point, from either input shape', () => {
    const png = `data:image/png;base64,${Buffer.concat([
      Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'),
      Buffer.from([0, 0, 0x03, 0xe8, 0, 0, 0x01, 0xf4]),
      Buffer.alloc(8),
    ]).toString('base64')}`;
    const a = normalizeFlyerData(MAX, { photos: [{ dataUrl: png, w: 1000, h: 500, focal: { x: 0.7, y: 0.3 } }] });
    expect(a.photos[0]).toMatchObject({ w: 1000, h: 500, aspect: 2, focal: { x: 0.7, y: 0.3 } });
    expect(a.facts.photo).toBe(true);
    const b = normalizeFlyerData(MAX, { photoDataUrls: [png] });
    expect(b.photos[0]).toMatchObject({ w: 1000, h: 500, aspect: 2 });
    expect(b.photos[0].focal).toEqual({ x: 0.5, y: 0.45 });
    expect(normalizeFlyerData(MAX, {}).photos).toEqual([]);
    expect(factsOf(MAX).photo).toBe(false);
  });
});

describe('the questionnaire on the flyer (app/lib/caseDetails.js)', () => {
  const MAX = {
    caseNumber: 'AUS-2026-0001',
    reportType: 'LOST',
    petName: 'Max',
    petSpecies: 'DOG',
    petBreed: 'Golden Retriever',
    petColor: 'Golden',
    petSize: 'LARGE',
    lastSeenAddress: '2100 Barton Springs Rd, Austin, TX 78704',
    lastSeenAt: new Date('2026-11-02T18:30:00Z'),
    ownerName: 'Avery Jones',
    ownerPhone: '5125550100',
    ownerEmail: 'avery@example.com',
    pet: { age: 4, microchipId: '985141', distinctiveMarks: 'white patch on the chest', collarInfo: 'blue, with a bone tag' },
    details: {
      temperament: 'SCARED',
      fears: ['MEN'],
      health: ['DIABETIC'],
      healthNote: 'insulin twice a day',
      collar: 'COLLAR',
      collarColor: 'red',
      tag: 'PHONE',
      leash: true,
      marks: ['white_chest', 'one_ear_up'],
      sex: 'MALE',
      fixed: 'NO',
      ageBand: 'SENIOR',
      lure: ['NAME', 'TREATS'],
    },
    needsMedication: true,
  };

  test('the answers write what to do and what to look for; the old Pet-row words step aside', () => {
    const f = factsOf(MAX);
    expect(f.act).toBe("Don't chase, call out or stare. Max will run. Sit or crouch sideways, toss food if you have some, and call us right away with the exact spot. Max is afraid of men.");
    expect(f.health).toBe('Needs insulin twice a day. Please call the moment you see Max.');
    expect(f.medication).toBe(true);
    expect(f.look).toBe('Golden Retriever, large. Golden. Red collar, a tag with our number. Dragging a leash. White chest, one ear up. Male, not neutered. Senior. Microchipped. Comes to their name and treats or a shaken food bag.');
  });

  test("the owner's own words win, and a healthy, friendly pet is not said to run", () => {
    const f = factsOf({ ...MAX, needsMedication: false, details: { temperament: 'FRIENDLY', approachNote: 'he comes to "biscuit"', health: ['NONE'], collar: 'NONE' } });
    expect(f).toMatchObject({ act: 'He comes to "biscuit".', short: '', health: '', medication: false });
    expect(f.look).toBe('Golden Retriever, large. Golden. No collar. 4 years old. Microchipped.');
  });
});

/**
 * The PDF library reads a dash pattern only with commas: it splits
 * strokeDasharray on ',' and nothing else (@react-pdf/render, setLineDash).
 * "4 3" became one number, NaN, and the whole flyer failed to draw with
 * "dash([null], {}) invalid". The map's distance ring is drawn only when it
 * fits the map, so the letter flyer and the poster failed for some places
 * and not others: five open searches near Chicago had no letter flyer
 * (found in the server log, 2026-11-13).
 */
describe('a dash pattern on a flyer is written the way the PDF library reads it', () => {
  test('every strokeDasharray in the flyer code is numbers separated by commas', () => {
    const fs = require('fs');
    const path = require('path');
    const dir = path.join(process.cwd(), 'app/lib/cascade/render/flyers');
    const found = [];
    for (const file of fs.readdirSync(dir)) {
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      for (const m of text.matchAll(/strokeDasharray=\{?["'`]([^"'`]*)["'`]\}?/g)) found.push(m[1]);
    }
    expect(found.length).toBeGreaterThan(0);
    for (const pattern of found) {
      expect(pattern).toMatch(/^\d+(\.\d+)?(,\d+(\.\d+)?)*$/);
      expect(pattern.split(',').map(Number).every((n) => Number.isFinite(n) && n >= 0)).toBe(true);
    }
  });
});
