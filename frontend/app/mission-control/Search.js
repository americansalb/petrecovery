'use client';

/**
 * The search for one pet, built from a blank page (founder, 2026-12-23):
 * "You have to think about what exactly someone needs when they are
 * trying to help, and what exactly someone needs when they lost their own
 * pet."
 *
 * One screen, for a computer first: a column of words on the left and one
 * map on the right. The column has one place to look, the step to do now,
 * and one main action on it. Whoever runs the search gets the owner's
 * column (Owner.js): what to do next, worked out from what they entered
 * about this pet, from published findings and from what has happened
 * since, and one message that gets people looking. Everyone else gets the
 * helper's column (Helper.js): the site tells them what to do, and the
 * owner hands out nothing.
 *
 * The map is centered on where the pet was last seen.
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import useSearch from './useSearch';
import SearchMap from './SearchMap';
import Owner from './Owner';
import Helper from './Helper';
import AreaRecord from './AreaRecord';
import { lastSeenOf } from '@/app/lib/searchSteps';
import { agoShort } from '@/app/lib/searchRecord';
import { dayAndTime } from '@/app/lib/timeWords';

/** The time, read again twice a minute, so "12 min ago" stays true on a screen left open. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Plainly({ back, backWords, title, children }) {
  return (
    <div className="mx-auto min-h-screen max-w-xl bg-white px-6 py-10 text-midnight-900">
      <Link href={back} className="text-[15px] font-semibold text-midnight-600 underline underline-offset-4">
        {backWords}
      </Link>
      <h1 className="mt-6 text-[30px] font-bold leading-9">{title}</h1>
      {children}
    </div>
  );
}

export default function Search() {
  const params = useSearchParams();
  const mission = params.get('mission') || params.get('caseId') || '';
  const search = useSearch(mission);
  const { picture, board, state } = search;
  const now = useNow();

  // What the helper's column is showing: the steps, the list of areas to pick from, or the form for a sighting.
  const [mode, setMode] = useState('steps');
  const [picked, setPicked] = useState(null);
  const [place, setPlace] = useState(null);
  const [openArea, setOpenArea] = useState(null);

  const name = picture?.pet?.name || 'this pet';
  const back = picture?.caseNumber ? `/cases/${encodeURIComponent(picture.caseNumber)}` : '/lost-and-found';
  const backWords = picture ? `Back to ${name}'s page` : 'Back to Lost & Found';

  const areas = useMemo(() => board?.areas || [], [board]);
  const holding = areas.find((a) => a.mine) || null;
  const last = useMemo(() => {
    if (!picture) return null;
    const at = lastSeenOf(picture, board);
    // The search stays round where the pet was lost once its sightings are days old. The mark then says "Lost", not "Last seen".
    const later = (picture.sightings || []).some((s) => new Date(s.at) > new Date(at.at || 0));
    return { ...at, title: at.kind === 'lost' && later ? `Lost ${dayAndTime(at.at, picture.timeZone, now)}` : `Last seen ${agoShort(at.at, now)}` };
  }, [picture, board, now]);

  // What the map shows whole: the area this person is on, or the ground round where the pet was last seen.
  const fit = useMemo(() => {
    if (holding?.outline?.length) return holding.outline;
    const near = areas.filter((a) => !a.earlier);
    const points = (near.length ? near : areas).flatMap((a) => a.outline || []);
    if (last && Number.isFinite(last.lat)) points.push([last.lat, last.lng]);
    return points;
  }, [areas, holding, last]);
  const fitKey = `${holding?.id || ''}|${board?.focus?.sightingId || 'lost'}|${areas.length ? 'areas' : 'none'}`;

  if (!mission || state === 'missing') return <Plainly back="/lost-and-found" backWords="Back to Lost & Found" title="This link does not match a pet" />;
  if (state === 'failed') {
    return (
      <Plainly back="/lost-and-found" backWords="Back to Lost & Found" title="This did not load">
        <p className="mt-3 text-[16px] leading-7 text-midnight-700">Check your connection and open the link again.</p>
      </Plainly>
    );
  }
  if (!picture) return <Plainly back="/lost-and-found" backWords="Back to Lost & Found" title="Loading" />;
  if (!picture.open) {
    return (
      <Plainly back={back} backWords={backWords} title={picture.reunited ? `${name} is home` : `The search for ${name} has ended`}>
        <p className="mt-3 text-[16px] leading-7 text-midnight-700">{picture.reunited ? 'The search is over. Thank you to everyone who looked.' : 'Nobody needs to look any more. Thank you for helping.'}</p>
      </Plainly>
    );
  }
  if (picture.reportType === 'FOUND' || !last || !Number.isFinite(last.lat)) {
    return (
      <Plainly back={back} backWords={backWords} title={`${name} has no search to join`}>
        <p className="mt-3 text-[16px] leading-7 text-midnight-700">A search needs a lost pet and the place it was last seen. Everything else about {name} is on the page linked above.</p>
      </Plainly>
    );
  }

  const runs = Boolean(picture.viewer?.seesNames);
  const picking = !runs && mode === 'pick';
  const placing = !runs && mode === 'seen';
  const onArea = (id) => {
    if (picking) {
      const area = areas.find((a) => a.id === id);
      if (area && !area.full) setPicked(id);
      return;
    }
    setOpenArea(id);
  };
  const shown = openArea ? areas.find((a) => a.id === openArea) : null;

  return (
    <div className="fixed inset-0 flex flex-col bg-white text-midnight-900 lg:flex-row">
      <div className="order-2 min-h-0 w-full flex-1 overflow-y-auto border-midnight-200 lg:order-1 lg:w-[480px] lg:flex-none lg:border-r" data-search-column>
        <div className="mx-auto max-w-[640px] px-6 pb-16 pt-5 lg:px-8">
          <Link href={back} className="text-[14px] font-semibold text-midnight-600 underline underline-offset-4 hover:text-midnight-900">
            {backWords}
          </Link>
          {runs ? (
            <Owner search={search} last={last} now={now} />
          ) : (
            <Helper search={search} last={last} now={now} mode={mode} setMode={setMode} picked={picked} setPicked={setPicked} place={place} setPlace={setPlace} holding={holding} />
          )}
        </div>
      </div>
      <section className="relative order-1 h-[42vh] shrink-0 lg:order-2 lg:h-auto lg:flex-1" aria-label="Map">
        <SearchMap
          last={last}
          lost={picture.lastSeen}
          sightings={picture.sightings || []}
          areas={areas}
          timeZone={picture.timeZone}
          now={now}
          picked={picking ? picked : shown?.id || null}
          onPickArea={onArea}
          placing={placing}
          place={placing ? place : null}
          placeWords={`You saw ${name} here`}
          onPlace={setPlace}
          fit={fit}
          fitKey={fitKey}
        />
        {shown && !picking && !placing ? <AreaRecord area={shown} runs={runs} leads={Boolean(picture.viewer?.leads)} timeZone={picture.timeZone} now={now} act={search.act} onClose={() => setOpenArea(null)} /> : null}
      </section>
    </div>
  );
}
