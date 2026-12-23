/**
 * Times, in the words a person says them: "9:40 pm", "Tue 7:10 pm",
 * "2 hours ago". Pure, and tested (__tests__/lib/timeWords.test.js).
 *
 * A clock time is always said in the pet's own time zone, so everyone on
 * one search reads the same clock.
 */
import { wholeDays } from '@/app/lib/elapsed';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "9:40 pm", in the pet's own time zone, so everyone reads the same clock. */
export function clockTime(date, timeZone) {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timeZone || undefined })
      .format(new Date(date))
      .replace(/ | /g, ' ')
      .replace('AM', 'am')
      .replace('PM', 'pm');
  } catch {
    return '';
  }
}

function dayKey(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timeZone || undefined }).format(new Date(date));
}

/** "9:40 pm" today, "Tue 7:10 pm" this week, "Nov 3" before that. */
export function dayAndTime(date, timeZone, now = Date.now()) {
  if (!date) return '';
  const then = new Date(date);
  if (dayKey(then, timeZone) === dayKey(now, timeZone)) return clockTime(then, timeZone);
  if (now - then.getTime() < 6 * DAY) {
    const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: timeZone || undefined }).format(then);
    return `${day} ${clockTime(then, timeZone)}`;
  }
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: timeZone || undefined }).format(then);
}

/** "just now", "30 minutes ago", "2 hours ago", "3 days ago". */
export function agoWords(date, now = Date.now()) {
  if (!date) return '';
  const ms = Math.max(0, now - new Date(date).getTime());
  if (ms < 2 * MINUTE) return 'just now';
  if (ms < HOUR) return `${Math.round(ms / MINUTE)} minutes ago`;
  if (ms < DAY) {
    const hours = Math.round(ms / HOUR);
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  // Whole days, as the pet's page and the desk count them (app/lib/elapsed.js).
  const days = wholeDays(ms);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/** "at 3:00 pm" for today, "on Tue at 8:00 pm" this week, "on Nov 3" before that: a time inside a sentence. */
export function whenWords(date, timeZone, now = Date.now()) {
  const words = dayAndTime(date, timeZone, now);
  if (!words) return '';
  if (/^\d/.test(words)) return `at ${words}`;
  const space = words.indexOf(' ');
  // "Tue 8:00 pm" is a day and a clock time; "Nov 3" is a date.
  return /\d:\d\d/.test(words) ? `on ${words.slice(0, space)} at ${words.slice(space + 1)}` : `on ${words}`;
}
