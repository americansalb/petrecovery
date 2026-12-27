'use client';

/**
 * After a guess: the place on its street sign, how far off you were, the
 * points, and the way on. The Earth behind it draws the line between them.
 */

import { formatDistance, formatScore, MAX_ROUND_SCORE } from '@/app/lib/geo/distance';
import { useCountUp } from '../lib/countUp';
import { REVEAL } from '../lib/motion';
import Answer from './Answer';
import { placeName } from '../lib/placeName';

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
  const place = placeName(result.answer);

  const line = isStreak
    ? result.correct
      ? `Right. Streak ${streak}.`
      : `Not ${countryName || result.guessCountry || 'that'}.`
    : result.timedOut
      ? 'Out of time.'
      : Number.isFinite(result.distanceKm)
        ? `You were ${formatDistance(result.distanceKm)} away.`
        : '';

  return (
    <>
      <Answer sign name={place || 'An unlisted place'} flag={country?.flag}>{line}</Answer>
      <div className="pe-reveal pe-solo-reveal" data-covers>
        {isStreak ? null : (
          <>
            <p className="pe-solo-score pe-num" aria-label={`${formatScore(result.score)} of ${formatScore(MAX_ROUND_SCORE)} points`}>
              <span aria-hidden="true">{formatScore(Math.round(shownScore))}<small> of {formatScore(MAX_ROUND_SCORE)}</small></span>
            </p>
            <div className="pe-score-meter" role="meter" aria-label="Round score" aria-valuemin={0} aria-valuemax={MAX_ROUND_SCORE} aria-valuenow={result.score}><span style={{width:`${Math.max(0,Math.min(100,result.score/MAX_ROUND_SCORE*100))}%`, animationDelay: `${REVEAL.lineDelayMs}ms`, animationDuration: `${REVEAL.lineMs}ms`}} /></div>
            {points && (points.earned > 0 || points.badge) ? (
              <p className="geo-reveal-land text-sm text-pe-fg" style={{ animationDelay: landDelay }}>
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
            {points && points.allowed === false ? <p className="text-sm text-pe-muted">Points paused for today: the first 50 rounds earn.</p> : null}
          </>
        )}
        <button type="button" onClick={onNext} className="ui-btn ui-btn--primary ui-btn--lg" autoFocus>
          {isLast ? 'See results' : isStreak ? 'Next country' : `Round ${roundNumber + 1} of ${roundsTotal}`}
        </button>
      </div>
    </>
  );
}
