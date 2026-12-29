'use client';

/**
 * One animal someone saw and nobody has, on the Lost & Found board: the
 * shape of a pet's card (./PetCard.js), with its own page behind it
 * (app/seen/[id]). There is no name, no owner and nobody to call.
 */
import { useState } from 'react';
import Link from 'next/link';
import { Clock, MapPin } from 'lucide-react';
import { SpeciesIcon } from '@/app/components/icons/SpeciesIcons';
import PetStatusDot from '@/app/components/PetStatusDot';
import { seenWhen } from '@/app/lib/seenWords';

export default function SeenCard({ animal }) {
  const [failed, setFailed] = useState(false);
  return (
    <Link
      href={`/seen/${animal.id}`}
      className="group flex gap-4 overflow-hidden rounded-2xl bg-white p-3 ring-1 ring-midnight-200 transition hover:shadow-lg hover:ring-midnight-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400 sm:flex-col sm:gap-0 sm:p-0"
    >
      <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-midnight-100 sm:aspect-[4/3] sm:h-auto sm:w-full sm:rounded-none">
        {animal.photo && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={animal.photo} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-midnight-400">
            <SpeciesIcon species={animal.species} size={34} />
            <span className="text-xs">No photo</span>
          </div>
        )}
        <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-midnight-900 shadow-sm">
          <PetStatusDot status="seen" />
          Seen
        </span>
      </div>
      <div className="min-w-0 flex-1 py-0.5 sm:p-4">
        <h3 className="truncate text-lg font-semibold text-midnight-900">{animal.title}</h3>
        <p className="truncate text-sm text-midnight-500">Not caught</p>
        <ul className="mt-2 space-y-1 text-sm text-midnight-600">
          {animal.place && (
            <li className="flex min-w-0 items-center gap-1.5">
              <MapPin size={14} className="shrink-0 text-midnight-400" aria-hidden="true" />
              <span className="truncate">Near {animal.place}</span>
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <Clock size={14} className="shrink-0 text-midnight-400" aria-hidden="true" />
            {seenWhen(animal.lastSeenAt)}
          </li>
        </ul>
      </div>
    </Link>
  );
}
