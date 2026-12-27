/**
 * Where a street was, as it goes on the sign: the city and its country.
 * A city that is its own country is named once (Singapore, Hong Kong).
 */
export function placeName(answer) {
  const names = [answer?.city, answer?.country?.name].filter(Boolean);
  return [...new Set(names)].join(', ');
}
