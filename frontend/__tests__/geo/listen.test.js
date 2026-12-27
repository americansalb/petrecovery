/** @jest-environment node */

/**
 * Listen: its own game in rooms and in solo (app/lib/geo/server/listen.js).
 * Founder, 2026-12-27: the voices are "its own mode", because not every
 * language can have one and listening is another challenge from reading.
 */

const { createMemoryRoomStore } = require('@/app/lib/geo/server/memoryRoomStore');
const { createRoom, joinRoom, roomAction, getRoomView } = require('@/app/lib/geo/server/rooms');
const { LISTEN_MIN_LANGUAGES, listenReady, openClipToken } = require('@/app/lib/geo/server/listen');
const { evaluateScriptGuess, createVoiceRound } = require('@/app/lib/geo/server/scriptGame');
const { matchmaking } = require('@/app/lib/geo/server/matchmaking');
const { VoiceError } = require('@/app/lib/geo/server/voice');
const { openToken } = require('@/app/lib/geo/server/tokens');
const { normalizeScriptConfig, scriptConfigToQuery } = require('@/app/lib/geo/script');
const { describeRoomMode, describeRoomRules, ladderOf, normalizeRoomConfig } = require('@/app/lib/geo/rooms');
const { LANGUAGES } = require('@/app/lib/geo/languages');
const { LADDERS, LADDER_LABELS } = require('@/app/lib/geo/rating');

const SECRET = 'listen-test-secret';
const now = Date.parse('2026-12-27T12:00:00Z');
let saved;
beforeAll(() => { saved = process.env.GEO_TOKEN_SECRET; process.env.GEO_TOKEN_SECRET = SECRET; });
afterAll(() => { if (saved === undefined) delete process.env.GEO_TOKEN_SECRET; else process.env.GEO_TOKEN_SECRET = saved; });

const voicesFor = (count) => Object.fromEntries(LANGUAGES.slice(0, count).map(({ code }) => [code, [{ id: `voice-${code}`, language: code, kind: 'elevenlabs', voiceId: 'abcdefgh12', weight: 2, delivery: 'natural' }]]));
const withVoices = (count = LISTEN_MIN_LANGUAGES) => {
  const store = createMemoryRoomStore();
  store.setListenVoices(voicesFor(count));
  return store;
};
const settings = { game: 'listen', variant: 'duel', rounds: 3, time: 60 };

async function openRoom(store, extra = {}, guests = ['Guest']) {
  const host = await createRoom(store, { hostName: 'Host', settings: { ...settings, ...extra }, now });
  const others = [];
  for (const name of guests) others.push(await joinRoom(store, { code: host.room.code, name, now }));
  return { code: host.room.code, host, others };
}
const codesOf = async (store, code) => (await store.getRoomByCode(code)).rounds.map((round) => openToken(round.stats.script.token, { secret: SECRET, now }).c);

describe('when Listen is offered', () => {
  it('waits for enough languages that the longest game never repeats one', async () => {
    expect(await listenReady(withVoices(LISTEN_MIN_LANGUAGES - 1), now)).toBe(false);
    expect(await listenReady(withVoices(), now)).toBe(true);
    expect(LISTEN_MIN_LANGUAGES).toBeGreaterThanOrEqual(10);
  });

  it('refuses a room and a match before then, and leaves the other games alone', async () => {
    const store = withVoices(3);
    await expect(createRoom(store, { hostName: 'Host', settings, now })).rejects.toMatchObject({ code: 'listen_not_ready' });
    await expect(matchmaking(store, { subjects: { signedIn: true, profileId: 'p1' }, game: 'listen', now })).rejects.toMatchObject({ code: 'listen_not_ready' });
    expect((await createRoom(store, { hostName: 'Host', settings: { ...settings, game: 'script' }, now })).room.config.game).toBe('script');
  });
});

describe('a Listen room', () => {
  it('sends players clips to play and nothing that holds the answer', async () => {
    const store = withVoices();
    const { code, host } = await openRoom(store);
    const { state } = await roomAction(store, { code, token: host.token, action: 'start', now });
    expect(state.room.phase).toBe('guessing');
    expect(state.room.config).toMatchObject({ game: 'listen', words: false });
    expect(state.round.clips).toBeGreaterThan(0);
    expect(state.round.text).toBeNull();
    expect(state.round.script).toBeNull();
    expect(state.round.stats).toBeNull();

    // The token plays the audio and cannot be spent on the answer.
    const [answer] = await codesOf(store, code);
    expect(openClipToken(state.round.clipToken, { now }).c).toBe(answer);
    expect(() => evaluateScriptGuess({ token: state.round.clipToken, guess: { lat: 0, lng: 0 }, now })).toThrow();
    const row = (await store.getRoomByCode(code)).rounds[0];
    expect(JSON.stringify(state)).not.toContain(row.stats.script.token);

    const visitor = await getRoomView(store, { code, now });
    expect(visitor.round).toMatchObject({ clips: 0, clipToken: null, text: null });
  });

  it('shows the sentence too when the host asked for the words', async () => {
    const store = withVoices();
    const { code, host } = await openRoom(store, { words: true });
    const { state } = await roomAction(store, { code, token: host.token, action: 'start', now });
    expect(state.round.text).toBeTruthy();
    expect(state.round.script).toBeTruthy();
    expect(state.round.clips).toBeGreaterThan(0);
    expect(describeRoomRules(state.room.config)).toBe('Listen, words shown');
  });

  it('plays a whole game with no language twice, shows what was said, and rematches as Listen', async () => {
    const store = withVoices();
    const { code, host, others: [other] } = await openRoom(store, { words: true });
    let { state } = await roomAction(store, { code, token: host.token, action: 'start', now });
    for (let i = 0; i < 3; i++) {
      const at = now + i * 10000;
      const guess = { lat: 35, lng: 139 };
      const row = (await store.getRoomByCode(code)).rounds.find((round) => round.index === i);
      const expected = evaluateScriptGuess({ token: row.stats.script.token, guess, now: at });
      await roomAction(store, { code, token: host.token, action: 'guess', body: guess, now: at + 1000 });
      ({ state } = await roomAction(store, { code, token: other.token, action: 'guess', body: guess, now: at + 1000 }));
      expect(state.reveal.scriptAnswer.code).toBe(expected.answer.code);
      expect(state.reveal.guesses.every((entry) => entry.score === expected.score)).toBe(true);
      expect(state.reveal.heard).toMatchObject({ text: expected.text, clips: row.stats.script.clips });
      ({ state } = await roomAction(store, { code, token: host.token, action: 'next', body: { phase: 'reveal', roundIndex: i }, now: at + 2000 }));
    }
    expect(state.room.status).toBe('finished');
    expect(new Set(await codesOf(store, code)).size).toBe(3);
    ({ state } = await roomAction(store, { code, token: host.token, action: 'rematch', now: now + 30000 }));
    expect((await store.getRoomByCode(state.room.rematchCode)).config).toMatchObject({ game: 'listen', words: true });
  });

  it('takes four players as 2v2', async () => {
    const store = withVoices();
    const { code, host } = await openRoom(store, { teams: true }, ['B', 'C', 'D']);
    const { state } = await roomAction(store, { code, token: host.token, action: 'start', now });
    expect(state.room.phase).toBe('guessing');
    expect(state.room.config).toMatchObject({ game: 'listen', teams: true });
  });

  it('passes over a language whose audio cannot be made', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    const store = withVoices();
    const asked = [];
    let broken = null;
    store.listenClip = async ({ language }) => {
      asked.push(language);
      broken ||= language;
      if (language === broken) throw new VoiceError('upstream', 'no');
      return { audio: Buffer.from('x'), mime: 'audio/mpeg' };
    };
    const { code, host } = await openRoom(store);
    const { state } = await roomAction(store, { code, token: host.token, action: 'start', now });
    expect(state.room.phase).toBe('guessing');
    expect((await codesOf(store, code))[0]).not.toBe(broken);
    expect(new Set(asked).size).toBeGreaterThan(1);
    quiet.mockRestore();
  });

  it('goes back to the lobby and says so when no audio can be made at all', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    const store = withVoices();
    store.listenClip = async () => { throw new VoiceError('daily_cap', 'limit'); };
    const { code, host } = await openRoom(store);
    const { state } = await roomAction(store, { code, token: host.token, action: 'start', now });
    expect(state.room.status).toBe('lobby');
    expect(state.room.lastError).toBe('The audio would not load. Try again in a minute.');
    quiet.mockRestore();
  });
});

describe('Listen beside the other games', () => {
  it('has its own name and its own ranking', () => {
    const { config, variant } = normalizeRoomConfig(settings);
    expect(describeRoomMode(config)).toBe('Listen');
    expect(ladderOf({ config, variant })).toBe('listen');
    expect(ladderOf({ config: { game: 'script' }, variant: 'duel' })).toBe('script');
    expect(ladderOf({ config: { game: 'street' }, variant: 'duel' })).toBe('duel');
    expect(ladderOf({ config: {}, variant: 'classic' })).toBe('classic');
    expect(LADDERS).toContain('listen');
    expect(LADDER_LABELS.listen).toBe('Listen multiplayer');
  });

  it('pairs two players who both chose Listen', async () => {
    const store = withVoices();
    const people = await Promise.all(['Ada', 'Grace'].map(async (name) => {
      const account = await store.createAccount({ email: `${name}@example.test` });
      const profile = await store.createProfile({ name, accountId: account.id, tokenHash: name });
      return { signedIn: true, profileId: profile.id, profile, ipHash: `ip:${name}` };
    }));
    const join = (subjects, at) => matchmaking(store, { subjects, game: 'listen', now: at });
    expect((await join(people[0], now)).status).toBe('waiting');
    const matched = await join(people[1], now + 1000);
    expect(matched.status).toBe('matched');
    expect((await store.getRoomByCode(matched.code)).config.game).toBe('listen');
  });

  it('only shows words in Listen, and only when asked', () => {
    expect(normalizeRoomConfig({ game: 'script', words: true }).config.words).toBe(false);
    expect(normalizeScriptConfig({ words: '1' })).not.toHaveProperty('words');
    expect(normalizeScriptConfig({ voice: '1', words: '1' })).toMatchObject({ voice: true, words: true });
    expect(scriptConfigToQuery({ voice: true, words: true, rounds: 3 })).toBe('rounds=3&voice=1&words=1');
    const voices = voicesFor(12);
    expect(createVoiceRound({ config: { seed: 's', voice: true }, voices, now })).not.toHaveProperty('text');
    expect(createVoiceRound({ config: { seed: 's', voice: true, words: true }, voices, now }).text).toBeTruthy();
  });
});
