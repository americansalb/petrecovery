/**
 * The record of a search of an area, and what it is still worth now.
 *
 * Founder, 2026-11-13: "You can mark an area as searched but never know
 * when it was searched etc? does it not fade over time?" Every search of
 * an area is kept (SearchZoneVisit). This file reads that record: how
 * long ago, what the search still counts for, and one sentence to a
 * search. It draws nothing. A screen takes the numbers and the words from
 * here, so that no screen shows a bare "searched", draws a search as
 * permanent, or shows the estimate as a number.
 */
import { RING, isShortSearch, rankAreas } from '@/app/lib/searchCircle';
import { wholeDays } from '@/app/lib/elapsed';
import { agoWords, whenWords } from '@/app/lib/timeWords';

const capital = (text) => String(text || '').charAt(0).toUpperCase() + String(text || '').slice(1);

/** The circle round a sighting: one person goes to it, and it is not one of the search's own areas. */
export const isSeenCircle = (area) => area?.ring === RING.SEEN;
/** The search's own areas, without the circles round sightings. */
export const circleAreas = (areas = []) => areas.filter((a) => !isSeenCircle(a));

/**
 * The one caution an area carries once a person has picked it. Founder,
 * 2026-12-22: "They need to look at the map, and they need to know to be
 * safe after making their decision." The site names no road, rail line or
 * water in an area, because a list of obstacles is never the whole list.
 * Do not add to this sentence.
 */
export const OWN_DECISION = 'Look at the map before you set out. Where you go and how you get there is your decision, and so is your safety.';

/**
 * How long a search goes on counting. A lost pet moves, so ground that was
 * searched yesterday is not ground that is searched: each search of an
 * area fades to nothing over this many hours.
 */
export const FADE_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;
/** What a search counts for by how much of the area the person says they covered. Nobody saying is taken as a little under most. */
const COVER_WEIGHT = { ALL: 1, MOST: 0.75, PART: 0.4 };
const COVER_UNSAID = 0.6;
const COVER_WORDS = { ALL: 'all of it', MOST: 'most of it', PART: 'part of it' };
/** A search that took this share of the time an area takes one person counts in full: the estimate is a generous one. */
const FULL_TIME_SHARE = 0.6;
/** What one full, fresh search counts for. Never the whole: one pass misses a pet that is hiding. */
const ONE_SEARCH = 0.8;

/** "just now", "12 min ago", "3 h ago", "yesterday", "2 days ago". */
export function agoShort(at, now = Date.now()) {
  if (!at) return '';
  const ms = Math.max(0, now - new Date(at).getTime());
  if (ms < 2 * 60 * 1000) return 'just now';
  if (ms < HOUR_MS) return `${Math.round(ms / 60000)} min ago`;
  if (ms < 24 * HOUR_MS) return `${Math.round(ms / HOUR_MS)} h ago`;
  const days = wholeDays(ms);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** The searches of an area, newest first. An area from before each search was kept has its last one. */
export const searchesOf = (area) => (Array.isArray(area?.history) && area.history.length ? area.history : area?.searchedAt ? [{ at: area.searchedAt, marked: Boolean(area.marked), minutes: null, covered: null, by: area.searchedByName || null }] : []);

/**
 * How strongly an area counts as searched right now, from 0 to 1, out of
 * every search of it: how much of it each covered, how long each took
 * against what the area takes, and how long ago each was. An estimate for
 * shading and for the order ground is listed in. It is never shown as a
 * number: nobody can say how likely a search was to find a pet.
 *
 * A search's time counts from nothing: "I searched it" a few seconds after
 * taking an area is a search of a few seconds, and counts for next to
 * nothing. Only a search whose time is not known is taken to have had the
 * time the area needs.
 */
export function searchStrength(area, now = Date.now()) {
  let missed = 1;
  for (const one of searchesOf(area)) {
    const hours = Math.max(0, now - new Date(one.at).getTime()) / HOUR_MS;
    const fresh = Math.max(0, 1 - hours / FADE_HOURS);
    const cover = COVER_WEIGHT[one.covered] || COVER_UNSAID;
    const time = one.minutes != null && area.minutes ? Math.min(1, Math.max(0, one.minutes) / (area.minutes * FULL_TIME_SHARE)) : 1;
    missed *= 1 - ONE_SEARCH * fresh * cover * time;
  }
  return Math.max(0, Math.min(1, 1 - missed));
}

/** Searched, nobody on it, and the last search a day or more ago: it has faded to nothing. */
export function isFaded(area, now = Date.now()) {
  return Boolean(area?.searchCount > 0 && area.status !== 'IN_PROGRESS' && area.searchedAt && now - new Date(area.searchedAt).getTime() >= FADE_HOURS * HOUR_MS);
}

/**
 * The record of an area, one sentence to a search, newest first: when, who
 * (where names go), how long, how much of it they say they covered, and in
 * their own words what they could not get to. A search far shorter than
 * the area takes says so, and one of under a minute says "under a minute"
 * rather than nothing.
 */
export function searchLog(area, { timeZone, now = Date.now() } = {}) {
  return searchesOf(area).map((one) => {
    const when = `${capital(agoWords(one.at, now))}, ${whenWords(one.at, timeZone, now)}`;
    if (one.marked) return `${when}: put down as searched${one.by ? ` by ${one.by}` : ''}. Nobody on the site was on it, so how long and how fully is not known.`;
    const parts = [one.by || 'A helper'];
    const took = one.minutes != null ? Math.round(one.minutes) : null;
    if (took != null) parts.push(one.minutes < 1 ? 'under a minute' : `${took} ${took === 1 ? 'minute' : 'minutes'}`);
    if (one.covered) parts.push(`covered ${COVER_WORDS[one.covered]}`);
    const quick = isShortSearch(one, area) ? ` The area takes about ${area.minutes}.` : '';
    const late = one.late ? ' They said so after the site had stopped counting them there, so how long is not known.' : '';
    const missed = one.note ? ` Could not get to: "${one.note}"` : '';
    return `${when}: ${parts.join(', ')}.${quick}${late}${missed}`;
  });
}

/**
 * What a person is told about an area before they pick it: who is on it
 * now, or when it was last searched, or that it has not been. Never a
 * bare "searched": the age is what the choice is made on, and a last
 * search far shorter than the area takes, or of part of it, says so.
 */
export function areaStatus(area, now = Date.now()) {
  if (!area) return '';
  if (area.status === 'IN_PROGRESS') return area.on > 1 ? `${area.on} people are searching it now` : isSeenCircle(area) ? 'Someone is there now' : '1 person is searching it now';
  if (area.searchCount > 0 && area.searchedAt) {
    const [last] = searchesOf(area);
    const took = last && !last.marked && last.minutes != null ? Math.round(last.minutes) : null;
    const how = took != null && isShortSearch(last, area) ? (last.minutes < 1 ? ', for under a minute' : `, for ${took} ${took === 1 ? 'minute' : 'minutes'}`) : last?.covered === 'PART' ? ', part of it' : '';
    return `Searched ${agoShort(area.searchedAt, now)}${how}`;
  }
  if (area.searchCount > 0) return area.searchCount === 1 ? 'Searched once' : area.searchCount === 2 ? 'Searched twice' : `Searched ${area.searchCount} times`;
  return isSeenCircle(area) ? 'Nobody has gone there yet' : 'Not searched yet';
}

/**
 * An area's name as a list or a card says it. The circle round a sighting
 * carries how long ago the sighting was, because a search can hold two of
 * them: "Where Max was seen 25 min ago".
 */
export const areaName = (area, now = Date.now()) => (isSeenCircle(area) && area.sightingAt ? `${area.name} ${agoShort(area.sightingAt, now)}` : area?.name || '');

/**
 * Every area a person can pick from, in the order of the search
 * (`rankAreas`): the ground round where the pet was last seen first, then
 * the ground from earlier in the search. An area that is full (the circle
 * round a sighting takes one person) is still listed, last in its group,
 * and cannot be picked. Nothing in the list is picked for anyone (founder,
 * 2026-12-22: "let them pick what they're going to search. It should be
 * their choice").
 */
export function pickList(areas = []) {
  const ranked = rankAreas(areas);
  const full = areas.filter((a) => a.full && !a.mine);
  const all = [...ranked, ...full];
  return { now: all.filter((a) => !a.earlier), earlier: all.filter((a) => a.earlier) };
}
