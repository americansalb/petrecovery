'use client';

/**
 * The cards of whoever runs the search: the owner.
 *
 * Founder, 2026-12-23: "When someone lost their own pet ... they need to
 * be told what to do, right? Based on statistics, based on data, based on
 * their current situation, not just generic advice, but based on their
 * actual data that they've inputted ... And then they need to be able to
 * rally people around them as fast as possible ... they can't be wasting
 * energy on trying to delegate tasks here and there."
 *
 * One card: the step to do now, as a title, one line and one yellow
 * button. What it is built on (what the owner entered, the engine's words
 * in full, the published finding) is under "Why this", one press away.
 * The marks at the top of the card are the whole list; the steps and
 * their order come from app/lib/searchSteps.js. In the corner: who is
 * looking, and one press that copies the message that brings more.
 * Nothing here hands a task or an area to a person: the message brings
 * people to a screen that tells them what to do.
 *
 * Nothing on this side cheers. The owner's pet is missing.
 */
import { useEffect, useMemo, useState } from 'react';
import MarkReunitedModal from '@/app/components/MarkReunitedModal';
import { ownerSteps, staysOpen } from '@/app/lib/searchSteps';
import { agoShort } from '@/app/lib/searchRecord';
import MarkPlaces, { MARK_WORDS } from './MarkPlaces';
import { FIELD, Gear, Label, Line, Main, Panel, Pips, Plain, Quiet, Title, Why, Wrong, leadsWithGear, wordsOf } from './ui';

/** What the button that finishes a step says. */
const DONE_WORDS = { SIGHTING: 'I am going there', CHECK: 'I looked at it', RALLY: 'I sent it', OWN: 'I checked them' };
/** Where a card sits: under the pet's name on a computer, along the bottom on a narrow screen. */
const CARD = 'mc-in absolute inset-x-3 bottom-3 max-h-[60%] overflow-y-auto p-5 lg:inset-x-auto lg:bottom-auto lg:left-5 lg:top-[96px] lg:max-h-[calc(100%-116px)] lg:w-[420px]';
/** What the small word over the title says of the first step. */
const NOW_WORDS = { SIGHTING: 'New sighting', CHECK: 'Due a look' };

/** Who is looking, a line to a person: who is on an area now, who searched what and when, and who has not yet. */
function peopleLines(people = [], now) {
  const helpers = people.filter((p) => p.kind !== 'owner');
  const line = (p, does, out = false) => ({ handle: p.handle || null, name: p.name || 'A helper', does, out });
  const on = helpers.filter((p) => p.on).map((p) => line(p, `searching ${p.on.title} now`, true));
  const did = helpers
    .filter((p) => !p.on && p.lastWalkedAt && p.lastOn)
    .sort((a, b) => new Date(b.lastWalkedAt) - new Date(a.lastWalkedAt))
    .map((p) => line(p, `searched ${p.lastOn.title} ${agoShort(p.lastWalkedAt, now)}`));
  const idle = helpers.filter((p) => !p.on && !p.lastWalkedAt).map((p) => line(p, 'joined, has not searched yet'));
  return { count: helpers.length, out: on.length, lines: [...on, ...did, ...idle] };
}

export default function Owner({ search, now, marking = null, marks = [], onMarking, onAbout }) {
  const { picture, board, plan } = search;
  const name = picture.pet?.name || 'your pet';
  const [openId, setOpenId] = useState(null);
  const [why, setWhy] = useState(false);
  const [where, setWhere] = useState('');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [who, setWho] = useState(false);
  const [said, setSaid] = useState('');
  const [home, setHome] = useState(false);
  const [homeBusy, setHomeBusy] = useState(false);
  const [homeWrong, setHomeWrong] = useState(null);
  // Handing the search to one person: the list of people turns into the pick.
  const [handing, setHanding] = useState(false);
  const [handBusy, setHandBusy] = useState(false);
  const [handWrong, setHandWrong] = useState('');

  // The owner, or the one person the owner handed the search to (app/lib/searchLead.js). `lead` is that person.
  const isOwner = Boolean(picture.viewer?.isOwner);
  const handed = Boolean(picture.viewer?.handed);
  const lead = board?.lead || null;
  const ownerName = picture.owner?.firstName || 'The owner';

  const link = typeof window !== 'undefined' ? `${window.location.origin}/mission-control?mission=${encodeURIComponent(picture.caseNumber || '')}` : '';
  const { steps, done } = useMemo(() => ownerSteps({ picture, plan, board, link, now }), [picture, plan, board, link, now]);
  const step = steps.find((s) => s.id === openId) || steps[0] || null;
  const index = step ? steps.indexOf(step) : 0;
  const next = steps[index + 1] || null;
  const people = peopleLines(board?.people || [], now);
  const rally = steps.find((s) => s.type === 'RALLY') || done.find((s) => s.type === 'RALLY');

  const open = (id) => {
    setOpenId(id);
    setWhy(false);
    setWhere('');
    setAsking(false);
    setWrong('');
  };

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
    open(null);
  };

  // The map shows what the open card is about: the flyers for flyers, the homes for door to door.
  const aboutKind = MARK_WORDS[step?.kind] ? step.kind : null;
  useEffect(() => onAbout(aboutKind), [aboutKind, onAbout]);

  // The places clicked are saved, and the task goes on the list, so the people helping get it too.
  const saveMarks = async (body) => {
    const out = await search.mark(body);
    if (out.error) return out;
    if (!step?.task) await search.addTask({ kind: body.kind, note: '', place: '' });
    onMarking(null);
    open(null);
    return out;
  };

  // A step that has a place (which corners, which groups) asks for it once the owner says it is done, not before.
  const press = () => {
    if (MARK_WORDS[step?.kind]) onMarking(step.kind);
    else if (step?.where && !asking) setAsking(true);
    else finish();
  };

  // One press gets people looking: the message is on the clipboard, ready to paste to anyone.
  const invite = async () => {
    const text = rally?.gear?.[0]?.text || '';
    try {
      await navigator.clipboard.writeText(text);
      setSaid('The message is copied. Paste it to neighbors, friends and family.');
    } catch {
      // No clipboard here: the step that shows the words is opened, to be copied by hand.
      if (rally) open(rally.id);
      setSaid('');
      return;
    }
    setTimeout(() => setSaid(''), 5000);
  };

  // The owner passes the whole search to one person, or takes it back. Nobody is given a task or an area by it.
  const hand = async (to) => {
    setHandBusy(true);
    setHandWrong('');
    const out = await search.hand(to);
    setHandBusy(false);
    if (out.error) setHandWrong(out.error);
    else setHanding(false);
  };

  const sayHome = async ({ resolution, resolutionNotes }) => {
    setHomeBusy(true);
    setHomeWrong(null);
    const out = await search.home({ resolution, resolutionNotes });
    setHomeBusy(false);
    if (out.error) setHomeWrong(out.error);
    else setHome(false);
  };

  const led = step ? leadsWithGear(step.gear) && step.type !== 'SIGHTING' : false;
  const doneWords = step ? DONE_WORDS[step.type] || MARK_WORDS[step.kind] || 'Done' : 'Done';
  const { line, rest } = wordsOf(step);
  // What the witness wrote is on the card itself, so "Why this" does not say it twice.
  const more = rest.filter((w) => !/^What they wrote:/.test(w));
  const shown = step?.type === 'OWN' ? [] : step?.from || [];
  const hasWhy = Boolean(step && (shown.length || more.length || step.finding));

  return (
    <>
      <div className="absolute right-3 top-[84px] flex flex-col items-end gap-2 lg:right-5 lg:top-5">
        <Panel as="div" className="flex h-[64px] items-center gap-2 !rounded-[20px] px-2">
          <button type="button" onClick={() => setWho(!who)} aria-expanded={who} className="flex h-11 items-center gap-2 rounded-xl px-2 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300">
            <span className="flex -space-x-2">
              {people.lines.slice(0, 3).map((p, i) => (
                <span key={i} className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-extrabold ring-2 ring-midnight-950 ${p.out ? 'bg-flash-300 text-midnight-950' : 'bg-midnight-700 text-white'}`}>
                  {p.name.charAt(0)}
                </span>
              ))}
            </span>
            <span className="text-left">
              <span className="block text-[15px] font-extrabold leading-[18px]">{people.count ? `${people.count} ${people.count === 1 ? 'person' : 'people'} looking` : 'Nobody looking yet'}</span>
              {handed ? (
                <span className="block text-[12px] leading-[15px] text-flash-300">You run this search</span>
              ) : lead ? (
                <span className="block text-[12px] leading-[15px] text-flash-300">{lead.name} runs the search</span>
              ) : people.out ? (
                <span className="block text-[12px] leading-[15px] text-flash-300">{people.out} out now</span>
              ) : null}
            </span>
          </button>
          <Plain onClick={invite}>Invite people</Plain>
          {/* Saying the pet is home stays the owner's. */}
          {handed ? null : <Plain onClick={() => setHome(true)}>{name} is home</Plain>}
        </Panel>
        {said ? (
          <p role="status" className="mc-in pointer-events-auto rounded-2xl bg-flash-300 px-4 py-2 text-[14px] font-bold text-midnight-950">
            {said}
          </p>
        ) : null}
        {who && handing ? (
          <Panel as="div" className="mc-in w-[320px] p-4" aria-label="Who runs the search">
            <Label>Who runs the search</Label>
            <ul className="mt-2 space-y-1">
              {people.lines
                .filter((p) => p.handle)
                .map((p) => (
                  <li key={p.handle}>
                    <button
                      type="button"
                      disabled={handBusy}
                      onClick={() => hand(p.handle)}
                      className="flex min-h-[44px] w-full items-baseline justify-between gap-3 rounded-xl px-3 py-2 text-left text-[14px] leading-[20px] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300 disabled:opacity-50"
                    >
                      <span className="font-extrabold text-white">{p.name}</span>
                      <span className="text-right text-midnight-300">{p.does}</span>
                    </button>
                  </li>
                ))}
            </ul>
            <Wrong>{handWrong}</Wrong>
            <p className="mt-3 border-t border-white/10 pt-3 text-[13px] leading-[19px] text-midnight-300">They get the steps you get and can answer a sighting. You can take it back here.</p>
            <Quiet onClick={() => setHanding(false)}>Back</Quiet>
          </Panel>
        ) : who ? (
          <Panel as="div" className="mc-in w-[320px] p-4" aria-label="People looking">
            {people.lines.length ? (
              <ul className="space-y-2">
                {people.lines.map((p, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 text-[14px] leading-[20px]">
                    <span className="font-extrabold text-white">{p.name}</span>
                    <span className={`text-right ${p.out ? 'text-flash-300' : 'text-midnight-300'}`}>{p.does}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] leading-[20px] text-midnight-300">Nobody has joined yet.</p>
            )}
            {handed ? (
              <p className="mt-3 border-t border-white/10 pt-3 text-[13px] leading-[19px] text-midnight-300">{ownerName} handed you this search. Everyone who opens the link is told what to do.</p>
            ) : lead && isOwner ? (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="text-[13px] leading-[19px] text-midnight-300">{lead.name} runs the search with you.</p>
                <Wrong>{handWrong}</Wrong>
                <Quiet onClick={() => hand(null)}>{handBusy ? 'One moment' : 'Take it back'}</Quiet>
              </div>
            ) : (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="text-[13px] leading-[19px] text-midnight-300">Everyone who opens your link is told what to do. You do not hand out tasks.</p>
                {isOwner && people.lines.some((p) => p.handle) ? <Quiet onClick={() => setHanding(true)}>Let someone else run the search</Quiet> : null}
              </div>
            )}
          </Panel>
        ) : null}
      </div>

      {marking ? (
        <MarkPlaces kind={marking} marks={marks} className={CARD} onSave={saveMarks} onCancel={() => onMarking(null)} />
      ) : step ? (
        <Panel
          key={step.id}
          className={CARD}
          aria-label="Do this now"
        >
          <Pips done={done} todo={steps} open={step.id} onOpen={open} />
          <Label live={step === steps[0] && step.type === 'SIGHTING'}>{step === steps[0] ? NOW_WORDS[step.type] || 'Do this now' : `Step ${index + 1} of ${steps.length}`}</Label>
          <Title>{step.title}</Title>
          <Line>{line}</Line>
          {step.sighting?.note ? (
            <p className="mt-3 rounded-2xl rounded-tl-md bg-white/[0.08] px-4 py-3 text-[15px] leading-[22px] text-white">
              {step.sighting.by ? <span className="mr-2 font-extrabold text-flash-300">{step.sighting.by}</span> : null}
              {step.sighting.note}
            </p>
          ) : null}
          {/* What the owner entered is the step itself where the step is to check it. */}
          {step.type === 'OWN' && step.from?.length ? (
            <div className="mt-3 rounded-2xl bg-white/[0.08] px-4 py-3">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-midnight-400">{isOwner ? 'From your report' : `From ${ownerName}'s report`}</p>
              {step.from.map((words, i) => (
                <p key={i} className="mt-1 text-[15px] leading-[22px] text-white">
                  {words}
                </p>
              ))}
            </div>
          ) : null}
          {asking ? (
            <>
              <label className="mt-4 block text-[13px] font-bold text-midnight-300">
                {step.where}
                <input autoFocus value={where} onChange={(e) => setWhere(e.target.value)} maxLength={160} className={`${FIELD} h-[46px]`} />
              </label>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Main onClick={finish} busy={busy}>
                  Save
                </Main>
                <Quiet onClick={() => setAsking(false)}>Back</Quiet>
              </div>
            </>
          ) : (
            <Gear gear={step.gear} main={led}>
              {led ? (
                <Plain onClick={press} busy={busy}>
                  {doneWords}
                </Plain>
              ) : (
                <Main onClick={press} busy={busy}>
                  {doneWords}
                </Main>
              )}
            </Gear>
          )}
          <Wrong>{wrong}</Wrong>
          <div className="mt-2 flex items-center justify-between gap-3">
            {hasWhy ? (
              <Quiet onClick={() => setWhy(!why)} expanded={why}>
                {why ? 'Hide why' : 'Why this'}
              </Quiet>
            ) : (
              <span />
            )}
            {next ? (
              <button type="button" onClick={() => open(next.id)} className="flex h-[44px] min-w-0 items-center gap-2 rounded px-1 text-[14px] text-midnight-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-300">
                <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-[0.16em] text-midnight-400">Next</span>
                <span className="truncate font-semibold">{next.title}</span>
              </button>
            ) : null}
          </div>
          {why ? <Why from={shown} words={more} finding={step.finding} fromTitle={isOwner ? 'From your report' : `From ${ownerName}'s report`} /> : null}
        </Panel>
      ) : (
        <Panel className="absolute inset-x-3 bottom-3 p-5 lg:inset-x-auto lg:bottom-auto lg:left-5 lg:top-[96px] lg:w-[420px]">
          <Label>Nothing is due</Label>
          <Title>Every step on the list is done</Title>
          <Line>New steps come up here when something changes: a sighting, or a station that is due a look.</Line>
        </Panel>
      )}

      {home ? (
        <div className="pointer-events-auto">
          <MarkReunitedModal mission={{ petName: name }} onClose={() => setHome(false)} onConfirm={sayHome} isSaving={homeBusy} error={homeWrong} palette="mc-dark" />
        </div>
      ) : null}
    </>
  );
}
