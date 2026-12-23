'use client';

/**
 * The search for one pet. Founder, 2026-12-23: "You have to think about
 * what exactly someone needs when they are trying to help, and what
 * exactly someone needs when they lost their own pet." And, of the first
 * screen built from that, a column of paragraphs beside a grey map: "Your
 * definition of a mission control is a shit ton of text ... Should feel
 * like a video game. And the information should be clear. It should be
 * extremely intentional in every moment."
 *
 * So the screen is the map, for a computer first, and a few dark cards
 * float on it. At any moment there is one card with a title, one line and
 * one yellow button: the thing to do now. What has been searched, by whom
 * and how long ago is read off the map (SearchMap.js), not out of
 * sentences. Whoever runs the search gets the owner's cards (Owner.js):
 * what to do next, worked out from what they entered about this pet, from
 * published findings and from what has happened since, and one press that
 * gets people looking. Everyone else gets the helper's (Helper.js): the
 * site tells them what to do, and the owner hands out nothing.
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
import { Panel } from './ui';
import { goneWords, lastSeenOf } from '@/app/lib/searchSteps';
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

/** The room the cards take on the map, so the ground is fitted into what is left: the cards are on the left. */
const ROOM = { left: 480, top: 96, right: 90, bottom: 80 };

function Plainly({ back, backWords, title, children }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-midnight-950 p-6 text-white">
      <div className="w-full max-w-md">
        <Link href={back} className="text-[14px] font-semibold text-midnight-300 underline underline-offset-4 hover:text-white">
          {backWords}
        </Link>
        <h1 className="mt-5 text-[34px] font-extrabold leading-[38px] tracking-tight">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export default function Search() {
  const params = useSearchParams();
  const mission = params.get('mission') || params.get('caseId') || '';
  const search = useSearch(mission);
  const { picture, board, state } = search;
  const now = useNow();

  // What the helper's card is showing: the briefing, the step to do now, the areas to pick from, a sighting.
  const [mode, setMode] = useState('start');
  const [picked, setPicked] = useState(null);
  const [hot, setHot] = useState(null);
  const [place, setPlace] = useState(null);
  const [openArea, setOpenArea] = useState(null);
  const [base, setBase] = useState('photo');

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
        <p className="mt-3 text-[16px] leading-7 text-midnight-300">Check your connection and open the link again.</p>
      </Plainly>
    );
  }
  if (!picture) return <div className="fixed inset-0 bg-midnight-950" aria-busy="true" />;
  if (!picture.open) {
    return (
      <Plainly back={back} backWords={backWords} title={picture.reunited ? `${name} is home` : `The search for ${name} has ended`}>
        <p className="mt-3 text-[16px] leading-7 text-midnight-300">{picture.reunited ? 'The search is over. Thank you to everyone who looked.' : 'Nobody needs to look any more. Thank you for helping.'}</p>
      </Plainly>
    );
  }
  if (picture.reportType === 'FOUND' || !last || !Number.isFinite(last.lat)) {
    return (
      <Plainly back={back} backWords={backWords} title={`${name} has no search to join`}>
        <p className="mt-3 text-[16px] leading-7 text-midnight-300">A search needs a lost pet and the place it was last seen. Everything else about {name} is on the page linked above.</p>
      </Plainly>
    );
  }

  // Whoever runs the search: the owner, and the one person the owner handed it to (`leads`, app/lib/searcher.js).
  const runs = Boolean(picture.viewer?.leads);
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
  const photo = picture.pet?.photoUrl || null;

  return (
    <div className="fixed inset-0 overflow-hidden bg-midnight-950 text-white">
      <section className="absolute inset-0" aria-label="Map">
        <SearchMap
          last={last}
          lost={picture.lastSeen}
          sightings={picture.sightings || []}
          areas={areas}
          timeZone={picture.timeZone}
          now={now}
          picked={picking ? picked : shown?.id || null}
          hot={picking ? hot : null}
          picking={picking}
          onPickArea={onArea}
          placing={placing}
          place={placing ? place : null}
          placeWords={`You saw ${name} here`}
          onPlace={setPlace}
          fit={fit}
          fitKey={fitKey}
          pad={ROOM}
          base={base}
        />
      </section>
      <div className="mc-shade pointer-events-none absolute inset-0 z-[900] hidden lg:block" aria-hidden="true" />

      <div className="pointer-events-none absolute inset-0 z-[1000]">
        {/* Who the search is for, and the way back out of it. */}
        <Panel as="header" className="absolute left-3 top-3 flex h-[64px] items-center gap-3 !rounded-[20px] pl-2 pr-5 lg:left-5 lg:top-5">
          <Link href={back} aria-label={backWords} title={backWords} className="flex h-11 w-9 items-center justify-center rounded-xl text-midnight-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <span className="sr-only">{`Back to ${name}'s page`}</span>
          </Link>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-flash-300" />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-[18px] font-extrabold ring-2 ring-flash-300">{name.charAt(0)}</span>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-extrabold leading-[21px] tracking-tight">{runs ? `Finding ${name}` : `Help find ${name}`}</h1>
            {picture.lastSeen?.at ? <p className="truncate text-[13px] leading-[17px] text-midnight-300">Missing {goneWords(picture.lastSeen.at, now)}</p> : null}
          </div>
        </Panel>

        {runs ? (
          <Owner search={search} now={now} />
        ) : (
          <Helper search={search} last={last} now={now} mode={mode} setMode={setMode} picked={picked} setPicked={setPicked} setHot={setHot} place={place} setPlace={setPlace} holding={holding} />
        )}

        {shown && !picking && !placing ? <AreaRecord area={shown} runs={runs} leads={Boolean(picture.viewer?.leads)} timeZone={picture.timeZone} now={now} act={search.act} onClose={() => setOpenArea(null)} /> : null}

        {/* The ground from above, or the street map. */}
        <div className="pointer-events-auto absolute bottom-[34px] right-[76px] hidden h-10 items-center rounded-[14px] border border-white/10 bg-midnight-950/90 p-1 lg:flex" role="group" aria-label="What the map shows">
          {[
            ['photo', 'From above'],
            ['streets', 'Streets'],
          ].map(([key, words]) => (
            <button key={key} type="button" aria-pressed={base === key} onClick={() => setBase(key)} className={`h-8 min-h-0 rounded-[10px] px-3 text-[13px] font-bold ${base === key ? 'bg-white text-midnight-950' : 'text-midnight-300 hover:text-white'}`}>
              {words}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
