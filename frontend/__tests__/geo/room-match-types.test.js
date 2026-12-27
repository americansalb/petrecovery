/**
 * Free for all and 2v2: rooms for four friends.
 *
 * What is pinned here: four seats and no more, teams dealt and changed
 * without ever holding three on a side, a team sharing one health bar
 * and one best guess, places that say who lasted longest, a match that
 * ends when the other side is gone, and a room that keeps moving when
 * four browsers write to it at once or the host's phone goes dark.
 */

const { createMemoryRoomStore } = require('@/app/lib/geo/server/memoryRoomStore');
const { createRoom, joinRoom, roomAction, getRoomView, listRooms, tick, serialize } = require('@/app/lib/geo/server/rooms');
const rules = require('@/app/lib/geo/rooms');
const { matchStandings } = require('@/app/geo/lib/matchPresentation');

const T0 = Date.parse('2026-12-20T20:00:00Z');
const sec = (n) => n * 1000;
const NAMES = ['Ada', 'Grace', 'Linus', 'Mira'];

let savedSecret;
beforeAll(() => {
  savedSecret = process.env.GEO_TOKEN_SECRET;
  process.env.GEO_TOKEN_SECRET = savedSecret || 'test-secret-for-four-player-rooms';
});
afterAll(() => {
  if (savedSecret === undefined) delete process.env.GEO_TOKEN_SECRET;
  else process.env.GEO_TOKEN_SECRET = savedSecret;
});

async function table({ teams = false, players = NAMES, settings = {}, profiles = false } = {}) {
  const store = createMemoryRoomStore();
  const profileOf = async (name) => (profiles ? (await store.createProfile({ name, tokenHash: `hash-${name}` })).id : null);
  const host = await createRoom(store, {
    name: 'Friday', hostName: players[0], profileId: await profileOf(players[0]), now: T0,
    settings: { variant: 'duel', size: rules.ROOM_SIZE, rounds: 5, time: 60, teams, ...settings },
  });
  const seats = [host];
  for (const name of players.slice(1)) seats.push(await joinRoom(store, { code: host.room.code, name, profileId: await profileOf(name), now: T0 }));
  const code = host.room.code;
  const token = Object.fromEntries(seats.map((s, i) => [players[i], s.token]));
  const id = Object.fromEntries(seats.map((s, i) => [players[i], s.player.id]));
  const act = (who, action, body = {}, now = T0) => roomAction(store, { code, token: token[who], action, body, now });
  const view = (who, now = T0) => getRoomView(store, { code, token: who ? token[who] : '', now });
  const teamsNow = async () => Object.fromEntries((await store.getRoomByCode(code)).players.filter((p) => !p.leftAt).map((p) => [p.name, p.team]));
  return { store, code, token, id, act, view, teamsNow };
}

/** Start, and let one browser place the round, as an Apple room does. */
async function startRound(room, now = T0) {
  await room.act('Ada', 'start', {}, now);
  return room.act('Ada', 'locate', { index: 0 }, now);
}
async function answerOf(room) {
  const stored = await room.store.getRoomByCode(room.code);
  const round = stored.rounds.find((r) => r.index === stored.roundIndex);
  return { lat: round.lat, lng: round.lng };
}
const farFrom = ({ lat, lng }) => ({ lat: -lat, lng: ((lng + 360) % 360) - 180 });
const near = ({ lat, lng }, degrees) => ({ lat: lat > 0 ? lat - degrees : lat + degrees, lng });

describe('match types', () => {
  test('a new room seats four; a room from before sizes keeps twelve', () => {
    expect(rules.normalizeRoomConfig({ variant: 'duel', size: 4 }).config).toMatchObject({ size: 4, teams: false });
    expect(rules.normalizeRoomConfig({ variant: 'duel', teams: true }).config).toMatchObject({ size: 4, teams: true });
    expect(rules.normalizeRoomConfig({ variant: 'duel', size: 99 }).config.size).toBe(rules.MAX_PLAYERS);
    // Only the word true makes a 2v2, and there are no classic teams.
    expect(rules.normalizeRoomConfig({ variant: 'duel', teams: 'yes' }).config.teams).toBe(false);
    expect(rules.normalizeRoomConfig({ variant: 'classic', teams: true }).config.teams).toBe(false);
    expect(rules.roomSize({})).toBe(rules.MAX_PLAYERS);
    expect(rules.roomSize(undefined)).toBe(rules.MAX_PLAYERS);
  });

  test('each room says which match it is', () => {
    expect(rules.describeMatchType({ variant: 'duel', config: { teams: true } })).toBe('2v2');
    expect(rules.describeMatchType({ variant: 'duel', config: {} })).toBe('Free for all');
    expect(rules.describeMatchType({ variant: 'duel', config: { matchmaking: true } })).toBe('1v1');
    expect(rules.describeMatchType({ variant: 'classic', config: {} })).toBe('Classic');
  });

  test('the fifth friend is told the room is full, in either type', async () => {
    for (const teams of [false, true]) {
      const room = await table({ teams });
      await expect(joinRoom(room.store, { code: room.code, name: 'Fifth', now: T0 })).rejects.toMatchObject({ code: 'room_full', message: 'This room is full (4 players)' });
      const [listed] = await listRooms(room.store, { now: T0 });
      expect(listed).toMatchObject({ players: 4, maxPlayers: 4, match: teams ? '2v2' : 'Free for all' });
    }
  });

  test('the host switches type in the lobby, and only there', async () => {
    const room = await table();
    await expect(room.act('Grace', 'setup', { teams: true })).rejects.toMatchObject({ code: 'not_host' });
    const teamed = (await room.act('Ada', 'setup', { teams: true })).state;
    expect(teamed.room).toMatchObject({ match: '2v2', config: { teams: true } });
    expect(await room.teamsNow()).toEqual({ Ada: 0, Grace: 1, Linus: 0, Mira: 1 });
    const solo = (await room.act('Ada', 'setup', { teams: false })).state;
    expect(solo.room).toMatchObject({ match: 'Free for all', config: { teams: false } });
    expect(solo.players.every((p) => p.team === null)).toBe(true);
    await startRound(room);
    await expect(room.act('Ada', 'setup', { teams: true })).rejects.toMatchObject({ code: 'already_started' });
  });

  test('a room with more than four people cannot become a 2v2', async () => {
    const room = await table({ players: ['Ada', 'B', 'C', 'D', 'E'], settings: { size: 0 } });
    await expect(room.act('Ada', 'setup', { teams: true })).rejects.toMatchObject({ code: 'too_many' });
  });
});

describe('picking teams', () => {
  test('friends are dealt evenly as they arrive, and 2v2 waits for four', async () => {
    const room = await table({ teams: true, players: ['Ada', 'Grace', 'Linus'] });
    expect(await room.teamsNow()).toEqual({ Ada: 0, Grace: 1, Linus: 0 });
    await expect(room.act('Ada', 'start')).rejects.toMatchObject({ code: 'need_teams', message: '2v2 needs four players, two on each team.' });
    await joinRoom(room.store, { code: room.code, name: 'Mira', now: T0 });
    expect(await room.teamsNow()).toEqual({ Ada: 0, Grace: 1, Linus: 0, Mira: 1 });
    expect((await room.act('Ada', 'start')).state.room.status).toBe('playing');
  });

  test('a player moves to an open seat, or swaps with somebody; a side never holds three', async () => {
    const room = await table({ teams: true, players: ['Ada', 'Grace', 'Linus'] });
    await room.act('Ada', 'team', { team: 1 });
    expect(await room.teamsNow()).toEqual({ Ada: 1, Grace: 1, Linus: 0 });
    await expect(room.act('Linus', 'team', { team: 1 })).rejects.toMatchObject({ code: 'team_full' });
    await room.act('Linus', 'team', { with: room.id.Ada });
    expect(await room.teamsNow()).toEqual({ Ada: 0, Grace: 1, Linus: 1 });
    await expect(room.act('Linus', 'team', { team: 7 })).rejects.toMatchObject({ code: 'bad_team' });
    await expect(room.act('Linus', 'team', { with: 'nobody' })).rejects.toMatchObject({ code: 'no_player' });
    // The next one in takes the open seat.
    await joinRoom(room.store, { code: room.code, name: 'Mira', now: T0 });
    expect(await room.teamsNow()).toEqual({ Ada: 0, Grace: 1, Linus: 1, Mira: 0 });
  });

  test('two people taking the last open seat at once do not both get it', async () => {
    const room = await table({ teams: true, players: ['Ada', 'Grace', 'Linus'] });
    // Ada and Linus are both blue; orange has one seat left.
    await Promise.allSettled([room.act('Ada', 'team', { team: 1 }), room.act('Linus', 'team', { team: 1 })]);
    const sides = Object.values(await room.teamsNow());
    expect(sides.filter((t) => t === 1).length).toBeLessThanOrEqual(2);
    expect(sides).toHaveLength(3);
  });

  test('shuffle always changes who is with whom, two a side', async () => {
    const room = await table({ teams: true });
    for (let i = 0; i < 8; i++) {
      const before = await room.teamsNow();
      await room.act('Ada', 'shuffle');
      const after = await room.teamsNow();
      expect(Object.values(after).filter((t) => t === 0)).toHaveLength(2);
      const mate = (sides) => NAMES.find((n) => n !== 'Ada' && sides[n] === sides.Ada);
      expect(mate(after)).not.toBe(mate(before));
    }
    await expect(room.act('Grace', 'shuffle')).rejects.toMatchObject({ code: 'not_host' });
  });

  test('the host frees the seat of someone who wandered off', async () => {
    const room = await table({ teams: true });
    await expect(room.act('Grace', 'remove', { playerId: room.id.Mira })).rejects.toMatchObject({ code: 'not_host' });
    const { state } = await room.act('Ada', 'remove', { playerId: room.id.Mira });
    expect(state.players.map((p) => p.name).sort()).toEqual(['Ada', 'Grace', 'Linus']);
    await expect(room.act('Ada', 'remove', { playerId: room.id.Ada })).rejects.toMatchObject({ code: 'bad_player' });
    await joinRoom(room.store, { code: room.code, name: 'Noor', now: T0 });
    expect((await room.teamsNow()).Noor).toBe(1);
  });

  test('teammates wear shades of one colour, and the two sides never share one', async () => {
    const room = await table({ teams: true });
    const { players } = await room.view('Ada');
    const colours = (team) => players.filter((p) => p.team === team).map((p) => p.color).sort();
    expect(colours(0)).toEqual([...rules.TEAMS[0].shades].sort());
    expect(colours(1)).toEqual([...rules.TEAMS[1].shades].sort());
  });
});

describe('a 2v2 round', () => {
  test('the better guess of each team counts, and the damage is shared', async () => {
    const room = await table({ teams: true });
    await startRound(room);
    const answer = await answerOf(room);
    // Blue: Ada nails it, Linus is lost. Orange: both are far off.
    await room.act('Ada', 'guess', answer, T0 + sec(5));
    await room.act('Linus', 'guess', farFrom(answer), T0 + sec(6));
    await room.act('Grace', 'guess', near(answer, 12), T0 + sec(7));
    const { state } = await room.act('Mira', 'guess', farFrom(answer), T0 + sec(8));
    expect(state.room.phase).toBe('reveal');
    const by = Object.fromEntries(state.players.map((p) => [p.name, p]));
    const guess = (name) => state.reveal.guesses.find((g) => g.playerId === room.id[name]);
    expect(by.Ada.hp).toBe(rules.DUEL_START_HP);
    expect(by.Linus.hp).toBe(rules.DUEL_START_HP);
    const damage = 5000 - guess('Grace').score;
    expect(guess('Grace').score).toBeGreaterThan(guess('Mira').score);
    expect([by.Grace.hp, by.Mira.hp]).toEqual([rules.DUEL_START_HP - damage, rules.DUEL_START_HP - damage]);
    expect([guess('Grace').damage, guess('Mira').damage]).toEqual([damage, damage]);
    // Each player still keeps their own points.
    expect(by.Linus.score).toBe(guess('Linus').score);
  });

  test('you see where your teammate locked in, and nothing of the other team', async () => {
    const room = await table({ teams: true });
    await startRound(room);
    const answer = await answerOf(room);
    const pin = near(answer, 3);
    await room.act('Ada', 'guess', pin, T0 + sec(5));
    await room.act('Grace', 'guess', near(answer, 9), T0 + sec(6));
    const mate = await room.view('Linus', T0 + sec(7));
    expect(mate.round.mates).toEqual([{ playerId: room.id.Ada, lat: pin.lat, lng: pin.lng }]);
    expect(mate.round.mine).toBeNull();
    const rival = await room.view('Mira', T0 + sec(7));
    expect(rival.round.mates.map((m) => m.playerId)).toEqual([room.id.Grace]);
    expect(JSON.stringify(rival)).not.toContain(String(pin.lat));
    const spectator = await room.view(null, T0 + sec(7));
    expect(spectator.round.mates).toEqual([]);
    // A reloaded page gets its own pin back.
    expect((await room.view('Ada', T0 + sec(7))).round.mine).toEqual(pin);
  });

  test('free for all shows nobody else a pin before the reveal', async () => {
    const room = await table();
    await startRound(room);
    const pin = near(await answerOf(room), 3);
    await room.act('Ada', 'guess', pin, T0 + sec(5));
    const rival = await room.view('Grace', T0 + sec(6));
    expect(rival.round.mates).toEqual([]);
    expect(JSON.stringify(rival)).not.toContain(String(pin.lat));
  });

  test('a team out of health is out together, and the other two win', async () => {
    const room = await table({ teams: true, settings: { rounds: 10 }, profiles: true });
    let now = T0;
    await startRound(room);
    let state;
    for (let round = 0; round < 10; round++) {
      const answer = await answerOf(room);
      now += sec(5);
      await room.act('Ada', 'guess', answer, now);
      await room.act('Linus', 'guess', farFrom(answer), now);
      await room.act('Grace', 'guess', farFrom(answer), now);
      ({ state } = await room.act('Mira', 'guess', farFrom(answer), now));
      now += sec(rules.REVEAL_SECONDS + 1);
      state = await room.view('Ada', now);
      if (state.room.status === 'finished') break;
      await room.act('Ada', 'locate', { index: 0 }, now);
    }
    expect(state.room.status).toBe('finished');
    const by = Object.fromEntries(state.players.map((p) => [p.name, p]));
    expect([by.Grace, by.Mira].map((p) => [p.hp, p.eliminated])).toEqual([[0, true], [0, true]]);
    expect(matchStandings(state.players, 'duel', true).map((p) => [p.team, p.placement])).toEqual([[0, 1], [0, 1], [1, 2], [1, 2]]);
    // Both winners are paid for the win, and nobody's rating moves.
    expect(by.Linus.pointsEarned).toBeGreaterThan(by.Mira.pointsEarned);
    const stored = await room.store.getRoomByCode(room.code);
    expect(stored.ratedAt).toBeTruthy();
    expect(stored.players.every((p) => p.ratingAfter == null)).toBe(true);
  });

  test('a rematch keeps the teams, whoever arrives first', async () => {
    const room = await table({ teams: true, profiles: true });
    await room.act('Ada', 'team', { with: room.id.Grace });
    expect(await room.teamsNow()).toEqual({ Ada: 1, Grace: 0, Linus: 0, Mira: 1 });
    const stored = await room.store.getRoomByCode(room.code);
    await room.store.updateRoom(stored.id, { status: 'finished', phase: 'finished' });
    const { rematch } = await room.act('Ada', 'rematch');
    for (const name of ['Mira', 'Linus', 'Grace']) {
      const profileId = stored.players.find((p) => p.name === name).profileId;
      await joinRoom(room.store, { code: rematch.code, name, profileId, now: T0 });
    }
    const next = await room.store.getRoomByCode(rematch.code);
    expect(Object.fromEntries(next.players.map((p) => [p.name, p.team]))).toEqual({ Ada: 1, Grace: 0, Linus: 0, Mira: 1 });
    // The seating plan is for the server; the browser is not sent it.
    expect(JSON.stringify(serialize(next, next.players[0], T0))).not.toContain('teamSeats');
  });
});

describe('places', () => {
  test('free for all is placed by who lasted longest, not a three-way tie for second', () => {
    const players = [
      { id: 'a', name: 'A', hp: 0, eliminated: true, outRound: 1, score: 9000 },
      { id: 'b', name: 'B', hp: 2100, score: 6000, outRound: null },
      { id: 'c', name: 'C', hp: 0, eliminated: true, outRound: 3, score: 5000 },
      { id: 'd', name: 'D', hp: 0, eliminated: true, outRound: 1, score: 7000 },
    ];
    expect(matchStandings(players, 'duel').map((p) => [p.id, p.placement])).toEqual([['b', 1], ['c', 2], ['a', 3], ['d', 3]]);
  });

  test('a 2v2 that runs out of rounds level is a draw', () => {
    const players = [
      { id: 'a', name: 'A', team: 0, hp: 4000, score: 1 }, { id: 'b', name: 'B', team: 1, hp: 4000, score: 9 },
      { id: 'c', name: 'C', team: 0, hp: 4000, score: 5 }, { id: 'd', name: 'D', team: 1, hp: 4000, score: 2 },
    ];
    expect(matchStandings(players, 'duel', true).map((p) => [p.id, p.team, p.placement])).toEqual([['c', 0, 1], ['a', 0, 1], ['b', 1, 1], ['d', 1, 1]]);
  });

  test('the last round someone has a row for is the one that put them out', () => {
    const rounds = [0, 1, 2].map((index) => ({ index, revealedAt: 1, guesses: index < 2 ? [{ playerId: 'x' }] : [] }));
    expect(rules.outRoundOf({ id: 'x', eliminated: true }, rounds)).toBe(1);
    expect(rules.outRoundOf({ id: 'x', eliminated: false }, rounds)).toBeNull();
    expect(rules.outRoundOf({ id: 'y', eliminated: true }, rounds)).toBeNull();
  });
});

describe('people come and go', () => {
  test('a free for all carries on while two are left, and ends when one is', async () => {
    const room = await table();
    await startRound(room);
    await room.act('Mira', 'leave', {}, T0 + sec(2));
    const three = (await room.act('Linus', 'leave', {}, T0 + sec(3))).state;
    expect(three.room.status).toBe('playing');
    const last = (await room.act('Grace', 'leave', {}, T0 + sec(4))).state;
    expect(last.room).toMatchObject({ status: 'finished', phase: 'finished' });
    const seen = await room.view('Ada', T0 + sec(5));
    expect(seen.players.map((p) => p.name)).toEqual(['Ada']);
    // No answer is handed out for a round nobody was scored on.
    expect(seen.reveal).toBeNull();
  });

  test('one teammate leaving does not end a 2v2; both leaving does', async () => {
    const room = await table({ teams: true });
    await startRound(room);
    const one = (await room.act('Grace', 'leave', {}, T0 + sec(2))).state;
    expect(one.room.status).toBe('playing');
    // The one left plays on for the team, with the team's health.
    const answer = await answerOf(room);
    await room.act('Mira', 'guess', answer, T0 + sec(3));
    await room.act('Ada', 'guess', farFrom(answer), T0 + sec(3));
    const { state } = await room.act('Linus', 'guess', farFrom(answer), T0 + sec(4));
    expect(state.players.find((p) => p.name === 'Mira').hp).toBe(rules.DUEL_START_HP);
    expect(state.players.find((p) => p.name === 'Ada').hp).toBeLessThan(rules.DUEL_START_HP);
    await room.act('Mira', 'leave', {}, T0 + sec(5));
    const over = await room.view('Ada', T0 + sec(5) + sec(rules.REVEAL_SECONDS));
    expect(over.room.status).toBe('finished');
  });

  test('a host whose phone went dark does not hold up the lobby, and gets the room back', async () => {
    const room = await table();
    const later = T0 + rules.HOST_AWAY_MS + sec(1);
    await expect(room.act('Grace', 'start', {}, T0 + sec(20))).rejects.toMatchObject({ code: 'not_host' });
    expect((await room.view('Grace', later)).room.hostAway).toBe(true);
    expect((await room.act('Grace', 'setup', { teams: true }, later)).state.room.config.teams).toBe(true);
    const back = await room.view('Ada', later + sec(1));
    expect(back.me.isHost).toBe(true);
    expect(back.room.hostAway).toBe(false);
    await expect(room.act('Grace', 'start', {}, later + sec(2))).rejects.toMatchObject({ code: 'not_host' });
  });

  test('anyone can open the rematch once the host has gone', async () => {
    const room = await table({ players: ['Ada', 'Grace'] });
    const stored = await room.store.getRoomByCode(room.code);
    await room.store.updateRoom(stored.id, { status: 'finished', phase: 'finished' });
    await expect(room.act('Grace', 'rematch', {}, T0 + sec(5))).rejects.toMatchObject({ code: 'not_host' });
    const { rematch } = await room.act('Grace', 'rematch', {}, T0 + rules.HOST_AWAY_MS + sec(1));
    expect(rematch.token).toBeTruthy();
  });
});

describe('four browsers at once', () => {
  test('the version only ever climbs, whatever order the writes land in', async () => {
    const room = await table();
    await startRound(room);
    const answer = await answerOf(room);
    const seen = [];
    const write = room.store.updateRoom.bind(room.store);
    room.store.updateRoom = async (...args) => {
      const ok = await write(...args);
      seen.push((await room.store.getRoomByCode(room.code)).version);
      return ok;
    };
    // Everybody guesses and reacts in the same moment.
    const results = await Promise.allSettled([
      ...NAMES.map((name, i) => room.act(name, 'guess', near(answer, i * 4), T0 + sec(5))),
      ...NAMES.map((name) => room.act(name, 'react', { emoji: '🔥' }, T0 + sec(5))),
    ]);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([]);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    const stored = await room.store.getRoomByCode(room.code);
    expect(stored.phase).toBe('reveal');
    // Nobody's reaction was written over by somebody else's.
    expect(stored.reactions.map((r) => r.n).sort()).toEqual([...NAMES].sort());
    expect(stored.rounds[0].guesses).toHaveLength(4);
  });

  test('a round is not shown until its place is written down', async () => {
    const room = await table();
    await room.act('Ada', 'start');
    const offered = (await room.view('Grace')).locating.candidates;
    // Another browser reads in the gap between the claim and the place.
    const write = room.store.updateRound.bind(room.store);
    let between = null;
    room.store.updateRound = async (...args) => {
      between = await room.view('Grace', T0 + sec(1));
      return write(...args);
    };
    const placed = (await room.act('Ada', 'locate', { index: 3 }, T0 + sec(1))).state;
    expect(between.room.phase).toBe('locating');
    expect(between.round).toBeNull();
    expect(placed.round.coordinate).toEqual(offered[3]);
    expect((await room.view('Grace', T0 + sec(2))).round.coordinate).toEqual(offered[3]);
  });

  test('a reveal is not shown until its damage is written down', async () => {
    const room = await table({ players: ['Ada', 'Grace'] });
    await startRound(room);
    const answer = await answerOf(room);
    await room.act('Ada', 'guess', answer, T0 + sec(2));
    const write = room.store.updatePlayer.bind(room.store);
    const between = [];
    room.store.updatePlayer = async (id, data) => {
      if (data.hp !== undefined) between.push((await room.view('Ada', T0 + sec(3))).room.phase);
      return write(id, data);
    };
    const { state } = await room.act('Grace', 'guess', farFrom(answer), T0 + sec(3));
    room.store.updatePlayer = write;
    expect(between.length).toBeGreaterThan(0);
    expect(new Set(between)).toEqual(new Set(['guessing']));
    expect(state.room.phase).toBe('reveal');
    expect(state.players.find((p) => p.name === 'Grace').hp).toBeLessThan(rules.DUEL_START_HP);
  });

  test('a round whose place was never written down does not hang the room', async () => {
    const room = await table({ players: ['Ada', 'Grace'] });
    await room.act('Ada', 'start');
    const stored = await room.store.getRoomByCode(room.code);
    await room.store.updateRoom(stored.id, { phase: 'guessing', phaseEndsAt: new Date(T0 + sec(60)), version: stored.version + 1 });
    const held = await tick(room.store, await room.store.getRoomByCode(room.code), T0 + sec(30));
    expect(held.phase).toBe('guessing');
    const freed = await tick(room.store, await room.store.getRoomByCode(room.code), T0 + sec(61));
    expect(freed.phase).toBe('reveal');
  });
});
