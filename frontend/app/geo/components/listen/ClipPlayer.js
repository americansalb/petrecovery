'use client';

/**
 * Listen: the round's passage, spoken.
 *
 * A round has a token and a number of clips, one per sentence, fetched
 * through the token from /api/geo/voice/clip and played one after
 * another. Nothing here names the language or holds the text.
 *
 * One button plays, pauses, and plays again once it has finished. The
 * first round needs the press, because browsers do not start sound on
 * their own; after that a new round starts by itself (`auto`), and falls
 * back to the button if the browser still says no.
 *
 * The clips are asked for as soon as the round arrives, one at a time
 * and in order: the first request for a sentence is the one that makes
 * it, and ElevenLabs refuses more than a few at once.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { allowSound, clipElement, soundAllowed, unlockSound } from '../../lib/clipAudio';
import './listen.css';

const LABELS = { ready: 'Play', loading: 'Loading', playing: 'Pause', paused: 'Play', done: 'Play again', error: 'Try again' };
const NOTES = { ready: 'Press play to listen', loading: 'Loading', playing: 'Playing', paused: 'Paused', done: 'Play it again' };

// The bars are a picture of speech, not a reading of this clip: the same
// ones every round, so their shape can never hint at the answer.
const BARS = [5, 9, 14, 8, 17, 22, 12, 7, 15, 24, 18, 10, 6, 12, 20, 26, 16, 9, 13, 21, 11, 6, 10, 18, 25, 19, 12, 8, 16, 23, 14, 7, 11, 19, 13, 6];

export default function ClipPlayer({ token, clips, auto = false, size = 'lg' }) {
  const count = Math.max(0, clips || 0);
  const [state, setState] = useState('ready');
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const indexRef = useRef(0);
  // This player has the audio element, and which of its plays is the
  // latest: an answer that comes back for an older one is dropped.
  const turn = useRef(0);
  const clipsRef = useRef([]);

  const playFrom = useCallback(async (n) => {
    const audio = clipElement();
    const clip = clipsRef.current[n];
    if (!audio || !clip) return;
    const mine = ++turn.current;
    indexRef.current = n;
    setIndex(n);
    if (!clip.url) {
      setState('loading');
      const url = await clip.ready;
      if (turn.current !== mine) return;
      if (!url) { setState('error'); return; }
    }
    audio.src = clip.url;
    try {
      await audio.play();
      if (turn.current !== mine) return;
      allowSound();
      setState('playing');
    } catch (error) {
      if (turn.current !== mine) return;
      // Not allowed yet is not a failure: the button is right there.
      if (error?.name === 'NotAllowedError') { allowSound(false); setState('ready'); }
      else setState('error');
    }
  }, []);

  // Every clip is fetched once, in order, and played from memory, so one
  // sentence follows the last without a gap.
  const load = useCallback((signal) => {
    let before = Promise.resolve(true);
    clipsRef.current = Array.from({ length: count }, (_, n) => {
      const clip = { url: '', ready: null };
      clip.ready = before.then(async () => {
        const response = await fetch(`/api/geo/voice/clip?t=${encodeURIComponent(token || '')}&n=${n}`, { signal });
        if (!response.ok) return '';
        clip.url = URL.createObjectURL(await response.blob());
        return clip.url;
      }).catch(() => '');
      before = clip.ready;
      return clip;
    });
    return clipsRef.current;
  }, [token, count]);

  useEffect(() => {
    const audio = clipElement();
    if (!audio || !count) return undefined;
    const own = (fn) => () => { if (turn.current && audio.src === clipsRef.current[indexRef.current]?.url) fn(); };
    const onEnded = own(() => {
      if (indexRef.current + 1 < count) playFrom(indexRef.current + 1);
      else { setProgress(1); setState('done'); }
    });
    const onTime = own(() => {
      const part = audio.duration > 0 && Number.isFinite(audio.duration) ? Math.min(1, audio.currentTime / audio.duration) : 0;
      setProgress((indexRef.current + part) / count);
    });
    const onError = own(() => setState('error'));
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('error', onError);

    const controller = new AbortController();
    const loaded = load(controller.signal);
    if (auto && soundAllowed()) loaded[0].ready.then((url) => { if (url && !controller.signal.aborted && !turn.current) playFrom(0); });
    return () => {
      controller.abort();
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('error', onError);
      if (turn.current) audio.pause();
      turn.current = 0;
      for (const clip of clipsRef.current) clip.ready.then((url) => url && URL.revokeObjectURL(url));
    };
  }, [count, auto, load, playFrom]);

  const press = () => {
    const audio = clipElement();
    if (state === 'playing') {
      audio?.pause();
      setState('paused');
    } else if (state === 'paused') {
      Promise.resolve(audio?.play()).then(() => setState('playing'), () => setState('error'));
    } else {
      setProgress(0);
      if (state === 'error') load();
      if (!clipsRef.current[0]?.url) unlockSound();
      playFrom(0);
    }
  };

  if (!token || !count) return null;
  const Icon = state === 'playing' ? Pause : state === 'done' || state === 'error' ? RotateCcw : Play;
  const heard = Math.round(progress * BARS.length);
  return (
    <div className="pe-listen" data-size={size} data-state={state}>
      <button type="button" className="pe-listen-button" onClick={press} disabled={state === 'loading'} aria-label={LABELS[state]}>
        <Icon size={size === 'lg' ? 30 : 20} fill={Icon === RotateCcw ? 'none' : 'currentColor'} aria-hidden="true" />
      </button>
      <div className="pe-listen-wave" aria-hidden="true">
        {BARS.map((height, n) => (
          <span key={n} style={{ '--h': height, '--n': n }} data-heard={n < heard || undefined} />
        ))}
      </div>
      <p className="pe-listen-note" role={state === 'error' ? 'alert' : 'status'}>
        {state === 'error'
          ? 'The audio did not load.'
          : count > 1 && (state === 'playing' || state === 'paused')
            ? `Sentence ${index + 1} of ${count}`
            : NOTES[state]}
      </p>
    </div>
  );
}
