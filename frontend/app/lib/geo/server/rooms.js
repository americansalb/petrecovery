/**
 * Multiplayer rooms: everything that changes a room.
 *
 * All functions take a store (roomStore.js on Prisma, or the in-memory
 * one for tests) and a clock, and return fresh state. Phase transitions
 * are claimed with a version check, so when several players' polls
 * notice a deadline at the same moment only one request reveals the
 * round or builds the next one; the rest simply re-read.
 *
 * Nothing runs in the background: every request "ticks" the room first,
 * which is enough because someone is always polling a live room.
 *
 * Server only.
 */

import { createHash, randomBytes } from 'node:crypto';
import { accountSeatToken } from './roomSeat';
import { haversineKm, scoreForDistance } from '../distance';
import { randomSeedString } from '../random';
import {
  DUEL_START_HP,
  FINAL_REVEAL_SECONDS,
  GUESS_GRACE_MS,
  HOST_AWAY_MS,
  LOADING_TIMEOUT_MS,
  MAX_REACTIONS_KEPT,
  ONLINE_WINDOW_MS,
  PLAYER_COLORS,
  REACTION_EMOJI,
  REVEAL_SECONDS,
  ROOM_LISTING_WINDOW_MS,
  TEAMS,
  TEAM_SIZE,
  dealTeams,
  describeMatchType,
  describeRoomMode,
  describeRoomRules,
  duelDamages,
  isGameOver,
  isLanguageGame,
  normalizeRoomConfig,
  openTeam,
  outRoundOf,
  pickColor,
  rankGuesses,
  roomCode,
  roomSize,
  roundMultiplier,
  sanitizeName,
  sanitizeRoomName,
  sidesStanding,
  sortStandings,
  startBlocker,
  teamDamages,
} from '../rooms';
import { APPLE_CANDIDATES_PER_ROUND, GeoGameError } from './game';
import { createCandidateSource, GeoSamplerError } from './sampler';
import { checkRoomEntry, recordRoomRound, subjectsForPlayer } from './meter';
import { awardRoomFinish, awardRoomRound, reactionsForProfile } from './points';
import { allReactionEmoji } from '../items';
import { applyRoomRatings, ratingsForRoom } from './profiles';
import { dealListenRound, listenReady } from './listen';
import { createScriptRound, evaluateScriptGuess, ScriptGameError } from './scriptGame';

export class RoomError extends Error {
  constructor(code, message, status = 400) {
    super(message || code);
    this.name = 'RoomError';
    this.code = code;
    this.status = status;
  }
}

/** Listen is only offered once enough languages have a voice (listen.js). */
export async function requireListenReady(store) {
  if (!(await listenReady(store))) throw new RoomError('listen_not_ready', 'Listen is not open yet.', 409);
}

const toMs = (value) => {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Date.parse(value);
  return null;
};

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function newPlayerToken() {
  return randomBytes(24).toString('base64url');
}

const currentRound = (room) => room.rounds.find((r) => r.index === room.roundIndex) || null;
const present = (room) => room.players.filter((p) => !p.leftAt);
const hasGuess = (round, playerId) => Boolean(round?.guesses?.some((g) => g.playerId === playerId));
const isOnline = (player, now) => now - toMs(player.lastSeenAt) < ONLINE_WINDOW_MS;
const isTeams = (room) => room.config?.teams === true;
/** One more than whatever is stored, so writes that cross never lower it. */
const BUMP = { increment: 1 };

async function loadRoom(store, code) {
  const room = code ? await store.getRoomByCode(code) : null;
  if (!room) throw new RoomError('not_found', 'No room with that code', 404);
  return room;
}

function findPlayer(room, token) {
  if (!token) return null;
  const hash = hashToken(token);
  return room.players.find((p) => p.tokenHash === hash && !p.leftAt) || null;
}

/** The host has not been seen for a while: a locked phone, or a closed tab. */
function hostAway(room, now) {
  const host = present(room).find((p) => p.isHost);
  return !host || now - toMs(host.lastSeenAt) >= HOST_AWAY_MS;
}

/**
 * The host, or anyone while the host is away. The room used to wait for
 * the one browser that could press start, so a host whose phone had
 * locked left everybody else sitting in the lobby. The host keeps the
 * room: when they come back the buttons are theirs again.
 */
function requireHost(player, room, now) {
  if (player?.isHost || (player && hostAway(room, now))) return;
  throw new RoomError('not_host', 'Only the host can do that', 403);
}

function uniqueName(name, players) {
  const taken = new Set(players.map((p) => p.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; n < 100; n++) {
    const candidate = `${name.slice(0, 17)} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${name.slice(0, 15)} ${Math.floor(Math.random() * 1000)}`;
}

/**
 * A plain bump: version + activity, no claim.
 *
 * The version is incremented in the database, never written from the
 * snapshot this request read. With four people guessing at once, the
 * slowest request used to put an older number back over a newer one.
 * Browsers ignore a state older than the one they have, so everyone who
 * had seen the newer number stopped updating until the count caught up.
 */
async function touchRoom(store, room, now, extra = {}) {
  await store.updateRoom(room.id, { version: BUMP, lastActiveAt: new Date(now), ...extra });
}

/**
 * Read the room, change it, and write it only if nobody else did in
 * between; otherwise read it again. `change` returns the room fields to
 * write, or null when there is nothing left to do.
 */
async function claimChange(store, code, now, change) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const room = await loadRoom(store, code);
    const data = await change(room);
    if (!data) return room;
    const claimed = await store.updateRoom(
      room.id,
      { lastActiveAt: new Date(now), ...data, version: room.version + 1 },
      { expectVersion: room.version }
    );
    if (claimed) return room;
  }
  throw new RoomError('busy', 'The room changed just now, try again', 409);
}

// ---------------------------------------------------------------------------
// Create, join, leave
// ---------------------------------------------------------------------------

export async function createRoom(store, { name, hostName, settings = {}, profileId = null, subjects = null, now = Date.now(), creationKey = null, teamSeats = null }) {
  const { config, variant, visibility } = normalizeRoomConfig(settings);
  // A rematch keeps the teams: who sat where, by profile.
  if (config.teams && teamSeats) config.teamSeats = teamSeats;
  // The play meter: a person at the day's ceiling, a site past its
  // budget, or on Google a player whose free room game is used and who
  // has no prepaid rounds, does not open a room. The solo allowance is
  // not checked here.
  if (subjects) await checkRoomEntry(store, { subjects, now });
  if (config.game === 'listen') await requireListenReady(store);
  config.seed = randomSeedString();
  let room = null;
  for (let i = 0; i < 6 && !room; i++) {
    const code = roomCode();
    if (await store.getRoomByCode(code)) continue;
    room = await store.createRoom({
      code,
      creationKey,
      name: sanitizeRoomName(name),
      visibility,
      status: 'lobby',
      phase: 'lobby',
      variant,
      config,
      roundIndex: -1,
      version: 1,
      reactions: [],
      retries: 0,
      createdAt: new Date(now),
      lastActiveAt: new Date(now),
    });
  }
  if (!room) throw new RoomError('no_code', 'Could not allocate a room code, try again', 500);
  let token = newPlayerToken();
  let player = await store.createPlayer({
    roomId: room.id,
    tokenHash: hashToken(token),
    name: sanitizeName(hostName, 'Host'),
    color: pickColor(0),
    isHost: true,
    hp: DUEL_START_HP,
    team: config.teams ? openTeam([], teamSeats?.[profileId]) : null,
    profileId: profileId || null,
    ipHash: subjects?.ipHash || null,
    entry: null,
    joinedAt: new Date(now),
    lastSeenAt: new Date(now),
  });
  if (profileId) {
    token = accountSeatToken(room.id, player.id, profileId);
    player = await store.updatePlayer(player.id, { tokenHash: hashToken(token) });
  }
  const fresh = await store.getRoomByCode(room.code);
  return { room: fresh, player, token, state: serialize(fresh, player, now, await ratingsForRoom(store, fresh)) };
}

export async function joinRoom(store, { code, name, profileId = null, subjects = null, now = Date.now(), deferTick = false }) {
  const room = await loadRoom(store, code);
  // A verified account can recover its existing seat on another device
  // or after local storage is cleared. This is not a new player joining
  // mid-duel: health, host rights, guesses and elimination stay unchanged.
  const existing = subjects?.signedIn && profileId
    ? room.players.find((player) => player.profileId === profileId && !player.leftAt)
    : null;
  if (existing) {
    const token = accountSeatToken(room.id, existing.id, profileId);
    const player = await store.updatePlayer(existing.id, { tokenHash: hashToken(token), lastSeenAt: new Date(now) });
    const state = deferTick ? null : await getRoomView(store, { code, token, now });
    return { room: await store.getRoomByCode(code), player, token, state };
  }
  if (room.config?.matchmaking) throw new RoomError('matched_roster', 'This match already has its two players. Find a new match.', 409);
  if (room.status === 'finished') throw new RoomError('finished', 'This game is over', 409);
  if (subjects) await checkRoomEntry(store, { subjects, now });
  if (room.status === 'playing' && room.variant === 'duel') {
    throw new RoomError('duel_in_progress', 'This game has already started. You can play in the next one.', 409);
  }
  // Claim the seat before taking it. Two joins used to read the same
  // snapshot, both pass the cap check, and both create a player: a
  // twelve-seat room could hold thirteen, two players could share a map
  // colour and be indistinguishable on the reveal, and two could be
  // handed the same display name.
  let seat = null;
  let current = room;
  for (let attempt = 0; attempt < 4 && !seat; attempt++) {
    if (attempt) current = await loadRoom(store, code);
    const here = present(current);
    const seats = roomSize(current.config);
    if (here.length >= seats) throw new RoomError('room_full', `This room is full (${seats} players)`, 409);
    const claimed = await store.updateRoom(
      current.id,
      { version: current.version + 1, lastActiveAt: new Date(now) },
      { expectVersion: current.version }
    );
    if (claimed) seat = here;
  }
  if (!seat) throw new RoomError('busy', 'The room changed just now, try again', 409);
  const players = seat;
  const used = new Set(players.map((p) => p.color));
  const color = PLAYER_COLORS.find((c) => !used.has(c)) || pickColor(current.players.length);
  let token = newPlayerToken();
  let player = await store.createPlayer({
    roomId: current.id,
    tokenHash: hashToken(token),
    name: uniqueName(sanitizeName(name), players),
    color,
    isHost: players.length === 0,
    hp: DUEL_START_HP,
    team: isTeams(current) ? openTeam(players, current.config.teamSeats?.[profileId]) : null,
    profileId: profileId || null,
    ipHash: subjects?.ipHash || null,
    entry: null,
    joinedAt: new Date(now),
    lastSeenAt: new Date(now),
  });
  if (profileId) {
    token = accountSeatToken(current.id, player.id, profileId);
    player = await store.updatePlayer(player.id, { tokenHash: hashToken(token) });
  }
  const fresh = await store.getRoomByCode(code);
  return { room: fresh, player, token, state: serialize(fresh, player, now, await ratingsForRoom(store, fresh)) };
}

async function leaveRoom(store, room, me, now) {
  await store.updatePlayer(me.id, { leftAt: new Date(now), isHost: false });
  if (me.isHost) {
    const others = present(room).filter((p) => p.id !== me.id);
    const heir = others.find((p) => isOnline(p, now)) || others[0];
    if (heir) await store.updatePlayer(heir.id, { isHost: true });
  }
  await touchRoom(store, room, now);
}

// ---------------------------------------------------------------------------
// The clock: reveal on deadline, advance after the reveal, recover a stall
// ---------------------------------------------------------------------------

export async function tick(store, room, now, fetchImpl) {
  // Everyone on the other side left: there is nobody to play, so the
  // game is over now, not after a round against an empty table.
  if (room.status === 'playing' && room.variant === 'duel' && ['guessing', 'locating'].includes(room.phase) &&
      room.players.some((p) => p.leftAt) && room.players.length >= 2 && sidesStanding(room.players, isTeams(room)) <= 1) {
    return finishRoom(store, room, now);
  }
  if (room.phase === 'guessing') {
    const round = currentRound(room);
    // The browser that found this round's place has claimed the phase and
    // is still writing the place down. If it never does, the room's own
    // clock ends the round.
    if (round && !round.deadline && !(room.phaseEndsAt && now >= toMs(room.phaseEndsAt))) return room;
    const deadline = toMs(round?.deadline);
    const online = present(room).filter((p) => !p.eliminated && isOnline(p, now));
    const everyoneGuessed = online.length > 0 && online.every((p) => hasGuess(round, p.id));
    if (!round || !deadline || now >= deadline || everyoneGuessed) {
      return revealRound(store, room, now);
    }
    return room;
  }
  if (room.phase === 'reveal' && room.phaseEndsAt && now >= toMs(room.phaseEndsAt)) {
    return advanceRound(store, room, now, fetchImpl);
  }
  if (room.phase === 'locating' && room.phaseEndsAt && now >= toMs(room.phaseEndsAt)) {
    // Nobody's browser found Look Around imagery among the places offered:
    // offer the next ones, same round, and wait again.
    const round = currentRound(room);
    const retries = (room.retries || 0) + 1;
    const candidates = appleCandidates(room.config, room.roundIndex, retries);
    const claimed = await store.updateRoom(
      room.id,
      { phaseEndsAt: new Date(now + LOCATING_TIMEOUT_MS), lastError: 'No Look Around imagery at the places tried. Trying more.', retries, version: room.version + 1 },
      { expectVersion: room.version }
    );
    if (claimed && round && candidates.length) {
      await store.updateRound(round.id, { candidates, lat: candidates[0].lat, lng: candidates[0].lng, startedAt: new Date(now) });
    }
    return store.getRoomByCode(room.code);
  }
  if (room.phase === 'loading' && room.phaseEndsAt && now >= toMs(room.phaseEndsAt)) {
    // The request that claimed the build died mid-probe. Hand it back.
    // Claimed, like every other phase change: a second poll that noticed
    // the same stall must not undo the build the first one restarted.
    const fallbackPhase = room.roundIndex < 0 ? 'lobby' : 'reveal';
    await store.updateRoom(room.id, {
      phase: fallbackPhase,
      status: room.roundIndex < 0 ? 'lobby' : 'playing',
      phaseEndsAt: new Date(now),
      lastError: 'The round took too long to build. Trying again.',
      retries: (room.retries || 0) + 1,
      version: room.version + 1,
    }, { expectVersion: room.version });
    return store.getRoomByCode(room.code);
  }
  return room;
}

/** Score everyone, apply damage, and open the reveal. Claimed by version. */
async function revealRound(store, room, now) {
  const round = currentRound(room);
  if (!round) {
    await store.updateRoom(room.id, { phase: 'reveal', phaseEndsAt: new Date(now), version: room.version + 1 }, { expectVersion: room.version });
    return store.getRoomByCode(room.code);
  }
  const players = present(room).filter((p) => !p.eliminated);
  const guesses = players.map((p) => {
    const existing = round.guesses.find((g) => g.playerId === p.id);
    return existing
      ? { ...existing, player: p, isNew: false }
      : { playerId: p.id, player: p, lat: null, lng: null, distanceKm: null, score: 0, damage: 0, timedOut: true, isNew: true };
  });

  const isDuel = room.variant === 'duel';
  const teams = isTeams(room);
  const teamById = Object.fromEntries(players.map((p) => [p.id, p.team ?? 0]));
  let updates = [];
  function recomputeUpdates() {
    const scoresById = Object.fromEntries(guesses.map((g) => [g.playerId, g.score || 0]));
    const { damages, best } = !isDuel
      ? { damages: {}, best: Math.max(0, ...Object.values(scoresById)) }
      : teams ? teamDamages(scoresById, teamById, round.index) : duelDamages(scoresById, round.index);
    updates = players.map((p) => {
      const score = scoresById[p.id] || 0;
      const damage = isDuel ? damages[p.id] || 0 : 0;
      const hp = isDuel ? Math.max(0, (p.hp ?? DUEL_START_HP) - damage) : p.hp;
      return {
        id: p.id,
        data: {
          score: (p.score || 0) + score,
          roundWins: (p.roundWins || 0) + (score > 0 && score === best ? 1 : 0),
          hp,
          eliminated: isDuel ? hp <= 0 : false,
        },
        damage,
      };
    });
  }
  recomputeUpdates();

  const after = room.players.map((p) => {
    const u = updates.find((x) => x.id === p.id);
    return u ? { ...p, ...u.data } : p;
  });
  const last = isGameOver({ variant: room.variant, teams, roundIndex: room.roundIndex, roundsTotal: room.config.rounds, players: after });
  const phaseEndsAt = new Date(now + (last ? FINAL_REVEAL_SECONDS : REVEAL_SECONDS) * 1000);

  const claimed = await store.updateRoom(
    room.id,
    { phase: 'reveal', phaseEndsAt, lastActiveAt: new Date(now), version: room.version + 1 },
    { expectVersion: room.version }
  );
  if (!claimed) return store.getRoomByCode(room.code);

  // The claim is the serialization point, and everything above was
  // computed from a snapshot taken before it. A guess written in that
  // window used to be overwritten with a timed-out row: the real
  // coordinates were destroyed in the database, the player scored zero
  // for a guess their own browser had been told was accepted, and in a
  // duel they took full damage for it and could be eliminated by it.
  // So the scores are recomputed here, from the rows as they actually
  // stand now.
  const settled = currentRound(await store.getRoomByCode(room.code)) || round;
  for (const g of guesses) {
    const landed = settled.guesses.find((row) => row.playerId === g.playerId);
    if (!landed || !g.isNew) continue;
    Object.assign(g, landed, { player: g.player, isNew: false });
  }
  recomputeUpdates();

  // Points for the round (docs/GEO.md, "Points and cosmetics"); the
  // ledger's refs make a repeat harmless, and a failure costs nothing.
  let earned = {};
  try {
    earned = await awardRoomRound(store, room, round, guesses, now);
  } catch (error) {
    console.error('[geo/rooms] round points', error?.message || error);
  }
  for (const u of updates) {
    const before = players.find((p) => p.id === u.id)?.pointsEarned || 0;
    u.data.pointsEarned = before + (earned[u.id] || 0);
  }

  for (const g of guesses) {
    const u = updates.find((x) => x.id === g.playerId);
    if (g.isNew) {
      await store.createGuessIfAbsent({ roundId: round.id, playerId: g.playerId, lat: null, lng: null, distanceKm: null, score: 0, damage: u?.damage || 0, timedOut: true, submittedAt: new Date(now) });
    } else if (isDuel) {
      await store.upsertGuess({ roundId: round.id, playerId: g.playerId, damage: u?.damage || 0 });
    }
  }
  for (const u of updates) await store.updatePlayer(u.id, u.data);
  await store.updateRound(round.id, { revealedAt: new Date(now) });
  return store.getRoomByCode(room.code);
}

/**
 * A message fit to put on a room screen. The game's own errors are
 * written for players; anything else is logged and replaced, because
 * this string reaches everyone in the room and everyone holding its
 * code, and a Prisma or Google message names models, fields, keys and
 * project state.
 */
function roomSafeError(error, tag) {
  if (error instanceof GeoGameError || error instanceof GeoSamplerError) return error.message;
  // Of the language games' errors only this one is written for a player:
  // the others name a language or a setting.
  if (error instanceof ScriptGameError && error.code === 'no_audio') return error.message;
  console.error(tag, error?.message || error);
  return 'Could not start the next round. Trying again.';
}

/** The game is over: claim the ending once, then rate it and pay it out. */
async function finishRoom(store, room, now) {
  const claimed = await store.updateRoom(
    room.id,
    { status: 'finished', phase: 'finished', phaseEndsAt: null, lastActiveAt: new Date(now), version: room.version + 1 },
    { expectVersion: room.version }
  );
  if (claimed) {
    const finished = await store.getRoomByCode(room.code);
    try {
      await applyRoomRatings(store, finished, now);
    } catch (error) {
      console.error('[geo/rooms] rating failed', error?.message || error);
    }
    // Points for finishing, by placement among those who stayed.
    try {
      const earned = await awardRoomFinish(store, finished, now);
      for (const p of finished.players) {
        if (earned[p.id]) await store.updatePlayer(p.id, { pointsEarned: (p.pointsEarned || 0) + earned[p.id] });
      }
    } catch (error) {
      console.error('[geo/rooms] finish points', error?.message || error);
    }
  }
  return store.getRoomByCode(room.code);
}

/** After a reveal: finish, or claim the build of the next round. */
async function advanceRound(store, room, now, fetchImpl) {
  const over = isGameOver({ variant: room.variant, teams: isTeams(room), roundIndex: room.roundIndex, roundsTotal: room.config.rounds, players: room.players });
  if (over) return finishRoom(store, room, now);
  const claimed = await store.updateRoom(
    room.id,
    { status: 'playing', phase: 'loading', phaseEndsAt: new Date(now + LOADING_TIMEOUT_MS), lastActiveAt: new Date(now), version: room.version + 1 },
    { expectVersion: room.version }
  );
  if (!claimed) return store.getRoomByCode(room.code);
  return buildRound(store, await store.getRoomByCode(room.code), room.roundIndex + 1, now, fetchImpl);
}

/** How long a room waits for someone's browser to find Look Around imagery. */
export const LOCATING_TIMEOUT_MS = 25000;

/**
 * Apple rooms: the places to try for a round, in the seeded order, with
 * the country and city kept server-side so the round can be filled in
 * once a browser reports which one has imagery. `attempt` skips past
 * places that were already tried.
 */
function appleCandidates(config, index, attempt = 0) {
  const source = createCandidateSource(config, index);
  const skip = Math.max(0, Math.min(20, Math.floor(Number(attempt) || 0))) * APPLE_CANDIDATES_PER_ROUND;
  for (let i = 0; i < skip; i++) if (!source.next()) break;
  const out = [];
  for (let i = 0; i < APPLE_CANDIDATES_PER_ROUND; i++) {
    const c = source.next();
    if (!c) break;
    out.push({
      lat: Math.round(c.lat * 1e6) / 1e6,
      lng: Math.round(c.lng * 1e6) / 1e6,
      cc: c.country?.cca2 || '',
      cn: c.country?.name || '',
      cf: c.country?.flag || '',
      city: c.city || '',
      sizeKm: source.sizeKm,
    });
  }
  return out;
}

/** Offer the round's places and wait for a browser to find one. */
async function buildRound(store, room, index, now, fetchImpl) {
  // A build that died after writing its round left the row behind, and a
  // second row for the same round is refused. Fill in the one there is.
  const left = room.rounds.find((r) => r.index === index);
  const writeRound = ({ roomId, ...data }) => (left ? store.updateRound(left.id, data) : store.createRound({ roomId, ...data }));
  try {
    if (isLanguageGame(room.config)) {
      const asked = Date.now();
      const sample = room.config.game === 'listen'
        ? await dealListenRound(store, room, index, now)
        : createScriptRound({ config: { rounds: room.config.rounds, seed: room.config.seed }, roundIndex: index, now });
      // The clock starts when there is something to hear, not when the
      // server set out to make it.
      now += Date.now() - asked;
      await writeRound({
        roomId: room.id, index, panoId: '', heading: 0,
        lat: 0, lng: 0, sizeKm: 20000,
        stats: { script: sample },
        startedAt: new Date(now), deadline: new Date(now + room.config.time * 1000),
      });
      await store.updateRoom(room.id, {
        status: 'playing', phase: 'guessing', roundIndex: index,
        phaseEndsAt: null, lastError: null, lastActiveAt: new Date(now), version: BUMP,
      });
      return store.getRoomByCode(room.code);
    }
    {
      // No server-side probe exists for Look Around: offer places and let
      // a browser find one (the locate action), then everyone opens it.
      const candidates = appleCandidates(room.config, index, room.retries || 0);
      if (!candidates.length) throw new RoomError('no_candidates', 'No places to try for this mode', 422);
      const first = candidates[0];
      await writeRound({
        roomId: room.id,
        index,
        panoId: '',
        heading: 0,
        lat: first.lat,
        lng: first.lng,
        countryCode: first.cc || null,
        countryName: first.cn || null,
        countryFlag: first.cf || null,
        city: first.city || null,
        imageDate: null,
        sizeKm: first.sizeKm,
        stats: null,
        candidates,
        startedAt: new Date(now),
        deadline: null,
      });
      await store.updateRoom(room.id, {
        status: 'playing',
        phase: 'locating',
        roundIndex: index,
        phaseEndsAt: new Date(now + LOCATING_TIMEOUT_MS),
        lastError: null,
        lastActiveAt: new Date(now),
        version: BUMP,
      });
      return store.getRoomByCode(room.code);
    }
  } catch (error) {
    const fresh = await store.getRoomById(room.id);
    const backToLobby = index === 0;
    await store.updateRoom(room.id, {
      status: backToLobby ? 'lobby' : 'playing',
      phase: backToLobby ? 'lobby' : 'reveal',
      // A reveal that is already over retries on the next poll.
      phaseEndsAt: backToLobby ? null : new Date(now + 3000),
      // Only the game's own errors are safe to show: everything else
      // here is Prisma's or an upstream's, and this string is rendered
      // to every player and to anyone holding the room's code.
      lastError: roomSafeError(error, '[geo/rooms] build'),
      retries: (fresh.retries || 0) + 1,
      lastActiveAt: new Date(now),
      version: BUMP,
    });
  }
  return store.getRoomByCode(room.code);
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

export const MIN_PLAYERS_TO_START = 2;

async function startRoom(store, room, now, fetchImpl) {
  if (room.status !== 'lobby') throw new RoomError('already_started', 'The game has already started', 409);
  if (present(room).length < MIN_PLAYERS_TO_START) {
    throw new RoomError('need_players', 'A room needs at least two players to start. Share the code.', 409);
  }
  if (startBlocker(present(room), room.config) === 'need_teams') {
    throw new RoomError('need_teams', '2v2 needs four players, two on each team.', 409);
  }
  const claimed = await store.updateRoom(
    room.id,
    { status: 'playing', phase: 'loading', phaseEndsAt: new Date(now + LOADING_TIMEOUT_MS), lastActiveAt: new Date(now), version: room.version + 1 },
    { expectVersion: room.version }
  );
  if (!claimed) throw new RoomError('busy', 'The room changed just now, try again', 409);
  return buildRound(store, await store.getRoomByCode(room.code), 0, now, fetchImpl);
}

async function submitGuess(store, room, me, body, now) {
  if (room.phase !== 'guessing') throw new RoomError('not_guessing', 'There is no round to guess right now', 409);
  if (me.eliminated) throw new RoomError('eliminated', 'You are out of this duel', 403);
  const round = currentRound(room);
  if (!round) throw new RoomError('no_round', 'No round is open', 409);
  if (hasGuess(round, me.id)) throw new RoomError('already_guessed', 'You already guessed this round', 409);
  if (round.deadline && now > toMs(round.deadline) + GUESS_GRACE_MS) throw new RoomError('too_late', 'Time was up for this round', 409);
  if (round.revealedAt) throw new RoomError('too_late', 'That round was already revealed', 409);
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  if (body?.lat == null || body?.lng == null || body.lat === '' || body.lng === '' || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new RoomError('bad_guess', 'A guess needs a latitude and a longitude', 400);
  }
  const scripted = isLanguageGame(room.config)
    ? evaluateScriptGuess({ token: round.stats.script.token, guess: { lat, lng }, now })
    : null;
  const distanceKm = scripted ? scripted.distanceKm : haversineKm({ lat, lng }, { lat: round.lat, lng: round.lng });
  const score = scripted ? scripted.score : scoreForDistance(distanceKm, round.sizeKm);
  await store.upsertGuess({ roundId: round.id, playerId: me.id, lat, lng, distanceKm, score, damage: 0, timedOut: false, submittedAt: new Date(now) });
  await touchRoom(store, room, now);
  return store.getRoomByCode(room.code);
}

/**
 * Apple rooms: a browser found Look Around imagery at one of the places
 * offered. The first report wins (claimed by version); the round takes
 * that place and the clock starts for everyone.
 */
async function locateRound(store, room, me, body, now) {
  if (room.phase !== 'locating') throw new RoomError('not_locating', 'This round already has its place', 409);
  const round = currentRound(room);
  const candidates = Array.isArray(round?.candidates) ? round.candidates : [];
  const index = Number(body?.index);
  if (!round || !Number.isInteger(index) || index < 0 || index >= candidates.length) {
    throw new RoomError('bad_candidate', 'That is not one of the places offered', 400);
  }
  const deadline = new Date(now + room.config.time * 1000);
  const claimed = await store.updateRoom(
    room.id,
    { phase: 'guessing', phaseEndsAt: deadline, lastActiveAt: new Date(now), version: room.version + 1 },
    { expectVersion: room.version }
  );
  if (!claimed) throw new RoomError('not_locating', 'Someone else placed this round first', 409);
  const c = candidates[index];
  await store.updateRound(round.id, {
    lat: c.lat,
    lng: c.lng,
    countryCode: c.cc || null,
    countryName: c.cn || null,
    countryFlag: c.cf || null,
    city: c.city || null,
    sizeKm: c.sizeKm || round.sizeKm,
    startedAt: new Date(now),
    deadline,
  });
  await recordRoomRound(store, await store.getRoomById(room.id), now);
  return store.getRoomByCode(room.code);
}

async function react(store, room, me, emoji, now) {
  if (!allReactionEmoji(REACTION_EMOJI).includes(emoji)) throw new RoomError('bad_reaction', 'Pick one of the offered reactions', 400);
  // Added to the list as it stands, so two people reacting in the same
  // moment are both seen.
  await claimChange(store, room.code, now, (current) => ({
    reactions: [...(Array.isArray(current.reactions) ? current.reactions : []), { p: me.id, n: me.name, e: emoji, at: now }].slice(-MAX_REACTIONS_KEPT),
  }));
  return store.getRoomByCode(room.code);
}

// ---------------------------------------------------------------------------
// The lobby: match type, teams, and an empty chair
// ---------------------------------------------------------------------------

/**
 * These take the lock that joining takes (roomCreation.js): somebody
 * sitting down while the teams are being dealt would otherwise be
 * counted into a side that is about to change.
 */
const LOBBY_ACTIONS = {
  setup: (store, room, me, body, now) => setMatchType(store, room, body, now),
  team: (store, room, me, body, now) => changeTeam(store, room, me, body, now),
  shuffle: (store, room, me, body, now) => shuffleTeams(store, room, now),
  remove: (store, room, me, body, now) => removePlayer(store, room, me, body, now),
};

function requireLobby(room) {
  if (room.status !== 'lobby') throw new RoomError('already_started', 'The game has already started', 409);
  if (room.config?.matchmaking) throw new RoomError('matched_roster', 'Matched games keep their settings.', 409);
}

async function seatTeams(store, players, teamById) {
  for (const p of players) {
    if ((p.team ?? null) !== teamById[p.id]) await store.updatePlayer(p.id, { team: teamById[p.id] });
  }
}

/** Free for all or 2v2, changed while everyone is still in the lobby. */
async function setMatchType(store, room, body, now) {
  requireLobby(room);
  const teams = body?.teams === true;
  let seated = null;
  await claimChange(store, room.code, now, (current) => {
    requireLobby(current);
    if (current.variant !== 'duel') throw new RoomError('classic_room', 'This room cannot change its match type.', 409);
    if (isTeams(current) === teams) return null;
    if (present(current).length > TEAMS.length * TEAM_SIZE) throw new RoomError('too_many', '2v2 is for four players.', 409);
    seated = present(current);
    const { teamSeats, ...config } = current.config;
    return { config: { ...config, teams, size: roomSize(teams ? { size: TEAMS.length * TEAM_SIZE } : config) } };
  });
  if (seated) {
    const dealt = teams ? dealTeams(seated) : {};
    await seatTeams(store, seated, Object.fromEntries(seated.map((p) => [p.id, teams ? dealt[p.id] : null])));
    await touchRoom(store, room, now);
  }
  return store.getRoomByCode(room.code);
}

/**
 * Change teams: into an open seat with { team }, or places swapped with
 * somebody on the other side with { with: playerId }.
 */
async function changeTeam(store, room, me, body, now) {
  requireLobby(room);
  let moves = null;
  await claimChange(store, room.code, now, (current) => {
    requireLobby(current);
    if (!isTeams(current)) throw new RoomError('no_teams', 'This room is not a 2v2.', 409);
    const seated = present(current);
    const mine = seated.find((p) => p.id === me.id);
    const other = body?.with ? seated.find((p) => p.id === body.with) : null;
    if (body?.with && !other) throw new RoomError('no_player', 'That player has left the room.', 409);
    const wanted = other ? other.team : Number(body?.team);
    if (!TEAMS.some((team) => team.id === wanted)) throw new RoomError('bad_team', 'Pick one of the two teams.', 400);
    if (wanted === mine.team) return null;
    if (other) moves = { [mine.id]: other.team, [other.id]: mine.team };
    else {
      if (openTeam(seated.filter((p) => p.id !== mine.id), wanted) !== wanted) throw new RoomError('team_full', 'That team already has two players.', 409);
      moves = { [mine.id]: wanted };
    }
    return {};
  });
  if (moves) {
    for (const [id, team] of Object.entries(moves)) await store.updatePlayer(id, { team });
    await touchRoom(store, room, now);
  }
  return store.getRoomByCode(room.code);
}

/** Deal the teams again, to a split that is not the one on the table. */
async function shuffleTeams(store, room, now, random = Math.random) {
  requireLobby(room);
  let seated = null;
  await claimChange(store, room.code, now, (current) => {
    requireLobby(current);
    if (!isTeams(current)) throw new RoomError('no_teams', 'This room is not a 2v2.', 409);
    seated = present(current);
    return {};
  });
  const pairs = (teamById) => seated.map((p) => seated.map((q) => Number(teamById[p.id] === teamById[q.id])).join('')).join('|');
  const before = pairs(Object.fromEntries(seated.map((p) => [p.id, p.team])));
  let dealt = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const order = seated.map((p) => [random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    dealt = dealTeams(order);
    if (seated.length < 3 || pairs(dealt) !== before) break;
  }
  await seatTeams(store, seated, dealt);
  await touchRoom(store, room, now);
  return store.getRoomByCode(room.code);
}

/** The host frees a seat, for someone who joined and then wandered off. */
async function removePlayer(store, room, me, body, now) {
  requireLobby(room);
  const target = present(room).find((p) => p.id === body?.playerId);
  if (!target) return room;
  if (target.id === me.id || target.isHost) throw new RoomError('bad_player', 'That player cannot be removed.', 400);
  await store.updatePlayer(target.id, { leftAt: new Date(now) });
  await touchRoom(store, room, now);
  return store.getRoomByCode(room.code);
}

async function rematch(store, room, me, now) {
  if (room.status !== 'finished') throw new RoomError('not_finished', 'The game is still on', 409);
  if (room.rematchCode) {
    return { rematch: { code: room.rematchCode } };
  }
  // A rematch is a new game: it goes through the play meter's door like
  // any other room, with the player's profile and address as they were.
  // Claim the right to open it before opening it. Two clicks used to
  // both see rematchCode null, both create a room, and the second
  // overwrite the first: the host's reply carried her room's code and
  // token while everyone else followed the room's rematchCode to the
  // other one, so she sat alone and the rest sat in a room whose only
  // host record she had no token for. The orphan also burned a second
  // room game from her daily allowance.
  const claimed = await store.updateRoom(
    room.id,
    { version: room.version + 1, lastActiveAt: new Date(now) },
    { expectVersion: room.version }
  );
  if (!claimed) {
    const settled = await store.getRoomByCode(room.code);
    if (settled?.rematchCode) return { rematch: { code: settled.rematchCode } };
    throw new RoomError('busy', 'The room changed just now, try again', 409);
  }
  const subjects = me.profileId || me.ipHash ? await subjectsForPlayer(store, me) : null;
  const created = await createRoom(store, {
    name: room.name,
    hostName: me.name,
    settings: { ...room.config, variant: room.variant, visibility: room.visibility },
    profileId: me.profileId || null,
    subjects,
    now,
    teamSeats: isTeams(room) ? Object.fromEntries(room.players.filter((p) => p.profileId).map((p) => [p.profileId, p.team])) : null,
  });
  await touchRoom(store, room, now, { rematchCode: created.room.code });
  return { rematch: { code: created.room.code, token: created.token, playerId: created.player.id } };
}

/** One entry point for everything a joined player can do. */
export async function roomAction(store, { code, token, action, body = {}, now = Date.now(), fetchImpl }) {
  let room = await loadRoom(store, code);
  room = await tick(store, room, now, fetchImpl);
  const me = findPlayer(room, token);
  if (!me) throw new RoomError('not_a_player', 'Join the room first', 401);
  await store.updatePlayer(me.id, { lastSeenAt: new Date(now) });

  let extra = null;
  switch (action) {
    case 'start':
      requireHost(me, room, now);
      room = await startRoom(store, room, now, fetchImpl);
      break;
    case 'guess':
      room = await submitGuess(store, room, me, body, now);
      room = await tick(store, room, now, fetchImpl);
      break;
    case 'team':
    case 'setup':
    case 'shuffle':
    case 'remove':
      // Anybody may pick their own team; the rest is the host's.
      if (action !== 'team') requireHost(me, room, now);
      room = await store.withMatchmakingLock((locked) => LOBBY_ACTIONS[action](locked, room, me, body, now));
      break;
    case 'next': {
      requireHost(me, room, now);
      if (room.config?.matchmaking) throw new RoomError('automatic_match', 'Matched games advance automatically.', 403);
      // Skip what the host was actually looking at. roomAction ticks
      // first, so the clock can move the room inside this same request:
      // a reveal countdown expiring here used to advance to the next
      // round and then be skipped straight past it, revealing a
      // brand-new round nobody had seen with everyone timed out.
      //
      // The phase, not the version. The version moves for reasons that
      // have nothing to do with the phase - another player's guess, a
      // reaction - and pinning to it refused ordinary clicks.
      const seenPhase = typeof body?.phase === 'string' ? body.phase : '';
      const seenRound = Number(body?.roundIndex);
      const movedOn =
        (seenPhase && seenPhase !== room.phase) ||
        (Number.isFinite(seenRound) && seenRound !== room.roundIndex);
      if (movedOn) throw new RoomError('moved_on', 'The room already moved on', 409);
      if (room.phase === 'guessing') room = await revealRound(store, room, now);
      else if (room.phase === 'reveal') room = await advanceRound(store, room, now, fetchImpl);
      else throw new RoomError('nothing_to_skip', 'Nothing to move on from right now', 409);
      break;
    }
    case 'locate':
      room = await locateRound(store, room, me, body, now);
      break;
    case 'react':
      room = await react(store, room, me, body?.emoji, now);
      break;
    case 'leave':
      await leaveRoom(store, room, me, now);
      room = await tick(store, await store.getRoomByCode(code), now, fetchImpl);
      break;
    case 'rematch':
      requireHost(me, room, now);
      extra = await rematch(store, room, me, now);
      room = await store.getRoomByCode(code);
      break;
    default:
      throw new RoomError('unknown_action', `Unknown action: ${action}`, 400);
  }
  const meFresh = findPlayer(room, token);
  return { state: serialize(room, meFresh, now, await ratingsForRoom(store, room), await extrasFor(store, meFresh)), ...(extra || {}) };
}

/** What only the asking player sees: the reactions they may send. */
async function extrasFor(store, me) {
  try {
    return { reactions: await reactionsForProfile(store, me?.profileId || null) };
  } catch {
    return { reactions: [...REACTION_EMOJI] };
  }
}

/** The room as one player sees it, after moving the clock. */
export async function getRoomView(store, { code, token, now = Date.now(), fetchImpl }) {
  let room = await loadRoom(store, code);
  room = await tick(store, room, now, fetchImpl);
  // Finishing the game and rating it are separate transactions. A transient
  // database error must not permanently strand an otherwise completed match.
  if (room.status === 'finished' && !room.ratedAt) {
    try {
      await applyRoomRatings(store, room, now);
      room = await store.getRoomByCode(code);
    } catch (error) { console.error('[geo/rooms] rating retry failed', error?.message || error); }
  }
  const me = findPlayer(room, token);
  if (me && now - toMs(me.lastSeenAt) > 5000) {
    await store.updatePlayer(me.id, { lastSeenAt: new Date(now) });
    me.lastSeenAt = new Date(now);
  }
  return serialize(room, me, now, await ratingsForRoom(store, room), await extrasFor(store, me));
}

export async function listRooms(store, { now = Date.now() } = {}) {
  const rooms = await store.listPublicRooms({ since: now - ROOM_LISTING_WINDOW_MS });
  return rooms.map((room) => ({
    code: room.code,
    name: room.name,
    variant: room.variant,
    status: room.status,
    phase: room.phase,
    roundIndex: room.roundIndex,
    roundsTotal: room.config?.rounds || 0,
    time: room.config?.time || 0,
    provider: room.config?.provider || 'google',
    mode: describeRoomMode(room.config),
    rules: describeRoomRules(room.config),
    match: describeMatchType(room),
    players: present(room).length,
    maxPlayers: roomSize(room.config),
    createdAt: toMs(room.createdAt),
  }));
}

// ---------------------------------------------------------------------------
// What the browser gets
// ---------------------------------------------------------------------------

function revealOf(round, room) {
  // Use the round's creation time to decode after the match: the server owns
  // this token and the stored result must remain viewable after token expiry.
  const scriptResult = isLanguageGame(room.config) && round.stats?.script
    ? evaluateScriptGuess({ token: round.stats.script.token, now: toMs(round.startedAt) })
    : null;
  return {
    index: round.index,
    scriptAnswer: scriptResult?.answer || null,
    // Listen: what was said, now that it can be read, and heard again.
    heard: scriptResult && round.stats.script.clips
      ? { text: scriptResult.text, script: scriptResult.answer.script, clips: round.stats.script.clips, token: round.stats.script.clipToken }
      : null,
    answer: {
      lat: round.lat,
      lng: round.lng,
      country: round.countryCode || round.countryName ? { code: round.countryCode || '', name: round.countryName || '', flag: round.countryFlag || '' } : null,
      city: round.city || '',
      date: round.imageDate || '',
    },
    sizeKm: round.sizeKm,
    multiplier: room.variant === 'duel' ? roundMultiplier(round.index) : 1,
    guesses: rankGuesses(
      (round.guesses || []).map((g) => ({
        playerId: g.playerId,
        lat: g.lat,
        lng: g.lng,
        distanceKm: g.distanceKm,
        score: g.score || 0,
        damage: g.damage || 0,
        timedOut: Boolean(g.timedOut),
      }))
    ),
  };
}

/**
 * The phase as a browser should show it.
 *
 * A phase is claimed first and filled in after, and with four browsers
 * polling somebody is always reading in between. Two of those gaps were
 * visible: a round placed by one browser reached the others before its
 * place did, so they opened Look Around at the wrong one; and a reveal
 * arrived without its damage, so the bars moved a poll later than the
 * scores. Until the details are written the room is still in the phase
 * it is leaving. If they never are, the clock moves the room on.
 */
function shownPhase(room, now) {
  const current = currentRound(room);
  if (room.phase === 'guessing' && current && !current.deadline) return 'locating';
  if (room.phase === 'reveal' && current?.deadline && !current.revealedAt && now < toMs(room.phaseEndsAt)) return 'guessing';
  return room.phase;
}

/** In 2v2 a team is one colour, in two shades so its two pins can be told apart. */
function shownColor(room, player) {
  const team = isTeams(room) ? TEAMS.find((t) => t.id === player.team) : null;
  if (!team) return player.color;
  const seat = room.players.filter((p) => p.team === player.team && !p.leftAt).findIndex((p) => p.id === player.id);
  return team.shades[Math.max(0, seat) % team.shades.length];
}

export function serialize(stored, me, now = Date.now(), ratings = {}, extras = {}) {
  const phase = shownPhase(stored, now);
  const room = phase === stored.phase ? stored : { ...stored, phase };
  const current = currentRound(room);
  const teams = isTeams(room);
  const players = sortStandings(
    present(room).map((p) => {
      const rating = p.profileId ? ratings[p.profileId] || null : null;
      const rated = Number.isFinite(p.ratingBefore) && Number.isFinite(p.ratingAfter);
      return {
        id: p.id,
        name: p.name,
        color: shownColor(room, p),
        team: teams ? p.team ?? 0 : null,
        isHost: Boolean(p.isHost),
        score: p.score || 0,
        hp: p.hp ?? DUEL_START_HP,
        eliminated: Boolean(p.eliminated),
        outRound: outRoundOf(p, room.rounds),
        roundWins: p.roundWins || 0,
        online: isOnline(p, now),
        guessed: room.phase === 'guessing' && hasGuess(current, p.id),
        you: Boolean(me && me.id === p.id),
        rated: Boolean(p.profileId),
        rating: rating ? { value: rating.value, tier: rating.tier, provisional: rating.provisional, games: rating.games } : null,
        ratingDelta: rated ? Math.round(p.ratingAfter - p.ratingBefore) : null,
        ratingAfter: rated ? Math.round(p.ratingAfter) : null,
        placement: p.placement || null,
        cosmetics: rating?.cosmetics || null,
        pointsEarned: p.pointsEarned || 0,
      };
    }),
    room.variant
  );
  const config = room.config || {};
  return {
    serverNow: now,
    room: {
      code: room.code,
      name: room.name,
      visibility: room.visibility,
      status: room.status,
      phase: room.phase,
      variant: room.variant,
      roundIndex: room.roundIndex,
      roundsTotal: config.rounds || 0,
      phaseEndsAt: toMs(room.phaseEndsAt),
      version: room.version,
      rematchCode: room.rematchCode || null,
      lastError: room.lastError || null,
      hostId: present(room).find((p) => p.isHost)?.id || null,
      // Anyone may do the host's job while the host is away.
      hostAway: hostAway(room, now),
      match: describeMatchType(room),
      size: roomSize(config),
      config: {
        matchmaking: Boolean(config.matchmaking),
        teams,
        game: config.game || 'street',
        words: Boolean(config.words),
        provider: config.provider || 'google',
        mode: config.mode,
        region: config.region || '',
        rounds: config.rounds,
        time: config.time,
        move: config.move,
        pan: config.pan,
        zoom: config.zoom,
        radius: config.radius,
      },
    },
    players,
    me: me
      ? {
          id: me.id,
          name: me.name,
          color: shownColor(room, me),
          team: teams ? me.team ?? 0 : null,
          isHost: Boolean(me.isHost),
          eliminated: Boolean(me.eliminated),
          score: me.score || 0,
          hp: me.hp ?? DUEL_START_HP,
          pointsEarned: me.pointsEarned || 0,
          reactions: extras.reactions || [...REACTION_EMOJI],
        }
      : null,
    round:
      current && room.phase === 'guessing'
        ? {
            index: current.index,
            provider: config.provider || 'google',
            // Imagery goes to players only. A Street View panorama is a
            // billed load and recordRoomRound charges the room's players,
            // so anyone who opened the link without joining used to cost
            // money that nothing counted: not their profile, not their
            // address, not even the site's budget.
            panoId: me ? current.panoId : null,
            heading: current.heading,
            // Apple rooms open Look Around at the round's place in every
            // player's browser; the place is known to the browser, as in
            // solo play.
            coordinate: me && config.provider === 'apple' ? { lat: current.lat, lng: current.lng } : null,
            deadline: toMs(current.deadline),
            startedAt: toMs(current.startedAt),
            // Script's sentence, or Listen's when its words are shown.
            text: me && isLanguageGame(config) ? current.stats?.script?.text || null : null,
            script: me && isLanguageGame(config) ? current.stats?.script?.script || null : null,
            // Listen: how many clips there are and the token that plays
            // them, which opens nothing else (listen.js).
            clips: me && config.game === 'listen' ? current.stats?.script?.clips || 0 : 0,
            clipToken: me && config.game === 'listen' ? current.stats?.script?.clipToken || null : null,
            stats: isLanguageGame(config) ? null : current.stats || null,
            // 2v2: where your teammate has locked in. Theirs only, and
            // only once it can no longer change.
            mates: teams && me
              ? current.guesses
                  .filter((g) => g.playerId !== me.id && !g.timedOut && Number.isFinite(g.lat) &&
                    present(room).some((p) => p.id === g.playerId && p.team === me.team))
                  .map((g) => ({ playerId: g.playerId, lat: g.lat, lng: g.lng }))
              : [],
            // Your own locked pin, so a reloaded page still shows it.
            mine: me
              ? current.guesses.filter((g) => g.playerId === me.id && Number.isFinite(g.lat)).map((g) => ({ lat: g.lat, lng: g.lng }))[0] || null
              : null,
          }
        : null,
    locating:
      current && room.phase === 'locating'
        ? {
            index: current.index,
            candidates: me ? (Array.isArray(current.candidates) ? current.candidates : []).map((c) => ({ lat: c.lat, lng: c.lng })) : [],
            startedAt: toMs(current.startedAt),
            endsAt: toMs(room.phaseEndsAt),
          }
        : null,
    reveal: current && (room.phase === 'reveal' || room.phase === 'finished') && (room.phase === 'reveal' || current.revealedAt) ? revealOf(current, room) : null,
    history: room.rounds.filter((r) => r.revealedAt).map((r) => revealOf(r, room)),
    reactions: (Array.isArray(room.reactions) ? room.reactions : []).slice(-12),
  };
}
