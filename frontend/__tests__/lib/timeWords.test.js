/**
 * Times in words (app/lib/timeWords.js): the clock in the pet's own time
 * zone, the day when it was not today, and how long ago.
 */
import { clockTime, dayAndTime, agoWords } from '../../app/lib/timeWords';

const ZONE = 'America/Chicago';
// Tuesday 10 November 2026, 10:00 pm in Austin.
const NOW = new Date('2026-11-11T04:00:00Z').getTime();

describe('times in words', () => {
  test('a clock time is said in the pet\'s own time zone', () => {
    expect(clockTime('2026-11-11T03:40:00Z', ZONE)).toBe('9:40 pm');
    expect(clockTime('2026-11-11T16:05:00Z', ZONE)).toBe('10:05 am');
    expect(clockTime(null, ZONE)).toBe('');
  });

  test('today is a time, this week a day and a time, before that a date', () => {
    expect(dayAndTime('2026-11-11T03:40:00Z', ZONE, NOW)).toBe('9:40 pm');
    expect(dayAndTime('2026-11-10T01:10:00Z', ZONE, NOW)).toBe('Mon 7:10 pm');
    expect(dayAndTime('2026-10-20T01:10:00Z', ZONE, NOW)).toBe('Oct 19');
  });

  test('how long ago, in minutes, hours and whole days', () => {
    expect(agoWords(NOW - 30 * 1000, NOW)).toBe('just now');
    expect(agoWords(NOW - 30 * 60000, NOW)).toBe('30 minutes ago');
    expect(agoWords(NOW - 60 * 60000, NOW)).toBe('1 hour ago');
    expect(agoWords(NOW - 5 * 3600000, NOW)).toBe('5 hours ago');
    expect(agoWords(NOW - 26 * 3600000, NOW)).toBe('1 day ago');
    expect(agoWords(NOW - 4 * 86400000, NOW)).toBe('4 days ago');
    expect(agoWords(null, NOW)).toBe('');
  });
});
