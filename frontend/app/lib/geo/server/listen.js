/**
 * Listen: the round is somebody speaking, and the answer is where that
 * language is spoken.
 *
 * It is a game of its own and not a setting on Script, for two reasons
 * the founder gave (2026-12-27): hearing a language is a different
 * challenge from reading one, and there will never be a voice for every
 * language Script has. So it draws only from the languages an admin has
 * given a voice (server/voice.js) and has its own ranking.
 *
 * It opens by itself. The front page, the room form and the matchmaker
 * offer Listen once enough languages have a voice for the longest game
 * not to repeat one, and until then nothing on the site says it exists.
 * How many that is stays on the server, like the rest of what the game
 * covers (app/lib/geo/script.js).
 *
 * Server only.
 */

import { SCRIPT_ROUND_OPTIONS } from '../script';
import { languageByCode } from '../languages';
import { getGeoServerConfig } from './config';
import { createVoiceRound, passageSentences, ScriptGameError } from './scriptGame';
import { openToken, sealToken } from './tokens';

/** Languages with a voice before Listen is offered: one for every round of the longest game. */
export const LISTEN_MIN_LANGUAGES = Math.max(...SCRIPT_ROUND_OPTIONS);

/** How long a room waits for new audio before it starts the round anyway. */
const WARM_LIMIT_MS = 7000;
const READY_FOR_MS = 30000;
let remembered = null;

/** For the admin's Voices page: how far along the languages are. */
export async function listenProgress(store) {
  const ready = Object.keys(await store.listenVoices()).length;
  return { ready, needed: LISTEN_MIN_LANGUAGES, open: ready >= LISTEN_MIN_LANGUAGES };
}

export async function listenReady(store, now = Date.now()) {
  if (remembered && remembered.store === store && now - remembered.at < READY_FOR_MS && now >= remembered.at) return remembered.ready;
  const { open: ready } = await listenProgress(store);
  remembered = { store, at: now, ready };
  return ready;
}

/**
 * A token that plays a round's audio and does nothing else. The players
 * in a room must not hold the round's own token: the solo game's guess
 * endpoint would open it and hand back the answer mid-round. This one is
 * sealed under its own key, so nothing but the clip route can open it.
 */
const clipSecret = (secret) => `${secret}:listen-clip`;

export function sealClipToken(roundToken, { now = Date.now(), env } = {}) {
  const { tokenSecret } = getGeoServerConfig(env);
  const { c, i, seed, v } = openToken(roundToken, { secret: tokenSecret, now });
  return sealToken({ c, i, seed, v }, { secret: clipSecret(tokenSecret), now });
}

/** What a clip request may play: a solo round's own token, or a room's clip token. */
export function openClipToken(token, { now = Date.now(), env } = {}) {
  const { tokenSecret } = getGeoServerConfig(env);
  try {
    return openToken(token, { secret: tokenSecret, now });
  } catch (error) {
    if (error?.code !== 'invalid') throw error;
    return openToken(token, { secret: clipSecret(tokenSecret), now });
  }
}

const languageIn = (token, now) => {
  try {
    return openToken(token, { secret: getGeoServerConfig().tokenSecret, now }).c;
  } catch {
    return null;
  }
};

/** Make (or find) every clip of a round, one at a time: ElevenLabs refuses more than a few at once. */
async function makeClips(store, voices, round, now) {
  const { tokenSecret } = getGeoServerConfig();
  const { c, i, seed, v } = openToken(round.token, { secret: tokenSecret, now });
  const voice = voices[c].find((row) => row.id === v);
  for (const text of passageSentences(languageByCode(c), seed, i, tokenSecret)) {
    await store.listenClip({ kind: voice.kind, language: c, voiceId: voice.voiceId, delivery: voice.delivery, text });
  }
}

/**
 * One round for a room, with its audio already made, so the clock starts
 * on four phones that can all press Play. A language whose audio cannot
 * be made is passed over for another; one that is only slow is played,
 * and the browsers ask for the clips themselves. The next round's audio
 * is made while this one is being played, so the wait is only ever paid
 * before the first.
 */
export async function dealListenRound(store, room, index, now = Date.now()) {
  const voices = await store.listenVoices();
  const config = { rounds: room.config.rounds, seed: room.config.seed, voice: true, words: room.config.words };
  const played = room.rounds
    .filter((round) => round.index < index && round.stats?.script?.token)
    .map((round) => languageIn(round.stats.script.token, +new Date(round.startedAt)))
    .filter(Boolean);
  const skip = [...played];
  for (let tries = 0; tries < 3; tries++) {
    const round = createVoiceRound({ config, roundIndex: index, voices, skip, now });
    const code = languageIn(round.token, now);
    let timer;
    const made = makeClips(store, voices, round, now).then(() => true, (error) => {
      console.error('[geo/listen] audio', error?.code || '', error?.message || error);
      return false;
    });
    const slow = new Promise((resolve) => { timer = setTimeout(() => resolve(true), WARM_LIMIT_MS); });
    const playable = await Promise.race([made, slow]);
    clearTimeout(timer);
    skip.push(code);
    if (!playable) continue;
    if (index + 1 < room.config.rounds) {
      const next = createVoiceRound({ config, roundIndex: index + 1, voices, skip: [...played, code], now });
      made.then(() => makeClips(store, voices, next, now)).catch(() => {});
    }
    return { ...round, clipToken: sealClipToken(round.token, { now }) };
  }
  throw new ScriptGameError('no_audio', 'The audio would not load. Try again in a minute.');
}
