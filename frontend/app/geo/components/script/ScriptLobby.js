'use client';

/**
 * Script's page and Listen's: the game's name, the few things a player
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
import { ArrowLeft } from 'lucide-react';
import { randomSeedString } from '@/app/lib/geo/random';
import { GAME_LABELS } from '@/app/lib/geo/rooms';
import { SCRIPT_ROUND_OPTIONS, SCRIPT_TIME_OPTIONS, scriptConfigToQuery } from '@/app/lib/geo/script';
import { GAME_WORDS } from '../../lib/gameWords';
import { useListen } from '../../lib/useListen';
import Earth from '../earth/Earth';
import { FACES } from '../earth/Sky';
import GameMark from '../marks/GameMark';
import Button from '../ui/Button';

export default function ScriptLobby({ game = 'script' }) {
  const listen = game === 'listen';
  const listenOpen = useListen();
  const shut = listen && listenOpen === false;
  const router = useRouter();
  const [words, setWords] = useState(false);
  const [rounds, setRounds] = useState(5);
  const [timer, setTimer] = useState(0);
  const [starting, setStarting] = useState(false);
  const start = () => {
    setStarting(true);
    router.push(`/geo/${game}/play?${scriptConfigToQuery({ rounds, timer, seed: randomSeedString(), voice: listen, words })}`);
  };
  return (
    <main className="pe-world pe-setup">
      <Earth face={FACES[game]} rings={listen && !shut} className="pe-world-art" />
      <div className="pe-world-top">
        <Link href="/geo" className="ui-btn ui-btn--ghost ui-btn--sm -ml-3">
          <ArrowLeft size={16} aria-hidden="true" /> All games
        </Link>
        <h1 className="pe-setup-name" data-game={game}>
          <span className="sr-only">{GAME_LABELS[game]}</span>
          <GameMark game={game} height={null} live={!shut} label={false} />
        </h1>
        <p className="pe-hero-description">
          {shut ? 'Listen is not open yet. Script is the same game, read instead of heard.' : GAME_WORDS[game].line}
        </p>
      </div>
      <section className="pe-dock" aria-label="Set up your game">
        {shut ? (
          <Button href="/geo/script" size="lg" block>Play Script</Button>
        ) : (
          <>
            <Choice label="Rounds" value={rounds} options={SCRIPT_ROUND_OPTIONS.map((n) => ({ value: n, label: String(n) }))} onChange={setRounds} />
            <Choice label="Timer" value={timer} options={SCRIPT_TIME_OPTIONS.map((n) => ({ value: n, label: n ? `${n}s` : 'Off' }))} onChange={setTimer} />
            {listen ? (
              <Choice label="Show the words" value={words} options={[{ value: false, label: 'Off' }, { value: true, label: 'On' }]} onChange={setWords} />
            ) : null}
            <Button onClick={start} disabled={starting} size="lg" block className="mt-2">
              {starting ? 'Starting…' : `Play ${rounds} rounds`}
            </Button>
          </>
        )}
      </section>
    </main>
  );
}

function Choice({ label, value, options, onChange }) {
  return (
    <div className="pe-setting" role="group" aria-label={label}>
      <span className="pe-setting-name" aria-hidden="true">{label}</span>
      <div className="ui-seg">
        {options.map((option) => (
          <button key={String(option.value)} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
