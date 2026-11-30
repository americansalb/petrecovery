'use client';

/**
 * The owner's answer to "Is <Pet> still missing?" (app/api/check-in/route.js).
 *
 * Three answers, each one tap: still missing keeps the search going; home
 * opens the same sheet as "<Pet> is home" on the pet's page (how it ended,
 * when and where it was found) and ends the search; stopped looking asks
 * once more, because it ends the search for everyone who has it open.
 * Opening the page answers nothing, so a mail scanner that follows the link
 * changes nothing.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import MarkReunitedModal from '@/app/mission-control/components/overlays/MarkReunitedModal';
import { CHECK_IN_TOKEN_HEADER } from '@/app/lib/checkInHeader';

const BUTTON = 'flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[17px] font-bold disabled:opacity-60';

export default function CheckIn({ token }) {
  const [pet, setPet] = useState(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState(null); // 'STILL_MISSING' | 'HOME' | 'STOPPED'
  const [homeOpen, setHomeOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [sheetError, setSheetError] = useState(null);
  const headers = { 'Content-Type': 'application/json', [CHECK_IN_TOKEN_HEADER]: token };

  useEffect(() => {
    fetch('/api/check-in', { headers: { [CHECK_IN_TOKEN_HEADER]: token }, cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'This link did not open.');
        setPet(data);
      })
      .catch((e) => setProblem(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function answer(value) {
    const res = await fetch('/api/check-in', { method: 'POST', headers, body: JSON.stringify({ answer: value }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'That did not save. Try again in a moment.');
    return data;
  }

  async function endSearch(body) {
    const res = await fetch(`/api/missions/${encodeURIComponent(pet.caseId)}/status`, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || 'That did not save. Try again in a moment.');
  }

  async function stillMissing() {
    setBusy('STILL_MISSING');
    setProblem('');
    try {
      await answer('STILL_MISSING');
      setDone('STILL_MISSING');
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function home(sheet) {
    setBusy('HOME');
    setSheetError(null);
    try {
      await answer('HOME');
      await endSearch({ ...sheet, status: 'REUNITED' });
      setHomeOpen(false);
      setDone('HOME');
    } catch (e) {
      setSheetError(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function stopped() {
    setBusy('STOPPED');
    setProblem('');
    try {
      await answer('STOPPED');
      await endSearch({ status: 'CLOSED_OTHER', resolution: 'SEARCH_CEASED' });
      setDone('STOPPED');
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(null);
    }
  }

  const name = pet?.petName || 'your pet';
  const searchHref = pet ? `/mission-control?mission=${encodeURIComponent(pet.caseNumber)}` : '/';
  const pageHref = pet ? `/cases/${encodeURIComponent(pet.caseNumber)}` : '/';

  let body;
  if (!pet && !problem) {
    body = (
      <div className="flex justify-center py-16" aria-label="Loading">
        <Loader2 className="h-6 w-6 animate-spin text-midnight-400" aria-hidden="true" />
      </div>
    );
  } else if (!pet) {
    body = (
      <>
        <h1 className="text-2xl font-extrabold text-midnight-900">This link did not open</h1>
        <p className="mt-2 text-[16px] text-midnight-600">{problem}</p>
        <Link href="/dashboard" className="mt-6 inline-block text-[16px] font-semibold text-midnight-900 underline underline-offset-4">Open your account</Link>
      </>
    );
  } else if (done === 'STILL_MISSING') {
    body = (
      <>
        <h1 className="text-2xl font-extrabold text-midnight-900">Thank you. The search for {name} stays open.</h1>
        <p className="mt-2 text-[16px] text-midnight-600">{name}&apos;s page and flyers keep working, and sightings still reach you.</p>
        <div className="mt-6 space-y-3">
          <Link href={searchHref} className={`${BUTTON} bg-flash-400 text-midnight-900`}>Open {name}&apos;s search</Link>
          <Link href={pageHref} className={`${BUTTON} border-2 border-midnight-200 text-midnight-900`}>Open {name}&apos;s page</Link>
        </div>
      </>
    );
  } else if (done === 'HOME') {
    body = (
      <>
        <h1 className="text-2xl font-extrabold text-midnight-900">{name} is home.</h1>
        <p className="mt-2 text-[16px] text-midnight-600">The search is closed, and everyone who helped has been told.</p>
        <Link href={pageHref} className={`${BUTTON} mt-6 border-2 border-midnight-200 text-midnight-900`}>Open {name}&apos;s page</Link>
      </>
    );
  } else if (done === 'STOPPED') {
    body = (
      <>
        <h1 className="text-2xl font-extrabold text-midnight-900">The search for {name} is closed.</h1>
        <p className="mt-2 text-[16px] text-midnight-600">Everyone who helped has been told. If {name} turns up, you can report {name} lost again at any time.</p>
      </>
    );
  } else if (!pet.open) {
    body = (
      <>
        <h1 className="text-2xl font-extrabold text-midnight-900">The search for {name} has already ended.</h1>
        <Link href={pageHref} className={`${BUTTON} mt-6 border-2 border-midnight-200 text-midnight-900`}>Open {name}&apos;s page</Link>
      </>
    );
  } else if (stopping) {
    body = (
      <>
        <h1 className="text-2xl font-extrabold text-midnight-900">Stop the search for {name}?</h1>
        <p className="mt-2 text-[16px] text-midnight-600">This ends the search for everyone who has it open.</p>
        {problem && <p role="alert" className="mt-3 text-[15px] font-semibold text-red-600">{problem}</p>}
        <div className="mt-6 space-y-3">
          <button type="button" onClick={stopped} disabled={Boolean(busy)} className={`${BUTTON} bg-midnight-900 text-white`}>
            {busy === 'STOPPED' && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            Stop the search
          </button>
          <button type="button" onClick={() => setStopping(false)} disabled={Boolean(busy)} className={`${BUTTON} border-2 border-midnight-200 text-midnight-900`}>
            Go back
          </button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <h1 className="text-2xl font-extrabold text-midnight-900">Is {name} still missing?</h1>
        <p className="mt-2 text-[16px] text-midnight-600">One tap tells us where the search stands.</p>
        {problem && <p role="alert" className="mt-3 text-[15px] font-semibold text-red-600">{problem}</p>}
        <div className="mt-6 space-y-3">
          <button type="button" onClick={stillMissing} disabled={Boolean(busy)} className={`${BUTTON} bg-flash-400 text-midnight-900`}>
            {busy === 'STILL_MISSING' && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            Yes, {name} is still missing
          </button>
          <button type="button" onClick={() => setHomeOpen(true)} disabled={Boolean(busy)} className={`${BUTTON} border-2 border-midnight-900 text-midnight-900`}>
            {name} is home
          </button>
          <button type="button" onClick={() => setStopping(true)} disabled={Boolean(busy)} className={`${BUTTON} text-midnight-600 underline underline-offset-4`}>
            I have stopped looking
          </button>
        </div>
      </>
    );
  }

  return (
    <main className="mx-auto min-h-[70vh] w-full max-w-md px-4 py-10">
      {body}
      {homeOpen && pet && (
        <MarkReunitedModal
          mission={{ petName: name }}
          onClose={() => setHomeOpen(false)}
          onConfirm={home}
          isSaving={busy === 'HOME'}
          error={sheetError}
          near={pet.near}
        />
      )}
    </main>
  );
}
