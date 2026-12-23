'use client';

/**
 * The search for one pet, from a blank page (founder, 2026-12-23).
 *
 * This is the whole of it for now: the pet named in the link, and the way
 * back to its page, where a sighting is reported and the owner is reached.
 * The owner's screen and the helper's screen are built on top of this.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

export default function Search() {
  const params = useSearchParams();
  const mission = params.get('mission') || params.get('caseId') || '';
  const [picture, setPicture] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!mission) return undefined;
    let live = true;
    fetch(`/api/mission/${encodeURIComponent(mission)}/picture`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data) => live && setPicture(data))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [mission]);

  const name = picture?.pet?.name || 'this pet';
  const back = picture?.caseNumber ? `/cases/${encodeURIComponent(picture.caseNumber)}` : '/lost-and-found';

  return (
    <main className="mx-auto min-h-screen max-w-xl bg-white px-6 py-10 text-slate-900">
      <Link href={back} className="text-sm text-slate-600 underline underline-offset-4">
        {picture ? `Back to ${name}'s page` : 'Back to Lost & Found'}
      </Link>
      <h1 className="mt-6 text-3xl font-bold">{!mission || failed ? 'This link does not match a pet' : picture ? `The search for ${name}` : 'Loading'}</h1>
      {picture && (
        <p className="mt-3 text-base leading-7 text-slate-700">
          This screen is being rebuilt. To report a sighting or reach {picture.owner?.firstName || 'the owner'}, use {name}&apos;s page.
        </p>
      )}
    </main>
  );
}
