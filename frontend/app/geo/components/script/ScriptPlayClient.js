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
 * The map is the game's own Earth (components/earth): a satellite picture
 * and country borders from the site itself, with no key, no quota and no
 * bill. A browser that cannot draw it gets the flat outline map, and the
 * round plays the same on either.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Flag, Loader2, MapPin, RotateCcw, X } from 'lucide-react';
import { formatDistance, formatScore } from '@/app/lib/geo/distance';
import { randomSeedString } from '@/app/lib/geo/random';
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import {
  highlightMarkers,
  normalizeScriptConfig,
  scriptConfigToQuery,
} from '@/app/lib/geo/script';
import { useFitClue } from '../../lib/useFitClue';
import { useInset } from '../../lib/useInset';
import { endonymOf } from '../../lib/endonym';
import Earth from '../earth/Earth';
import Sky, { SkyPage } from '../earth/Sky';
import GameMark from '../marks/GameMark';
import Answer from '../Answer';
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
import './script-round.css';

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
  if (!seed) return <SkyPage game={asked} title={GAME_LABELS[asked]} note="Opening game" className="pe-between--page" role="status" />;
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
  const stageRef = useRef(null);
  const inset = useInset(stageRef);
  const clueRef = useRef(null);
  useFitClue(clueRef, result ? '' : round?.text);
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
      <div className="fixed inset-0 z-[60] overflow-y-auto bg-pe-canvas p-4 text-pe-fg">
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

  const clue = round && !loading && !error;
  const words = round?.text || result?.text;
  return (
    <div ref={stageRef} className="pe-script-round fixed inset-0 z-[60] select-none overflow-hidden bg-pe-canvas text-pe-fg" data-revealed={result ? '' : undefined}>
      <Earth
        pose="map"
        inset={inset}
        pin={pin}
        onPin={setPin}
        mode={result ? 'result' : 'guess'}
        answer={result?.answer || null}
        guess={result?.guess || null}
        nearestPoint={result?.nearestPoint || null}
        selectedRegion={selectedRegion}
        onMapTrouble={() => setMapTrouble(true)}
      />

      <div className="pe-scrim" aria-hidden="true" />

      <header className="pe-roundbar" data-covers>
        <Link href={`/geo/${game}`} className="pe-match-leave" aria-label="Leave the game" title="Leave the game">
          <X size={20} aria-hidden="true" />
        </Link>
        {/* It used to name the set of languages, and there is one set now,
            which is not named anywhere (app/lib/geo/script.js). */}
        <p className="pe-roundbar-words">
          {saveReady ? `Round ${Math.min(roundIndex + 1, config.rounds)} of ${config.rounds}` : 'Opening game…'}
          <small>{GAME_LABELS[game]}{saveReady ? <> · <span className="pe-num">{formatScore(total)}</span> points</> : null}</small>
        </p>
        <GuestTag className="hidden sm:inline-flex" />
        <GuestTag compact className="inline-flex sm:hidden" />
        {config.timer ? <TimerRing secondsLeft={secondsLeft} total={config.timer} /> : null}
      </header>

      {/* The words, over the top of the globe. After the answer they are in
          the panel under it, with what gave them away marked. */}
      {clue && !result && (words || !config.voice) ? (
        <section ref={clueRef} key={roundIndex} className="pe-clue wg-sentence-in" aria-label="Language clue" tabIndex={0} data-covers>
          <p className="pe-clue-question">Where is this language spoken?</p>
          <ScriptSample text={words} script={round.script} />
        </section>
      ) : null}
      {saveError && !result ? <p role="status" className="pe-room-notice" data-tone="bad">{saveError}</p> : null}

      {result ? (
        <>
          <Answer name={result.answer.name} own={endonymOf(result.answer)}>
            {result.guess === null
              ? 'No pin before the clock ran out.'
              : result.inRegion
                ? 'You pinned a place where it is spoken.'
                : `You were ${formatDistance(result.distanceKm)} away.`}
          </Answer>
          <Reveal
            result={result}
            round={round}
            heard={Boolean(config.voice)}
            last={history.length >= config.rounds}
            onNext={next}
            selectedRegion={selectedRegion}
            onRegion={setSelectedRegion}
          />
        </>
      ) : (
        <footer className="pe-foot" data-covers>
          {mapTrouble ? (
            // The round still works without the picture: the outlines are
            // in the page itself (earth/borders.js).
            <p className="pe-foot-note">The picture of the Earth did not load on this network, so the map is showing outlines. The round still scores.</p>
          ) : null}
          {error ? (
            <>
              <p role="alert" className="pe-foot-note" data-tone="bad">{error}</p>
              <button type="button" className="ui-btn ui-btn--primary ui-btn--lg" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
              <Link href={`/geo/${game}`} className="ui-btn ui-btn--glass">
                Back to {GAME_LABELS[game]}
              </Link>
            </>
          ) : loading || !round ? (
            <p className="pe-foot-note flex min-h-[58px] items-center justify-center gap-2" role="status">
              <Loader2 className="h-4 w-4 animate-spin" /> {!saveReady ? 'Loading your progress' : config.voice ? 'Loading the round' : 'Finding the text'}
            </p>
          ) : (
            <>
              {config.voice ? <ClipPlayer key={round.token || roundIndex} token={round.token} clips={round.clips} auto /> : null}
              {guessError ? <p role="alert" className="pe-foot-note" data-tone="bad">{guessError}</p> : null}
              <button
                type="button"
                disabled={!pin || sending}
                onClick={() => submit(pin)}
                data-geo-guess
                className="ui-btn ui-btn--primary ui-btn--lg"
              >
                {sending ? 'Finding out…' : pin ? 'Lock in your guess' : 'Pin where it is spoken'}
              </button>
            </>
          )}
        </footer>
      )}
    </div>
  );
}

/** What the round came to, and what there is to learn from it. */
function Reveal({ result, round, heard, last, onNext, selectedRegion, onRegion }) {
  const { answer } = result;
  const score = useCountUp(result.score);
  const text = round?.text ?? result.text;
  const script = round?.script ?? answer.script;
  const regions = answer.regions || [];
  return (
    <div className="pe-reveal pe-script-reveal" data-covers>
      <div className="pe-script-reveal-body">
        <div className="pe-script-reveal-score">
          <p className="pe-num" aria-label={`${formatScore(result.score)} ${Math.round(result.score) === 1 ? 'point' : 'points'}`}>
            <span aria-hidden="true">{formatScore(score)}<small> {Math.round(result.score) === 1 ? 'point' : 'points'}</small></span>
          </p>
          {heard ? <ClipPlayer key={`again-${round?.token}`} token={round?.token} clips={round?.clips} size="sm" /> : null}
        </div>
        {text ? <ScriptSample text={text} script={script} size="sm" /> : null}
        {result.alsoSpokenHere?.length ? (
          <p className="mt-3 text-sm text-pe-muted">
            Where you pinned, people speak{' '}
            {result.alsoSpokenHere.map((l) => l.name).join(', ')}.
          </p>
        ) : null}
        {regions.length > 1 ? (
          <div className="wg-region-explorer">
            <p className="text-sm font-semibold">Where {answer.name} is spoken</p>
            <div className="wg-region-choices" aria-label="Explore language regions">
              <button type="button" aria-pressed={selectedRegion === null} onClick={() => onRegion(null)}>All regions</button>
              {regions.map((region, index) => <button key={`${region.name}-${index}`} type="button" aria-pressed={selectedRegion === index} onClick={() => onRegion(index)}>{region.name}</button>)}
            </div>
            <p className="wg-region-caption">These areas show usage, not exclusive language borders.</p>
          </div>
        ) : null}
        <details className="wg-clue-details">
          <summary>Recognize it next time</summary>
          <p className="mt-2 text-sm text-pe-muted">{answer.scriptName} script · {answer.branch} · {answer.family}. About {answer.speakers} million speakers.</p>
          <Tells answer={answer} text={text} script={script} />
        </details>
        <ReportMistake key={round?.token || 'restored'} token={round?.token} answer={answer} guess={result.guess} heard={heard} />
      </div>
      <button type="button" onClick={onNext} className="ui-btn ui-btn--primary ui-btn--lg pe-script-reveal-next">
        {last ? 'See the results' : 'Next round'}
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
        className="w-full rounded-lg border border-pe-line bg-pe-canvas p-2 text-sm"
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
    <div className="pe-script-tells mt-4">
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
    <div className="pe-script-summary fixed inset-0 z-[60] overflow-y-auto bg-pe-canvas text-pe-fg">
      <Sky game={game} night className="pe-summary-sky">
        <div className="pe-summary-head">
          <GameMark game={game} height={40} />
          <h1 className="pe-script-total">
            {formatScore(total)}
            <span> points</span>
          </h1>
          <p className="text-pe-muted">
            out of {formatScore(history.length * 5000)} across {history.length}{' '}
            {history.length === 1 ? 'round' : 'rounds'}
          </p>
        </div>
      </Sky>
      <div className="mx-auto max-w-2xl px-5 pb-12">
        {/* The way on, before the recap rather than under it. Five
            sentences used to sit between the score and these, which put
            the next game off the bottom of a desktop viewport. */}
        <div className="grid gap-3 sm:flex sm:flex-wrap">
          <Link href={replay} className="ui-btn ui-btn--primary ui-btn--lg">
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

        <h2 className="mt-10 ui-h2">
          Your rounds
        </h2>
        <ol className="mt-1">
          {history.map((row, index) => (
            /* Three blocks, each with its own space. The name, the
               numbers and the sentence used to share one flow, and a
               script with tall marks - Dzongkha, Devanagari - grew up
               into the metadata above it. */
            <li
              key={index}
              className="wg-panel-in"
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
              <div className="mt-3">
                <ScriptSample text={row.text} script={row.script} size="sm" />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
