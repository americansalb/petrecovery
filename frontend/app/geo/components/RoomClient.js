'use client';

/**
 * A multiplayer room, start to finish: join, wait in the lobby, play
 * each round on the shared clock, see everyone's pins at the reveal,
 * then the standings and a rematch. State comes from the poll in
 * useRoom; the imagery and the map are the solo game's components.
 *
 * Immersive route: no site chrome; the X in the HUD leads to /geo/rooms.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import ScriptSample from './script/ScriptSample';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, Check, RotateCcw, X, Map as MapIcon } from 'lucide-react';
import { DEFAULT_PLAYER_NAME, initials, isLanguageGame } from '@/app/lib/geo/rooms';
import { useRoom, useNow, loadName, saveIdentity } from '../lib/useRoom';
import { useFitClue } from '../lib/useFitClue';
import { useWakeLock } from '../lib/useWakeLock';
import { nameList } from '../lib/matchPresentation';
import { ensureProfile } from '../lib/profile';
import AppleLookAroundPane from './AppleLookAroundPane';
import AppleGuessMap from './AppleGuessMap';
import { ensureLookAround } from '../lib/lookAround';
import { useOpenFrom } from '../lib/motion';
import { mapKitAuth, mapKitRefusalMessage, onMapKitAuth } from '../lib/appleMapKit';
import { configErrorMessage, loadGeoConfig } from '../lib/serverConfig';
import MatchHud from './rooms/MatchHud';
import RoomDialog from './rooms/RoomDialog';
import { revealHeight } from './rooms/RevealPanel';
import './round.css';
import SetupNotice from './SetupNotice';
import AccountDialog from './AccountDialog';
import { ignoreGameShortcut } from '../lib/mapKeyboard';
import { useInset } from '../lib/useInset';
import Earth from './earth/Earth';
import { FACES, SkyPage } from './earth/Sky';
import ClipPlayer from './listen/ClipPlayer';
import { JoinPanel, LobbyPanel, LoadingPanel, Panel, ReactionToasts, ReactionsBar, RevealPanel, StandingsPanel, LocatingPanel } from './rooms/RoomPanels';

const MAP_SIZES = ['small', 'medium', 'large'];
const DESKTOP_SIZE = {
  small: 'sm:w-80 sm:h-72',
  medium: 'sm:w-[30rem] sm:h-80',
  large: 'sm:w-[44rem] sm:h-[32rem]',
};
// A pin that was placed and never locked in is sent this long before the
// clock runs out, so it still counts, as it does in solo play. The
// server closes the round at zero, and the guess has to get there first.
const AUTO_LOCK_MS = 1500;
// One empty result list for every render that has none, so the map is
// never handed a "new" one (see mapResults).
const NO_RESULTS = [];
// With every guess this close, the streets say more than the globe does.
const CLOSE_KM = 120;

/**
 * The same object for as long as `key` is the same. Each poll of the
 * room is a new state object, and a map that is handed a new answer
 * draws and frames it again.
 */
function useKeyed(value, key) {
  const ref = useRef({ key: null, value });
  if (ref.current.key !== key) ref.current = { key, value };
  return ref.current.value;
}
function MessagePanel({ title, message, children }) {
  return (
    <Panel>
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-pe-warm" />
        <div>
          <h2 className="ui-h2">{title}</h2>
          <p className="mt-1 text-sm text-pe-muted">{message}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {children}
        <Link href="/geo/rooms" className="ui-btn ui-btn--secondary">
          Back to Multiplayer
        </Link>
      </div>
    </Panel>
  );
}

/** The whole screen while something loads. */
function Curtain({ children }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-pe-canvas text-pe-muted" role="status">
      {children}
    </div>
  );
}

/**
 * Nothing left to do this round: who the room is waiting for, and
 * something to do meanwhile. The reactions were on the screen for the
 * whole round, over the map, before anybody had a use for them.
 */
function Waiting({ title, line, onReact, emoji, busy }) {
  return (
    <>
      <p role="status">
        <strong>
          <Check size={16} strokeWidth={3} aria-hidden="true" />
          {title}
        </strong>{' '}
        <span>{line}</span>
      </p>
      <ReactionsBar onReact={onReact} disabled={busy} emoji={emoji || undefined} />
    </>
  );
}

export default function RoomClient({ code }) {
  const params = useSearchParams();
  const presetName = params.get('name') || '';
  const { state, error, identity, ready, refresh, act, join, serverNow } = useRoom(code);
  useNow(250);

  const [server, setServer] = useState(null);
  const [mapkit, setMapkit] = useState(null);
  const [locateAttempt, setLocateAttempt] = useState(0);
  const [sdkError, setSdkError] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [pin, setPin] = useState(null);
  const [mapSize, setMapSize] = useState('small');
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [defaultName, setDefaultName] = useState('');
  const [accountGate, setAccountGate] = useState(false);
  // null until the server has said. Join asks again rather than show the
  // sign-up form to somebody who has an account and a slow connection.
  const [signedIn, setSignedIn] = useState(null);
  const pendingJoinRef = useRef('');
  /** true or false once the server has answered, null when it did not. */
  const checkAccount = useCallback(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('/api/geo/auth/me', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) return null;
      const known = Boolean((await response.json()).signedIn);
      setSignedIn(known);
      return known;
    } catch {
      return null; // Room polling displays connection failures.
    } finally {
      clearTimeout(timer);
    }
  }, []);
  useEffect(() => {
    let live = true;
    let retry = 0;
    const check = async () => {
      clearTimeout(retry);
      const known = await checkAccount();
      if (!live) return;
      // One lost answer used to leave a player who followed a rematch on
      // the join page for good.
      if (known === null) retry = setTimeout(check, 2000);
      if (!known) return;
      const profile = await ensureProfile('').catch(() => null);
      if (live && profile?.name) setDefaultName(profile.name);
    };
    check();
    window.addEventListener('geo:session-changed', check);
    window.addEventListener('focus', check);
    return () => { live = false; clearTimeout(retry); window.removeEventListener('geo:session-changed', check); window.removeEventListener('focus', check); };
  }, [checkAccount]);
  const paneRef = useRef(null);
  const mapFrameRef = useRef(null);
  const clueRef = useRef(null);
  const stageRef = useRef(null);
  const inset = useInset(stageRef);
  const lastRoundRef = useRef(null);
  const myLocateRef = useRef(null);
  const candidatesCacheRef = useRef({ key: '', value: null });
  const autoJoinedRef = useRef(false);
  const zeroRef = useRef('');
  const wasInRef = useRef(false);
  const liveRef = useRef({ pin: null, busy: false, phase: '' });

  const room = state?.room;
  const phase = room?.phase || '';
  const status = room?.status || '';
  const me = state?.me || null;
  // The two language games share a layout: a clue and a map together.
  const isScript = isLanguageGame(room?.config);
  const isListen = room?.config?.game === 'listen';
  // Every room is on Look Around; the provider on a room's config is
  // normalized to apple before it is stored (app/lib/geo/modes.js).
  const imageryConfigured = isScript || Boolean(server?.providers?.apple?.configured);
  if (state?.round) lastRoundRef.current = state.round;
  const shownRound = state?.round || lastRoundRef.current;
  const locating = state?.locating || null;
  useFitClue(clueRef, isScript && phase === 'guessing' && me ? shownRound?.text : '');

  // Apple rooms: the places the pane tries. Kept the same array across
  // polls (and, for the browser that found the place, across the change
  // to guessing), so the pane does not restart its search every poll.
  let appleCandidates = null;
  {
    let key = '';
    let fresh = null;
    if (phase === 'locating' && locating) {
      key = `locating:${locating.index}:${JSON.stringify(locating.candidates)}`;
      fresh = locating.candidates || [];
    } else if ((phase === 'guessing' || phase === 'reveal') && shownRound?.coordinate) {
      const mine = myLocateRef.current;
      if (mine && mine.index === shownRound.index && mine.candidates) {
        key = mine.key;
        fresh = mine.candidates;
      } else {
        key = `placed:${shownRound.index}:${shownRound.coordinate.lat},${shownRound.coordinate.lng}`;
        fresh = [shownRound.coordinate];
      }
    }
    if (key && candidatesCacheRef.current.key !== key) candidatesCacheRef.current = { key, value: fresh };
    appleCandidates = key ? candidatesCacheRef.current.value : null;
  }
  liveRef.current = { pin, busy, phase };

  useEffect(() => {
    setDefaultName(presetName || loadName());
  }, [presetName]);

  useEffect(() => {
    let alive = true;
    loadGeoConfig({ shouldStop: () => !alive })
      .then((data) => alive && data && setServer(data))
      .catch((error) => alive && setSdkError(configErrorMessage(error)));
    return () => {
      alive = false;
    };
  }, []);

  // The imagery SDK, once a game is on.
  useEffect(() => {
    if (status !== 'playing' || isScript) return undefined;
    let alive = true;
    ensureLookAround()
      .then((loaded) => alive && setMapkit(loaded))
      .catch((e) => alive && setSdkError(e?.message || 'MapKit JS failed to load'));
    return () => {
      alive = false;
    };
  }, [status, isScript]);

  // A refused token, which used to be silent. MapKit does not reject
  // one: it loads, the pane is built, and nothing is ever drawn in it.
  // A token is refused when its origin claim does not match the host
  // the page is served from, which is how Apple Maps went dark on www
  // while the apex worked (app/geo/lib/appleMapKit.js).
  useEffect(() => {
    if (isScript) return undefined;
    const settle = (state) => {
      if (state === 'failed') setSdkError(mapKitRefusalMessage());
    };
    settle(mapKitAuth());
    return onMapKitAuth(settle);
  }, [isScript]);


  // Resume the requested join after signup, or follow a rematch link. The
  // account's name wins; a query parameter must never rename its profile.
  useEffect(() => {
    const requestedName = pendingJoinRef.current || presetName;
    // Local storage may still hold another account's token after sign-out.
    // Only the server's account-bound seat proves that this player has joined.
    if (state?.me) wasInRef.current = true;
    // Signed in is not finished: a new player is still being asked what to
    // be called, and would walk into the room as "Player".
    if (!signedIn || accountGate || !ready || !state || state.me || !requestedName || autoJoinedRef.current || wasInRef.current) return;
    if (state.room.status === 'finished') return;
    autoJoinedRef.current = true;
    ensureProfile('')
      .catch(() => null)
      .then((profile) => join(profile?.name || requestedName))
      .catch((e) => setActionError(e.message));
  }, [ready, state, presetName, join, signedIn, accountGate]);

  // A new round or phase clears the local guess.
  const roundIndex = state?.round?.index;
  useEffect(() => {
    setPin(null);
    setMobileMapOpen(false);
    setActionError('');
  }, [roundIndex, phase]);

  // Countdowns on the server's clock.
  const secondsLeft = phase === 'guessing' && state?.round?.deadline ? Math.max(0, Math.ceil((state.round.deadline - serverNow()) / 1000)) : null;
  const revealLeft = phase === 'reveal' && room?.phaseEndsAt ? Math.max(0, Math.ceil((room.phaseEndsAt - serverNow()) / 1000)) : null;
  useEffect(() => {
    const atZero = secondsLeft === 0 || revealLeft === 0;
    const key = `${phase}:${roundIndex}:${room?.version}`;
    if (!atZero || zeroRef.current === key) return undefined;
    zeroRef.current = key;
    const t = setTimeout(() => refresh().catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [secondsLeft, revealLeft, phase, roundIndex, room?.version, refresh]);

  useWakeLock(Boolean(me) && (status === 'playing' || status === 'lobby'));

  const run = useCallback(async (fn) => {
    setBusy(true);
    setActionError('');
    try {
      await fn();
    } catch (e) {
      setActionError(e?.message || 'That did not work');
    } finally {
      setBusy(false);
    }
  }, []);

  const submitGuess = useCallback(() => {
    const live = liveRef.current;
    if (!live.pin || live.busy || live.phase !== 'guessing') return;
    run(() => act('guess', live.pin));
  }, [run, act]);

  // Time nearly up with a pin on the map: that pin is the guess.
  const deadline = phase === 'guessing' ? state?.round?.deadline || 0 : 0;
  const alreadyIn = Boolean(state?.players?.find((p) => p.you)?.guessed);
  useEffect(() => {
    if (!pin || !deadline || alreadyIn || busy) return undefined;
    // A send that fails comes back through here. It tries again until the
    // round is over and no longer, with a pause: a phone with no signal
    // would otherwise retry as fast as it can.
    const left = deadline - serverNow();
    if (left <= 0) return undefined;
    const t = setTimeout(submitGuess, Math.max(250, left - AUTO_LOCK_MS));
    return () => clearTimeout(t);
  }, [pin, deadline, alreadyIn, busy, submitGuess, serverNow]);

  const onLeave = useCallback(() => {
    run(async () => {
      await act('leave').catch(() => {});
      window.location.href = '/geo/rooms';
    });
  }, [run, act]);

  const onRematch = useCallback(() => {
    run(async () => {
      const res = await act('rematch');
      const next = res?.rematch;
      if (!next?.code) throw new Error('No rematch room came back');
      if (next.token) saveIdentity(next.code, { token: next.token, playerId: next.playerId, name: state?.me?.name || '' });
      window.location.href = `/geo/room/${next.code}`;
    });
  }, [run, act, state?.me?.name]);

  // Keyboard: Space/Enter guess, R return to start, M map size, Esc closes the sheet.
  useEffect(() => {
    const onKey = (event) => {
      if (ignoreGameShortcut(event)) return;
      if (event.key === ' ' || event.key === 'Enter') {
        if (liveRef.current.phase === 'guessing' && liveRef.current.pin) {
          event.preventDefault();
          submitGuess();
        }
      } else if (event.key === 'r' || event.key === 'R') {
        paneRef.current?.returnToStart?.();
      } else if (event.key === 'm' || event.key === 'M') {
        setMapSize((size) => MAP_SIZES[(MAP_SIZES.indexOf(size) + 1) % MAP_SIZES.length]);
      } else if (event.key === 'Escape') {
        setMobileMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [submitGuess]);

  // Everyone's pins at the reveal.
  // The map redraws whenever this is a new array: in guess mode it goes
  // back to the whole world, and in the reveal the line plays again. The
  // room is polled every few seconds and every poll is a new state
  // object, so keyed on `state` this was a new array every poll: a
  // player who had zoomed in to place a pin was thrown back out to the
  // world every three seconds, and the reveal's line replayed. It is
  // keyed on what it shows instead.
  const revealKey = phase === 'reveal' && state?.reveal
    ? JSON.stringify([
        room?.roundIndex,
        state.reveal.answer,
        state.reveal.guesses,
        (state.players || []).map((p) => [p.id, p.name, p.color, p.cosmetics?.pin || null]),
      ])
    : '';
  const mapResults = useMemo(() => {
    const reveal = state?.reveal;
    if (!reveal || phase !== 'reveal') return NO_RESULTS;
    const byId = Object.fromEntries((state.players || []).map((p) => [p.id, p]));
    const answer = { lat: reveal.answer.lat, lng: reveal.answer.lng };
    const items = reveal.guesses
      .filter((g) => Number.isFinite(g.lat) && Number.isFinite(g.lng))
      .map((g, i) => {
        const p = byId[g.playerId];
        return { guess: { lat: g.lat, lng: g.lng }, answer, label: initials(p?.name || '?'), color: p?.color || '#84baff', pin: p?.cosmetics?.pin || null, title: p?.name || 'Guess', answerMarker: i === 0, answerLabel: '★', answerTitle: 'The place' };
      });
    if (!items.length) items.push({ answer, answerMarker: true, answerLabel: '★', answerTitle: 'The place' });
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealKey]);

  const rawAnswer = state?.reveal?.scriptAnswer;
  const scriptAnswer = useKeyed(rawAnswer, rawAnswer ? `${room?.roundIndex}:${rawAnswer.name}:${rawAnswer.endonym}` : '');

  // Everybody's pins for the globe, which takes the guesses and the
  // answer apart: a language is an area, and a street is a point.
  const scriptResults = useMemo(
    () => mapResults.filter((r) => r.guess).map((r) => ({ ...r.guess, color: r.color, label: r.label, title: r.title })),
    [mapResults]
  );

  // 2v2: where your teammate has locked in, on your own map.
  const rawMates = phase === 'guessing' ? state?.round?.mates || NO_RESULTS : NO_RESULTS;
  const matesKey = JSON.stringify([roundIndex, rawMates]);
  const mates = useMemo(() => {
    if (!rawMates.length) return NO_RESULTS;
    return rawMates.map((mate) => {
      const p = state.players.find((q) => q.id === mate.playerId);
      return { lat: mate.lat, lng: mate.lng, color: p?.color || '#84baff', label: initials(p?.name || '?'), title: p?.name || 'Teammate' };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matesKey]);

  const mine = state?.players?.find((p) => p.you);
  const iGuessed = Boolean(mine?.guessed);
  const inRound = phase === 'guessing' && me && !me.eliminated;
  // The guess the server holds, so a reload in the middle of a round
  // still shows where you put it.
  const rawMine = iGuessed ? state?.round?.mine || pin : null;
  const lockedPin = useKeyed(rawMine, rawMine ? `${roundIndex}:${rawMine.lat},${rawMine.lng}` : '');
  const shownPin = inRound ? (iGuessed ? lockedPin : pin) : null;
  const waitingFor = (state?.players || []).filter((p) => !p.you && !p.guessed && !p.eliminated);
  const rivals = (state?.players || []).filter((p) => !p.you && !p.eliminated);
  // What to say once there is nothing left for this player to do.
  const waiting =
    phase !== 'guessing' || !me
      ? null
      : me.eliminated
        ? { title: 'You are out.', line: 'Watch the rest of the game here.' }
        : iGuessed
          ? {
              title: 'Guess locked in.',
              line: waitingFor.length ? `Waiting for ${nameList(waitingFor)}.` : 'Everyone is in.',
            }
          : null;
  const mapMode = phase === 'reveal' ? 'result' : 'guess';
  // A reveal is on the globe, and so is a language round. A Street reveal
  // where everybody was within a town of it stays on the street map.
  const guesses = phase === 'reveal' ? (state?.reveal?.guesses || []).filter((g) => Number.isFinite(g.lat)) : NO_RESULTS;
  const close = !isScript && guesses.length > 0 && guesses.every((g) => g.distanceKm < CLOSE_KM);
  const onGlobe = Boolean(me) && ((isScript && phase === 'guessing') || (phase === 'reveal' && !close));
  const rawPlace = phase === 'reveal' && !isScript ? state?.reveal?.answer : null;
  const place = useKeyed(
    rawPlace ? { lat: rawPlace.lat, lng: rawPlace.lng, title: 'The place' } : null,
    rawPlace ? `${room?.roundIndex}:${rawPlace.lat},${rawPlace.lng}` : ''
  );
  // The reveal opens out of the card the guess was made on, as it does in
  // solo play. Here the server starts it, seconds after the guess, so the
  // card's resting place is tracked rather than read at a click.
  useOpenFrom(mapFrameRef, mapMode === 'result');
  let mapClass;
  if (mapMode === 'result' && close) {
    mapClass = 'pe-match-result-map absolute z-30 flex flex-col overflow-hidden';
  } else if (inRound && !iGuessed) {
    mapClass = mobileMapOpen
      ? 'pe-room-map-sheet fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-3xl bg-pe-surface'
      : `pe-room-map-dock invisible pointer-events-none absolute -left-[9999px] top-0 z-30 flex h-72 w-80 flex-col overflow-hidden rounded-3xl bg-pe-surface shadow-lg transition-all duration-200 sm:visible sm:pointer-events-auto sm:left-auto sm:top-auto sm:bottom-14 sm:right-4 ${DESKTOP_SIZE[mapSize]}`;
  } else {
    mapClass = 'invisible pointer-events-none absolute -left-[9999px] top-0 flex h-64 w-64 flex-col';
  }

  const mark = useKeyed(mine ? { color: mine.color, label: initials(mine.name) } : null, mine ? `${mine.color}${mine.name}` : '');
  const lockIn = (
    <button type="button" onClick={submitGuess} disabled={!pin || busy} data-geo-guess className="ui-btn ui-btn--primary ui-btn--lg">
      {busy ? 'Locking in…' : pin ? 'Lock in guess' : isScript ? 'Pin where it is spoken' : 'Place your pin on the map'}
    </button>
  );
  const notFound = error?.status === 404;
  const joined = Boolean(identity && me);
  const imageryReady = isScript || Boolean(mapkit);
  // Players only: every panorama a browser opens is a billed load, and
  // the meter charges the room's players. The server withholds the
  // panorama id from anyone who has not joined; this keeps the pane from
  // mounting for them at all.
  const showApple = !isScript && mapkit && joined && status === 'playing' && appleCandidates?.length > 0;

  return (
    <div
      ref={stageRef}
      className="pe-room fixed inset-0 z-[60] select-none overflow-hidden bg-pe-canvas text-pe-fg"
      data-room-phase={phase || undefined}
      data-globe={onGlobe ? '' : undefined}
      data-revealed={onGlobe && phase === 'reveal' ? '' : undefined}
      style={phase === 'reveal' ? { '--reveal-h': `${revealHeight(state)}px` } : undefined}
    >
      {showApple ? (
        <AppleLookAroundPane
          ref={paneRef}
          mapkit={mapkit}
          candidates={appleCandidates}
          roundKey={String(shownRound?.index ?? locating?.index ?? 0)}
          allowMove={room.config.move}
          allowPan={room.config.pan}
          allowZoom={room.config.zoom}
          onAttempt={(i) => setLocateAttempt(i + 1)}
          onLocated={(i) => {
            // The first browser to find imagery places the round for everyone.
            if (liveRef.current.phase === 'locating' && locating) {
              myLocateRef.current = { index: locating.index, candidates: appleCandidates, key: candidatesCacheRef.current.key };
              act('locate', { index: i }).catch(() => {});
            }
          }}
          onFailed={() => {}}
        />
      ) : null}

      {/* The one Earth, behind every screen of the room but a street: it
          turns behind the lobby, comes up close for a language round and
          the reveal, and goes back again. */}
      {state && !(phase === 'guessing' && !isScript) ? (
        <Earth
          pose={onGlobe ? 'map' : 'horizon'}
          scene={phase}
          face={FACES[room?.config?.game] || FACES.street}
          rings={isListen}
          night={!phase || phase === 'lobby' || phase === 'finished'}
          inset={inset}
          pin={shownPin}
          onPin={inRound && !iGuessed ? setPin : undefined}
          mark={mark}
          mates={mates}
          mode={mapMode}
          answer={scriptAnswer}
          place={place}
          results={scriptResults}
        />
      ) : null}
      {onGlobe ? <div className="pe-scrim" aria-hidden="true" /> : null}

      {/* The words of a language round, over the globe. */}
      {isScript && joined && phase === 'guessing' && shownRound?.text ? (
        <section ref={clueRef} className="pe-clue" aria-label="Language clue" tabIndex={0} data-covers>
          <p className="pe-clue-question">Where is this language spoken?</p>
          <ScriptSample text={shownRound.text} script={shownRound.script} />
        </section>
      ) : null}
      {isScript && joined && phase === 'guessing' ? (
        <footer className="pe-foot" data-covers>
          {isListen && shownRound?.clipToken ? <ClipPlayer key={shownRound.index} token={shownRound.clipToken} clips={shownRound.clips} auto /> : null}
          {inRound && !iGuessed ? lockIn : null}
          {waiting ? (
            <div className="pe-room-waiting" data-out={me.eliminated || undefined}>
              <Waiting {...waiting} onReact={(emoji) => act('react', { emoji })} emoji={me.reactions} busy={busy} />
            </div>
          ) : null}
        </footer>
      ) : null}

      {/* HUD during a round and the reveal */}
      {joined && (phase === 'guessing' || phase === 'reveal') ? (
        <>
          <MatchHud state={state} secondsLeft={secondsLeft} onLeave={() => setLeaving(true)} />

          {/* Street: looking around on the left, the map on the right,
              clear of the imagery's own logo along the bottom edge. */}
          {phase === 'guessing' && !isScript ? (
            <div className="pe-room-street-bar">
              <button type="button" onClick={() => paneRef.current?.returnToStart?.()} className="pe-round-button" aria-label="Return to start" title="Return to start (R)">
                <RotateCcw size={20} aria-hidden="true" />
              </button>
              {inRound && !iGuessed && !mobileMapOpen ? (
                <button type="button" onClick={() => setMobileMapOpen(true)} className="ui-btn ui-btn--primary ui-btn--lg pe-room-open-map">
                  <MapIcon size={20} aria-hidden="true" />
                  {pin ? 'Back to the map' : 'Make a guess'}
                </button>
              ) : null}
            </div>
          ) : null}

          {waiting && !isScript ? (
            <div className="pe-room-waiting pe-room-waiting--over" data-out={me.eliminated || undefined}>
              <Waiting {...waiting} onReact={(emoji) => act('react', { emoji })} emoji={me.reactions} busy={busy} />
            </div>
          ) : null}
          <ReactionToasts reactions={state.reactions || []} players={state.players} />
          {actionError ? <div role="alert" className="pe-room-notice" data-tone="bad">{actionError}</div> : null}
        </>
      ) : null}

      {/* The one map, moved by class between guessing and the reveal.
          It lives for the whole match, off screen between rounds, as the
          solo game's does. Mounted only for guessing and the reveal, it
          was built again every round after that round's Look Around, and
          MapKit then painted the map's rectangle, flipped top to bottom,
          as a black box over the panorama. Keeping it also saves building
          a map every round. */}
      {!isScript && imageryReady && joined && (status === 'playing' || phase === 'guessing' || phase === 'reveal') ? (
        <div ref={mapFrameRef} className={`geo-map-frame ${mapClass}`}>
          {inRound && !iGuessed ? (
            <div className="pe-map-toolbar">
              <span>Place your guess</span>
              {!mobileMapOpen ? (
                <div className="hidden sm:flex" role="group" aria-label="Map size">
                  {MAP_SIZES.map((size) => (
                    <button key={size} type="button" onClick={() => setMapSize(size)} aria-pressed={mapSize === size} aria-label={`${size} map`}>
                      {size === 'small' ? 'S' : size === 'medium' ? 'M' : 'L'}
                    </button>
                  ))}
                </div>
              ) : null}
              {mobileMapOpen ? (
                <button type="button" onClick={() => setMobileMapOpen(false)} aria-label="Close map" className="pe-map-close">
                  <X size={20} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="min-h-0 flex-1">
            <AppleGuessMap mapkit={mapkit} pin={shownPin} pinColor={mine?.color} mates={mates} onPin={setPin} results={mapResults} mode={mapMode} interactive={inRound && !iGuessed} />
          </div>
          {/* The same footer as a solo round: what to do on the left,
              the one thing to press on the right. On a phone the button
              has the whole width, and says what to do itself. */}
          {inRound && !iGuessed ? (
            <div className="pe-room-map-foot">
              <p>{pin ? 'Space or Enter guesses too.' : null}</p>
              {lockIn}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Screens */}
      {accountGate ? <AccountDialog name={defaultName} onNameChange={setDefaultName} returnTo={`/geo/room/${code}?name=${encodeURIComponent(defaultName)}`} onClose={() => { pendingJoinRef.current = ''; setAccountGate(false); }} onAuthenticated={() => { setSignedIn(true); setAccountGate(false); }} /> : null}
      {!ready || (!state && !error) ? <SkyPage title="Multiplayer" note="Opening the room" className="pe-between--page" role="status" /> : null}
      {notFound ? <MessagePanel title="No room with that code" message="Codes are six letters and numbers. Check it with whoever sent it, or open a new room." /> : null}
      {/* With a game on the screen, a poll that failed is a line over it.
          It was a whole panel for anything but a dropped connection, so
          one bad answer from the server covered the round. */}
      {error && !notFound && state ? (
        <div role="status" className="pe-room-notice">
          {error.code === 'connection' ? error.message : 'The room did not answer. Trying again.'}
        </div>
      ) : null}
      {error && !notFound && !state ? <MessagePanel title={error.code === 'connection' ? 'Reconnecting' : 'The room could not be loaded'} message={error.message} /> : null}
      {state && !joined && !notFound ? (
        <JoinPanel
          state={state}
          defaultName={defaultName}
          onJoin={() =>
            run(async () => {
              // The account's name, as the resumed join below uses. The
              // panel used to send whatever was in a name box, and a
              // profile takes any name it is sent: a player who cleared
              // the box and pressed Join had their account renamed
              // "Player".
              const known = signedIn ?? (await checkAccount());
              if (known === null) throw new Error('No connection. Try again in a moment.');
              if (!known) { pendingJoinRef.current = defaultName || DEFAULT_PLAYER_NAME; setAccountGate(true); return; }
              const profile = await ensureProfile('').catch(() => null);
              await join(profile?.name || defaultName || DEFAULT_PLAYER_NAME);
            })
          }
          busy={busy}
          error={actionError || (wasInRef.current && !busy && status === 'lobby' ? 'You are no longer in this room.' : '')}
        />
      ) : null}
      {joined && phase === 'lobby' ? (
        <LobbyPanel
          state={state}
          onStart={() => run(() => act('start'))}
          onLeave={onLeave}
          onSetup={(setup) => run(() => act('setup', setup))}
          onTeam={(team) => run(() => act('team', team))}
          onShuffle={() => run(() => act('shuffle'))}
          onRemove={(playerId) => run(() => act('remove', { playerId }))}
          busy={busy}
          error={actionError}
        />
      ) : null}
      {joined && phase === 'loading' ? <LoadingPanel state={state} /> : null}
      {joined && phase === 'locating' ? <LocatingPanel state={state} attempt={locateAttempt} /> : null}
      {joined && phase === 'reveal' ? (
        <RevealPanel state={state} secondsLeft={revealLeft ?? 0} onNext={() => run(() => act('next', { phase, roundIndex: room?.roundIndex }))} onReact={(emoji) => act('react', { emoji })} busy={busy} />
      ) : null}
      {joined && status === 'finished' ? <StandingsPanel state={state} onRematch={onRematch} onLeave={onLeave} busy={busy} error={actionError} /> : null}
      {server && !imageryConfigured && joined && status !== 'finished' ? (
        <Panel>
          <SetupNotice provider="apple" missing={server?.providers?.apple?.missing || []} />
        </Panel>
      ) : null}
      {sdkError && !isScript ? <MessagePanel title="Apple Look Around did not load" message={sdkError} /> : null}
      {joined && status === 'playing' && !imageryReady && !sdkError && imageryConfigured && (phase === 'guessing' || phase === 'reveal' || phase === 'locating') ? (
        <Curtain>Loading Look Around</Curtain>
      ) : null}
      {leaving && status === 'playing' ? (
        <RoomDialog title="Leave this game?" onClose={() => setLeaving(false)}>
          {(close) => (
            <>
              <p className="mt-2 text-pe-muted">
                {room.config?.teams
                  ? 'Your teammate plays on without you. You cannot come back into this game.'
                  : rivals.length === 1
                    ? `${rivals[0].name} wins if you leave.`
                    : 'The others play on without you. You cannot come back into this game.'}
              </p>
              <div className="mt-5 grid gap-3">
                <button type="button" onClick={close} className="ui-btn ui-btn--primary ui-btn--lg ui-btn--block">Keep playing</button>
                <button type="button" onClick={onLeave} disabled={busy} className="ui-btn ui-btn--danger ui-btn--lg ui-btn--block">Leave game</button>
              </div>
            </>
          )}
        </RoomDialog>
      ) : null}
    </div>
  );
}
