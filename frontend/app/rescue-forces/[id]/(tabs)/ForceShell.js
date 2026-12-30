'use client';

/**
 * Around every tab of a Rescue Force's page: the force's name, who is in
 * it, the one action (Join the force, or Member for a member's menu), Share,
 * and the three tabs: Pets, Needs, Discussion.
 *
 * On a computer all of that is one row under the universal navbar (sticky
 * top-16, never in its place: CLAUDE.md), so the page below gets the rest
 * of the screen. On a phone the Pets tab lays it out itself, around its
 * map (./PetsTab.js, which uses ForceIdentity and ForceTabs from here);
 * the other two tabs keep the map in a band at the top, as before.
 *
 * Duty is kept here, because the bar, the map and the phone all show it:
 * on duty for the next 12 hours, a sighting of one of the force's pets
 * wakes this person's phone (POST /api/rescue-forces/[id]/duty,
 * app/lib/duty.js). The Lost / Found / Reunited filters live here too,
 * because the map and the list both follow them; reunited pets are hidden
 * until asked for.
 *
 * A pet's page is this page flown in to the pet (founder, 2026-12-27: "the
 * rescue forces page and the individual pet page have to be integrated
 * into a single thing. It has to be a seamless experience"). Which pet is
 * open is the address: /cases/[caseNumber] is this shell with that pet
 * open, whether the person came from the force's page or straight from a
 * link (app/cases/[caseNumber]/page.js renders this same shell). Opening a
 * pet from the force's page changes the address in place
 * (history.pushState, which Next.js follows), so the map and the page stay
 * where they are and only fly in; the browser's Back flies out again.
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import nextDynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, Loader2, Lock, Share2, Shield, UserPlus } from 'lucide-react';
import { getBaseUrl } from '@/app/lib/config';
import ShareSheet from '@/app/cases/[caseNumber]/components/ShareSheet';
import JoinForceSheet from '@/app/components/help/JoinForceSheet';
import MembersSheet, { Avatar } from './MembersSheet';
import MemberMenu from './MemberMenu';
import { DutyInline } from './Duty';
import { Lit, Line } from './kit';
import { ForceContext, useForce, askTake, petInPath, petPath, plainClick } from './forceContext';

export { useForce };
import './force.css';

const ForceMap = nextDynamic(() => import('./ForceMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-midnight-100" aria-hidden="true" />,
});


const LEADER_ROLES = ['FOUNDER', 'LEADER', 'ADMINISTRATOR'];
/** Whether the computer layout is showing: null until the browser says. */
function useWide() {
  const [wide, setWide] = useState(null);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const update = () => setWide(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}

/** The map in the phone's band above the Needs and Discussion tabs. The Pets tab draws its own (./PetsTab.js). */
export function ForceMapSlot() {
  const { force, pets, shown, wide } = useForce();
  const router = useRouter();
  if (wide !== false) return <div className="h-full w-full bg-midnight-100" aria-hidden="true" />;
  return <ForceMap force={force} pets={pets} shown={shown} onOpen={(caseNumber) => router.push(`/cases/${encodeURIComponent(caseNumber)}`)} />;
}

function ForceBadge({ force, className }) {
  if (force.photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={force.photo} alt="" className={`${className} shrink-0 object-cover`} />;
  }
  return (
    <span className={`${className} flex shrink-0 items-center justify-center bg-gradient-to-br from-midnight-800 to-midnight-900 text-flash-400`} aria-hidden="true">
      <Shield className="h-1/2 w-1/2" />
    </span>
  );
}

/** "14 members · 3 on duty", with the first faces: opens the list of members. */
function MembersLink({ withLeader = false, faces = 'h-[26px] w-[26px] text-[11px]' }) {
  const { members, onDutyNow, openSheet } = useForce();
  const leader = members.find((m) => LEADER_ROLES.includes(m.role) && m.name);
  const count = `${members.length} ${members.length === 1 ? 'member' : 'members'}${onDutyNow > 0 ? ` · ${onDutyNow} on duty` : ''}`;
  return (
    <button type="button" onClick={() => openSheet('members')} className="flex min-h-0 min-w-0 items-center gap-2 text-left">
      <span className="flex shrink-0">
        {members.slice(0, 3).map((m, i) => (
          <span key={m.id} className={`rounded-full ring-2 ring-white ${i ? '-ml-2' : ''}`}>
            <Avatar person={m} i={i} size={faces} />
          </span>
        ))}
      </span>
      <span className="truncate text-[13px] font-bold leading-[19px] text-midnight-600 underline underline-offset-2">
        {count}
        {withLeader && leader && <span className="hidden xl:inline">{` · Led by ${leader.name}`}</span>}
      </span>
    </button>
  );
}

/** The three tabs. Under the navbar on a computer; where the Pets tab puts them on a phone. */
export function ForceTabs({ className = '' }) {
  const { force, needsCount, viewer, pet } = useForce();
  const pathname = usePathname() || '';
  const base = `/rescue-forces/${force.id}`;
  const canReadDiscussion = viewer.isMember || viewer.isAdmin;
  const tabs = [
    // A pet's page is the Pets tab flown in to that pet: the tab stays the open one, and a tap on it flies back out.
    { href: base, label: 'Pets', active: pathname === base || Boolean(pet.ref), onClick: pet.ref ? (e) => plainClick(e) && (e.preventDefault(), pet.close()) : undefined },
    { href: `${base}/needs`, label: 'Needs', count: needsCount, active: pathname.startsWith(`${base}/needs`) },
    { href: `${base}/discussion`, label: 'Discussion', locked: !canReadDiscussion, active: pathname.startsWith(`${base}/discussion`) },
  ];
  return (
    <nav aria-label={force.name} className={`flex ${className}`}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          onClick={t.onClick}
          aria-current={t.active ? 'page' : undefined}
          className={`relative inline-flex flex-1 items-center justify-center gap-1.5 border-y-[3px] border-t-transparent text-[15px] transition lg:flex-none lg:px-5 ${
            t.active ? 'border-b-midnight-900 font-extrabold text-midnight-900' : 'border-b-transparent font-semibold text-midnight-500 hover:text-midnight-800'
          }`}
        >
          {t.label}
          {t.count > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-flash-400 bg-gradient-to-b from-flash-300 to-flash-400 px-1.5 text-xs font-extrabold text-midnight-900">
              {t.count}
            </span>
          )}
          {t.locked && (
            <>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">(members only)</span>
            </>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** The force's name and who is in it, as a phone shows it, with the member's chip. */
export function ForceIdentity({ className = '' }) {
  const { force, viewer, openSheet } = useForce();
  return (
    <div className={`flex min-h-[44px] items-center gap-2.5 ${className}`}>
      <ForceBadge force={force} className="h-10 w-10 rounded-xl" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] font-bold leading-[23px] tracking-tight text-midnight-900">{force.name}</h1>
        <div className="flex items-center justify-between gap-2">
          <MembersLink faces="h-[18px] w-[18px] text-[9px]" />
          {viewer.isMember && (
            <button
              type="button"
              onClick={() => openSheet('member')}
              aria-label="You are a member"
              className="rf-line flex h-6 min-h-0 min-w-0 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-midnight-900 pl-[7px] pr-[9px] text-[13px] font-bold leading-[19px] text-midnight-900"
            >
              <Check className="h-[13px] w-[13px]" strokeWidth={3} aria-hidden="true" />
              Member
            </button>
          )}
        </div>
        {!force.isActive && <p className="mt-1 inline-flex rounded-full bg-midnight-100 px-2.5 py-0.5 text-[13px] font-medium text-midnight-700">Waiting to be activated</p>}
      </div>
    </div>
  );
}

/**
 * "Join the force" for someone who is not a member, with what went wrong if it did. It said "Join to help"
 * until someone looking at a lost dog could not tell it from "Help search" (founder, 2026-12-27: "Now, how do
 * I help? Do I join that, or do I click the help button").
 */
export function JoinButton({ size = 'lg', className = '' }) {
  const { join, joining, joinError } = useForce();
  return (
    <>
      <Lit
        onClick={join}
        disabled={joining}
        size={size}
        tone="ink"
        className={className}
        icon={joining ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <UserPlus className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />}
      >
        Join the force
      </Lit>
      {joinError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {joinError}
        </p>
      )}
    </>
  );
}

export default function ForceShell({ data, children }) {
  const { force, members, pets, seen = [], needsCount, viewer, onDuty = 0 } = data;
  const router = useRouter();
  const pathname = usePathname() || '';
  const wide = useWide();
  const [shown, setShown] = useState(() => new Set(['lost', 'found', 'seen']));
  const [sheet, setSheet] = useState(null); // members | join | member | share
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [dutyUntil, setDutyUntil] = useState(viewer.onDutyUntil || null);
  const [dutyBusy, setDutyBusy] = useState(false);
  const [dutyError, setDutyError] = useState('');

  useEffect(() => setDutyUntil(viewer.onDutyUntil || null), [viewer.onDutyUntil]);

  const base = `/rescue-forces/${force.id}`;
  // The pet that is open, if the address is a pet's (see the note at the top).
  const petRef = petInPath(pathname);
  const [petTitle, setPetTitle] = useState('');
  const onPets = pathname === base || Boolean(petRef);
  const shareUrl = `${getBaseUrl()}${base}`;
  const shareText = `${force.name}: neighbors who help find lost pets${force.city ? ` in ${force.city}` : ''}.`;
  // The count the page was read with, moved by this person's own switch until the next read.
  const onDutyNow = Math.max(0, onDuty - (viewer.onDutyUntil ? 1 : 0) + (dutyUntil ? 1 : 0));

  // Open a pet in place. From the force's own view that is a new step in the browser's history, marked so
  // "The whole area" can step back over it; from one pet to the next it replaces the step, so Back still
  // leaves for the force.
  // `search`: open the pet with its search started, on the page ('1': the area to search next; an area's key:
  // that area). `seen`: open it with a sighting started. The pet's page reads both from the address
  // (app/lib/areaSearch.js, searchAsked; ?seen=1).
  // `take`: the slide on this page, which takes that area as the pet opens. That is not in the address.
  const openPet = useCallback(
    (caseNumber, { search = '', seen = false, take = false } = {}) => {
      if (!caseNumber || typeof window === 'undefined') return;
      if (take && search) askTake(caseNumber);
      const url = `${petPath(caseNumber)}${seen ? '?seen=1' : search ? `?search=${encodeURIComponent(search)}` : ''}`;
      if (petInPath(window.location.pathname)) window.history.replaceState({ rfFromForce: Boolean(window.history.state?.rfFromForce) }, '', url);
      else window.history.pushState({ rfFromForce: true }, '', url);
    },
    []
  );
  const closePet = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (window.history.state?.rfFromForce) window.history.back();
    else window.history.pushState(null, '', base);
  }, [base]);
  const petName = petRef ? petTitle || pets.find((p) => p.caseNumber === petRef)?.name || '' : '';

  const toggle = (status) =>
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });

  async function toggleDuty() {
    if (dutyBusy) return;
    setDutyBusy(true);
    setDutyError('');
    try {
      const res = await fetch(`/api/rescue-forces/${force.id}/duty`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hours: dutyUntil ? 0 : 12 }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'That did not go through. Try again in a moment.');
      setDutyUntil(body.onDutyUntil || null);
      router.refresh();
    } catch (e) {
      setDutyError(e.message);
    } finally {
      setDutyBusy(false);
    }
  }

  async function join() {
    if (!viewer.signedIn) {
      setSheet('join');
      return;
    }
    setJoining(true);
    setJoinError('');
    try {
      const res = await fetch(`/api/rescue-forces/${force.id}/join`, { method: 'POST' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not join right now. Try again in a moment.');
      }
      router.refresh();
    } catch (e) {
      setJoinError(e.message);
    } finally {
      setJoining(false);
    }
  }

  function joinFromSheet() {
    if (viewer.signedIn) {
      setSheet(null);
      join();
    } else {
      setSheet('join');
    }
  }

  async function share() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: force.name, text: shareText, url: shareUrl });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return;
      }
    }
    setSheet('share');
  }

  const context = {
    force,
    members,
    pets,
    seen,
    needsCount,
    viewer,
    shown,
    toggle,
    wide,
    join,
    joining,
    joinError,
    share,
    openSheet: setSheet,
    onDutyNow,
    duty: { until: dutyUntil, on: Boolean(dutyUntil), busy: dutyBusy, error: dutyError, toggle: toggleDuty },
    pet: { ref: petRef, open: openPet, close: closePet, setTitle: setPetTitle },
  };

  return (
    <ForceContext.Provider value={context}>
      <div className="min-h-screen bg-white">
        {/* Computer: the force, its tabs and its one action in a single row under the navbar. */}
        <div className="sticky top-16 z-30 hidden h-14 items-center gap-3 border-b border-midnight-200 bg-white px-6 lg:flex">
          {petRef ? (
            <Link
              href={base}
              prefetch={false}
              onClick={(e) => plainClick(e) && (e.preventDefault(), closePet())}
              aria-label={`Back to ${force.name}`}
              title={`Back to ${force.name}`}
              className="-ml-2 flex h-9 min-h-0 w-9 min-w-0 shrink-0 items-center justify-center rounded-lg text-midnight-500 hover:bg-midnight-50 hover:text-midnight-900"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          ) : (
            <Link href="/rescue-forces" aria-label="All Rescue Forces" title="All Rescue Forces" className="-ml-2 flex h-9 min-h-0 w-9 min-w-0 shrink-0 items-center justify-center rounded-lg text-midnight-500 hover:bg-midnight-50 hover:text-midnight-900">
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          )}
          <ForceBadge force={force} className="h-9 w-9 rounded-[10px]" />
          {petRef ? (
            // The pet is inside the force's page: the force's name is the way back, and the pet's name the place.
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2">
              <Link
                href={base}
                prefetch={false}
                onClick={(e) => plainClick(e) && (e.preventDefault(), closePet())}
                className="min-h-0 min-w-0 truncate text-[21px] font-bold leading-7 tracking-tight text-midnight-500 hover:text-midnight-900"
              >
                {force.name}
              </Link>
              <ChevronRight className="h-[18px] w-[18px] shrink-0 text-midnight-400" aria-hidden="true" />
              <span aria-current="page" className="min-w-0 max-w-[14rem] truncate text-[21px] font-bold leading-7 tracking-tight text-midnight-900">
                {petName}
              </span>
            </nav>
          ) : (
            <h1 className="min-w-0 truncate text-[21px] font-bold leading-7 tracking-tight text-midnight-900">{force.name}</h1>
          )}
          {/* The force's own page says who is in it. With a pet open the row is the way back and the tabs. */}
          {!petRef && (
            <span className="ml-2 min-w-0">
              <MembersLink withLeader />
            </span>
          )}
          {!force.isActive && <span className="shrink-0 rounded-full bg-midnight-100 px-3 py-1 text-sm font-medium text-midnight-700">Waiting to be activated</span>}
          <ForceTabs className="ml-auto shrink-0 self-stretch pl-3" />
          <div className={`ml-auto shrink-0 items-center gap-2 ${petRef ? 'hidden' : 'flex'}`}>
            {/* On the Pets tab the duty switch is on the map; on the other tabs it is here. */}
            {viewer.isMember && !onPets && <DutyInline />}
            {viewer.isMember ? (
              <Line onClick={() => setSheet('member')} strong className="!h-10 !min-h-0 !px-3.5 !text-sm" icon={<Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />}>
                Member
              </Line>
            ) : (
              <span>
                <JoinButton size="sm" />
              </span>
            )}
            <button type="button" onClick={share} aria-label={`Share ${force.name}`} className="rf-line flex h-10 min-h-0 w-10 min-w-0 shrink-0 items-center justify-center border-2 border-midnight-200 text-midnight-900">
              <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Phone, Needs and Discussion: the map leads, with the way back on it. The Pets tab lays its own out. */}
        {!onPets && (
          <div className="lg:hidden">
            <div className="relative isolate h-[200px] bg-midnight-100">
              <ForceMapSlot />
              <Link
                href="/rescue-forces"
                className="absolute left-2.5 top-2.5 z-[1000] flex h-10 items-center gap-0.5 rounded-full bg-white pl-2 pr-3.5 text-sm font-bold text-midnight-900 shadow-[0_2px_8px_rgba(15,23,42,0.25)]"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                All Rescue Forces
              </Link>
              <button type="button" onClick={share} aria-label={`Share ${force.name}`} className="absolute right-2.5 top-2.5 z-[1000] flex h-10 w-10 items-center justify-center rounded-full bg-white text-midnight-900 shadow-[0_2px_8px_rgba(15,23,42,0.25)]">
                <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </div>
            <div className="px-4 pb-3 pt-3.5">
              <ForceIdentity />
              {viewer.isMember ? (
                <div className="mt-3">
                  <DutyInline block />
                </div>
              ) : (
                <div className="mt-3">
                  <JoinButton className="w-full" />
                </div>
              )}
            </div>
            <ForceTabs className="sticky top-16 z-30 h-12 border-b border-midnight-200 bg-white" />
          </div>
        )}

        {children}
      </div>

      <MembersSheet open={sheet === 'members'} onClose={() => setSheet(null)} force={force} members={members} onJoin={viewer.isMember ? null : joinFromSheet} />
      {viewer.isMember && <MemberMenu open={sheet === 'member'} onClose={() => setSheet(null)} force={force} viewer={viewer} />}
      <JoinForceSheet open={sheet === 'join'} onClose={() => setSheet(null)} force={force} signedIn={viewer.signedIn} />
      <ShareSheet open={sheet === 'share'} onClose={() => setSheet(null)} url={shareUrl} title={force.name} text={shareText} />
    </ForceContext.Provider>
  );
}
