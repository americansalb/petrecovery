/**
 * What a person does next on a search.
 *
 * Founder, 2026-12-23: "When someone lost their own pet ... they need to
 * be told what to do, right? Based on statistics, based on data, based on
 * their current situation, not just generic advice, but based on their
 * actual data that they've inputted ... And then they need to be able to
 * rally people around them as fast as possible ... they can't be wasting
 * energy on trying to delegate tasks here and there. The people that they
 * rally around them also need to know what to do."
 *
 * So this file turns what the site knows about one search into one
 * ordered list for the owner and one for a person helping. It writes no
 * advice of its own. Every step is made of:
 *
 *  - what the owner entered on the report (how the pet got out, how it is
 *    with people, what it comes to, the places it knows, its health),
 *  - what has happened since (a sighting, an area searched, a task done,
 *    a feeding station due a look),
 *  - the advice engine's section for this pet, word for word
 *    (app/lib/adviceFor.js),
 *  - the plan for this animal and what the site already made for each
 *    task (app/lib/searchPlan.js),
 *  - and the published finding behind a step, with its source
 *    (app/lib/findings.js).
 *
 * The owner hands out nothing. A helper's list is worked out here from
 * the same search, so the site tells them what to do.
 *
 * Pure: a screen passes in what the routes answered and draws the result.
 */
import { KEPT_KINDS, SHARED_KINDS, dueCheck, taskOf } from '@/app/lib/searchPlan';
import { findingFor } from '@/app/lib/findings';
import { briefFor } from '@/app/lib/brief';
import { agoWords, whenWords } from '@/app/lib/timeWords';
import { freshAreas, FRESH_HOURS } from '@/app/lib/trail';
import { flyerGap, markCounts } from '@/app/lib/searchMarks';

const HOUR = 60 * 60 * 1000;
/** A sighting this fresh is somewhere to go now. Older, it is where the search is centered and no more. */
export const GO_NOW_HOURS = 24;

const upper = (text) => String(text || '').toUpperCase();
const squash = (text) => String(text || '').replace(/\s+/g, ' ').trim();

/**
 * Which task of the plan one item of the advice engine is, or null. Read
 * from the item's own lead-in, so "Contact your 3 nearest animal shelters
 * by phone right now" comes with the shelters' numbers and "Create and
 * distribute professional flyers" with the flyers the site already made.
 * An item that names no task is a step on its own.
 */
const KIND_WORDS = [
  ['STATION', /\bfeeding stations?\b/i],
  ['TRAP', /\bhumane traps?\b/i],
  ['CAMERA', /\b(trail|wildlife) camera\b/i],
  ['FLYERS', /\bflyers?\b|\bposters?\b/i],
  ['POSTS', /\bsocial media\b|\bnextdoor\b|\bfacebook\b/i],
  ['CALLS', /\bshelters?\b|\banimal control\b|\bveterinar|\bvets\b|\bmicrochip/i],
  ['SCENT', /\blitter box\b|\bbedding\b|\bworn\b.*\bclothing\b|\bbed, blanket\b|\bscent\b/i],
  ['DOORS', /\bdoor to door\b|\bcanvas\b|\bknock on\b|\bgo to every neighbor\b|\b(text|call|ask) (or call )?(all )?(your )?neighbors\b/i],
];
export function kindOfAdvice(item) {
  const lead = String(item?.lead || item || '');
  const hit = KIND_WORDS.find(([, words]) => words.test(lead));
  return hit ? hit[0] : null;
}

const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
/** "the south side" for the area "South side", as a sentence takes it. */
const theSide = (areaName) => `the ${areaName.charAt(0).toLowerCase()}${areaName.slice(1)}`;

/**
 * What the marks on the map say about a task (app/lib/searchMarks.js):
 * { title, why, at }, or null while nobody has marked any. Flyers: how
 * many are up and which side round where the pet was last seen has none,
 * which is then the step. Door to door: how many homes were asked. `at`
 * is when the newest was marked, and is null while a side has no flyer:
 * the step is still to do.
 */
export function marksSay(kind, board) {
  const pins = (board?.pins || []).filter((p) => p.kind === kind);
  if (!pins.length) return null;
  const { flyers, homes } = markCounts(pins);
  const at = pins.reduce((late, p) => (new Date(p.at) > new Date(late) ? p.at : late), pins[0].at);
  if (kind === 'DOORS') return { title: null, why: `${many(homes, 'home has', 'homes have')} been asked so far.`, at };
  const bare = flyerGap(board?.areas || [], pins);
  if (!bare) return { title: null, why: `${many(flyers, 'flyer is', 'flyers are')} up.`, at };
  return { title: `Put flyers on ${theSide(bare.name)}`, why: `${many(flyers, 'flyer is', 'flyers are')} up, and none on ${theSide(bare.name)}.`, at: null };
}

/** What marks an advice step as done: its own lead-in, as the tasks table keeps a note. */
export const noteOf = (item) => squash(item?.lead || item).slice(0, 200);

/** "5 hours", "1 day 16 hours", "4 days": how long, the way a person says it. */
export function goneWords(since, now = Date.now()) {
  const ms = Math.max(0, now - new Date(since).getTime());
  if (!Number.isFinite(ms)) return '';
  if (ms < HOUR) {
    const minutes = Math.max(1, Math.round(ms / 60000));
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  }
  if (ms < 24 * HOUR) {
    const hours = Math.round(ms / HOUR);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }
  const days = Math.floor(ms / (24 * HOUR));
  const hours = Math.floor((ms - days * 24 * HOUR) / HOUR);
  // The hours still matter in the first three days; after that a person says the days.
  if (days < 3 && hours > 0) return `${days} ${days === 1 ? 'day' : 'days'} ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

const TEMPERAMENT_WORDS = {
  DOG: { FRIENDLY: 'friendly with people', SHY: 'shy with strangers', SCARED: 'scared, will run or hide', DEFENSIVE: 'may snap if cornered' },
  CAT: { FRIENDLY: 'friendly with people', SHY: 'hides from strangers', SCARED: 'terrified outside', DEFENSIVE: 'may scratch or bite if grabbed' },
  OTHER: { FRIENDLY: 'calm with people', SCARED: 'skittish', DEFENSIVE: 'may bite when held' },
};

/**
 * What the plan is built on, as short facts in the owner's own answers:
 * ["Golden Retriever", "scared, will run or hide", "dashed out a door",
 * "missing 2 days"]. Only what was answered is said.
 */
export function builtOn(picture, now = Date.now()) {
  const pet = picture?.pet || {};
  const species = upper(pet.species);
  const kind = squash(pet.breed) || (species ? species.charAt(0) + species.slice(1).toLowerCase() : '');
  const temper = (TEMPERAMENT_WORDS[species] || TEMPERAMENT_WORDS.OTHER)[upper(pet.temperament)] || '';
  const out = squash(picture?.guide?.howOut);
  const facts = [kind, ...(picture?.guide?.facts || []).map((f) => f.toLowerCase()), temper, out && !/^not sure$/i.test(out) ? out.charAt(0).toLowerCase() + out.slice(1) : ''];
  if (picture?.lastSeen?.at) facts.push(`missing ${goneWords(picture.lastSeen.at, now)}`);
  return facts.filter(Boolean);
}

/** How sure the person who sent a sighting said they were. */
function sureWords(sure) {
  const n = Number(sure);
  if (n >= 5) return 'The person who saw it was sure.';
  if (n >= 3) return 'The person who saw it thought so.';
  if (n >= 1) return 'The person who saw it was not sure.';
  return '';
}

/** The newest sighting, where it is fresh enough to go to now. */
export function sightingToGoTo(picture, now = Date.now()) {
  const newest = (picture?.sightings || []).slice().sort((a, b) => new Date(b.at) - new Date(a.at))[0];
  if (!newest || now - new Date(newest.at).getTime() > GO_NOW_HOURS * HOUR) return null;
  return newest;
}

/**
 * Where the pet was last seen: the newest sighting of the last three
 * days, or where it was lost. { kind: 'seen' | 'lost', lat, lng, at,
 * place }. The board says the same (its `focus`); this reads it from the
 * picture for a screen that has no board yet.
 */
export function lastSeenOf(picture, board = null) {
  const lost = { kind: 'lost', lat: picture?.lastSeen?.lat, lng: picture?.lastSeen?.lng, at: picture?.lastSeen?.at || null, place: picture?.lastSeen?.place || null };
  const focus = board?.focus;
  if (focus?.kind === 'seen') {
    const s = (picture?.sightings || []).find((x) => x.id === focus.sightingId);
    return { kind: 'seen', id: focus.sightingId, lat: focus.lat, lng: focus.lng, at: focus.at, place: s?.place || null };
  }
  return lost;
}

/**
 * The owner's steps: { why, source, steps, done }.
 *
 * `picture` is GET .../picture, `plan` GET .../plan ({ plan, kinds,
 * tasks, advice }), `board` GET .../board. Each step:
 *
 *   { id, type, title, why, body: [..], from: [..], finding, gear,
 *     record, sighting?, task? }
 *
 * `title` is what to do. `why` is one sentence from this search. `body`
 * is the engine's or the plan's own words. `from` is what the owner
 * entered that bears on this step. `finding` is { text, source, href } or
 * null. `gear` is what the site already made for it. `record` is what
 * saying "done" writes: { kind } for a task of the plan, { kind: 'OTHER',
 * note } for a step that is advice alone, { check: id } for a look at a
 * station, a camera or a trap, { going: sightingId } for a sighting.
 *
 * `steps` are the ones still to do, the first being the one to do now.
 * `done` are the ones already done, newest first.
 */
export function ownerSteps({ picture, plan = null, board = null, link = '', now = Date.now() }) {
  const pet = picture?.pet || {};
  const name = pet.name || 'your pet';
  const species = upper(pet.species);
  const guide = picture?.guide || {};
  const tasks = plan?.tasks || [];
  const kinds = new Map((plan?.kinds || []).map((k) => [k.kind, k]));
  const advice = plan?.advice || { steps: [], more: [], mistakes: [] };
  const taskOfKind = (kind) => tasks.find((t) => t.kind === kind) || null;
  const noted = (note) => tasks.find((t) => t.kind === 'OTHER' && squash(t.note) === note) || null;
  const steps = [];
  const done = [];
  const used = new Set();
  // A task with marks on the map is done by the marks, whoever put them there: helpers' flyers count. Where the
  // marks show a side with none, it is still to do, even if somebody once said it was finished.
  const doneBy = (task, marks) => (marks ? marks.at : task ? task.createdAt : null);
  const put = (step, finished = null) => (finished ? done.push({ ...step, doneAt: finished }) : steps.push(step));

  // 1. A fresh sighting: the newest fact of the search, and the owner is the one the pet comes to.
  const seen = sightingToGoTo(picture, now);
  if (seen) {
    const where = seen.place || `where ${name} was seen`;
    const step = {
      id: `sighting:${seen.id}`,
      type: 'SIGHTING',
      title: `Go to ${where}`,
      why: squash(`${name} was seen there ${agoWords(seen.at, now)}. ${sureWords(seen.sure)}`),
      body: [seen.note ? `What they wrote: "${squash(seen.note)}"` : '', advice.mistakes?.[0]?.full || ''].filter(Boolean),
      from: [guide.lure, guide.health].filter(Boolean),
      finding: null,
      gear: [{ type: 'link', label: 'Directions', href: `https://www.google.com/maps/dir/?api=1&destination=${seen.lat},${seen.lng}` }],
      record: { going: seen.id },
      sighting: seen,
    };
    put(step, seen.ownerGoingAt || null);
  }

  // 2. A station, a camera or a trap that is due a look.
  for (const task of tasks) {
    if (!dueCheck(task, now)) continue;
    const { title, what } = taskOf(task.kind, name);
    steps.push({
      id: `check:${task.id}`,
      type: 'CHECK',
      title: `Check the ${title.charAt(0).toLowerCase()}${title.slice(1)}`,
      why: squash(`Last looked at ${agoWords(task.checkedAt || task.createdAt, now)}${task.place ? `, at ${task.place}` : ''}.`),
      body: [what],
      from: [],
      finding: null,
      gear: [],
      record: { check: task.id },
      task,
    });
  }

  // 3. Getting people looking: one message to send, and the site tells whoever opens it what to do.
  {
    const note = 'Sent the link to people';
    const was = noted(note);
    // The helper's own steps, said to the owner: "check around their own home".
    const told = helperSteps({ picture, board, plan: plan?.plan || null, now }).steps.map((s) => (s.title.charAt(0).toLowerCase() + s.title.slice(1)).replace(/\byour own\b/, 'their own'));
    const joined = (board?.people || []).filter((p) => p.kind !== 'owner').length;
    put(
      {
        id: 'rally',
        type: 'RALLY',
        title: joined ? 'Get more people looking' : 'Get people looking',
        why: joined ? `${joined} ${joined === 1 ? 'person has' : 'people have'} joined so far.` : 'Nobody has joined yet.',
        body: [
          'Send one message to neighbors, friends and family. You do not give out tasks: whoever opens the link is told what to do.',
          told.length ? `They are told to ${told.length > 1 ? `${told.slice(0, -1).join(', ')} and ${told[told.length - 1]}` : told[0]}, in that order.` : '',
        ].filter(Boolean),
        from: [],
        finding: findingFor(species, 'SEARCH'),
        gear: [{ type: 'copy', label: 'Copy the message', text: rallyMessage(picture, link, now) }],
        record: { kind: 'OTHER', note },
      },
      was?.createdAt || null
    );
  }

  // 4. The places the owner said the pet knows.
  if (guide.places) {
    const note = `Checked the places ${name} knows`;
    const was = noted(note);
    put({ id: 'places', type: 'OWN', title: `Check the places ${name} knows`, why: picture?.viewer?.handed ? `${picture?.owner?.firstName || 'The owner'} named them on the report.` : 'You named them on the report.', body: [], from: [guide.places], finding: null, gear: [], record: { kind: 'OTHER', note } }, was?.createdAt || null);
  }

  // A step out of the advice engine: a task of the plan where its lead-in names one, with what the site made for it.
  const fromAdvice = (item, index, list) => {
    const kind = kindOfAdvice(item);
    const known = kind && kinds.get(kind) && !used.has(kind) ? kinds.get(kind) : null;
    if (known) {
      used.add(kind);
      const task = taskOfKind(kind);
      const marks = marksSay(kind, board);
      const from = kind === 'CALLS' ? [guide.microchipped ? `${name} is microchipped.` : '', guide.health].filter(Boolean) : [];
      put(
        // The task by its own short name, and the engine's words for this pet under it, in full.
        { id: `task:${kind}`, type: 'TASK', kind, title: marks?.title || known.doing || known.title, why: marks?.why || '', body: [item.full], from, finding: findingFor(species, kind), gear: known.gear || [], where: known.where || '', record: { kind }, task },
        doneBy(task, marks)
      );
      return;
    }
    const note = noteOf(item);
    const was = noted(note);
    put({ id: `advice:${list}:${index}`, type: 'ADVICE', title: item.lead, why: '', body: [item.rest].filter(Boolean), from: [], finding: null, gear: [], record: { kind: 'OTHER', note } }, was?.createdAt || null);
  };

  // 5. The engine's priority actions for this pet, in its order.
  (advice.steps || []).forEach((item, i) => fromAdvice(item, i, 'steps'));

  // 6. The tasks of the plan the engine's first actions did not name, in the order that suits this animal.
  // Where the rest of the engine's list has words for one, they are its words.
  const later = new Map();
  (advice.more || []).forEach((item) => {
    const kind = kindOfAdvice(item);
    if (kind && !used.has(kind) && !later.has(kind)) later.set(kind, item);
  });
  const said = new Set(later.values());
  const hasSighting = (picture?.sightings || []).length > 0;
  const station = taskOfKind('STATION');
  for (const [kind, known] of kinds) {
    if (kind === 'OTHER' || used.has(kind)) continue;
    // A station goes near a sighting, and a camera and a trap go on a station: each is offered once it can be done.
    if (kind === 'STATION' && !hasSighting && !station) continue;
    if ((kind === 'CAMERA' || kind === 'TRAP') && !station) continue;
    used.add(kind);
    const task = taskOfKind(kind);
    const marks = marksSay(kind, board);
    const from = kind === 'CALLS' ? [guide.microchipped ? `${name} is microchipped.` : '', guide.health].filter(Boolean) : kind === 'SCENT' || kind === 'STATION' ? [guide.lure].filter(Boolean) : [];
    put(
      { id: `task:${kind}`, type: 'TASK', kind, title: marks?.title || known.doing || known.title, why: marks?.why || '', body: [known.what, later.get(kind)?.full || ''].filter(Boolean), from, finding: findingFor(species, kind), gear: known.gear || [], where: known.where || '', record: { kind }, task },
      // A station, a camera and a trap stay set up: they come back above as a look that is due.
      doneBy(task, marks)
    );
  }

  // 7. The rest of the engine's list for this pet.
  (advice.more || []).forEach((item, i) => {
    if (!said.has(item)) fromAdvice(item, i, 'more');
  });

  done.sort((a, b) => new Date(b.doneAt) - new Date(a.doneAt));
  return { why: plan?.plan?.about || '', source: advice.source || '', steps, done };
}

/**
 * A pet in a few words: "Black Labrador", "Golden Retriever" (not "Golden
 * Golden Retriever" where the colour is already in the breed), "Grey cat".
 */
export function petLook(pet = {}) {
  const color = squash(pet.color);
  const kind = squash(pet.breed) || String(pet.species || '').toLowerCase();
  const said = color && kind.toLowerCase().includes(color.toLowerCase());
  const words = [said ? '' : color, kind].filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The message an owner sends to get people looking: who is missing, what
 * to look for, where and when the pet was last seen, and the link. Plain
 * sentences, in the owner's voice.
 */
export function rallyMessage(picture, link = '', now = Date.now()) {
  const pet = picture?.pet || {};
  const name = pet.name || 'My pet';
  const kind = petLook(pet);
  const last = (picture?.sightings || []).slice().sort((a, b) => new Date(b.at) - new Date(a.at))[0];
  const where = last?.place || picture?.lastSeen?.place || '';
  const when = last?.at || picture?.lastSeen?.at;
  // The day and the time, not "3 hours ago": the message is read long after it was written.
  const said = when ? whenWords(when, picture?.timeZone, now) : '';
  const seen = said ? `Last seen ${said.startsWith('at ') ? `today ${said}` : said.replace(/^on /, '')}${where ? ` near ${where}` : ''}.` : '';
  return squash(`${name} is missing${kind ? `: ${kind}` : ''}. ${seen} ${picture?.guide?.lookFor || ''} This page shows where to look and what you can do to help: ${link}`);
}

/** What a kept task is, for the line that says it is set up. */
export const isKept = (kind) => KEPT_KINDS.includes(kind);

/**
 * Whether a task stays on the list once the owner says it is done. A
 * station, a camera and a trap are looked at again. Flyers, posts and
 * door to door stay so the people helping are shown where the owner said.
 * Anything else is finished the moment it is recorded.
 */
export const staysOpen = (kind) => KEPT_KINDS.includes(kind) || SHARED_KINDS.includes(kind);

/**
 * A helper's steps: { steps }. `picture` and `board` as the routes answer
 * them, `plan` from planFor (app/lib/searchPlan.js) for this pet, and
 * `did` what this browser has already done ({ own, FLYERS, POSTS, DOORS }
 * as times). Each step:
 *
 *   { id, type, title, why, body: [..], finding, gear, done }
 *
 * The first one not done is the one the screen opens on. Nobody is given
 * an area: "Search an area" opens the list they pick from.
 */
export function helperSteps({ picture, board = null, plan = null, did = {}, now = Date.now() }) {
  const pet = picture?.pet || {};
  const name = pet.name || 'the pet';
  const species = upper(pet.species);
  const briefPet = { petName: pet.name, petSpecies: pet.species, temperament: pet.temperament };
  const ways = board?.ways || [];
  const areas = board?.areas || [];
  const last = lastSeenOf(picture, board);

  const own = {
    id: 'own',
    type: 'OWN',
    title: 'Check around your own home',
    why: '',
    body: briefFor({ way: 'own', pet: briefPet }),
    finding: findingFor(species, 'WHERE'),
    gear: [],
    done: did.own || null,
  };

  const counted = freshAreas(areas, now);
  const ground = areas.length
    ? {
        id: 'ground',
        type: 'GROUND',
        title: 'Search an area',
        why: squash(
          `${last.kind === 'seen' ? `${name} was last seen ${agoWords(last.at, now)}${last.place ? ` near ${last.place}` : ''}, and the areas round that spot are listed first.` : ''} ${counted.fresh} of ${counted.total} areas ${counted.fresh === 1 ? 'was' : 'were'} searched in the last ${FRESH_HOURS} hours or ${counted.fresh === 1 ? 'is' : 'are'} being searched now.`
        ),
        body: [plan?.footNote || ''].filter(Boolean),
        finding: findingFor(species, 'SEARCH'),
        gear: [],
        done: null,
      }
    : null;

  const others = ways.map((way) => ({ way, marks: marksSay(way.kind, board) })).map(({ way, marks }) => ({
    id: way.kind,
    type: 'WAY',
    kind: way.kind,
    title: marks?.title || way.doing || way.title,
    why: marks?.why || (way.place ? `Where: ${way.place}` : ''),
    body: [way.what],
    finding: findingFor(species, way.kind),
    gear: way.gear || [],
    done: did[way.kind] || null,
  }));

  // Searching on foot comes first for an animal people on foot help find, and after the first two other things
  // for a dog that may run from strangers (the plan's own sentence: they "do more than people on foot").
  const order = plan?.ground === 'later' ? [own, ...others.slice(0, 2), ground, ...others.slice(2)] : [own, ground, ...others];
  return { steps: order.filter(Boolean) };
}
