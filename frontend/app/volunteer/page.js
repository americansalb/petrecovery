'use client';

/**
 * Volunteer: the door for a person who wants to help (2026-12).
 *
 * Until this page the only way in for a helper was the Rescue Forces
 * directory, a list of groups. A helper is looking for a pet to help, so
 * this page leads with the pets missing near them, each with "Help search"
 * (the search screen's join card) and "I've seen". When nobody is missing
 * nearby it says so and offers the one thing that helps: be told next time.
 * The town's Rescue Force comes third.
 *
 * One yellow thing: the first pet's "Help search" when a pet is missing
 * near the visitor, and "Choose my area" when nobody is.
 * Plan: docs/LAUNCH_PLAN_2026-12.md.
 */

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/components/ui';
import MissingCard from '@/app/components/home/MissingCard';
import FindYourForce from '@/app/components/home/FindYourForce';
import { TownLine, townLabel, useMissingNear, useTown } from '@/app/components/home/Town';

const heading = 'font-display font-extrabold tracking-[-0.03em]';

// What a helper does, in the order they do it. The words follow the search
// screen (app/mission-control): an area of ground, never a street to walk.
const WHAT_YOU_DO = [
  ['You are given one area of ground', 'About 30 to 45 minutes, near where the pet was lost.'],
  ['You say what you covered', 'How long you looked and what you could not reach. The owner sees it.'],
  ['If you see the pet, you say where', 'The owner gets the place and the time right away.'],
];

export default function VolunteerPage() {
  const { town, ready, setTown } = useTown();
  const { loading, pets } = useMissingNear(town, ready, 6);
  const label = townLabel(town);
  const waiting = !ready || loading;
  const quiet = !waiting && pets.length === 0;

  return (
    <div className="bg-white">
      <section className="border-b border-midnight-200">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 pb-8 pt-4 md:px-6 md:pb-12 md:pt-8">
          <TownLine town={town} ready={ready} setTown={setTown} />
          <h1 className={cn(heading, 'text-[36px] leading-[1.04] text-midnight-900 md:text-[56px]')}>
            Help find lost pets near you
          </h1>
          <p className="max-w-[620px] text-[17px] leading-relaxed text-midnight-600 md:text-xl">
            Pick a pet and you are given one area of ground to search. If you saw a pet, say where.
          </p>
        </div>
      </section>

      <section className="bg-midnight-50 py-8 md:py-12">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-5 md:px-6">
          <h2 className={cn(heading, 'text-2xl text-midnight-900 md:text-[32px]')}>
            {label ? `Missing near ${label}` : 'Missing right now'}
          </h2>
          {waiting ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[380px] rounded-2xl bg-midnight-100" />
              ))}
            </div>
          ) : quiet ? (
            <p className="rounded-2xl border border-midnight-200 bg-white p-6 font-display text-xl font-bold leading-7 text-midnight-900 md:p-8 md:text-2xl">
              {label ? `Nobody is reported missing near ${label} right now.` : 'Set your town to see who is missing near you.'}
            </p>
          ) : (
            <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
              {pets.map((m, i) => (
                <MissingCard key={m.caseNumber} m={m} help primary={i === 0} />
              ))}
            </div>
          )}
          <Link
            href="/lost-and-found"
            className="inline-flex min-h-[44px] items-center gap-2 self-start text-base font-bold text-midnight-900 underline underline-offset-4"
          >
            All lost and found pets <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section id="tell-me" className="scroll-mt-20 border-y border-midnight-200 bg-white py-10 md:py-14">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 md:flex-row md:items-center md:justify-between md:gap-10 md:px-6">
          <div className="flex max-w-[640px] flex-col gap-2">
            <h2 className={cn(heading, 'text-2xl text-midnight-900 md:text-[32px]')}>Be told when a pet is lost near you</h2>
            <p className="text-base leading-relaxed text-midnight-600 md:text-lg">
              Choose your area. You get a notification on this site when a pet is reported lost inside it.
            </p>
          </div>
          <Link
            href="/patrol/join"
            className={cn(
              'inline-flex h-[54px] shrink-0 items-center justify-center gap-2.5 rounded-xl px-6 text-[17px] font-bold transition-colors',
              quiet ? 'bg-flash-400 text-midnight-900 hover:bg-flash-300' : 'bg-midnight-900 text-white hover:bg-midnight-800'
            )}
          >
            Choose my area <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="bg-midnight-900 py-12 text-white md:py-20">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 md:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
          <div className="flex flex-col gap-5 lg:max-w-[580px] lg:flex-1">
            <h2 className={cn(heading, 'text-[28px] leading-[1.08] text-white md:text-[40px]')}>What you do when you help</h2>
            <ol className="flex flex-col gap-4">
              {WHAT_YOU_DO.map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/40 text-base font-bold tabular-nums">
                    {i + 1}
                  </span>
                  <span className="flex flex-col gap-0.5 pt-1">
                    <strong className="text-lg font-bold leading-6">{title}</strong>
                    <span className="text-[15px] leading-relaxed text-white/80 md:text-base">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <FindYourForce />
        </div>
      </section>
    </div>
  );
}
