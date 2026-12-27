'use client';

/**
 * Script's page and Listen's: what the game is, the few things a player
 * can set, and Play. They are one component because they are one game
 * told two ways; only the words and one switch differ.
 *
 * There is no choice of languages. This page used to lead with seven
 * sets to pick from, each with the number of languages in it, which
 * told every player what could come up. Every game now draws from the
 * one pool and nothing here says what is in it (app/lib/geo/script.js).
 */
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Play } from 'lucide-react';
import { randomSeedString } from '@/app/lib/geo/random';
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import { SCRIPT_ROUND_OPTIONS, SCRIPT_TIME_OPTIONS, scriptConfigToQuery } from '@/app/lib/geo/script';
import { useListen } from '../../lib/useListen';
import ScriptArtwork from '../home/ScriptArtwork';
import Button from '../ui/Button';
import Card from '../ui/Card';

const COPY = {
  script: {
    lead: 'Read a few lines and pin where the language is spoken.',
    steps: ['Read the text.', 'Pin the language on the map.', 'See the answer.'],
  },
  listen: {
    lead: 'Hear somebody speak and pin where the language is spoken.',
    steps: ['Listen to the voice.', 'Pin the language on the map.', 'See the answer, and read what was said.'],
  },
};

export default function ScriptLobby({ game = 'script' }) {
  const listen = game === 'listen';
  const listenOpen = useListen();
  const router = useRouter();
  const [words, setWords] = useState(false);
  const [rounds, setRounds] = useState(5);
  const [timer, setTimer] = useState(0);
  const [starting, setStarting] = useState(false);
  const start = () => {
    setStarting(true);
    router.push(`/geo/${game}/play?${scriptConfigToQuery({ rounds, timer, seed: randomSeedString(), voice: listen, words })}`);
  };
  if (listen && listenOpen === false) {
    return (
      <main className="ui-page">
        <h1 className="ui-h1">Listen</h1>
        <p className="ui-lead mt-2 max-w-md">Listen is not open yet. Script is the same game, read instead of heard.</p>
        <Button href="/geo/script" size="lg" className="mt-6">Play Script</Button>
      </main>
    );
  }
  return (
    <main className="ui-page">
      <Link href="/geo" className="ui-btn ui-btn--ghost ui-btn--sm -ml-3">
        <ArrowLeft size={16} aria-hidden="true" /> All games
      </Link>
      <div className="mt-4 flex items-start justify-between gap-8">
        <div className="min-w-0 flex-1">
          <h1 className="ui-h1">{GAME_LABELS[game]}</h1>
          <p className="ui-lead mt-2 max-w-md">
            {COPY[game].lead}
          </p>
          <Card className="mt-6 max-w-md">
            <h2 className="ui-h2">Solo game</h2>
            <p className="mt-1 text-sm text-pe-muted">
              {rounds} rounds ·{' '}
              {timer ? `${timer} seconds per round` : 'No timer'}
            </p>
            <ol className="mt-4 grid gap-2.5 text-sm text-pe-fg">
              {COPY[game].steps.map((line, i) => (
                <li key={line} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pe-raised text-xs font-semibold tabular-nums text-pe-muted">
                    {i + 1}
                  </span>
                  {line}
                </li>
              ))}
            </ol>
            <div className="mt-2 border-t border-pe-line pt-1">
              <Choice
                label="Rounds"
                value={rounds}
                options={SCRIPT_ROUND_OPTIONS.map((n) => ({ value: n, label: String(n) }))}
                onChange={setRounds}
              />
              <Choice
                label="Timer"
                value={timer}
                options={SCRIPT_TIME_OPTIONS.map((n) => ({ value: n, label: n ? `${n}s` : 'Off' }))}
                onChange={setTimer}
              />
              {listen ? (
                <Choice
                  label="Show the words"
                  value={words}
                  options={[{ value: false, label: 'Off' }, { value: true, label: 'On' }]}
                  onChange={setWords}
                />
              ) : null}
            </div>
            <Button onClick={start} disabled={starting} size="lg" block className="mt-5">
              <Play size={18} fill="currentColor" aria-hidden="true" />
              {starting ? 'Starting…' : `Play ${rounds} rounds`}
            </Button>
            <p className="mt-2 text-center text-xs text-pe-subtle">Free to play.</p>
          </Card>
        </div>
        <div className="hidden shrink-0 pr-16 md:block" aria-hidden="true">
          <ScriptArtwork />
        </div>
      </div>
    </main>
  );
}

function Choice({ label, value, options, onChange }) {
  return (
    <fieldset className="mt-3">
      <legend className="text-sm font-medium text-pe-muted">{label}</legend>
      <div className="ui-seg mt-1.5">
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
