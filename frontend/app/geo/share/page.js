/**
 * /geo/share?s=<code>: a finished game as a page with its own link
 * preview. The code carries everything (see app/lib/geo/share.js), so
 * this is a server page with no database and no client JavaScript.
 */

import Link from 'next/link';
import { buildShareMetadata, genericShareMetadata } from '@/app/lib/geo/meta';
import { decodeShare, summaryHeadline, averageMissKm, scoreGlyph } from '@/app/lib/geo/share';
import { configToParams, describeConfig } from '@/app/lib/geo/modes';
import { formatDistance, formatScore, MAX_ROUND_SCORE } from '@/app/lib/geo/distance';
import { countryByCode } from '@/app/lib/geo/server/countries';
import { geoMetadataBase } from '@/app/lib/geo/server/siteBase';
import ShareRounds from '@/app/geo/components/ShareRounds';
import { PageHead } from '../components/earth/Sky';

export const dynamic = 'force-dynamic';

const LOBBY_DESCRIPTION = 'A street-level guessing game. You are dropped at a random spot with imagery, you place a pin, and points depend on how close you are.';

function readCode(searchParams) {
  const value = searchParams?.s;
  return typeof value === 'string' ? value : '';
}

export async function generateMetadata({ searchParams }) {
  const code = readCode(await searchParams);
  const summary = decodeShare(code);
  if (!summary) return genericShareMetadata('Probably Earth', LOBBY_DESCRIPTION);
  const headline = summaryHeadline(summary);
  const avg = averageMissKm(summary);
  const description = `${describeConfig(summary.config)}${avg !== null ? ` Average miss ${formatDistance(avg)}.` : ''}`;
  const encoded = encodeURIComponent(code);
  return {
    ...buildShareMetadata({
      title: `${headline} in Probably Earth`,
      description,
      image: `/api/geo/og?s=${encoded}`,
      imageAlt: `${headline} in Probably Earth`,
      canonical: `/geo/share?s=${encoded}`,
      index: false,
    }),
    // The card must point at whichever domain served it (docs/GEO.md)
    metadataBase: await geoMetadataBase(),
  };
}

export default async function GeoSharePage({ searchParams }) {
  const code = readCode(await searchParams);
  const summary = decodeShare(code);

  if (!summary) {
    return (
      <main>
        <PageHead className="pe-pagehead--whole" title="That result link is not one of ours" lead={LOBBY_DESCRIPTION}>
          <Link href="/geo" className="ui-btn ui-btn--primary ui-btn--lg mt-8">
            Play Probably Earth
          </Link>
        </PageHead>
      </main>
    );
  }

  const isStreak = summary.config.mode === 'streak';
  const avg = averageMissKm(summary);
  const sameParams = configToParams(summary.config).toString();
  const max = summary.rounds.length * MAX_ROUND_SCORE;

  return (
    <main>
      <PageHead className="pe-pagehead--mid">
      <p className="text-sm font-medium text-pe-muted">A Probably Earth result</p>
      <h1 className="ui-h1 mt-1 tabular-nums">
        {isStreak ? summaryHeadline(summary) : formatScore(summary.total)}
        {!isStreak ? <span className="ml-2 text-lg font-medium tracking-normal text-pe-muted">of {formatScore(max)} points</span> : null}
      </h1>
      <p className="mt-2 text-pe-muted">
        {describeConfig(summary.config)}
        {avg !== null ? ` Average miss ${formatDistance(avg)}.` : ''}
        {summary.date ? ` Played ${summary.date}.` : ''}
      </p>
      {!isStreak ? <p className="mt-2 text-2xl tracking-wider">{summary.rounds.map((r) => scoreGlyph(r.score)).join('')}</p> : null}
      </PageHead>
      <div className="ui-page ui-page--mid">

      {/* A daily's or a cup's places are the puzzle: hidden until the reader has played it (ShareRounds). */}
      <ShareRounds
        rounds={summary.rounds.map((round) => {
          const country = round.countryCode ? countryByCode(round.countryCode) : null;
          return { flag: country?.flag || '', name: country?.name || '', distanceKm: round.distanceKm, score: round.score, correct: round.correct };
        })}
        isStreak={isStreak}
        hideUntilPlayed={summary.config.mode === 'daily' || summary.config.mode === 'cup'}
        seed={summary.config.seed || ''}
      />

      <div className="mt-6 flex flex-wrap gap-3">
        {summary.config.seed ? (
          <Link href={`/geo/play?${sameParams}`} className="ui-btn ui-btn--primary ui-btn--lg">
            Play these same places
          </Link>
        ) : null}
        <Link href="/geo" className={`ui-btn ui-btn--lg ${summary.config.seed ? 'ui-btn--secondary' : 'ui-btn--primary'}`}>
          Play Probably Earth
        </Link>
      </div>
      </div>
    </main>
  );
}
