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
import { Label, Panel, Plain, Quiet, Wrong } from './ui';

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
    <Panel as="aside" className="mc-in absolute bottom-[92px] right-3 max-h-[50%] w-[360px] max-w-[calc(100%-1.5rem)] overflow-y-auto p-5 lg:right-[84px]" aria-label={`${area.name}, its record`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Label>{areaStatus(area, now)}</Label>
          <h2 className="mt-1 text-[20px] font-extrabold leading-6 tracking-tight text-white">{areaName(area, now)}</h2>
        </div>
        <Quiet onClick={onClose}>Close</Quiet>
      </div>
      {area.reach ? <p className="mt-1 text-[13px] leading-[19px] text-midnight-300">{area.reach}</p> : null}
      {log.length ? (
        <ul className="mt-3 space-y-2 border-t border-white/10 pt-3">
          {log.map((line, i) => (
            <li key={i} className="text-[13px] leading-[19px] text-midnight-200">
              {line}
            </li>
          ))}
        </ul>
      ) : null}
      {runs && leads && !isSeenCircle(area) ? (
        <div className="mt-4">
          <Plain onClick={put} busy={busy}>
            Put down as searched
          </Plain>
          <p className="mt-2 text-[12px] leading-[18px] text-midnight-400">For a search done without the site. It goes on the record with the time and your name.</p>
          <Wrong>{wrong}</Wrong>
        </div>
      ) : null}
    </Panel>
  );
}
