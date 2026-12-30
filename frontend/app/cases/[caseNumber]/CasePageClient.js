'use client';

/**
 * A pet's page: the one most people reach first from a link in a group
 * chat, and the one place where everyone helping with the pet meets.
 *
 * It is its Rescue Force's page flown in to the pet (founder, 2026-12-27:
 * "the rescue forces page and the individual pet page have to be
 * integrated into a single thing. It has to be a seamless experience. They
 * have to be like a part of one"). The map is the page, as on the force's
 * page, drawn close on the pet with the ground of its search, and the
 * panels over it are the pet's: which pet, where and when it was last
 * seen, and what to do now (help search, report a sighting, call the
 * owner, share), then what the owner wants a finder to know, how the
 * search stands area by area, "How you can help" (a job, the force's
 * search party and needs for the pet, what anyone can do), what happened,
 * and the flyers. The design is on the canvas "Rescue Force page redesign"
 * in Claude Design, under "New: the force and the pet are one page".
 *
 * `usePetView` is the pet's part of that screen: it reads the pet and
 * returns the panels, the controls over the map and what the map should
 * show. A force's page calls it for the pet the address names
 * (app/rescue-forces/[id]/(tabs)/PetsTab.js), so opening a pet there
 * changes the panels and flies the same map in, with no page loaded. The
 * default export is the same screen for a pet no force has yet, on its own.
 *
 * Under lg the panels are a sheet over the map, built for one hand and half
 * a minute: the name and the buttons first, then the owner's approach line
 * ("If you see Max", the rest one tap away), how the search stands, what
 * happened, the flyers folded. A visitor who is not signed in gets the ways
 * to help at the top and nothing more: the job picker and the force's needs
 * are for people signed in.
 *
 * The owner runs their search from this page (founder, 2026-12-27, of the
 * owner's "Open Tiffany's search": "it takes me to another page ... I
 * should be able to do everything I need to from this as a rescuer, from
 * this page"; he picked the drawing on 2026-12-28 with "Build one page").
 * Their pet's card has the same slide as anyone's, marked "Your pet". Beside
 * it are what Sarama would do next, the plan and the team
 * (./components/OwnerDesk.js, useSearchDesk.js), and everything else the
 * owner's page had is one line each that opens in place: their report, the
 * search area by area, what happened, how people can help. The owner of a
 * report with no search on this page (a found pet's, or a lost pet's with
 * no place on the map) keeps the older page.
 *
 * Nothing here says where a person is (founder, 2026-12-26: "Don't say
 * they are there now FYI unless we are literally tracking its gps"): an
 * area was searched, or someone took it, so long ago.
 *
 * Searching happens here, not on another screen (founder, 2026-12-27: "it
 * still seems to take us to a different page when I try to help for a
 * dog"). The slide names the area to search next and takes it; an area on
 * the map or in the list opens its card in place; taking it, saying it was
 * searched and the debrief follow in the same card
 * (./components/AreaSteps.js, useAreaSearch.js). Someone out on an area
 * can see their own place on the map, from their own browser and for
 * their eyes only (./components/useMyPlace.js). The main action is a slide
 * (app/rescue-forces/[id]/(tabs)/kit.js has the why): teal takes an area,
 * green says it was searched, orange sends a sighting. What an owner did on
 * the search screen alone (sending people to an area first, widening the
 * search, the photo from above) is here since 2026-12-29, folded into the
 * part of the page it belongs to (./components/SearchControls.js).
 *
 * A sighting is sent from here too (founder, 2026-12-27: "Sighting in
 * page"). "I've seen Max" opens a card in the same place: a tap on the
 * map is where, four words are when, and one button sends it
 * (./components/SeenSteps.js, useSighting.js). Where the page has no map
 * to tap (a found pet, a report with no place) the older sheet still
 * leads to the search screen's form.
 *
 * The link preview is built by the server page (page.js). This fetches the
 * public case, which never includes the owner's email, and the force's
 * part (/api/public/missions/[caseNumber]/help, app/lib/petRoom.js).
 * Wording comes from app/lib/caseLabels.js, shared with the Lost & Found
 * board.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ChevronDown, ChevronLeft, ChevronRight, MapPin, Clock, Eye, Phone, Share2, Printer, Building2,
  PawPrint, ExternalLink, MessageCircle, Map as MapIcon, Bell, Users, Footprints, HeartHandshake, Shield, LocateFixed, Image as ImageIcon, HandHeart, MoreHorizontal, Navigation, House, Lightbulb, Satellite,
} from 'lucide-react';

import { Button } from '@/components/ui';
import { SpeciesIcon } from '@/app/components/icons/SpeciesIcons';
import { PET_COLOR } from '@/app/lib/petColors';
import {
  caseStatus, caseTitle, caseDescriptor, casePlace, caseTimeline, caseSize,
  caseDescription, casePhone, known, shortDate, timeAgo, caseBadge, lastSeenDay,
} from '@/app/lib/caseLabels';
import { placeOnly } from '@/app/lib/placeLabel';
import { PIN_ONLY_LABEL, looksLikeCoordinates, isNoPlace } from '@/app/lib/maps/reverseLabel';
import { speciesLabel } from '@/app/lib/species';
import { getBaseUrl } from '@/app/lib/config';
import { RING } from '@/app/lib/searchCircle';
import { distanceMeters } from '@/app/lib/searchGrid';
import { myTrailLine, placeToSearch, searchAsked, searchLabelShort, teamTrailLine } from '@/app/lib/areaSearch';
import { newsSighting } from '@/app/lib/searchDesk';
import { runsOnPetPage, talkAsked } from '@/app/lib/searchHome';
import { sendSlide } from '@/app/lib/sightingWords';
import { FRESH_HOURS } from '@/app/lib/trail';
import JoinForceSheet from '@/app/components/help/JoinForceSheet';
import AskSarama from '@/app/components/AskSarama';
import Stage from '@/app/rescue-forces/[id]/(tabs)/Stage';
import { useForce, petPath, plainClick, takeAsked } from '@/app/rescue-forces/[id]/(tabs)/forceContext';
import { Ghost, Line, Lit, Slide } from '@/app/rescue-forces/[id]/(tabs)/kit';
import '@/app/rescue-forces/[id]/(tabs)/force.css';
// Each from its own file, not through ./components: that index names the heavy parts below, which would come along.
import Activity from './components/Activity';
import OtherPets from './components/OtherPets';
import ShareSheet from './components/ShareSheet';
import SightingSheet from './components/SightingSheet';
import Rail from './components/Rail';
import StickyActions from './components/StickyActions';
import { ageShort, agoWords, areaShort, behaveShort, farShort, lostWords, placeShort, wayFrom } from '@/app/lib/glance';
import { answerOf } from '@/app/lib/lastSeenAnswer';
import { ColorKey, Do, NotThis } from './components/Glance';
import FinderGuide, { IfYouSee } from './components/FinderGuide';
import PhoneTop, { OwnerTop, OWNER_TILE } from './components/PhoneTop';
import { AreaButton, AreaCard, SAID_ID } from './components/AreaSteps';
import { SeenCard, SEEN_SEND_ID } from './components/SeenSteps';
import { Shows, Wider } from './components/SearchControls';
import useAreaSearch from './components/useAreaSearch';
import useMyPlace from './components/useMyPlace';
import useSearchView from './components/useSearchView';
import useSearchDesk from './components/useSearchDesk';
import useSighting from './components/useSighting';

const ForceMap = dynamic(() => import('@/app/rescue-forces/[id]/(tabs)/ForceMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-midnight-100" aria-hidden="true" />,
});

// A force's page carries this file, to open a pet in place. The parts below are the heavy ones and none of them
// is on the pet's first screen, so they are fetched when a pet is open and not with the force's page: the ways
// to help (the job picker and the needs), the owner's tools and what they run their search with, the flyers,
// and the form that marks a pet home.
function HeldForHelp() {
  return <div className="h-44 animate-pulse rounded-2xl bg-midnight-100/70" aria-hidden="true" />;
}
function HeldForOwner() {
  return <div className="h-56 animate-pulse rounded-2xl bg-midnight-100/70" aria-hidden="true" />;
}
const HowToHelp = dynamic(() => import('./components/HowToHelp'), { ssr: false, loading: HeldForHelp });
const OwnerPanel = dynamic(() => import('./components/OwnerPanel'), { ssr: false, loading: HeldForOwner });
const OwnerDesk = dynamic(() => import('./components/OwnerDesk'), { ssr: false, loading: HeldForOwner });
const RecoveryKitPanel = dynamic(() => import('./components/RecoveryKitPanel'), { ssr: false });
const MarkReunitedModal = dynamic(() => import('@/app/mission-control/components/overlays/MarkReunitedModal'), { ssr: false });

const ACTIONS_ID = 'pet-actions';
// How long a page opened from the notice of a word waits for the talk to be read, to bring it onto the screen.
const TALK_WAIT_MS = 15000;
// A found pet's call button on a phone. Its pinned twin waits for this one to leave the screen.
const FOUND_CALL_ID = 'pet-call-finder';
// A lost pet's slide on a phone. The pinned bar leaves its own way to the search out while this is on the screen.
const SEARCH_ID = 'pet-search-button';
// The owner's own report, under its one line: "Change" on the card above opens it.
const REPORT_ID = 'owner-report';
const HOT_SIGHTING_MS = 60 * 60 * 1000;
// A sighting this recent is still news where the search's own word on it is not to hand.
const FRESH_SIGHTING_MS = 6 * HOT_SIGHTING_MS;

const CARD = 'rounded-2xl bg-white shadow-[0_10px_15px_-3px_rgba(15,23,42,0.16),0_4px_6px_-4px_rgba(15,23,42,0.1)]';
const EYEBROW = 'text-[11px] font-bold uppercase leading-[15px] tracking-[0.14em]';
const ICON_BUTTON =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-midnight-100 text-midnight-700 transition hover:bg-midnight-200';
// A button on the pet's dark card that is not the one thing to do: share, the owner's number, the flyers.
const QUIET =
  'rf-ghost is-dark flex h-10 min-h-0 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-[13px] font-bold';
// The same on a phone's white sheet.
const QUIET_LIGHT = 'rf-line flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap border border-midnight-300 px-3 text-[15px]';
// A round white button on the map, as the force's page has them.
const PILL =
  'pointer-events-auto flex h-10 min-h-0 items-center rounded-full bg-white text-sm font-bold text-midnight-900 shadow-[0_2px_8px_rgba(15,23,42,0.25)]';

// The phone's call row: 48px, the number always whole.
const PHONE_CALL =
  'flex min-h-[48px] w-full items-center gap-3 rounded-xl border-2 border-midnight-300 bg-white px-4 text-base font-semibold text-midnight-900';
// The phone's pinned bar: one row, 44px buttons in a 56px bar (StickyActions `compact`). Nothing on it is a yellow
// slab: he called that "clip art" on every page it stood on (2026-12-27), so the bar's wide button is navy, and
// "I've seen" is white with the orange a sighting has on the map.
const BAR_DARK =
  'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-midnight-900 px-3 text-base font-semibold text-white shadow-sm';
// The words of the bar's search button. They name the area to search next ("Go to where Max was seen"), and
// beside the bar's other buttons that is longer than its room: on one line it read "Go to where Max ...". So they
// take two lines inside the same 44px button, and the bar stays one row.
const BAR_WORDS = 'line-clamp-2 min-w-0 whitespace-normal text-left text-sm leading-[1.15] min-[390px]:text-[15px]';
// The bar's two things to do, side by side: the search a little wider, because its words are longer.
const BAR_SEARCH = 'inline-flex h-11 min-w-0 flex-[1.3] items-center justify-center rounded-xl bg-midnight-900 px-2.5 font-semibold text-white shadow-sm';
const BAR_SEEN = 'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-orange-300 bg-white px-2 font-semibold text-midnight-900 shadow-sm';
// "I've seen" as the bar's one wide button, while the slide above it is on the screen.
const BAR_SEEN_WIDE = 'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border-[1.5px] border-orange-300 bg-white px-3 text-base font-bold text-midnight-900 shadow-sm';
const BAR_SMALL = 'line-clamp-2 min-w-0 whitespace-normal text-left text-sm leading-[1.15]';

// The force's part of the page when there is none, or it did not load.
const NO_ROOM = { force: null, member: false, needs: [], done: [], party: null, searchingNow: 0, others: [], search: null };
const EVERY_STATUS = new Set(['lost', 'found', 'home', 'closed']);
const NOWHERE = () => {};

/**
 * Whether the screen matches `query`, kept up to date as a phone turns.
 * Under lg (1024px) the panels are a sheet over the map: the phone's page.
 * From lg up they are columns beside it.
 */
function useMedia(query) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/** "1 area taken. 3 of 5 searched in the last 12 hours.", as the force's page says it. */
function groundWords(search) {
  if (!search?.started || !search.total) return '';
  const taken = search.taken === 1 ? '1 area taken. ' : search.taken > 1 ? `${search.taken} areas taken. ` : 'No area taken. ';
  return `${taken}${search.searched} of ${search.total} searched in the last ${FRESH_HOURS} hours.`;
}

/** "Dana took it 12 minutes ago" to a member of the force, "Taken 12 minutes ago" to anyone else. */
function takenWords(area) {
  const who = Array.isArray(area.who) && area.who.length ? area.who.slice(0, 2).join(' and ') : '';
  return who ? `${who} took it ${timeAgo(area.since)}` : `Taken ${timeAgo(area.since)}`;
}

/* ------------------------------- Page states ------------------------------ */

// The photo's room on a computer. A laptop's window is short, and the card's slide has to be on its first screen
// (2026-12-29: at 660 pixels of height the slide lay under the fold), so there the photo gives up the height.
const PHOTO_ROOM = 'h-[196px] [@media(max-height:800px)]:h-[140px]';

/** While the pet loads: its name and photo where the force's page already has them, and room held for the rest. */
function Skeleton({ brief }) {
  return (
    <div className="flex flex-col gap-3 pt-3 lg:pt-0" aria-busy="true">
      <div className="mx-auto h-1 w-9 shrink-0 rounded-full bg-midnight-300 lg:hidden" aria-hidden="true" />
      <div className="flex flex-col gap-3 rounded-2xl bg-midnight-900 p-4">
        {brief?.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brief.photo} alt="" className={`hidden w-full rounded-xl bg-midnight-800 object-contain lg:block ${PHOTO_ROOM}`} />
        ) : (
          <div className={`hidden animate-pulse rounded-xl bg-midnight-800 lg:block ${PHOTO_ROOM}`} />
        )}
        {brief?.name ? <h1 className="truncate text-[27px] font-bold leading-8 tracking-tight text-white">{brief.name}</h1> : <div className="h-8 w-1/2 animate-pulse rounded-lg bg-midnight-800" />}
        <div className="h-4 w-2/3 animate-pulse rounded bg-midnight-800" />
        <div className="h-[54px] animate-pulse rounded-[14px] bg-midnight-800" />
        <div className="h-11 animate-pulse rounded-xl bg-midnight-800" />
      </div>
      <p className="sr-only">Loading</p>
    </div>
  );
}

function Problem({ title, body, children }) {
  return (
    <div className={`${CARD} mt-3 px-6 py-10 text-center ring-1 ring-midnight-200 lg:mt-0`}>
      <PawPrint size={36} className="mx-auto text-midnight-300" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-semibold text-midnight-900">{title}</h1>
      <p className="mt-2 text-midnight-500">{body}</p>
      <div className="mt-6 flex flex-col items-center gap-3">{children}</div>
    </div>
  );
}

/* --------------------------------- Pieces --------------------------------- */

/**
 * The photo on the pet's card, with LOST or FOUND stamped on it; a tap opens it full size. `short`: the card of
 * someone running the search, where the slide and their team need the room. `chip`: whose page it is ("Your pet").
 */
function Photo({ c, alt, statusKey, short = false, chip = '' }) {
  const [failed, setFailed] = useState(false);
  const src = c.petPhotoUrl;
  const stamp = statusKey === 'lost' ? 'LOST' : statusKey === 'found' ? 'FOUND' : statusKey === 'home' ? 'HOME' : '';
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-xl bg-midnight-800 ${short ? 'h-[132px]' : PHOTO_ROOM}`}>
      {src && !failed ? (
        <a href={src} target="_blank" rel="noopener noreferrer" aria-label="Open the full-size photo" className="relative block h-full w-full">
          {/* The whole photo, in the middle of its room (founder, 2026-12-29: "the photo is not centeerd"). A
              photo cut to fill the room lost a dog's head on the live page. What the photo leaves of the room
              is the same photo, out of focus. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            fetchPriority="high"
            onError={() => setFailed(true)}
            className="relative h-full w-full object-contain"
          />
        </a>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-midnight-400">
          <SpeciesIcon species={String(c.petSpecies || '').toUpperCase()} size={56} />
          <span className="text-sm">No photo yet</span>
        </div>
      )}
      {stamp && (
        <span
          className="pointer-events-none absolute left-2 top-2 -rotate-2 rounded px-2 py-0.5 font-mono text-xs font-extrabold leading-4 tracking-[0.2em] text-white"
          style={{ background: PET_COLOR[statusKey] || PET_COLOR.closed }}
        >
          {stamp}
        </span>
      )}
      {chip && <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-midnight-900/85 px-2.5 py-0.5 text-xs font-bold leading-[18px] text-white">{chip}</span>}
    </div>
  );
}

/** How long the pet has been lost and when and where it was last seen, in words that need no key. */
function PetFigures({ when, seen, dark = false }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <p className={`text-[17px] font-bold leading-6 ${dark ? 'text-white' : 'text-midnight-900'}`}>{when}</p>
      {seen && (
        <>
          <p className={`text-[17px] font-bold leading-6 ${dark ? 'text-orange-300' : 'text-orange-700'}`}>Seen {seen.when}</p>
          {seen.where && <p className={`truncate text-[15px] font-medium leading-5 ${dark ? 'text-midnight-200' : 'text-midnight-700'}`}>{seen.where}</p>}
        </>
      )}
    </div>
  );
}

/**
 * Who is lost, at the top of the search's card: the photo in its own shape, the name, how long, and the newest
 * sighting. The photo stands beside the words, because across the card a tall phone photo was a strip with a
 * small dog in the middle of it (founder, 2026-12-29: "the photo is not centeerd"). It is cut only past a shape
 * a card has no room for, and then from its foot, so a head is never lost.
 */
function PetHead({ c, title, alt, kind, when, seen }) {
  const [shape, setShape] = useState(0.82);
  const [failed, setFailed] = useState(false);
  const src = failed ? '' : c.petPhotoUrl;
  const fit = Math.min(1.33, Math.max(0.82, shape));
  return (
    <div className="flex items-center gap-4">
      {src ? (
        <a href={src} target="_blank" rel="noopener noreferrer" aria-label="Open the full-size photo" className="relative block shrink-0 overflow-hidden rounded-2xl bg-midnight-800" style={fit < 1 ? { width: Math.round(120 * fit), height: 120 } : { width: 120, height: Math.round(120 / fit) }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            fetchPriority="high"
            ref={(el) => el?.complete && el.naturalWidth > 0 && Math.abs(el.naturalWidth / el.naturalHeight - shape) > 0.01 && setShape(el.naturalWidth / el.naturalHeight)}
            onLoad={(e) => setShape(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover object-[50%_25%]"
          />
        </a>
      ) : (
        <span className="flex h-[96px] w-[96px] shrink-0 items-center justify-center rounded-2xl bg-midnight-800 text-midnight-400">
          <SpeciesIcon species={String(c.petSpecies || '').toUpperCase()} size={44} />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-[15px] font-extrabold uppercase leading-5 tracking-[0.08em] text-red-300">{kind}</p>
        <h1 className="min-w-0 break-words text-[30px] font-bold leading-[34px] tracking-tight text-white">{title}</h1>
        <PetFigures when={when} seen={seen} dark />
      </div>
    </div>
  );
}

/**
 * One line of the page that opens in place: what someone running a search has, and does not need in front of
 * them until they ask (founder, 2026-12-27: "a cluttered design is a poor design ... I don't want to necessarily
 * remove features"). Nothing is taken off the page: it is folded.
 */
function Fold({ id = undefined, label, note = '', children }) {
  return (
    <details id={id} className="group shrink-0 scroll-mt-20 rounded-2xl bg-white ring-1 ring-midnight-200">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold leading-5 text-midnight-900">{label}</span>
          {note && <span className="block truncate text-[12.5px] font-medium leading-[17px] text-midnight-500">{note}</span>}
        </span>
        <ChevronDown className="h-[18px] w-[18px] shrink-0 text-midnight-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-2 pb-2">{children}</div>
    </details>
  );
}

/**
 * What someone who sees the pet is told, for its owner to check: their own words on how to be with it, a
 * medical need if they gave one, and the number people are given, in digits. "Change" opens their report, where
 * each of them is set. Nothing here is the site's advice.
 */
function OwnerSees({ name, guide, phone, onChange }) {
  return (
    <section aria-label={`If someone sees ${name}`} className="shrink-0 rounded-2xl bg-white p-4 ring-1 ring-midnight-200">
      <div className="flex items-start justify-between gap-3">
        <h2 className={`${EYEBROW} pt-1 text-midnight-600`}>If someone sees {name}</h2>
        <button type="button" onClick={onChange} className="inline-flex h-9 min-h-0 min-w-0 shrink-0 items-center rounded-lg border border-midnight-300 px-3 text-[13px] font-bold text-midnight-800 hover:border-midnight-500">
          Change
        </button>
      </div>
      {guide?.approach ? (
        <p className="mt-1 break-words text-[15px] font-bold leading-[21px] text-midnight-900">{guide.approach}</p>
      ) : (
        <p className="mt-1 text-[15px] font-medium leading-[21px] text-midnight-700">You have not said yet how to be with {name}. What you put is what people who see {name} read.</p>
      )}
      {guide?.health && <p className="mt-1 break-words text-[13px] font-semibold leading-[19px] text-red-700">{guide.health}</p>}
      <p className="mt-2 text-[13px] font-medium leading-[19px] text-midnight-700">
        {phone ? (
          <>
            People call you on <span className="whitespace-nowrap font-bold tabular-nums text-midnight-900">{phone.display}</span>
          </>
        ) : (
          'No phone number is on the page for people to call.'
        )}
      </p>
    </section>
  );
}

function HotSighting({ s }) {
  // A sighting sent with only a pin has no street: it reads "Seen 5 minutes ago", never "near Marked on the map".
  const where = isNoPlace(s.address) ? '' : s.address.split(',')[0].trim().replace(/^near\s+/i, '');
  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl bg-flash-50 p-4 ring-1 ring-flash-300">
      <span className="relative mt-1.5 flex h-3 w-3 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-flash-400 opacity-75" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-flash-500" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-midnight-900">
          Seen {timeAgo(s.sightedAt)}{where ? ` near ${where}` : ''}
        </p>
        {s.description && <p className="mt-0.5 break-words text-midnight-600">{s.description}</p>}
      </div>
    </div>
  );
}

/**
 * How the search stands, area by area: each side of the search with when it
 * was last searched, or that someone has taken it and when. The count is of
 * areas anyone can check; the green is shading and no number is made of it.
 */
function SearchCard({ search, name, onPick = null, trail = null, bare = false }) {
  // The game: the reader's own paw prints and rank on this search, and the team's (app/lib/trail.js). The search
  // screen showed them; they came onto the pet's page with the search. Nothing before the first print.
  const mine = myTrailLine(trail, name);
  const team = teamTrailLine(trail);
  const game = (mine || team) && (
    <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-200" aria-label="Paw prints on this search">
      <PawPrint className="mt-0.5 h-[18px] w-[18px] shrink-0 text-emerald-700" aria-hidden="true" />
      <div className="min-w-0">
        {mine && <p className="text-sm font-bold leading-5 text-midnight-900">{mine}</p>}
        {team && <p className="text-[13px] font-medium leading-[19px] text-midnight-600">{team}</p>}
      </div>
    </div>
  );
  // The search's own areas in an order someone can find their way in: the middle, then the sides round from
  // north, then the outer areas the same way.
  const own = (search?.areas || [])
    .filter((a) => a.ring !== RING.SEEN)
    .sort((x, y) => x.ring - y.ring || ((x.a + 45) % 360) - ((y.a + 45) % 360));
  // `bare`: under a line of the page that already names it and says the count (the page of someone running the
  // search): the areas alone, with no heading and no frame of their own.
  const frame = bare ? 'px-2 pb-1' : 'rounded-2xl bg-white p-4 ring-1 ring-midnight-200';
  if (!search?.started || own.length === 0) {
    return (
      <section aria-label={`The search for ${name}`} className={frame}>
        {!bare && <h2 className="text-[17px] font-bold leading-6 tracking-tight text-midnight-900">The search for {name}</h2>}
        <p className={`${bare ? '' : 'mt-1'} text-sm leading-5 text-midnight-600`}>Nobody has searched for {name} on the site yet. The first search sets out the areas.</p>
      </section>
    );
  }
  const around = 2 * Math.PI * 26;
  const part = Math.min(1, search.searched / own.length) * around;
  return (
    <section aria-label={`The search for ${name}`} className={frame}>
      <div className={bare ? 'hidden' : 'flex items-center gap-3.5'}>
        <svg width="60" height="60" viewBox="0 0 64 64" className="shrink-0" role="img" aria-label={`${search.searched} of ${own.length} areas`}>
          <circle cx="32" cy="32" r="26" fill="none" stroke="#e2e8f0" strokeWidth="8" />
          {search.searched > 0 && <circle cx="32" cy="32" r="26" fill="none" stroke="#059669" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${part.toFixed(1)} ${around.toFixed(1)}`} transform="rotate(-90 32 32)" />}
          <text x="32" y="38" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f172a">
            {search.searched}
          </text>
        </svg>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold leading-6 tracking-tight text-midnight-900">The search for {name}</h2>
          <p className="text-[13px] font-medium leading-[19px] text-midnight-600">
            {search.searched} of {own.length} areas searched in the last {FRESH_HOURS} hours.{search.taken > 0 ? ` ${search.taken} taken.` : ''}
          </p>
        </div>
      </div>
      {game}
      <ul className={bare ? '' : 'mt-2.5 border-t border-midnight-200 pt-1.5'}>
        {own.map((area) => {
          const state = area.taken ? takenWords(area) : area.searchedAt ? `${area.strength > 0 ? 'Searched' : 'Last searched'} ${timeAgo(area.searchedAt)}` : 'Not searched yet';
          const row = (
            <>
              {area.taken ? (
                <span className="h-3 w-3 shrink-0 rounded-full border-2 border-dashed border-teal-700" aria-hidden="true" />
              ) : area.strength > 0 ? (
                <span className="h-3 w-3 shrink-0 rounded-full bg-emerald-600" style={{ opacity: 0.35 + 0.65 * area.strength }} aria-hidden="true" />
              ) : (
                <span className="h-3 w-3 shrink-0 rounded-full border-[1.5px] border-midnight-300" aria-hidden="true" />
              )}
              <span className="sr-only">
                {area.name}: {state}
              </span>
              <span aria-hidden="true" className="min-w-0 flex-1 truncate text-[15px] font-bold leading-5 text-midnight-900">{bare ? areaShort(area) : area.name}</span>
              <span aria-hidden="true" title={state} className={`shrink-0 text-[14px] font-bold leading-[19px] tabular-nums ${area.taken ? 'text-teal-700' : area.strength > 0 ? 'text-emerald-700' : 'text-midnight-500'}`}>{bare ? (area.taken ? ageShort(area.since) : ageShort(area.searchedAt) || 'New') : state}</span>
            </>
          );
          return (
            <li key={area.key}>
              {onPick ? (
                // A row opens its area's card, as the area on the map does.
                <button type="button" onClick={() => onPick(area.key)} className="-mx-1.5 flex min-h-[36px] w-[calc(100%+12px)] min-w-0 items-center gap-2.5 rounded-lg px-1.5 text-left transition hover:bg-midnight-100">
                  {row}
                  <ChevronRight className="h-4 w-4 shrink-0 text-midnight-400" aria-hidden="true" />
                </button>
              ) : (
                <div className="flex min-h-[30px] items-center gap-2.5">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A pet in a row of faces: the force's other pets, each opening in place. */
function Face({ pet, className }) {
  const [failed, setFailed] = useState(false);
  const img = useRef(null);
  // A photo that failed to load before the page woke up never fires its error: look once.
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth === 0) setFailed(true);
  }, []);
  if (!pet.photo || failed) {
    return (
      <span className={`${className} flex items-center justify-center bg-midnight-100 text-midnight-400`} style={{ borderColor: PET_COLOR[pet.status] || PET_COLOR.closed }} aria-hidden="true">
        <SpeciesIcon species={String(pet.species || '').toUpperCase()} size={18} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={img} src={pet.photo} alt="" onError={() => setFailed(true)} className={`${className} bg-midnight-100 object-cover`} style={{ borderColor: PET_COLOR[pet.status] || PET_COLOR.closed }} />;
}

/* ---------------------------------- Page ---------------------------------- */

/**
 * The pet's part of the stage, for the pet `caseRef` names (a case number,
 * or a case id from an older link), or nothing while `caseRef` is null.
 * `deck`: the force's pets in the order its page goes through them, for
 * "2 of 5" and the step to the next one. `ground`: the ground of the
 * force's searches as its page drew it, to show at once.
 *
 * Returns what a stage needs: `left` and `right` (the panels), `over` (the
 * controls on the map), `outside` (sheets and the pinned bar), `map` (the
 * pet for ForceMap), `pin` and `search` (for a stage with no force's data),
 * `title` and `scene`.
 */
export function usePetView(caseRef, { deck = null, ground = null } = {}) {
  const caseNumber = caseRef || '';
  const around = useForce();
  const router = useRouter();
  const { status: authStatus } = useSession();
  const narrow = useMedia('(max-width: 1023.98px)');

  const [got, setGot] = useState({ ref: null, c: null });
  const [state, setState] = useState('loading'); // loading | ready | missing | busy | failed
  const [attempt, setAttempt] = useState(0);
  const [roomOf, setRoomOf] = useState({ ref: null, room: null }); // the force's part; null until it loads
  const [sheet, setSheet] = useState(null); // 'share' | 'sighting' | 'home' | 'join'
  const [kitReady, setKitReady] = useState(false);
  // Which part of the page is open beside the search (./components/Rail.js): none, until it is asked for.
  const [tab, setTab] = useState('');
  // Where the second thing to do stands on the card of whoever runs the search: OwnerDesk.js, which knows it, draws it there.
  const [stepSlot, setStepSlot] = useState(null);
  const [savingHome, setSavingHome] = useState(false);
  const [homeError, setHomeError] = useState(null);
  const afterJoin = useRef(null);

  // What was read is for one pet: a step to the next pet starts clean.
  const c = caseNumber && got.ref === caseNumber ? got.c : null;
  const room = caseNumber && roomOf.ref === caseNumber ? roomOf.room : null;
  const ready = Boolean(c) && state === 'ready';

  useEffect(() => {
    if (!caseNumber) return undefined;
    let cancelled = false;
    setState('loading');
    setSheet(null);
    setTab('');
    setKitReady(false);
    (async () => {
      try {
        const res = await fetch(`/api/public/missions/${encodeURIComponent(caseNumber)}`);
        if (cancelled) return;
        if (res.status === 404) return setState('missing');
        if (res.status === 429) return setState('busy');
        if (!res.ok) return setState('failed');
        const data = await res.json();
        if (cancelled) return;
        setGot({ ref: caseNumber, c: data });
        setState('ready');
      } catch {
        if (!cancelled) setState('failed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [caseNumber, attempt]);

  // The pet again, without the page going back to its skeleton: after a sighting is sent from here, so that it
  // is on the map and in the list at once.
  const refreshPet = useCallback(async () => {
    if (!caseNumber) return;
    try {
      const res = await fetch(`/api/public/missions/${encodeURIComponent(caseNumber)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setGot((g) => (g.ref === caseNumber ? { ref: caseNumber, c: data } : g));
    } catch {
      /* the page keeps what it has */
    }
  }, [caseNumber]);

  // The force looking for the pet, its needs for the pet, the ground of the
  // search and the rest (app/lib/petRoom.js). Again when the viewer signs
  // in, and after they act.
  const loadRoom = useCallback(async () => {
    if (!caseNumber) return;
    try {
      const res = await fetch(`/api/public/missions/${encodeURIComponent(caseNumber)}/help`, { cache: 'no-store' });
      const next = res.ok ? await res.json() : NO_ROOM;
      setRoomOf({ ref: caseNumber, room: next });
    } catch {
      setRoomOf((r) => (r.ref === caseNumber && r.room ? r : { ref: caseNumber, room: NO_ROOM }));
    }
  }, [caseNumber]);

  useEffect(() => {
    if (caseNumber && authStatus !== 'loading') loadRoom();
  }, [caseNumber, authStatus, attempt, loadRoom]);

  const retry = () => {
    setState('loading');
    setAttempt((n) => n + 1);
  };
  const closeSheet = useCallback(() => setSheet(null), []);
  const onKitChange = useCallback((empty) => setKitReady(!empty), []);
  // The pet whose map is shown as the photo from above, if one is.
  const [aerial, setAerial] = useState(null);

  /* --------------------------- Searching, on this page --------------------------- */

  // For a pet still lost, with a place on the map (app/lib/searchHome.js: the links sent about a search ask the same
  // rule where to land). Its owner searches here like anyone: until 2026-12-28 the owner
  // was left out, and their page had a link to the search screen instead (founder, of that link: "it takes me
  // to another page ... I should be able to do everything I need to from this as a rescuer, from this page").
  const canSearch = ready && runsOnPetPage(c);
  // The person looking runs this search: its owner, by their account or by the owner's key (the page's data says
  // which, by the rule the search uses: app/lib/ownerKey.js).
  const ownSearch = canSearch && c.viewerIsOwner === true;
  const groundStarted = canSearch && Boolean((room?.search || ground?.searches?.find((s) => s.caseId === c.id))?.started);
  const flow = useAreaSearch({
    caseId: canSearch ? c.id : null,
    caseNumber: canSearch ? c.missionNumber || caseNumber : '',
    on: canSearch,
    // A search that has its areas is read at once, to name the one to search next. One nobody has opened is
    // set out only when someone asks to search it: a visitor or a crawler starts nothing. Its owner opening
    // their own pet's page is that someone. This page is where they run the search, as the search screen was.
    started: ownSearch || groundStarted,
    signedIn: authStatus === 'authenticated',
    onChanged: loadRoom,
  });
  // Their own place on the map, while they are out on an area and only then.
  const myPlace = useMyPlace(flow.step === 'taken');
  // Out on an area, the search has the whole screen: the map, the area, their own place and their controls. It
  // is an address of its own, /cases/<caseNumber>/search, listed with the takeovers in app/lib/navChrome.js, so
  // the bars step aside by the one rule they already follow (./components/useSearchView.js has his words and the
  // rules). The address holds only for someone out on an area. Until the page knows (the pet, then the search's
  // own board) the screen waits in the view; after that anyone else is on the pet's page.
  const viewKnown = state !== 'loading' && (!canSearch || (room !== null && !flow.reading));
  const searchView = useSearchView({ ready: flow.ready, step: flow.step, known: viewKnown });
  const { atView, out } = searchView;
  const enterView = searchView.enter;
  const leaveView = searchView.leave;
  const screen = searchView.on;
  // The flyers are a part of the page, not of the view: asked for there, the page comes back opened on them.
  const leaveToPart = searchView.leaveTo;
  const toKit = useCallback(() => leaveToPart('share-kit'), [leaveToPart]);
  const openArea = flow.open;
  const reloadFlow = flow.reload;
  const flowReady = flow.ready;
  const flowHas = flow.has;
  const caseId = c?.id || null;
  // A search its owner opens for the first time is set out by that read. The page then reads its ground again,
  // once, so the map draws the areas the slide names.
  const roomRead = Boolean(room);
  useEffect(() => {
    if (ownSearch && flowReady && flowHas && roomRead && !groundStarted) loadRoom();
  }, [ownSearch, flowReady, flowHas, roomRead, groundStarted, loadRoom]);

  /* --------------------------- Running the search, on this page --------------------------- */

  // What its owner runs it with: the plan for the animal, the words between them and the team, and asking a
  // person to search an area (./components/useSearchDesk.js). Every route decides for itself who is asking.
  const desk = useSearchDesk({ caseId: ownSearch ? c.id : null, caseNumber: ownSearch ? c.missionNumber || caseNumber : '', on: ownSearch, reloadBoard: reloadFlow, onTold: refreshPet, onGround: loadRoom });
  // The sighting that leads their page while it is news to them: the search screen's own rule (app/lib/searchDesk.js).
  const deskNews = ownSearch ? newsSighting(desk.seen?.sightings || [], Date.now()) : null;

  /* ---------------------------- A sighting, on this page ---------------------------- */

  // "I've seen Max" for the same pets as the search: a lost pet with a place on the map. Not for its owner: the
  // route a sighting goes to tells the owner about it, so their own would be sent to themself. Where the page
  // has no map to tap, the older sheet still leads to the search screen's form.
  const canSee = canSearch && !ownSearch;
  const afterSighting = useCallback(() => {
    refreshPet();
    loadRoom();
    // The search has a new circle round the sighting. A search nobody has opened is not set out by this.
    if (flowReady) reloadFlow();
  }, [refreshPet, loadRoom, flowReady, reloadFlow]);
  const seeing = useSighting({ caseId: canSee ? c.id : null, caseNumber: canSee ? c.missionNumber || caseNumber : '', on: canSee, onSent: afterSighting });
  const startSeeing = seeing.start;
  const openSeen = useCallback(() => (canSee ? startSeeing() : setSheet('sighting')), [canSee, startSeeing]);
  // The homepage's "I've seen Linda" buttons, and "I've seen" on a Rescue Force's page, come here with ?seen=1:
  // the sighting opens as soon as the report has loaded, if it is still open. Once for each time the pet is
  // opened: the page reads the pet again after a sighting is sent, and that must not open the form again.
  const seenAsked = useRef(null);
  useEffect(() => {
    if (!ready) {
      seenAsked.current = null;
      return;
    }
    if (seenAsked.current === caseId) return;
    seenAsked.current = caseId;
    if (new URLSearchParams(window.location.search).get('seen') !== '1') return;
    const key = caseStatus(c).key;
    if (key === 'lost' && canSee) startSeeing();
    else if (key === 'lost' || key === 'found') setSheet('sighting');
  }, [ready, c, caseId, canSee, startSeeing]);
  // Which card is in front of the person: a sighting's, or a step of the search.
  const shownStep = seeing.open ? (seeing.sent ? 'sent' : 'seen') : flow.step;
  // The force's page, and a link someone was sent, open the search here: ?search=1 is the area to search
  // next, ?search=<key> that area. The slide on the force's page goes one step on: it was slid there, so the
  // area is taken here, after what the search asks of everyone. That it was slid is kept in memory and never in
  // the address (forceContext.js, takeAsked), so a link that is copied and opened later only opens the card.
  const goArea = useRef(flow.go);
  goArea.current = flow.go;
  useEffect(() => {
    if (!canSearch) return;
    const asked = searchAsked(window.location.search);
    if (!asked) return;
    if (asked.key && takeAsked(caseNumber)) goArea.current(asked.key, { unwarned: true });
    else openArea(asked.key);
  }, [canSearch, caseId, caseNumber, openArea]);
  // The notice of a word comes here with ?talk=1 (app/lib/searchHome.js): what was written is brought in front of
  // its reader, where on a phone it is otherwise a scroll below the first screen. Once for each time the pet is
  // opened, like ?seen=1 above: the page keeps reading the talk, and a word that arrives later must not move the
  // page under someone's thumb. Whoever runs the search has the talk in their team (OwnerDesk.js, `talk`).
  const [talk, setTalk] = useState(false);
  const talkRead = useRef(null);
  useEffect(() => {
    if (!ready) {
      talkRead.current = null;
      return;
    }
    if (talkRead.current === caseId) return;
    talkRead.current = caseId;
    setTalk(canSearch && talkAsked(window.location.search));
  }, [ready, caseId, canSearch]);
  const written = flow.words.length > 0;
  useEffect(() => {
    if (!talk || ownSearch || !written) return;
    setTalk(false);
    document.getElementById(SAID_ID)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [talk, ownSearch, written]);
  // It is done as the page opens or not at all: with nothing written to read yet, a word that comes minutes later
  // is new, and is not what the link was about.
  useEffect(() => {
    if (!talk) return undefined;
    const late = setTimeout(() => setTalk(false), TALK_WAIT_MS);
    return () => clearTimeout(late);
  }, [talk]);
  // A step of the search is shown where the person is looking: the top of the sheet on a phone, the pet's
  // card on a computer.
  const stepWas = useRef('look');
  useEffect(() => {
    const was = stepWas.current;
    stepWas.current = shownStep;
    if (was === shownStep || shownStep === 'look') return;
    if (window.matchMedia('(max-width: 1023.98px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
    else document.getElementById(ACTIONS_ID)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [shownStep]);

  // Someone who is not in the force taps a need: they join first, then
  // what they tapped goes through.
  const openJoin = useCallback((then) => {
    afterJoin.current = then || null;
    setSheet('join');
  }, []);
  const refreshForce = around ? router.refresh : null;
  const onJoined = useCallback(async () => {
    setSheet(null);
    await loadRoom();
    const then = afterJoin.current;
    afterJoin.current = null;
    if (then) then();
    // The force's page around the pet reads who is a member on the server.
    if (refreshForce) refreshForce();
  }, [loadRoom, refreshForce]);

  /* ------------------------- Around the pet: its force ------------------------- */

  // Where the pet stands among the force's pets, and the steps to the ones beside it.
  const live = deck || [];
  const at = caseNumber ? live.findIndex((p) => p.caseNumber === caseNumber) : -1;
  const brief = around && caseNumber ? around.pets.find((p) => p.caseNumber === caseNumber) || null : null;
  const count = at >= 0 && live.length > 1 ? `${at + 1} of ${live.length}` : '';
  const openPet = around ? around.pet.open : null;
  const step = (by) => () => openPet && live.length > 1 && openPet(live[(at + by + live.length) % live.length].caseNumber);
  const back = around ? around.pet.close : null;
  // An address a browser can open in a new tab, and a plain click that stays on the page.
  const inPlace = (target) => (e) => {
    if (openPet && plainClick(e)) {
      e.preventDefault();
      openPet(target);
    }
  };
  const backInPlace = (e) => {
    if (back && plainClick(e)) {
      e.preventDefault();
      back();
    }
  };

  // The pills on the map of a sheet (under lg), and on a computer the way back out with the force's other pets.
  const rest = around ? live.filter((p) => p.caseNumber !== caseNumber) : [];
  const overFor = ({ share: onShare = null, backHref = '/lost-and-found', backLabel = 'Lost & Found', locate = null } = {}) => (
    <>
      {locate && (
        // Someone out on an area: their own place, when they ask for it. It is on their screen and nowhere else.
        <button
          type="button"
          onClick={locate.start}
          aria-label="Show where I am on the map"
          aria-pressed={locate.shown}
          title="Show where I am"
          className={`${PILL} absolute right-2.5 top-[60px] z-[1000] w-10 justify-center lg:right-4 lg:top-4 xl:right-[372px] ${locate.shown ? '!bg-blue-600 !text-white' : ''}`}
        >
          <LocateFixed className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      )}
      {around ? (
        <Link href={`/rescue-forces/${around.force.id}`} prefetch={false} onClick={backInPlace} className={`${PILL} absolute left-2.5 top-2.5 z-[1000] max-w-[calc(100%-70px)] gap-0.5 pl-2 pr-3.5 lg:left-[416px] lg:top-4 lg:max-w-[280px]`}>
          <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="truncate">{around.force.name}</span>
        </Link>
      ) : (
        <Link href={backHref} className={`${PILL} absolute left-2.5 top-2.5 z-[1000] gap-0.5 pl-2 pr-3.5 lg:left-[416px] lg:top-4`}>
          <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          {backLabel}
        </Link>
      )}
      {onShare && (
        <button type="button" onClick={onShare} aria-label="Share" className={`${PILL} absolute right-2.5 top-2.5 z-[1000] w-10 justify-center lg:hidden`}>
          <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      )}
      {around && count && (
        <div className={`${PILL} absolute bottom-7 right-2.5 z-[1000] px-1 lg:hidden`}>
          <button type="button" onClick={step(-1)} aria-label="The pet before" className="flex h-8 min-h-0 w-8 min-w-0 items-center justify-center rounded-full">
            <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <span className="min-w-[44px] whitespace-nowrap text-center text-[13px] font-bold tabular-nums text-midnight-600">{count}</span>
          <button type="button" onClick={step(1)} aria-label="The next pet" className="flex h-8 min-h-0 w-8 min-w-0 items-center justify-center rounded-full">
            <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      )}
      {/* The way back out is the force's name above the map; here are its other pets. */}
      {around && rest.length > 0 && (
        <div className="pointer-events-none absolute bottom-4 left-[416px] right-4 z-[1000] hidden justify-center lg:flex xl:right-[372px]">
          <div className={`${CARD} pointer-events-auto flex items-center gap-3 !rounded-full py-1.5 pl-1.5 pr-4`}>
            {rest.length > 0 && (
              <>
                <span className="flex">
                  {rest.slice(0, 4).map((p, i) => (
                    <Link key={p.id} href={petPath(p.caseNumber)} prefetch={false} onClick={inPlace(p.caseNumber)} aria-label={`Open ${p.name}`} title={p.name} className={`block h-10 min-h-0 w-10 min-w-0 rounded-full ${i ? '-ml-2' : ''}`}>
                      <Face pet={p} className="h-10 w-10 rounded-full border-[3px]" />
                    </Link>
                  ))}
                </span>
                <span className="whitespace-nowrap text-sm font-bold leading-5 text-midnight-900">Other pets</span>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );

  const scene = `pet-${caseNumber}`;
  // Where the map goes while the pet loads: the force's page already knows where it is.
  const briefMap = brief && brief.lat != null ? { id: brief.id, lat: brief.lat, lng: brief.lng, near: brief.status === 'lost' || brief.status === 'found', sightings: [] } : null;
  const waiting = { on: Boolean(caseNumber), scene, title: brief?.name || '', map: briefMap, pin: null, search: null, right: null, outside: null, noPlace: false, problem: false };

  if (!caseNumber) return { ...waiting, on: false, left: null, over: null };
  // The search view's two parts. The way out (app/lib/navChrome.js: a takeover always carries one) is on the map
  // from the view's first moment, and names where it goes. The card is the one thing over the map: at its foot
  // on a phone, in its corner on a computer.
  const viewOut = (name) => (
    <button type="button" onClick={leaveView} className={`${PILL} absolute left-2.5 top-[max(10px,env(safe-area-inset-top))] z-[1000] max-w-[calc(100%-70px)] gap-0.5 pl-2 pr-3.5 lg:left-[416px] lg:top-4`}>
      <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="truncate">{name || 'The pet'}&apos;s page</span>
    </button>
  );
  const viewCard = (inside) => (
    <div className="flex flex-col gap-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2 lg:rounded-2xl lg:bg-midnight-900 lg:p-4 lg:shadow-[0_10px_15px_-3px_rgba(15,23,42,0.25)]">
      <div className="mx-auto h-1 w-9 shrink-0 rounded-full bg-midnight-300 lg:hidden" aria-hidden="true" />
      {inside}
    </div>
  );
  // The page does not know yet whether this person has an area: the pet, then the search's own board.
  const viewWaits = (
    <p role="status" className="text-[15px] font-medium leading-[21px] text-midnight-600 lg:text-midnight-300">
      Reading the areas of this search.
    </p>
  );
  if (state === 'loading' || (state === 'ready' && !c)) {
    if (atView) return { ...waiting, scene: `${scene}-search`, screen: true, left: viewCard(viewWaits), over: viewOut(brief?.name || '') };
    return { ...waiting, left: <Skeleton brief={brief} />, over: overFor() };
  }
  if (state === 'missing') {
    return {
      ...waiting,
      problem: true,
      over: overFor(),
      left: (
        <Problem title="We couldn't find this pet" body="The report may have been removed, or the link is missing part of its address.">
          <Button href="/lost-and-found">Browse Lost &amp; Found</Button>
        </Problem>
      ),
    };
  }
  if (state !== 'ready' || !c) {
    return {
      ...waiting,
      problem: true,
      over: overFor(),
      left: (
        <Problem
          title="This page didn't load"
          body={state === 'busy' ? 'Too many requests from your network. Wait a minute, then try again.' : 'Check your connection, then try again.'}
        >
          <Button onClick={retry}>Try again</Button>
          <Link href="/lost-and-found" className="inline-flex items-center text-sm font-medium text-midnight-600 hover:text-midnight-900">
            Browse Lost &amp; Found
          </Link>
        </Problem>
      ),
    };
  }

  /* ----------------------------- What the page says ---------------------------- */

  const status = caseStatus(c);
  const open = status.key === 'lost' || status.key === 'found';
  const isFound = status.key === 'found';
  const title = caseTitle(c);
  const species = speciesLabel(c.petSpecies).toLowerCase();
  const petName = c.reportType === 'FOUND' ? '' : known(c.petName);
  const name = petName || `this ${species}`;
  const Name = petName || `This ${species}`;
  const descriptor = [caseDescriptor(c), caseSize(c)].filter(Boolean).join(' · ');
  const description = caseDescription(c);
  const place = casePlace(c);
  const pinOnly = place === PIN_ONLY_LABEL;
  const sightings = c.sightings || [];
  const updates = c.updates || [];
  const phone = casePhone(c);
  const contactName = c.contact?.name && c.contact.name !== 'The owner' ? c.contact.name : '';
  const signedIn = authStatus === 'authenticated';
  // The page's data says whether the person asking is the owner, by the rule Mission Control uses: the account
  // the report was filed to, or the owner's key to this one search, which the browser that sent a report made
  // without an account keeps (app/lib/ownerKey.js). So a guest owner has their tools here too, without signing
  // in. The owner's account id is not sent to the page.
  const isOwner = c.viewerIsOwner === true;
  const lat = Number(c.lastSeenLatitude);
  const lng = Number(c.lastSeenLongitude);
  const hasCoords = c.lastSeenLatitude != null && c.lastSeenLongitude != null && Number.isFinite(lat) && Number.isFinite(lng);
  const caseRefNumber = c.missionNumber || caseNumber;

  const seenWord = isFound ? 'Found' : 'Last seen';
  const whereText = !pinOnly
    ? `${seenWord} near ${place}`
    : hasCoords
      ? `${seenWord} at the spot pinned on the map`
      : `${seenWord}: no location given`;
  const since = shortDate(c.lastSeenAt || c.createdAt, Date.now(), c.timeZone || undefined);
  const whenText =
    status.key === 'lost' ? `${caseTimeline(c)}, since ${since}` : isFound ? `${caseTimeline(c)}, on ${since}` : caseTimeline(c);
  const facts = [
    { icon: MapPin, text: whereText },
    { icon: Clock, text: whenText },
    open && sightings.length > 0 && {
      icon: Eye,
      text: `${sightings.length} ${sightings.length === 1 ? 'sighting' : 'sightings'} reported`,
    },
  ].filter(Boolean);

  const postedBy = contactName ? `Posted by ${contactName}, ${isFound ? `who found ${petName ? petName : `this ${species}`}` : 'the owner'}` : '';

  const backHref = isFound ? '/lost-and-found?tab=found' : status.key === 'home' ? '/lost-and-found?tab=reunited' : '/lost-and-found';
  const hot = open && sightings[0] && Date.now() - new Date(sightings[0].sightedAt).getTime() <= HOT_SIGHTING_MS ? sightings[0] : null;

  // The force looking for the pet, and the ground of its search: from the pet's own data once that is in, and
  // until then from the force's page, which drew the same search a moment ago.
  const force = room?.force || null;
  const member = Boolean(room?.member);
  const search = status.key === 'lost' ? room?.search || ground?.searches?.find((s) => s.caseId === c.id) || null : null;

  // The newest sighting, one line. While the search still follows it, it is news ("Seen 40 minutes ago").
  const latest = open ? sightings[0] || null : null;
  const seenFresh = latest ? (search?.seen ? Boolean(search.seen.fresh) : Date.now() - new Date(latest.sightedAt).getTime() <= FRESH_SIGHTING_MS) : false;
  const seenSpot = latest ? placeOnly(latest.address) : '';
  const seenLine = latest ? `Seen ${timeAgo(latest.sightedAt)}${seenSpot ? ` near ${seenSpot}` : ''}` : status.key === 'lost' ? 'No sightings yet' : '';

  /* ------------------------------- On a phone ------------------------------- */

  // Where and when, in one line. A pet still lost or found: the place from the report (the street or the
  // landmark, never a house number, never only the town) and the day. A pet home, or a search closed: the
  // town and how it ended, as the facts above say it.
  const spot = placeOnly(c.lastSeenAddress);
  const day = lastSeenDay(c, Date.now(), c.timeZone || undefined);
  const phoneWhere = spot
    ? `${seenWord} near ${spot}`
    : hasCoords
      ? `${seenWord} at the spot pinned on the map`
      : day
        ? seenWord
        : `${seenWord}: no location given`;
  const phoneLines = open
    ? [{ icon: MapPin, text: day ? `${phoneWhere} · ${day}` : phoneWhere }]
    : [
        { icon: MapPin, text: whereText },
        { icon: Clock, text: whenText },
      ];
  // "I've seen Señor Bigotes de la Calle Principal" does not fit a phone's button: a long name is "this dog".
  const seenName = petName.length > 14 ? `this ${species}` : name;
  // The owner's row: "Open Pip's search", "Pip is home"; a long name, the plain words.
  const shortName = petName && petName.length <= 12 ? petName : '';

  /* ---------------------------------- Links ---------------------------------- */

  // Mission Control, the search map. The lit button is the way in; by case
  // number, so its way back out lands on this page's own address.
  const missionHref = `/mission-control?mission=${encodeURIComponent(caseRefNumber)}`;
  // The search screen takes a sighting from anyone, with or without an account.
  const reportSightingHref = `${missionHref}&action=sighting`;
  const directionsHref = hasCoords ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : null;
  const sheltersHref = !pinOnly
    ? `/shelters?near=${encodeURIComponent(place)}`
    : hasCoords
      ? `/shelters?near=${encodeURIComponent(`${lat},${lng}`)}&label=${encodeURIComponent('the last-seen spot')}`
      : '/shelters';

  const shareUrl = `${getBaseUrl()}/cases/${encodeURIComponent(caseRefNumber)}`;
  const nearText = pinOnly ? '' : ` near ${place}`;
  const shareTitle = status.key === 'home' ? `${Name} is home` : isFound ? `${title}${nearText}` : `Help find ${Name}`;
  const shareText =
    status.key === 'home'
      ? `${Name} is back home. Thank you to everyone who shared.`
      : isFound
        ? `${title}${nearText}. Do you know who owns this ${species}?`
        : `Help find ${petName ? `${petName}, a lost ${species},` : `this lost ${species},`} last seen${nearText}.`;

  const share = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // the person closed the share sheet
      }
    }
    setSheet('share');
  };

  const confirmHome = async ({ resolution, resolutionNotes }) => {
    setSavingHome(true);
    setHomeError(null);
    try {
      const res = await fetch(`/api/missions/${encodeURIComponent(c.id)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REUNITED', resolution, resolutionNotes }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Could not update the report');
      }
      setSheet(null);
      setAttempt((n) => n + 1);
      if (refreshForce) refreshForce();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setHomeError(err.message);
    } finally {
      setSavingHome(false);
    }
  };

  /* ------------------------------ What anyone can do ------------------------------ */

  // The flyers are the share kit's, further down this page. Where a pet has none (an older report, or one
  // still being made) there is nothing to print, so no row offers it.
  const flyerItem = kitReady
    ? { key: 'flyer', icon: Printer, label: 'Print a flyer', sub: `Put it up near where ${name} was last seen.`, href: '#share-kit' }
    : null;
  const ways =
    status.key === 'lost'
      ? [
          { key: 'share', icon: Share2, label: 'Share this page', sub: 'Post it in local groups and neighborhood apps.', onClick: share },
          {
            key: 'shelters',
            icon: Building2,
            label: pinOnly ? 'Check nearby shelters' : `Check shelters near ${place}`,
            sub: 'Lost pets are often taken to a shelter. Call or visit.',
            href: sheltersHref,
          },
          flyerItem,
        ].filter(Boolean)
      : [];

  // Where the story starts and, for a pet back home, ends ("What happened").
  const startedAt = c.lastSeenAt || c.createdAt;
  const marks = [
    isFound
      ? { kind: 'found', text: `${Name} was found${nearText}`, at: startedAt }
      : { kind: 'lost', text: `${Name} went missing${nearText}`, at: startedAt },
    status.key === 'home' && c.resolvedAt && { kind: 'home', text: `${Name} is back home`, at: c.resolvedAt },
  ].filter(Boolean);

  /* ---------------------------------- Actions ---------------------------------- */

  // The finder's card: call or write to the finder, share, and what to bring. Whatever the finder left, the
  // owner can write to them (app/report/found/message): the site passes the words on and shows neither address.
  const foundActions = (dark) => (
    <>
      {phone ? (
        <Lit id={narrow ? FOUND_CALL_ID : undefined} href={`tel:${phone.tel}`} size={narrow ? 'md' : 'lg'} tone={dark ? 'pale' : 'ink'} icon={<Phone className="h-[18px] w-[18px]" aria-hidden="true" />}>
          <span className="truncate">Call the finder</span>
          {narrow && <span className="shrink-0 whitespace-nowrap tabular-nums">{phone.display}</span>}
        </Lit>
      ) : (
        <Lit href={`/report/found/message?case=${encodeURIComponent(caseNumber)}`} size={narrow ? 'md' : 'lg'} tone={dark ? 'pale' : 'ink'}>
          Message the finder
        </Lit>
      )}
      {phone && (
        <Ghost href={`/report/found/message?case=${encodeURIComponent(caseNumber)}`} tint="found" dark={dark} icon={<MessageCircle className="h-[18px] w-[18px] text-sky-500" aria-hidden="true" />}>
          Message the finder
        </Ghost>
      )}
      <Ghost onClick={share} tint="found" dark={dark} icon={<Share2 className="h-[18px] w-[18px] text-sky-500" aria-hidden="true" />}>
        Share
      </Ghost>
      <p className={`text-sm ${dark ? 'text-midnight-200' : 'text-midnight-500'}`}>Is this your pet? Have a photo or vet record ready to show it&apos;s yours.</p>
      {phone && <p className={`hidden text-sm lg:block ${dark ? 'text-midnight-200' : 'text-midnight-500'}`}>Finder&apos;s phone: {phone.display}</p>}
    </>
  );
  const endedActions = (dark) =>
    status.key === 'home' ? (
      <>
        <p className="rounded-xl bg-emerald-50 px-4 py-3 font-medium text-emerald-800 ring-1 ring-emerald-200">{Name} is back home.</p>
        <Lit onClick={share} size={narrow ? 'md' : 'lg'} tone={dark ? 'pale' : 'ink'} icon={<Share2 className="h-[18px] w-[18px]" aria-hidden="true" />}>
          Share the good news
        </Lit>
      </>
    ) : (
      <>
        <p className={`rounded-xl px-4 py-3 ${dark ? 'bg-midnight-800 text-midnight-100' : 'bg-midnight-50 text-midnight-700 ring-1 ring-midnight-200'}`}>This search has closed.</p>
        <Line href="/lost-and-found">See pets still missing</Line>
      </>
    );

  /* ----------------------------------- View ----------------------------------- */

  // Someone who is not in the force yet: the force, and the one way in.
  const joinRow = force && !member && !isOwner && open && (
    <div className="flex items-center gap-2.5 rounded-xl bg-midnight-50 py-2 pl-2.5 pr-2 ring-1 ring-midnight-200">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-midnight-800 to-midnight-900 text-flash-400" aria-hidden="true">
        <Shield className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold leading-[18px] text-midnight-900">{force.name}</p>
        <p className="truncate text-xs leading-4 text-midnight-600">
          {around ? `${around.members.length} ${around.members.length === 1 ? 'member' : 'members'}${around.onDutyNow > 0 ? ` · ${around.onDutyNow} on duty` : ''}` : `Looking for ${name}`}
        </p>
      </div>
      {/* Quiet: the one thing to do on this page is to search. Founder, 2026-12-27, of "Join to help" beside
          "Help search": "Now, how do I help? Do I join that, or do I click the help button". */}
      <Line onClick={() => openJoin()} className="!h-10 min-h-0 shrink-0 !px-3.5 !text-sm">
        Join the force
      </Line>
    </div>
  );

  // The search on this page: the button, the card of every step after it, and what the map marks for it.
  const hasGround = flow.on && !(flow.ready && !flow.has);
  // Their own place against the pet's and the area they took: with the search on the map, off the view the map
  // keeps, or too far to draw.
  const meWhere = placeToSearch(myPlace.place, [hasCoords ? { lat, lng } : null, flow.held?.center], distanceMeters);
  const myDot = { asked: myPlace.asked, problem: myPlace.problem, shown: meWhere === 'near' || meWhere === 'away', away: meWhere === 'away', far: meWhere === 'far', start: myPlace.start };
  const briefPet = { petName, petSpecies: c.petSpecies, petColor: c.petColor, petBreed: c.petBreed, details: c.details };
  // The card in front of the person, in the pet's navy card on a computer (`dark`) and at the top of the sheet on
  // a phone: a sighting's while one is being sent, or else the step of the search they are on.
  const stepCard = (dark) =>
    seeing.open ? (
      <SeenCard
        seeing={seeing}
        dark={dark}
        narrow={narrow}
        name={name}
        seenName={dark ? name : seenName}
        signedIn={signedIn}
        ownerName={contactName || 'the owner'}
        phone={phone}
        callWho={contactName || 'the owner'}
        near={hasCoords ? { lat, lng } : null}
        timeZone={c.timeZone || undefined}
      />
    ) : (
      <AreaCard
        flow={flow}
        dark={dark}
        name={name}
        seenName={dark ? name : seenName}
        pet={briefPet}
        own={isOwner}
        ownerName={contactName || 'The owner'}
        hasForce={Boolean(force)}
        phone={phone}
        callWho={contactName || 'the owner'}
        kitReady={kitReady}
        onKit={screen ? toKit : null}
        onSeen={isOwner ? null : openSeen}
        place={myDot}
        desk={ownSearch ? desk : null}
      />
    );
  // The page as it stands, with no card of the search or of a sighting in front of it.
  const plainPage = shownStep === 'look';
  // From "How you can help": the area to search next, or, for a job that already took an area, that area.
  const searchHere = hasGround ? (how) => (how?.taken ? reloadFlow() : openArea()) : null;
  // An area tapped on the map or in the list opens its card. Not while they are out on one: that card stays.
  // And not while a sighting is being put on the map: a tap is then the place.
  const pickArea = hasGround && flow.has && !flow.held && !flow.just && !seeing.open ? openArea : null;
  const mark =
    flow.on && flow.has
      ? {
          next: plainPage ? flow.next?.key || null : null,
          picked: !seeing.open && (flow.step === 'area' || flow.step === 'join' || flow.step === 'before') ? flow.pickedKey : null,
          mine: flow.held?.key || null,
        }
      : null;
  // Where the sighting is being put: a tap on the map, or the pin dragged.
  const placing = seeing.open && !seeing.sent;

  const others = <OtherPets force={force} pets={room?.others} onOpen={openPet} onAll={back} />;
  const ownerPanelProps = {
    caseId: c.id,
    name,
    phone,
    species: c.petSpecies,
    details: c.details,
    breed: c.petBreed,
    ownerStatus: room?.owner?.status || null,
    // The pet is read again in place. Loading the page afresh put its skeleton up after every answer, and on the
    // page of someone running a search it shut "Your report" under the hand that had just changed it.
    onChanged: () => {
      refreshPet();
      loadRoom();
    },
    onReunited: () => setSheet('home'),
  };
  // Someone helping with a search this page runs: the slide and the areas are the page, and the other ways to help
  // and what happened are one line each that opens in place, as on the page of whoever runs it.
  const folded = canSearch && !isOwner;
  const help = open ? (
    <HowToHelp
      name={name}
      caseId={c.id}
      caseNumber={caseRefNumber}
      signedIn={signedIn}
      isOwner={isOwner}
      lost={status.key === 'lost'}
      room={room}
      searchHref={missionHref}
      onSearch={searchHere}
      ways={ways}
      onJoin={openJoin}
      onChanged={loadRoom}
      bare={ownSearch || folded}
    />
  ) : null;
  const activity = (
    <Activity
      sightings={sightings}
      updates={updates}
      done={room?.done || []}
      marks={marks}
      emptyText={open ? 'No sightings reported yet.' : 'No sightings were reported.'}
      bare={ownSearch || folded}
      glance={canSearch}
    />
  );
  // The game is for the people helping: to whoever runs the search nothing cheers (CLAUDE.md, "Sarama guides").
  const searchCard = status.key === 'lost' && hasCoords ? <SearchCard search={search} name={name} onPick={pickArea} trail={isOwner ? null : flow.trail} bare={ownSearch} /> : null;
  const kit = open ? <RecoveryKitPanel caseNumber={caseRefNumber} petName={petName || title} onEmptyChange={onKitChange} folded /> : null;

  /* ----------------------- The page of someone running the search ----------------------- */

  // A part of the page that is under a name in the rail: the name is opened, then the part is brought on screen.
  const showPart = (id, part) => {
    setTab(id);
    setTimeout(() => {
      const el = document.getElementById(part);
      if (!el) return;
      if (el.tagName === 'DETAILS') el.open = true;
      el.querySelector?.('details')?.setAttribute('open', '');
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 60);
  };
  const showKit = (e) => {
    e?.preventDefault?.();
    showPart('more', 'share-kit');
  };
  // "Change" on the card that says what a finder reads: their report, opened where it stands.
  const openReport = () => {
    showPart('more', REPORT_ID);
  };
  // Beside the slide, quiet: share the page, the flyers, and the day the pet is home.
  const quietRow = (dark, items) => (
    <div className="flex items-center">
      {items.filter(Boolean).map((it, n) => {
        const cls = `flex h-10 min-h-0 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-1 text-[14px] font-semibold ${n ? (dark ? 'border-l border-white/10' : 'border-l border-midnight-200') : ''} ${dark ? 'text-midnight-200 hover:text-white' : 'text-midnight-700 hover:text-midnight-900'}`;
        const inside = (
          <>
            <it.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{it.label}</span>
          </>
        );
        return it.href ? (
          <a key={it.key} href={it.href} onClick={it.onClick} aria-label={it.aria} className={cls}>
            {inside}
          </a>
        ) : (
          <button key={it.key} type="button" onClick={it.onClick} className={cls}>
            {inside}
          </button>
        );
      })}
    </div>
  );
  const ownerLinks = (dark) =>
    quietRow(dark, [
      { key: 'share', icon: Share2, label: 'Share', onClick: share },
      kitReady && { key: 'flyer', icon: Printer, label: 'Flyer', href: '#share-kit', onClick: showKit },
      { key: 'home', icon: House, label: shortName ? `${shortName} is home` : 'Pet is home', onClick: () => setSheet('home') },
    ]);
  const alertedCount = Number(c.neighborsAlerted) || 0;
  const alertedWords = alertedCount > 0 ? `${alertedCount} ${alertedCount === 1 ? 'neighbor was' : 'neighbors were'} alerted` : '';
  // Everything else the owner's page had, one line each, opening in place.
  const ownerSees = ownSearch ? <OwnerSees name={name} guide={c.finderGuide} phone={phone} onChange={openReport} /> : null;
  const ownerReport = ownSearch ? (
    <Fold id={REPORT_ID} label="Your report" note="What you are doing, the photo, your number, details for finders">
      <OwnerPanel {...ownerPanelProps} reunitedButton={false} bare tell={false} />
    </Fold>
  ) : null;
  // The pet in the report's own words: under its own heading for anyone, under one line for whoever runs the search.
  const about = (
    <>
      {description && <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-[23px] text-midnight-800">{description}</p>}
      <ul className="mt-2 flex flex-col gap-1.5">
        {facts.map((f) => (
          <li key={f.text} className="flex items-start gap-2 text-sm leading-5 text-midnight-700">
            <f.icon size={16} className="mt-0.5 shrink-0 text-midnight-400" aria-hidden="true" />
            <span className="min-w-0 break-words">{f.text}</span>
          </li>
        ))}
      </ul>
      {open && c.lastSeenAddress && !looksLikeCoordinates(c.lastSeenAddress) && <p className="mt-2 break-words text-sm leading-5 text-midnight-600">{c.lastSeenAddress}</p>}
      {postedBy && <p className="mt-2 text-sm text-midnight-500">{postedBy}</p>}
      {directionsHref && open && (
        <a href={directionsHref} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-0 items-center gap-1 text-sm font-semibold text-midnight-700 hover:text-midnight-900">
          Open the spot in Google Maps
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
    </>
  );

  const seenCount = sightings.length ? `${sightings.length} ${sightings.length === 1 ? 'sighting' : 'sightings'} reported` : 'No sightings reported yet';
  const needed = room?.needs?.length || 0;
  const aboutFold = (
    <Fold label={`About ${name}`} note={descriptor || whereText}>
      <div className="px-2 pb-2">{about}</div>
    </Fold>
  );
  const foot = (
    <>
      {narrow && others}
      <p className="pt-1 text-center text-[13px] text-midnight-500">Case {caseRefNumber}</p>
    </>
  );
  // Everything else the page has, each under one word. Whoever runs the search has the plan and the team before
  // these (OwnerDesk.js); someone helping has the ways to help.
  const areasTab = { id: 'areas', label: 'Areas', icon: MapIcon, tint: search?.searched > 0 ? 'text-emerald-600' : '', title: 'Areas', body: (
    <div className="-mx-2">
      <div className="px-2 pb-2.5">
        <ColorKey />
      </div>
      {searchCard}
      {ownSearch && <Wider flow={flow} desk={desk} name={name} species={c.petSpecies} />}
    </div>
  ) };
  const newsTab = { id: 'news', label: 'Sightings', icon: Eye, tint: 'text-orange-600', title: `Sightings (${sightings.length})`, body: (
    <div className="-mx-2">
      {/* Where the newest sighting is from where the pet was lost: which way, and how far. */}
      {latest && hasCoords && latest.latitude != null && (
        <div className="mx-2 mb-4 flex items-center gap-3 rounded-2xl bg-orange-50 px-3.5 py-3">
          <Navigation className="h-7 w-7 shrink-0 text-orange-600" style={{ transform: `rotate(${Math.round(wayFrom({ lat, lng }, { lat: Number(latest.latitude), lng: Number(latest.longitude) })) - 45}deg)` }} strokeWidth={2.2} aria-hidden="true" />
          <p className="text-[19px] font-bold leading-6 text-midnight-900">
            {farShort(distanceMeters({ lat, lng }, { lat: Number(latest.latitude), lng: Number(latest.longitude) }))}
            <span className="sr-only"> from where {name} was lost</span>
          </p>
          <span aria-hidden="true" className="ml-auto text-[13px] font-semibold text-midnight-600">from lost spot</span>
        </div>
      )}
      {ownSearch && (
        <details className="group mx-2 mb-3 rounded-xl bg-midnight-50">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-3 text-[13px] font-bold text-midnight-900 [&::-webkit-details-marker]:hidden">
            Pattern
            <ChevronDown className="ml-auto h-4 w-4 text-midnight-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <Shows desk={desk} last={hasCoords ? { lat, lng } : null} name={name} />
        </details>
      )}
      {activity}
    </div>
  ) };
  const moreTab = { id: 'more', label: 'More', icon: MoreHorizontal, title: 'More', body: (
    <div className="flex flex-col gap-2">
      <Fold label="Areas" note={groundWords(search) || 'No area has been searched yet'}>
        {areasTab.body}
      </Fold>
      {ownerSees}
      {ownerReport}
      {ownSearch && (
        <Fold label="How people can help" note={force ? `${force.name} is looking for ${name}` : 'Share the page, check shelters, print a flyer'}>
          {help}
        </Fold>
      )}
      {aboutFold}
      {kit}
      {foot}
    </div>
  ) };
  const helpTab = { id: 'help', label: 'Help', icon: HandHeart, news: needed ? `${needed} needed` : '', title: 'More ways to help', body: (
    <div className="flex flex-col gap-3">
      {joinRow}
      {open && status.key === 'lost' && <AskSarama caseNumber={caseRefNumber} name={name} />}
      <div className="-mx-2">{help}</div>
    </div>
  ) };
  const guideText = c.finderGuide?.approach || '';
  // "More than a week" is not a week.
  const whenFew = `Missing ${answerOf(c)?.atLeast ? 'over ' : ''}${lostWords(c.lastSeenAt || c.createdAt)}`;
  const seenFew = latest ? { when: agoWords(latest.sightedAt), where: placeShort(seenSpot) } : null;
  const guideTab = guideText || c.hasReward ? { id: 'guide', label: 'Tips', icon: Lightbulb, title: `If you see ${name}`, body: <FinderGuide name={name} guide={c.finderGuide} hasReward={c.hasReward} rewardAmount={c.rewardAmount} /> } : null;
  // The second thing to do, for someone helping: say that they see the pet. With what its owner says not to do.
  const dont = behaveShort(guideText);
  const sawStep = (dark) => (
    <Do n={2} title={`See ${shortName || seenName}?`} dark={dark}>
      {dont.length > 0 && (
        <p className="flex items-center gap-4">
          {dont.map((w) => (
            <NotThis key={w} dark={dark}>
              {w}
            </NotThis>
          ))}
          <span className="sr-only">{guideText}</span>
        </p>
      )}
      <Ghost onClick={openSeen} tint="seen" dark={dark} icon={<Eye className={`h-5 w-5 ${dark ? 'text-orange-400' : 'text-orange-600'}`} aria-hidden="true" />}>
        <span className="truncate">I see {shortName || seenName}!</span>
      </Ghost>
    </Do>
  );
  const rail = canSearch ? (
    ownSearch ? (
      <OwnerDesk desk={desk} flow={flow} name={name} caseNumber={caseRefNumber} onShare={share} updates={updates} narrow={narrow} talk={talk} tab={tab} onTab={setTab} rest={[newsTab, moreTab]} slot={stepSlot} />
    ) : (
      <Rail
        label={`More about the search for ${name}`}
        narrow={narrow}
        open={tab}
        onOpen={setTab}
        tabs={[helpTab, newsTab, guideTab, moreTab].filter(Boolean)}
      />
    )
  ) : null;

  const sheets = (
    <>
      <ShareSheet open={sheet === 'share'} onClose={closeSheet} url={shareUrl} title={shareTitle} text={shareText} />
      <SightingSheet
        open={sheet === 'sighting'}
        onClose={closeSheet}
        name={name}
        phone={phone}
        contactName={contactName}
        reportHref={reportSightingHref}
      />
      {sheet === 'home' && (
        <MarkReunitedModal mission={c} onClose={closeSheet} onConfirm={confirmHome} isSaving={savingHome} error={homeError} />
      )}
      {force && (
        <JoinForceSheet
          open={sheet === 'join'}
          onClose={closeSheet}
          force={force}
          signedIn={signedIn}
          onJoined={onJoined}
        />
      )}
    </>
  );

  // What the map shows for this pet: where it is, every place it was seen, and whether to go in close. Once
  // the pet is home the exact spot (often the family's own street) helps nobody, so the map stays on the area.
  const map = hasCoords
    ? {
        id: c.id,
        lat,
        lng,
        near: open,
        // Every place it was seen, while the sightings are what the reader has open. Otherwise the newest alone.
        sightings: open && (!canSearch || tab === 'news') ? sightings.map((s) => ({ id: s.id, at: s.sightedAt, lat: s.latitude, lng: s.longitude, address: placeOnly(s.address) })) : [],
        mark,
        plain: canSearch && tab !== 'news',
        // Their own place, read by their own browser and drawn for them (useMyPlace.js). It goes to the map and nowhere else.
        me: flow.step === 'taken' ? myPlace.place : null,
        placing,
        // The photo from above in place of the drawn map, for whoever runs the search (`fromAbove`).
        aerial: aerial === c.id,
        pin: placing && seeing.where ? { lat: seeing.where.lat, lng: seeing.where.lng, by: seeing.where.from } : null,
      }
    : null;
  // The pet as a pin, for a stage with no force's pets to draw.
  const pin = hasCoords && open ? { id: c.id, caseNumber: caseRefNumber, name: title, species: c.petSpecies || null, status: status.key, when: caseTimeline(c), photo: c.petPhotoUrl || null, lat, lng } : null;
  // For whoever runs the search: the ground as the photo from above shows it, yards and creek banks and all.
  // Under the button that shows their own place, where that is on the map.
  const fromAbove = ownSearch && (
    <button
      type="button"
      onClick={() => setAerial((on) => (on === c.id ? null : c.id))}
      aria-pressed={aerial === c.id}
      aria-label="The photo from above"
      title={aerial === c.id ? 'Show the map' : 'Show the photo from above'}
      className={`${PILL} absolute right-2.5 z-[1000] gap-1.5 pl-3 pr-3.5 lg:right-4 ${flow.step === 'taken' ? 'top-[110px] lg:top-[64px]' : 'top-2.5 lg:top-4'} ${screen ? '' : 'xl:right-[372px]'}`}
    >
      {aerial === c.id ? <MapIcon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> : <Satellite className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
      {aerial === c.id ? 'Map' : 'Satellite'}
    </button>
  );
  const over = (
    <>
      {overFor({ share: canSearch ? null : share, backHref, backLabel: 'Lost & Found', locate: flow.step === 'taken' ? myDot : null })}
      {fromAbove}
      {out && !atView && (
        // Out on an area, with the pet's page asked for: the way back to the map and their controls alone.
        <button type="button" onClick={enterView} className={`${PILL} absolute left-2.5 top-[60px] z-[1000] gap-1.5 pl-3 pr-3.5 lg:left-[416px] lg:top-[68px]`}>
          <MapIcon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          Search view
        </button>
      )}
    </>
  );
  const shown = { on: true, scene, title, map, pin, search, over, noPlace: !hasCoords, problem: false, onArea: pickArea, onPlace: placing ? seeing.place : null };

  /* ------------------------- Out on an area: the search has the screen ------------------------- */

  if (screen && map) {
    return {
      ...shown,
      // Its own scene, so the card takes the keyboard's place when the view opens, and the page does when it closes.
      scene: `${scene}-search`,
      // A sighting being put on the map: the card keeps low, so there is map to tap.
      screen: placing ? 'low' : true,
      // Told from the view's first moment, before the search is read: the map never writes every area's words here.
      map: { ...map, screen: true, mark: { ...(map.mark || {}), screen: true } },
      over: (
        <>
          {viewOut(Name)}
          {fromAbove}
          {flow.step === 'taken' && (
            <button
              type="button"
              onClick={myDot.start}
              aria-label="Show where I am on the map"
              aria-pressed={myDot.shown}
              title="Show where I am"
              className={`${PILL} absolute right-2.5 top-[max(10px,env(safe-area-inset-top))] z-[1000] w-10 justify-center lg:right-4 lg:top-4 ${myDot.shown ? '!bg-blue-600 !text-white' : ''}`}
            >
              <LocateFixed className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
        </>
      ),
      left: viewCard(
        <>
          {/* Who they are looking for, in one line: the face, the name, and what the pet looks like. The card of a
              sighting names the pet itself. */}
          {pin && !seeing.open && (
            <div className="flex min-w-0 items-center gap-2.5">
              <Face pet={pin} className="h-10 w-10 shrink-0 rounded-full border-[3px]" />
              <p className="min-w-0 truncate text-[15px] font-bold leading-5 text-midnight-900 lg:text-white">
                {title}
                {descriptor && <span className="font-medium text-midnight-600 lg:text-midnight-300"> · {descriptor}</span>}
              </p>
            </div>
          )}
          {out ? stepCard(!narrow) : viewWaits}
        </>
      ),
      right: null,
      outside: sheets,
    };
  }

  /* ------------------------------ The phone's page ------------------------------ */

  if (narrow) {
    // The owner of an open report: no finder's box, no helper's job and no pinned bar, because their buttons are
    // on the page. Where the search is on this page (`ownSearch`) they have the sheet everyone has, below. Where
    // it is not (a found pet's report, a lost pet with no place on the map) they keep the older page: how it
    // stands, their buttons, their tools, and no other pets.
    const ownerView = isOwner && open;
    const callWho = contactName || 'the owner';
    // How the search stands, in plain words. The neighbors alerted come with the page's data (for the owner
    // alone); the ground of the search and the force come with the force's part, a moment later, so that
    // line's place is held until then and the buttons below do not jump.
    const alerted = Number(c.neighborsAlerted) || 0;
    const ownerFacts = [
      { icon: Clock, text: whenText },
      alerted > 0 && { icon: Bell, text: `${alerted} ${alerted === 1 ? 'neighbor was' : 'neighbors were'} alerted` },
      {
        icon: Eye,
        text: sightings.length ? `${sightings.length} ${sightings.length === 1 ? 'sighting' : 'sightings'} reported` : 'No sightings reported yet',
      },
      status.key === 'lost' && { icon: Footprints, text: room ? groundWords(search) || 'No area has been searched yet' : '', held: !room },
      force && { icon: Users, text: `${force.name} is looking for ${name}` },
    ].filter(Boolean);

    let top;
    if (canSearch) {
      // The search in one sheet: who, the slide, and everything else under five names (./components/Rail.js).
      top = (
        <PhoneTop
          c={c}
          title={title}
          alt={`Photo of ${title}`}
          badge={caseBadge(c)}
          statusKey={status.key}
          looks=""
          kind={`Lost ${species}`}
          lines={[]}
          sighting={null}
          figures={<PetFigures when={whenFew} seen={seenFew} />}
          actionsId={ACTIONS_ID}
          compact
          bare
        >
          <div className="flex flex-col gap-4">
            {!seeing.open && <AreaButton id={SEARCH_ID} flow={flow} name={seenName} fallbackHref={missionHref} size="md" dark={false} ownerName={callWho} />}
            {plainPage && !isOwner && sawStep(false)}
            {plainPage && isOwner && <div ref={setStepSlot} />}
            {isOwner && rail}
            {plainPage &&
              (isOwner
                ? ownerLinks(false)
                : quietRow(false, [
                    // The whole number, always: people who have the pet in front of them want the digits.
                    phone && { key: 'call', icon: Phone, label: phone.display, aria: `Call ${callWho}, ${phone.display}`, href: `tel:${phone.tel}` },
                    { key: 'share', icon: Share2, label: 'Share', onClick: share },
                    kitReady && { key: 'flyer', icon: Printer, label: 'Flyer', href: '#share-kit', onClick: showKit },
                  ]))}
          </div>
        </PhoneTop>
      );
    } else if (ownerView) {
      top = (
        <OwnerTop c={c} title={title} alt={`Photo of ${title}`} badge={caseBadge(c)} statusKey={status.key} facts={ownerFacts} sighting={latest} actionsId={ACTIONS_ID}>
          <div className={`grid gap-2 ${status.key === 'lost' ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <button type="button" onClick={share} className={`${OWNER_TILE} bg-flash-400 text-midnight-900 hover:bg-flash-500`}>
              <Share2 size={20} aria-hidden="true" />
              Share the link
            </button>
            {status.key === 'lost' && (
              <Link href={missionHref} className={`${OWNER_TILE} bg-midnight-900 text-white`}>
                <MapIcon size={20} className="text-flash-400" aria-hidden="true" />
                {shortName ? `Open ${shortName}'s search` : 'Open the search'}
              </Link>
            )}
            <button type="button" onClick={() => setSheet('home')} className={`${OWNER_TILE} border-2 border-midnight-300 bg-white text-midnight-800`}>
              <HeartHandshake size={20} aria-hidden="true" />
              {shortName && status.key === 'lost' ? `${shortName} is home` : 'Mark as reunited'}
            </button>
          </div>
        </OwnerTop>
      );
    } else {
      top = (
        <PhoneTop c={c} title={title} alt={`Photo of ${title}`} badge={caseBadge(c)} statusKey={status.key} looks={descriptor} lines={phoneLines} sighting={latest} actionsId={ACTIONS_ID} compact>
          {status.key === 'lost' ? (
            <div className="flex flex-col gap-2">
              {/* The one thing to do: the area to search next, opened here. Then the sighting, the owner's number
                  and the rest. */}
              {!seeing.open && <AreaButton id={SEARCH_ID} flow={flow} name={seenName} fallbackHref={missionHref} size="md" dark={false} ownerName={callWho} />}
              <Ghost onClick={openSeen} tint="seen" dark={false} icon={<Eye className="h-[18px] w-[18px] text-orange-600" aria-hidden="true" />}>
                <span className="truncate">I&apos;ve seen {seenName}</span>
              </Ghost>
              {phone && (
                // The whole number, always: people who have the pet in front of them want the digits.
                <a href={`tel:${phone.tel}`} aria-label={`Call ${callWho}, ${phone.display}`} className={PHONE_CALL}>
                  <Phone className="h-5 w-5 shrink-0 text-midnight-600" aria-hidden="true" />
                  <span className="min-w-0 truncate">Call {callWho}</span>
                  <span className="ml-auto shrink-0 whitespace-nowrap font-bold tabular-nums">{phone.display}</span>
                </a>
              )}
              <div className="flex gap-2">
                <Line onClick={share} className="flex-1" icon={<Share2 className="h-[18px] w-[18px]" aria-hidden="true" />}>
                  Share
                </Line>
                {kitReady && (
                  <a href="#share-kit" className="rf-line h-11 flex-1 border border-midnight-300 px-4 text-[15px]">
                    <Printer className="h-[18px] w-[18px]" aria-hidden="true" />
                    Flyer
                  </a>
                )}
              </div>
              {joinRow}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {isFound ? foundActions(false) : endedActions(false)}
              {isFound && joinRow}
            </div>
          )}
        </PhoneTop>
      );
    }

    // One row, 56px, that never wraps.
    let bar = null;
    // Not during a step of the search or a sighting: that card has its own controls, and the bar would lie across them.
    if (status.key === 'lost' && !isOwner && plainPage && hasGround) {
      // The page's two things to do, both on the bar, for everyone: the area to search next, and "I've seen".
      // Until 2026-12-27 someone not signed in was given "I've seen" alone. On a phone's first screen it lay
      // across the search button, whose top edge showed above it, so the one way to help search was out of
      // sight on the page whose point is to search. The number is one tap from the bar where the owner gave
      // one; Share is on the map's corner, and takes its place where there is none.
      const barSeen = petName.length > 10 ? `this ${species}` : name;
      bar = (
        <StickyActions watchId={ACTIONS_ID} partId={SEARCH_ID} compact>
          {({ partSeen }) => (
            <>
              {/* The card's own slide is on the screen, just above: the bar does not say it twice. */}
              {!partSeen && (
                <button type="button" onClick={() => openArea()} className={BAR_SEARCH}>
                  <span className={BAR_WORDS}>{flow.held ? 'Your area' : canSearch && flow.next ? 'Start' : flow.next ? searchLabelShort(flow.next) : `Help search for ${barSeen}`}</span>
                </button>
              )}
              {partSeen ? (
                <button type="button" onClick={openSeen} className={BAR_SEEN_WIDE}>
                  <Eye className="h-5 w-5 shrink-0 text-orange-600" aria-hidden="true" />
                  <span className="truncate">I see {seenName}!</span>
                </button>
              ) : (
                <button type="button" onClick={openSeen} aria-label={`I've seen ${name}`} className={BAR_SEEN}>
                  <Eye className="h-[18px] w-[18px] shrink-0 text-orange-600" aria-hidden="true" />
                  <span className={BAR_SMALL}>I see {barSeen}!</span>
                </button>
              )}
              {phone ? (
                <a href={`tel:${phone.tel}`} aria-label={`Call ${callWho}, ${phone.display}`} className={ICON_BUTTON}>
                  <Phone size={20} aria-hidden="true" />
                </a>
              ) : (
                <button type="button" onClick={share} aria-label="Share" className={ICON_BUTTON}>
                  <Share2 size={20} aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </StickyActions>
      );
    } else if (status.key === 'lost' && !isOwner && plainPage) {
      // A search this page cannot give ground for: the way to the search screen for someone signed in, and
      // "I've seen" for everyone.
      bar = (
        <StickyActions watchId={ACTIONS_ID} compact>
          {signedIn ? (
            <Link href={missionHref} className={BAR_DARK}>
              <MapIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate">Search on the map</span>
            </Link>
          ) : (
            <button type="button" onClick={openSeen} className={BAR_SEEN_WIDE}>
              <Eye className="h-5 w-5 shrink-0 text-orange-600" aria-hidden="true" />
              <span className="truncate">I&apos;ve seen {seenName}</span>
            </button>
          )}
          {signedIn && (
            <button type="button" onClick={openSeen} aria-label={`I've seen ${name}`} className={ICON_BUTTON}>
              <Eye size={20} aria-hidden="true" />
            </button>
          )}
          {phone && (
            <a href={`tel:${phone.tel}`} aria-label={`Call ${callWho}, ${phone.display}`} className={ICON_BUTTON}>
              <Phone size={20} aria-hidden="true" />
            </a>
          )}
          <button type="button" onClick={share} aria-label="Share" className={ICON_BUTTON}>
            <Share2 size={20} aria-hidden="true" />
          </button>
        </StickyActions>
      );
    } else if (placing) {
      // A sighting's form is taller than the sheet's first screen: its slide is pinned until the card's own is
      // on the screen, and waits, like that one, for a place.
      bar = (
        <StickyActions watchId={SEEN_SEND_ID} compact>
          <Slide idle={sendSlide(contactName || 'the owner')} done="Sent" tone="orange" mark="eye" size="sm" dark={false} onDone={seeing.send} disabled={!seeing.ready} busy={seeing.busy} className="min-w-0 flex-1" />
        </StickyActions>
      );
    } else if (isFound && phone && !isOwner) {
      // Pinned once the card's own call button has left the screen, and not before: watching the whole block
      // of buttons, whose foot is under the tab bar on a first screen, put "Call the finder" under "Call the
      // finder (512) 555-0102".
      bar = (
        <StickyActions watchId={FOUND_CALL_ID} compact>
          <a href={`tel:${phone.tel}`} aria-label={`Call the finder, ${phone.display}`} className={BAR_DARK}>
            <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="truncate">Call the finder</span>
          </a>
          <button type="button" onClick={share} aria-label="Share" className={ICON_BUTTON}>
            <Share2 size={20} aria-hidden="true" />
          </button>
        </StickyActions>
      );
    }

    return {
      ...shown,
      right: null,
      left: (
        <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pb-2">
          <div className="mx-auto -mb-1 mt-2 h-1 w-9 shrink-0 rounded-full bg-midnight-300" aria-hidden="true" />
          {/* A step of the search, or a sighting being sent, rides first in the sheet, under the map. */}
          {stepCard(false)}
          {top}
          {/* For someone running the search the box to ask Sarama is in her own line above (OwnerDesk). */}
          {open && status.key === 'lost' && !canSearch && <AskSarama caseNumber={caseRefNumber} name={name} />}

          {/* Outside the block above, whose height the pinned bar goes by. */}
          {canSearch && !isOwner && rail}
          {!canSearch && (
            <>
              {isOwner && open && <OwnerPanel {...ownerPanelProps} reunitedButton={false} />}
              {!ownerView && (
                <IfYouSee
                  name={name}
                  Name={Name}
                  guide={status.key === 'lost' ? c.finderGuide : null}
                  hasReward={status.key === 'lost' && c.hasReward}
                  rewardAmount={c.rewardAmount}
                  description={description}
                  looks={descriptor}
                  postedBy={postedBy}
                />
              )}
              {searchCard}
              {/* The job picker, the search party and the force's needs: for people signed in. A visitor's ways
                  to help are at the top. */}
              {signedIn && !isOwner && help}
              {activity}
              {kit}
              {directionsHref && open && (
                <a href={directionsHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center justify-center gap-1.5 text-sm font-semibold text-midnight-700">
                  Open the spot in Google Maps
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
              {!ownerView && others}
              <p className="pt-2 text-center text-sm text-midnight-500">Case {caseRefNumber}</p>
            </>
          )}
        </div>
      ),
      outside: (
        <>
          {bar}
          {sheets}
        </>
      ),
    };
  }

  /* --------------------------------- Computers --------------------------------- */

  // The pet's card: who it is, where and when, the newest sighting, how the search stands, and what to do.
  let actions;
  if (ownSearch) {
    // Their own pet, searched from here like anyone's: the slide that takes the area to search next, every step
    // after it in this card, and the quiet links. No "I've seen" and no number to call: that is them.
    actions = (
      <>
        <AreaButton flow={flow} name={name} fallbackHref={missionHref} />
        {stepCard(true)}
        {plainPage && (
          <>
            <div ref={setStepSlot} />
            {ownerLinks(true)}
          </>
        )}
      </>
    );
  } else if (open && isOwner) {
    // The owner of a report with no search on this page: no "I've seen" or "Call the owner" (that is them).
    // Their tools are in the panel below.
    actions = (
      <>
        {status.key === 'lost' && (
          <Lit href={missionHref}>
            <span className="truncate">{shortName ? `Open ${shortName}'s search` : 'Open the search'}</span>
          </Lit>
        )}
        <Ghost onClick={share} tint="found" icon={<Share2 className="h-[18px] w-[18px] text-sky-400" aria-hidden="true" />}>
          Share this page
        </Ghost>
      </>
    );
  } else if (status.key === 'lost') {
    actions = (
      <>
        {!seeing.open && <AreaButton flow={flow} name={name} fallbackHref={missionHref} ownerName={contactName || 'the owner'} />}
        {stepCard(true)}
        {plainPage && (
          <>
            {canSearch ? (
              sawStep(true)
            ) : (
              <Ghost onClick={openSeen} tint="seen" icon={<Eye className="h-[18px] w-[18px] text-orange-400" aria-hidden="true" />}>
                <span className="truncate">I&apos;ve seen {name}</span>
              </Ghost>
            )}
            {/* The number itself is the label: eight of ten people in the 2026-11-09 walks looked for the digits on
                the first screen and found an icon, or small grey text that phones did not show. */}
            {quietRow(true, [
              phone && { key: 'call', icon: Phone, label: phone.display, aria: `Call the owner, ${phone.display}`, href: `tel:${phone.tel}` },
              { key: 'share', icon: Share2, label: 'Share', onClick: share },
              kitReady && { key: 'flyer', icon: Printer, label: 'Flyer', href: '#share-kit', onClick: canSearch ? showKit : undefined },
            ])}
          </>
        )}
      </>
    );
  } else if (isFound) {
    actions = foundActions(true);
  } else {
    actions = endedActions(true);
  }

  if (canSearch) {
    // The search: one card with the pet and the one thing to do, one card with everything else under five names,
    // and the map between them.
    return {
      ...shown,
      left: (
        <article className="flex shrink-0 flex-col gap-4 rounded-2xl bg-midnight-900 p-4 pb-2.5 shadow-[0_10px_15px_-3px_rgba(15,23,42,0.25)] !gap-3.5">
          <PetHead key={c.id} c={c} title={title} alt={`Photo of ${title}`} kind={`Lost ${species}`} when={whenFew} seen={seenFew} />
          <div id={ACTIONS_ID} className="flex flex-col gap-3.5 border-t border-white/10 pt-3">
            {actions}
          </div>
        </article>
      ),
      right: (
        <div className="flex flex-col gap-3">
          {hot && deskNews?.id !== hot.id && <HotSighting s={hot} />}
          {rail}
        </div>
      ),
      outside: sheets,
    };
  }

  return {
    ...shown,
    left: (
      <>
        <article className="flex shrink-0 flex-col gap-3 rounded-2xl bg-midnight-900 p-4 shadow-[0_10px_15px_-3px_rgba(15,23,42,0.25)]">
          {/* Someone running the search has a shorter photo: the slide and their team are what the card is for. */}
          <Photo c={c} alt={`Photo of ${title}`} statusKey={status.key} short={ownSearch} chip={ownSearch ? 'Your pet' : ''} />
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="min-w-0 break-words text-[27px] font-bold leading-8 tracking-tight text-white">{title}</h1>
              {count && <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold leading-[19px] tabular-nums text-midnight-400">{count}</span>}
            </div>
            {ownSearch ? (
              // How long, then the newest sighting, then one line of who the pet is. Where and the rest are under "About".
              <p className="text-[13px] font-medium leading-[19px] text-midnight-200">{whenText}</p>
            ) : (
              <>
                {descriptor && <p className="text-[13px] font-medium leading-[19px] text-midnight-200">{descriptor}</p>}
                <ul className="flex flex-col gap-0.5">
                  {facts.slice(0, 2).map((f) => (
                    <li key={f.text} className="flex items-start gap-1.5 text-[13px] font-medium leading-[19px] text-midnight-200">
                      <f.icon size={14} className="mt-[2.5px] shrink-0 text-midnight-400" aria-hidden="true" />
                      <span className="min-w-0 break-words">{f.text}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {open && seenLine && <p className={`text-[15px] font-bold leading-[21px] ${latest && seenFresh ? 'text-orange-300' : 'text-white'}`}>{seenLine}</p>}
            {ownSearch && descriptor && <p className="truncate text-[13px] font-medium leading-[19px] text-midnight-200">{descriptor}</p>}
            {/* How many areas are taken and searched is said once, by "The search for Max" on the other side
                of the map (founder, 2026-12-29: "lots of overlap seems unfocused"). */}
          </div>
          <div id={ACTIONS_ID} className={`flex flex-col gap-2 ${ownSearch ? 'border-t border-white/10 pt-3' : ''}`}>
            {actions}
          </div>
          {/* Sarama answers questions for someone who has a limit, and draws nothing for anyone else. For someone
              running the search the box is in her own card, beside the map. */}
          {open && status.key === 'lost' && !ownSearch && <AskSarama caseNumber={caseRefNumber} name={name} dark />}
        </article>

        {joinRow && <div className={`${CARD} shrink-0 p-2`}>{joinRow}</div>}

        {isOwner && open && !ownSearch && (
          <OwnerPanel {...ownerPanelProps} />
        )}

        {/* What the owner wants a finder to know, then the pet in the report's own words. */}
        <div className="rf-over-map flex shrink-0 flex-col gap-3 [&>section]:mt-0">
          {ownerSees}
          {ownerReport}
          {open && status.key === 'lost' && c.finderGuide && !ownSearch && (
            <FinderGuide name={name} guide={c.finderGuide} hasReward={c.hasReward} rewardAmount={c.rewardAmount} />
          )}
          {ownSearch ? (
            <Fold label={`About ${name}`} note={descriptor || whereText}>
              <div className="px-2 pb-2">{about}</div>
            </Fold>
          ) : (
            <section aria-label={`About ${name}`} className="rounded-2xl bg-white p-4 ring-1 ring-midnight-200">
              <h2 className={`${EYEBROW} text-midnight-600`}>About {name}</h2>
              {about}
            </section>
          )}
          {kit}
        </div>
      </>
    ),
    right: (
      <div className="rf-over-map flex flex-col gap-3">
        {hot && <HotSighting s={hot} />}
        {searchCard}
        {help}
        {activity}
        <p className="rounded-xl bg-white/90 px-3 py-2 text-center text-[13px] leading-[19px] text-midnight-600">Case {caseRefNumber}</p>
      </div>
    ),
    outside: sheets,
  };
}

/**
 * A pet no Rescue Force has yet: the same screen on its own. The map is
 * drawn close on the pet, with the way back to Lost & Found on it.
 */
export default function CasePageClient() {
  const { caseNumber } = useParams();
  const view = usePetView(caseNumber);
  const wide = useMedia('(min-width: 1024px)');
  const ground = view.search ? { searches: [view.search], goal: { fresh: view.search.fresh, total: view.search.total } } : null;
  // No such pet, or the page did not load: said in the middle of the page, with the way on. There is no map to draw.
  if (view.problem) {
    return (
      <div className="min-h-screen bg-midnight-50 px-4 py-16">
        <div className="mx-auto max-w-md">{view.left}</div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-white">
      <Stage
        alone
        scrollLeft
        screen={view.screen || false}
        scene={view.scene}
        map={
          // The map waits until the pet's place is known, so it opens there instead of flying across the country.
          view.map ? (
            <ForceMap
              force={null}
              pets={view.pin ? [view.pin] : []}
              shown={EVERY_STATUS}
              wide={wide}
              stage
              ground={ground}
              selected={view.pin?.id || null}
              pet={view.map}
              onArea={view.onArea || null}
              onPlace={view.onPlace || null}
              onOpen={NOWHERE}
            />
          ) : (
            view.noPlace && <p className="flex h-full items-center justify-center px-6 text-center text-midnight-600">The report does not give a location.</p>
          )
        }
        over={view.over}
        left={view.left}
        right={view.right}
      />
      {view.outside}
    </div>
  );
}
