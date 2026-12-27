/** What a round is called on its sign, and when a second name for it is worth printing. */
import { placeName } from '@/app/geo/lib/placeName';
import { endonymOf } from '@/app/geo/lib/endonym';

test('the city and its country, and a city that is its country once', () => {
  expect(placeName({ city: 'Aarhus', country: { name: 'Denmark' } })).toBe('Aarhus, Denmark');
  expect(placeName({ city: 'Singapore', country: { name: 'Singapore' } })).toBe('Singapore');
  expect(placeName({ city: '', country: { name: 'Norway' } })).toBe('Norway');
  expect(placeName(null)).toBe('');
});

test("a language's own name is printed only when it says something new", () => {
  expect(endonymOf({ name: 'Japanese', endonym: '日本語' })).toBe('日本語');
  expect(endonymOf({ name: 'Tok Pisin', endonym: 'Tok Pisin' })).toBe('');
  expect(endonymOf({ name: 'Edo', endonym: 'Ẹdo' })).toBe('');
  expect(endonymOf({ name: 'Spanish', endonym: 'Español' })).toBe('Español');
  expect(endonymOf(null)).toBe('');
});
