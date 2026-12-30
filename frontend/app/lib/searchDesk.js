/**
 * Running a search from the pet's own page: what Sarama would do next, who
 * is on the team, and where the plan stands.
 *
 * Founder, 2026-12-27, of the page drawn for someone whose pet is lost: "I
 * want to know if I'm able to communicate with other people that are in the
 * search actively right now. I want to know who is my total search team,
 * who is active right now, how I can delegate tasks", and then: "Where can
 * they see all of the tasks that may be necessary? Where can they get
 * suggestions on what to do next? And where can they see their AI companion
 * that helps them through every step?" He picked the drawing with "Build
 * one page" on 2026-12-28 (the canvas "Rescue Force page redesign", "one
 * page. Nothing opens another screen"). Until then all of this was on the
 * search screen, behind the owner's "Open Max's search".
 *
 * These are that part's words and choices, with nothing of the screen in
 * them. Nothing is worked out here that the search does not already keep:
 *
 *  - who is on the team and what each last did is the board's own roster
 *    (app/lib/searchTeam.js), for the people who see names;
 *  - the plan and its order for the animal are app/lib/searchPlan.js, and
 *    a step's words are that file's, quoted as written: no advice is
 *    written here, and no tactic is said to work;
 *  - the area to search next is the one the search's own order gives
 *    (rankAreas in app/lib/searchCircle.js).
 *
 * Nobody is said to be anywhere (founder, 2026-12-26: "Don't say they are
 * there now FYI unless we are literally tracking its gps"). A person took
 * an area so long ago, was asked for one, searched one, or said they are
 * stopping. The search screen's older words for the same people ("is
 * walking", "out looking") are that screen's and are not used here.
 *
 * Sarama speaks as "I" and to the person whose pet is missing she is calm:
 * she says the next thing she would do, never that nothing is waiting.
 *
 * When the pet was seen, that comes before everything else: where, when,
 * and the way there (newsSighting, and the first of deskTips). The emails
 * and the text that say a pet was seen open this page (founder,
 * 2026-12-28: "Pet page links"), so what the search screen gave an owner
 * who came from one is here too: directions to the place, which also tell
 * the person who saw the pet that the owner is coming.
 */
import { ageShort, areaShort, placeShort } from './glance';
import { RING, distanceWords, inWords, needsSearch, unitsForZone } from '@/app/lib/searchCircle';
import { timeAgo } from '@/app/lib/caseLabels';
import { clockWords, directionsTo } from '@/app/lib/sightingWords';
import { CHECK_EVERY_HOURS, KEPT_KINDS, dueCheck, nextStep } from '@/app/lib/searchPlan';
import { FRESH_HOURS, freshAreas } from '@/app/lib/trail';

const isSeen = (area) => area?.ring === RING.SEEN;
const at = (value) => (value ? new Date(value).getTime() : 0);
const lower = (text) => {
  const words = String(text || '');
  return words.charAt(0).toLowerCase() + words.slice(1);
};
/** An area as a sentence about a person takes it: "the south side", and the circle round a sighting is "the sighting". */
const placeWords = (title) => (/^Where /.test(String(title || '')) ? 'the sighting' : inWords(title));

/* --------------------------------- The team --------------------------------- */

/**
 * What the search knows of one person, in a line: "Took the south side 12
 * minutes ago". Never where they are. `person` is the board's
 * (app/lib/searchTeam.js, forDesk).
 */
export function personLine(person, now = Date.now()) {
  if (!person) return '';
  if (person.state === 'walking' && person.on) {
    const when = timeAgo(person.since, now);
    return `Took ${placeWords(person.on.title)}${when ? ` ${when}` : ''}`;
  }
  if (person.asked) {
    const when = timeAgo(person.asked.at, now);
    const asked = `Asked for ${placeWords(person.asked.title)}${when ? ` ${when}` : ''}`;
    // An ask keeps the area for half an hour. After that it is still an ask, and anyone can take the area.
    if (!person.asked.holds) return `${asked}. Has not taken it`;
    return person.asked.seenAt ? `${asked}. Has seen the ask` : `${asked}. Has not seen the ask yet`;
  }
  if (person.stopped) return `Said they are stopping, ${timeAgo(person.stopped.at, now) || 'a while ago'}`;
  if (person.late) return `Took ${placeWords(person.late.title)} ${timeAgo(person.late.since, now)} and has not said how it went`;
  if (person.lastWalkedAt && person.lastOn) return `Searched ${placeWords(person.lastOn.title)} ${timeAgo(person.lastWalkedAt, now)}`;
  if (person.joinedAt) return `Joined ${timeAgo(person.joinedAt, now)}. No area yet`;
  return 'No area yet';
}

/**
 * The reader's own area, as a line of their team: "Took the south side 12
 * minutes ago". When is said only while they are the one person on it: the
 * board keeps when the first person took an area, not each one after.
 */
export function myLine(held, now = Date.now()) {
  if (!held) return '';
  const when = (held.on || 0) === 1 ? timeAgo(held.claimedAt, now) : '';
  return `Took ${placeWords(held.name)}${when ? ` ${when}` : ''}`;
}

/** Whether a person can be asked to search an area: on the list, with no area, not already asked, and not gone. */
export const canAsk = (person) => Boolean(person) && person.state !== 'walking' && !person.stopped && !(person.asked && person.asked.holds);

/**
 * The team as the page shows it. `out`: the people who have an area now,
 * the newest first. `rest`: everyone else, the people who can be asked
 * first and the ones heard from latest before the others. `free`: the
 * ones of `rest` who can be asked.
 */
export function teamOf(people = [], now = Date.now()) {
  const all = (people || []).filter(Boolean);
  const out = all.filter((p) => p.state === 'walking').sort((a, b) => at(b.since) - at(a.since));
  const heard = (p) => Math.max(at(p.lastWalkedAt), at(p.joinedAt), at(p.asked?.at));
  const rest = all.filter((p) => p.state !== 'walking').sort((a, b) => Number(canAsk(b)) - Number(canAsk(a)) || heard(b) - heard(a) || (a.handle < b.handle ? -1 : 1));
  const free = rest.filter(canAsk);
  // Asked, and the area is still kept for them: the person who asked sees it at once, with the way to take it back.
  const asked = rest.filter((p) => p.asked && p.asked.holds);
  const others = rest.filter((p) => !(p.asked && p.asked.holds));
  return { all, out, rest, asked, others, free, count: all.length, now };
}

/**
 * "7 people. 2 have an area now.", "1 person. Nobody has an area now.", or the line for a team of nobody.
 * `mine`: the reader, who runs the search and is not one of the team's people, has an area themself, so
 * "nobody" would be untrue: "7 people. You have an area now.", "You and 2 others have an area now."
 */
export function teamLine(team, mine = false) {
  const n = team?.count || 0;
  if (!n) return 'Nobody has joined on the site yet.';
  const out = team.out.length;
  const people = n === 1 ? '1 person' : `${n} people`;
  if (mine) return `${people}. ${out === 0 ? 'You have an area now.' : out === 1 ? 'You and 1 other have an area now.' : `You and ${out} others have an area now.`}`;
  return `${people}. ${out === 0 ? 'Nobody has an area now.' : out === 1 ? '1 has an area now.' : `${out} have an area now.`}`;
}

/** The same in the few words a phone's row has: "Your team: 2 have an area now". */
export function teamShort(team, mine = false) {
  const n = team?.count || 0;
  // The reader's own area counts: they are on their team's list as "You".
  const out = (team?.out.length || 0) + (mine ? 1 : 0);
  if (!n && !out) return 'Your team: nobody yet';
  if (out === 0) return `Your team: ${n === 1 ? '1 person' : `${n} people`}`;
  if (out === 1) return `Your team: ${mine ? 'you have an area now' : '1 has an area now'}`;
  return `Your team: ${out} have an area now`;
}

/* --------------------------------- The talk --------------------------------- */

/**
 * The words that have gone between the people running the search and the
 * people helping, the newest first, each as the page shows it: who wrote,
 * to whom, what and when. `talk` is the search's own, oldest first
 * (app/lib/searchTalk.js, wordsForDesk). `updates`: what the owner told
 * everyone, which is on the pet's page for anyone who opens it; here it
 * reads "You to everyone", so the person who wrote it sees that it went.
 */
export function talkLines(talk = [], now = Date.now(), updates = []) {
  const said = (talk || []).map((m) => ({
    id: m.id,
    who: m.fromDesk ? (m.mine ? 'You' : m.from || 'The search') : m.from || 'A helper',
    to: m.fromDesk ? m.to || '' : '',
    handle: m.fromDesk ? m.toHandle || null : m.fromHandle || null,
    text: m.text,
    when: timeAgo(m.at, now),
    fromDesk: Boolean(m.fromDesk),
    at: at(m.at),
  }));
  const told = (updates || [])
    .filter((u) => u && u.content)
    .map((u) => ({ id: `update-${u.id}`, who: 'You', to: 'everyone', handle: null, text: u.content, when: timeAgo(u.createdAt, now), fromDesk: true, at: at(u.createdAt) }));
  // The search's own words come oldest first, so two written in the same moment keep their order once reversed.
  return [...said.reverse(), ...told].sort((a, b) => b.at - a.at);
}

/**
 * The words from people helping that nobody running the search has
 * answered: a person's newest word, where nothing was written to them
 * after it. The newest first. Each { handle, name, text, at }.
 */
export function unanswered(talk = []) {
  const last = new Map();
  for (const m of talk || []) {
    if (m.fromDesk) {
      if (m.toHandle && last.has(m.toHandle) && at(m.at) >= at(last.get(m.toHandle).at)) last.delete(m.toHandle);
    } else if (m.fromHandle) {
      last.set(m.fromHandle, { handle: m.fromHandle, name: m.from || 'A helper', text: m.text, at: m.at });
    }
  }
  return [...last.values()].sort((a, b) => at(b.at) - at(a.at));
}

/* --------------------------------- The plan --------------------------------- */

/**
 * The plan as steps, in its order for the animal: each task kind with how
 * it stands. `done`: set up and finished. `part`: on the list. `next`: the
 * first one nobody has set up (searchPlan.js, nextStep). `todo`: after
 * that. A task of the person's own ("Something else") is a step once it
 * exists, at the end.
 *
 * `kinds` and `tasks` are the plan route's. Each step: { kind, title,
 * what, where, shared, gear, state, open, finished, due, note }. `note`
 * is one line: where it is and when it was set up or last looked at, or
 * for a step not started what the task is, in the plan's own words.
 */
export function planSteps(kinds = [], tasks = [], now = Date.now()) {
  const upNext = nextStep(kinds, tasks);
  const steps = [];
  for (const kind of kinds || []) {
    const mine = (tasks || []).filter((t) => t.kind === kind.kind);
    if (kind.kind === 'OTHER' && mine.length === 0) continue;
    const open = mine.filter((t) => t.status === 'OPEN');
    const finished = mine.filter((t) => t.status === 'DONE');
    const due = open.some((t) => dueCheck(t, now));
    const state = open.length ? 'part' : finished.length ? 'done' : upNext && upNext.kind === kind.kind ? 'next' : 'todo';
    steps.push({ ...kind, state, open, finished, due, note: stepNote(kind, { open, finished, due }, now) });
  }
  return steps;
}

function stepNote(kind, { open, finished, due }, now) {
  if (open.length) {
    const task = open[0];
    const kept = KEPT_KINDS.includes(task.kind);
    const looked = kept ? (task.checkedAt ? `Last looked at ${timeAgo(task.checkedAt, now)}` : 'Not looked at since') : '';
    const where = task.place ? `${task.place}. ` : '';
    const more = open.length > 1 ? ` ${open.length} on the list.` : '';
    if (due) return `${where}Due a look. ${looked}.${more}`;
    return `${where}Set up ${timeAgo(task.createdAt, now)}${looked ? `. ${looked}` : ''}.${more}`;
  }
  if (finished.length) {
    const task = finished[0];
    return `${KEPT_KINDS.includes(task.kind) ? 'Taken down' : 'Done'} ${timeAgo(task.doneAt, now)}.`;
  }
  return kind.what || '';
}

/** "2 of 8 set up": how many of the plan's steps have a task, on the list or finished. */
export function planLine(steps = []) {
  const own = steps.filter((s) => s.kind !== 'OTHER');
  const have = own.filter((s) => s.state === 'done' || s.state === 'part').length;
  return own.length ? `${have} of ${own.length} set up` : '';
}

/**
 * What the plan is called, by the animal it is for: "The plan for a wary
 * dog". The kind of search is the plan's own (`plan.animal`).
 */
export function planTitle(plan) {
  const animal = { DOG_FRIENDLY: 'a friendly dog', DOG_WARY: 'a wary dog', CAT: 'a cat' }[plan?.animal];
  return animal ? `The plan for ${animal}` : 'The plan';
}

/* ------------------------------ The pet was seen ------------------------------ */

/** A sighting is news for this long after the pet was seen, after it was sent, or after the owner opened it. */
export const NEWS_MS = 60 * 60 * 1000;
/** Past this, a sighting the owner never opened is history, not news: the map still shows it. */
export const UNOPENED_NEWS_MS = 48 * 60 * 60 * 1000;

/**
 * The sighting that leads the page of whoever runs the search: the newest
 * place the pet was seen, while that is news to them. It is news when the
 * pet was seen within the hour, when it only reached the owner within the
 * hour ("seen yesterday", sent now), and for as long as the owner has not
 * opened it, then an hour more: someone who wakes at seven to a sighting
 * from two in the night still has the way there in front of them.
 *
 * The search screen leads its owner's card by the same rule
 * (app/mission-control/lib/words.js, ownerSighting), so both screens lead
 * with the same sighting. `sightings` is the search picture's, newest
 * first ({ id, at, place, ownerSeenAt, ownerGoingAt, sentAt }, with its place on the map).
 */
export function newsSighting(sightings = [], now = Date.now()) {
  const newest = Array.isArray(sightings) ? sightings[0] : null;
  if (!newest || !newest.id) return null;
  const since = (date) => (date ? now - new Date(date).getTime() : Infinity);
  if (Math.min(since(newest.at), since(newest.sentAt), since(newest.ownerSeenAt)) <= NEWS_MS) return newest;
  if (!newest.ownerSeenAt && Math.min(since(newest.at), since(newest.sentAt)) <= UNOPENED_NEWS_MS) return newest;
  return null;
}

/* ------------------------------ What Sarama would do ------------------------------ */

/**
 * What Sarama would do next, for the person running the search: a few
 * things, the first the one the page's slide is about. Each is
 * { key, pose, say, short, more, acts }: `say` is hers, `short` is the one
 * line a phone's row has room for, `more` is the plan's own sentence where
 * the thing is a step of the plan, and `acts` is what can be done about it
 * from where she says it:
 *
 *   { do: 'go', sighting, href }        the way to where the pet was seen
 *   { do: 'ask', handle, name, area }   ask this person to search the area
 *   { do: 'pick', area }                choose someone else to ask
 *   { do: 'answer', handle, name }      write back to this person
 *   { do: 'checked', task }             a station, camera or trap was looked at
 *   { do: 'setup', kind }               put the plan's next step on the list
 *   { do: 'share' }                     share the pet's page
 *
 * `next` is the area to search next (the one the slide names), `areas`
 * the board's, `people` its roster, `kinds` and `tasks` the plan's, `talk`
 * the search's words. Anything not read yet is left out, and what is known
 * is still said. `news` is the sighting that is news to them
 * (newsSighting), `advice` the advice engine's own line for someone going
 * to their pet (app/lib/adviceFor.js), and `timeZone` the search's.
 *
 * The order: the pet was seen (where, and the way there), the ground that
 * needs someone (a place the pet was seen before any side), a word nobody
 * has answered, a station, camera or trap due a look, then the next step
 * of the plan. Where none of those holds she says how the map stands, in
 * the count anyone can check on it.
 *
 * Of a sighting she says where and when, and what the way there also
 * does. She does not say to hurry, and what to do near the pet is the
 * advice engine's sentence, under its name (`advice`), never hers.
 */
export function deskTips({ name = 'the pet', next = null, areas = [], people = null, kinds = null, tasks = null, talk = null, news = null, advice = '', timeZone, now = Date.now() } = {}) {
  const tips = [];
  const team = people ? teamOf(people, now) : null;

  // The pet was seen, and that is news to whoever runs the search: where, when, and the way there.
  const way = news ? directionsTo(news) : null;
  if (news && way) {
    const when = timeAgo(news.at, now);
    const say = `${capital(name)} was seen${news.place ? ` near ${news.place}` : ''}${when ? ` ${when}` : ''}.`;
    const told = news.ownerGoingAt ? clockWords(news.ownerGoingAt, timeZone) : '';
    tips.push({
      key: `seen-${news.id}`,
      pose: 'point',
      say,
      // A phone's line has the way there beside it, and the pet's own line above it says when and where.
      short: `${capital(name)} was seen.`,
      icon: 'seen',
      few: [ageShort(news.at, now), placeShort(news.place)].filter(Boolean).join(' · '),
      // What came with the sighting: what the person who saw the pet wrote, or where they wrote nothing, the
      // site's own line for who sent it ("Seen by Jo."). The page's card for a recent sighting says it, and for
      // whoever runs the search this is that card.
      detail: typeof news.note === 'string' ? news.note.trim() : '',
      advice: advice || '',
      // What the button also does, said before it is pressed, and what it did, after.
      note: news.ownerGoingAt
        ? `The person who saw ${name} was told you are coming${told ? `, at ${told}` : ''}.`
        : `Directions also tells the person who saw ${name} that you are coming.`,
      acts: [{ do: 'go', sighting: news.id, href: way, told: Boolean(news.ownerGoingAt) }],
    });
  }

  // The ground that needs someone: the area the slide names, while nobody has it and nobody was asked for it.
  if (next && needsSearch(next) && (next.on || 0) + (next.coming || 0) === 0) {
    const area = inWords(next.name);
    const who = team?.free[0] || null;
    const first = isSeen(next)
      ? `${capital(name)} was seen${next.sightingAt ? ` ${timeAgo(next.sightingAt, now)}` : ''} and nobody has gone there yet.`
      : `Nobody has ${area} yet.`;
    if (who) {
      const others = team.free.length > 1;
      tips.push({
        key: `ground-${next.key}`,
        pose: 'point',
        say: `${first} ${who.name} has no area. I would ask ${who.name}.`,
        short: isSeen(next) ? `Next I would ask ${who.name} to go to the sighting.` : `Next I would ask ${who.name} to search ${area}.`,
        icon: 'ask',
        few: `${who.name} → ${areaShort(next)}`,
        acts: [{ do: 'ask', handle: who.handle, name: who.name, area: next }, ...(others ? [{ do: 'pick', area: next }] : [])],
      });
    } else if (team) {
      tips.push({
        key: `ground-${next.key}`,
        pose: 'point',
        say: team.count
          ? `${first} Nobody on your team is free to ask. I would share ${name}'s page: people join from its link.`
          : `${first} Nobody has joined ${name}'s search on the site yet. I would share ${name}'s page: people join from its link.`,
        short: `Next I would share ${name}'s page.`,
        icon: 'share',
        few: 'Share',
        acts: [{ do: 'share' }],
      });
    }
  }

  // A word from someone helping that nobody has answered.
  const waiting = talk ? unanswered(talk) : [];
  if (waiting.length) {
    const word = waiting[0];
    tips.push({
      key: `word-${word.handle}`,
      pose: 'ask',
      say: `${word.name} wrote to you ${timeAgo(word.at, now)}. I would answer.`,
      short: `${word.name} wrote to you ${timeAgo(word.at, now)}.`,
      icon: 'word',
      few: `${word.name} · ${ageShort(word.at, now)}`,
      acts: [{ do: 'answer', handle: word.handle, name: word.name }],
    });
  }

  if (kinds && tasks) {
    // A station, a camera or a trap that is due a look (how often is the plan's own: searchPlan.js).
    const due = (tasks || []).find((t) => dueCheck(t, now));
    if (due) {
      const title = kinds.find((k) => k.kind === due.kind)?.title || 'Task';
      tips.push({
        key: `due-${due.id}`,
        pose: 'sniff',
        say: `The ${lower(title)} is due a look. It is looked at every ${CHECK_EVERY_HOURS[due.kind]} hours.`,
        short: `The ${lower(title)} is due a look.`,
        icon: due.kind,
        few: `Check the ${lower(title)}`,
        acts: [{ do: 'checked', task: due }],
      });
    }
    // The next step of the plan, in the plan's own words.
    const step = nextStep(kinds, tasks);
    if (step) {
      tips.push({
        key: `plan-${step.kind}`,
        pose: 'sit',
        say: `Next in the plan: ${lower(step.title)}.`,
        short: `Next in the plan: ${lower(step.title)}.`,
        icon: step.kind,
        few: step.title,
        more: step.what,
        acts: [{ do: 'setup', kind: step.kind }],
      });
    }
  }

  if (!tips.length) {
    // Nothing above holds: how the map stands, as a count anyone can check on it. Never "nothing to do".
    const goal = freshAreas(areas, now);
    if (goal.total > 0) {
      tips.push({
        key: 'goal',
        pose: 'sit',
        say: `${goal.fresh} of ${goal.total} areas were searched in the last ${FRESH_HOURS} hours or are taken. A second look at an area still counts.`,
        short: `${goal.fresh} of ${goal.total} areas searched in the last ${FRESH_HOURS} hours or taken.`,
        icon: 'goal',
        few: `${goal.fresh}/${goal.total}`,
        acts: [{ do: 'share' }],
      });
    }
  }
  return tips;
}

function capital(text) {
  const words = String(text || '');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What a button for one of those says. */
export function actLabel(act) {
  if (!act) return '';
  if (act.do === 'go') return 'Directions';
  if (act.do === 'ask') return `Ask ${act.name}`;
  if (act.do === 'pick') return 'Ask someone else';
  if (act.do === 'answer') return `Answer ${act.name}`;
  if (act.do === 'checked') return 'Looked at it now';
  if (act.do === 'setup') return 'Set it up';
  if (act.do === 'share') return 'Share the page';
  return '';
}

/** What the page says once someone was asked: "You asked Mike to search the north side." */
export function askedWords(name, area) {
  if (!area) return `You asked ${name}.`;
  return isSeen(area) ? `You asked ${name} to go to the sighting.` : `You asked ${name} to search ${inWords(area.name)}.`;
}

/* ------------------------------ Steering the ground ------------------------------ */

/**
 * What whoever runs a search can do to one area, for its card: send the
 * next helpers there first or put it back in its place, put it down as
 * searched for someone who searched it without the site, or ask for
 * another look. The board's own verbs (app/lib/searchZones.js,
 * ZONE_STEER_ACTIONS), each offered only where the board would take it.
 * The circle round a sighting has one person: with someone on it, or asked
 * to go, nobody else is sent.
 */
export function areaActs(area) {
  if (!area) return [];
  const sighting = area.ring === RING.SEEN;
  const out = (area.on || 0) > 0;
  const spokenFor = sighting && (out || Boolean(area.going) || (area.asked || []).some((a) => a.holds));
  const acts = [];
  if (area.first) acts.push({ do: 'normal', label: 'Put it back in its place in the order', note: 'Helpers are sent here first, until it is searched.' });
  else if (!spokenFor) acts.push({ do: 'first', label: 'Send the next helpers here first', note: 'Whoever offers to search next is given this area, until it is searched.' });
  if (!out) {
    if (area.searchCount > 0 && !area.again) acts.push({ do: 'again', label: 'Ask for another look', note: 'The area goes back in the order to be searched.' });
    else acts.push({ do: 'walked', label: sighting ? 'Mark it as checked' : 'Mark it as searched', note: `For someone who ${sighting ? 'went there' : 'searched it'} without the site. It counts from now.` });
  }
  return acts;
}

/** The record of an area, as its card says it is there: "Searched 3 times", or '' before the first. */
export function recordTitle(count) {
  if (!count) return '';
  return count === 1 ? 'The search of this area' : `The last ${count} searches of this area`;
}

/**
 * The ring of ground a search can still take in: { line, label }, or null
 * once it has. `circle` is the board's ({ edge, wide, widened }, in
 * metres). Said before it is done: nothing makes a search smaller again.
 */
export function widerWords(circle, name = 'the pet', timeZone) {
  if (!circle || circle.widened || !(circle.wide > circle.edge)) return null;
  const units = unitsForZone(timeZone);
  return {
    line: `8 more areas, out to ${distanceWords(circle.wide, units)} from where ${name} was lost. They are not part of the search yet, and a search that is widened stays wide.`,
    label: `Widen to ${distanceWords(circle.wide, units)}`,
  };
}
