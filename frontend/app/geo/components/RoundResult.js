'use client';

/**
 * After a guess: how far, how many points, which country, and the way
 * on. The map above this panel is the shared guess map in result mode.
 */

import { ArrowRight, Flag } from 'lucide-react';
import { formatDistance, formatScore, MAX_ROUND_SCORE } from '@/app/lib/geo/distance';
import { useCountUp } from '../lib/countUp';
import { REVEAL } from '../lib/motion';

export default function RoundResult({ result, roundNumber, roundsTotal, isLast, isStreak, streak, onNext, countryName, points = null }) {
  // The score arrives rather than appears: it is the thing you earned,
  // and counting it up is the moment. The key is the round, so the next
  // reveal counts from zero instead of from the last one's total.
  //
  // The distance does NOT count. It is a fact, not an achievement, and
  // counting it from zero puts "1 m away" on screen for a frame, which
  // at a glance reads as a perfect guess on a round that missed by
  // fifteen thousand kilometres.
  //
  // It climbs on the same clock as the line on the map (REVEAL): it
  // starts when the line leaves the guess and lands when the line
  // reaches the answer, so the number and the distance are one event.
  // It used to count for 700ms from the instant the panel appeared,
  // which was over before the eye had found the panel.
  const shownScore = useCountUp(result.score, { key: roundNumber, delayMs: REVEAL.lineDelayMs, durationMs: REVEAL.lineMs });
  const landDelay = `${REVEAL.landMs}ms`;
  const country = result.answer?.country;
  const place = [result.answer?.city, country?.name].filter(Boolean).join(', ');

  return (
    <div className="geo-reveal-panel pe-solo-reveal pe-sheen absolute inset-x-0 bottom-0 z-40 border-t border-pe-line bg-pe-canvas/95 p-4 text-pe-fg shadow-2xl backdrop-blur sm:p-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {isStreak ? (
            <>
              <p className={`text-2xl font-bold ${result.correct ? 'text-pe-good' : 'text-pe-bad'}`}>
                {result.correct ? `Right. Streak ${streak}.` : `Not ${countryName || result.guessCountry || 'that'}.`}
              </p>
              <p className="mt-1 flex items-center gap-2 text-pe-muted">
                <Flag className="h-4 w-4 text-pe-subtle" />
                <span>
                  This was {country?.flag} <span className="font-semibold text-pe-fg">{place || 'an unlisted place'}</span>
                </span>
              </p>
            </>
          ) : (
            <>
              <p className="text-3xl font-bold tabular-nums text-pe-warm">
                {formatScore(Math.round(shownScore))} <span className="text-base font-medium tracking-normal text-pe-muted">of {formatScore(MAX_ROUND_SCORE)}</span>
              </p>
              <div className="pe-score-meter" role="meter" aria-label="Round score" aria-valuemin={0} aria-valuemax={MAX_ROUND_SCORE} aria-valuenow={result.score}><span style={{width:`${Math.max(0,Math.min(100,result.score/MAX_ROUND_SCORE*100))}%`, animationDelay: `${REVEAL.lineDelayMs}ms`, animationDuration: `${REVEAL.lineMs}ms`}} /></div>
              <p className="geo-reveal-land mt-1 text-pe-fg" style={{ animationDelay: landDelay }}>
                {result.timedOut
                  ? 'Out of time.'
                  : Number.isFinite(result.distanceKm)
                    ? `${formatDistance(result.distanceKm)} away`
                    : ''}
              </p>
              {points && (points.earned > 0 || points.badge) ? (
                <p className="geo-reveal-land mt-1 text-sm text-pe-warm" style={{ animationDelay: landDelay }}>
                  {points.earned > 0 ? `+${points.earned} points` : ''}
                  {/* What the total is made of, not more on top of it:
                      "+12 points +2 round, +10 first of the day" read
                      as 24. Each award lands after the one before it,
                      so the line reads as an itemisation. */}
                  {points.lines?.length > 1 ? (
                    <span className="text-pe-muted">
                      {' ('}
                      {points.lines.map((line, i) => (
                        <span key={`${line.reason}:${i}`} className="geo-award" style={{ animationDelay: `${REVEAL.landMs + 160 + i * 90}ms` }}>
                          {i ? ' + ' : ''}
                          {line.amount} {line.reason.toLowerCase()}
                        </span>
                      ))}
                      {')'}
                    </span>
                  ) : null}
                  {points.badge ? `${points.earned > 0 ? '. ' : ''}New badge: ${points.badge.flag} ${points.badge.name}` : ''}
                </p>
              ) : null}
              {points && points.allowed === false ? <p className="mt-1 text-xs text-pe-subtle">Points paused for today: the first 50 rounds earn.</p> : null}
              <p className="geo-reveal-land mt-1 flex items-center gap-2 text-sm text-pe-muted" style={{ animationDelay: landDelay }}>
                <Flag className="h-4 w-4 text-pe-subtle" />
                <span>
                  You were in {country?.flag} <span className="font-semibold text-pe-fg">{place || 'a place not on the country map'}</span>
                </span>
              </p>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onNext}
          className="ui-btn ui-btn--primary ui-btn--lg pe-button pe-button--primary shrink-0"
          autoFocus
        >
          {isLast ? 'See results' : isStreak ? 'Next country' : `Round ${roundNumber + 1} of ${roundsTotal}`}
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
