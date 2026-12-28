/**
 * Reporting a sighting from the pet's own page: its choices and its words.
 *
 * Founder, 2026-12-27, asked what to build after searching was moved onto
 * the pet's page: "Sighting in page". Until then "I've seen Max" opened a
 * sheet whose one way to send a sighting was a link to the search screen.
 * The page asks what that screen's form asks (app/mission-control,
 * steps/Witness.js): where and when, with one button. What is sent is a
 * place and a time, never a number, and the same route takes it.
 *
 * Nothing here is advice. How to behave near a pet is the owner's own
 * answer, which the page shows as "If you see Max".
 */
import { placeOnly } from '@/app/lib/placeLabel';

/** How long ago, in four words a person can pick at a glance. The minutes are what is sent. The search screen's own. */
export const WHEN = [
  { minutes: 0, label: 'Just now' },
  { minutes: 30, label: 'Last hour' },
  { minutes: 180, label: 'Today' },
  { minutes: 1440, label: 'Yesterday' },
];

/** A clock time as the site writes one: "3:42 pm". Empty where the date cannot be read. */
export function clockWords(date, timeZone) {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timeZone || undefined })
      .format(new Date(date))
      .replace(/\u202f|\u00a0/g, ' ')
      .replace('AM', 'am')
      .replace('PM', 'pm');
  } catch {
    return '';
  }
}

const isPlaced = (where) => Boolean(where) && Number.isFinite(Number(where.lat)) && Number.isFinite(Number(where.lng));

/**
 * The way to where a pet was seen, for whoever runs the search: it opens
 * in the phone's or the computer's own maps. Null without a place. The
 * place is the sighting's, which is the pet's, never a person's.
 */
export function directionsTo(sighting) {
  if (!sighting || sighting.lat == null || sighting.lng == null || !isPlaced(sighting)) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${Number(sighting.lat)},${Number(sighting.lng)}`;
}

/** Whether there is a place to send: one is set, and no street is typed and left unpicked. */
export const canSend = (where, unpicked = false) => isPlaced(where) && !unpicked;

/**
 * What the card says about the place so far, and what to do about it.
 * `where.from` is how the place was set: 'map' (a tap or a drag), 'typed'
 * (a street picked from the list) or 'here' (the phone's own reading,
 * asked for by its owner). `unpicked`: a street is typed and not picked
 * from the list, which is not a place, so nothing is sent until it is.
 *
 * A street that was picked is named by its street, never by a house
 * number (app/lib/placeLabel.js): the spot may be somebody's home, and the
 * pin is the place. The phone's own reading is named by nothing: what a
 * map lookup makes of it is a whole postal address.
 */
export function placedWords(where, { name = 'the pet', unpicked = false } = {}) {
  if (unpicked) return { placed: false, title: 'Pick the street from the list, or tap the map.', hint: '' };
  if (!isPlaced(where)) return { placed: false, title: `Tap the map where you saw ${name}.`, hint: 'Zoom in for a closer place.' };
  const street = where.from === 'typed' ? placeOnly(where.address) : '';
  const title = where.from === 'here' ? 'Marked where you are now.' : street ? `Marked at ${street}.` : where.from === 'typed' ? 'Marked at the place you picked.' : 'Marked on the map.';
  return { placed: true, title, hint: 'Drag the pin, or tap the map again, to move it.' };
}

/**
 * What the slide that sends a sighting says: "Slide to send to Avery". The
 * send was a button, "Send to Avery", until the main action of a search
 * became a slide (founder, 2026-12-28, "Build one page").
 */
export const sendSlide = (ownerName = 'the owner') => `Slide to send to ${ownerName}`;

/** What a sighting sends, said under the slide that sends it. Someone signed in is recorded as themselves, and the card says so. */
export function whatIsSent(signedIn = false) {
  return signedIn ? 'It sends the place and the time, in your name. Not your number.' : 'It sends the place and the time. Not your name or number.';
}

/**
 * The card once a sighting is sent. `sent`: { sentAt, place, again }.
 * `report`: what the owner has done about it since, as the search's
 * picture has it ({ ownerSeenAt, ownerGoingAt, etaMinutes }), or null.
 *
 * What the owner did is said as what they did and when ("said they are
 * going, at 3:44 pm"), never as where they are: the site does not know
 * that (founder, 2026-12-26).
 */
export function sentWords({ ownerName = '', sent = null, report = null, timeZone } = {}) {
  const who = ownerName || 'The owner';
  const at = clockWords(sent?.sentAt, timeZone);
  const eyebrow = `Sent to ${who}${at ? ` at ${at}` : ''}`;
  const where = sent?.place ? `Near ${sent.place}.` : 'The pin on the map shows where.';
  if (report?.ownerGoingAt) {
    const when = clockWords(report.ownerGoingAt, timeZone);
    const eta = Number(report.etaMinutes) > 0 ? `About ${Math.round(Number(report.etaMinutes))} minutes away when they said so.` : '';
    return { eyebrow, title: `${who} said they are going`, detail: [when ? `At ${when}.` : '', eta].filter(Boolean).join(' ') };
  }
  if (report?.ownerSeenAt) {
    const when = clockWords(report.ownerSeenAt, timeZone);
    return { eyebrow, title: `${who} has seen it`, detail: when ? `Opened at ${when}.` : '' };
  }
  // The same place a few minutes later is the same sighting: its time moves up, and nobody is told twice.
  if (sent?.again) return { eyebrow, title: `${who} already has it`, detail: 'It is the same sighting as a few minutes ago. Its time was moved up, and nobody was told twice.' };
  return { eyebrow, title: `${who} was told`, detail: where };
}
