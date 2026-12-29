'use client';

/**
 * One report, for an admin: what it says, its status, the Rescue Forces on
 * it, and the notes kept with it.
 *
 * It reads the report as GET /api/missions/[missionId] sends it: the row
 * itself, with `reporter`, `updates` and `assignments`. The page had fallen
 * behind that route and showed an error for every report, so
 * __tests__/admin-report-page.test.js draws it from the real routes.
 *
 * There is no coordinator here: a report has no field for one, and
 * assign-coordinator answers 410. Whoever runs the search is its owner.
 */

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { isAdmin } from '@/app/lib/permissions';
import { CASE_STATUSES, caseStatusColors, caseStatusLabel, isCaseOpen, readStatusLine } from '@/app/lib/caseStatus';
import { known } from '@/app/lib/caseLabels';
import { speciesLabel } from '@/app/lib/species';
import { UPDATE_MAX } from '@/app/lib/searchText';

const FIELD = 'w-full rounded-lg border border-midnight-300 bg-white px-3 py-2 text-sm text-midnight-900 disabled:opacity-50';
const SOLID = 'rounded-lg bg-midnight-900 px-4 py-2 text-sm font-semibold text-white hover:bg-midnight-700 disabled:opacity-40';
const OUTLINE = 'rounded-lg border border-midnight-300 bg-white px-3 py-1.5 text-sm font-semibold text-midnight-900 hover:bg-midnight-50 disabled:opacity-40';

// A force that is no longer looking keeps its place on the report until it is taken off.
const NOT_LOOKING = { COMPLETED: 'finished', WITHDRAWN: 'withdrew' };

const when = (date) => (date ? new Date(date).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const fullName = (person) => [person?.firstName, person?.lastName].filter(Boolean).join(' ');

/** Asks one of the site's routes. Gives back its answer, or throws what it said was wrong. */
async function ask(url, method = 'GET', body) {
  const res = await fetch(url, body ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { method });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error || 'That did not work. Try again in a moment.');
  return data;
}

export default function AdminReportPage() {
  const { data: session, status: signedIn } = useSession();
  const router = useRouter();
  const { missionId } = useParams();
  const admin = signedIn === 'authenticated' && isAdmin(session);

  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [forces, setForces] = useState([]);
  const [forcesError, setForcesError] = useState(null);

  const [newStatus, setNewStatus] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [forceId, setForceId] = useState('');
  const [busy, setBusy] = useState(null); // which part is saving: 'status', 'note' or 'force'
  const [said, setSaid] = useState({}); // what each part last said: { status: { ok, text } }

  useEffect(() => {
    if (signedIn === 'unauthenticated') router.push('/login?callbackUrl=' + encodeURIComponent('/admin/missions/' + missionId));
    else if (signedIn === 'authenticated' && !admin) router.push('/dashboard');
  }, [signedIn, admin, router, missionId]);

  const load = useCallback(async () => {
    const data = await ask('/api/missions/' + encodeURIComponent(missionId));
    setReport(data);
    setNewStatus(data.status);
  }, [missionId]);

  useEffect(() => {
    if (!admin) return;
    load().catch((err) => setError(err.message));
    ask('/api/admin/rescue-forces')
      .then((data) => setForces(data.squads.filter((force) => force.isActive)))
      .catch((err) => setForcesError(err.message));
  }, [admin, load]);

  // One change at a time: save it, read the report again, and say how it went beside the button that did it.
  const act = async (part, save, done) => {
    setBusy(part);
    setSaid((s) => ({ ...s, [part]: null }));
    try {
      await save();
      await load();
      setSaid((s) => ({ ...s, [part]: { ok: true, text: done } }));
    } catch (err) {
      setSaid((s) => ({ ...s, [part]: { ok: false, text: err.message } }));
    } finally {
      setBusy(null);
    }
  };

  const back = <Link href="/admin/missions" className={`${OUTLINE} inline-flex items-center`}>Back to the list</Link>;

  if (error) {
    return (
      <Page>
        {back}
        <p role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-6 text-red-800">This report could not be opened: {error}</p>
      </Page>
    );
  }
  if (!report) return <Page><p className="py-24 text-center text-midnight-600">Loading the report...</p></Page>;

  const api = '/api/missions/' + encodeURIComponent(report.id);
  const petName = known(report.petName) || (report.reportType === 'FOUND' ? 'Found pet' : 'No name given');
  const colors = caseStatusColors(report.status);
  const onIt = report.assignments.filter((a) => a.rescueSquad);
  const canAdd = forces.filter((force) => !onIt.some((a) => a.rescueSquad.id === force.id));

  const saveStatus = () =>
    act('status', async () => {
      await ask(`${api}/status`, 'POST', { status: newStatus, resolutionNotes: reason.trim() || undefined });
      setReason('');
    }, `The status is now ${caseStatusLabel(newStatus)}.`);

  const saveNote = (e) => {
    e.preventDefault();
    act('note', async () => {
      await ask(`${api}/notes`, 'POST', { content: note.trim() });
      setNote('');
    }, 'Note added.');
  };

  const addForce = () => {
    const force = canAdd.find((f) => f.id === forceId);
    act('force', async () => {
      await ask(`${api}/assign-squad`, 'POST', { squadId: forceId });
      setForceId('');
    }, `${force.name} is on this report.`);
  };

  // The route takes every force off when it is not told which, so it is always told.
  const takeOff = ({ id, name }) => {
    if (!window.confirm(`Take ${name} off this report? What its members logged through the force for this pet (sign-ups, areas, sightings and messages) is deleted with it. This cannot be undone.`)) return;
    act('force', () => ask(`${api}/assign-squad`, 'DELETE', { squadId: id }), `${name} is off this report.`);
  };

  return (
    <Page>
      <div className="flex flex-wrap gap-2">
        {back}
        <Link href={'/cases/' + encodeURIComponent(report.caseNumber)} className={`${OUTLINE} inline-flex items-center`}>Open the pet&apos;s page</Link>
      </div>

      <header className="mb-6 mt-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-midnight-900 sm:text-3xl">{petName}</h1>
          <span className="rounded-full border px-3 py-1 text-sm font-semibold" style={{ background: colors.bg, borderColor: colors.border, color: colors.text }}>
            {caseStatusLabel(report.status)}
          </span>
          {report.priority === 'URGENT' && <span className="rounded-full border border-red-600 px-3 py-1 text-sm font-semibold text-red-800">Urgent</span>}
        </div>
        <p className="mt-1 text-midnight-600">
          {report.caseNumber} · {report.reportType === 'FOUND' ? 'Found' : 'Lost'} {speciesLabel(report.petSpecies).toLowerCase()} · {report.lastSeenAddress}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:order-2">
          <Section title="Status">
            <label htmlFor="report-status" className="mb-1 block text-sm font-semibold text-midnight-700">Change it to</label>
            <select id="report-status" value={newStatus} onChange={(e) => setNewStatus(e.target.value)} disabled={busy === 'status'} className={FIELD}>
              {CASE_STATUSES.map((s) => <option key={s} value={s}>{caseStatusLabel(s)}</option>)}
            </select>
            <label htmlFor="report-reason" className="mb-1 mt-3 block text-sm font-semibold text-midnight-700">Reason (optional)</label>
            <textarea id="report-reason" rows={2} maxLength={UPDATE_MAX} value={reason} onChange={(e) => setReason(e.target.value)} disabled={busy === 'status'} className={FIELD} />
            <p className="mb-3 mt-1 text-sm text-midnight-600">
              The reason is kept in the notes. It is not on the pet&apos;s page.
              {newStatus !== report.status && !isCaseOpen(newStatus) && ' The people who helped and the members of its Rescue Forces get a notice that the search is over. The owner does not.'}
            </p>
            <button type="button" onClick={saveStatus} disabled={busy === 'status' || newStatus === report.status} className={`${SOLID} w-full`}>
              {busy === 'status' ? 'Saving...' : 'Save status'}
            </button>
            <Said {...said.status} />
          </Section>

          <Section title="Rescue Forces">
            {onIt.length === 0 && <p className="text-sm text-midnight-600">No Rescue Force is on this report.</p>}
            <ul className="divide-y divide-midnight-200">
              {onIt.map(({ id, status, rescueSquad: force }) => (
                <li key={id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 text-sm text-midnight-900">
                    <Link href={'/rescue-forces/' + force.id} className="font-semibold underline">{force.name}</Link>
                    <span className="block text-midnight-600">
                      {[force.city, force.state].filter(Boolean).join(', ')}{NOT_LOOKING[status] ? ` (${NOT_LOOKING[status]})` : ''}
                    </span>
                  </span>
                  <button type="button" onClick={() => takeOff(force)} disabled={busy === 'force'} aria-label={`Take ${force.name} off this report`} className={`${OUTLINE} shrink-0`}>Take off</button>
                </li>
              ))}
            </ul>
            <label htmlFor="report-force" className="mb-1 mt-3 block text-sm font-semibold text-midnight-700">Add a Rescue Force</label>
            <select id="report-force" value={forceId} onChange={(e) => setForceId(e.target.value)} disabled={busy === 'force' || canAdd.length === 0} className={FIELD}>
              <option value="">{canAdd.length ? 'Pick one' : 'No other active force'}</option>
              {canAdd.map((force) => <option key={force.id} value={force.id}>{force.name} ({force.city}, {force.state})</option>)}
            </select>
            <button type="button" onClick={addForce} disabled={busy === 'force' || !forceId} className={`${SOLID} mt-3 w-full`}>
              {busy === 'force' ? 'Saving...' : 'Add this force'}
            </button>
            <Said {...said.force} />
            {forcesError && <Said ok={false} text={`The list of Rescue Forces did not load: ${forcesError}`} />}
          </Section>
        </div>

        <div className="space-y-5 lg:order-1 lg:col-span-2">
          <Section title="The report">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Field label="Breed" value={known(report.petBreed)} />
              <Field label="Color" value={known(report.petColor)} />
              <Field label="Last seen" value={report.lastSeenAddress} />
              <Field label="When" value={when(report.lastSeenAt)} />
              <Field label="Contact name" value={report.ownerName} />
              <Field label="Contact phone" value={report.ownerPhone} />
              <Field label="Contact email" value={report.ownerEmail} />
              <Field label="Reported by" value={[fullName(report.reporter), report.reporter?.email].filter(Boolean).join(', ')} />
              <Field label="Reported" value={when(report.createdAt)} />
              <Field label="Last changed" value={when(report.updatedAt)} />
              <Field label="Description" value={report.petDescription} wide />
            </dl>
          </Section>

          <Section title="Notes">
            <form method="post" onSubmit={saveNote}>
              <label htmlFor="report-note" className="mb-1 block text-sm font-semibold text-midnight-700">Add a note</label>
              <textarea id="report-note" rows={3} maxLength={UPDATE_MAX} value={note} onChange={(e) => setNote(e.target.value)} disabled={busy === 'note'} className={FIELD} />
              <p className="mb-3 mt-1 text-sm text-midnight-600">
                {report.viewer?.isOwner
                  ? 'You are the owner on this report, so a note you add is shown on the pet\'s page as the owner\'s update.'
                  : 'A note is kept with the report. It is not on the pet\'s page.'}
              </p>
              <button type="submit" disabled={busy === 'note' || !note.trim()} className={SOLID}>{busy === 'note' ? 'Saving...' : 'Add note'}</button>
              <Said {...said.note} />
            </form>
            <ul className="mt-5 divide-y divide-midnight-200 border-t border-midnight-200">
              {report.updates.map((u) => <Note key={u.id} update={u} />)}
              {report.updates.length === 0 && <li className="py-4 text-sm text-midnight-600">No notes yet.</li>}
            </ul>
          </Section>
        </div>
      </div>
    </Page>
  );
}

function Page({ children }) {
  return (
    <div className="min-h-screen bg-white px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl">{children}</div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-xl border border-midnight-200 bg-white p-5">
      <h2 className="mb-3 text-lg font-bold text-midnight-900">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, value, wide = false }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-sm text-midnight-600">{label}</dt>
      <dd className="break-words text-sm font-medium text-midnight-900">{value || 'Not given'}</dd>
    </div>
  );
}

/** What a part of the page last said, beside the button that did it. */
function Said({ ok, text }) {
  if (!text) return null;
  return <p role={ok ? 'status' : 'alert'} className={`mt-3 text-sm font-medium ${ok ? 'text-emerald-800' : 'text-red-700'}`}>{text}</p>;
}

function Note({ update }) {
  const change = readStatusLine(update.content);
  return (
    <li className="py-3 text-sm">
      <p className="text-midnight-600">{fullName(update.author) || 'Someone'}, {when(update.createdAt)}</p>
      <p className="mt-0.5 whitespace-pre-line break-words text-midnight-900">
        {change
          ? <><strong className="font-semibold">Status changed from {caseStatusLabel(change.from)} to {caseStatusLabel(change.to)}.</strong>{change.reason ? ` ${change.reason}` : ''}</>
          : update.content}
      </p>
    </li>
  );
}
