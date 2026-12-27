'use client';

/**
 * On duty, off duty: one switch for a member of the force, in the two
 * places it is shown. On the Pets tab it floats on the map (DutyPill), and
 * the area lights up while it is on. On the other tabs it sits in the bar,
 * or in a row on a phone (DutyInline). The state and the request are
 * ./ForceShell.js's, so every copy of the switch agrees.
 *
 * The hour duty ends is the reader's own clock, so it is written once the
 * page is in their browser, not on the server.
 */

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useForce } from './forceContext';
import { Avatar } from './MembersSheet';

function untilText(iso) {
  const d = new Date(iso);
  const h = d.getHours();
  const m = d.getMinutes();
  const today = new Date().toDateString() === d.toDateString();
  return `${today ? '' : `${d.toLocaleDateString('en-US', { weekday: 'short' })} `}${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

function useDutyWords() {
  const { duty } = useForce();
  const [until, setUntil] = useState('');
  useEffect(() => setUntil(duty.until ? untilText(duty.until) : ''), [duty.until]);
  return {
    title: duty.on ? (until ? `On duty until ${until}` : 'On duty') : 'Off duty',
    note: duty.on ? 'A sighting wakes your phone.' : 'Go on duty and a sighting wakes your phone.',
  };
}

/** The switch itself: a track that glows while it is on. */
function Switch({ dark = false }) {
  const { duty } = useForce();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={duty.on}
      aria-label="On duty"
      onClick={duty.toggle}
      disabled={duty.busy}
      className="flex h-[34px] min-h-0 w-14 shrink-0 items-center rounded-full p-1 transition disabled:opacity-60"
      style={{
        justifyContent: duty.on ? 'flex-end' : 'flex-start',
        background: duty.on ? 'linear-gradient(#fde047, #facc15)' : dark ? '#334155' : '#94a3b8',
        boxShadow: duty.on ? '0 0 18px rgba(250,204,21,0.7), inset 0 1px 2px rgba(161,98,7,0.4)' : 'inset 0 1px 3px rgba(0,0,0,0.45)',
      }}
    >
      <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-gradient-to-b from-white to-midnight-200 shadow-[0_1px_3px_rgba(0,0,0,0.35)]">
        {duty.busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-midnight-700" aria-hidden="true" />}
      </span>
    </button>
  );
}

/** Who is on duty now: their faces and the count. */
function OnDutyFaces({ ids = [], ring = 'ring-midnight-900' }) {
  const { members, onDutyNow } = useForce();
  if (onDutyNow <= 0) return null;
  const faces = members.filter((m) => ids.includes(m.id)).slice(0, 4);
  return (
    <span className="flex shrink-0 items-center gap-2">
      {faces.length > 0 && (
        <span className="flex">
          {faces.map((m, i) => (
            <span key={m.id} className={`rounded-full ring-2 ${ring} ${i ? '-ml-2' : ''}`}>
              <Avatar person={m} i={i + 1} size="h-[26px] w-[26px] text-[11px]" />
            </span>
          ))}
        </span>
      )}
      <span className="whitespace-nowrap text-[13px] font-bold leading-[19px]">{onDutyNow} on duty</span>
    </span>
  );
}

/** On the map. A member gets the switch; everyone sees who is on duty. */
export function DutyPill({ onDutyIds = [], className = '' }) {
  const { viewer, duty, onDutyNow } = useForce();
  const words = useDutyWords();
  if (!viewer.isMember && onDutyNow <= 0) return null;
  return (
    <div className={className}>
      <div className={`pointer-events-auto flex min-h-[48px] max-w-full items-center gap-3 border border-midnight-700 bg-midnight-900 py-1.5 pl-2 pr-4 text-white shadow-[0_10px_24px_rgba(15,23,42,0.3)] lg:rounded-full ${viewer.isMember ? 'rounded-2xl' : 'self-start rounded-full lg:self-auto'}`}>
        {viewer.isMember && (
          <>
            <Switch dark />
            <span className="min-w-0 lg:flex lg:items-baseline lg:gap-3">
              <span className="block whitespace-nowrap text-[15px] font-bold leading-5">{words.title}</span>
              <span className="block text-[13px] font-medium leading-[18px] text-midnight-200 lg:whitespace-nowrap">{words.note}</span>
            </span>
            {onDutyNow > 0 && <span className="hidden h-6 w-px shrink-0 bg-midnight-700 lg:block" aria-hidden="true" />}
          </>
        )}
        <span className={viewer.isMember ? 'hidden lg:block' : 'pl-2'}>
          <OnDutyFaces ids={onDutyIds} />
        </span>
      </div>
      {duty.error && (
        <p role="alert" className="pointer-events-auto mt-1 rounded-lg bg-white px-3 py-1 text-center text-xs font-semibold text-red-700 shadow">
          {duty.error}
        </p>
      )}
    </div>
  );
}

/** In the bar on a computer, or (`block`) a row of its own on a phone. */
export function DutyInline({ block = false }) {
  const { duty } = useForce();
  const words = useDutyWords();
  return (
    <div className={block ? '' : 'mr-1'}>
      <div className={`flex items-center gap-3 ${block ? 'rounded-xl bg-midnight-100 px-3 py-2' : ''}`}>
        <Switch />
        <span className="min-w-0">
          <span className="block whitespace-nowrap text-sm font-bold leading-5 text-midnight-900">{words.title}</span>
          {block && <span className="block text-[13px] leading-[18px] text-midnight-600">{words.note}</span>}
        </span>
      </div>
      {duty.error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
          {duty.error}
        </p>
      )}
    </div>
  );
}
