/**
 * "Seen": an animal someone saw and does not have. Its choices and words.
 *
 * Founder, 2026-12-29, with a gray cat on the porch: "I just found a cat
 * running around and I could not catch it, how do I post about it? Should
 * there be a third category of "seen" but IDk whos cat it is it would not
 * be approproate to make a full report and have people call me". Lost and
 * Found both ask how to reach the person who posts. This asks for a photo,
 * what it looks like, where and when, and nothing about them. He picked the
 * drawing with "Build Seen".
 *
 * Pure, and safe to import in the browser. The database side is
 * app/lib/seenAnimals.js.
 */
import { timeAgo } from '@/app/lib/caseLabels';

/** Days a post stays on the map after the animal was last seen. An animal nobody caught moves on. */
export const SEEN_DAYS = 3;
/** The furthest back "when" goes, in minutes: yesterday. */
export const SEEN_MAX_MINUTES = 2 * 24 * 60;
export const MAX_COLORS = 3;

export const KINDS = [
  { id: 'CAT', label: 'Cat', word: 'cat' },
  { id: 'DOG', label: 'Dog', word: 'dog' },
  { id: 'OTHER', label: 'Other', word: 'animal' },
];
export const COLORS = [
  { id: 'Gray', hex: '#94a3b8' },
  { id: 'Black', hex: '#111827' },
  { id: 'White', hex: '#ffffff' },
  { id: 'Brown', hex: '#7c4a21' },
  { id: 'Orange', hex: '#e07b2a' },
  { id: 'Tan', hex: '#d9b98a' },
];

export const kindWord = (species) => KINDS.find((k) => k.id === species)?.word || 'animal';
export const colorList = (colors) => (Array.isArray(colors) ? colors : String(colors || '').split(',')).map((c) => String(c).trim()).filter(Boolean);

/** "Gray cat", "Gray and white cat", "Black, white and tan dog", "Cat". */
export function seenTitle({ species, colors } = {}) {
  const list = colorList(colors).map((c) => c.toLowerCase());
  const said = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] || '';
  const words = `${said} ${kindWord(species)}`.trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "Seen 40 minutes ago". */
export const seenWhen = (at, now = Date.now()) => {
  const ago = timeAgo(at, now);
  return ago ? `Seen ${ago}` : 'Seen';
};

/** What the post shows, said beside the slide that sends it. */
export const WHAT_SHOWS = 'The post shows the photo, the street and the time. It does not show your name or a number.';

const people = (n) => (n === 1 ? '1 member' : `${n} members`);

/** Who heard of the post, as it happened: `told` is the route's answer ({ members, forces: [name], owners }). */
export function toldWords(told = {}) {
  const parts = [];
  if (told.members > 0) parts.push(`${people(told.members)} of ${told.forces?.length === 1 ? told.forces[0] : 'the Rescue Forces here'} ${told.members === 1 ? 'was' : 'were'} told.`);
  if (told.owners > 0) parts.push(told.owners === 1 ? 'So was 1 person missing a pet like it.' : `So were ${told.owners} people missing a pet like it.`);
  if (!told.members && told.owners > 0) return told.owners === 1 ? '1 person missing a pet like it was told.' : `${told.owners} people missing a pet like it were told.`;
  return parts.join(' ');
}

/** "It comes off the map in 3 days unless someone sees it again." or that it is off. */
export function endsWords(endsAt, now = Date.now()) {
  const left = new Date(endsAt).getTime() - now;
  if (!(left > 0)) return 'Nobody has seen it for a few days, so this is off the map. Seeing it again puts it back.';
  const hours = Math.ceil(left / 3600000);
  const when = hours <= 24 ? (hours <= 1 ? 'within the hour' : `in ${hours} hours`) : `in ${Math.ceil(hours / 24)} days`;
  return `This comes off the map ${when} unless someone sees it again.`;
}
