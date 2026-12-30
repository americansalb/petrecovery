'use client';

/**
 * Every report on the site, for an admin: find some, look at one, change
 * the status of several, delete them.
 *
 * Founder, 2026-12-29: "the pageneeds to be fixed i cxant use filterws".
 * The page used to be taken away and drawn again for every letter typed, so
 * a filter lost the cursor after one, and the server did not read the city
 * or the state. The list stays on the screen now while the next one is
 * fetched, and a slow answer to an older question is thrown away.
 *
 * The filters are in the address, so the browser's Back from a pet's page
 * comes back to the same list.
 */

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronDown, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import { SpeciesIcon } from '@/app/components/icons/SpeciesIcons';
import PetStatusDot from '@/app/components/PetStatusDot';
import { caseStatus, caseTitle } from '@/app/lib/caseLabels';
import { isAdmin } from '@/app/lib/permissions';

const PAGE = 100; // what the route gives at once, and what it deletes at once
const STATUSES = [
  ['ACTIVE', 'Active'],
  ['IN_PROGRESS', 'In progress'],
  ['SIGHTING_REPORTED', 'Sighting reported'],
  ['REUNITED', 'Reunited'],
  ['CLOSED_OTHER', 'Closed'],
];
const STATUS_WORD = Object.fromEntries(STATUSES);
const EMPTY = { search: '', place: '', status: '', reportType: '', unassigned: '' };
const FIELD = 'h-11 w-full rounded-xl border border-midnight-300 bg-white px-3 text-[15px] text-midnight-900 placeholder:text-midnight-400 focus:border-midnight-900 focus:outline-none focus:ring-2 focus:ring-flash-400';
const LABEL = 'mb-1 block text-[13px] font-semibold text-midnight-700';
const plural = (n) => `${n} report${n === 1 ? '' : 's'}`;

/** A select with the arrow that says so: the site's stylesheet takes the browser's own away. */
function Pick({ className = '', children, ...rest }) {
  return (
    <span className="relative block">
      <select {...rest} className={`${FIELD} appearance-none pr-9 ${className}`}>
        {children}
      </select>
      <ChevronDown size={18} className="pointer-events-none absolute right-3 top-3 text-midnight-600" aria-hidden="true" />
    </span>
  );
}

function useSettled(value, ms) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

function Missions() {
  const { data: session, status: signIn } = useSession();
  const params = useSearchParams();
  const [filters, setFilters] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, params.get(k) || ''])));
  const [reports, setReports] = useState(null); // null until the first answer
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState(() => new Set());
  const [asking, setAsking] = useState(null); // the reports a delete is being confirmed for
  const [working, setWorking] = useState(false);
  const [nextStatus, setNextStatus] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const newest = useRef(0); // the number of the last question asked: only its answer is shown

  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v.trim())).toString();
  const settled = useSettled(query, 300);
  const filtered = query !== '';
  const set = (name) => (e) => setFilters((f) => ({ ...f, [name]: e.target.value }));

  const load = useCallback(
    async (offset = 0) => {
      const mine = ++newest.current;
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/missions?${settled}${settled ? '&' : ''}limit=${PAGE}&offset=${offset}`);
        const data = await res.json().catch(() => ({}));
        if (mine !== newest.current) return;
        if (!res.ok) throw new Error(data.error || 'The list did not load.');
        setReports((was) => (offset ? [...(was || []), ...data.cases] : data.cases));
        setTotal(data.total);
        // Only what is on the screen can be picked: nothing out of sight is ever deleted.
        if (!offset) setPicked(new Set());
      } catch (e) {
        if (mine === newest.current) setError(`${e.message} Check your connection and try again.`);
      } finally {
        if (mine === newest.current) setLoading(false);
      }
    },
    [settled]
  );

  const admin = signIn === 'authenticated' && isAdmin(session);
  useEffect(() => {
    if (!admin) return;
    window.history.replaceState(null, '', settled ? `?${settled}` : window.location.pathname);
    load();
  }, [admin, settled, load]);

  const list = reports || [];
  const chosen = list.filter((r) => picked.has(r.id));
  const all = list.length > 0 && chosen.length === list.length;
  const toggle = (id) =>
    setPicked((was) => {
      const now = new Set(was);
      if (!now.delete(id)) now.add(id);
      return now;
    });

  /** The route takes a hundred at a time. */
  const bulk = async (action, ids, more = {}) => {
    let done = 0;
    for (let i = 0; i < ids.length; i += PAGE) {
      const res = await fetch('/api/missions/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ids: ids.slice(i, i + PAGE), ...more }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'That did not work.');
      done += data.affected;
    }
    return done;
  };
  const run = async (job, said) => {
    setWorking(true);
    setError('');
    setNote('');
    try {
      const n = await job();
      setNote(said(n));
      await load();
    } catch (e) {
      setError(`${e.message} Nothing was changed for the ones still in the list.`);
    } finally {
      setWorking(false);
      setAsking(null);
    }
  };
  const remove = () => run(() => bulk('delete', asking.map((r) => r.id)), (n) => `Deleted ${plural(n)}.`);
  const restate = () => run(() => bulk('updateStatus', chosen.map((r) => r.id), { status: nextStatus }), (n) => `${plural(n)} set to ${STATUS_WORD[nextStatus]}.`).then(() => setNextStatus(''));

  return (
    <div className="min-h-screen bg-white pb-28 lg:pb-16">
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[26px] font-extrabold leading-8 tracking-tight text-midnight-900 sm:text-[30px]">Reports</h1>
          <Link href="/admin/missions/new" className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-midnight-900 px-4 text-[15px] font-bold text-white no-underline hover:bg-midnight-800">
            <Plus size={18} aria-hidden="true" /> New report
          </Link>
        </div>

        <div role="search" className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-[2fr_1.5fr_1fr_1.2fr]">
          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="m-search" className={LABEL}>Pet or number</label>
            <div className="relative">
              <Search size={18} className="pointer-events-none absolute left-3 top-3 text-midnight-400" aria-hidden="true" />
              <input id="m-search" type="text" value={filters.search} onChange={set('search')} placeholder="Name, breed, color or number" autoComplete="off" className={`${FIELD} pl-10`} />
            </div>
          </div>
          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="m-place" className={LABEL}>City, state or street</label>
            <input id="m-place" type="text" value={filters.place} onChange={set('place')} placeholder="Austin, TX" autoComplete="off" className={FIELD} />
          </div>
          <div>
            <label htmlFor="m-type" className={LABEL}>Kind</label>
            <Pick id="m-type" value={filters.reportType} onChange={set('reportType')}>
              <option value="">Lost and found</option>
              <option value="LOST">Lost</option>
              <option value="FOUND">Found</option>
            </Pick>
          </div>
          <div>
            <label htmlFor="m-status" className={LABEL}>Status</label>
            <Pick id="m-status" value={filters.status} onChange={set('status')}>
              <option value="">Any status</option>
              {STATUSES.map(([value, word]) => (
                <option key={value} value={value}>{word}</option>
              ))}
            </Pick>
          </div>
        </div>

        <div className="mt-3 flex min-h-[44px] flex-wrap items-center gap-x-5 gap-y-1">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[15px] font-medium text-midnight-800">
            <input type="checkbox" checked={filters.unassigned === 'true'} onChange={(e) => setFilters((f) => ({ ...f, unassigned: e.target.checked ? 'true' : '' }))} className="h-5 w-5 accent-midnight-900" />
            No Rescue Force
          </label>
          {filtered && (
            <button type="button" onClick={() => setFilters(EMPTY)} className="inline-flex min-h-[44px] items-center gap-1 text-[15px] font-bold text-midnight-900 underline decoration-flash-400 decoration-2 underline-offset-4">
              Clear filters
            </button>
          )}
          <p role="status" className="ml-auto flex items-center gap-2 text-[15px] text-midnight-600">
            {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {reports === null ? 'Loading' : total > list.length ? `${list.length} of ${plural(total)}` : plural(total)}
          </p>
        </div>

        {(error || note) && (
          <p role={error ? 'alert' : 'status'} className={`mt-2 rounded-xl px-4 py-3 text-[15px] font-semibold ${error ? 'bg-red-50 text-red-800' : 'bg-flash-100 text-midnight-900'}`}>
            {error || note}
          </p>
        )}

        {list.length > 0 && (
          <div className="sticky top-16 z-20 -mx-4 mt-2 flex min-h-[56px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-midnight-200 bg-white px-4 py-1.5 sm:-mx-6 sm:px-6">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px] font-semibold text-midnight-900">
              <input type="checkbox" checked={all} onChange={() => setPicked(all ? new Set() : new Set(list.map((r) => r.id)))} className="h-5 w-5 accent-midnight-900" />
              {chosen.length ? `${chosen.length} selected` : 'Select all'}
            </label>
            {chosen.length > 0 && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Pick aria-label="Change the status of the selected reports" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="!w-auto">
                  <option value="">Change status to</option>
                  {STATUSES.map(([value, word]) => (
                    <option key={value} value={value}>{word}</option>
                  ))}
                </Pick>
                {nextStatus && (
                  <button type="button" onClick={restate} disabled={working} className="h-11 rounded-xl bg-midnight-900 px-4 text-[15px] font-bold text-white hover:bg-midnight-800 disabled:opacity-60">
                    Change
                  </button>
                )}
                <button type="button" onClick={() => setAsking(chosen)} disabled={working} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-[15px] font-bold text-white hover:bg-red-700 disabled:opacity-60">
                  <Trash2 size={17} aria-hidden="true" /> Delete {chosen.length}
                </button>
              </div>
            )}
          </div>
        )}

        <ul className={`divide-y divide-midnight-200 transition-opacity ${loading ? 'opacity-50' : ''}`}>
          {list.map((r) => {
            const s = caseStatus(r);
            const title = caseTitle(r);
            return (
              <li key={r.id} className={`flex items-center gap-1 sm:gap-2 ${picked.has(r.id) ? '-mx-4 bg-flash-50 px-4 sm:-mx-6 sm:px-6' : ''}`}>
                <label className="flex min-h-[44px] min-w-[36px] cursor-pointer items-center self-stretch">
                  <input type="checkbox" aria-label={`Select ${title}, ${r.missionNumber}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="h-5 w-5 accent-midnight-900" />
                </label>
                <Link href={`/cases/${encodeURIComponent(r.missionNumber)}`} className="grid min-w-0 flex-1 grid-cols-[56px_1fr] items-center gap-x-3 gap-y-1 py-3 text-midnight-900 no-underline hover:underline sm:grid-cols-[56px_minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
                  <span className="row-span-3 flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-midnight-100 text-midnight-400 sm:row-span-1">
                    {r.petPhotoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.petPhotoUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <SpeciesIcon species={r.petSpecies} size={26} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[16px] font-bold leading-6">{title}</span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-midnight-700">
                        <PetStatusDot status={s.key} />
                        {s.label}
                      </span>
                    </span>
                    <span className="block truncate text-[13px] leading-5 text-midnight-600">{r.missionNumber}</span>
                  </span>
                  <span className="min-w-0 text-[14px] leading-5 text-midnight-700">
                    <span className="line-clamp-2">{r.lastSeenAddress || 'No address'}</span>
                    {r.reporter?.email && <span className="block truncate text-[13px] text-midnight-500">By {r.reporter.email}</span>}
                  </span>
                  <span className="min-w-0 text-[13px] leading-5 text-midnight-600">
                    <span className="block truncate font-semibold text-midnight-800">{r.assignedSquad?.name || 'No Rescue Force'}</span>
                    {STATUS_WORD[r.status] && STATUS_WORD[r.status] !== s.label ? `${STATUS_WORD[r.status]}, ` : ''}
                    {new Date(r.createdAt).toLocaleDateString()}
                    {r.updatesCount ? `, ${r.updatesCount} update${r.updatesCount === 1 ? '' : 's'}` : ''}
                  </span>
                </Link>
                <button type="button" onClick={() => setAsking([r])} disabled={working} aria-label={`Delete ${title}, ${r.missionNumber}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 disabled:opacity-60">
                  <Trash2 size={20} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        {reports !== null && !list.length && !loading && !error && (
          <p className="mt-10 text-center text-[16px] text-midnight-600">{filtered ? 'No report matches these filters.' : 'There are no reports.'}</p>
        )}
        {total > list.length && list.length > 0 && (
          <button type="button" onClick={() => load(list.length)} disabled={loading} className="mx-auto mt-5 flex h-11 items-center rounded-xl border border-midnight-300 px-5 text-[15px] font-bold text-midnight-900 hover:border-midnight-900 disabled:opacity-60">
            Show more
          </button>
        )}
      </div>

      {asking && (
        <div role="dialog" aria-modal="true" aria-labelledby="m-delete" className="fixed inset-0 z-[70] flex items-end justify-center bg-midnight-950/60 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 id="m-delete" className="text-xl font-extrabold leading-7 tracking-tight text-midnight-900">Delete {asking.length === 1 ? caseTitle(asking[0]) : plural(asking.length)}?</h2>
              <button type="button" onClick={() => setAsking(null)} disabled={working} aria-label="Close" className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-full text-midnight-600 hover:bg-midnight-100">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <ul className="mt-2 max-h-[34vh] overflow-y-auto text-[15px] leading-7 text-midnight-800">
              {asking.map((r) => (
                <li key={r.id} className="truncate">
                  <span className="font-semibold">{caseTitle(r)}</span> <span className="text-midnight-500">{r.missionNumber}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[15px] leading-[22px] text-midnight-700">The report, its search and its sightings are deleted for good.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" autoFocus onClick={() => setAsking(null)} disabled={working} className="h-12 flex-1 rounded-xl border-2 border-midnight-300 text-[16px] font-bold text-midnight-900 hover:border-midnight-900">
                Keep
              </button>
              <button type="button" onClick={remove} disabled={working} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 text-[16px] font-bold text-white hover:bg-red-700 disabled:opacity-70">
                {working && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
                {working ? 'Deleting' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// useSearchParams needs a Suspense boundary above it or the build refuses to prerender the route.
export default function AdminMissionsPage() {
  return (
    <Suspense fallback={null}>
      <Missions />
    </Suspense>
  );
}
