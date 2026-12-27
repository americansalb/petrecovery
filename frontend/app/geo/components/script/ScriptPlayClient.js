'use client';

/**
 * /geo/script/play and /geo/listen/play: a language game on your own.
 * Script gives you the sentence to read and Listen gives you somebody
 * saying it (ClipPlayer); everything after that is the same.
 *
 * Read a sentence, pin where that language is used. Settings come
 * from the query string (app/lib/geo/script.js), so a link is a whole
 * game and a seed replays the same sentences in the same order.
 *
 * Immersive route (app/lib/navChrome.js): the screen is the game's, and
 * the X leads back to the lobby.
 *
 * The map is Apple's, like the rest of the game (AppleScriptMap), and
 * behind it is the game's own keyless map (LeafletScriptMap), drawn
 * from polygons already in the bundle. No key, no quota, no account,
 * and no bill: a clone with an empty environment still plays, and a
 * fallback that cost money would be a worse problem than the one it
 * solves.
 *
 * The round only falls to it when MapKit says no in as many words, or
 * never arrives. Apple answering slowly is not Apple refusing.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Flag, Loader2, MapPin, RotateCcw, X } from 'lucide-react';
import { formatDistance, formatScore } from '@/app/lib/geo/distance';
import { randomSeedString } from '@/app/lib/geo/random';
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import {
  highlightMarkers,
  normalizeScriptConfig,
  scriptConfigToQuery,
} from '@/app/lib/geo/script';
import dynamic from 'next/dynamic';
import {
  initializeMapKit,
  mapKitAuth,
  onMapKitAuth,
} from '../../lib/appleMapKit';
import AppleScriptMap from './AppleScriptMap';
import ScriptSample from './ScriptSample';
import ClipPlayer from '../listen/ClipPlayer';
import SaveScore from '../guest/SaveScore';
import GuestTag from '../guest/GuestTag';
import { useSavedGame } from '../../lib/savedGame';
import { playerMessage } from '../../lib/networkError';
import { takeRoundReply, ticketFor } from '../../lib/guestPass';
import { ensureProfile, profileHeaders } from '../../lib/profile';
import { loadName } from '../../lib/useRoom';
import GuestLimit from '../guest/GuestLimit';
import { TimerRing } from '../GameHud';
import Card from '../ui/Card';
// The screen's own stylesheet: the light palette the map is drawn in,
// and the animations. Imported here rather than by the map, which is
// loaded late, so the sentence and the panels animate before the map's
// chunk has landed.
import { SignPage } from '../signs/SignOnPosts';
import './script-round.css';

// Leaflet touches window on import, so it cannot render on the server.
// Keyless on purpose: see LeafletScriptMap.
// How long MapKit gets to arrive at all. It is 800 KB and a bad enough
// network never delivers it, which is the one case with no error event
// to wait for. Once it HAS arrived there is no second clock: Apple
// answering slowly is not Apple refusing, and treating it as a refusal
// is what put the keyless map in front of players on a site where Apple
// works.
const MAPKIT_LOAD_MS = 12000;
// The panorama round's chrome, so the two halves of the game look
// like one game (app/geo/components/GameHud.js).
// A script round is the one screen in the game with no imagery on it,
// so it is the one screen that is light: a map reads better as paper
// than as a hole in the dark, and the sentence is there to be read.
const PILL = 'pe-hud-pill';
const ICON_BUTTON = `${PILL} flex h-11 w-11 items-center justify-center text-pe-fg transition hover:bg-pe-raised focus:outline-none focus-visible:ring-2 focus-visible:ring-pe-accent`;

/**
 * A number that arrives rather than appears. Short enough that nobody
 * waits for it, long enough that the eye follows it up.
 */
function useCountUp(value, duration = 650) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined' || !Number.isFinite(value))
      return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setShown(value);
      return undefined;
    }
    let frame = 0;
    const started = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - started) / duration);
      // Fast then settling, so the last hundred points land softly.
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return shown;
}

const LeafletScriptMap = dynamic(() => import('./LeafletScriptMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-[#a9d9ec]" />,
});

export default function ScriptPlayClient({ game: asked = 'script' }) {
  const params = useSearchParams();
  const seed = normalizeScriptConfig({ seed: params.get('seed') }).seed;
  useEffect(() => {
    if (seed) return;
    // Old/homepage links may omit the seed. Give the URL a stable game ID
    // BEFORE mounting the player, otherwise refresh invents another game
    // and cannot match the saved checkpoint. Next observes native history.
    const canonical = new URLSearchParams(params.toString());
    canonical.set('seed', randomSeedString());
    // null, not history.state: Next ignores a replaceState that carries
    // its own state, so useSearchParams never saw the seed and a seedless
    // link sat on "Opening game" for good. Next copies its state across.
    window.history.replaceState(null, '', `${window.location.pathname}?${canonical}${window.location.hash}`);
  }, [params, seed]);
  if (!seed) return <SignPage dusk title={GAME_LABELS[asked]} note="Opening game" className="pe-between--page" role="status" />;
  return <ScriptPlayGame key={params.toString()} params={params} asked={asked} />;
}

function ScriptPlayGame({ params, asked }) {
  const config = useMemo(() => {
    const raw = Object.fromEntries(params?.entries?.() || []);
    const normal = normalizeScriptConfig(asked === 'listen' ? { ...raw, voice: true } : raw);
    return { ...normal, seed: normal.seed || randomSeedString() };
  }, [params, asked]);
  // From the config rather than the address, so a link from the Voices
  // beta (/geo/script/play?voice=1) is a Listen game as well.
  const game = config.voice ? 'listen' : 'script';

  const [roundIndex, setRoundIndex] = useState(0);
  const [round, setRound] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // The guest games are used up for today (server/guestPass.js).
  const [guestLimit, setGuestLimit] = useState(null);
  const [pin, setPin] = useState(null);
  const [result, setResult] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [history, setHistory] = useState([]);
  const [sending, setSending] = useState(false);
  // A guess that did not reach the server. The round and the pin stay,
  // and pressing the button again sends it again.
  const [guessError, setGuessError] = useState('');
  // Bumped by Try again, to ask for the same round once more.
  const [attempt, setAttempt] = useState(0);
  const submittingRef = useRef(false);
  const [secondsLeft, setSecondsLeft] = useState(config.timer || 0);
  const [mapTrouble, setMapTrouble] = useState(false);
  const [mapkit, setMapkit] = useState(null);
  const [provider, setProvider] = useState('pending');
  // How much of the map's bottom edge the hint and the Guess button
  // cover, so Apple's logo, legal link and zoom buttons sit above them.
  const controlsRef = useRef(null);
  const [controlsHeight, setControlsHeight] = useState(0);
  useEffect(() => {
    const node = controlsRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => setControlsHeight(Math.round(node.getBoundingClientRect().height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [result]);
  const playthrough = params.get('replay');
  const resumeUrl = `/geo/${game}/play?${scriptConfigToQuery(config)}${playthrough ? `&replay=${encodeURIComponent(playthrough)}` : ''}&resume=1`;
  const { ready: saveReady, saveError } = useSavedGame({
    kind: game, url: resumeUrl,
    snapshot: { config, roundIndex, history, result },
    enabled: Boolean(result) || history.length >= config.rounds,
    // A refresh is still this playthrough. A deliberate replay has a fresh
    // key in its URL, so it cannot accidentally restore the finished set.
    resume: true,
    restore: (saved) => {
      if (!Array.isArray(saved.history)) return;
      // Older clients could let the last timer score again after the summary.
      // Keep a private checkpoint inside the configured round count.
      const restoredHistory = saved.history.slice(0, config.rounds);
      const restoredIndex = Math.min(config.rounds, Math.max(0, Number.isInteger(saved.roundIndex) ? saved.roundIndex : restoredHistory.length));
      setHistory(restoredHistory);
      setRoundIndex(restoredIndex);
      setResult(restoredIndex < config.rounds ? saved.result || null : null);
      const last = restoredHistory[restoredHistory.length - 1];
      if (last) setRound({ text: last.text, script: last.script });
      setLoading(false);
    },
  });

  // Which map the round is played on. Apple, unless Apple says no.
  //
  // "Says no" has to mean an error and nothing else. This used to give
  // MapKit three seconds to confirm the token after the script landed
  // and treat the silence as a refusal, which meant any page where the
  // Initialized event had already fired before this screen mounted, or
  // any connection slow enough to miss the window, drew the keyless map
  // on a site where Apple works perfectly well. Apple is what the rest
  // of the game runs on and what the pet site has always run on, so the
  // benefit of the doubt belongs to Apple: the round starts on it as
  // soon as MapKit loads, and only an actual error moves it.
  //
  // The one clock left is for the script never arriving at all, which
  // is a dead map rather than a slow one.
  //
  // A refusal is latched, so a token that recovers mid-game does not
  // swap the map out from under a pin.
  useEffect(() => {
    let live = true;
    let unwatch = null;
    let timer = 0;
    const settle = (state) => {
      if (!live) return;
      // A refusal always moves the round off Apple, including one that
      // arrives mid-game when the day's quota runs out. Anything else,
      // 'pending' included, leaves the round where it is: once it has
      // landed on the keyless map it stays there, because a provider
      // that changed under a placed pin would lose the pin.
      if (state === 'failed') setProvider('leaflet');
    };
    // The script itself not arriving. Nothing to authorize, nothing to
    // draw, and no error event to wait for, because MapKit never ran.
    timer = setTimeout(() => {
      if (live)
        setProvider((current) => (current === 'pending' ? 'leaflet' : current));
    }, MAPKIT_LOAD_MS);
    initializeMapKit()
      .then((sdk) => {
        if (!live) return;
        clearTimeout(timer);
        setMapkit(sdk);
        setProvider((current) => (current === 'pending' ? 'apple' : current));
        settle(mapKitAuth());
        unwatch = onMapKitAuth(settle);
      })
      .catch(() => settle('failed'));
    return () => {
      live = false;
      clearTimeout(timer);
      unwatch?.();
    };
  }, []);

  const done = history.length >= config.rounds && !result;
  const total = history.reduce((sum, row) => sum + row.score, 0);

  // One round at a time, asked for by index: the server is stateless and
  // the seed decides the game, so this is replayable and cheap.
  useEffect(() => {
    if (!saveReady || roundIndex >= config.rounds || history.length > roundIndex) return undefined;
    let live = true;
    setLoading(true);
    setError('');
    setGuessError('');
    setRound(null);
    setPin(null);
    setResult(null);
    setSelectedRegion(null);
    // A play profile first, on a browser that has none, so the guest
    // pass counts this person rather than everyone behind the address.
    // A failure plays on without one; the address is counted instead.
    (profileHeaders()['x-geo-profile'] ? Promise.resolve() : Promise.resolve().then(() => ensureProfile(loadName())).catch(() => {}))
      .then(() => fetch('/api/geo/script/round', {
        method: 'POST',
        // The play profile and this game's ticket, so the guest pass counts
        // the game once however many rounds and reloads it takes.
        headers: { 'Content-Type': 'application/json', ...profileHeaders() },
        body: JSON.stringify({ config, roundIndex, ticket: ticketFor(game, config.seed) }),
      }))
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (response.status === 429 && data?.code === 'guest_limit') {
          if (live) setGuestLimit({ resetAt: data.resetAt, network: Boolean(data.network), limit: data.limit || 3 });
          throw new Error(data.error);
        }
        if (!response.ok)
          throw new Error(data?.error || 'Could not start the round');
        takeRoundReply(game, config.seed, data);
        if (live) {
          setRound(data.round);
          setSecondsLeft(config.timer || 0);
        }
      })
      .catch((roundError) => live && setError(playerMessage(roundError, 'Could not start the round')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [config, game, roundIndex, saveReady, history.length, attempt]);

  const submit = useCallback(
    async (guess) => {
      if (!round?.token || sending || submittingRef.current || result || roundIndex >= config.rounds || history.length > roundIndex) return;
      submittingRef.current = true;
      setSending(true);
      setGuessError('');
      try {
        const response = await fetch('/api/geo/script/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: round.token, guess }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(data?.error || 'Could not score the guess');
        setResult(data.result);
        setHistory((rows) => [
          ...rows,
          // A Listen round never had its text: the guess brings it back.
          { ...data.result, text: round.text ?? data.result.text, script: round.script ?? data.result.answer?.script },
        ]);
      } catch (failure) {
        setGuessError(playerMessage(failure, 'Could not score the guess'));
      } finally {
        submittingRef.current = false;
        setSending(false);
      }
    },
    [round, sending, result, roundIndex, config.rounds, history.length],
  );

  // The clock. Running out submits whatever pin is on the map, which
  // may be none: an empty guess scores zero and still reveals.
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const pinRef = useRef(pin);
  pinRef.current = pin;
  // Once per round, and from a ref rather than from inside the
  // setSecondsLeft updater: an updater must be pure, and Strict Mode runs
  // it twice, which submitted and recorded the same round twice.
  const firedRef = useRef(null);
  useEffect(() => {
    if (!config.timer || !round?.token || result || roundIndex >= config.rounds || history.length > roundIndex) return undefined;
    const endsAt = Date.now() + config.timer * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left > 0 || firedRef.current === round.token) return;
      firedRef.current = round.token;
      clearInterval(timer);
      submitRef.current(pinRef.current);
    };
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [config.timer, config.rounds, round, result, roundIndex, history.length]);

  const next = () => {
    setRound(null);
    setPin(null);
    setResult(null);
    setRoundIndex((index) => index + 1);
  };

  if (done) {
    return (
      <Summary
        game={game}
        config={config}
        history={history}
        total={total}
        resumeUrl={resumeUrl}
        saveError={saveError}
      />
    );
  }

  if (guestLimit) {
    return (
      <div className="pe-paper fixed inset-0 z-[60] overflow-y-auto bg-pe-canvas p-4 text-pe-fg">
        <div className="mx-auto max-w-4xl py-8 sm:py-16">
          <Card tone="panel">
            <GuestLimit
              resetAt={guestLimit.resetAt}
              network={guestLimit.network}
              limit={guestLimit.limit}
              returnTo={resumeUrl}
              onAuthenticated={() => {
                setGuestLimit(null);
                setAttempt((n) => n + 1);
              }}
            />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="pe-script-round pe-paper fixed inset-0 z-[60] flex flex-col bg-pe-canvas text-pe-fg">
      {/* The sentence gets the top of the screen and the map gets the
          rest of it. It used to float over the map, which put the thing
          you are reading on top of the thing you answer on. */}
      <header className="pe-sentence-stage relative z-30 shrink-0" data-revealed={Boolean(result)}>
        <div className="mx-auto flex max-w-4xl items-start justify-between gap-3 px-3 pt-3 sm:px-4">
          <div className={`flex items-center gap-3 whitespace-nowrap px-3.5 py-1.5 ${PILL}`}>
            <div className="flex flex-col leading-tight">
              {/* Which game this is. It used to name the set of
                  languages too, and there is one set now, which is not
                  named anywhere (app/lib/geo/script.js). */}
              <span className="text-xs font-medium text-pe-muted">
                {GAME_LABELS[game]}
              </span>
              <span className="text-sm font-semibold">
                {saveReady ? <>Round {Math.min(roundIndex + 1, config.rounds)} of {config.rounds}</> : 'Opening game…'}
              </span>
            </div>
            <div className={`${config.timer ? 'hidden sm:flex' : 'flex'} flex-col border-l border-pe-line pl-3 leading-tight`}>
              <span className="text-xs font-medium text-pe-muted">
                Score
              </span>
              <span className="text-sm font-semibold tabular-nums text-pe-fg">
                {saveReady ? formatScore(total) : '…'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <GuestTag className="hidden sm:inline-flex" />
            <GuestTag compact className="inline-flex sm:hidden" />
            {config.timer ? (
              <TimerRing secondsLeft={secondsLeft} total={config.timer} />
            ) : null}
            <Link
              href={`/geo/${game}`}
              className={ICON_BUTTON}
              aria-label="Leave the game"
              title="Leave the game"
            >
              <X className="h-5 w-5" />
            </Link>
          </div>
        </div>
        <div className="wg-round-track" aria-label={`${history.length} of ${config.rounds} rounds played`}>
          {Array.from({ length: config.rounds }, (_, index) => <span key={index} data-complete={index < history.length} data-current={index === roundIndex} />)}
        </div>

        {saveError ? <p role="status" className="mx-auto max-w-4xl px-4 text-sm text-pe-bad">{saveError}</p> : null}
        <div className="mx-auto max-w-4xl px-3 pb-4 pt-3 text-center sm:px-4">
          {loading ? (
            <p className="flex items-center justify-center gap-2 py-3 text-pe-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> {!saveReady ? 'Loading your progress' : config.voice ? 'Loading the round' : 'Finding the text'}
            </p>
          ) : error ? (
            <div className="py-2 text-sm">
              <p role="alert" className="text-pe-bad">{error}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button type="button" className="ui-btn ui-btn--primary" onClick={() => setAttempt((n) => n + 1)}>
                  Try again
                </button>
                <Link href={`/geo/${game}`} className="ui-btn ui-btn--secondary">
                  Back to {GAME_LABELS[game]}
                </Link>
              </div>
            </div>
          ) : round ? (
            <div key={roundIndex} className="wg-sentence-in pe-clue-sign pe-board" data-board="brown">
              {config.voice ? (
                // Heard first. The words come with the answer, or beside the
                // voice for a player who asked for them.
                <>
                  <ClipPlayer key={round.token || roundIndex} token={round.token} clips={round.clips} auto={!result} size={result ? 'sm' : 'lg'} />
                  {round.text || result?.text ? (
                    <ScriptSample text={round.text || result.text} script={round.script || result.answer?.script} size="sm" />
                  ) : null}
                </>
              ) : (
                <ScriptSample text={round.text} script={round.script} size={result ? 'sm' : 'lg'} />
              )}
            </div>
          ) : null}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        {provider === 'apple' && mapkit ? (
          <AppleScriptMap
            mapkit={mapkit}
            pin={pin}
            onPin={setPin}
            mode={result ? 'result' : 'guess'}
            answer={result?.answer || null}
            guess={result?.guess || null}
            nearestPoint={result?.nearestPoint || null}
            selectedRegion={selectedRegion}
            guessInset={controlsHeight || undefined}
            onUnavailable={() => setProvider('leaflet')}
          />
        ) : provider === 'leaflet' ? (
          <LeafletScriptMap
            pin={pin}
            onPin={setPin}
            mode={result ? 'result' : 'guess'}
            answer={result?.answer || null}
            guess={result?.guess || null}
            nearestPoint={result?.nearestPoint || null}
            selectedRegion={selectedRegion}
            onMapTrouble={() => setMapTrouble(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#a9d9ec]">
            <Loader2 className="h-5 w-5 animate-spin text-pe-muted" />
          </div>
        )}

        {/* The world outline is one chunk of the game's own bundle; if a
            network drops it, say so rather than leaving an empty
            rectangle that looks like the game broke. */}
        {mapTrouble && !result ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-3">
            <p className="pointer-events-auto max-w-md rounded-xl border border-pe-warm bg-pe-surface px-3 py-2 text-center text-xs text-pe-warm shadow-sm">
              The world outline did not load on this network, so you are placing
              a pin on a bare grid. The round still scores.
            </p>
          </div>
        ) : null}

        {!result ? (
          <div ref={controlsRef} className="pointer-events-none absolute inset-x-0 bottom-0 z-30 p-3 sm:p-4">
            <div className="mx-auto max-w-md">
              {guessError ? (
                <p role="alert" className="mb-2 text-center text-sm font-medium text-pe-bad">
                  <span className="inline-block rounded-2xl bg-pe-surface px-3 py-1 shadow-sm">{guessError}</span>
                </p>
              ) : !pin && !loading && round ? (
                <p className="mb-2 text-center text-sm font-medium text-pe-muted">
                  <span className="rounded-full bg-pe-surface px-3 py-1 shadow-sm">
                    <span className="sm:hidden">Tap the map where that language is used</span>
                    <span className="hidden sm:inline">Click the map where that language is used</span>
                  </span>
                </p>
              ) : null}
              <button
                type="button"
                disabled={!pin || sending || !round}
                onClick={() => submit(pin)}
                data-geo-guess
                className="ui-btn ui-btn--primary ui-btn--lg pe-button pe-button--primary pointer-events-auto w-full"
              >
                {sending
                  ? 'Finding out…'
                  : pin
                    ? 'Lock in your guess'
                    : 'Place your pin to guess'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
      {result ? (
        <Reveal
          result={result}
          round={round}
          heard={Boolean(config.voice)}
          last={history.length >= config.rounds}
          onNext={next}
          selectedRegion={selectedRegion}
          onRegion={setSelectedRegion}
        />
      ) : null}
    </div>
  );
}

/**
 * A language's own name, when it is not the name above it. Tok Pisin is
 * Tok Pisin either way, and printing it twice read as a glitch.
 */
function endonymOf(answer) {
  const own = String(answer?.endonym || '').trim();
  return own && own.toLowerCase() !== String(answer?.name || '').trim().toLowerCase() ? own : '';
}

/** The answer, and how close the pin was to it. */
function Reveal({ result, round, heard, last, onNext, selectedRegion, onRegion }) {
  const { answer } = result;
  const score = useCountUp(result.score);
  return (
    <div className="pe-script-reveal wg-panel-in relative z-30 flex max-h-[44svh] shrink-0 sm:max-h-[50svh] flex-col overflow-hidden p-4">
      <div className="mx-auto min-h-0 w-full max-w-2xl overflow-y-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="ui-h1">
            {answer.name}
            {endonymOf(answer) ? (
              <span className="font-normal text-pe-muted"> {endonymOf(answer)}</span>
            ) : null}
          </h2>
          <p className="pe-num text-2xl font-extrabold">
            {formatScore(score)} {Math.round(result.score) === 1 ? 'point' : 'points'}
          </p>
        </div>
        <div className="wg-region-explorer">
          <p className="text-sm font-semibold">Where {answer.name} is spoken <span className="wg-region-key" aria-hidden="true" /></p>
          <div className="wg-region-choices" aria-label="Explore language regions">
            <button type="button" aria-pressed={selectedRegion === null} onClick={() => onRegion(null)}>All regions</button>
            {(answer.regions || []).map((region, index) => <button key={`${region.name}-${index}`} type="button" aria-pressed={selectedRegion === index} onClick={() => onRegion(index)}>{region.name}</button>)}
          </div>
          <p className="wg-region-caption">Select a region to explore its outline. These areas show usage, not exclusive language borders.</p>
        </div>
        <p className="mt-3 text-sm">
          {result.guess === null
            ? 'No pin, so no points. The clock ran out.'
            : result.inRegion
              ? 'Your pin was inside a region where this language is used.'
              : `Your pin was ${formatDistance(result.distanceKm)} from the nearest place ${answer.name} is used.`}
        </p>
        {result.alsoSpokenHere?.length ? (
          <p className="mt-2 text-sm text-pe-muted">
            Where you pinned, people speak{' '}
            {result.alsoSpokenHere.map((l) => l.name).join(', ')}.
          </p>
        ) : null}
        <details className="wg-clue-details">
          <summary>Recognize it next time</summary>
          <p className="mt-2 text-sm text-pe-muted">{answer.scriptName} script · {answer.branch} · {answer.family}. About {answer.speakers} million speakers.</p>
          <Tells answer={answer} text={round?.text ?? result.text} script={round?.script ?? answer.script} />
        </details>
        <ReportMistake key={round?.token || 'restored'} token={round?.token} answer={answer} guess={result.guess} heard={heard} />
      </div>
      <button
        type="button"
        onClick={onNext}
        className="ui-btn ui-btn--primary ui-btn--lg pe-button pe-button--primary mx-auto mt-4 w-full max-w-2xl shrink-0"
      >
        {last ? 'See the results' : 'Next round'}{' '}
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

/**
 * "Something wrong?"
 *
 * A player who thinks the map, a hint or the language is wrong says so
 * here, and the admin screen piles the reports up by language so the
 * same complaint from many people stands out (server/reports.js). It
 * stays folded away until asked for, because most rounds nobody
 * disagrees with anything, and it needs the round token: a round
 * restored after a reload has none, so it has no button either.
 */
function ReportMistake({ token, answer, guess, heard }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  // The answer panel scrolls, and the form opens below the fold of it on
  // a phone; bring it up rather than leave the choices half off screen.
  const formRef = useRef(null);
  useEffect(() => {
    if (open) formRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [open]);
  if (!token) return null;
  if (sent) {
    return (
      <p className="mt-3 text-sm text-pe-muted" role="status">
        Thanks, sent.
      </p>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-pe-muted underline decoration-pe-line-strong underline-offset-4 hover:text-pe-fg"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        Something wrong?
      </button>
    );
  }
  const choices = [
    ['area', 'Where it is spoken'],
    ['hint', 'A hint'],
    ['language', `It is not ${answer.name}`],
    // Listen: the voice or its pronunciation, sent with which
    // voice read the round so the admin can drop a bad one.
    ...(heard ? [['voice', 'How it sounds']] : []),
    ['other', 'Something else'],
  ];
  const send = async () => {
    if (!kind || sending) return;
    setSending(true);
    setError('');
    try {
      const response = await fetch('/api/geo/script/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, kind, note, guess }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'Could not send the report');
      setSent(true);
    } catch (failure) {
      setError(playerMessage(failure, 'Could not send the report'));
    } finally {
      setSending(false);
    }
  };
  return (
    <div ref={formRef} className="mt-3 rounded-xl border border-pe-line bg-pe-surface p-3">
      <p className="text-sm font-semibold">What is wrong?</p>
      <div className="wg-region-choices" role="group" aria-label="What is wrong">
        {choices.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>
            {label}
          </button>
        ))}
      </div>
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Add a detail (optional)"
        aria-label="Add a detail (optional)"
        className="w-full rounded-lg border border-pe-line bg-white p-2 text-sm"
      />
      {error ? (
        <p className="mt-2 text-sm text-pe-bad" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={!kind || sending} onClick={send} className="ui-btn ui-btn--secondary ui-btn--sm">
          {sending ? 'Sending…' : 'Send'}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError('');
          }}
          className="ui-btn ui-btn--ghost ui-btn--sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/**
 * What gave it away.
 *
 * The half of the round that makes it a game you get better at rather
 * than a quiz you pass or fail. Somebody who knows the answer knows it
 * from two or three concrete things, and being shown the letter that
 * would have settled it is worth more than being told the name.
 *
 * Only the features actually in the sentence just read are listed, and
 * they are marked in the sentence itself, so there is no hunting.
 */
function Tells({ answer, text, script }) {
  const markers = answer.markers || [];
  if (!markers.length) return null;
  const runs = highlightMarkers(text, markers);
  return (
    <div className="pe-script-tells mt-4 rounded-xl border border-pe-line bg-pe-surface p-3">
      <p className="text-sm font-semibold">
        What gave it away
      </p>
      {runs.length ? (
        <p className="mt-2 break-words text-lg leading-relaxed" lang={script}>
          {runs.map((run, index) =>
            run.marker ? (
              <mark key={index} className="wg-tell">
                {run.text}
              </mark>
            ) : (
              <span key={index}>{run.text}</span>
            ),
          )}
        </p>
      ) : null}
      <ul className="mt-2 space-y-1.5">
        {markers.map((marker) => (
          <li key={marker.text} className="text-sm text-pe-muted">
            <span className="wg-tell rounded px-1 font-semibold" lang={script}>
              {marker.text}
            </span>{' '}
            {marker.note}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The end of a game. */
function Summary({ game, config, history, total, resumeUrl, saveError }) {
  const replay = `/geo/${game}/play?${scriptConfigToQuery({ ...config, seed: randomSeedString() })}`;
  // A same-URL Link leaves the completed component mounted. Change only the
  // playthrough key, not the seed/rules, so replay starts at round one.
  const same = `/geo/${game}/play?${scriptConfigToQuery(config)}&replay=${randomSeedString()}`;
  return (
    <div className="pe-script-summary pe-paper fixed inset-0 z-[60] overflow-y-auto bg-pe-canvas text-pe-fg">
      <div className="mx-auto max-w-2xl px-5 py-10">
        <p className="text-sm font-medium text-pe-muted">
          {GAME_LABELS[game]}
        </p>
        <h1 className="pe-script-total mt-2 text-3xl font-bold">
          {formatScore(total)}
          <span> points</span>
        </h1>
        <p className="mt-1 text-pe-muted">
          out of {formatScore(history.length * 5000)} across {history.length}{' '}
          {history.length === 1 ? 'round' : 'rounds'}
        </p>

        {/* The way on, before the recap rather than under it. Five
            sentences used to sit between the score and these, which put
            the next game off the bottom of a desktop viewport. */}
        <div className="mt-5 grid gap-3 sm:flex sm:flex-wrap">
          <Link
            href={replay}
            className="ui-btn ui-btn--primary ui-btn--lg pe-button pe-button--primary"
          >
            <RotateCcw className="h-4 w-4" /> Play again
          </Link>
          <Link href={same} className="ui-btn ui-btn--secondary ui-btn--lg">
            <MapPin className="h-4 w-4" aria-hidden="true" /> Replay this set
          </Link>
          {/* It said "Choose other languages". There are none to choose:
              every game draws from the one pool (app/lib/geo/script.js). */}
          <Link href={`/geo/${game}`} className="ui-btn ui-btn--ghost ui-btn--lg">
            Rounds and timer
          </Link>
        </div>

        {/* Save it: the account ask, for a guest, after the way on and
            before the recap (guest/SaveScore.js). */}
        <SaveScore returnTo={resumeUrl} className="mt-6" />
        {saveError ? <p role="status" className="mt-3 text-sm text-pe-bad">{saveError}</p> : null}

        <h2 className="mt-8 ui-h2">
          Your rounds
        </h2>
        <ol className="mt-3 space-y-3">
          {history.map((row, index) => (
            /* Three blocks, each with its own space. The name, the
               numbers and the sentence used to share one flow, and a
               script with tall marks - Dzongkha, Devanagari - grew up
               into the metadata above it. */
            <li
              key={index}
              className="wg-panel-in rounded-xl border border-pe-line bg-pe-surface p-4 shadow-sm"
              style={{ animationDelay: `${Math.min(index, 6) * 60}ms` }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-semibold">
                  {row.answer.name}
                  {endonymOf(row.answer) ? (
                    <span className="font-normal text-pe-muted"> {endonymOf(row.answer)}</span>
                  ) : null}
                </p>
                <p className="text-sm font-semibold tabular-nums">
                  {formatScore(row.score)}{' '}
                  <span className="font-normal text-pe-muted">{row.score === 1 ? 'point' : 'points'}</span>
                </p>
              </div>
              <p className="mt-1 text-sm text-pe-muted">
                {row.answer.scriptName} script.{' '}
                {row.guess === null
                  ? 'No pin.'
                  : row.inRegion
                    ? 'You pinned inside it.'
                    : `You were ${formatDistance(row.distanceKm)} off.`}
              </p>
              <div className="mt-3 border-t border-pe-line pt-3">
                <ScriptSample text={row.text} script={row.script} size="sm" />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
