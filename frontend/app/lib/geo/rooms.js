/**
 * Multiplayer rooms: the rules, as pure functions shared by the server,
 * the room pages and the tests. Everything that touches a database or a
 * clock lives in server/rooms.js.
 *
 * A room is a code, a name, a fixed game config, a variant, and a phase:
 *   lobby -> loading -> guessing -> reveal -> loading -> ... -> finished
 * Everyone plays the same rounds on the same clock. Classic totals points;
 * duel starts everyone at 6,000 HP and the round's best guess deals the
 * difference as damage, with a multiplier that climbs every three rounds.
 *
 * New rooms are duels for up to four, in one of two match types:
 *   Free for all   everyone for themselves; last one standing wins
 *   2v2            two teams of two. A team shares one 6,000 HP bar, and
 *                  the better of its two guesses is the team's guess
 * The match type is `config.teams`; the seat limit is `config.size`.
 */

import { MAX_ROUND_SCORE } from './distance';
import { MODES, PRIMARY_PROVIDER, PROVIDERS, formatLabel, formatOf, normalizeConfig } from './modes';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const MAX_PLAYERS = 12;
/** What a new room seats. Rooms opened before this had MAX_PLAYERS seats. */
export const ROOM_SIZE = 4;
export const TEAM_SIZE = 2;
export const MAX_NAME_LENGTH = 20;
export const MAX_ROOM_NAME_LENGTH = 40;

// The modes a room can be set to. 'world' and 'cities' were in this
// list long after MODES stopped having them, and survived only because
// roomConfig filters the list against MODES before using it - so the
// dead ids were invisible here and a real one added to MODES would not
// have been.
//
// Continent and country went with the solo modes of the same names: a
// host choosing where to send people was shown what is covered, and
// that is kept secret (app/lib/geo/modes.js, RETIRED_MODES).
export const ROOM_MODES = ['balanced'];
export const ROOM_ROUND_OPTIONS = [3, 5, 10];
export const ROOM_TIME_OPTIONS = [30, 60, 90, 120, 180];
export const DEFAULT_ROOM_TIME = 60;

export const VARIANTS = {
  classic: {
    id: 'classic',
    label: 'Classic',
    description: 'Highest total score wins.',
  },
  duel: {
    id: 'duel',
    label: 'Duel',
    description: 'Closest guesses deal damage. Last player standing wins.',
  },
};

/**
 * The two match types a host picks between. Both are duels underneath;
 * the numbers in the copy are the rules below.
 */
export const MATCH_TYPES = {
  ffa: {
    id: 'ffa',
    label: 'Free for all',
    summary: '2 to 4 players, everyone for themselves.',
    description: 'Everyone starts on 6,000 health. The best guess each round costs the others health. Last one standing wins.',
  },
  teams: {
    id: 'teams',
    label: '2v2',
    summary: '4 players in two teams of two.',
    description: 'Each team shares 6,000 health, and the better of its two guesses counts. Last team standing wins.',
  },
};

/** The two sides of a 2v2. Every player on a side gets a shade of it. */
export const TEAMS = [
  { id: 0, name: 'Blue', color: '#1d5a9e', shades: ['#1d5a9e', '#9cc4ea'] },
  { id: 1, name: 'Orange', color: '#b84900', shades: ['#b84900', '#ffbe85'] },
];

export const DUEL_START_HP = 6000;
export const REVEAL_SECONDS = 12;
export const FINAL_REVEAL_SECONDS = 8;
export const GUESS_GRACE_MS = 2500;
export const ONLINE_WINDOW_MS = 30 * 1000;
/** A host unseen for this long no longer holds up the room: any player may act for them. */
export const HOST_AWAY_MS = 45 * 1000;
export const LOADING_TIMEOUT_MS = 25 * 1000;
export const ROOM_LISTING_WINDOW_MS = 20 * 60 * 1000;
export const REACTION_EMOJI = ['🔥', '😂', '🎯', '😱', '👏', '🤔'];
export const MAX_REACTIONS_KEPT = 30;

/**
 * The enamels street signs come in, each deep enough for white lettering.
 * No green near the front: on every map the answer is green.
 */
export const PLAYER_COLORS = [
  '#1d5a9e', '#b84900', '#8b2c74', '#35424c', '#7a5a0c', '#0b6b78',
  '#a3243b', '#4c6a1c', '#4a449c', '#8c3b1e', '#56606b', '#6b3f87',
];

// Control characters and the delete character, written as escapes.
const CONTROL_CHARS = new RegExp(`[${String.fromCharCode(0)}-${String.fromCharCode(31)}${String.fromCharCode(127)}]`, 'g');

export function pickColor(index) {
  return PLAYER_COLORS[index % PLAYER_COLORS.length];
}

/** Six characters from an alphabet without look-alikes. */
export function roomCode(random = Math.random) {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input) {
  const code = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === ROOM_CODE_LENGTH ? code : '';
}

/**
 * The placeholder a profile carries until somebody chooses a name.
 *
 * It is stored, not just displayed: a profile created without a name is
 * saved called this. So "is this player still unnamed" is a comparison
 * against this constant, not a check for an empty field, and it is
 * exported so the screens that ask that question do not each carry
 * their own copy of the string.
 */
export const DEFAULT_PLAYER_NAME = 'Player';

/** A player name: printable, trimmed, capped; a fallback when empty. */
export function sanitizeName(input, fallback = DEFAULT_PLAYER_NAME) {
  const cleaned = String(input || '')
    .replace(CONTROL_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH)
    .trim();
  return cleaned || fallback;
}

export function sanitizeRoomName(input, fallback = 'Probably Earth') {
  const cleaned = String(input || '')
    .replace(CONTROL_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_ROOM_NAME_LENGTH)
    .trim();
  return cleaned || fallback;
}

/** "Ada Lovelace" -> "AL", "ada" -> "AD" */
export function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * The games a room can play. Script and Listen share their languages'
 * regions, their scoring and their reveal: one is read and the other is
 * heard. `isLanguageGame` is what the two have in common.
 */
export const GAME_LABELS = Object.freeze({ street: 'Street', script: 'Script', listen: 'Listen' });
export const GAMES = Object.freeze(Object.keys(GAME_LABELS));

/** A game id from any input. Rooms from before games had ids are Street. */
export function gameOf(value, fallback = 'street') {
  return GAMES.includes(value) ? value : fallback;
}

export function isLanguageGame(config) {
  return config?.game === 'script' || config?.game === 'listen';
}

/** The rating ladder a room counts on: a game of its own has its own. */
export function ladderOf({ config, variant } = {}) {
  if (isLanguageGame(config)) return config.game;
  return variant === 'duel' ? 'duel' : 'classic';
}

/**
 * Room settings from any input. A room plays on either imagery, needs a
 * timer so rounds end, and leaves out the modes that are not a shared
 * clock's business: the daily, the cup, the streak, Everywhere, Kidnapped.
 */
export function normalizeRoomConfig(input = {}) {
  const raw = input || {};
  // Rooms open on the default imagery unless the host chose the other;
  // either way the mode list is what that imagery can play.
  const provider = PROVIDERS[raw.provider] ? raw.provider : PRIMARY_PROVIDER;
  const supported = ROOM_MODES.filter((id) => MODES[id]?.providers?.includes(provider));
  const mode = supported.includes(raw.mode) ? raw.mode : supported.includes('balanced') ? 'balanced' : supported[0];
  const config = normalizeConfig({
    ...raw,
    provider,
    mode,
    rounds: ROOM_ROUND_OPTIONS.includes(Number(raw.rounds)) ? Number(raw.rounds) : 5,
    seed: raw.seed,
  });
  // The solo game's timer options differ; rooms have their own list.
  config.time = ROOM_TIME_OPTIONS.includes(Number(raw.time)) ? Number(raw.time) : DEFAULT_ROOM_TIME;
  config.game = gameOf(raw.game);
  // Listen, with the sentence on screen as well: easier, and the way in
  // for anybody who wants to read along.
  config.words = config.game === 'listen' && raw.words === true;
  const variant = VARIANTS[raw.variant] ? raw.variant : 'classic';
  // 2v2 is a duel between two teams. There are no classic teams.
  config.teams = variant === 'duel' && raw.teams === true;
  config.size = config.teams || Number(raw.size) === ROOM_SIZE ? ROOM_SIZE : MAX_PLAYERS;
  const visibility = raw.visibility === 'private' ? 'private' : 'public';
  return { config, variant, visibility };
}

/** Duel damage grows every three rounds so late rounds decide it. */
export function roundMultiplier(index) {
  return 1 + 0.5 * Math.floor(Math.max(0, index) / 3);
}

/**
 * Duel: damage to each player is the gap to the round's best score,
 * times the round multiplier. The best guess takes none.
 */
export function duelDamages(scoresById, index) {
  const scores = Object.values(scoresById);
  const best = scores.length ? Math.max(...scores) : 0;
  const multiplier = roundMultiplier(index);
  const out = {};
  for (const [id, score] of Object.entries(scoresById)) {
    out[id] = Math.max(0, Math.round((best - score) * multiplier));
  }
  return { damages: out, best, multiplier };
}

/** Seats in a room. A room opened before rooms had a size keeps the old limit. */
export function roomSize(config) {
  const size = Number(config?.size);
  return Number.isInteger(size) && size >= 2 && size <= MAX_PLAYERS ? size : MAX_PLAYERS;
}

/** 'teams' or 'ffa', the key into MATCH_TYPES. */
export function matchTypeOf(config) {
  return config?.teams ? 'teams' : 'ffa';
}

/** "2v2", "Free for all", "1v1", or "Classic" for a room from before match types. */
export function describeMatchType({ variant = 'duel', config } = {}) {
  if (variant !== 'duel') return VARIANTS.classic.label;
  if (config?.matchmaking) return '1v1';
  return MATCH_TYPES[matchTypeOf(config)].label;
}

/**
 * Which side a player is on, as a key: a team in 2v2, themselves
 * otherwise. Everything that asks "who is still in" or "who placed
 * where" counts sides, so the two match types share their rules.
 */
export function sideOf(player, teams = false) {
  return teams && (player.team === 0 || player.team === 1) ? `team:${player.team}` : `player:${player.id}`;
}

/**
 * The open team for someone sitting down: the one they asked for if it
 * has a seat, otherwise the emptier one, blue first.
 */
export function openTeam(players, wanted = null) {
  const counts = TEAMS.map((team) => players.filter((p) => p.team === team.id).length);
  if ((wanted === 0 || wanted === 1) && counts[wanted] < TEAM_SIZE) return wanted;
  if (Math.min(...counts) >= TEAM_SIZE) return null;
  return counts[0] <= counts[1] ? 0 : 1;
}

/** Teams for a room that just became a 2v2: alternate by who joined first. */
export function dealTeams(players) {
  return Object.fromEntries(players.map((p, i) => [p.id, i % TEAMS.length]));
}

/** What still stands between this lobby and a start, or '' when it can go. */
export function startBlocker(players, config) {
  if (config?.teams) {
    const even = TEAMS.every((team) => players.filter((p) => p.team === team.id).length === TEAM_SIZE);
    if (!even) return 'need_teams';
  }
  return players.length < 2 ? 'need_players' : '';
}

/**
 * 2v2 damage: a team is as good as its better guess, and both players
 * lose what the team loses. Same gap and multiplier as duelDamages.
 */
export function teamDamages(scoresById, teamById, index) {
  const bestByTeam = {};
  for (const [id, score] of Object.entries(scoresById)) {
    const key = teamById[id];
    bestByTeam[key] = Math.max(bestByTeam[key] ?? 0, score || 0);
  }
  const { damages, best, multiplier } = duelDamages(bestByTeam, index);
  const out = Object.fromEntries(Object.keys(scoresById).map((id) => [id, damages[teamById[id]] || 0]));
  return { damages: out, best, multiplier, bestByTeam };
}

/** Rank guesses by score; equal scores share a rank. */
export function rankGuesses(guesses) {
  const sorted = guesses
    .slice()
    .sort((a, b) => (b.score || 0) - (a.score || 0) || (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  let rank = 0;
  let lastScore = null;
  return sorted.map((g, i) => {
    if (g.score !== lastScore) {
      rank = i + 1;
      lastScore = g.score;
    }
    return { ...g, rank };
  });
}

export function medal(rank) {
  return rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '';
}

/**
 * The round a player was knocked out in: the last one they have a row
 * for, because a player who is out is not in the next. Null while they
 * are still standing.
 */
export function outRoundOf(player, rounds = []) {
  if (!player?.eliminated) return null;
  const played = rounds.filter((r) => r.revealedAt && (r.guesses || []).some((g) => g.playerId === player.id));
  return played.length ? Math.max(...played.map((r) => r.index)) : null;
}

const outRound = (p) => (Number.isInteger(p.outRound) ? p.outRound : -1);

/**
 * Standings for the scoreboard: classic by points, duel by HP. Players
 * who are out of a duel come after everyone still standing, the last
 * one knocked out first (`outRound`, see outRoundOf).
 */
export function sortStandings(players, variant = 'classic') {
  const list = players.slice();
  if (variant === 'duel') {
    list.sort(
      (a, b) =>
        Number(Boolean(a.eliminated)) - Number(Boolean(b.eliminated)) ||
        (b.hp || 0) - (a.hp || 0) ||
        (a.eliminated && b.eliminated ? outRound(b) - outRound(a) : 0) ||
        (Number.isInteger(a.team) && Number.isInteger(b.team) ? a.team - b.team : 0) ||
        (b.score || 0) - (a.score || 0) ||
        String(a.name).localeCompare(String(b.name))
    );
  } else {
    list.sort(
      (a, b) =>
        (b.score || 0) - (a.score || 0) ||
        (b.roundWins || 0) - (a.roundWins || 0) ||
        String(a.name).localeCompare(String(b.name))
    );
  }
  return list;
}

/**
 * Places from standings order. A duel is placed by side: health while
 * standing, then who lasted longer, and equals share a place, so two
 * people knocked out by the same round tie and teammates always do.
 */
export function placeStandings(sorted, { variant = 'classic', teams = false } = {}) {
  const measure = (p) => {
    if (variant !== 'duel') return `points:${p.score || 0}`;
    return p.eliminated ? `out:${outRound(p)}` : `hp:${p.hp || 0}`;
  };
  const places = [];
  const sides = new Set();
  let place = 0;
  let last = null;
  for (const player of sorted) {
    const mine = measure(player);
    const side = sideOf(player, teams);
    // In 2v2 the second teammate is the same finisher, not another one.
    if (mine !== last && !sides.has(side)) {
      place = sides.size + 1;
      last = mine;
    }
    sides.add(side);
    places.push(place);
  }
  return places;
}

/** How many sides are still in it: players, or teams in 2v2. */
export function sidesStanding(players, teams = false) {
  const standing = players.filter((p) => !p.leftAt && !p.eliminated);
  return teams ? new Set(standing.map((p) => sideOf(p, true))).size : standing.length;
}

/**
 * True when the game has no more rounds to play. Pass everyone who ever
 * had a seat: a duel whose other side walked out is over.
 */
export function isGameOver({ variant, teams = false, roundIndex, roundsTotal, players }) {
  if (variant === 'duel' && players.length >= 2 && sidesStanding(players, teams) <= 1) return true;
  return roundIndex + 1 >= roundsTotal;
}

export function maxScoreFor(roundsPlayed) {
  return roundsPlayed * MAX_ROUND_SCORE;
}

/** "In the lobby", "Round 3 of 5", "Finished" */
export function describeRoomStatus(room) {
  if (room.status === 'finished') return 'Finished';
  if (room.status === 'lobby') return 'In the lobby';
  // The room browser's rows carry roundsTotal and no config, so this
  // read config only and printed "Round 1 of ?" on every open room.
  const rounds = room.config?.rounds || room.roundsTotal || 0;
  return rounds ? `Round ${room.roundIndex + 1} of ${rounds}` : `Round ${room.roundIndex + 1}`;
}

export function describeRoomMode(config) {
  if (isLanguageGame(config)) return GAME_LABELS[config.game];
  const mode = MODES[config?.mode];
  // A room made before the region modes were retired still says so in
  // its config; it plays, and reads, as World.
  if (!mode) return config?.mode === 'continent' || config?.mode === 'country' ? MODES.balanced.label : config?.mode || '';
  return mode.label;
}

/** "City streets, No Move, on Apple Look Around": the room card's one line. */
export function describeRoomRules(config) {
  if (isLanguageGame(config)) return config.words ? `${GAME_LABELS[config.game]}, words shown` : GAME_LABELS[config.game];
  const parts = [describeRoomMode(config)];
  if (formatOf(config) !== 'moving') parts.push(formatLabel(config));
  if (config?.provider && config.provider !== PRIMARY_PROVIDER) parts.push(`on ${PROVIDERS[config.provider]?.label || config.provider}`);
  return parts.join(', ');
}
