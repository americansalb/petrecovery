'use client';

/**
 * The record of one area, opened by clicking it on the map: where it is
 * and every search of it, one sentence each, with when, who (for whoever
 * is sent names), how long and how much of it was covered. Founder,
 * 2026-11-13: "You can mark an area as searched but never know when it
 * was searched etc?"
 *
 * Whoever runs the search can put an area down as searched when someone
 * searched it without the site. Nothing here hands an area to anyone.
 */
import { useState } from 'react';
import { areaName, areaStatus, isSeenCircle, searchLog } from '@/app/lib/searchRecord';
import { Plain, Quiet, Wrong } from './ui';

export default function AreaRecord({ area, runs = false, leads = false, timeZone = null, now = Date.now(), act, onClose }) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const log = searchLog(area, { timeZone, now });
  const put = async () => {
    setBusy(true);
    setWrong('');
    const out = await act({ unit: 'area', id: area.id, action: 'walked' });
    setBusy(false);
    if (out.error) setWrong(out.error);
  };
  return (
    <aside className="absolute bottom-4 left-4 z-[500] max-h-[60%] w-[380px] max-w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-midnight-300 bg-white p-4 shadow-lg" aria-label={`${area.name}, its record`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[18px] font-bold leading-6 text-midnight-900">{areaName(area, now)}</h2>
        <Quiet onClick={onClose}>Close</Quiet>
      </div>
      {area.reach ? <p className="text-[14px] leading-[21px] text-midnight-600">{area.reach}</p> : null}
      {log.length ? (
        <ul className="mt-3 space-y-2">
          {log.map((line, i) => (
            <li key={i} className="text-[14px] leading-[21px] text-midnight-800">
              {line}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[15px] font-semibold leading-[22px] text-midnight-900">{areaStatus(area, now)}</p>
      )}
      {area.status === 'IN_PROGRESS' && log.length ? <p className="mt-2 text-[14px] font-semibold leading-[21px] text-midnight-900">{areaStatus(area, now)}</p> : null}
      {runs && leads && !isSeenCircle(area) ? (
        <div className="mt-4">
          <Plain onClick={put} busy={busy}>
            Put down as searched
          </Plain>
          <p className="mt-2 text-[13px] leading-[19px] text-midnight-500">For a search done without the site. It goes on the record with the time and your name.</p>
          <Wrong>{wrong}</Wrong>
        </div>
      ) : null}
    </aside>
  );
}
