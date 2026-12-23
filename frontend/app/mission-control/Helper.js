'use client';

/**
 * The column of a person who came to help.
 *
 * Founder, 2026-12-23: "The people that they rally around them also need
 * to know what to do." Nobody waits for the owner to give them a task:
 * the screen opens on the step to do now, worked out for this pet in
 * app/lib/searchSteps.js, with the steps after it underneath. "I've seen
 * <name>" is always in reach, because that is the one thing that cannot
 * wait.
 *
 * Nobody is given an area (founder, 2026-12-22: "let them pick what
 * they're going to search. It should be their choice"). "Search an area"
 * opens the list of every area with who is on it or when it was last
 * searched; nothing in it is picked for anyone, and the yellow button is
 * there only after the pick. After the pick the card carries one
 * sentence of caution, OWN_DECISION, and names no obstacle.
 *
 * Joining is the tick beside the agreement, with the safety rules and the
 * waiver one tap away, and "Before you go out" follows it as a step
 * everyone passes through.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { helperSteps, petLook } from '@/app/lib/searchSteps';
import { planFor } from '@/app/lib/searchPlan';
import { briefFor, briefOnPage } from '@/app/lib/brief';
import { OWN_DECISION, areaName, areaStatus, isSeenCircle, pickList } from '@/app/lib/searchRecord';
import { SAFETY_AGREEMENT, SAFETY_RULES, searchTraining } from '@/app/lib/safetyRules';
import { legalBlocks, boldRuns } from '@/app/lib/legalBlocks';
import { readDid, saveDid } from '@/app/lib/helperIdentity';
import { Finding, Gear, Main, Plain, Quiet, Rows, Words, Wrong, leadsWithGear } from './ui';

const WHEN = [
  [0, 'Just now'],
  [30, 'About 30 minutes ago'],
  [180, 'A few hours ago'],
  [1440, 'Yesterday'],
];
const SURE = [
  ['SURE', 'Sure'],
  ['LIKELY', 'I think so'],
  ['UNSURE', 'Not sure'],
];
const COVERED = [
  ['ALL', 'All of it'],
  ['MOST', 'Most of it'],
  ['PART', 'Part of it'],
];
const FIELD = 'mt-1 block w-full rounded-lg border border-midnight-300 px-3 text-[16px] text-midnight-900 focus:border-midnight-900 focus:outline-none';
const CARD = 'mt-6 rounded-xl border-2 border-midnight-900 p-5';
const SMALL = 'text-[13px] font-bold text-midnight-500';
const TITLE = 'mt-1 text-[24px] font-bold leading-[30px] text-midnight-900';

/** The safety rules and the waiver, one tap from the tick. */
function RulesAndWaiver({ waiver, onClose }) {
  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center bg-midnight-900/60 p-6">
      <div role="dialog" aria-modal="true" aria-label="Safety rules and waiver" className="flex max-h-[86vh] w-full max-w-2xl flex-col rounded-xl bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-midnight-200 px-6 py-4">
          <h2 className="text-[20px] font-bold text-midnight-900">Safety rules and waiver</h2>
          <Plain onClick={onClose}>Close</Plain>
        </div>
        <div className="overflow-y-auto px-6 py-5">
          <h3 className="text-[17px] font-bold text-midnight-900">Safety rules</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {SAFETY_RULES.map((rule) => (
              <li key={rule} className="text-[15px] leading-[23px] text-midnight-800">
                {rule}
              </li>
            ))}
          </ul>
          {waiver ? (
            legalBlocks(waiver.content).map((block, i) => {
              if (block.kind === 'rule') return <hr key={i} className="my-5 border-midnight-200" />;
              if (block.kind === 'list') {
                return (
                  <ul key={i} className="mt-2 list-disc space-y-1 pl-5">
                    {block.items.map((item, j) => (
                      <li key={j} className="text-[15px] leading-[23px] text-midnight-800">
                        {boldRuns(item).map((run, k) => (run.bold ? <strong key={k}>{run.text}</strong> : <span key={k}>{run.text}</span>))}
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.kind === 'p') {
                return (
                  <p key={i} className="mt-3 text-[15px] leading-[23px] text-midnight-800">
                    {boldRuns(block.text).map((run, k) => (run.bold ? <strong key={k}>{run.text}</strong> : <span key={k}>{run.text}</span>))}
                  </p>
                );
              }
              return (
                <h3 key={i} className={`font-bold text-midnight-900 ${block.kind === 'h1' ? 'mt-8 text-[19px]' : 'mt-5 text-[16px]'}`}>
                  {block.text}
                </h3>
              );
            })
          ) : (
            <p className="mt-6 text-[15px] text-midnight-700">The waiver is loading.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/** A row of choices of which one is taken. */
function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-[14px] font-semibold text-midnight-800">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map(([key, words]) => (
          <Plain key={key} pressed={value === key} onClick={() => onChange(key)}>
            {words}
          </Plain>
        ))}
      </div>
    </fieldset>
  );
}

export default function Helper({ search, last, now, mode, setMode, picked, setPicked, place, setPlace, holding }) {
  const { picture, board } = search;
  const pet = picture.pet || {};
  const name = pet.name || 'the pet';
  const viewer = picture.viewer || null;
  const owner = picture.owner?.firstName || 'the owner';
  const caseId = picture.id;

  const [did, setDid] = useState({});
  useEffect(() => setDid(readDid(caseId)), [caseId]);
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');

  // Joining.
  const [first, setFirst] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [waiver, setWaiver] = useState(null);
  const [reading, setReading] = useState(false);
  // A sighting.
  const [minutesAgo, setMinutesAgo] = useState(0);
  const [sure, setSure] = useState('LIKELY');
  const [note, setNote] = useState('');
  const [seenBy, setSeenBy] = useState('');
  // After a search.
  const [searched, setSearched] = useState(null);
  const [covered, setCovered] = useState(null);
  const [missed, setMissed] = useState('');
  const [thanked, setThanked] = useState('');

  const plan = useMemo(() => planFor({ species: pet.species, temperament: pet.temperament, name }), [pet.species, pet.temperament, name]);
  const { steps } = useMemo(() => helperSteps({ picture, board, plan, did, now }), [picture, board, plan, did, now]);
  const todo = steps.filter((s) => !s.done);
  const done = steps.filter((s) => s.done);
  const step = todo.find((s) => s.id === openId) || todo[0] || null;
  const rest = todo.filter((s) => s !== step);
  const searches = board?.trail?.mine?.searches || 0;
  const list = useMemo(() => pickList(board?.areas || []), [board]);
  const pickedArea = (board?.areas || []).find((a) => a.id === picked) || null;

  // A step opened from the list, and each card of the way to an area, is brought to the top of the column.
  const card = useRef(null);
  useEffect(() => {
    if (openId || mode !== 'steps') card.current?.scrollIntoView({ block: 'start' });
  }, [openId, mode]);

  const joined = Boolean(viewer?.waiver);
  const go = (next) => {
    setWrong('');
    setMode(next);
  };

  // The waiver's text and version, read when it is about to be asked for.
  useEffect(() => {
    if (mode !== 'join' || waiver) return undefined;
    let live = true;
    fetch('/api/legal/documents/liability-waiver', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('waiver'))))
      .then((doc) => live && setWaiver({ content: doc.content || '', version: doc.version || null }))
      .catch(() => live && setWrong('The waiver did not load. Check your connection and try again.'));
    return () => {
      live = false;
    };
  }, [mode, waiver]);

  const toAreas = () => {
    setThanked('');
    setPicked(null);
    if (!joined) go('join');
    else if (!viewer?.trained) go('before');
    else go('pick');
  };

  const join = async () => {
    setBusy(true);
    setWrong('');
    const out = await search.join({ name: first, waiverVersion: waiver?.version || null, signedIn: Boolean(viewer?.signedIn) });
    setBusy(false);
    if (out.error) {
      // The waiver was changed while this card was open: the new text is read before the tick counts.
      if (out.code === 'WAIVER_CHANGED') {
        setWaiver(null);
        setAgreed(false);
      }
      setWrong(out.error);
      return;
    }
    go('before');
  };

  const readIt = async () => {
    setBusy(true);
    // Recorded if it can be. Nothing waits on it: nobody is refused a search for want of it.
    await search.trained();
    setBusy(false);
    go('pick');
  };

  const take = async () => {
    if (!picked) return;
    setBusy(true);
    setWrong('');
    const out = await search.act({ unit: 'area', id: picked, action: 'claim' });
    setBusy(false);
    if (out.error) {
      if (out.code === 'NOT_JOINED' || out.code === 'WAIVER_NOT_ACCEPTED') go('join');
      else setWrong(out.error);
      return;
    }
    setPicked(null);
    go('steps');
  };

  const sayDone = (id) => {
    saveDid(caseId, id);
    setDid(readDid(caseId));
    setOpenId(null);
  };

  const finishArea = async () => {
    setBusy(true);
    setWrong('');
    const out = await search.act({ unit: 'area', id: holding.id, action: 'searched' });
    setBusy(false);
    if (out.error) {
      setWrong(out.error);
      return;
    }
    setSearched({ id: holding.id, name: areaName(holding, now) });
    setCovered(null);
    setMissed('');
    go('debrief');
  };

  const leaveArea = async () => {
    setBusy(true);
    setWrong('');
    const out = await search.act({ unit: 'area', id: holding.id, action: 'release' });
    setBusy(false);
    if (out.error) setWrong(out.error);
  };

  const debrief = async () => {
    setBusy(true);
    setWrong('');
    const out = await search.act({ unit: 'area', id: searched.id, action: 'debrief', covered, note: missed.trim() });
    setBusy(false);
    if (out.error) {
      setWrong(out.error);
      return;
    }
    setThanked(searched.name);
    go('steps');
  };

  const sendSighting = async () => {
    if (!place) {
      setWrong(`Click the map where you saw ${name}.`);
      return;
    }
    setBusy(true);
    setWrong('');
    const out = await search.sighting({ lat: place.lat, lng: place.lng, sure, minutesAgo, note: note.trim(), name: (seenBy || viewer?.firstName || '').trim() });
    setBusy(false);
    if (out.error) {
      setWrong(out.error);
      return;
    }
    setPlace(null);
    setNote('');
    go('sent');
  };

  const look = petLook(pet);
  const head = (
    <header className="mt-5">
      <div className="flex items-start gap-4">
        {pet.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pet.photoUrl} alt={`${name}`} className="h-24 w-24 shrink-0 rounded-xl bg-midnight-100 object-cover" />
        ) : null}
        <div className="min-w-0">
          <h1 className="text-[30px] font-bold leading-9 text-midnight-900">Help find {name}</h1>
          <p className="mt-1 text-[15px] leading-[22px] text-midnight-700">{[look, picture.guide?.lookFor].filter(Boolean).join('. ')}</p>
        </div>
      </div>
      <p className="mt-3 text-[16px] font-semibold leading-6 text-midnight-900">
        {last.title}
        {last.place ? ` near ${last.place}` : ''}.
      </p>
      {picture.approach ? <p className="mt-1 text-[15px] leading-[23px] text-midnight-700">{picture.approach}</p> : null}
      {mode !== 'seen' && mode !== 'sent' ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={() => {
              setPlace(null);
              go('seen');
            }}
            className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-midnight-900 px-5 text-[16px] font-bold text-white hover:bg-midnight-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-midnight-900 focus-visible:ring-offset-2"
          >
            I&apos;ve seen {name}
          </button>
          {picture.owner?.phone ? (
            <span className="text-[15px] text-midnight-700">
              or call {owner}:{' '}
              <a href={`tel:${picture.owner.phone}`} className="font-bold text-midnight-900 underline underline-offset-2">
                {picture.owner.phone}
              </a>
            </span>
          ) : null}
        </div>
      ) : null}
    </header>
  );

  if (mode === 'seen') {
    return (
      <>
        {head}
        <section ref={card} className={`${CARD} scroll-mt-4`} aria-label={`Where you saw ${name}`}>
          <p className={SMALL}>A sighting</p>
          <h2 className={TITLE}>Where did you see {name}?</h2>
          <p className="mt-2 text-[16px] leading-6 text-midnight-800">Click the map at the spot. {place ? 'The spot is marked. Click again to move it.' : 'No spot is marked yet.'}</p>
          <Choice label="When" options={WHEN} value={minutesAgo} onChange={setMinutesAgo} />
          <Choice label={`How sure are you that it was ${name}`} options={SURE} value={sure} onChange={setSure} />
          <label className="mt-4 block text-[14px] font-semibold text-midnight-800">
            Which way {name} was going, and anything else you saw
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} className={`${FIELD} py-2 font-normal`} />
          </label>
          {!viewer?.firstName ? (
            <label className="mt-4 block text-[14px] font-semibold text-midnight-800">
              Your first name
              <input value={seenBy} onChange={(e) => setSeenBy(e.target.value)} maxLength={40} className={`${FIELD} min-h-[44px] font-normal`} />
            </label>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Main onClick={sendSighting} busy={busy}>
              Send to {owner}
            </Main>
            <Quiet onClick={() => go('steps')}>Cancel</Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </section>
      </>
    );
  }

  if (mode === 'sent') {
    return (
      <>
        {head}
        <section className={CARD}>
          <h2 className="text-[24px] font-bold leading-[30px] text-midnight-900">Sent to {owner}</h2>
          <p className="mt-2 text-[16px] leading-6 text-midnight-800">
            Your sighting is on the map for everyone looking. If {name} is still in view, stay where you are and send it again when {name} moves.
          </p>
          <div className="mt-5">
            <Main onClick={() => go('steps')}>Back to what you can do</Main>
          </div>
        </section>
      </>
    );
  }

  if (mode === 'join') {
    return (
      <>
        {head}
        <section ref={card} className={`${CARD} scroll-mt-4`} aria-label="Join the search">
          <p className={SMALL}>Before you take an area</p>
          <h2 className={TITLE}>Join the search</h2>
          {!viewer?.signedIn ? (
            <label className="mt-4 block text-[14px] font-semibold text-midnight-800">
              Your first name
              <input value={first} onChange={(e) => setFirst(e.target.value)} maxLength={40} autoComplete="given-name" className={`${FIELD} min-h-[44px] font-normal`} />
            </label>
          ) : null}
          <label className="mt-4 flex items-start gap-3">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-midnight-900" />
            <span className="text-[16px] leading-6 text-midnight-900">{SAFETY_AGREEMENT}</span>
          </label>
          <div className="ml-8 mt-1">
            <Quiet onClick={() => setReading(true)}>Read the safety rules and the waiver</Quiet>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Main onClick={join} busy={busy} disabled={!agreed || !waiver || (!viewer?.signedIn && !first.trim())}>
              Join the search
            </Main>
            <Quiet onClick={() => go('steps')}>Back</Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </section>
        {reading ? <RulesAndWaiver waiver={waiver} onClose={() => setReading(false)} /> : null}
      </>
    );
  }

  if (mode === 'before') {
    return (
      <>
        {head}
        <section ref={card} className={`${CARD} scroll-mt-4`} aria-label="Before you go out">
          <h2 className="text-[24px] font-bold leading-[30px] text-midnight-900">Before you go out</h2>
          <ol className="mt-3 space-y-3">
            {searchTraining(name).map((point) => (
              <li key={point.title}>
                <p className="text-[16px] font-bold leading-6 text-midnight-900">{point.title}</p>
                {point.text ? <p className="text-[15px] leading-[23px] text-midnight-700">{point.text}</p> : null}
              </li>
            ))}
          </ol>
          <div className="mt-5">
            <Main onClick={readIt} busy={busy}>
              Continue
            </Main>
          </div>
        </section>
      </>
    );
  }

  if (mode === 'pick') {
    const row = (area) => {
      const on = picked === area.id;
      return (
        <li key={area.id}>
          <button
            type="button"
            disabled={area.full}
            aria-pressed={on}
            onClick={() => setPicked(area.id)}
            className={`block min-h-[56px] w-full px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-midnight-900 disabled:opacity-50 ${on ? 'bg-flash-100' : 'hover:bg-midnight-50'}`}
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-[16px] font-bold leading-[22px] text-midnight-900">{areaName(area, now)}</span>
              <span className="shrink-0 text-right text-[14px] font-semibold leading-5 text-midnight-700">{areaStatus(area, now)}</span>
            </span>
            {area.reach ? <span className="block text-[13px] leading-[19px] text-midnight-500">{area.reach}</span> : null}
          </button>
        </li>
      );
    };
    return (
      <>
        {head}
        <section ref={card} className={`${CARD} scroll-mt-4`} aria-label="Pick an area to search">
          <h2 className="text-[24px] font-bold leading-[30px] text-midnight-900">Pick an area to search</h2>
          <p className="mt-2 text-[16px] leading-6 text-midnight-800">Each area says who is on it or when it was last searched. Click one here or on the map.</p>
          <ul className="mt-4 divide-y divide-midnight-200 rounded-lg border border-midnight-200">{list.now.map(row)}</ul>
          {list.earlier.length ? (
            <>
              <p className="mt-5 text-[14px] font-semibold text-midnight-700">Ground from before {name} was last seen</p>
              <ul className="mt-2 divide-y divide-midnight-200 rounded-lg border border-midnight-200">{list.earlier.map(row)}</ul>
            </>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {pickedArea ? (
              <Main onClick={take} busy={busy}>
                {isSeenCircle(pickedArea) ? "I'll go there" : `I'll search ${pickedArea.name}`}
              </Main>
            ) : null}
            <Quiet onClick={() => go('steps')}>Back</Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </section>
      </>
    );
  }

  if (mode === 'debrief' && searched) {
    return (
      <>
        {head}
        <section ref={card} className={`${CARD} scroll-mt-4`} aria-label="After your search">
          <h2 className="text-[24px] font-bold leading-[30px] text-midnight-900">Thank you for searching {searched.name}</h2>
          <p className="mt-2 text-[16px] leading-6 text-midnight-800">Two things help whoever looks there next.</p>
          <Choice label="How much of it did you cover" options={COVERED} value={covered} onChange={setCovered} />
          <label className="mt-4 block text-[14px] font-semibold text-midnight-800">
            Anything you could not get to
            <textarea value={missed} onChange={(e) => setMissed(e.target.value)} rows={2} maxLength={300} className={`${FIELD} py-2 font-normal`} />
          </label>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Main onClick={debrief} busy={busy} disabled={!covered}>
              Save
            </Main>
            <Quiet
              onClick={() => {
                setThanked(searched.name);
                go('steps');
              }}
            >
              Skip
            </Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </section>
      </>
    );
  }

  // The steps. Someone on an area sees that area first: it is what they are doing now.
  const brief = holding ? briefOnPage(briefFor({ way: 'foot', pet: { petName: pet.name, petSpecies: pet.species, temperament: pet.temperament } }), { unit: 'area' }) : [];
  const hasGear = leadsWithGear(step?.gear);
  return (
    <>
      {head}
      {thanked ? <p className="mt-6 rounded-lg bg-midnight-50 px-3 py-2 text-[15px] leading-[22px] text-midnight-900">Your search of {thanked} is on the record with the time. Thank you.</p> : null}

      {holding ? (
        <section className={CARD} aria-label="The area you picked">
          <p className={SMALL}>{isSeenCircle(holding) ? 'You said you would go here' : 'You are searching'}</p>
          <h2 className={TITLE}>{areaName(holding, now)}</h2>
          {holding.reach ? <p className="mt-1 text-[15px] leading-[22px] text-midnight-700">{holding.reach}</p> : null}
          {holding.landmarks?.length ? <p className="mt-1 text-[15px] leading-[22px] text-midnight-700">Near {holding.landmarks.join(', ')}.</p> : null}
          <p className="mt-3 text-[16px] font-semibold leading-6 text-midnight-900">{OWN_DECISION}</p>
          {[...brief, plan.footNote].filter(Boolean).map((line, i) => (
            <p key={i} className="mt-2 text-[15px] leading-[23px] text-midnight-700">
              {line}
            </p>
          ))}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Main onClick={finishArea} busy={busy}>
              I searched it
            </Main>
            <Quiet onClick={leaveArea}>I am not searching it after all</Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </section>
      ) : step ? (
        <section ref={card} className={`${CARD} scroll-mt-4`} aria-label="Do this now">
          <p className={SMALL}>{step === todo[0] ? 'Do this now' : 'You opened this step'}</p>
          <h2 className={TITLE}>{step.type === 'GROUND' && searches ? 'Search another area' : step.title}</h2>
          {step.why ? <p className="mt-2 text-[16px] leading-6 text-midnight-800">{step.why}</p> : null}
          <Words lines={step.body} />
          <Finding finding={step.finding} />
          {step.type === 'GROUND' ? (
            <div className="mt-5">
              <Main onClick={toAreas}>Pick an area</Main>
            </div>
          ) : (
            <>
              <Gear gear={step.gear} main>
                {hasGear ? <Plain onClick={() => sayDone(step.id)}>Done</Plain> : <Main onClick={() => sayDone(step.id)}>{step.type === 'OWN' ? 'I checked' : 'Done'}</Main>}
                {step !== todo[0] ? <Quiet onClick={() => setOpenId(null)}>Back to the first step</Quiet> : null}
              </Gear>
            </>
          )}
        </section>
      ) : null}

      {/* Someone on an area has one thing to do. The rest of the list comes back when they are done there. */}
      {holding ? null : <Rows title="Then" rows={rest.map((s) => ({ id: s.id, title: s.title }))} onOpen={setOpenId} numbered={step !== todo[0] ? 0 : 2} />}

      {done.length && !holding ? (
        <p className="mt-8 text-[14px] leading-[21px] text-midnight-600">
          Done: {done.map((s) => s.title.charAt(0).toLowerCase() + s.title.slice(1)).join(', ')}.
        </p>
      ) : null}
    </>
  );
}
