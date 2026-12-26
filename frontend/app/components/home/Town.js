'use client';

/**
 * The visitor's own town, and the pets missing near it.
 *
 * Nothing on the site used to be local: the homepage showed three pets from
 * anywhere and the directories opened on a map of the world. The town a
 * person picks is kept in their browser (localStorage, never sent anywhere
 * but as the city and state of a list request) and every page that shows
 * "near you" reads it through useTown().
 *
 * useTown()      { town, ready, setTown }; town is { city, state } or null
 * <TownLine>     "Near Austin, TX · Change", one line whose height is held
 *                from the first paint so nothing under it moves
 * <NearYou>      the pets missing near the town, or a plain line when
 *                nobody is, with the way to be told next time
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, MapPin } from 'lucide-react';
import TownPicker from '@/app/rescue-forces/TownPicker';
import { casePlace } from '@/app/lib/caseLabels';
import { lastSeenText, PetPhoto } from './MissingCard';

const KEY = 'rp_town';

function readTown() {
  try {
    const t = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    return t && typeof t.city === 'string' && t.city ? { city: t.city, state: t.state || '' } : null;
  } catch {
    return null;
  }
}

export function townLabel(town) {
  return town ? [town.city, town.state].filter(Boolean).join(', ') : '';
}

export function useTown() {
  const [town, setTownState] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setTownState(readTown());
    setReady(true);
  }, []);
  const setTown = useCallback((next) => {
    const t = next && next.city ? { city: next.city, state: next.state || '' } : null;
    try {
      if (t) window.localStorage.setItem(KEY, JSON.stringify(t));
      else window.localStorage.removeItem(KEY);
    } catch {
      /* a browser that keeps nothing still shows the town for this visit */
    }
    setTownState(t);
  }, []);
  return { town, ready, setTown };
}

export function TownLine({ town, ready, setTown, dark = false }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const ink = dark ? 'text-white' : 'text-midnight-900';
  const soft = dark ? 'text-white/80' : 'text-midnight-600';

  if (editing) {
    return (
      <div className="flex h-11 w-full max-w-md items-center gap-2">
        <div className="min-w-0 flex-1">
          <TownPicker
            id="town-line"
            text={text}
            onTextChange={setText}
            onPick={(s) => {
              setTown({ city: s.city, state: s.state_id || '' });
              setEditing(false);
              setText('');
            }}
            placeholder="Your town or ZIP code"
            autoFocus
            inputClassName="h-11 rounded-lg border border-midnight-300 bg-white text-midnight-900"
          />
        </div>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className={`shrink-0 px-2 text-[15px] font-semibold underline underline-offset-4 ${ink}`}
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <p className={`flex h-11 items-center gap-2 text-[15px] font-semibold ${soft}`}>
      <MapPin className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      {/* Nothing is written until the browser has been asked, so the line never says the wrong town. */}
      <span className={ink}>{!ready ? '' : town ? `Near ${townLabel(town)}` : 'Everywhere'}</span>
      {ready && (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={`min-h-[44px] px-1 underline underline-offset-4 ${ink}`}
        >
          {town ? 'Change' : 'Set your town'}
        </button>
      )}
    </p>
  );
}

// A search that is weeks old with no photo says "abandoned", not "help me".
// Without a town the panel shows only recent searches that have a photo and a
// real name; the Lost & Found board still lists every one.
const FRESH_DAYS = 45;
function worthShowing(m) {
  const name = (m.petName || '').trim();
  if (!m.petPhotoUrl || name.length < 2 || /test|^unknown/i.test(name)) return false;
  const seen = m.lastSeenAt ? new Date(m.lastSeenAt).getTime() : 0;
  return Date.now() - seen < FRESH_DAYS * 24 * 3600000;
}

/** The pets missing near a town (or, with no town, the recent ones anywhere). */
export function useMissingNear(town, ready, limit = 6) {
  const [state, setState] = useState({ loading: true, pets: [] });
  const city = town?.city || '';
  const st = town?.state || '';
  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    const query = city
      ? `city=${encodeURIComponent(city)}${st ? `&state=${encodeURIComponent(st)}` : ''}&limit=${limit}`
      : 'limit=24';
    fetch(`/api/public/missions?${query}`)
      .then((r) => (r.ok ? r.json() : { cases: [] }))
      .then((d) => {
        if (!alive) return;
        const all = d.cases || [];
        setState({ loading: false, pets: (city ? all : all.filter(worthShowing)).slice(0, limit) });
      })
      .catch(() => alive && setState({ loading: false, pets: [] }));
    return () => {
      alive = false;
    };
  }, [ready, city, st, limit]);
  return state;
}

function PetRow({ m }) {
  const sp = (m.petSpecies || '').toUpperCase();
  const speciesWord = sp ? sp.charAt(0) + sp.slice(1).toLowerCase() : 'Pet';
  const named = m.petName && !/^unknown/i.test(m.petName);
  return (
    <Link
      href={`/cases/${m.caseNumber}`}
      className="group flex items-center gap-3.5 px-4 py-3 hover:bg-midnight-50"
    >
      <PetPhoto m={m} className="h-16 w-16 shrink-0 rounded-lg" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-red-600" aria-hidden="true" />
          <span className="truncate font-display text-lg font-bold leading-6 text-midnight-900">
            {named ? m.petName : speciesWord}
          </span>
        </span>
        <span className="block truncate text-sm leading-5 text-midnight-600">
          {lastSeenText(m.lastSeenAt)} · {casePlace(m)}
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-midnight-400 group-hover:text-midnight-900" aria-hidden="true" />
    </Link>
  );
}

export function NearYou({ town, ready, rows = 3 }) {
  const { loading, pets } = useMissingNear(town, ready, rows);
  const label = townLabel(town);
  return (
    <section
      aria-label={label ? `Pets missing near ${label}` : 'Pets missing right now'}
      className="flex w-full flex-col overflow-hidden rounded-2xl border border-midnight-200 bg-white"
    >
      <h2 className="border-b border-midnight-200 px-4 py-3 font-display text-lg font-bold text-midnight-900">
        {label ? `Missing near ${label}` : 'Missing right now'}
      </h2>
      {/* The list's height is held while it loads: three rows of 88px. */}
      <div className="min-h-[264px] divide-y divide-midnight-100">
        {!ready || loading ? (
          [0, 1, 2].map((i) => (
            <div key={i} className="flex h-[88px] items-center gap-3.5 px-4">
              <span className="h-16 w-16 rounded-lg bg-midnight-100" />
              <span className="flex-1 space-y-2">
                <span className="block h-4 w-32 rounded bg-midnight-100" />
                <span className="block h-3 w-48 rounded bg-midnight-100" />
              </span>
            </div>
          ))
        ) : pets.length ? (
          pets.map((m) => <PetRow key={m.caseNumber} m={m} />)
        ) : (
          <div className="flex min-h-[264px] flex-col justify-center gap-3 px-5 py-6">
            <p className="font-display text-xl font-bold leading-7 text-midnight-900">
              {label ? `Nobody is reported missing near ${label} right now.` : 'Set your town to see who is missing near you.'}
            </p>
            {label && (
              <Link
                href="/volunteer#tell-me"
                className="inline-flex min-h-[44px] items-center gap-2 text-[15px] font-bold text-midnight-900 underline underline-offset-4"
              >
                Tell me when a pet is lost near me <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </div>
      <Link
        href="/lost-and-found"
        className="flex min-h-[48px] items-center justify-between border-t border-midnight-200 px-4 text-[15px] font-bold text-midnight-900 hover:bg-midnight-50"
      >
        All lost and found pets <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
