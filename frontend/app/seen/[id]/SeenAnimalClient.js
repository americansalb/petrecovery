'use client';

/**
 * One animal someone saw and does not have, as anyone sees it: the map a
 * pet's page has, and one card over it (the drawing he picked, 2026-12-29).
 *
 * The slide says "I saw it here too", at the place on the map, just now:
 * done when it is across. Somewhere else is the posting screen with only
 * where and when. "This is my cat" gives it to the reader's own open report
 * as a sighting, or is the way to make one. There is nobody to call, and
 * the card says so.
 */
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ChevronLeft, MapPin, PawPrint, Share2 } from 'lucide-react';
import { SpeciesIcon } from '@/app/components/icons/SpeciesIcons';
import Stage from '@/app/rescue-forces/[id]/(tabs)/Stage';
import { Ghost, Lit, Slide } from '@/app/rescue-forces/[id]/(tabs)/kit';
import ShareSheet from '@/app/cases/[caseNumber]/components/ShareSheet';
import { captchaHeaders } from '@/app/lib/captchaClient';
import { getBaseUrl } from '@/app/lib/config';
import { endsWords, kindWord, seenWhen } from '@/app/lib/seenWords';
import { timeAgo } from '@/app/lib/caseLabels';
import '@/app/rescue-forces/[id]/(tabs)/force.css';

const ForceMap = dynamic(() => import('@/app/rescue-forces/[id]/(tabs)/ForceMap'), { ssr: false, loading: () => <div className="h-full w-full bg-midnight-100" /> });
const PILL = 'flex h-10 min-h-0 min-w-0 items-center rounded-full bg-white text-sm font-bold text-midnight-900 shadow-[0_2px_8px_rgba(15,23,42,0.25)]';
const SHOWN = new Set(['seen']);
/** The public point is rounded to about a block (app/lib/seenAnimals.js): the ring is that block, in meters. */
const RING_M = 150;
const YELLOW = '#facc15'; // flash-400: this page is one animal, in the site's own yellow
const FAILED = 'That did not send. Check your connection and try again.';
const SIGHTS = 4;

async function send(url, method, body) {
  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...(await captchaHeaders('seen_act')) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { error: data.error || FAILED };
  } catch {
    return { error: FAILED };
  }
}

function useWide() {
  const [wide, setWide] = useState(null);
  useEffect(() => {
    const q = window.matchMedia('(min-width: 1024px)');
    const read = () => setWide(q.matches);
    read();
    q.addEventListener('change', read);
    return () => q.removeEventListener('change', read);
  }, []);
  return wide;
}

export default function SeenAnimalClient({ animal: first, force, mine, canRemove, linked }) {
  const router = useRouter();
  const wide = useWide();
  const [animal, setAnimal] = useState(first);
  const [problem, setProblem] = useState('');
  const [claim, setClaim] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [leaving, setLeaving] = useState(false); // "Take this post down" is asked twice
  const [all, setAll] = useState(false);
  const word = kindWord(animal.species);
  const over = new Date(animal.endsAt).getTime() <= Date.now();
  const url = `${getBaseUrl()}/seen/${animal.id}`;
  const pin = useMemo(() => ({ id: animal.id, name: animal.title, species: animal.species, status: 'seen', when: seenWhen(animal.lastSeenAt), photo: animal.photo, lat: animal.lat, lng: animal.lng, url: `/seen/${animal.id}`, tint: YELLOW }), [animal]);
  const map = useMemo(
    () => ({ id: animal.id, lat: animal.lat, lng: animal.lng, near: true, ring: RING_M, tint: YELLOW, sightings: animal.sights.slice(1).map((s) => ({ id: s.id, at: s.at, lat: s.lat, lng: s.lng, address: s.place })) }),
    [animal]
  );

  const sawIt = async () => {
    setProblem('');
    const result = await send(`/api/seen/${animal.id}/again`, 'POST', {});
    if (result.error) {
      setProblem(result.error);
      return false;
    }
    setAnimal(result.data.seen);
    return true;
  };
  const isMine = (pet) => async () => {
    setProblem('');
    const result = await send(`/api/seen/${animal.id}/match`, 'POST', { caseNumber: pet.caseNumber });
    if (result.error) {
      setProblem(result.error);
      return false;
    }
    router.push(`/cases/${encodeURIComponent(pet.caseNumber)}`);
    return true;
  };
  const takeDown = async () => {
    if (!leaving) return setLeaving(true);
    setProblem('');
    const result = await send(`/api/seen/${animal.id}`, 'DELETE');
    if (result.error) return setProblem(result.error);
    return router.push(force ? `/rescue-forces/${encodeURIComponent(force.id)}` : '/lost-and-found?tab=seen');
  };
  const share = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: `${animal.title} seen`, url });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return;
      }
    }
    setSharing(true);
  };

  const sights = all ? animal.sights : animal.sights.slice(0, SIGHTS);
  const card = (
    <article className="flex flex-col gap-3 lg:shrink-0 lg:rounded-2xl lg:bg-white lg:p-4 lg:shadow-[0_10px_15px_-3px_rgba(15,23,42,0.16),0_4px_6px_-4px_rgba(15,23,42,0.1)]">
      <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-midnight-300 lg:hidden" aria-hidden="true" />
      <div className="flex gap-3">
        <a href={animal.photo || undefined} target="_blank" rel="noopener noreferrer" aria-label={animal.photo ? 'Open the photo' : undefined} className="flex h-[104px] w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-midnight-100 text-midnight-400">
          {animal.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={animal.photo} alt={animal.title} className="h-full w-full object-cover" />
          ) : (
            <SpeciesIcon species={animal.species} size={40} />
          )}
        </a>
        <div className="min-w-0">
          <span className="inline-block rounded-md bg-flash-400 px-2 py-0.5 text-[11px] font-black uppercase tracking-[0.18em] text-midnight-900">Seen</span>
          <h1 className="mt-1 break-words text-[24px] font-extrabold leading-7 text-midnight-900">{animal.title}</h1>
          <p className="text-sm font-bold leading-5 text-midnight-900">
            {seenWhen(animal.lastSeenAt)}
            {animal.place ? `, near ${animal.place}` : ''}
          </p>
          <p className="text-sm font-medium leading-5 text-midnight-600">Not caught. Nobody to call.</p>
        </div>
      </div>
      <Slide idle="Slide if you saw it here too" done="Added" tone="orange" mark="eye" dark={false} size="lg" onDone={sawIt} />
      {linked && (
        <Ghost href={`/cases/${encodeURIComponent(linked.caseNumber)}`} tint="plain" dark={false}>
          <span className="truncate">It may be {linked.name}, who is lost</span>
        </Ghost>
      )}
      {/* Three things to do, three kinds of control: the slide, an outline, and solid midnight for the one who knows it. */}
      <Ghost href={`/report/seen?again=${encodeURIComponent(animal.id)}`} tint="plain" dark={false} icon={<MapPin className="h-[18px] w-[18px]" aria-hidden="true" />}>
        I saw it somewhere else
      </Ghost>
      <Lit onClick={() => setClaim((c) => !c)} aria-expanded={claim} tone="ink" size="md" icon={<PawPrint className="h-[18px] w-[18px]" aria-hidden="true" />}>
        This is my {word}
      </Lit>
      {claim && (
        <div className="flex flex-col gap-3 rounded-2xl bg-midnight-50 p-4">
          {mine.length > 0 ? (
            <>
              <p className="text-sm font-medium leading-5 text-midnight-600">This place, the time and the photo go onto your pet&apos;s own search.</p>
              {mine.map((pet) => (
                <Slide key={pet.caseNumber} idle={`Slide if it is ${pet.name}`} done="On your search" tone="orange" mark="eye" dark={false} size="md" onDone={isMine(pet)} />
              ))}
            </>
          ) : (
            <>
              <p className="text-sm font-medium leading-5 text-midnight-600">Report your {word} lost, and people nearby are told to look. Then come back here and add this to your search.</p>
              <Ghost href="/report/new" tint="plain" dark={false}>
                Report my {word} lost
              </Ghost>
            </>
          )}
        </div>
      )}
      {problem && (
        <p role="alert" className="text-sm font-semibold leading-5 text-red-700">
          {problem}
        </p>
      )}
      <section aria-label="Where it has been seen" className="rounded-2xl bg-midnight-50 p-4">
        <h2 className="text-[11px] font-bold uppercase leading-[15px] tracking-[0.14em] text-midnight-600">Where it has been seen</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {sights.map((s) => (
            <li key={s.id} className="flex justify-between gap-3 text-sm font-semibold leading-5 text-midnight-900">
              <span className="min-w-0 truncate">{s.place ? `Near ${s.place}` : 'The pin on the map'}</span>
              <span className="shrink-0 text-midnight-600">{timeAgo(s.at)}</span>
            </li>
          ))}
        </ul>
        {animal.sights.length > SIGHTS && (
          <button type="button" onClick={() => setAll((a) => !a)} className="mt-1 min-h-[44px] text-[13px] font-bold text-midnight-900 underline underline-offset-4">
            {all ? 'Show fewer' : `Show all ${animal.sights.length}`}
          </button>
        )}
      </section>
      <p className="text-center text-[13px] font-medium leading-[19px] text-midnight-600">{endsWords(animal.endsAt)}</p>
      <p className="text-center text-sm leading-5 text-midnight-600">
        Is it with you now?{' '}
        <a href="/report/found" className="font-semibold text-midnight-900 underline underline-offset-2">
          Report a found pet
        </a>
      </p>
      {canRemove && (
        <button type="button" onClick={takeDown} className="min-h-[44px] self-center px-4 text-sm font-bold text-midnight-600 underline underline-offset-4">
          {leaving ? 'Tap again to take it down' : 'Take this post down'}
        </button>
      )}
    </article>
  );

  return (
    <div className="seen-page min-h-screen bg-white">
      <Stage
        alone
        scrollLeft
        scene={`seen-${animal.id}`}
        map={wide === null ? null : <ForceMap force={null} pets={[pin]} shown={SHOWN} wide={wide} stage ground={null} selected={animal.id} pet={map} onOpen={() => {}} />}
        over={
          <>
            <a href={force ? `/rescue-forces/${encodeURIComponent(force.id)}` : '/lost-and-found?tab=seen'} className={`${PILL} absolute left-2.5 top-2.5 z-[1000] max-w-[calc(100%-70px)] gap-0.5 pl-2 pr-3.5 lg:left-[416px] lg:top-4`}>
              <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate">{force ? force.name : 'Lost & Found'}</span>
            </a>
            <button type="button" onClick={share} aria-label="Share" className={`${PILL} absolute right-2.5 top-2.5 z-[1000] w-10 justify-center lg:right-4 lg:top-4`}>
              <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </>
        }
        left={card}
      />
      <ShareSheet open={sharing} onClose={() => setSharing(false)} url={url} title={`${animal.title} seen`} text={`${seenWhen(animal.lastSeenAt)}${animal.place ? ` near ${animal.place}` : ''}. It was not caught.${over ? '' : ' Is it yours?'}`} />
    </div>
  );
}
