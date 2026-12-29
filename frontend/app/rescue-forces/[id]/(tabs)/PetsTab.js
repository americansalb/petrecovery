'use client';

/**
 * The Pets tab of a Rescue Force's page: the map is the page, and what a
 * member can do today floats over it. The design is the canvas "Rescue
 * Force page redesign" in Claude Design (founder, 2026-12-26: "I want it
 * to feel like an EXPERIENCE", then "start replacing the rescue forces
 * with this design, I love it").
 *
 *  - The pet that needs people most, with what is known about its search
 *    in one sentence and one thing to do, a slide that takes the area to
 *    search next (app/lib/forceToday.js chooses the pet; ./kit.js has why
 *    it is a slide and no longer a button).
 *  - Every pet, with the Lost, Found and Reunited filters the map follows.
 *  - What is needed, the next search party and the latest from the
 *    discussion, each with its one action, so nothing waits behind a tab.
 *  - The duty switch, on the map: on duty, the area lights up.
 *
 * On a computer wide enough the panels sit left and right of the map; on a
 * narrower one they are one column on the left; on a phone the map stays
 * under the navbar and the panels ride up over it as a sheet, the pets as
 * cards to swipe through.
 *
 * A pet opens in one tap, in place: a row, a pin or the card's photo flies
 * the map in to that pet and the panels become the pet's page
 * (app/cases/[caseNumber]/CasePageClient.js, `usePetView`), with no page
 * loaded. The address becomes the pet's (/cases/[caseNumber]), which is
 * also how a link to a pet opens: on this same screen, already flown in
 * (founder, 2026-12-27: "the rescue forces page and the individual pet
 * page have to be integrated into a single thing. It has to be a seamless
 * experience. They have to be like a part of one"). "The whole area", the
 * force's name and the browser's Back fly out again. A member's way to a
 * lost pet's search is still one gesture: the slide on its card, and the
 * search button on its row. Pointing at a row or a pin on a computer shows
 * that pet on the card and the map first.
 *
 * Nothing here says where a person is. The site knows who took an area
 * and when, and says that (founder, 2026-12-26: "Don't say they are there
 * now FYI unless we are literally tracking its gps").
 *
 * Two things he asked for on 2026-12-27 and picked on the canvas ("Build
 * as drawn"). "Where to search next": across every lost pet of the force,
 * the area that most needs someone, with one button that opens it on the
 * pet's page ("where recommended searches are"). And the forces around
 * this one, on the map, with ours in the yellow line ("since pets don't
 * respect boundaries ... we should show all of them"). The card's slide
 * names the area too, where the search has one to give: "Slide to search
 * the south side", not "Help search".
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import nextDynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Eye, Loader2, Lock, Map as MapIcon, MapPin, Maximize2, PawPrint, Plus, Send, Share2, Shield } from 'lucide-react';
import { SpeciesIcon } from '@/app/components/icons/SpeciesIcons';
import { SaramaPose } from '@/app/mission-control/components/Sarama';
import { PET_COLOR, PET_TEXT } from '@/app/lib/petColors';
import { speciesLabel } from '@/app/lib/species';
import { slideLabel, slideLabelShort } from '@/app/lib/areaSearch';
import { usePetView } from '@/app/cases/[caseNumber]/CasePageClient';
import { useForce, petPath, plainClick } from './forceContext';
import { ForceIdentity, ForceTabs, JoinButton } from './ForceShell';
import Stage from './Stage';
import { DutyPill } from './Duty';
import { Ghost, Key, Line, Slide } from './kit';

const ForceMap = nextDynamic(() => import('./ForceMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-midnight-100" aria-hidden="true" />,
});

const CHIPS = [
  { key: 'lost', label: 'Lost', on: 'border-red-600 bg-red-100', halo: '0 0 0 3px rgba(220,38,38,0.18), 0 0 8px #dc2626' },
  { key: 'found', label: 'Found', on: 'border-sky-600 bg-sky-100', halo: '0 0 0 3px rgba(2,132,199,0.18), 0 0 8px #0284c7' },
  { key: 'home', label: 'Reunited', on: 'border-emerald-600 bg-emerald-100', halo: '0 0 0 3px rgba(5,150,105,0.18), 0 0 8px #059669' },
];
const CARD = 'rounded-2xl bg-white shadow-[0_10px_15px_-3px_rgba(15,23,42,0.16),0_4px_6px_-4px_rgba(15,23,42,0.1)]';
const EYEBROW = 'text-[11px] font-bold uppercase leading-[15px] tracking-[0.14em]';

async function send(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'That did not go through. Try again in a moment.');
  return data;
}

function PetPhoto({ pet, className, icon = 26 }) {
  const [failed, setFailed] = useState(false);
  const img = useRef(null);
  // A photo that failed to load before the page woke up never fires its error: look once.
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth === 0) setFailed(true);
  }, []);
  if (!pet.photo || failed) {
    return (
      <span className={`${className} flex shrink-0 items-center justify-center bg-midnight-100 text-midnight-400`} aria-hidden="true">
        <SpeciesIcon species={String(pet.species || '').toUpperCase()} size={icon} />
      </span>
    );
  }
  return (
    // Report photos come from the CDN and uploads; next/image is not set up for them.
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={img} src={pet.photo} alt="" loading="lazy" onError={() => setFailed(true)} className={`${className} shrink-0 bg-midnight-100 object-cover`} />
  );
}

/** What is known about a search in one short line, for a phone's card: "1 area taken. 3 of 5 searched in 12 h." */
function shortFacts(card) {
  if (!card.started || !card.total) return 'No area has been searched yet.';
  const taken = card.taken === 1 ? '1 area taken. ' : card.taken > 1 ? `${card.taken} areas taken. ` : '';
  return `${taken}${card.searched} of ${card.total} searched in 12 h.`;
}
const animal = (pet) => (speciesLabel(pet.species) || 'pet').toLowerCase();

/**
 * One pet as the page leads with it: who it is, what is known about its
 * search, what Sarama would add, and the one thing to do.
 *
 * `steady` (a computer): the card fills the room kept for it, the same for
 * every pet, with its buttons at the foot and its lines kept to a few. On
 * a computer pointing at a row of the list changes this card; when its
 * height changed with the pet, the list under it moved and the click
 * landed on another pet, or on none (seen on the live page, 2026-12-27).
 */
function PetCard({ pet, card, lead, next = null, count = '', compact = false, steady = false, onShow = null, onOpen, className = '' }) {
  const lost = pet.status === 'lost';
  const found = pet.status === 'found';
  const photo = compact ? 'h-[72px] w-[72px]' : 'h-24 w-24';
  // The pet's own address, for a new tab; a plain click opens the pet here.
  const open = (e) => {
    if (plainClick(e)) {
      e.preventDefault();
      onOpen(pet.caseNumber);
    }
  };
  // The same, with its search started. `next` is the area to search next where the search already has its
  // areas (app/lib/forceGround.js); a search nobody has opened is set out when the pet's page is asked.
  const search = (e) => {
    if (plainClick(e)) {
      e.preventDefault();
      onOpen(pet.caseNumber, { search: '1' });
    }
  };
  // The slide: the pet opens in place and takes the area it names. This card is gone by then, so the slide is
  // never left saying an area was taken: the pet's page says how it went.
  const take = () => {
    onOpen(pet.caseNumber, { search: next.key, take: true });
    return false;
  };
  // And with a sighting started: where and when, on the pet's own page.
  const seen = (e) => {
    if (plainClick(e)) {
      e.preventDefault();
      onOpen(pet.caseNumber, { seen: true });
    }
  };
  return (
    <article className={`flex flex-col gap-3 rounded-2xl bg-midnight-900 p-4 shadow-[0_10px_15px_-3px_rgba(15,23,42,0.25)] ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <p className={`${EYEBROW} text-flash-300`}>{lead ? 'Needs people now' : lost ? 'Lost' : found ? 'Found' : 'Home'}</p>
        {count && <span className="whitespace-nowrap text-[13px] font-semibold leading-[19px] tabular-nums text-midnight-400">{count}</span>}
      </div>
      <div className="flex gap-3.5">
        <Link href={petPath(pet.caseNumber)} prefetch={false} onClick={open} className={`relative block shrink-0 ${photo}`} aria-label={`Open ${pet.name}`}>
          <PetPhoto pet={pet} className={`${photo} rounded-xl`} icon={34} />
          {(lost || found) && (
            <span
              className="absolute left-1.5 top-1.5 -rotate-2 rounded px-1.5 py-px font-mono text-[11px] font-extrabold leading-[15px] tracking-[0.18em] text-white"
              style={{ background: PET_COLOR[pet.status] }}
            >
              {lost ? 'LOST' : 'FOUND'}
            </span>
          )}
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Link href={petPath(pet.caseNumber)} prefetch={false} onClick={open} className="flex min-h-0 min-w-0 items-baseline justify-between gap-2">
            <h2 className="truncate text-[21px] font-bold leading-7 tracking-tight text-white">{pet.name}</h2>
            <span className="flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[13px] font-bold leading-[19px] text-flash-300">
              Open
              <ChevronRight className="h-[15px] w-[15px]" strokeWidth={2.5} aria-hidden="true" />
            </span>
          </Link>
          <p className={`text-[13px] font-medium leading-[19px] text-midnight-200 ${steady ? 'line-clamp-2' : ''}`}>
            {[compact ? null : card?.what, pet.when].filter(Boolean).join('. ')}
            {found && pet.near ? ` ${pet.near.charAt(0).toLowerCase()}${pet.near.slice(1)}` : ''}.
          </p>
          {lost && <p className={`text-[15px] font-bold leading-[21px] ${card?.seenFresh ? 'text-orange-300' : 'text-white'} ${steady ? 'line-clamp-2' : ''}`}>{card?.seen || 'No sightings yet'}</p>}
          {found && <p className="text-[15px] font-bold leading-[21px] text-sky-300">Someone found this {animal(pet)} and reported it.</p>}
          {lost && card?.facts && <p className={`text-[13px] font-medium leading-[19px] text-midnight-200 ${steady ? 'line-clamp-2' : ''}`}>{compact ? shortFacts(card) : card.facts}</p>}
          {found && <p className="text-[13px] font-medium leading-[19px] text-midnight-200">Is it one of the pets this force is looking for?</p>}
          {onShow && (
            <button type="button" onClick={onShow} className="flex min-h-0 min-w-0 items-center gap-1 self-start text-left text-[13px] font-bold leading-[19px] text-midnight-100 underline underline-offset-2 hover:text-white">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Show the search on the map
            </button>
          )}
        </div>
      </div>
      {/* On a phone she is left off the card (founder, 2026-11-17, on the phone: "saRama keeps getting in the way"). */}
      {lost && card?.guide && !compact && (
        <div className="flex items-center gap-2.5 rounded-xl bg-midnight-800 py-1.5 pl-2 pr-3">
          <SaramaPose pose={card.guide.pose} size={44} />
          <p className={`text-sm font-medium leading-5 text-white ${steady ? 'line-clamp-3' : ''}`}>{card.guide.say}</p>
        </div>
      )}
      <div className={`flex flex-col gap-2 ${steady ? 'mt-auto' : ''}`}>
        {lost ? (
          <>
            {/* The main action is a slide (kit.js has why). The search is on the pet's own page, here: the pet
                opens in place and the area the slide names is taken there, after the tick and "Before you go
                out" for anyone who has not been through them. What the map shows in the area is said on the
                card that gives it, the pet's own (AreaSteps.js, `unwarned`): this card keeps one height on a
                computer, and a caution is never cut to fit. Its words are never cut (force.css): a card of
                the phone's deck says a sighting's circle shortly, as the phone's bar does. */}
            {next ? (
              <Slide href={`${petPath(pet.caseNumber)}?search=${encodeURIComponent(next.key)}`} idle={compact ? slideLabelShort(next) : slideLabel(next)} size={compact ? 'md' : 'lg'} onDone={take} />
            ) : (
              // A search nobody has opened has no area to name yet: the pet's page sets it out when it is asked.
              <Ghost href={`${petPath(pet.caseNumber)}?search=1`} onClick={search} tint="plain" size="lg">
                <span className="truncate">Help search for {pet.name}</span>
              </Ghost>
            )}
            <Ghost href={`${petPath(pet.caseNumber)}?seen=1`} onClick={seen} tint="seen" icon={<Eye className="h-[18px] w-[18px] text-orange-400" aria-hidden="true" />}>
              <span className="truncate">I&apos;ve seen {pet.name}</span>
            </Ghost>
          </>
        ) : (
          <Ghost href={petPath(pet.caseNumber)} onClick={open} tint="plain" size="lg">
            <span className="truncate">{found ? `See the found ${animal(pet)}` : `See ${pet.name}'s page`}</span>
          </Ghost>
        )}
      </div>
    </article>
  );
}

/**
 * A row of the list. A tap opens the pet in place: the map flies in and the
 * panels become its page. For a member, a lost pet's row also carries the
 * way straight into its search, so that is still one tap: the pet opens in
 * place with the area to search next, and the searching happens there.
 */
function PetRow({ pet, card, toMap, on, onPoint, onOpen }) {
  const detail = pet.status !== 'lost' ? pet.near : card?.taken ? (card.taken === 1 ? '1 area taken.' : `${card.taken} areas taken.`) : card?.started ? `${card.searched} of ${card.total} searched in 12 h.` : '';
  return (
    <li className={`mx-1 flex items-center gap-1 rounded-xl pr-2 transition hover:bg-midnight-100 ${on ? 'bg-midnight-100' : ''}`}>
      <Link
        href={petPath(pet.caseNumber)}
        prefetch={false}
        onClick={(e) => {
          if (plainClick(e)) {
            e.preventDefault();
            onOpen(pet.caseNumber);
          }
        }}
        onMouseEnter={onPoint}
        onFocus={onPoint}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1.5 pl-3"
      >
        <PetPhoto pet={pet} className="h-11 w-11 rounded-lg" icon={22} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold leading-[21px] text-midnight-900">{pet.name}</span>
          <span className="block truncate text-[13px] leading-[19px]">
            <span className={`font-semibold ${PET_TEXT[pet.status] || PET_TEXT.closed}`}>{pet.when}.</span> <span className="font-medium text-midnight-600">{detail}</span>
          </span>
        </span>
        {pet.needs > 0 && pet.status !== 'home' && (
          <span className="shrink-0 rounded-full bg-flash-200 px-2 py-0.5 text-[12px] font-extrabold text-flash-900">{pet.needs === 1 ? '1 needed' : `${pet.needs} needed`}</span>
        )}
        {!toMap && <ChevronRight className="h-[18px] w-[18px] shrink-0 text-midnight-400" aria-hidden="true" />}
      </Link>
      {toMap && (
        <Link
          href={`${petPath(pet.caseNumber)}?search=1`}
          prefetch={false}
          onClick={(e) => {
            if (plainClick(e)) {
              e.preventDefault();
              onOpen(pet.caseNumber, { search: '1' });
            }
          }}
          aria-label={`Help search for ${pet.name}`}
          title={`Help search for ${pet.name}`}
          className="rf-key flex h-9 min-h-0 w-9 min-w-0 shrink-0 items-center justify-center !rounded-[10px] !p-0"
        >
          <MapIcon className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

/** The shared goal: how much of the force's ground was searched lately. A count anyone can check, never a chance. */
function GoalCard({ goal, hours, prints = null }) {
  if (!goal?.total) return null;
  const around = 2 * Math.PI * 26;
  const part = Math.min(1, goal.fresh / goal.total) * around;
  return (
    <section className={`${CARD} p-4`} aria-label="Keep the map green">
      <div className="flex items-center gap-3.5">
        <svg width="60" height="60" viewBox="0 0 64 64" className="shrink-0" role="img" aria-label={`${goal.fresh} of ${goal.total} areas`}>
          <circle cx="32" cy="32" r="26" fill="none" stroke="#e2e8f0" strokeWidth="8" />
          {goal.fresh > 0 && <circle cx="32" cy="32" r="26" fill="none" stroke="#059669" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${part.toFixed(1)} ${around.toFixed(1)}`} transform="rotate(-90 32 32)" />}
          <text x="32" y="38" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f172a">
            {goal.fresh}
          </text>
        </svg>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold leading-6 tracking-tight text-midnight-900">Keep the map green</h2>
          <p className="text-[13px] font-medium leading-[19px] text-midnight-600">
            {goal.fresh} of {goal.total} areas searched in the last {hours} hours or taken by someone.
          </p>
        </div>
      </div>
      {/* The game (app/lib/trail.js): the reader's own prints, on the search they have the most on. Theirs alone,
          and nothing before the first print. */}
      {prints && (
        <div className="mt-3 flex items-center gap-3 border-t border-midnight-200 pt-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" aria-hidden="true">
            <PawPrint className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-bold leading-[21px] text-midnight-900">Your paw prints: {prints.paws}</p>
            <p className="truncate text-[13px] font-medium leading-[19px] text-midnight-600">
              {prints.rank} on {prints.name}&apos;s search
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Where one more person helps most, across every lost pet of the force: a
 * row a pet, each with the area its search would give next and how that
 * area stands, and one button that opens it on the pet's page
 * (app/lib/forceToday.js, whereNext). The row is the pet's own address
 * with the area in it, so it opens in a new tab too.
 */
function NextCard({ rows, onOpen }) {
  if (!rows?.length) return null;
  return (
    <section className={`${CARD} flex flex-col gap-2.5 p-4`} aria-label="Where to search next">
      <h2 className={`${EYEBROW} text-midnight-600`}>Where to search next</h2>
      {rows.map((row) => {
        const how = row.key || '1';
        return (
          <div key={row.id} className="flex items-center gap-2.5">
            <PetPhoto pet={row} className="h-10 w-10 rounded-[10px]" icon={20} />
            <div className="min-w-0 flex-1">
              {/* The area is what the row is for: its name takes a second line before it is cut. */}
              <p className="line-clamp-2 break-words text-[15px] font-bold leading-5 text-midnight-900">{row.title}</p>
              <p className="line-clamp-2 text-[13px] font-medium leading-[18px] text-midnight-600">{row.note}</p>
            </div>
            <Line
              href={`${petPath(row.caseNumber)}?search=${encodeURIComponent(how)}`}
              onClick={(e) => {
                if (plainClick(e)) {
                  e.preventDefault();
                  onOpen(row.caseNumber, { search: how });
                }
              }}
              aria-label={`${row.go ? 'Go to' : 'Search'}: ${row.title}`}
              className="!h-[34px] min-h-0 shrink-0 !px-3 !text-[13px]"
            >
              {row.go ? 'Go' : 'Search'}
            </Line>
          </div>
        );
      })}
    </section>
  );
}

/**
 * The forces around this one, on a phone: each a link to its page with how
 * many pets it is looking for. A computer names them on the map itself; a
 * phone's map is too small to hold the names clear of our own area and the
 * pets' pins, so they are here and only their ground is on the map.
 */
function AroundRow({ around, className = '' }) {
  if (!around?.length) return null;
  return (
    <section aria-label="Rescue Forces nearby" className={`flex flex-col gap-2 ${className}`}>
      <h2 className={`${EYEBROW} text-midnight-600`}>Rescue Forces nearby</h2>
      <ul className="flex flex-wrap gap-2">
        {around.map((n) => (
          <li key={n.id}>
            <Link
              href={`/rescue-forces/${encodeURIComponent(n.id)}`}
              prefetch={false}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-midnight-200 bg-white py-1.5 pl-2 pr-3"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-midnight-100 text-midnight-600" aria-hidden="true">
                <Shield className="h-4 w-4" />
              </span>
              <span className="flex flex-col">
                <span className="text-[13px] font-bold leading-[17px] text-midnight-900">{n.short || n.name}</span>
                <span className={`text-xs font-semibold leading-4 ${n.lost > 0 ? 'text-red-700' : 'text-midnight-500'}`}>{n.lost > 0 ? `${n.lost} lost` : 'No pets lost'}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What is needed, with its one button: "I will do it", then "Done" or "I can't after all". */
function NeedsCard({ needs, more }) {
  const { force, viewer, join } = useForce();
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const base = `/rescue-forces/${force.id}/needs`;

  async function act(need, action) {
    if (!viewer.isMember) {
      join();
      return;
    }
    setBusy(`${need.id}:${action}`);
    setError('');
    try {
      await send(`/api/rescue-forces/${force.id}/needs/${need.id}`, { action });
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <section className={`${CARD} flex flex-col gap-2.5 p-4`} aria-label="Help needed right now">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={`${EYEBROW} text-midnight-600`}>Help needed right now</h2>
        <Link href={base} className="min-h-0 min-w-0 text-[13px] font-bold text-midnight-900 underline underline-offset-2">
          {more > 0 ? `All needs (${needs.length + more})` : 'All needs'}
        </Link>
      </div>
      {needs.length === 0 && <p className="text-sm leading-5 text-midnight-600">Nothing is needed right now.</p>}
      {needs.map((n, i) => {
        const who = n.taken === 0 ? (n.peopleNeeded === 1 ? 'Nobody on it yet' : `Nobody yet, ${n.peopleNeeded} needed`) : `${n.taken} of ${n.peopleNeeded} people`;
        const full = n.taken >= n.peopleNeeded;
        return (
          <div key={n.id} className={`flex flex-col gap-2.5 ${i ? 'border-t border-midnight-200 pt-2.5' : ''}`}>
            <div className="flex items-start gap-3">
              {n.pet ? <PetPhoto pet={n.pet} className="h-11 w-11 rounded-lg" icon={22} /> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-midnight-100 text-midnight-500"><PawPrint className="h-5 w-5" aria-hidden="true" /></span>}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold leading-[21px] text-midnight-900">{n.title}</p>
                <p className="text-[13px] font-medium leading-[19px] text-midnight-600">{[n.pet ? n.pet.name : 'The whole force', n.asked, n.byOwner ? 'The owner asked' : null].filter(Boolean).join('. ')}.</p>
              </div>
            </div>
            {n.mine === 'on' ? (
              <>
                <p className="text-[13px] font-bold leading-[19px] text-midnight-900">You are on it. Tap Done when you finish.</p>
                <div className="flex gap-2">
                  <Key onClick={() => act(n, 'done')} disabled={Boolean(busy)} className="flex-1" cap={<Check className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />}>
                    Done
                  </Key>
                  <Line onClick={() => act(n, 'drop')} disabled={Boolean(busy)} className="flex-1 !px-2 !text-sm">
                    I can&apos;t after all
                  </Line>
                </div>
              </>
            ) : n.mine === 'done' ? (
              <p className="flex min-h-[44px] items-center gap-2 text-sm font-bold text-emerald-700">
                <Check className="h-[18px] w-[18px]" strokeWidth={3} aria-hidden="true" />
                You did this one.
              </p>
            ) : (
              <div className="flex items-center gap-3">
                <span className="flex-1 text-[13px] font-semibold leading-[19px] text-midnight-600">{full ? 'Enough people are on it.' : who}</span>
                {!full && (
                  <Key onClick={() => act(n, 'take')} disabled={Boolean(busy)}>
                    {busy === `${n.id}:take` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}I will do it
                  </Key>
                )}
              </div>
            )}
          </div>
        );
      })}
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

/** The next search party. The day and the hour are the reader's own clock, so they are written in the browser. */
function PartyCard({ party }) {
  const { force, viewer, join } = useForce();
  const router = useRouter();
  const [going, setGoing] = useState(party.iAmGoing);
  const [count, setCount] = useState(party.going);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [when, setWhen] = useState(null);
  useEffect(() => {
    setGoing(party.iAmGoing);
    setCount(party.going);
  }, [party.iAmGoing, party.going]);
  useEffect(() => {
    const d = new Date(party.at);
    const h = d.getHours();
    const m = d.getMinutes();
    setWhen({ day: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(), time: `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}`, half: h < 12 ? 'am' : 'pm' });
  }, [party.at]);

  async function toggle() {
    if (!viewer.isMember) {
      join();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await send(`/api/rescue-forces/${force.id}/posts/${party.id}/going`, { going: !going });
      setGoing(Boolean(data.going));
      if (typeof data.goingCount === 'number') setCount(data.goingCount);
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${CARD} flex flex-col gap-2.5 p-4`} aria-label="Search party">
      <div className="flex items-center gap-3">
        <div className="w-12 shrink-0 rounded-lg bg-midnight-100 py-1 text-center">
          <div className={`${EYEBROW} text-midnight-600`}>{when?.day || '\u00a0'}</div>
          <div className="text-[17px] font-extrabold leading-[22px] text-midnight-900">
            {when?.time || '\u00a0'}
            {when && <span className="ml-0.5 text-[11px] font-bold">{when.half}</span>}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold leading-[21px] text-midnight-900">{party.petName ? `Search party for ${party.petName}` : 'Search party'}</p>
          <p className="text-[13px] font-medium leading-[19px] text-midnight-600">{[party.place, `${count} going`].filter(Boolean).join('. ')}.</p>
        </div>
      </div>
      <Line onClick={toggle} disabled={busy} strong={going} icon={going ? <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" /> : <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />}>
        {going ? 'You are going' : 'I am going'}
      </Line>
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

const POST_DOT = { LOST: 'bg-red-600', FOUND: 'bg-sky-600', SIGHTING: 'bg-orange-600', HOME: 'bg-emerald-600' };

/** The latest from the discussion and a line to add to it; for someone who is not a member, the way in. */
function TalkCard({ posts }) {
  const { force, viewer, join } = useForce();
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = `/rescue-forces/${force.id}/discussion`;

  async function submit(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await send(`/api/rescue-forces/${force.id}/posts`, { content: text.trim(), caseId: null });
      setText('');
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!posts) {
    return (
      <section className={`${CARD} flex flex-col gap-2.5 p-4`} aria-label="Discussion">
        <h2 className={`${EYEBROW} flex items-center gap-1.5 text-midnight-600`}>
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Discussion
        </h2>
        <p className="text-sm leading-5 text-midnight-600">Members plan searches and share what they find here.</p>
        <Line onClick={join}>Join to read it</Line>
      </section>
    );
  }
  return (
    <section className={`${CARD} flex flex-col gap-2.5 p-4`} aria-label="Discussion">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={`${EYEBROW} text-midnight-600`}>Discussion</h2>
        <Link href={base} className="min-h-0 min-w-0 text-[13px] font-bold text-midnight-900 underline underline-offset-2">
          Open
        </Link>
      </div>
      {posts.length === 0 && <p className="text-sm leading-5 text-midnight-600">Nobody has written yet.</p>}
      {posts.map((p) => (
        <Link key={p.id} href={base} className="flex min-h-0 items-baseline gap-2.5">
          <span className={`h-2 w-2 shrink-0 rounded-full ${POST_DOT[p.kind] || 'bg-midnight-300'}`} aria-hidden="true" />
          <span className="min-w-0 flex-1 text-sm leading-5 text-midnight-900">
            {p.by ? (
              <>
                <b>{p.by}:</b> {p.text}
              </>
            ) : (
              <b>{p.text}</b>
            )}
          </span>
          <span className="shrink-0 text-[13px] font-medium text-midnight-500">{p.ago}</span>
        </Link>
      ))}
      {viewer.isMember && (
        <form method="post" onSubmit={submit} className="flex h-11 items-center gap-2 rounded-xl border border-midnight-300 bg-white pl-3 pr-1.5 focus-within:border-flash-500">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write something to the group"
            aria-label="Write something to the group"
            maxLength={2000}
            className="min-w-0 flex-1 !border-0 bg-transparent !p-0 text-base text-midnight-900 !shadow-none !outline-none !ring-0 placeholder:text-midnight-400"
          />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Post" className="rf-key flex h-8 min-h-0 w-8 min-w-0 shrink-0 items-center justify-center rounded-lg disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-[15px] w-[15px]" aria-hidden="true" />}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

/** A pet that came home in the last two days: said once, at the top. */
function HomeNews({ pet, small = false, className = '', onOpen }) {
  const face = small ? 'h-11 w-11' : 'h-16 w-16';
  return (
    <Link
      href={petPath(pet.caseNumber)}
      prefetch={false}
      onClick={(e) => {
        if (plainClick(e)) {
          e.preventDefault();
          onOpen(pet.caseNumber);
        }
      }}
      className={`rf-arrive pointer-events-auto flex items-center rounded-2xl border-2 border-emerald-600 bg-emerald-100 shadow-[0_10px_15px_-3px_rgba(15,23,42,0.16)] ${small ? 'gap-3 py-2 pl-2 pr-3' : 'gap-3.5 py-3 pl-3 pr-4'} ${className}`}
    >
      <span className={`relative block shrink-0 ${face}`}>
        <PetPhoto pet={pet} className={`${face} rounded-full border-emerald-600 ${small ? 'border-[3px]' : 'border-4'}`} icon={small ? 20 : 28} />
        <span className={`absolute -bottom-1 -right-1 flex items-center justify-center rounded-full border-emerald-100 bg-emerald-600 text-white ${small ? 'h-5 w-5 border-2' : 'h-[26px] w-[26px] border-[3px]'}`}>
          <Check className={small ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} strokeWidth={4} aria-hidden="true" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-bold tracking-tight text-midnight-900 ${small ? 'text-[17px] leading-6' : 'text-[21px] leading-7'}`}>{pet.name} is home</span>
        <span className={`block font-medium text-midnight-600 ${small ? 'truncate text-[13px] leading-[19px]' : 'text-sm leading-5'}`}>{pet.name} is back with the family.</span>
      </span>
      <SaramaPose pose="cheer" size={small ? 40 : 60} />
    </Link>
  );
}

export default function PetsTab({ justCreated = false, today }) {
  const { force, pets, shown, toggle, viewer, wide, duty, share, pet: opened } = useForce();
  const router = useRouter();
  const live = pets.filter((p) => p.status !== 'home');
  const homes = pets.filter((p) => p.status === 'home');
  const lead = live.find((p) => p.id === today.pick) || live[0] || null;
  // The pets as the phone's cards go through them: the one that needs people first.
  const deck = lead ? [lead, ...live.filter((p) => p.id !== lead.id)] : [];
  const [sel, setSel] = useState(lead?.id || null);
  const [focus, setFocus] = useState(null);
  const [whole, setWhole] = useState(0);
  const [close, setClose] = useState(false);
  const cardsRef = useRef(null);
  const frame = useRef(0);

  // The pet the address names, open in place: its panels, what goes on the map for it, and its sheets.
  const view = usePetView(opened.ref, { deck, ground: today.ground });
  const inPet = Boolean(opened.ref);
  const setTitle = opened.setTitle;
  // On a phone the page scrolls under the map. A pet opens at its top, and flying back out returns to where
  // the person was in the force's page.
  const scrolledTo = useRef(0);
  const wasOpen = useRef(opened.ref);
  const openIn = opened.open;
  const openPet = (caseNumber, how) => {
    if (!opened.ref) scrolledTo.current = window.scrollY;
    openIn(caseNumber, how);
  };
  useEffect(() => {
    const before = wasOpen.current;
    wasOpen.current = opened.ref;
    if (before === opened.ref) return;
    if (opened.ref) window.scrollTo(0, 0);
    else {
      const y = scrolledTo.current;
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
  }, [opened.ref]);
  useEffect(() => setTitle(view.title || ''), [setTitle, view.title]);
  // The pet that was open is the one the card and the map are about once the page flies back out.
  useEffect(() => {
    const now = opened.ref ? pets.find((p) => p.caseNumber === opened.ref) : null;
    if (now) setSel(now.id);
  }, [opened.ref, pets]);
  // The map draws the ground the page was read with. A pet whose search is not among those (the force has
  // more open searches than the map draws, or the search began a moment ago) brings its own.
  // And the open pet's own reading of its search is the newer one: it is read again each time someone takes
  // an area or says one is searched from this page, so the map shows it at once.
  const mapGround = useMemo(() => {
    const own = view.search;
    if (!own) return today.ground;
    const at = today.ground.searches.findIndex((s) => s.caseId === own.caseId);
    if (at >= 0 && today.ground.searches[at] === own) return today.ground;
    return { ...today.ground, searches: at >= 0 ? today.ground.searches.map((s, i) => (i === at ? own : s)) : [...today.ground.searches, own] };
  }, [today.ground, view.search]);
  // An area tapped on the force's map opens its pet, with that area's card: the search is on the pet's page.
  const tapArea = (key, caseId) => {
    const pet = pets.find((p) => p.id === caseId);
    if (pet) openPet(pet.caseNumber, { search: key });
  };

  // A neighbouring force's label on the map opens that force's page.
  const toForce = (id) => router.push(`/rescue-forces/${encodeURIComponent(id)}`);

  const counts = { lost: 0, found: 0, home: 0 };
  pets.forEach((p) => {
    if (counts[p.status] != null) counts[p.status] += 1;
  });
  const list = pets.filter((p) => shown.has(p.status));
  const picked = pets.find((p) => p.id === sel) || lead;
  const searchOf = (pet) => today.ground.searches.find((s) => s.caseId === pet.id);
  const show = (pet) => () => {
    setSel(pet.id);
    setFocus({ id: pet.id, n: Date.now() });
  };

  // A swipe through the cards on a phone moves the map to the pet now showing.
  function onCards() {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = cardsRef.current;
      const first = el?.firstElementChild;
      if (!first) return;
      const i = Math.round(el.scrollLeft / (first.getBoundingClientRect().width + 10));
      const pet = deck[Math.max(0, Math.min(deck.length - 1, i))];
      if (pet) setSel(pet.id);
    });
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const shelf = homes.length > 0 && (
    <button type="button" onClick={() => toggle('home')} aria-pressed={shown.has('home')} className={`pointer-events-auto flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-4 ${CARD}`}>
      <span className="flex">
        {homes.slice(0, 4).map((p, i) => (
          <PetPhoto key={p.id} pet={p} className={`h-[38px] w-[38px] rounded-full border-[3px] border-emerald-600 ${i ? '-ml-2' : ''}`} icon={18} />
        ))}
      </span>
      <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
        <Check className="h-3 w-3" strokeWidth={4} aria-hidden="true" />
      </span>
      <span className="whitespace-nowrap text-[15px] font-bold leading-[21px] text-emerald-700">{homes.length === 1 ? '1 pet is home' : `${homes.length} pets are home`}</span>
    </button>
  );

  // The force's own view: what floats on the map, and the two columns of panels.
  const forceOver = (
    <>
      <Link href="/rescue-forces" className="absolute left-2.5 top-2.5 z-[1000] flex h-10 items-center gap-0.5 rounded-full bg-white pl-2 pr-3.5 text-sm font-bold text-midnight-900 shadow-[0_2px_8px_rgba(15,23,42,0.25)] lg:hidden">
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        All Rescue Forces
      </Link>
      <button type="button" onClick={share} aria-label={`Share ${force.name}`} className="absolute right-2.5 top-2.5 z-[1000] flex h-10 w-10 items-center justify-center rounded-full bg-white text-midnight-900 shadow-[0_2px_8px_rgba(15,23,42,0.25)] lg:hidden">
        <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      {/* The map's names of the forces around start under this on a computer (ForceMap.js reads the mark). */}
      <div data-rf-over="top" className="pointer-events-none absolute inset-x-3 bottom-7 z-[1000] flex flex-col items-center gap-2 lg:inset-x-auto lg:bottom-auto lg:left-[416px] lg:right-4 lg:top-4 xl:right-[372px]">
        <DutyPill onDutyIds={today.onDuty} className="flex w-full flex-col items-stretch lg:w-auto lg:items-center" />
        {today.home && <HomeNews pet={today.home} onOpen={openPet} className="hidden w-full max-w-[452px] lg:flex" />}
      </div>
      <div className="pointer-events-none absolute bottom-[92px] left-1/2 z-[1000] flex -translate-x-1/2 flex-col items-center gap-2 lg:bottom-4 lg:left-[416px] lg:right-4 lg:translate-x-0 xl:right-[372px]">
        {close && (
          <button type="button" onClick={() => setWhole((n) => n + 1)} className="rf-line pointer-events-auto flex h-10 min-h-0 items-center gap-2 border border-midnight-300 px-3.5 text-sm shadow-[0_4px_12px_rgba(15,23,42,0.2)]">
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            Show the whole area
          </button>
        )}
        <span className="hidden lg:block">{shelf}</span>
      </div>
    </>
  );
  const forceLeft = (
    <>
      <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-midnight-300 lg:hidden" aria-hidden="true" />
      <ForceIdentity className="lg:hidden" />
      {!viewer.isMember && (
        <div className="lg:hidden">
          <p className="mb-2.5 text-[15px] leading-[23px] text-midnight-600">
            Neighbors{force.city ? ` in ${force.city}` : ''} who look for lost pets. Join and you are told when one goes missing near you.
          </p>
          <JoinButton className="w-full" />
        </div>
      )}
      {justCreated && (
        <p role="status" className="rounded-2xl bg-flash-50 px-4 py-3 text-midnight-900 ring-1 ring-flash-300">
          Your Rescue Force is set up. Share this page with neighbors so they can join.
        </p>
      )}

      {/* The pet the page leads with. On a phone, every lost and found pet as a card to swipe to. */}
      {deck.length === 0 ? (
        <div className="rounded-2xl bg-midnight-900 p-5 text-white shadow-[0_10px_15px_-3px_rgba(15,23,42,0.25)]">
          <p className={`${EYEBROW} text-flash-300`}>Quiet right now</p>
          <p className="mt-2 text-[15px] leading-[23px] text-midnight-100">No pets are reported lost or found in this area right now.</p>
        </div>
      ) : wide === false ? (
        <div ref={cardsRef} onScroll={onCards} className="rf-cards -mx-4 flex shrink-0 gap-2.5 overflow-x-auto px-4" style={{ scrollPaddingLeft: 16 }}>
          {deck.map((pet, i) => (
            <PetCard
              key={pet.id}
              pet={pet}
              card={today.cards[pet.id]}
              lead={pet.id === lead.id && pet.status === 'lost'}
              count={deck.length > 1 ? `${i + 1} of ${deck.length}` : ''}
              next={searchOf(pet)?.next || null}
              compact
              onShow={searchOf(pet)?.started ? show(pet) : null}
              onOpen={openPet}
              className={deck.length > 1 ? 'w-[calc(100%-34px)] shrink-0' : 'w-full shrink-0'}
            />
          ))}
        </div>
      ) : (
        picked && (
          // Room for the tallest card, whichever pet it shows (force.css): the list under it never moves.
          <div className="rf-hero-slot shrink-0">
            <PetCard pet={picked} card={today.cards[picked.id]} lead={picked.id === lead.id && picked.status === 'lost'} next={searchOf(picked)?.next || null} steady onShow={searchOf(picked)?.started ? show(picked) : null} onOpen={openPet} className="lg:h-full" />
          </div>
        )
      )}

      {today.home && <HomeNews pet={today.home} small onOpen={openPet} className="lg:hidden" />}

      <ForceTabs className="sticky top-16 z-30 -mx-4 h-12 shrink-0 border-b border-midnight-200 bg-white lg:hidden" />

      {/* Every pet, with the filters the map follows. */}
      <section aria-label="Pets" className="rf-pets flex min-h-0 flex-col lg:rounded-2xl lg:bg-white lg:pt-3 lg:shadow-[0_10px_15px_-3px_rgba(15,23,42,0.16),0_4px_6px_-4px_rgba(15,23,42,0.1)] xl:flex-1">
        <div className="flex flex-wrap gap-2 pb-2 lg:px-3">
          {CHIPS.map((c) => {
            const on = shown.has(c.key);
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c.key)}
                className={`rf-chip inline-flex h-9 items-center gap-[7px] rounded-full border-[1.5px] px-3 text-[13px] font-bold text-midnight-900 lg:h-8 lg:min-h-0 ${on ? c.on : 'border-midnight-200 bg-white'}`}
              >
                <span className="rf-led" style={{ background: PET_COLOR[c.key], boxShadow: on ? c.halo : 'none' }} aria-hidden="true" />
                {c.label} {counts[c.key]}
              </button>
            );
          })}
        </div>
        {pets.length === 0 ? (
          <p className="px-1 py-4 text-sm text-midnight-600 lg:px-4">No pets are reported lost or found in this area right now.</p>
        ) : list.length === 0 ? (
          <p className="px-1 py-4 text-sm text-midnight-600 lg:px-4">Nothing to show. Tap Lost or Found above.</p>
        ) : (
          <ul className="-mx-1 min-h-0 flex-1 lg:mx-0 lg:overflow-y-auto">
            {list.map((pet) => (
              <PetRow key={pet.id} pet={pet} card={today.cards[pet.id]} toMap={Boolean(viewer.isMember) && pet.status === 'lost'} on={wide === true && pet.id === sel} onPoint={wide ? () => setSel(pet.id) : undefined} onOpen={openPet} />
            ))}
          </ul>
        )}
        {/* An owner can land here first (a search, a flyer, a neighbor's link). A report inside the force's area is assigned to it. */}
        <Link href="/report/new" className="mt-2 flex shrink-0 items-center justify-between gap-3 border-t border-midnight-200 px-1 py-2.5 text-sm font-bold leading-5 text-midnight-900 lg:mt-auto lg:px-4">
          {force.city ? `Pet missing near ${force.city}? Report it` : 'Pet missing? Report it'}
          <ArrowRight className="h-[18px] w-[18px] shrink-0 text-midnight-500" aria-hidden="true" />
        </Link>
        <div className="mt-1 flex justify-center pb-1 lg:hidden">{shelf}</div>
      </section>
    </>
  );
  const forceRight = (
    <>
      <GoalCard goal={today.ground.goal} hours={today.freshHours} prints={today.prints} />
      <NextCard rows={today.next} onOpen={openPet} />
      <NeedsCard needs={today.needs} more={today.needsMore} />
      {today.party && <PartyCard party={today.party} />}
      <TalkCard posts={today.posts} />
      <AroundRow around={today.around} className="lg:hidden" />
      <p className="px-1 text-center text-[13px] leading-[19px] text-midnight-600 lg:rounded-xl lg:bg-white/90 lg:px-3 lg:py-2">Inside the yellow line: {force.name}&apos;s area.</p>
    </>
  );

  // One stage for the force and for a pet: the map stays where it is and flies, the panels change.
  return (
    <>
      <Stage
        scene={inPet ? view.scene : 'force'}
        screen={inPet ? view.screen || false : false}
        scrollLeft={inPet}
        leftClass={inPet ? '' : 'is-force'}
        map={
          wide !== null && (
            <ForceMap
              force={force}
              pets={pets}
              shown={shown}
              wide={wide}
              stage
              ground={mapGround}
              selected={sel}
              onSelect={wide && !inPet ? setSel : null}
              lit={duty.on && !inPet}
              focus={focus}
              home={whole}
              follow={!wide && !inPet}
              onClose={setClose}
              pet={inPet ? view.map : null}
              onArea={inPet ? view.onArea || null : tapArea}
              onPlace={inPet ? view.onPlace || null : null}
              onOpen={openPet}
              around={today.around}
              onForce={toForce}
            />
          )
        }
        over={inPet ? view.over : forceOver}
        left={inPet ? view.left : forceLeft}
        right={inPet ? view.right : forceRight}
      />
      {inPet && view.outside}
    </>
  );
}
