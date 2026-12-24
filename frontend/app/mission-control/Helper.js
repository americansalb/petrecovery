'use client';

/**
 * The cards of a person who came to help.
 *
 * Founder, 2026-12-23: "The people that they rally around them also need
 * to know what to do." And: "Should feel like a video game ... It should
 * be extremely intentional in every moment." So helping is a run of
 * moments, each one card with a title, one line and one yellow button:
 *
 *  - the briefing: who is missing, what to look for, what to do on
 *    seeing the pet, and one button to start;
 *  - the step to do now, worked out for this pet in
 *    app/lib/searchSteps.js, the marks at the top of the card being the
 *    whole list;
 *  - picking an area, on the map or in the list beside it;
 *  - searching it;
 *  - saying how it went, which puts it on the record and lights it on
 *    the map.
 *
 * "I've seen <name>" is in the corner at every moment, because that is
 * the one thing that cannot wait.
 *
 * Nobody is given an area (founder, 2026-12-22: "let them pick what
 * they're going to search. It should be their choice"). The list holds
 * every area with who is on it or when it was last searched; nothing in
 * it is picked for anyone, and the yellow button is there only after the
 * pick. After the pick the card carries one sentence of caution,
 * OWN_DECISION, and names no obstacle.
 *
 * Joining is the tick beside the agreement, with the safety rules and the
 * waiver one tap away, and "Before you go out" follows it as a step
 * everyone passes through.
 *
 * The game is app/lib/trail.js: paw prints for an area searched and for
 * saying how it went, and one count the whole team shares, areas searched
 * in the last twelve hours. Nothing for speed, and no board of who has
 * the most.
 */
import { useEffect, useMemo, useState } from 'react';
import { goneWords, helperSteps, petLook } from '@/app/lib/searchSteps';
import { planFor } from '@/app/lib/searchPlan';
import { briefFor, briefOnPage } from '@/app/lib/brief';
import { OWN_DECISION, areaName, areaStatus, isSeenCircle, pickList } from '@/app/lib/searchRecord';
import { FRESH_HOURS, freshAreas, nextRank, searchedLately } from '@/app/lib/trail';
import { SAFETY_AGREEMENT, SAFETY_RULES, searchTraining } from '@/app/lib/safetyRules';
import { legalBlocks, boldRuns } from '@/app/lib/legalBlocks';
import { readDid, saveDid } from '@/app/lib/helperIdentity';
import MarkPlaces, { MARK_WORDS, placesWords } from './MarkPlaces';
import { Choice, FIELD, Gear, Label, Line, Main, Panel, Paw, Pips, Plain, Quiet, Title, Why, Wrong, firstSentence, leadsWithGear, wordsOf } from './ui';

const WHEN = [
  [0, 'Just now'],
  [30, '30 min ago'],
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
/** Where a card sits: under the pet's name on a computer, along the bottom on a narrow screen. */
const CARD = 'mc-in absolute inset-x-3 bottom-3 max-h-[60%] overflow-y-auto p-5 lg:inset-x-auto lg:bottom-auto lg:left-5 lg:top-[96px] lg:max-h-[calc(100%-116px)] lg:w-[420px]';
/** A card that takes the middle of the screen: the briefing, joining, "Before you go out". */
const OVER = 'pointer-events-auto absolute inset-0 flex items-center justify-center overflow-y-auto bg-midnight-950/70 p-4 lg:p-8';

/** The first sentence of a line of the brief, and the whole line for whoever asks. No word is changed. */

/** The safety rules and the waiver, one tap from the tick. */
function RulesAndWaiver({ waiver, onClose }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-[1200] flex items-center justify-center bg-midnight-950/80 p-6">
      <div role="dialog" aria-modal="true" aria-label="Safety rules and waiver" className="mc-panel flex max-h-[86vh] w-full max-w-2xl flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <h2 className="text-[20px] font-extrabold text-white">Safety rules and waiver</h2>
          <Plain onClick={onClose}>Close</Plain>
        </div>
        <div className="overflow-y-auto px-6 py-5">
          <h3 className="text-[17px] font-extrabold text-white">Safety rules</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {SAFETY_RULES.map((rule) => (
              <li key={rule} className="text-[15px] leading-[23px] text-midnight-200">
                {rule}
              </li>
            ))}
          </ul>
          {waiver ? (
            legalBlocks(waiver.content).map((block, i) => {
              if (block.kind === 'rule') return <hr key={i} className="my-5 border-white/10" />;
              if (block.kind === 'list') {
                return (
                  <ul key={i} className="mt-2 list-disc space-y-1 pl-5">
                    {block.items.map((item, j) => (
                      <li key={j} className="text-[15px] leading-[23px] text-midnight-200">
                        {boldRuns(item).map((run, k) => (run.bold ? <strong key={k}>{run.text}</strong> : <span key={k}>{run.text}</span>))}
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.kind === 'p') {
                return (
                  <p key={i} className="mt-3 text-[15px] leading-[23px] text-midnight-200">
                    {boldRuns(block.text).map((run, k) => (run.bold ? <strong key={k}>{run.text}</strong> : <span key={k}>{run.text}</span>))}
                  </p>
                );
              }
              return (
                <h3 key={i} className={`font-extrabold text-white ${block.kind === 'h1' ? 'mt-8 text-[19px]' : 'mt-5 text-[16px]'}`}>
                  {block.text}
                </h3>
              );
            })
          ) : (
            <p className="mt-6 text-[15px] text-midnight-300">The waiver is loading.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Helper({ search, last, now, mode, setMode, picked, setPicked, setHot, place, setPlace, holding, marking = null, marks = [], onMarking, onAbout }) {
  const { picture, board } = search;
  const pet = picture.pet || {};
  const name = pet.name || 'the pet';
  const viewer = picture.viewer || null;
  const owner = picture.owner?.firstName || 'the owner';
  const caseId = picture.id;

  const [did, setDid] = useState({});
  useEffect(() => setDid(readDid(caseId)), [caseId]);
  const [openId, setOpenId] = useState(null);
  const [why, setWhy] = useState(false);
  const [all, setAll] = useState(false);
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
  const index = step ? todo.indexOf(step) : 0;
  const next = todo[index + 1] || null;
  const mine = board?.trail?.mine || null;
  const list = useMemo(() => pickList(board?.areas || []), [board]);
  const pickedArea = (board?.areas || []).find((a) => a.id === picked) || null;
  const team = freshAreas(board?.areas || [], now);
  const joined = Boolean(viewer?.waiver);

  // The first moment: someone who has done nothing here yet is told who is missing before anything else.
  useEffect(() => {
    if (mode !== 'start') return;
    const begun = joined || Boolean(holding) || Object.keys(readDid(caseId)).length > 0;
    setMode(begun ? 'steps' : 'brief');
  }, [mode, joined, holding, caseId, setMode]);

  // The map shows what the open card is about: the flyers for flyers, the homes for door to door.
  const aboutKind = mode === 'steps' && !holding && MARK_WORDS[step?.kind] ? step.kind : null;
  useEffect(() => onAbout(aboutKind), [aboutKind, onAbout]);

  const go = (to) => {
    onMarking(null);
    setWrong('');
    setWhy(false);
    setHot(null);
    setMode(to);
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

  const toSeen = () => {
    setPlace(null);
    go('seen');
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
    setAll(false);
    go('steps');
  };

  const sayDone = (id) => {
    saveDid(caseId, id);
    setDid(readDid(caseId));
    setOpenId(null);
    setWhy(false);
  };

  const saveMarks = async (body) => {
    const out = await search.mark(body);
    if (out.error) return out;
    onMarking(null);
    setThanked(`${placesWords(body.kind, body.places.length)} ${body.places.length === 1 ? 'is' : 'are'} on the map for everyone. Thank you.`);
    sayDone(body.kind);
    return out;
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
    setThanked(`Your search of ${searched.name} is on the record with the time. Thank you.`);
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

  // The corner: what the whole team has done, what this person has, and the one thing that cannot wait.
  const up = mine ? nextRank(mine.paws) : null;
  const corner = (
    <Panel as="div" className="absolute right-3 top-[84px] flex h-[64px] items-center gap-4 !rounded-[20px] pl-4 pr-2 lg:right-5 lg:top-5">
      {team.total ? (
        <div className="hidden md:block" title={`Areas searched in the last ${FRESH_HOURS} hours, or being searched now`}>
          <p className="text-[15px] font-extrabold leading-[18px] tabular-nums text-white">
            {team.fresh} of {team.total} areas
          </p>
          <p className="text-[12px] leading-[15px] text-midnight-300">searched in {FRESH_HOURS} h or being searched</p>
        </div>
      ) : null}
      {joined && mine ? (
        <div className="hidden border-l border-white/10 pl-4 md:block" title="Your paw prints on this search: 3 for an area searched, 1 for saying how it went">
          <p className="flex items-center gap-1.5 text-[15px] font-extrabold leading-[18px] tabular-nums text-flash-300">
            <Paw /> {mine.paws}
            {mine.rank ? <span className="text-white">{mine.rank}</span> : null}
          </p>
          <p className="text-[12px] leading-[15px] text-midnight-300">{up ? `${up.need} to ${up.name}` : 'paw prints'}</p>
        </div>
      ) : null}
      {mode !== 'seen' && mode !== 'sent' ? (
        <button type="button" onClick={toSeen} className="h-12 rounded-[14px] bg-white px-5 text-[16px] font-extrabold text-midnight-950 hover:bg-midnight-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300 focus-visible:ring-offset-2 focus-visible:ring-offset-midnight-950">
          I&apos;ve seen {name}
        </button>
      ) : null}
    </Panel>
  );

  if (mode === 'start') return null;

  if (mode === 'brief') {
    const look = [petLook(pet), picture.guide?.lookFor].filter(Boolean).join('. ');
    return (
      <div className={OVER}>
        <Panel className="mc-in flex w-full max-w-[860px] overflow-hidden !rounded-[28px]" aria-label={`${name} is missing`}>
          {pet.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pet.photoUrl} alt={name} className="hidden w-[340px] shrink-0 bg-midnight-800 object-cover md:block" />
          ) : null}
          <div className="min-w-0 flex-1 p-7 lg:p-9">
            <Label>{picture.lastSeen?.at ? `Missing ${goneWords(picture.lastSeen.at, now)}` : 'Missing'}</Label>
            <h2 className="mt-2 text-[60px] font-extrabold leading-[60px] tracking-tight text-white">{name}</h2>
            {look ? <p className="mt-3 text-[16px] leading-[24px] text-midnight-200">{look}</p> : null}
            <p className="mt-4 flex items-center gap-2 text-[15px] font-extrabold text-flash-300">
              <span className="mc-live" aria-hidden="true" />
              {last.title}
              {last.place ? ` near ${last.place}` : ''}
            </p>
            {picture.approach ? (
              <div className="mt-5 rounded-2xl bg-white/[0.06] px-4 py-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-midnight-400">If you see {name}</p>
                <p className="mt-1 text-[15px] leading-[22px] text-white">{picture.approach}</p>
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Main onClick={() => go('steps')}>Help find {name}</Main>
              <Plain onClick={toSeen}>I&apos;ve seen {name}</Plain>
            </div>
          </div>
        </Panel>
      </div>
    );
  }

  if (marking) {
    return (
      <>
        {corner}
        <MarkPlaces kind={marking} marks={marks} asksName={!viewer?.firstName} className={CARD} onSave={saveMarks} onCancel={() => onMarking(null)} />
      </>
    );
  }

  if (mode === 'join') {
    return (
      <>
        {corner}
        <div className={OVER}>
          <Panel className="mc-in w-full max-w-[480px] p-7" aria-label="Join the search">
            <Label>Before you take an area</Label>
            <Title>Join the search</Title>
            {!viewer?.signedIn ? (
              <label className="mt-4 block text-[13px] font-bold text-midnight-300">
                Your first name
                <input value={first} onChange={(e) => setFirst(e.target.value)} maxLength={40} autoComplete="given-name" className={`${FIELD} h-[48px]`} />
              </label>
            ) : null}
            <label className="mt-5 flex items-start gap-3">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-flash-300" />
              <span className="text-[15px] leading-[22px] text-white">{SAFETY_AGREEMENT}</span>
            </label>
            <div className="ml-9">
              <Quiet onClick={() => setReading(true)}>Read the safety rules and the waiver</Quiet>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Main onClick={join} busy={busy} disabled={!agreed || !waiver || (!viewer?.signedIn && !first.trim())}>
                Join the search
              </Main>
              <Quiet onClick={() => go('steps')}>Back</Quiet>
            </div>
            <Wrong>{wrong}</Wrong>
          </Panel>
        </div>
        {reading ? <RulesAndWaiver waiver={waiver} onClose={() => setReading(false)} /> : null}
      </>
    );
  }

  if (mode === 'before') {
    return (
      <>
        {corner}
        <div className={OVER}>
          <Panel className="mc-in w-full max-w-[820px] p-7" aria-label="Before you go out">
            <Title>Before you go out</Title>
            <ol className="mt-5 grid gap-x-8 gap-y-4 md:grid-cols-2">
              {searchTraining(name).map((point, i) => (
                <li key={point.title} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[13px] font-extrabold tabular-nums text-flash-300">{i + 1}</span>
                  <div>
                    <p className="text-[15px] font-extrabold leading-[21px] text-white">{point.title}</p>
                    {point.text ? <p className="mt-0.5 text-[13px] leading-[19px] text-midnight-300">{point.text}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6">
              <Main onClick={readIt} busy={busy}>
                Continue
              </Main>
            </div>
          </Panel>
        </div>
      </>
    );
  }

  if (mode === 'seen') {
    return (
      <>
        {corner}
        <Panel className={CARD} aria-label={`Where you saw ${name}`}>
          <Label live>A sighting</Label>
          <Title>Where did you see {name}?</Title>
          <Line>{place ? 'The spot is marked. Click again to move it.' : 'Click the map at the spot.'}</Line>
          <Choice label="When" options={WHEN} value={minutesAgo} onChange={setMinutesAgo} />
          <Choice label={`How sure are you that it was ${name}`} options={SURE} value={sure} onChange={setSure} />
          <label className="mt-4 block text-[13px] font-bold text-midnight-300">
            Which way {name} was going, and anything else you saw
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={`${FIELD} py-2`} />
          </label>
          {!viewer?.firstName ? (
            <label className="mt-4 block text-[13px] font-bold text-midnight-300">
              Your first name
              <input value={seenBy} onChange={(e) => setSeenBy(e.target.value)} maxLength={40} className={`${FIELD} h-[46px]`} />
            </label>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Main onClick={sendSighting} busy={busy}>
              Send to {owner}
            </Main>
            <Quiet onClick={() => go('steps')}>Cancel</Quiet>
          </div>
          {picture.owner?.phone ? (
            <p className="mt-2 text-[14px] text-midnight-300">
              or call {owner}:{' '}
              <a href={`tel:${picture.owner.phone}`} className="font-extrabold text-white underline underline-offset-2">
                {picture.owner.phone}
              </a>
            </p>
          ) : null}
          <Wrong>{wrong}</Wrong>
        </Panel>
      </>
    );
  }

  if (mode === 'sent') {
    return (
      <>
        {corner}
        <Panel className={CARD}>
          <Label>On the map for everyone</Label>
          <Title>Sent to {owner}</Title>
          <Line>
            If {name} is still in view, stay where you are and send it again when {name} moves.
          </Line>
          <div className="mt-5">
            <Main onClick={() => go('steps')}>Back to what you can do</Main>
          </div>
        </Panel>
      </>
    );
  }

  if (mode === 'pick') {
    const row = (area) => {
      const on = picked === area.id;
      const lit = area.status === 'IN_PROGRESS' ? 'bg-flash-300' : searchedLately(area, now) ? 'bg-emerald-400' : 'border border-white/40';
      return (
        <li key={area.id}>
          <button
            type="button"
            disabled={area.full}
            aria-pressed={on}
            onClick={() => setPicked(area.id)}
            onMouseEnter={() => setHot(area.id)}
            onMouseLeave={() => setHot(null)}
            className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300 disabled:opacity-40 ${on ? 'bg-flash-300 text-midnight-950' : 'text-white hover:bg-white/10'}`}
          >
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${on ? 'bg-midnight-950' : lit}`} aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-[15px] font-extrabold leading-[20px]">{areaName(area, now)}</span>
              <span className={`text-[13px] font-semibold leading-[18px] ${on ? 'text-midnight-950' : 'text-midnight-300'}`}>{areaStatus(area, now)}</span>
            </span>
          </button>
        </li>
      );
    };
    return (
      <>
        {corner}
        <Panel className={CARD} aria-label="Pick an area to search">
          <Label>Your choice</Label>
          <Title>Pick an area to search</Title>
          <Line>On the map or here. Dark ground has not been searched. A search lights it, and the light fades over a day.</Line>
          <ul className="mt-4 space-y-1">{list.now.map(row)}</ul>
          {list.earlier.length ? (
            <>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.16em] text-midnight-400">Ground from before {name} was last seen</p>
              <ul className="mt-2 space-y-1">{list.earlier.map(row)}</ul>
            </>
          ) : null}
          <div className="sticky bottom-[-20px] -mx-5 -mb-5 mt-4 flex flex-wrap items-center gap-3 rounded-b-[22px] bg-midnight-950 px-5 pb-4 pt-3">
            {pickedArea ? (
              <Main onClick={take} busy={busy}>
                {isSeenCircle(pickedArea) ? "I'll go there" : `I'll search ${pickedArea.name}`}
              </Main>
            ) : null}
            <Quiet onClick={() => go('steps')}>Back</Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </Panel>
      </>
    );
  }

  if (mode === 'debrief' && searched) {
    return (
      <>
        {corner}
        <Panel className={CARD} aria-label="After your search">
          <Label>On the record</Label>
          <Title>Thank you for searching {searched.name}</Title>
          <Line>Two things help whoever looks there next.</Line>
          <Choice label="How much of it did you cover" options={COVERED} value={covered} onChange={setCovered} />
          <label className="mt-4 block text-[13px] font-bold text-midnight-300">
            Anything you could not get to
            <textarea value={missed} onChange={(e) => setMissed(e.target.value)} rows={2} maxLength={300} className={`${FIELD} py-2`} />
          </label>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Main onClick={debrief} busy={busy} disabled={!covered}>
              Save
            </Main>
            <Quiet
              onClick={() => {
                setThanked(`Your search of ${searched.name} is on the record with the time. Thank you.`);
                go('steps');
              }}
            >
              Skip
            </Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </Panel>
      </>
    );
  }

  // Someone on an area sees that area and nothing else: it is what they are doing now.
  if (holding) {
    const brief = [...briefOnPage(briefFor({ way: 'foot', pet: { petName: pet.name, petSpecies: pet.species, temperament: pet.temperament } }), { unit: 'area' }), plan.footNote].filter(Boolean);
    return (
      <>
        {corner}
        <Panel className={CARD} aria-label="The area you picked">
          <Label live>{isSeenCircle(holding) ? 'You said you would go here' : 'You are searching'}</Label>
          <Title>{areaName(holding, now)}</Title>
          <Line>{holding.reach}</Line>
          <p className="mt-3 text-[15px] font-bold leading-[22px] text-white">{OWN_DECISION}</p>
          <ul className="mt-4 space-y-2 border-t border-white/10 pt-4">
            {brief.map((line, i) => (
              <li key={i} className="flex gap-3 text-[14px] leading-[21px] text-midnight-200">
                <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-flash-300" aria-hidden="true" />
                <span>{all ? line : firstSentence(line).first}</span>
              </li>
            ))}
          </ul>
          {brief.some((line) => firstSentence(line).first !== line) ? (
            <Quiet onClick={() => setAll(!all)} expanded={all}>
              {all ? 'Show less' : 'Read all of it'}
            </Quiet>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Main onClick={finishArea} busy={busy}>
              I searched it
            </Main>
            <Quiet onClick={leaveArea}>I am not searching it after all</Quiet>
          </div>
          <Wrong>{wrong}</Wrong>
        </Panel>
      </>
    );
  }

  // The step to do now.
  const led = step ? leadsWithGear(step.gear) : false;
  const { line, rest } = wordsOf(step);
  const hasWhy = Boolean(step && (rest.length || step.finding));
  const doneWords = step?.type === 'OWN' ? 'I checked' : MARK_WORDS[step?.kind] || 'Done';
  const finishStep = () => (MARK_WORDS[step.kind] ? onMarking(step.kind) : sayDone(step.id));
  return (
    <>
      {corner}
      {step ? (
        <Panel key={step.id} className={CARD} aria-label="Do this now">
          <Pips done={done} todo={todo} open={step.id} onOpen={(id) => { setOpenId(id); setWhy(false); }} />
          <Label>{step === todo[0] ? 'Do this now' : `Step ${index + 1} of ${todo.length}`}</Label>
          <Title>{step.type === 'GROUND' && mine?.searches ? 'Search another area' : step.title}</Title>
          <Line>{line}</Line>
          {thanked ? <p className="mt-3 rounded-2xl bg-emerald-400/15 px-4 py-2 text-[14px] font-semibold leading-[20px] text-emerald-300">{thanked}</p> : null}
          {step.type === 'GROUND' ? (
            <div className="mt-4">
              <Main onClick={toAreas}>Pick an area</Main>
            </div>
          ) : (
            <Gear gear={step.gear} main={led}>
              {led ? <Plain onClick={finishStep}>{doneWords}</Plain> : <Main onClick={finishStep}>{doneWords}</Main>}
            </Gear>
          )}
          <div className="mt-2 flex items-center justify-between gap-3">
            {hasWhy ? (
              <Quiet onClick={() => setWhy(!why)} expanded={why}>
                {why ? 'Hide why' : 'Why this'}
              </Quiet>
            ) : (
              <span />
            )}
            {next ? (
              <button type="button" onClick={() => { setOpenId(next.id); setWhy(false); }} className="flex h-[44px] min-w-0 items-center gap-2 rounded px-1 text-[14px] text-midnight-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300">
                <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-[0.16em] text-midnight-400">Next</span>
                <span className="truncate font-semibold">{next.title}</span>
              </button>
            ) : null}
          </div>
          {why ? <Why words={rest} finding={step.finding} /> : null}
        </Panel>
      ) : (
        <Panel className={CARD}>
          <Label>Thank you</Label>
          <Title>You have done every step</Title>
          <Line>If you see {name}, press the button in the corner.</Line>
        </Panel>
      )}
    </>
  );
}
