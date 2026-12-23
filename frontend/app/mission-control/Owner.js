'use client';

/**
 * The column of whoever runs the search: the owner.
 *
 * Founder, 2026-12-23: "When someone lost their own pet ... they need to
 * be told what to do, right? Based on statistics, based on data, based on
 * their current situation, not just generic advice, but based on their
 * actual data that they've inputted ... And then they need to be able to
 * rally people around them as fast as possible ... they can't be wasting
 * energy on trying to delegate tasks here and there."
 *
 * So the column is one step to do now, with why, what the owner entered
 * that bears on it, the published finding behind it and what the site
 * already made for it; then the steps after it; then who is looking. The
 * steps and their order come from app/lib/searchSteps.js. Nothing here
 * hands a task or an area to a person: the one message the owner sends
 * brings people to a screen that tells them what to do.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import MarkReunitedModal from '@/app/components/MarkReunitedModal';
import { builtOn, ownerSteps, staysOpen } from '@/app/lib/searchSteps';
import { agoShort } from '@/app/lib/searchRecord';
import { agoWords } from '@/app/lib/timeWords';
import { Finding, Gear, Main, Plain, Quiet, Rows, Words, Wrong, leadsWithGear } from './ui';

/** What the button that finishes a step says. */
const DONE_WORDS = { SIGHTING: 'I am going there', CHECK: 'I looked at it', RALLY: 'I sent it', OWN: 'I checked them' };

/** Who is looking, in a few sentences: who is on an area now, who searched what and when, and who has not yet. */
function peopleLines(people = [], now) {
  const helpers = people.filter((p) => p.kind !== 'owner');
  const on = helpers.filter((p) => p.on).map((p) => `${p.name || 'A helper'} is searching ${p.on.title} now.`);
  const did = helpers
    .filter((p) => !p.on && p.lastWalkedAt && p.lastOn)
    .sort((a, b) => new Date(b.lastWalkedAt) - new Date(a.lastWalkedAt))
    .map((p) => `${p.name || 'A helper'} searched ${p.lastOn.title} ${agoShort(p.lastWalkedAt, now)}.`);
  const idle = helpers.filter((p) => !p.on && !p.lastWalkedAt).length;
  const lines = [...on, ...did].slice(0, 5);
  const more = on.length + did.length - lines.length;
  if (more > 0) lines.push(`${more} more ${more === 1 ? 'person has' : 'people have'} searched.`);
  if (idle) lines.push(`${idle} ${idle === 1 ? 'person has' : 'people have'} joined and not searched yet.`);
  return { count: helpers.length, lines };
}

export default function Owner({ search, last, now }) {
  const { picture, board, plan } = search;
  const name = picture.pet?.name || 'your pet';
  const [openId, setOpenId] = useState(null);
  const [where, setWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [home, setHome] = useState(false);
  const [homeBusy, setHomeBusy] = useState(false);
  const [homeWrong, setHomeWrong] = useState(null);

  const link = typeof window !== 'undefined' ? `${window.location.origin}/mission-control?mission=${encodeURIComponent(picture.caseNumber || '')}` : '';
  const { why, source, steps, done } = useMemo(() => ownerSteps({ picture, plan, board, link, now }), [picture, plan, board, link, now]);
  const step = steps.find((s) => s.id === openId) || steps[0] || null;
  const rest = steps.filter((s) => s !== step);
  const facts = builtOn(picture, now);
  const people = peopleLines(board?.people || [], now);
  const rally = steps.find((s) => s.type === 'RALLY') || done.find((s) => s.type === 'RALLY');

  const finish = async () => {
    if (!step) return;
    setBusy(true);
    setWrong('');
    const r = step.record || {};
    let out;
    if (r.going) out = await search.answer(r.going, 'going');
    else if (r.check) out = await search.keepTask({ id: r.check, action: 'checked' });
    else {
      out = await search.addTask({ kind: r.kind, note: r.note || '', place: where.trim() });
      const id = out?.data?.task?.id;
      if (out.ok && id && !staysOpen(r.kind)) await search.keepTask({ id, action: 'done' });
    }
    setBusy(false);
    if (out?.error) {
      setWrong(out.error);
      return;
    }
    setOpenId(null);
    setWhere('');
  };

  const sayHome = async ({ resolution, resolutionNotes }) => {
    setHomeBusy(true);
    setHomeWrong(null);
    const out = await search.home({ resolution, resolutionNotes });
    setHomeBusy(false);
    if (out.error) setHomeWrong(out.error);
    else setHome(false);
  };

  const open = (id) => {
    setOpenId(id);
    setWhere('');
    setWrong('');
  };
  // A step opened from the list is brought to the top of the column, where the eye already is.
  const card = useRef(null);
  useEffect(() => {
    if (openId) card.current?.scrollIntoView({ block: 'start' });
  }, [openId]);
  const hasGear = leadsWithGear(step?.gear);
  const doneWords = step ? DONE_WORDS[step.type] || 'Done' : 'Done';

  return (
    <>
      <header className="mt-5">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-[30px] font-bold leading-9 text-midnight-900">Finding {name}</h1>
          <Quiet onClick={() => setHome(true)}>{name} is home</Quiet>
        </div>
        <p className="mt-1 text-[16px] leading-6 text-midnight-800">
          {last.title}
          {last.place ? ` near ${last.place}` : ''}.
        </p>
        {facts.length ? (
          <p className="mt-3 text-[14px] leading-[21px] text-midnight-600">
            <span className="font-semibold text-midnight-800">Your steps are worked out from what you told us: </span>
            {facts.join(' · ')}
          </p>
        ) : null}
        {why ? <p className="mt-1 text-[14px] leading-[21px] text-midnight-600">{why}</p> : null}
      </header>

      {step ? (
        <section ref={card} className="mt-6 scroll-mt-4 rounded-xl border-2 border-midnight-900 p-5" aria-label="Do this now">
          <p className="text-[13px] font-bold text-midnight-500">{step === steps[0] ? 'Do this now' : 'You opened this step'}</p>
          <h2 className="mt-1 text-[24px] font-bold leading-[30px] text-midnight-900">{step.title}</h2>
          {step.why ? <p className="mt-2 text-[16px] leading-6 text-midnight-800">{step.why}</p> : null}
          <Words lines={step.body} />
          {step.from?.length ? (
            <div className="mt-4 rounded-lg bg-midnight-50 px-3 py-2">
              <p className="text-[13px] font-bold text-midnight-600">From your report</p>
              {step.from.map((line, i) => (
                <p key={i} className="mt-1 text-[15px] leading-[22px] text-midnight-900">
                  {line}
                </p>
              ))}
            </div>
          ) : null}
          <Finding finding={step.finding} />
          {step.where ? (
            <label className="mt-4 block text-[14px] font-semibold text-midnight-800">
              {step.where}
              <input value={where} onChange={(e) => setWhere(e.target.value)} maxLength={160} className="mt-1 block min-h-[44px] w-full rounded-lg border border-midnight-300 px-3 text-[16px] font-normal text-midnight-900 focus:border-midnight-900 focus:outline-none" />
            </label>
          ) : null}
          <Gear gear={step.gear} main>
            {hasGear ? (
              <Plain onClick={finish} busy={busy}>
                {doneWords}
              </Plain>
            ) : (
              <Main onClick={finish} busy={busy}>
                {doneWords}
              </Main>
            )}
            {step !== steps[0] ? <Quiet onClick={() => open(null)}>Back to the first step</Quiet> : null}
          </Gear>
          <Wrong>{wrong}</Wrong>
        </section>
      ) : (
        <section className="mt-6 rounded-xl border-2 border-midnight-900 p-5">
          <h2 className="text-[22px] font-bold leading-7">Every step on the list is done</h2>
          <p className="mt-2 text-[16px] leading-6 text-midnight-800">New steps come up here when something changes: a sighting, or a station that is due a look.</p>
        </section>
      )}

      <Rows title="Then" rows={rest.map((s) => ({ id: s.id, title: s.title }))} onOpen={open} numbered={step === steps[0] ? 2 : 0} first={5} />

      <section className="mt-8" aria-label="People looking">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-midnight-500">People looking</h2>
        <p className="mt-2 text-[16px] font-semibold leading-6 text-midnight-900">{people.count ? `${people.count} ${people.count === 1 ? 'person has' : 'people have'} joined.` : 'Nobody has joined yet.'}</p>
        {people.lines.map((line, i) => (
          <p key={i} className="text-[15px] leading-[23px] text-midnight-700">
            {line}
          </p>
        ))}
        <p className="mt-2 text-[14px] leading-[21px] text-midnight-600">Everyone who opens your link is told what to do. You do not hand out tasks.</p>
        {rally && step?.type !== 'RALLY' ? <Gear gear={rally.gear.map((g) => ({ ...g, label: 'Copy the message to send' }))} /> : null}
      </section>

      {done.length ? (
        <details className="mt-8">
          <summary className="cursor-pointer text-[13px] font-bold uppercase tracking-wide text-midnight-500">Done ({done.length})</summary>
          <ul className="mt-2 divide-y divide-midnight-200 border-y border-midnight-200">
            {done.map((s) => (
              <li key={s.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-[15px] leading-[22px] text-midnight-800">{s.title}</span>
                <span className="shrink-0 text-[13px] text-midnight-500">{agoWords(s.doneAt, now)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {source ? <p className="mt-8 text-[13px] leading-[19px] text-midnight-500">The steps are drawn from: {source}.</p> : null}

      {home ? <MarkReunitedModal mission={{ petName: name }} onClose={() => setHome(false)} onConfirm={sayHome} isSaving={homeBusy} error={homeWrong} palette="mc-light" /> : null}
    </>
  );
}
