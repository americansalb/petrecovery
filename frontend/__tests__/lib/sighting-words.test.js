/**
 * The choices and the words of a sighting sent from the pet's own page
 * (app/lib/sightingWords.js).
 *
 * Founder, 2026-12-27, asked what to build after searching was moved onto
 * the page: "Sighting in page". The card asks what the search screen's
 * form asks, so its four choices of when are that form's, and it says what
 * is true: what is sent, where it was marked without a house number, and
 * what the owner did about it as what they did and when, never as where
 * they are.
 */
import { WHEN, canSend, clockWords, directionsTo, placedWords, sentWords, whatIsSent } from '@/app/lib/sightingWords';

const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('when', () => {
  test('the four choices are the search screen\'s own, minute for minute', () => {
    const form = read('app/mission-control/steps/Witness.js');
    const theirs = [...form.slice(form.indexOf('export const WHEN = ['), form.indexOf('];', form.indexOf('export const WHEN = ['))).matchAll(/\{ minutes: (\d+), label: '([^']+)' \}/g)].map((m) => ({ minutes: Number(m[1]), label: m[2] }));
    expect(theirs).toHaveLength(4);
    expect(WHEN).toEqual(theirs);
  });

  test('a clock time is written as the site writes one', () => {
    expect(clockWords('2026-12-27T21:42:00Z', 'America/Chicago')).toBe('3:42 pm');
    expect(clockWords('2026-12-27T15:05:00Z', 'America/Chicago')).toBe('9:05 am');
    expect(clockWords(null, 'America/Chicago')).toBe('');
    expect(clockWords('not a date', 'America/Chicago')).toBe('');
  });
});

describe('where, so far', () => {
  const spot = { lat: 30.27, lng: -97.74 };

  test('nothing placed: the map is the way', () => {
    expect(placedWords(null, { name: 'Max' })).toEqual({ placed: false, title: 'Tap the map where you saw Max.', hint: 'Zoom in for a closer place.' });
    expect(placedWords({ lat: 'x', lng: 2 }, { name: 'Max' }).placed).toBe(false);
  });

  test('a tap or a drag is marked on the map, and can be moved', () => {
    expect(placedWords({ ...spot, address: '', from: 'map' }, { name: 'Max' })).toEqual({ placed: true, title: 'Marked on the map.', hint: 'Drag the pin, or tap the map again, to move it.' });
  });

  test('a street picked from the list is named by its street, never by a house number', () => {
    expect(placedWords({ ...spot, address: '4001 Ramsey Ave, Austin, TX', from: 'typed' }).title).toBe('Marked at Ramsey Ave.');
    expect(placedWords({ ...spot, address: 'Zilker Park, Austin, TX', from: 'typed' }).title).toBe('Marked at Zilker Park.');
    expect(placedWords({ ...spot, address: '', from: 'typed' }).title).toBe('Marked at the place you picked.');
  });

  test('the phone\'s own reading is named by nothing: a map lookup makes a whole postal address of it', () => {
    const here = placedWords({ ...spot, address: '4003, Avenue A, Lakeview, Austin, Travis County, Texas, 78751, United States', from: 'here' });
    expect(here.title).toBe('Marked where you are now.');
    expect(here.title).not.toMatch(/4003|78751|Avenue A/);
    // And a pin put on the map does not borrow an address either.
    expect(placedWords({ ...spot, address: '12 Elm St, Austin', from: 'map' }).title).toBe('Marked on the map.');
  });

  test('a street typed and not picked is not a place, and nothing is sent until it is', () => {
    expect(placedWords({ ...spot, from: 'map' }, { unpicked: true })).toEqual({ placed: false, title: 'Pick the street from the list, or tap the map.', hint: '' });
    expect(canSend({ ...spot, from: 'map' }, true)).toBe(false);
    expect(canSend({ ...spot, from: 'map' }, false)).toBe(true);
    expect(canSend(null, false)).toBe(false);
    expect(canSend({ lat: NaN, lng: 1 }, false)).toBe(false);
  });
});

describe('what is sent, and what came of it', () => {
  const sent = { sentAt: '2026-12-27T21:42:00Z', place: 'Ramsey Ave and W 40th St', again: false };
  const zone = 'America/Chicago';

  test('a place and a time, never a number', () => {
    expect(whatIsSent(false)).toBe('It sends the place and the time. Not your name or number.');
    // Someone signed in is recorded as themselves, and the card says so.
    expect(whatIsSent(true)).toBe('It sends the place and the time, in your name. Not your number.');
  });

  test('sent: the owner was told, and where the search has it', () => {
    expect(sentWords({ ownerName: 'Avery', sent, timeZone: zone })).toEqual({ eyebrow: 'Sent to Avery at 3:42 pm', title: 'Avery was told', detail: 'Near Ramsey Ave and W 40th St.' });
    expect(sentWords({ ownerName: 'Avery', sent: { ...sent, place: null }, timeZone: zone }).detail).toBe('The pin on the map shows where.');
    expect(sentWords({ sent, timeZone: zone }).title).toBe('The owner was told');
  });

  test('the same place a few minutes later is the same sighting, and the card says nobody was told twice', () => {
    const words = sentWords({ ownerName: 'Avery', sent: { ...sent, again: true }, timeZone: zone });
    expect(words.title).toBe('Avery already has it');
    expect(words.detail).toBe('It is the same sighting as a few minutes ago. Its time was moved up, and nobody was told twice.');
  });

  test('what the owner did about it is what they did and when, never where they are', () => {
    const opened = sentWords({ ownerName: 'Avery', sent, report: { ownerSeenAt: '2026-12-27T21:44:00Z' }, timeZone: zone });
    expect(opened).toMatchObject({ title: 'Avery has seen it', detail: 'Opened at 3:44 pm.' });
    const going = sentWords({ ownerName: 'Avery', sent, report: { ownerSeenAt: '2026-12-27T21:44:00Z', ownerGoingAt: '2026-12-27T21:45:00Z', etaMinutes: 8 }, timeZone: zone });
    expect(going).toMatchObject({ title: 'Avery said they are going', detail: 'At 3:45 pm. About 8 minutes away when they said so.' });
    for (const words of [opened, going, sentWords({ ownerName: 'Avery', sent, timeZone: zone })]) {
      expect(`${words.title} ${words.detail}`).not.toMatch(/\b(is|are|'s) (here|there|out|on the way|on (his|her|their) way|coming)\b|right now/i);
    }
    // Going outranks opened, and a going with no time on the way still says when.
    expect(sentWords({ ownerName: 'Avery', sent, report: { ownerGoingAt: '2026-12-27T21:45:00Z' }, timeZone: zone }).detail).toBe('At 3:45 pm.');
  });
});

describe('the way to where the pet was seen, for whoever runs the search', () => {
  // The owner's page gives it once the emails about a sighting open that page (founder, 2026-12-28: "Pet page
  // links"): app/lib/searchDesk.js, the first thing Sarama says when the pet was seen.
  test('is directions to the sighting\'s own place, opened in the reader\'s maps', () => {
    expect(directionsTo({ id: 's1', lat: 30.2701, lng: -97.7412 })).toBe('https://www.google.com/maps/dir/?api=1&destination=30.2701,-97.7412');
    expect(directionsTo({ lat: '30.2701', lng: '-97.7412' })).toBe('https://www.google.com/maps/dir/?api=1&destination=30.2701,-97.7412');
    expect(directionsTo({ lat: 0, lng: 0 })).toBe('https://www.google.com/maps/dir/?api=1&destination=0,0');
  });

  test('with no place there is no way there', () => {
    for (const none of [null, undefined, {}, { lat: null, lng: null }, { lat: 30.27 }, { lat: 30.27, lng: null }, { lat: 'north', lng: 'west' }, { lat: NaN, lng: 1 }]) {
      expect(directionsTo(none)).toBeNull();
    }
  });

  test('it names the place by where it is on the map, never by an address, a name or a person', () => {
    const way = directionsTo({ id: 's1', lat: 30.2701, lng: -97.7412, place: '2100 Barton Springs Rd', by: 'Jo Whitfield', note: 'by my gate' });
    expect(way).not.toMatch(/Barton|Jo|gate|origin=/);
    // It gives no starting point: the site reads nobody's position to make it.
    const source = read('app/lib/sightingWords.js');
    expect(source).not.toMatch(/geolocation|getCurrentPosition|origin=/);
  });
});
