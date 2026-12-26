'use client';

/**
 * A multiplayer room from the browser's side: who you are in it, the
 * latest state, and the actions. The room is polled every 1.5 seconds
 * while a game is on (3 seconds in the lobby) and pauses in hidden tabs.
 * Every action returns fresh state, so the screen never waits for the
 * next poll to show what you just did.
 *
 * Identity is the player token the server handed out on join, kept in
 * localStorage per room code.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { profileHeaders } from './profile';

const IDENTITY_KEY = 'geo:rooms:v1';
const NAME_KEY = 'geo:name';
const KEEP_ROOMS = 20;
const REQUEST_TIMEOUT_MS = 10000;

/**
 * Whether `next` is an older look at the room than `previous`.
 *
 * Four browsers poll the same room, and an answer that left the server
 * first can arrive second. The version settles most of it. Two answers
 * can carry the same version, though, when the room moved on between
 * one's read and its write, and then the round is what decides: a room
 * never goes from a reveal back to the guessing it came from.
 */
const ORDER = { lobby: 0, loading: 1, locating: 2, guessing: 3, reveal: 4, finished: 5 };
export function isOlderState(previous, next) {
  const a = previous?.room;
  const b = next?.room;
  if (!a || !b) return false;
  if (a.version !== b.version) return a.version > b.version;
  if ((a.roundIndex ?? -1) !== (b.roundIndex ?? -1)) return (a.roundIndex ?? -1) > (b.roundIndex ?? -1);
  return (ORDER[a.phase] ?? 0) > (ORDER[b.phase] ?? 0);
}

async function roomRequest(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const json = await readJson(res);
    return { res, json };
  } finally { clearTimeout(timer); }
}

function readAll() {
  try {
    const raw = window.localStorage.getItem(IDENTITY_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadIdentity(code) {
  const entry = readAll()[code];
  return entry && entry.token ? entry : null;
}

export function saveIdentity(code, identity) {
  try {
    const all = readAll();
    all[code] = { ...identity, at: Date.now() };
    const codes = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)).slice(0, KEEP_ROOMS);
    const trimmed = {};
    for (const c of codes) trimmed[c] = all[c];
    window.localStorage.setItem(IDENTITY_KEY, JSON.stringify(trimmed));
  } catch {
    /* storage unavailable */
  }
}

/** Rooms this browser has been in, newest first: { code, roomName, name, at }. */
export function listRecentRooms() {
  const all = readAll();
  return Object.keys(all)
    .map((code) => ({ code, roomName: all[code].roomName || '', name: all[code].name || '', at: all[code].at || 0 }))
    .sort((a, b) => b.at - a.at);
}

export function loadName() {
  try {
    return window.localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveName(name) {
  try {
    window.localStorage.setItem(NAME_KEY, String(name || '').slice(0, 20));
  } catch {
    /* ignore */
  }
}

async function readJson(res) {
  try { return await res.json(); }
  catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not read the room response. Please reconnect.');
  }
}

export function useRoom(code) {
  const [identity, setIdentity] = useState(null);
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);
  const identityRef = useRef(null);
  const stateRef = useRef(null);
  const offsetRef = useRef(0);
  const actionEpoch = useRef(0);
  const activeActions = useRef(0);
  const polling = useRef(null);
  const codeRef = useRef(code);
  codeRef.current = code;

  useEffect(() => {
    actionEpoch.current += 1;
    stateRef.current = null;
    setState(null);
    setError(null);
    const id = loadIdentity(code);
    identityRef.current = id;
    setIdentity(id);
    setReady(true);
  }, [code]);

  const apply = useCallback(
    (json) => {
      if (json && json.state) {
        if (codeRef.current !== code || (json.state.room?.code && json.state.room.code !== code)) return;
        if (isOlderState(stateRef.current, json.state)) return;
        stateRef.current = json.state;
        offsetRef.current = (json.state.serverNow || Date.now()) - Date.now();
        setState(json.state);
        // A verified account can resume its existing seat on a new device,
        // including the results of a finished match, without joining again.
        if (json.identity?.token && json.identity.playerId === json.state.me?.id &&
            json.identity.token !== identityRef.current?.token) {
          const recovered = { ...json.identity, roomName: json.state.room?.name || '' };
          identityRef.current = recovered;
          setIdentity(recovered);
          saveIdentity(code, recovered);
          if (recovered.name) saveName(recovered.name);
        }
        // Remember the room's name next to the token, so the lobby and
        // the room browser can list it without anyone memorizing a code.
        const roomName = json.state.room?.name;
        if (roomName && identityRef.current?.token && identityRef.current.roomName !== roomName) {
          identityRef.current = { ...identityRef.current, roomName };
          saveIdentity(code, identityRef.current);
        }
      }
    },
    [code]
  );

  const headersFor = useCallback((extra = {}) => {
    const headers = { ...extra, ...profileHeaders() };
    if (identityRef.current?.token) headers['x-geo-player'] = identityRef.current.token;
    return headers;
  }, []);

  const refresh = useCallback(async () => {
    if (activeActions.current || polling.current?.code === code) return null;
    const epoch = actionEpoch.current;
    const request = { code };
    polling.current = request;
    try {
      const { res, json } = await roomRequest(`/api/geo/rooms/${code}`, { headers: headersFor(), cache: 'no-store' });
      if (codeRef.current !== code || epoch !== actionEpoch.current) return null;
      if (!res.ok) {
        setError({ code: json.code || 'error', message: json.error || 'Could not load the room', status: res.status });
        return null;
      }
      setError(null);
      apply(json);
      return json.state;
    } catch {
      if (codeRef.current !== code || epoch !== actionEpoch.current) return null;
      setError({ code: 'connection', message: 'Connection lost. Reconnecting automatically. Your seat is saved.' });
      return null;
    } finally {
      if (polling.current === request) polling.current = null;
    }
  }, [code, headersFor, apply]);

  // The poll.
  useEffect(() => {
    if (!ready) return undefined;
    let stopped = false;
    let timer = 0;
    const loop = async () => {
      if (stopped) return;
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        try {
          await refresh();
        } catch {
          /* network hiccup; try again next tick */
        }
      }
      if (stopped) return;
      const phase = stateRef.current?.room?.phase;
      const busy = phase === 'guessing' || phase === 'reveal' || phase === 'loading' || phase === 'locating';
      timer = setTimeout(loop, busy ? 1500 : 3000);
    };
    loop();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh().catch(() => {});
    };
    const onOffline = () => setError({ code: 'connection', message: 'You are offline. Reconnecting automatically. Your seat is saved.' });
    const onOnline = () => refresh().catch(() => {});
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [ready, refresh]);

  const act = useCallback(
    async (action, body = {}) => {
      actionEpoch.current += 1;
      activeActions.current += 1;
      try {
        const { res, json } = await roomRequest(`/api/geo/rooms/${code}`, {
          method: 'POST',
          headers: headersFor({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ action, ...body }),
        });
        if (!res.ok) {
          const err = new Error(json.error || 'That did not work');
          err.code = json.code;
          err.status = res.status;
          throw err;
        }
        apply(json);
        return json;
      } catch (error) {
        if (error.name === 'AbortError') throw new Error('The connection timed out. Your game is saved; reconnecting will check whether the action completed.');
        throw error;
      } finally { activeActions.current -= 1; }
    },
    [code, headersFor, apply]
  );

  const adopt = useCallback(
    (id) => {
      identityRef.current = id;
      setIdentity(id);
      saveIdentity(code, id);
      if (id?.name) saveName(id.name);
    },
    [code]
  );

  const join = useCallback(
    async (name) => {
      const json = await act('join', { name });
      adopt({ token: json.token, playerId: json.playerId, name: json.state?.me?.name || name });
      return json;
    },
    [act, adopt]
  );

  const serverNow = useCallback(() => Date.now() + offsetRef.current, []);

  return { state, error, identity, ready, refresh, act, join, adopt, serverNow };
}

/** A clock that re-renders on an interval, for countdowns. */
export function useNow(intervalMs = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
