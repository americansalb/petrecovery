'use client';

/**
 * One flyer, or one home somebody asked at, opened by clicking its mark
 * on the map: when, and by whom for whoever is sent names. The person who
 * put the mark there, and whoever runs the search, can take it off again
 * (a flyer that came down, or a click in the wrong place).
 */
import { useState } from 'react';
import { agoShort } from '@/app/lib/searchRecord';
import { dayAndTime } from '@/app/lib/timeWords';
import { Label, Panel, Plain, Quiet, Wrong } from './ui';

export default function PinRecord({ pin, removes = false, timeZone = null, now = Date.now(), unmark, onClose }) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const flyer = pin.kind === 'FLYERS';
  const title = flyer ? 'A flyer is up here' : 'Somebody asked here';
  const take = async () => {
    setBusy(true);
    setWrong('');
    const out = await unmark(pin.id);
    setBusy(false);
    if (out.error) setWrong(out.error);
    else onClose();
  };
  return (
    <Panel as="aside" className="mc-in absolute bottom-[92px] right-3 w-[320px] max-w-[calc(100%-1.5rem)] p-5 lg:right-[84px]" aria-label={title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Label>{agoShort(pin.at, now)}</Label>
          <h2 className="mt-1 text-[20px] font-extrabold leading-6 tracking-tight text-white">{title}</h2>
        </div>
        <Quiet onClick={onClose}>Close</Quiet>
      </div>
      <p className="mt-1 text-[14px] leading-[20px] text-midnight-300">{[pin.by ? `By ${pin.by}` : '', dayAndTime(pin.at, timeZone, now)].filter(Boolean).join(', ')}</p>
      {removes ? (
        <div className="mt-4">
          <Plain onClick={take} busy={busy}>
            Take it off the map
          </Plain>
          <Wrong>{wrong}</Wrong>
        </div>
      ) : null}
    </Panel>
  );
}
