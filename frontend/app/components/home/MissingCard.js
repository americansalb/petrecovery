'use client';

/**
 * A missing pet as a card: photo, name, where and when, and one thing to do.
 * On the homepage that is "I've seen Max"; on the Volunteer page (`help`) it
 * is "Help search", which opens the search screen's join card, with "I've
 * seen" as the quiet second way. `primary` makes that button the page's one
 * yellow thing.
 */

import { useState } from 'react';
import Link from 'next/link';
import { Clock, Eye, MapPin } from 'lucide-react';
import { SpeciesIcon } from '@/app/components/icons/SpeciesIcons';
import { cn } from '@/components/ui';
import { casePlace } from '@/app/lib/caseLabels';

// "Last seen 3 days ago", in words a person reads at a glance.
export function lastSeenText(date) {
  if (!date) return 'Recently reported';
  const hours = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
  if (hours < 1) return 'Last seen just now';
  if (hours < 24) return `Last seen ${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `Last seen ${days} day${days === 1 ? '' : 's'} ago`;
}

// Muted per-species tints keep photo-less cards from reading as one grey wall.
const SPECIES_TINT = {
  DOG: 'bg-amber-50 text-amber-700',
  CAT: 'bg-orange-50 text-orange-700',
  BIRD: 'bg-sky-50 text-sky-700',
  RABBIT: 'bg-rose-50 text-rose-700',
};

/**
 * A pet's photo, or a drawn placeholder in a quiet tint of its species when
 * there is no photo or the file does not load. Never a broken-image mark and
 * never an empty grey box.
 */
export function PetPhoto({ m, className = '', iconSize = 30 }) {
  const [broken, setBroken] = useState(false);
  const sp = (m.petSpecies || '').toUpperCase();
  const show = m.petPhotoUrl && !broken;
  return (
    <span className={cn('flex items-center justify-center overflow-hidden', show ? 'bg-midnight-100' : SPECIES_TINT[sp] || 'bg-midnight-100 text-midnight-500', className)}>
      {show ? (
        <img src={m.petPhotoUrl} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <SpeciesIcon species={m.petSpecies} size={iconSize} className="text-current" />
      )}
    </span>
  );
}

export default function MissingCard({ m, help = false, primary = false }) {
  const sp = (m.petSpecies || '').toUpperCase();
  const speciesWord = sp ? sp.charAt(0) + sp.slice(1).toLowerCase() : 'Pet';
  const named = m.petName && !/^unknown/i.test(m.petName);
  const name = named ? m.petName : speciesWord;
  const href = `/cases/${m.caseNumber}`;

  return (
    <article className="w-[248px] shrink-0 snap-start md:w-auto flex flex-col bg-white border border-midnight-200 rounded-2xl overflow-hidden">
      <Link href={href} className="relative block" tabIndex={-1} aria-hidden="true">
        <PetPhoto m={m} className="aspect-[4/3]" iconSize={56} />
        <span className="absolute top-2.5 left-2.5 md:top-3 md:left-3 rounded-full bg-white text-[#9F1D12] text-[11px] md:text-xs font-bold uppercase tracking-[0.08em] px-2.5 py-1">
          Missing
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2.5 p-3.5 md:gap-3 md:p-[18px] md:pb-5">
        <h3 className={cn('font-display', 'text-[22px] md:text-2xl font-bold tracking-[-0.02em] text-midnight-900 truncate')}>
          <Link href={href} className="hover:underline underline-offset-4">{name}</Link>
        </h3>
        <div className="flex flex-col gap-1 md:gap-1.5 text-sm md:text-[15px] text-midnight-600">
          <span className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 shrink-0" />
            <span className="truncate">{casePlace(m)}</span>
          </span>
          <span className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            {lastSeenText(m.lastSeenAt)}
          </span>
        </div>
        {help ? (
          <div className="mt-auto flex flex-col gap-1">
            {/* &action=walk opens the search screen's join card (app/mission-control). */}
            <Link
              href={`/mission-control?mission=${encodeURIComponent(m.caseNumber)}&action=walk`}
              className={cn(
                'flex items-center justify-center gap-2 h-12 px-3 rounded-xl text-[15px] font-bold transition-colors',
                primary ? 'bg-flash-400 hover:bg-flash-300 text-midnight-900' : 'bg-midnight-900 hover:bg-midnight-800 text-white'
              )}
            >
              <span className="truncate">Help search for {named ? m.petName : `this ${speciesWord.toLowerCase()}`}</span>
            </Link>
            <Link
              href={`${href}?seen=1`}
              className="flex items-center justify-center gap-2 min-h-[44px] text-[15px] font-semibold text-midnight-700 underline underline-offset-4 hover:text-midnight-900"
            >
              <Eye className="w-[18px] h-[18px] shrink-0 text-orange-600" />
              I&apos;ve seen {named ? m.petName : `this ${speciesWord.toLowerCase()}`}
            </Link>
          </div>
        ) : (
          /* ?seen=1 opens the case page's sighting sheet straight away */
          <Link
            href={`${href}?seen=1`}
            className="mt-auto flex items-center justify-center gap-2 h-11 md:h-[46px] px-3 rounded-xl bg-midnight-900 hover:bg-midnight-800 text-white text-[15px] font-bold transition-colors"
          >
            <Eye className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate">I&apos;ve seen {named ? m.petName : `this ${speciesWord.toLowerCase()}`}</span>
          </Link>
        )}
      </div>
    </article>
  );
}
