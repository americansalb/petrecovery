/**
 * The figures a helper's phone keeps on the screen for the whole search:
 * how long the pet has been missing, how many people are out looking, how
 * much of the map is green, and their own paw prints.
 *
 * Founder, 2026-12-22: "it doesn't feel like a video game. It feels like
 * boring software. But I want people to be like feeling like they're
 * LARPing search and rescue operations, which they are." A game keeps the
 * state of play where the player can always see it, as figures and bars
 * and not as sentences in a card. So the helper's screen carries a strip of
 * readouts under the top bar (components/Hud.js), a clock that runs while
 * they are on their area, and a badge with a bar to the next rank.
 *
 * Every figure here is one the screen already said in words: a count, a
 * time or the team's goal (app/lib/trail.js). None is an estimate of where
 * the pet is or of how well ground was searched, nothing counts down, and
 * nothing here pays anyone for anything: the game's own rules stay in
 * app/lib/trail.js. Pure, so every figure is tested
 * (__tests__/lib/searchHud.test.js).
 */
import { freshAreas, rankProgress } from '@/app/lib/trail';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How long the pet has been missing, short enough for a readout: "42 min",
 * "5 h 12 min", "20 h 14 min", "3 d 4 h". To the minute for the first day,
 * so the figure moves while someone watches it; to the hour after that.
 * '' when the search does not know when the pet was lost.
 */
export function missingWords(since, now = Date.now()) {
  if (!since) return '';
  const at = new Date(since).getTime();
  if (!Number.isFinite(at)) return '';
  const ms = Math.max(0, now - at);
  if (ms < HOUR) return `${Math.max(1, Math.floor(ms / MINUTE))} min`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)} h ${Math.floor((ms % HOUR) / MINUTE)} min`;
  return `${Math.floor(ms / DAY)} d ${Math.floor((ms % DAY) / HOUR)} h`;
}

/**
 * A running clock: "0:07", "12:04", "1:02:33". It only ever counts up. It
 * is the time someone has been on their area, shown to them alone, and no
 * figure beside it says how long they ought to take.
 */
export function clockWords(ms = 0) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/**
 * The readouts, from what the screen already holds: { missing, out, fresh,
 * total, mine }. `out` is the count the first card words as "2 neighbors
 * are out looking"; `fresh` of `total` is the goal everyone shares
 * (app/lib/trail.js, freshAreas); `mine` is the reader's own prints with
 * their rank and how far the next is, or null for someone who has not
 * joined.
 */
export function hudOf({ picture = null, items = [], trail = null, now = Date.now() } = {}) {
  const goal = freshAreas(items, now);
  const mine = trail?.mine ? { paws: trail.mine.paws || 0, ...rankProgress(trail.mine.paws || 0) } : null;
  return {
    missing: missingWords(picture?.lastSeen?.at, now),
    out: Math.max(0, Number(picture?.looking?.helpers) || 0),
    fresh: goal.fresh,
    total: goal.total,
    mine,
  };
}

/**
 * What an area's tile says under its name on a helper's map, and beside
 * its row's swatch: who is on it, how long ago it was searched, or that it
 * has not been. Short, because it is written on the ground.
 */
export function tileNote(area, ago = '') {
  if (!area) return '';
  if (area.status === 'IN_PROGRESS') return `${area.on > 1 ? area.on : 1} searching`;
  // Never a bare "searched": with no time to give, the tile says nothing and its green says what is left.
  if (area.searchCount > 0) return ago || '';
  return 'Not searched';
}

/**
 * What changed on the ground between two reads of the board, as the lines
 * a helper's screen shows for a moment: someone else started an area, or
 * an area was just searched. Names go nowhere they did not already go: an
 * area's own name, and "Someone". `skip` holds the ids of areas the reader
 * just acted on, which need no line.
 */
export function groundNews(before = [], after = [], { name = (area) => area?.name || '', skip = [] } = {}) {
  const was = new Map((before || []).map((a) => [a.id, a]));
  const news = [];
  for (const area of after || []) {
    const old = was.get(area.id);
    // The circle round a sighting is one person's, and the line at the top already says where the pet was seen.
    if (!old || area.ring === 3 || skip.includes(area.id) || area.mine || old.mine) continue;
    const place = name(area);
    if (!place) continue;
    if ((area.on || 0) > (old.on || 0)) news.push(`Someone started ${place}.`);
    else if (area.searchedAt && area.searchedAt !== old.searchedAt && (area.searchCount || 0) > (old.searchCount || 0)) news.push(`Someone just searched ${place}.`);
  }
  return news;
}
