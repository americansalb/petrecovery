'use client';

/**
 * Homepage: three doors and your town.
 *
 * The first screen offers the three things a person arrives to say: my pet
 * is lost, I found a pet, I want to help. The third door is new (2026-12):
 * helping was the fourth section down, which left half of the site's
 * purpose, connecting people who want to help with people who need it, off
 * the first screen. Beside the doors is the visitor's own town: the pets
 * missing near it, or a plain line when nobody is, with the way to be told
 * next time (app/components/home/Town.js).
 *
 * One yellow thing on the screen, and it is the next step for the person in
 * the most trouble: "My pet is lost". The live numbers stay: how many pets
 * are waiting to come home, in a line whose height is held from the first
 * paint, and how many neighbors are ready to search once that is 25 or more.
 * Plan: docs/LAUNCH_PLAN_2026-12.md.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, HandHeart, Users } from 'lucide-react';
import { cn } from '@/components/ui';
import FindYourForce from '@/app/components/home/FindYourForce';
import { NearYou, TownLine, useTown } from '@/app/components/home/Town';

const heading = 'font-display font-extrabold tracking-[-0.03em]';

/* --------------------------------- Hero ---------------------------------- */

// One door per situation, in one bordered group. The first is the page's one
// yellow thing. The dot is the pet color of the report it opens
// (app/lib/petColors.js): red lost, blue found.
const DOORS = [
  {
    href: '/report/new',
    title: 'My pet is lost',
    body: 'Start a search. 7 short steps, no account.',
    dot: 'bg-red-600',
    primary: true,
  },
  {
    href: '/report/found',
    title: 'I found a pet',
    body: 'Add a photo and the place. You see lost pets nearby that match.',
    dot: 'bg-sky-600',
  },
  {
    href: '/volunteer',
    title: 'I want to help',
    body: 'See who is missing near you and search one area of ground.',
    icon: HandHeart,
  },
];

function Doors() {
  return (
    <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-midnight-900 bg-white">
      {DOORS.map(({ href, title, body, dot, icon: Icon, primary }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            'group flex min-h-[84px] flex-1 items-center gap-4 border-b border-midnight-900 px-5 py-4 last:border-b-0 md:min-h-[96px] md:px-6',
            primary ? 'bg-flash-400 hover:bg-flash-300' : 'bg-white hover:bg-midnight-50'
          )}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center" aria-hidden="true">
            {Icon ? <Icon className="h-6 w-6 text-midnight-900" /> : <span className={cn('h-3 w-3 rounded-full', dot)} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn(heading, 'block text-[24px] leading-7 text-midnight-900 md:text-[28px] md:leading-8')}>{title}</span>
            <span className={cn('mt-0.5 block text-[15px] leading-5 md:text-base', primary ? 'text-midnight-900' : 'text-midnight-600')}>{body}</span>
          </span>
          <ArrowRight className="h-6 w-6 shrink-0 text-midnight-900 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

function Hero({ town, ready, setTown, openCount, neighbors }) {
  return (
    <section className="border-b border-midnight-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 pb-10 pt-4 md:gap-9 md:px-6 md:pb-16 md:pt-8">
        <div className="flex flex-col gap-3 md:gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <TownLine town={town} ready={ready} setTown={setTown} />
            {/* The count arrives after the page does. Its line is held from the first paint, so the headline and
                "My pet is lost" under it do not jump down under a finger when it lands (it moved them 62px, about
                1.7 s in, on a phone). */}
            <div className="h-9 md:h-10 flex items-center">
              {openCount > 0 && (
                <Link
                  href="/lost-and-found"
                  className="inline-flex h-9 md:h-10 items-center gap-2 md:gap-2.5 whitespace-nowrap rounded-full bg-[#FDECEA] hover:bg-[#FBDDD9] text-[#9F1D12] text-sm md:text-[15px] font-semibold pl-3 pr-3.5 md:pl-3.5 md:pr-4 transition-colors"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5372A] animate-pulse-soft shrink-0" />
                  <span>
                    {openCount} {openCount === 1 ? 'pet is' : 'pets are'} waiting to come home
                    <span className="hidden md:inline"> right now</span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              )}
            </div>
          </div>
          <h1 className={cn(heading, 'text-[40px] leading-[1.02] text-midnight-900 md:text-[clamp(48px,5.6vw,76px)]')}>
            Search and rescue for lost pets
          </h1>
          <p className="max-w-[640px] text-[17px] leading-relaxed text-midnight-600 md:text-xl">
            A lost pet gets a search: a circle of ground split into areas. People nearby each search one.
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <div className="flex flex-col gap-4">
            <Doors />
            {/* Only brag once the numbers reassure; a small count reads as an
                empty room, so below 25 the row says who searches instead. */}
            <ul className="flex flex-wrap gap-x-[18px] gap-y-2 text-sm font-medium text-midnight-600 md:gap-x-7 md:text-[15px]">
              <li className="inline-flex items-center gap-1.5 md:gap-2">
                <CheckCircle2 className="w-4 h-4 md:w-[18px] md:h-[18px] text-emerald-700" /> Free to use
              </li>
              <li className="inline-flex items-center gap-1.5 md:gap-2">
                <Clock className="w-4 h-4 md:w-[18px] md:h-[18px] text-emerald-700" /> Takes a few minutes
              </li>
              <li className="inline-flex items-center gap-1.5 md:gap-2">
                <Users className="w-4 h-4 md:w-[18px] md:h-[18px] text-emerald-700" />
                {neighbors ? `${neighbors.toLocaleString()} neighbors ready to search` : 'Powered by neighbors near you'}
              </li>
            </ul>
          </div>
          {/* Under the doors on a phone, beside them on a computer: it waits for data and they do not. */}
          <NearYou town={town} ready={ready} />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ How it works ------------------------------ */

// What actually happens, step by step. Members are not alerted: the report
// is posted in the force's discussion, where they see it.
const STEPS = [
  {
    title: 'Tell us where and when',
    body: 'Where and when they were last seen, and a photo. The report goes on the Lost & Found board.',
  },
  {
    title: "Your town's Rescue Force gets it",
    body: "It is posted in the force's discussion, where its members see it.",
  },
  {
    title: 'Members search from Mission Control',
    body: 'Each helper is given one area of ground to search. A sighting reaches you with the place and the time.',
  },
];

function HowItWorks() {
  return (
    <section className="bg-[#F4F6FA] py-14 md:py-28">
      <div className="max-w-[1200px] mx-auto px-5 md:px-6 flex flex-col lg:flex-row lg:items-center gap-8 lg:gap-16">
        <div className="lg:flex-1 flex flex-col gap-6 md:gap-8">
          <h2 className={cn(heading, 'text-[30px] leading-[1.08] md:text-[clamp(32px,3.4vw,48px)] md:leading-[1.05] text-midnight-900')}>
            How a search works
          </h2>
          <ol className="flex flex-col">
            {STEPS.map(({ title, body }, i) => {
              const last = i === STEPS.length - 1;
              return (
                <li key={title} className="flex gap-4 md:gap-5">
                  <span className="flex flex-col items-center shrink-0">
                    <span className="w-[38px] h-[38px] md:w-11 md:h-11 rounded-full bg-flash-400 text-midnight-900 font-extrabold text-base md:text-lg flex items-center justify-center">
                      {i + 1}
                    </span>
                    {!last && <span className="flex-1 min-h-[20px] border-l-2 border-dashed border-midnight-300 my-1.5" aria-hidden="true" />}
                  </span>
                  <span className={cn('flex flex-col gap-1 md:gap-1.5 pt-1.5 md:pt-2', !last && 'pb-5 md:pb-7')}>
                    <strong className="text-lg md:text-xl font-bold text-midnight-900">{title}</strong>
                    <span className="text-[15px] md:text-base leading-relaxed text-midnight-600">{body}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/report/new"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 h-[52px] px-6 rounded-full bg-flash-400 hover:bg-flash-300 text-midnight-900 font-bold text-[17px] transition-colors"
            >
              Start a search <ArrowRight className="w-5 h-5" />
            </Link>
            <Link href="/report/found" className="hidden sm:inline py-3 font-bold text-midnight-900 underline-offset-4 hover:underline">
              I found a pet
            </Link>
          </div>
        </div>
        <figure className="lg:flex-[1.5] flex flex-col gap-2.5 md:gap-3.5">
          <div className="rounded-2xl md:rounded-[20px] overflow-hidden bg-midnight-900 shadow-[0_40px_80px_-40px_rgba(15,23,42,0.5)] ring-1 ring-midnight-900/10">
            <img
              src="/landing/mission-control.jpg"
              alt="Mission Control on a desktop: a map of a search for a lost dog, drawn as a circle of ground round where the dog was lost, in five areas of ground. The two areas that have been searched are green, the area being searched has a dashed edge and its helper's first name, the area given out next has the heaviest outline, and an orange circle shows where the dog was just seen, with the name of the helper who went there. On the left is what needs the owner: the sighting, and a helper who has no area yet. On the right are the four people helping and what each is doing."
              className="w-full h-auto"
              loading="lazy"
            />
          </div>
          <figcaption className="text-sm md:text-[15px] text-midnight-600 text-center">
            Mission Control, the live map your Rescue Force searches from.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

/* ------------------------------ For helpers ------------------------------ */

function Helpers({ neighbors }) {
  return (
    <section className="bg-midnight-900 py-14 text-white md:py-24">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 md:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <div className="flex flex-col gap-4 lg:max-w-[580px] lg:flex-1">
          <h2 className={cn(heading, 'text-[30px] leading-[1.08] text-white md:text-[clamp(32px,3.4vw,48px)] md:leading-[1.05]')}>
            Help find lost pets in your town
          </h2>
          <p className="text-base leading-relaxed text-white/80 md:text-lg">
            Join your town&apos;s Rescue Force. Members see each pet reported lost in their area and help
            search for it. Joining costs nothing.
          </p>
          {neighbors && (
            <p className="inline-flex items-center gap-3 text-[15px] font-semibold md:text-base">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-flash-400/15 text-flash-400 md:h-10 md:w-10">
                <Users className="h-[18px] w-[18px] md:h-5 md:w-5" />
              </span>
              {neighbors.toLocaleString()} neighbors ready to search
            </p>
          )}
          <Link
            href="/volunteer"
            className="inline-flex min-h-[48px] items-center gap-2 self-start text-[17px] font-bold text-white underline underline-offset-4"
          >
            See who is missing near you <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
        <FindYourForce />
      </div>
    </section>
  );
}

/* ------------------------- Health Book and shelters ----------------------- */

const MORE = [
  {
    href: '/care',
    title: 'Health Book',
    body: 'Medications, vaccines and weight for your pet. The same profile starts the search if they are ever lost.',
    cta: 'Start a Health Book',
  },
  {
    href: '/for-shelters',
    title: 'For shelters and rescues',
    body: 'A roster, health records and strays checked against local lost-pet reports. What shelters pay: $0.',
    cta: 'See what is included',
  },
];

function MoreLanes() {
  return (
    <section className="bg-white py-12 md:py-20">
      <div className="mx-auto grid max-w-[1200px] gap-4 px-5 md:grid-cols-2 md:gap-6 md:px-6">
        {MORE.map(({ href, title, body, cta }) => (
          <Link
            key={href}
            href={href}
            className="group flex flex-col gap-2 rounded-2xl border border-midnight-200 p-6 hover:border-midnight-900 md:p-8"
          >
            <h2 className={cn(heading, 'text-2xl text-midnight-900 md:text-[28px]')}>{title}</h2>
            <p className="text-base leading-relaxed text-midnight-600">{body}</p>
            <span className="mt-2 inline-flex items-center gap-2 text-base font-bold text-midnight-900 underline-offset-4 group-hover:underline">
              {cta} <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function HomePage() {
  const { town, ready, setTown } = useTown();
  // Live numbers from /api/public/metrics: the pets waiting, and the people signed up to search.
  const [metrics, setMetrics] = useState(null);
  useEffect(() => {
    fetch('/api/public/metrics')
      .then((r) => (r.ok ? r.json() : null))
      .then(setMetrics)
      .catch(() => {});
  }, []);
  const openCount = Number(metrics?.open_cases) || 0;
  const volunteers = Number(metrics?.total_volunteers) || 0;
  const neighbors = volunteers >= 25 ? volunteers : null;

  // The global SiteFooter renders below this page.
  return (
    <div className="bg-white">
      <Hero town={town} ready={ready} setTown={setTown} openCount={openCount} neighbors={neighbors} />
      <HowItWorks />
      <Helpers neighbors={neighbors} />
      <MoreLanes />
    </div>
  );
}
