'use client';

/**
 * Someone who wants to help, one card at a time:
 *
 *   Main    what anyone with the link sees: two buttons
 *   Join    asked once: a first name and the safety tick
 *   Choose  the areas of the search and what has been searched: they pick one
 *   Area    the area they picked, and the one button that ends it
 *   Home    the pet is home: thank you
 *
 * The search is a circle of ground in areas (app/lib/searchCircle.js),
 * because a pet does not keep to streets: someone searches an area, the
 * yards and sheds and creek banks in it, and not a street to walk.
 * (`Street` is the card of a search from before it was on areas.)
 *
 * Nobody is given an area. Founder, 2026-12-22: "Instead of assigning the
 * area to people, we should just simply show them what has not been
 * searched and let them pick what they're going to search. It should be
 * their choice." So `Choose` lists every area with when it was last
 * searched, picks none for them, and the one button is theirs to press.
 * The card of the area they picked says once that where they go is their
 * decision (lib/ground.js, OWN_DECISION), and names no road, rail line or
 * water: the site cannot list every obstacle, so it lists none.
 *
 * Nothing interrupts a search. A sighting shows in the line at the top of
 * every screen, and the product never tells a helper to stop or not to
 * search (founder rule, 2026-11-11).
 *
 * The person running the search can ask a named helper to search one area
 * (app/lib/searchZones.js) and can send them a word. Neither is a new card:
 * an ask is the first card saying which area, with the same one button,
 * and a word is a block on the card they already have, with a line to
 * answer in (components/Word.js). A word written to this person is on
 * their card while it is fresh, whatever else the card is showing, with
 * what the owner told everyone under it. Both are someone's own words,
 * shown as theirs. The card says when it has shown an ask or a word, and
 * that is what the desk reads as "seen".
 */
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Share2 } from 'lucide-react';
import Sarama, { Paws, Trail, SaramaPose } from '../components/Sarama';
import { OnGround, Stripes } from '../components/Hud';
import Gear from '../components/Gear';
import ReadSheet from '../components/ReadSheet';
import { SARAMA } from '../lib/sarama';
import { PAWS, rankStripes } from '@/app/lib/trail';
import { SAFETY_RULES, SAFETY_AGREEMENT, searchTraining } from '@/app/lib/safetyRules';
import { Eyebrow, Heading, Lead, Note, Primary, Second, SeenButton, QuietLink, BottomRow, AdviceBlock, Problem, Pinned, Stamp } from '../components/kit';
import Word, { Answer, useShown, beatOf, keepInView } from '../components/Word';
import { lookingLine } from '../lib/words';
import { searcherBrief } from '../lib/briefLines';
import { areaName, isSeenCircle, whereWords, whereShort, OWN_DECISION } from '../lib/ground';
import { whenWords } from '../lib/insight';

const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || '';
// What the button says is what the people running the search are told in this person's name (app/lib/searchAsk.js, CANNOT_WORDS).
const CANNOT_WORDS = "I can't right now";
const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || '';

/**
 * What was said to this person (lib/team.js, wordsForCard): the words written to them, and what the owner told
 * everyone. Under them, one line to answer in. It is its own piece, in the same place whatever is above it, so a
 * new word arriving does not throw away an answer that is being typed. Each word written to this person says so
 * when it has been shown (`onShown`), which is what the desk reads as "seen".
 *
 * Words stay for twelve hours, and on a small phone a card that tall leaves a strip of map. So once every word
 * has been dealt with (answered, or put away with "Got it") they fold into one line that says what happened
 * last (`line`), and that line opens them again. A new word opens them by itself.
 */
function Said({ said = [], picture, now, onSay, onShown, onPutAway = null, line = '', also = null, quiet = false }) {
  const end = useRef(null);
  const fresh = useRef(true);
  const [opened, setOpened] = useState(false);
  const waiting = said.filter((word) => word.waiting);
  const open = waiting.length > 0 || opened || !line;
  // A new word is read where it lands: a phone's sheet moves so the word, and the line to answer in, are above
  // the buttons kept at its bottom. Only when what was said changes, so reading further up is left alone.
  // `also` is anything else that arrives above the words and pushes them down (the street someone was asked to walk).
  const which = open ? said.map((word) => word.id).join(' ') : '';
  useEffect(() => {
    // `quiet`: the card that says thank you is read from its top, where the debrief and the paw prints are. A word
    // that was already there when it opened does not pull the card down past them; a new one still shows itself.
    const opening = fresh.current;
    fresh.current = false;
    if (which && !(quiet && opening)) keepInView(end.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [which, also]);
  if (!said.length) return null;
  const who = said[0].from || picture.owner?.firstName || 'the people running the search';
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpened(true)}
        aria-expanded="false"
        className="mt-3 flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl bg-[var(--mc-raised)] px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400"
      >
        <span className="min-w-0 text-[15px] font-semibold leading-5 text-[var(--mc-ink)]">{line}</span>
        <span className="shrink-0 text-[15px] font-semibold leading-5 text-[var(--mc-ink)] underline underline-offset-4">Read</span>
      </button>
    );
  }
  return (
    <>
      {said.map((word) => (
        <Word key={word.id} word={word} timeZone={picture.timeZone} now={now} onShown={onShown} />
      ))}
      {onSay && <Answer key="answer" who={who} onSay={onSay} />}
      {waiting.length > 0 && onPutAway ? (
        // Read, and nothing to write back.
        <QuietLink key="got" onClick={() => onPutAway(waiting)} className="!min-h-[36px]">
          Got it
        </QuietLink>
      ) : (
        opened && line && (
          <QuietLink key="close" onClick={() => setOpened(false)} className="!min-h-[36px]">
            Close
          </QuietLink>
        )
      )}
      <span ref={end} key="end" className="block h-0" aria-hidden="true" />
    </>
  );
}

function ShareLink({ onShare }) {
  return (
    <button
      type="button"
      onClick={onShare}
      className="inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold leading-5 text-[var(--mc-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400"
    >
      <Share2 size={18} aria-hidden="true" /> Share
    </button>
  );
}

const COVER_CHOICES = [
  ['ALL', 'All of it'],
  ['MOST', 'Most of it'],
  ['PART', 'Part of it'],
];

/**
 * The debrief, asked once on the card that says thank you: how much of the
 * area they covered, then anything they could not get to, in their own
 * words. It is what a search team asks of everyone who comes back, because
 * "searched" by itself says nothing the next decision can be made on
 * (founder, 2026-11-13: "A real search and rescue team would find this
 * superficial and comical"). One tap answers it; nothing waits on it.
 */
function Debrief({ onSend, paws = PAWS.DEBRIEF }) {
  const [covered, setCovered] = useState(null);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function send(value, words) {
    if (busy) return;
    setBusy(true);
    setProblem('');
    const result = await onSend(value, words);
    setBusy(false);
    if (result?.error) return setProblem(result.error);
    setCovered(value);
    if (words) setSent(true);
    return undefined;
  }
  if (sent) return <Note className="mt-3">Noted. Thank you.</Note>;
  const told = Boolean(covered);
  return (
    <div className="mt-3 rounded-2xl bg-[var(--mc-raised)] px-3.5 py-3" role="group" aria-label="About your search">
      <p className="text-[15px] font-bold leading-[21px] text-[var(--mc-ink)]">How much of it did you cover?</p>
      {/* None on a search far shorter than the area takes, which left none itself (app/lib/trail.js). */}
      {told && <Paws count={paws} className="mt-1.5" />}
      <div className="mt-2 flex gap-2">
        {COVER_CHOICES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => send(value, '')}
            aria-pressed={covered === value}
            disabled={busy}
            className={`min-h-[44px] flex-1 rounded-xl border px-2 text-[15px] font-bold leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400 ${covered === value ? 'border-[var(--mc-ink)] bg-[var(--mc-ink)] text-[var(--mc-ground)]' : 'border-[var(--mc-line-strong)] text-[var(--mc-ink)]'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {covered && (
        <>
          <label htmlFor="mc-debrief" className="mt-3 block text-[13px] font-semibold leading-5 text-[var(--mc-soft)]">
            Anything you could not get to?
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="mc-debrief"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={280}
              className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--mc-line-strong)] !bg-[var(--mc-ground)] px-3 text-[15px] font-medium !text-[var(--mc-ink)] focus:border-flash-400 focus:outline-none focus:ring-2 focus:ring-flash-400/40"
            />
            <button type="button" onClick={() => note.trim() && send(covered, note.trim())} disabled={busy || !note.trim()} className="min-h-[44px] shrink-0 rounded-xl border border-[var(--mc-line-strong)] px-3.5 text-[15px] font-bold text-[var(--mc-ink)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400">
              Add
            </button>
          </div>
        </>
      )}
      <Problem className="mt-2">{problem}</Problem>
    </div>
  );
}

/**
 * The tasks anyone can help with besides searching ground: flyers, posts and door to door, once whoever runs
 * the search has put them on the list (app/lib/searchTasks.js). Each comes with what the site made for it, so
 * someone going door to door has the half sheets to hand out (founder, 2026-11-13: "Door to door people need
 * to give the flyer, no?"). The wording is app/lib/searchPlan.js's.
 */
function Ways({ ways = [], owner, className = '' }) {
  if (!ways.length) return null;
  return (
    <div className={`rounded-2xl border border-[var(--mc-line)] px-3.5 py-3 ${className}`} role="group" aria-label="Other ways to help">
      <p className="text-[13px] font-bold leading-[18px] text-[var(--mc-muted)]">{owner?.firstName || 'The owner'} also asks for</p>
      <ul className="mt-1.5 flex flex-col gap-3">
        {ways.map((way, i) => (
          <li key={`${way.kind}|${i}`}>
            <p className="break-words text-[15px] font-bold leading-[21px] text-[var(--mc-ink)]">
              {way.title}
              {way.place ? `: ${way.place}` : ''}
            </p>
            <p className="text-[14px] font-medium leading-5 text-[var(--mc-soft)]">{way.what}</p>
            <Gear items={way.gear} className="mt-2" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * What anyone with the link sees: the ground, and two buttons. For
 * someone the person running the search has asked to search an area or
 * walk a street (`asked`), the same card says which and whose ask it is,
 * and its one button starts it.
 *
 * The same card thanks someone. After "I searched it" (`done`): their own
 * first name, the area and when it was searched (never a bare "searched"),
 * the debrief, and two ways on: another area, or "I'm done for now". After
 * "I am stopping" or "I'm done for now" (`stopped`): a short card that
 * thanks them, says how to send the link on, and has a quiet way back in.
 * Both used to be the card that asks people to help, as if they had not
 * (founder, on the phone: "Terrible UX over the phone wow").
 */
export function Main({ picture, name, owner, viewer = null, unit, items, counts, minutes, done, doneAt = null, donePaws = PAWS.SEARCH, rankBefore = null, stopped = false, onDebrief = null, onStop = null, trail = null, ways = [], instrument, onWalk, onSeen, onShare, busy, problem, qr, asked = null, onCannot = null, onAskShown = null, said = [], saidLine = '', onSay = null, onShown = null, onPutAway = null, now }) {
  const ground = unit === 'area';
  const thing = ground ? 'area' : unit === 'block' ? 'block' : 'street';
  const hasBoard = items.length > 0;
  const desk = instrument === 'command';
  // A desk is never handed a street, so an ask is shown on the phone it was made to.
  const ask = !desk && asked ? asked : null;
  const brief = searcherBrief(picture);
  const asker = ask?.askedBy || 'The people running the search';
  // The card says when it has shown the ask, which is what the desk reads as "seen": a phone that only fetched
  // it, or a computer that does not show it, says nothing.
  useShown(ask && ask.askedSeen === false ? ask.id : null, onAskShown, beatOf(now));
  // An area just searched: the card that says thank you, with the debrief.
  const thanks = Boolean(!ask && done && ground);
  // They have had enough for now: thanked, and not asked again to help.
  const closing = Boolean(!ask && !done && stopped);
  const first = String(viewer?.firstName || '').trim().split(/\s+/)[0];
  // When the area was searched, as the record has it: a search is never shown without its time.
  const doneWhen = doneAt ? whenWords(doneAt, picture.timeZone, Math.max(now || 0, doneAt)) : '';
  // An area searched that left paw prints. One far shorter than the area takes leaves none (app/lib/trail.js), and
  // she does not cheer it.
  const cheer = Boolean(done && ground && donePaws > 0);
  const saramaSays = cheer ? SARAMA.done(donePaws) : ask || done || stopped || trail?.mine?.paws > 0 ? null : brief.own;
  // The search just finished took them up a rank on this pet's search: said once, on the card that says thank you.
  const promoted = Boolean(cheer && rankBefore != null && trail?.mine?.rank && trail.mine.rank !== rankBefore);
  return (
    <>
      {!thanks && !closing && <Eyebrow>{ask ? `${asker} asked you` : lookingLine(picture.looking?.helpers || 0)}</Eyebrow>}
      <Heading className="mt-1">{ask ? (ground ? `Search ${areaName(ask)}` : `Walk ${ask.name}`) : thanks ? (first ? `Thank you, ${first}` : 'Thank you') : closing ? `Thank you for looking for ${name}` : `Help look for ${name}`}</Heading>
      {ask ? (
        <>
          <Lead className="mt-1.5">
            {ground ? `${whereWords(ask)} ` : spanWords(ask)}About {ask.minutes} minutes.
          </Lead>
          {ask.askedNote && (
            // The asker's own words, shown as theirs.
            <div className="mt-3 rounded-2xl bg-[var(--mc-raised)] px-3.5 py-3">
              <p className="text-[13px] font-bold leading-[18px] text-[var(--mc-muted)]">{asker}</p>
              <p className="mt-0.5 whitespace-pre-line break-words text-[15px] font-medium leading-[22px] text-[var(--mc-ink)]">{ask.askedNote}</p>
            </div>
          )}
        </>
      ) : thanks ? (
        <>
          <Lead className="mt-1.5">
            {/* With its time, as the record keeps it. No count of areas "searched so far": a search fades over a day, so
                a count of every area ever searched is not what is true now. What is, the areas searched in the last 12
                hours, is the trail's goal under this card. */}
            {done} searched {doneWhen || 'just now'}.
          </Lead>
        </>
      ) : closing ? (
        <Lead className="mt-1.5">Send the link to neighbors. It shows them where to look and how to send a sighting.</Lead>
      ) : done ? (
        <Lead className="mt-1.5">
          {done} is searched. Thank you. {counts.searched} of {counts.total} {thing}s {counts.searched === 1 ? 'is' : 'are'} searched so far.
        </Lead>
      ) : desk ? (
        <Lead className="mt-1.5">{ground ? `Searching an area is done on a phone. Open ${name}'s search on yours to pick one.` : `Walking a ${thing} is done on a phone. Open ${name}'s search on yours to be given one.`}</Lead>
      ) : hasBoard && ground ? (
        <Lead className="mt-1.5">
          You pick the area of ground you search: tap one on the map, or the button below.{minutes ? ` About ${minutes} minutes.` : ''}
        </Lead>
      ) : hasBoard ? (
        <Lead className="mt-1.5">
          You get one {thing} near you to walk.{minutes ? ` About ${minutes} minutes.` : ''}
        </Lead>
      ) : (
        <Lead className="mt-1.5">If you see {name}, send where. It reaches {owner?.firstName || 'the owner'} at once.</Lead>
      )}
      {/* Sarama, under the card's own heading, only where she says what the card does not (founder, 2026-11-17:
          "saRama keeps getting in the way"): she cheers an area searched that left paw prints, and tells a newcomer
          where to look first, the brief word for word. A search far shorter than the area takes left no prints, and
          no prints is enough: she says nothing of it. What to do on seeing the pet is on the map above, in the
          brief's own first sentence. No greeting, no "who asked" (the line above says it), no thanks the heading
          already says, and nothing to someone coming back. Not on a desk. */}
      {!desk && saramaSays && (
        <Sarama className="mt-3" pose={cheer ? 'cheer' : saramaSays === brief.own ? 'sniff' : 'sit'} say={saramaSays} />
      )}
      {cheer && <Paws count={donePaws} className="mt-2" />}
      {promoted && (
        <p className="mc-rise mt-3 flex items-center gap-2.5 rounded-2xl bg-midnight-900 px-3.5 py-2.5 text-[15px] font-bold leading-5 text-white">
          <Stripes count={rankStripes(trail.mine.paws)} size={28} />
          <span>
            New rank: <span className="text-flash-300">{trail.mine.rank}</span>
          </span>
        </p>
      )}
      {/* The game: their own paw prints and rank, the team's, and the goal everyone shares. Not on a desk, which is
          handed no ground, and not on the short card that thanks someone who has had enough for now. */}
      {/* The debrief: what a search is worth depends on how much of the ground was covered. Under what the search
          left, and above the trail, so the question and its three answers are on the screen without scrolling. */}
      {thanks && onDebrief && <Debrief key={done} onSend={onDebrief} paws={donePaws > 0 ? PAWS.DEBRIEF : 0} />}
      {ground && !desk && !closing && <Trail trail={trail} items={items} name={name} now={now} className="mt-3" />}
      {/* What else whoever runs the search has put on the list that needs no ground, each with the file the site made for it. */}
      {!desk && !ask && !closing && <Ways ways={ways} owner={owner} className="mt-3" />}
      {/* With an ask on the card too: a word written to this person is always where they can read it. */}
      <Said said={said} line={saidLine} picture={picture} now={now} onSay={onSay} onShown={onShown} onPutAway={onPutAway} also={ask?.id || null} quiet={thanks} />
      {/* On a phone the buttons stay on the screen, whatever was said above them. */}
      <Pinned on={!desk}>
        <Problem className={desk ? 'mt-2' : 'pb-2'}>{problem}</Problem>
        {desk ? (
          // A desk is never given a street: it hands the search to a phone.
          qr && (
            <div className="mt-4 flex items-center gap-4 rounded-2xl bg-[var(--mc-raised)] p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={`QR code that opens ${name}'s search on a phone`} className="h-28 w-28 shrink-0 rounded-lg bg-white p-1.5" />
              <Note>Point your phone&apos;s camera at this. It opens this page there.</Note>
            </div>
          )
        ) : (
          (closing || hasBoard) && (
            // Someone who has had enough for now is not asked to search again: the one thing left to do is send the link on.
            <Primary onClick={closing ? onShare : onWalk} busy={!closing && busy} icon={closing ? Share2 : undefined}>
              {closing ? 'Share the link' : ask ? 'Start' : ground ? (done ? 'Search another area' : 'I can search an area') : done ? `I can walk another ${thing}` : `I can walk a ${thing}`}
            </Primary>
          )
        )}
        <SeenButton name={name} onClick={onSeen} className={desk || hasBoard || closing ? 'mt-2.5' : ''} />
        {/* The other way on from the thanks, kept beside "Search another area" so both are on the screen at once. It
            does what "I am stopping" does. */}
        {thanks && onStop && (
          <div className="flex justify-center">
            <QuietLink onClick={onStop} className="!min-h-[40px]">
              I&apos;m done for now
            </QuietLink>
          </div>
        )}
      </Pinned>
      <BottomRow owner={owner}>
        {ask && onCannot ? <QuietLink onClick={onCannot}>{CANNOT_WORDS}</QuietLink> : closing && hasBoard ? <QuietLink onClick={onWalk}>Search again</QuietLink> : <ShareLink onShare={onShare} />}
      </BottomRow>
    </>
  );
}

/**
 * Asked once, and again when the waiver changes: a first name and the
 * safety tick, with the rules and the waiver one tap away under "Read
 * them". The card does not print the release itself (founder, 2026-11-13:
 * "If you put too many warnings you are putting the idea in people's
 * heads").
 * Then "Before you go out", the short training, whose one button shows
 * them the areas to pick from. The screen never calls the training
 * optional, and the server refuses nobody for want of it (founder,
 * 2026-11-12).
 *
 * Someone who has agreed and has not been through the training (they
 * reloaded on it, or agreed before it was shown) is brought in at it
 * (`from` 'training'): it follows the tick as a step everyone passes
 * through, and the tick is not asked twice.
 */
export function Join({ picture, name, owner, viewer, unit, instrument, search, onJoined, onBack, from = 'agree', starting = false }) {
  const signedIn = Boolean(viewer?.signedIn);
  // The app records a walk for someone signed in. A browser records nothing, and neither does the app for a guest.
  const records = instrument === 'field' && signedIn;
  const [first, setFirst] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [reading, setReading] = useState(false);
  const [waiver, setWaiver] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  // 'agree' is the tick; 'training' is what they read once they have agreed.
  const [stage, setStage] = useState(from === 'training' ? 'training' : 'agree');
  const ground = unit === 'area';
  const thing = ground ? 'area' : unit === 'block' ? 'block' : 'street';
  const ownerName = owner?.firstName || 'The owner';

  useEffect(() => {
    let cancelled = false;
    fetch('/api/legal/documents/liability-waiver')
      .then((r) => (r.ok ? r.json() : null))
      .then((doc) => !cancelled && doc && setWaiver(doc))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit() {
    if (busy) return;
    if (!signedIn && !first.trim()) return setProblem('Your first name, so the owner knows who is out.');
    if (!agreed) return setProblem('Tick the box to say you have read the safety rules and the waiver.');
    setBusy(true);
    setProblem('');
    const result = signedIn ? await search.acceptWaiver({ waiverVersion: waiver?.version || null }) : await search.join({ name: first, waiverVersion: waiver?.version || null });
    setBusy(false);
    if (result.error) return setProblem(result.error);
    // Agreed. What to know before going out comes next, and its button shows them the ground to pick from.
    setStage('training');
    return undefined;
  }

  async function setOff() {
    if (busy) return;
    setBusy(true);
    // Recorded if it can be. Nobody is kept from a search by it.
    search.trained?.().catch(() => {});
    await onJoined();
    setBusy(false);
  }

  if (stage === 'training') return <Training name={name} unit={unit} instrument={instrument} busy={busy} onGo={setOff} starting={starting} />;

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <Heading>Join the search</Heading>
        <QuietLink onClick={onBack} className="!min-h-[28px] shrink-0">
          Back
        </QuietLink>
      </div>
      {!signedIn && (
        <>
          <label htmlFor="mc-first-name" className="mt-3 block text-[13px] font-semibold leading-5 text-[var(--mc-soft)]">
            First name
          </label>
          <input
            id="mc-first-name"
            type="text"
            value={first}
            onChange={(e) => setFirst(e.target.value)}
            maxLength={40}
            autoComplete="given-name"
            className="mt-1 h-[52px] w-full rounded-xl border border-[var(--mc-line-strong)] !bg-[var(--mc-ground)] px-3.5 text-[17px] font-medium !text-[var(--mc-ink)] focus:border-flash-400 focus:outline-none focus:ring-2 focus:ring-flash-400/40"
          />
        </>
      )}
      <label className="mt-3.5 flex cursor-pointer items-start gap-3">
        <span className="relative mt-0.5 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg border-2 border-[var(--mc-check)]" style={agreed ? { background: 'var(--mc-check)' } : undefined}>
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="absolute -inset-2.5 h-11 w-11 cursor-pointer opacity-0" />
          {agreed && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--mc-check-ink)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 13l4 4L19 7" />
            </svg>
          )}
        </span>
        <span className="text-[15px] font-medium leading-[22px] text-[var(--mc-soft)]">{SAFETY_AGREEMENT}</span>
      </label>
      {/* The rules and the waiver open over the whole screen, set to be read on a phone, and close back to the tick.
          They were a small box inside the card, of raw markdown, that scrolled inside a sheet that scrolls. */}
      <button
        type="button"
        onClick={() => setReading(true)}
        aria-haspopup="dialog"
        className="ml-[38px] inline-flex min-h-[44px] items-center text-[15px] font-bold leading-5 text-[var(--mc-ink)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400"
      >
        Read them
      </button>
      {reading && <ReadSheet rules={SAFETY_RULES} waiver={waiver} onClose={() => setReading(false)} />}
      <Problem className="mt-1">{problem}</Problem>
      <Primary onClick={submit} busy={busy} className="mt-2">
        I agree
      </Primary>
      {/* Who sees what, said once and truthfully for the person reading it. */}
      <Note className="mt-2.5 text-center">
        {picture.forces > 0 ? `${ownerName} and the Rescue Force looking for ${name} see` : `${ownerName} sees`} your first name and the {thing} you {ground ? 'search' : 'walk'}.{' '}
        {records ? 'The app records your path while you walk it.' : 'Nobody sees where you are.'}
      </Note>
    </>
  );
}

/**
 * "Before you go out": what someone reads once they have agreed, and
 * before their first ground. A card of its own, reached only from Join,
 * with the one button that shows them the areas to pick from. It is never called
 * optional and has no way round it on the screen; the server refuses
 * nobody for want of it (founder, 2026-11-12: "a bit of optional training
 * on rescue ... but not say its optional").
 *
 * Each point is its title, and a tap on it shows what it means, so every
 * title and the button are on a small phone's screen at once. Written out
 * in full, the seventh sat under the button and a 375 by 667 phone showed
 * three and a half (founder, on the phone: "Phone experience should be for
 * the phone"). Every point is shown; none is dropped or reworded
 * (app/lib/safetyRules.js, searchTraining). One is open at a time.
 */
export function Training({ name, unit, instrument, busy, onGo, starting = false }) {
  const ground = unit === 'area';
  const thing = ground ? 'area' : unit === 'block' ? 'block' : 'street';
  const [open, setOpen] = useState(null);
  return (
    <>
      <Heading>Before you go out</Heading>
      <ol className="mt-2 divide-y divide-[var(--mc-line)] border-y border-[var(--mc-line)]">
        {searchTraining(name).map((point, i) => {
          const shown = open === i;
          const title = (
            <>
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--mc-raised)] text-[13px] font-extrabold leading-none text-[var(--mc-ink)]">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 text-[15px] font-bold leading-5 text-[var(--mc-ink)]">{point.title}</span>
              {point.text && <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-[var(--mc-soft)] transition-transform ${shown ? 'rotate-180' : ''}`} />}
            </>
          );
          return (
            <li key={point.title}>
              {point.text ? (
                <button
                  type="button"
                  onClick={() => setOpen(shown ? null : i)}
                  aria-expanded={shown}
                  aria-controls={`mc-point-${i}`}
                  className="flex min-h-[44px] w-full items-center gap-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-flash-400"
                >
                  {title}
                </button>
              ) : (
                <p className="flex min-h-[44px] items-center gap-3 py-1.5">{title}</p>
              )}
              {point.text && (
                <p id={`mc-point-${i}`} hidden={!shown} className="pb-2.5 pl-9 text-[15px] font-medium leading-[21px] text-[var(--mc-soft)]">
                  {point.text}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <Pinned on={instrument !== 'command'}>
        <Primary onClick={onGo} busy={busy} className={instrument === 'command' ? 'mt-4' : ''}>
          {/* `starting`: they pressed "Start" on the one area the owner asked of them, so that is what comes next. */}
          {ground ? (starting ? 'I understand. Start' : 'I understand. Show me the areas') : `I understand. Give me a ${thing}`}
        </Primary>
      </Pinned>
    </>
  );
}

/**
 * An area's small square beside its row in the list, drawn the way the map
 * draws the area itself, so the list and the map read as one board: green
 * as deep as its last search still counts, dots where someone is on it, an
 * orange ring for the circle round a sighting, an empty square for ground
 * nobody has searched, and yellow for the one that is picked.
 */
function Tile({ kind = 'open', strength = 0, picked = false }) {
  const look = picked
    ? { border: '2.5px solid #facc15', boxShadow: '0 0 0 1.5px var(--mc-ink)', background: 'color-mix(in srgb, #facc15 28%, transparent)' }
    : kind === 'on'
      ? { border: '2.5px dotted var(--mc-teal)' }
      : kind === 'seen'
        ? { border: '2px dashed var(--mc-seen)', background: 'color-mix(in srgb, var(--mc-seen) 14%, transparent)' }
        : kind === 'searched'
          ? { border: '1.5px solid var(--mc-done)', background: `color-mix(in srgb, var(--mc-done) ${Math.round((0.06 + 0.6 * strength) * 100)}%, transparent)` }
          : { border: '1.5px solid var(--mc-line-strong)' };
  return <span aria-hidden="true" className={`mt-px block h-[22px] w-[22px] shrink-0 ${kind === 'seen' && !picked ? 'rounded-full' : 'rounded-md'}`} style={look} />;
}

/**
 * The areas of the search, for someone to pick their own from (founder,
 * 2026-12-22: "show them what has not been searched and let them pick").
 * Each row is an area and when it was last searched, or that it has not
 * been; the map above shows the same in green that fades over a day. None
 * is picked for them: the yellow button is there only once they have
 * tapped a row or an area on the map, and it says "I'll search this area"
 * in their own voice. `rows` are lib/ground.js's (areasToChoose), and
 * `standing` its one sentence on how much has been searched lately. The
 * owner searching too picks from the same list.
 */
export function Choose({ name, owner, isOwner = false, rows = [], standing = '', chosen = null, onChoose, onSearch, onBack, onSeen, busy = false, problem = '' }) {
  const picked = rows.find((row) => row.id === chosen) || null;
  const asker = isOwner ? 'You' : owner?.firstName || 'The owner';
  // A tap on the map picks an area whose row may be out of sight under the buttons: the list moves to it.
  const list = useRef(null);
  useEffect(() => {
    if (chosen) list.current?.querySelector('[aria-checked="true"]')?.scrollIntoView?.({ block: 'center' });
  }, [chosen]);
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <Heading>Pick an area to search</Heading>
        <QuietLink onClick={onBack} className="!min-h-[28px] shrink-0">
          Back
        </QuietLink>
      </div>
      {standing && <Lead className="mt-1.5">{standing}</Lead>}
      {/* Said above the list, so the buttons under it take no more of a small phone than they must. */}
      {rows.length > 0 && !picked && <p className="mt-1.5 text-[15px] font-semibold leading-5 text-[var(--mc-soft)]">Tap an area in the list or on the map.</p>}
      {rows.length === 0 ? (
        <Note className="mt-3">There is no area to pick right now. Try again in a moment.</Note>
      ) : (
        <div ref={list} className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Areas of the search">
          {rows.map((row) => {
            const on = row.id === chosen;
            return (
              <button
                key={row.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChoose(row.id)}
                className={`flex min-h-[48px] items-start gap-2.5 rounded-xl px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400 ${on ? 'border-2 border-[var(--mc-ink)] bg-[var(--mc-raised)]' : 'border border-[var(--mc-line-strong)]'}`}
              >
                <Tile kind={row.tile} strength={row.strength} picked={on} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-[15px] font-bold leading-5 text-[var(--mc-ink)]">{row.name}</span>
                    {/* What has not been searched stands out; a search is said with its age. */}
                    <span className={`text-[14px] leading-5 ${row.searched ? 'font-medium text-[var(--mc-soft)]' : 'font-bold text-[var(--mc-ink)]'}`}>{row.state}</span>
                  </span>
                  {/* The owner's own ask, shown as theirs. The helper still picks. */}
                  {row.first && <span className="block text-[13px] font-semibold leading-[18px] text-[var(--mc-soft)]">{asker} asked for this one first</span>}
                  {on && (
                    <span className="mt-1 block text-[14px] font-medium leading-5 text-[var(--mc-soft)]">
                      {row.where} About {row.minutes} minutes.
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {/* On a phone the buttons stay on the screen, under the list. */}
      <Pinned>
        <Problem className="pb-2">{problem}</Problem>
        {picked && (
          <Primary onClick={() => onSearch(picked.id)} busy={busy}>
            I&apos;ll search this area
          </Primary>
        )}
        <SeenButton name={name} onClick={onSeen} className={picked ? 'mt-2.5' : ''} />
      </Pinned>
    </>
  );
}

/**
 * The area of ground they picked: where it is, how long it takes, that
 * where they go is their own decision, what the site's own brief says
 * about looking, and the one button that ends it. The circle round a
 * sighting is the same card, with the brief's line on what to do on
 * seeing the pet first.
 */
export function Area({ picture, name, mine, instrument, gps, onSearched, onOther, onStop, onSeen, busy, problem, canOther, asked = null, onAskShown = null, said = [], saidLine = '', onSay = null, onShown = null, onPutAway = null, open = true, onOpen = null, now }) {
  const brief = searcherBrief(picture);
  // This card shows the ask too, so it says so: the desk is not left reading "asked" until this area is done.
  const askBox = useRef(null);
  useShown(asked && asked.askedSeen === false ? asked.id : null, onAskShown, beatOf(now), askBox);
  const recording = instrument === 'field' && gps?.recording;
  const desk = instrument === 'command';
  const sighting = isSeenCircle(mine);
  // With its day when it was not today: a sighting keeps its circle for three days.
  const seenWhen = sighting && mine.sightingAt ? whenWords(mine.sightingAt, picture.timeZone, now) : '';
  // The site's own brief, word for word. At a sighting, what to do on seeing the pet comes first.
  // With how to call, or not to: it follows what the owner said the pet is like (app/lib/brief.js), and the card
  // left it out until 2026-11-13.
  const advice = sighting ? [brief.never, brief.look, brief.call] : [brief.look, brief.call];
  // On a phone, closed over the map, the card is the area, how long, and that where they go is their decision. The
  // rest is under the card's handle, and Sarama's row opens it (founder, 2026-11-14: "Text takes up 80% of
  // screen"). What to do on seeing the pet stays on the map above (SearchScreen.js, brief.neverFirst).
  const short = !desk && !open && Boolean(onOpen);
  return (
    <>
      {/* Their own clock, counting up while they are on it, where the site knows when they started. */}
      {!desk && <OnGround since={mine.mineSince} className="mb-2" />}
      <Heading>Searching {areaName(mine)}</Heading>
      <Lead className="mt-1.5">
        {short ? whereShort(mine) : whereWords(mine)}
        {seenWhen ? ` Seen ${seenWhen}.` : ''} About {mine.minutes} minutes.{recording ? ` ${brief.records}` : ''}
      </Lead>
      {asked && (
        // Asked for another area while on this one: said here, and it is the first card when this one is done.
        <div ref={askBox} className="mt-3 rounded-2xl bg-[var(--mc-raised)] px-3.5 py-3">
          <p className="text-[13px] font-bold leading-[18px] text-[var(--mc-muted)]">{asked.askedBy || 'The people running the search'} asked you</p>
          <p className="mt-0.5 break-words text-[15px] font-medium leading-[22px] text-[var(--mc-ink)]">
            Search {areaName(asked)}.{asked.askedNote ? ` "${asked.askedNote}"` : ''}
          </p>
        </div>
      )}
      {/* Said once they have picked, and the only sentence here about taking care (founder, 2026-12-22: "They need to
          look at the map, and they need to know to be safe after making their decision"). No road, rail line or water
          is named: the site cannot list every obstacle, so it lists none. */}
      <p className="mt-2 text-[15px] font-medium leading-[21px] text-[var(--mc-ink)]">{OWN_DECISION}</p>
      <Said said={said} line={saidLine} picture={picture} now={now} onSay={onSay} onShown={onShown} onPutAway={onPutAway} also={asked?.id || null} />
      {/* Sarama says the searcher's brief, word for word: where to look, and whether to call. */}
      {short ? (
        <button
          type="button"
          onClick={onOpen}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-[var(--mc-raised)] py-1.5 pl-1.5 pr-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flash-400"
        >
          <SaramaPose pose={sighting ? 'point' : 'sniff'} size={44} />
          <span className="min-w-0 flex-1 text-[15px] font-bold leading-5 text-[var(--mc-ink)]">How to search here</span>
          <ChevronUp size={18} className="shrink-0 text-[var(--mc-soft)]" aria-hidden="true" />
        </button>
      ) : (
        <Sarama className="mt-3" pose={sighting ? 'point' : 'sniff'} say={advice} />
      )}
      {/* On a phone the buttons stay on the screen, whatever was said above them. */}
      <Pinned on={!desk}>
        <Problem className={desk ? 'mt-2' : 'pb-2'}>{problem}</Problem>
        <Primary onClick={onSearched} busy={busy === 'walked'} disabled={Boolean(busy)} className={desk ? 'mt-4' : ''}>
          I searched it
        </Primary>
        <SeenButton name={name} onClick={onSeen} className="mt-2.5" />
      </Pinned>
      <div className="mt-1 flex items-center justify-between gap-3">
        {canOther ? <QuietLink onClick={onOther}>Pick another area</QuietLink> : <span />}
        <QuietLink onClick={onStop}>I am stopping</QuietLink>
      </div>
      {instrument === 'bridge' && (APP_STORE_URL || PLAY_STORE_URL) && (
        <Note className="mt-1">
          The app records your path with GPS as you search.{' '}
          {APP_STORE_URL && (
            <a href={APP_STORE_URL} className="font-bold underline underline-offset-4">
              App Store
            </a>
          )}
          {APP_STORE_URL && PLAY_STORE_URL ? ' or ' : ''}
          {PLAY_STORE_URL && (
            <a href={PLAY_STORE_URL} className="font-bold underline underline-offset-4">
              Google Play
            </a>
          )}
        </Note>
      )}
    </>
  );
}

/** "From 45th St to 41st St. " where the street's ends are named. */
function spanWords(street) {
  if (street.fromName && street.toName) return `From ${street.fromName} to ${street.toName}. `;
  if (street.toName) return `As far as ${street.toName}. `;
  if (street.fromName) return `From ${street.fromName} to the end. `;
  return '';
}

/** The street that is theirs: where, how long, and the one button that ends it. */
export function Street({ picture, name, unit, mine, instrument, gps, onWalked, onOther, onStop, onSeen, busy, problem, canOther, asked = null, onAskShown = null, said = [], saidLine = '', onSay = null, onShown = null, onPutAway = null, now }) {
  const brief = searcherBrief(picture);
  // This card shows the ask too, so it says so: the desk is not left reading "asked" until this street is done.
  // Only once the ask is where it can be read, and not while it is scrolled out of the card.
  const askBox = useRef(null);
  useShown(asked && asked.askedSeen === false ? asked.id : null, onAskShown, beatOf(now), askBox);
  const block = unit === 'block';
  const thing = block ? 'block' : 'street';
  const recording = instrument === 'field' && gps?.recording;
  const desk = instrument === 'command';
  return (
    <>
      <Heading>Walk {block ? mine.title : mine.name}</Heading>
      <Lead className="mt-1.5">
        {block ? '' : spanWords(mine)}About {mine.minutes} minutes.{recording ? ` ${brief.records}` : ''}
      </Lead>
      {asked && (
        // Asked for another street while on this one: said here, and it is the first card when this street is done.
        <div ref={askBox} className="mt-3 rounded-2xl bg-[var(--mc-raised)] px-3.5 py-3">
          <p className="text-[13px] font-bold leading-[18px] text-[var(--mc-muted)]">{asked.askedBy || 'The people running the search'} asked you</p>
          <p className="mt-0.5 break-words text-[15px] font-medium leading-[22px] text-[var(--mc-ink)]">
            Walk {asked.name}.{asked.askedNote ? ` "${asked.askedNote}"` : ''}
          </p>
        </div>
      )}
      <Said said={said} line={saidLine} picture={picture} now={now} onSay={onSay} onShown={onShown} onPutAway={onPutAway} also={asked?.id || null} />
      <AdviceBlock source="The searcher's brief" lines={[brief.look]} className="mt-3" />
      {/* On a phone the buttons stay on the screen, whatever was said above them. */}
      <Pinned on={!desk}>
        <Problem className={desk ? 'mt-2' : 'pb-2'}>{problem}</Problem>
        <Primary onClick={onWalked} busy={busy === 'walked'} disabled={Boolean(busy)} className={desk ? 'mt-4' : ''}>
          I walked it
        </Primary>
        <SeenButton name={name} onClick={onSeen} className="mt-2.5" />
      </Pinned>
      <div className="mt-1 flex items-center justify-between gap-3">
        {canOther ? <QuietLink onClick={onOther}>Different {thing}</QuietLink> : <span />}
        <QuietLink onClick={onStop}>I am stopping</QuietLink>
      </div>
      {instrument === 'bridge' && (APP_STORE_URL || PLAY_STORE_URL) && (
        <Note className="mt-1">
          The app records your path with GPS as you walk.{' '}
          {APP_STORE_URL && (
            <a href={APP_STORE_URL} className="font-bold underline underline-offset-4">
              App Store
            </a>
          )}
          {APP_STORE_URL && PLAY_STORE_URL ? ' or ' : ''}
          {PLAY_STORE_URL && (
            <a href={PLAY_STORE_URL} className="font-bold underline underline-offset-4">
              Google Play
            </a>
          )}
        </Note>
      )}
    </>
  );
}

/**
 * The search is over: everyone is told and thanked. The owner reads it as
 * the person who marked their own pet home, with how many people helped
 * them, and is not asked to sign up for alerts about other people's pets.
 */
export function Home({ picture, name, owner, petHref, now = Date.now() }) {
  const pet = picture.pet || {};
  const searched = picture.searched;
  const isOwner = Boolean(picture.viewer?.isOwner);
  // "at 7:48 pm" today, "on Sat at 7:48 pm" this week, "on Nov 3" before that: a reunion two days ago says its day.
  const at = picture.resolvedAt ? whenWords(picture.resolvedAt, picture.timeZone, now) : '';
  const when = at ? ` ${at}` : '';
  // "3 areas", and "5 streets" or "2 blocks" beside it where the search began before it was on areas.
  const count = (n, word) => (n > 0 ? `${n} ${word}${n === 1 ? '' : 's'}` : '');
  const parts = searched && searched.people > 0 ? [count(searched.areas || 0, 'area'), count(searched.streets, 'street'), count(searched.blocks || 0, 'block')].filter(Boolean) : [];
  const ground = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] || '';
  const people = searched?.people === 1 ? '1 person' : `${searched?.people || 0} people`;
  let lead;
  if (isOwner) lead = picture.reunited ? `You marked ${name} home${when}. The search is over.` : `You closed this search${when}.`;
  else lead = picture.reunited ? `${owner?.firstName || 'The owner'} marked ${name} home${when}. The search is over.` : `${owner?.firstName || 'The owner'} closed this search. Thank you for wanting to help.`;
  let tally = '';
  if (ground && isOwner) tally = `${people} helped you search ${ground}.`;
  else if (ground) tally = searched.mine && searched.people === 1 ? `You searched ${ground}. Thank you.` : `${people} searched ${ground}.${searched.mine ? ' You were one of them. Thank you.' : ''}`;
  return (
    <div className="flex flex-1 flex-col">
      {pet.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pet.photoUrl} alt={`${name}${pet.color ? `, ${String(pet.color).toLowerCase()}` : ''}`} className="h-56 w-full shrink-0 object-cover" />
      )}
      <div className="flex flex-1 flex-col px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
        <div>
          <Stamp kind={picture.reunited ? 'home' : 'closed'} />
        </div>
        <Heading className="mt-2 !text-[27px] !leading-8">{picture.reunited ? `${name} is home` : 'This search has ended'}</Heading>
        <Lead className="mt-1.5">{lead}</Lead>
        {tally && <p className="mt-4 rounded-2xl bg-[var(--mc-raised)] px-3.5 py-3 text-base font-semibold leading-[22px] text-[var(--mc-ink)]">{tally}</p>}
        <div className="mt-auto pt-6">
          {isOwner ? (
            <Second href={petHref}>Open {name}&apos;s page</Second>
          ) : (
            <>
              <Second href="/patrol/join">Alert me when a pet is lost near me</Second>
              <div className="flex justify-center">
                <QuietLink href={petHref}>Open {name}&apos;s page</QuietLink>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
