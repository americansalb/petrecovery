'use client';

/**
 * /geo/admin: the backend.
 *
 * Numbers at the top, then what players reported as wrong, then the way
 * into Voices (beta), then accounts, then rooms. It
 * is a working screen rather than a dashboard: everything on it is
 * either a figure somebody acts on or a control that changes something.
 *
 * Authorisation is the server's. This screen renders whatever the API
 * gives it and shows the refusal when the API refuses, so a player who
 * types the URL gets a clear "not an admin" instead of a blank page or,
 * worse, a page that looks like it worked.
 */

import { useCallback, useEffect, useState } from 'react';
import Card from './ui/Card';
import { ArrowRight, Ban, Check, Flag, Loader2, Mic, RefreshCw, Search, ShieldAlert, Users } from 'lucide-react';
import { ROLES, TIERS } from '@/app/lib/geo/server/roles';

const DENIALS = {
  signed_out: 'Sign in first.',
  no_account: 'That session does not match an account.',
  suspended: 'This account is suspended.',
  not_admin: 'This account is not an admin.',
};

/** What a Script report said was wrong (server/reports.js). */
const REPORT_KINDS = {
  area: 'Where it is spoken',
  hint: 'A hint',
  language: 'Not this language',
  voice: 'How it sounds',
  other: 'Something else',
};

/** The way into /geo/admin/recordings, with how many takes are waiting. */
function RecordingsLink() {
  const [waiting, setWaiting] = useState(null);
  useEffect(() => {
    let live = true;
    fetch('/api/geo/admin/recordings?view=queue', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => live && body && setWaiting(body.waiting))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return (
    <Card href="/geo/admin/recordings" className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="flex items-center gap-2 text-lg font-bold text-pe-fg">
          <Mic className="h-5 w-5 text-clay-300" />
          Recordings
          {waiting ? <span className="rounded-full bg-clay-300/20 px-2 py-0.5 text-sm text-clay-200">{waiting} waiting</span> : null}
        </p>
        <p className="mt-1 text-sm text-pe-muted">Sentences the public read aloud on /geo/record. Review them, open languages, add speakers to the game.</p>
      </div>
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-clay-300">
        Review <ArrowRight className="h-4 w-4" />
      </span>
    </Card>
  );
}

/** The way into /geo/admin/voices, with where the beta stands. */
function VoicesLink() {
  const [overview, setOverview] = useState(null);
  useEffect(() => {
    let live = true;
    fetch('/api/geo/admin/voices', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => live && setOverview(body))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const on = overview?.languages?.filter((row) => row.enabled).length ?? null;
  const voices = overview?.languages?.reduce((sum, row) => sum + row.voices, 0) ?? null;
  return (
    <Card href="/geo/admin/voices" className="mt-10 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="flex items-center gap-2 text-lg font-bold text-pe-fg">
          <Mic className="h-5 w-5 text-clay-300" />
          Voices (beta)
        </p>
        <p className="mt-1 text-sm text-pe-muted">
          The ElevenLabs voices that read Script rounds aloud.
          {on !== null ? <> In games: {on}. Voices added: {voices}.</> : null}
          {overview && !overview.keySet ? <span className="text-amber-300"> ELEVENLABS_API_KEY is not set.</span> : null}
        </p>
      </div>
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-clay-300">
        Manage voices <ArrowRight className="h-4 w-4" />
      </span>
    </Card>
  );
}

function Figure({ label, value, hint }) {
  return (
    <Card pad="sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-pe-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-pe-fg">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-pe-muted">{hint}</p> : null}
    </Card>
  );
}

export default function AdminClient() {
  const [denied, setDenied] = useState('');
  const [overview, setOverview] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [reports, setReports] = useState([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setNote('');
    const head = await fetch('/api/geo/admin/overview', { cache: 'no-store' });
    if (!head.ok) {
      const body = await head.json().catch(() => ({}));
      setDenied(body.error || 'not_admin');
      return;
    }
    setDenied('');
    setOverview((await head.json()).overview);
    const [a, r, p] = await Promise.all([
      fetch(`/api/geo/admin/accounts?q=${encodeURIComponent(query)}`, { cache: 'no-store' }).then((res) => res.json()).catch(() => ({})),
      fetch('/api/geo/admin/rooms', { cache: 'no-store' }).then((res) => res.json()).catch(() => ({})),
      fetch('/api/geo/admin/reports', { cache: 'no-store' }).then((res) => res.json()).catch(() => ({})),
    ]);
    setAccounts(a.accounts || []);
    setRooms(r.rooms || []);
    setReports(p.groups || []);
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  const change = async (accountId, patch) => {
    setBusy(accountId);
    setNote('');
    const response = await fetch('/api/geo/admin/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, ...patch }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy('');
    if (!response.ok) {
      setNote(body.error === 'cannot_suspend_self' ? 'You cannot suspend your own account.' : `Refused: ${body.error || response.status}`);
      return;
    }
    setAccounts((rows) => rows.map((row) => (row.id === accountId ? { ...row, ...body.account } : row)));
  };

  const closePile = async (language, kind) => {
    const key = `${language}:${kind}`;
    setBusy(key);
    setNote('');
    const response = await fetch('/api/geo/admin/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, kind }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy('');
    if (!response.ok) {
      setNote(`Refused: ${body.error || response.status}`);
      return;
    }
    setReports((rows) => rows.filter((row) => `${row.language}:${row.kind}` !== key));
  };

  if (denied) {
    return (
      <main className="mx-auto max-w-lg px-4 py-20 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-clay-300" />
        <h1 className="mt-4 text-2xl font-bold text-pe-fg">Admin</h1>
        <p className="mt-2 text-pe-muted">{DENIALS[denied] || 'You cannot open this page.'}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-clay-300">Probably Earth</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-pe-fg">Admin</h1>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 rounded-xl border border-pe-line-strong px-4 py-2 text-sm font-semibold text-pe-fg transition hover:bg-pe-raised"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </header>

      {overview ? (
        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Site">
          <Figure label="Accounts" value={overview.accounts} hint={`${overview.supporters} supporters, ${overview.suspended} suspended`} />
          <Figure label="Players" value={overview.profiles} hint={`${overview.newProfiles} new today`} />
          <Figure label="Rooms live" value={overview.liveRooms} hint={`${overview.rooms} ever`} />
          <Figure label="Rounds today" value={overview.roundsToday} hint={`${overview.challengeEntriesThisWeek} challenge entries this week`} />
        </section>
      ) : null}

      <section className="mt-10" aria-label="Reports">
        <h2 className="flex items-center gap-2 text-lg font-bold text-pe-fg">
          <Flag className="h-5 w-5 text-clay-300" />
          Reports
        </h2>
        <p className="mt-1 text-sm text-pe-muted">
          What players said was wrong on Script answers, biggest pile first. One person counts once a day. Mark a pile done once it is fixed.
        </p>
        <Card pad="none" className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="bg-pe-raised text-left text-xs font-semibold uppercase tracking-wide text-pe-muted">
              <tr>
                <th className="px-4 py-2">Language</th>
                <th className="px-4 py-2">Said wrong</th>
                <th className="px-4 py-2 text-right">Reports</th>
                <th className="px-4 py-2">Latest notes</th>
                <th className="px-4 py-2 text-right">Last</th>
                <th className="px-4 py-2 text-right" aria-label="Done" />
              </tr>
            </thead>
            <tbody className="divide-y divide-pe-line">
              {reports.map((pile) => {
                const key = `${pile.language}:${pile.kind}`;
                return (
                  <tr key={key} className="align-top">
                    <td className="px-4 py-2">
                      <span className="font-medium text-pe-fg">{pile.name}</span>
                      <span className="ml-2 font-mono text-xs text-pe-muted">{pile.language}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-pe-fg">{REPORT_KINDS[pile.kind] || pile.kind}</td>
                    <td className="px-4 py-2 text-right text-base font-bold tabular-nums text-pe-fg">{pile.count}</td>
                    <td className="max-w-[28rem] px-4 py-2 text-pe-muted">
                      {pile.notes.length ? (
                        <ul className="max-w-[28rem] space-y-1.5">
                          {pile.notes.map((item, index) => (
                            <li key={index}>
                              <span className="text-pe-fg">{item.note}</span>
                              {item.text ? <span className="block truncate text-xs text-pe-muted" title={item.text}>{item.text}</span> : null}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-pe-muted">{String(pile.last || '').slice(0, 10)}</td>
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        disabled={busy === key}
                        onClick={() => closePile(pile.language, pile.kind)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-pe-line-strong px-3 py-1.5 text-xs font-bold text-pe-muted transition hover:bg-pe-raised disabled:opacity-50"
                      >
                        {busy === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Done
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!reports.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-pe-muted">
                    No open reports.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </Card>
      </section>

      <VoicesLink />
      <RecordingsLink />

      <section className="mt-10" aria-label="Accounts">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-pe-fg">
            <Users className="h-5 w-5 text-ocean-300" />
            Accounts
          </h2>
          <label className="flex items-center gap-2 rounded-xl border border-pe-line-strong bg-ocean-900/60 px-3 py-2">
            <Search className="h-4 w-4 text-pe-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by email or phone"
              className="w-56 bg-transparent text-sm outline-none placeholder:text-pe-muted"
              aria-label="Search accounts by email or phone"
            />
          </label>
        </div>

        {note ? <p className="mt-3 rounded-xl border border-clay-400/40 bg-clay-500/10 px-3 py-2 text-sm text-clay-200">{note}</p> : null}

        <Card pad="none" className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[54rem] text-sm">
            <thead className="bg-pe-raised text-left text-xs font-semibold uppercase tracking-wide text-pe-muted">
              <tr>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Tier</th>
                <th className="px-4 py-2">Players</th>
                <th className="px-4 py-2">Last seen</th>
                <th className="px-4 py-2 text-right">Suspend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pe-line">
              {accounts.map((account) => (
                <tr key={account.id} className={account.suspended ? 'bg-clay-50/60' : ''}>
                  <td className="px-4 py-2">
                    <span className="font-medium text-pe-fg">{account.email || account.phone}</span>
                    {account.storedRole !== account.role ? (
                      <span className="ml-2 rounded-full bg-pe-raised px-2 py-0.5 text-[10px] font-bold uppercase text-ocean-200">by config</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-2">
                    <select
                      value={account.role}
                      disabled={busy === account.id || account.storedRole !== account.role}
                      onChange={(event) => change(account.id, { role: event.target.value })}
                      className="rounded-lg border border-pe-line-strong bg-ocean-900/60 px-2 py-1 text-sm disabled:opacity-50"
                      aria-label={`Role for ${account.email || account.phone}`}
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2">
                    <select
                      value={account.tier}
                      disabled={busy === account.id}
                      onChange={(event) => change(account.id, { tier: event.target.value })}
                      className="rounded-lg border border-pe-line-strong bg-ocean-900/60 px-2 py-1 text-sm disabled:opacity-50"
                      aria-label={`Tier for ${account.email || account.phone}`}
                    >
                      {TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2 text-pe-muted">{account.players.map((p) => p.name).join(', ') || '-'}</td>
                  <td className="px-4 py-2 tabular-nums text-pe-muted">{account.lastSeenAt.slice(0, 10)}</td>
                  <td className="px-4 py-2 text-right">
                    <button
                      type="button"
                      disabled={busy === account.id}
                      onClick={() => change(account.id, { suspended: !account.suspended, reason: account.suspended ? '' : 'Suspended from the admin screen' })}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${account.suspended ? 'bg-forest-600 text-white hover:bg-forest-500' : 'border border-pe-line-strong text-pe-muted hover:bg-pe-raised'}`}
                    >
                      {busy === account.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : account.suspended ? <Check className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                      {account.suspended ? 'Restore' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
              {!accounts.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-pe-muted">
                    {query ? 'No account matches that.' : 'Nobody has signed in yet.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </Card>
      </section>

      <section className="mt-10" aria-label="Rooms">
        <h2 className="text-lg font-bold text-pe-fg">Rooms</h2>
        <Card pad="none" className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="bg-pe-raised text-left text-xs font-semibold uppercase tracking-wide text-pe-muted">
              <tr>
                <th className="px-4 py-2">Code</th>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Variant</th>
                <th className="px-4 py-2 text-right">Players</th>
                <th className="px-4 py-2 text-right">Last active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pe-line">
              {rooms.map((room) => (
                <tr key={room.code}>
                  <td className="px-4 py-2 font-mono font-semibold text-pe-fg">{room.code}</td>
                  <td className="px-4 py-2 text-pe-muted">{room.name}</td>
                  <td className="px-4 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${room.status === 'playing' ? 'bg-forest-500/20 text-forest-200' : room.status === 'lobby' ? 'bg-pe-raised text-ocean-200' : 'bg-pe-raised text-pe-muted'}`}>
                      {room.status}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-pe-muted">{room.variant}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{room.players}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-pe-muted">{room.lastActiveAt.slice(0, 16).replace('T', ' ')}</td>
                </tr>
              ))}
              {!rooms.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-pe-muted">
                    No rooms yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </Card>
      </section>
    </main>
  );
}
