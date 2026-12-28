/**
 * Running a search from the pet's own page: the words and choices of the
 * team, the talk, the plan and what Sarama would do next
 * (app/lib/searchDesk.js).
 *
 * Founder, 2026-12-27, of the page drawn for someone whose pet is lost: "I
 * want to know if I'm able to communicate with other people that are in the
 * search actively right now. I want to know who is my total search team,
 * who is active right now, how I can delegate tasks", and then: "Where can
 * they see all of the tasks that may be necessary? Where can they get
 * suggestions on what to do next? And where can they see their AI companion
 * that helps them through every step?" He picked the drawing with "Build
 * one page" on 2026-12-28.
 *
 * What these hold: nobody is said to be anywhere ("Don't say they are there
 * now FYI unless we are literally tracking its gps"), the plan is the
 * plan's own order and words for the animal (app/lib/searchPlan.js), Sarama
 * says the next thing she would do and never that nothing is waiting, no
 * tactic is said to work, and a word nobody answered is not lost.
 */
import {
  NEWS_MS, UNOPENED_NEWS_MS, actLabel, askedWords, canAsk, deskTips, myLine, newsSighting, personLine, planLine, planSteps, planTitle, talkLines, teamLine, teamOf, teamShort, unanswered,
} from '@/app/lib/searchDesk';
import { RING } from '@/app/lib/searchCircle';
import { CHECK_EVERY_HOURS, planFor, taskOf } from '@/app/lib/searchPlan';

const fs = require('fs');
const path = require('path');

const NOW = new Date('2026-12-28T18:00:00Z').getTime();
const ago = (minutes) => new Date(NOW - minutes * 60000).toISOString();

const south = { id: 'z1', key: 'side-s', ring: RING.SIDE, name: 'South side', status: 'UNSEARCHED', on: 0, coming: 0, searchCount: 0 };
const seen = { id: 'z9', key: 'seen-1', ring: RING.SEEN, name: 'Where Max was seen', status: 'UNSEARCHED', on: 0, coming: 0, searchCount: 0, sightingAt: ago(20) };

const person = (over = {}) => ({
  handle: 'h-sarah', name: 'Sarah', kind: 'member', joinedAt: ago(300), state: 'free', on: null, since: null, asked: null, walked: 0, lastWalkedAt: null, lastOn: null, stopped: null, late: null, ...over,
});
const out = person({ handle: 'h-dana', name: 'Dana', state: 'walking', on: { unit: 'area', id: 'z2', title: 'North side' }, since: ago(12) });
const free = person();
const asked = person({ handle: 'h-mike', name: 'Mike', state: 'asked', asked: { id: 'z1', title: 'South side', at: ago(4), seenAt: null, holds: true } });
const gone = person({ handle: 'h-jo', name: 'Jo', stopped: { id: 'z3', title: 'East side', at: ago(50) } });

/** The plan route's list for a pet: each task kind in the plan's order, as the screen names it. */
const kindsFor = (pet) => planFor(pet).order.map((kind) => taskOf(kind, pet.name));
const wary = kindsFor({ species: 'DOG', temperament: 'SCARED', name: 'Max' });
const task = (over = {}) => ({ id: 't1', kind: 'FLYERS', status: 'OPEN', place: '', createdAt: ago(60), checkedAt: null, doneAt: null, ...over });

describe('one person, in a line', () => {
  test('says what the search knows of them: the area they took and when', () => {
    expect(personLine(out, NOW)).toBe('Took the north side 12 minutes ago');
    // The circle round a sighting is "the sighting", whatever the pet is called.
    expect(personLine(person({ state: 'walking', on: { title: 'Where Princess Peach was seen' }, since: ago(3) }), NOW)).toBe('Took the sighting 3 minutes ago');
    expect(personLine(person({ lastWalkedAt: ago(90), lastOn: { title: 'The middle' } }), NOW)).toBe('Searched the middle 1 hour ago');
    expect(personLine(free, NOW)).toBe('Joined 5 hours ago. No area yet');
    expect(personLine(person({ joinedAt: null }), NOW)).toBe('No area yet');
    expect(personLine(null, NOW)).toBe('');
  });

  test('an ask says whether it was seen, and when it no longer keeps the area', () => {
    expect(personLine(asked, NOW)).toBe('Asked for the south side 4 minutes ago. Has not seen the ask yet');
    expect(personLine({ ...asked, asked: { ...asked.asked, seenAt: ago(2) } }, NOW)).toBe('Asked for the south side 4 minutes ago. Has seen the ask');
    // After half an hour the ask is still an ask, and anyone can take the area.
    expect(personLine({ ...asked, asked: { ...asked.asked, at: ago(45), holds: false } }, NOW)).toBe('Asked for the south side 45 minutes ago. Has not taken it');
  });

  test('someone who said they are stopping, or who never said how it went, is said so', () => {
    expect(personLine(gone, NOW)).toBe('Said they are stopping, 50 minutes ago');
    expect(personLine(person({ late: { id: 'z4', title: 'West side', since: ago(200), at: ago(80) } }), NOW)).toBe('Took the west side 3 hours ago and has not said how it went');
  });

  test('nobody is said to be anywhere, in any line a person can have', () => {
    // Founder, 2026-12-26: "Don't say they are there now FYI unless we are literally tracking its gps". The
    // search screen's older words for the same people are that screen's, and are not said here.
    const lines = [out, free, asked, gone, person({ late: { title: 'West side', since: ago(200), at: ago(80) } }), person({ lastWalkedAt: ago(90), lastOn: { title: 'The middle' } })].map((p) => personLine(p, NOW));
    lines.push(myLine({ name: 'South side', on: 1, claimedAt: ago(12) }, NOW), teamLine(teamOf([out, free], NOW)), teamShort(teamOf([out, free], NOW)));
    for (const line of lines) expect(line).not.toMatch(/\bis (there|here|out|walking|searching|on)\b|\bout (looking|walking|now)\b|\bright now\b|\bis at\b|\bon (their|the) way\b/i);
    const source = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'lib', 'searchDesk.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(source).not.toMatch(/is walking|out looking|out walking|is searching|is there|is here|out right now/i);
  });

  test('the reader\'s own area is a line of their team, and when is said only while they are the one person on it', () => {
    expect(myLine({ name: 'South side', on: 1, claimedAt: ago(12) }, NOW)).toBe('Took the south side 12 minutes ago');
    // The board keeps when the first person took an area, not each one after.
    expect(myLine({ name: 'South side', on: 2, claimedAt: ago(40) }, NOW)).toBe('Took the south side');
    expect(myLine({ ring: RING.SEEN, name: 'Where Max was seen', on: 1, claimedAt: ago(2) }, NOW)).toBe('Took the sighting 2 minutes ago');
    expect(myLine(null, NOW)).toBe('');
  });
});

describe('the team', () => {
  test('who can be asked: on the list, with no area, not already asked, and not gone', () => {
    expect(canAsk(free)).toBe(true);
    expect(canAsk(out)).toBe(false);
    expect(canAsk(asked)).toBe(false);
    expect(canAsk(gone)).toBe(false);
    // An ask that no longer keeps its area does not stop a second ask.
    expect(canAsk({ ...asked, asked: { ...asked.asked, holds: false } })).toBe(true);
    expect(canAsk(null)).toBe(false);
  });

  test('the people with an area lead, the newest first, and the ones who can be asked lead the rest', () => {
    const earlier = person({ handle: 'h-lee', name: 'Lee', state: 'walking', on: { title: 'East side' }, since: ago(40) });
    const team = teamOf([gone, asked, free, earlier, out, null], NOW);
    expect(team.count).toBe(5);
    expect(team.out.map((p) => p.name)).toEqual(['Dana', 'Lee']);
    expect(team.rest[0].name).toBe('Sarah');
    expect(team.free.map((p) => p.name)).toEqual(['Sarah']);
    // Someone asked, whose area is still kept for them, is shown at once with the way to take it back.
    expect(team.asked.map((p) => p.name)).toEqual(['Mike']);
    expect(team.others.map((p) => p.name)).toEqual(['Sarah', 'Jo']);
    expect(teamOf(null, NOW).count).toBe(0);
  });

  test('"who is active right now" is who has an area now', () => {
    expect(teamLine(teamOf([out, free, asked], NOW))).toBe('3 people. 1 has an area now.');
    expect(teamLine(teamOf([free], NOW))).toBe('1 person. Nobody has an area now.');
    expect(teamLine(teamOf([out, { ...out, handle: 'h-2' }, free], NOW))).toBe('3 people. 2 have an area now.');
    expect(teamLine(teamOf([], NOW))).toBe('Nobody has joined on the site yet.');
  });

  test('the person running the search is counted when they have an area themself', () => {
    // On a phone the owner of the live test pets took an area and their team's row still read as nobody.
    expect(teamLine(teamOf([free], NOW), true)).toBe('1 person. You have an area now.');
    expect(teamLine(teamOf([out, free], NOW), true)).toBe('2 people. You and 1 other have an area now.');
    expect(teamLine(teamOf([out, { ...out, handle: 'h-2' }], NOW), true)).toBe('2 people. You and 2 others have an area now.');
    expect(teamShort(teamOf([], NOW))).toBe('Your team: nobody yet');
    expect(teamShort(teamOf([], NOW), true)).toBe('Your team: you have an area now');
    expect(teamShort(teamOf([free], NOW))).toBe('Your team: 1 person');
    expect(teamShort(teamOf([free, asked], NOW))).toBe('Your team: 2 people');
    expect(teamShort(teamOf([out, free], NOW))).toBe('Your team: 1 has an area now');
    expect(teamShort(teamOf([out, free], NOW), true)).toBe('Your team: 2 have an area now');
  });
});

describe('the talk', () => {
  const talk = [
    { id: 'm1', fromDesk: true, mine: true, from: 'Avery', to: 'Sarah', toHandle: 'h-sarah', text: 'Can you take the south side?', at: ago(30) },
    { id: 'm2', fromDesk: false, from: 'Sarah', fromHandle: 'h-sarah', text: 'On it after lunch.', at: ago(25) },
    { id: 'm3', fromDesk: false, from: 'Dana', fromHandle: 'h-dana', text: 'Gate on Oak St is locked.', at: ago(10) },
  ];

  test('is the newest first, each word with whose it is and who it was to', () => {
    const lines = talkLines(talk, NOW);
    expect(lines.map((l) => l.id)).toEqual(['m3', 'm2', 'm1']);
    expect(lines[0]).toMatchObject({ who: 'Dana', to: '', handle: 'h-dana', text: 'Gate on Oak St is locked.', when: '10 minutes ago', fromDesk: false });
    expect(lines[2]).toMatchObject({ who: 'You', to: 'Sarah', handle: 'h-sarah', fromDesk: true });
    expect(talkLines(null, NOW)).toEqual([]);
  });

  test('what the owner told everyone is in it as "You to everyone", in its place by time', () => {
    const lines = talkLines(talk, NOW, [{ id: 'u1', content: 'Max was seen by the creek.', createdAt: ago(15) }, { id: 'u2', content: '' }, null]);
    expect(lines.map((l) => l.id)).toEqual(['m3', 'update-u1', 'm2', 'm1']);
    expect(lines[1]).toMatchObject({ who: 'You', to: 'everyone', handle: null, text: 'Max was seen by the creek.', when: '15 minutes ago' });
  });

  test('a word from someone helping is unanswered until something is written to them after it', () => {
    expect(unanswered(talk).map((w) => w.name)).toEqual(['Dana', 'Sarah']);
    const answered = [...talk, { id: 'm4', fromDesk: true, mine: true, to: 'Dana', toHandle: 'h-dana', text: 'Thank you, leave it.', at: ago(5) }];
    expect(unanswered(answered).map((w) => w.name)).toEqual(['Sarah']);
    // A second word after the answer is waiting again.
    expect(unanswered([...answered, { id: 'm5', fromDesk: false, from: 'Dana', fromHandle: 'h-dana', text: 'Done.', at: ago(1) }]).map((w) => w.name)).toEqual(['Dana', 'Sarah']);
    expect(unanswered(null)).toEqual([]);
  });
});

describe('the plan', () => {
  test('is the plan\'s own order for the animal, each step with how it stands', () => {
    const steps = planSteps(wary, [task({ kind: 'FLYERS', place: 'Oak St and 3rd' }), task({ id: 't2', kind: 'POSTS', status: 'DONE', doneAt: ago(120) })], NOW);
    // A task of the person's own is a step only once it exists.
    expect(steps.map((s) => s.kind)).toEqual(['FLYERS', 'POSTS', 'CALLS', 'STATION', 'CAMERA', 'TRAP', 'SCENT', 'DOORS']);
    expect(steps.map((s) => s.state)).toEqual(['part', 'done', 'next', 'todo', 'todo', 'todo', 'todo', 'todo']);
    expect(steps[0].note).toBe('Oak St and 3rd. Set up 1 hour ago.');
    expect(steps[1].note).toBe('Done 2 hours ago.');
    expect(planLine(steps)).toBe('2 of 8 set up');
    expect(planSteps(wary, [task({ id: 't3', kind: 'OTHER' })], NOW).map((s) => s.kind)).toContain('OTHER');
  });

  test('a step not started says what the task is, in the plan\'s own sentence', () => {
    const steps = planSteps(wary, [], NOW);
    for (const step of steps) expect(step.note).toBe(taskOf(step.kind, 'Max').what);
    expect(steps[0].state).toBe('next');
    expect(planLine(steps)).toBe('0 of 8 set up');
    expect(planLine([])).toBe('');
  });

  test('a station, a camera or a trap says when it was last looked at, and when it is due a look', () => {
    const fresh = planSteps(wary, [task({ kind: 'STATION', place: 'Behind the shed', createdAt: ago(600), checkedAt: ago(90) })], NOW).find((s) => s.kind === 'STATION');
    expect(fresh.due).toBe(false);
    expect(fresh.note).toBe('Behind the shed. Set up 10 hours ago. Last looked at 1 hour ago.');
    const due = planSteps(wary, [task({ kind: 'TRAP', createdAt: ago(600), checkedAt: ago(5 * 60) })], NOW).find((s) => s.kind === 'TRAP');
    expect(due.due).toBe(true);
    expect(due.note).toBe('Due a look. Last looked at 5 hours ago.');
    const taken = planSteps(wary, [task({ kind: 'CAMERA', status: 'DONE', doneAt: ago(30) })], NOW).find((s) => s.kind === 'CAMERA');
    expect(taken.note).toBe('Taken down 30 minutes ago.');
  });

  test('is called by the animal it is for', () => {
    expect(planTitle({ animal: 'DOG_WARY' })).toBe('The plan for a wary dog');
    expect(planTitle({ animal: 'DOG_FRIENDLY' })).toBe('The plan for a friendly dog');
    expect(planTitle({ animal: 'CAT' })).toBe('The plan for a cat');
    expect(planTitle({ animal: 'OTHER' })).toBe('The plan');
    expect(planTitle(null)).toBe('The plan');
    // The names are the plan's own: a kind of search it does not have is not invented here.
    for (const pet of [{ species: 'DOG', temperament: 'FRIENDLY' }, { species: 'DOG', temperament: 'SCARED' }, { species: 'CAT' }]) expect(planTitle(planFor(pet))).toMatch(/^The plan for a /);
  });
});

describe('what Sarama would do next', () => {
  const all = { name: 'Max', areas: [south], kinds: wary, tasks: [], talk: [], now: NOW };

  test('the ground that needs someone comes first, and she names who has no area', () => {
    const tips = deskTips({ ...all, next: south, people: [out, free] });
    expect(tips[0]).toMatchObject({ key: 'ground-side-s', say: 'Nobody has the south side yet. Sarah has no area. I would ask Sarah.', short: 'Next I would ask Sarah to search the south side.' });
    expect(tips[0].acts).toEqual([{ do: 'ask', handle: 'h-sarah', name: 'Sarah', area: south }]);
    // With more than one person free there is the way to choose another.
    const two = deskTips({ ...all, next: south, people: [free, person({ handle: 'h-lee', name: 'Lee', joinedAt: ago(900) })] });
    expect(two[0].acts.map((a) => a.do)).toEqual(['ask', 'pick']);
  });

  test('a place the pet was seen is said as that, with how long ago', () => {
    const tips = deskTips({ ...all, next: seen, people: [free] });
    expect(tips[0].say).toBe('Max was seen 20 minutes ago and nobody has gone there yet. Sarah has no area. I would ask Sarah.');
    expect(tips[0].short).toBe('Next I would ask Sarah to go to the sighting.');
  });

  test('with nobody to ask she says to share the page, and promises nothing of it', () => {
    const none = deskTips({ ...all, next: south, people: [] });
    expect(none[0].say).toBe("Nobody has the south side yet. Nobody has joined Max's search on the site yet. I would share Max's page: people join from its link.");
    expect(none[0].acts).toEqual([{ do: 'share' }]);
    const busy = deskTips({ ...all, next: south, people: [out] });
    expect(busy[0].say).toBe("Nobody has the south side yet. Nobody on your team is free to ask. I would share Max's page: people join from its link.");
    expect(busy[0].short).toBe("Next I would share Max's page.");
  });

  test('an area somebody has, or was asked for, is not offered to a second person', () => {
    expect(deskTips({ ...all, next: { ...south, on: 1, status: 'IN_PROGRESS' }, people: [free] }).some((t) => t.key.startsWith('ground-'))).toBe(false);
    expect(deskTips({ ...all, next: { ...south, coming: 1 }, people: [free] }).some((t) => t.key.startsWith('ground-'))).toBe(false);
    // Before the team is read she does not guess who is on it.
    expect(deskTips({ ...all, next: south, people: null }).some((t) => t.key.startsWith('ground-'))).toBe(false);
  });

  test('then a word nobody has answered, a station due a look, and the plan\'s next step, in that order', () => {
    const talk = [{ id: 'm1', fromDesk: false, from: 'Dana', fromHandle: 'h-dana', text: 'Gate is locked.', at: ago(10) }];
    const tasks = [task({ id: 't7', kind: 'STATION', createdAt: ago(30 * 60), checkedAt: null })];
    const tips = deskTips({ ...all, next: south, people: [free], talk, tasks });
    expect(tips.map((t) => t.key)).toEqual(['ground-side-s', 'word-h-dana', 'due-t7', 'plan-FLYERS']);
    expect(tips[1]).toMatchObject({ say: 'Dana wrote to you 10 minutes ago. I would answer.', acts: [{ do: 'answer', handle: 'h-dana', name: 'Dana' }] });
    expect(tips[2].say).toBe(`The feeding station is due a look. It is looked at every ${CHECK_EVERY_HOURS.STATION} hours.`);
    expect(tips[2].acts).toEqual([{ do: 'checked', task: tasks[0] }]);
    expect(tips[3]).toMatchObject({ say: 'Next in the plan: flyers.', more: taskOf('FLYERS', 'Max').what, acts: [{ do: 'setup', kind: 'FLYERS' }] });
  });

  test('the next step is the plan\'s own for the animal: a cat\'s is the nearest doors', () => {
    const cat = kindsFor({ species: 'CAT', name: 'Whiskers' });
    const tips = deskTips({ name: 'Whiskers', kinds: cat, tasks: [], now: NOW });
    expect(tips.map((t) => t.key)).toEqual(['plan-DOORS']);
    expect(tips[0].more).toBe(taskOf('DOORS', 'Whiskers').what);
  });

  test('she never says nothing is waiting: with everything in hand she says how the map stands', () => {
    // Founder, 2026-11-13: to whoever runs the search she says the next step, "never 'nothing is waiting for you'".
    const done = wary.filter((k) => k.kind !== 'OTHER').map((k, i) => task({ id: `d${i}`, kind: k.kind, status: 'DONE', doneAt: ago(60) }));
    const areas = [{ ...south, status: 'IN_PROGRESS', on: 1 }, { ...south, id: 'z2', key: 'side-n', name: 'North side' }];
    const tips = deskTips({ name: 'Max', next: areas[0], areas, people: [out], kinds: wary, tasks: done, talk: [], now: NOW });
    expect(tips).toHaveLength(1);
    expect(tips[0]).toMatchObject({ key: 'goal', say: '1 of 2 areas were searched in the last 12 hours or are taken. A second look at an area still counts.', acts: [{ do: 'share' }] });
    // And before anything is read she says nothing, which is not the same as saying there is nothing.
    expect(deskTips({ name: 'Max', now: NOW })).toEqual([]);
  });

  test('she is calm, speaks as "I", hurries nobody and says no tactic works', () => {
    const talk = [{ id: 'm1', fromDesk: false, from: 'Dana', fromHandle: 'h-dana', text: 'Gate is locked.', at: ago(10) }];
    const tasks = [task({ id: 't7', kind: 'TRAP', createdAt: ago(30 * 60) })];
    const said = [
      ...deskTips({ ...all, next: south, people: [free], talk, tasks }),
      ...deskTips({ ...all, next: seen, people: [] }),
      ...deskTips({ ...all, next: south, people: [out] }),
      ...deskTips({ name: 'Max', areas: [south], now: NOW }),
    ].flatMap((t) => [t.say, t.short]);
    expect(said.length).toBeGreaterThan(8);
    for (const line of said) {
      expect(line).not.toMatch(/!|hurry|quick|fast|now!|asap|right away|urgent/i);
      expect(line).not.toMatch(/\bwill (find|work|bring)|works\b|best way|guarantee|always|sure to|proven/i);
      expect(line).not.toMatch(/nothing (is )?(waiting|to do)|all done|you're all set|great job|well done|congrat/i);
      expect(line).not.toMatch(/\bsafe\b|\u2014/);
    }
    expect(said.some((line) => /\bI would\b/.test(line))).toBe(true);
  });
});

describe('the pet was seen: that leads, with the way there', () => {
  // The emails and the text that say a pet was seen open the pet's page (founder, 2026-12-28: "Pet page links"), so
  // what the search screen gave an owner who came from one is here: where, when, and directions that also tell the
  // person who saw the pet that the owner is coming.
  const all = { name: 'Max', areas: [south], kinds: wary, tasks: [], talk: [], timeZone: 'America/Chicago', now: NOW };
  const sighting = (over = {}) => ({ id: 's1', at: ago(20), sentAt: ago(19), lat: 30.2701, lng: -97.7412, place: 'Elm St', ownerSeenAt: null, ownerGoingAt: null, etaMinutes: null, ...over });
  const HOUR = 60;

  test('it is news for an hour: after the pet was seen, after it was sent, or after the owner opened it', () => {
    expect(NEWS_MS).toBe(60 * 60 * 1000);
    expect(newsSighting([sighting()], NOW).id).toBe('s1');
    expect(newsSighting([sighting({ at: ago(59), sentAt: ago(59), ownerSeenAt: ago(59) })], NOW)).not.toBeNull();
    // Seen yesterday, sent ten minutes ago: it only just reached them.
    expect(newsSighting([sighting({ at: ago(26 * HOUR), sentAt: ago(10) })], NOW)).not.toBeNull();
    // Seen and sent in the night, opened forty minutes ago: still in front of them.
    expect(newsSighting([sighting({ at: ago(7 * HOUR), sentAt: ago(7 * HOUR), ownerSeenAt: ago(40) })], NOW)).not.toBeNull();
    // Opened more than an hour ago: it is on the map, and no longer leads.
    expect(newsSighting([sighting({ at: ago(7 * HOUR), sentAt: ago(7 * HOUR), ownerSeenAt: ago(61) })], NOW)).toBeNull();
  });

  test('one the owner never opened stays news for two days, and after that it is history', () => {
    expect(UNOPENED_NEWS_MS).toBe(48 * 60 * 60 * 1000);
    expect(newsSighting([sighting({ at: ago(30 * HOUR), sentAt: ago(30 * HOUR) })], NOW)).not.toBeNull();
    expect(newsSighting([sighting({ at: ago(49 * HOUR), sentAt: ago(49 * HOUR) })], NOW)).toBeNull();
  });

  test('it is the newest place the pet was seen, never an older one under it', () => {
    // The picture gives them newest first. A newest one that is history does not hand the lead to an older one.
    const old = sighting({ id: 's0', at: ago(50 * HOUR), sentAt: ago(50 * HOUR) });
    expect(newsSighting([sighting(), old], NOW).id).toBe('s1');
    expect(newsSighting([sighting({ at: ago(3 * HOUR), sentAt: ago(3 * HOUR), ownerSeenAt: ago(2 * HOUR) }), sighting({ id: 's0' })], NOW)).toBeNull();
    for (const none of [[], null, undefined, [{}], [null]]) expect(newsSighting(none, NOW)).toBeNull();
  });

  test('she says where and when, and the one thing to do is the way there', () => {
    const tips = deskTips({ ...all, next: south, people: [free], news: sighting(), advice: 'From the advice engine.' });
    expect(tips[0]).toEqual({
      key: 'seen-s1',
      pose: 'point',
      say: 'Max was seen near Elm St 20 minutes ago.',
      // A phone's line: the way there sits beside it, and the pet's own line above says when and where.
      short: 'Max was seen.',
      detail: '',
      advice: 'From the advice engine.',
      note: 'Directions also tells the person who saw Max that you are coming.',
      acts: [{ do: 'go', sighting: 's1', href: 'https://www.google.com/maps/dir/?api=1&destination=30.2701,-97.7412', told: false }],
    });
    expect(actLabel(tips[0].acts[0])).toBe('Directions');
    // Everything she would have said without it is still there, after it.
    expect(tips.slice(1).map((t) => t.key)).toEqual(deskTips({ ...all, next: south, people: [free] }).map((t) => t.key));
  });

  test('what came with the sighting is under her sentence, word for word', () => {
    // The page's own card for a recent sighting said it ("Seen by Jo."). For whoever runs the search her card is
    // that card, so it is not said in a second one above hers.
    expect(deskTips({ ...all, news: sighting({ note: 'Seen by Jo.' }) })[0].detail).toBe('Seen by Jo.');
    expect(deskTips({ ...all, news: sighting({ note: '  Limping, heading north.  ' }) })[0].detail).toBe('Limping, heading north.');
    for (const none of [undefined, null, '', 7, {}]) expect(deskTips({ ...all, news: sighting({ note: none }) })[0].detail).toBe('');
  });

  test('with no street to name, the map shows where', () => {
    expect(deskTips({ ...all, news: sighting({ place: null }) })[0].say).toBe('Max was seen 20 minutes ago.');
    expect(deskTips({ name: 'max', news: sighting({ place: '' }), now: NOW })[0].say).toBe('Max was seen 20 minutes ago.');
  });

  test('once they said they are going it says the person was told, and when, and the way there tells nobody twice', () => {
    const tip = deskTips({ ...all, news: sighting({ ownerSeenAt: ago(8), ownerGoingAt: ago(5) }) })[0];
    // 17:55 UTC is 11:55 in the search's own time zone.
    expect(tip.note).toBe('The person who saw Max was told you are coming, at 11:55 am.');
    expect(tip.acts).toEqual([{ do: 'go', sighting: 's1', href: 'https://www.google.com/maps/dir/?api=1&destination=30.2701,-97.7412', told: true }]);
    // What they did and when, never where they are (founder, 2026-12-26).
    expect(`${tip.say} ${tip.note}`).not.toMatch(/\bis (there|here|out|on the way)\b|\bon (their|your|the) way\b|\bminutes away\b|\barriv/i);
  });

  test('a sighting with no place on the map has no way there, so it is not said as one', () => {
    for (const lost of [{ lat: null, lng: null }, { lat: undefined }, { lng: 'x' }]) {
      const tips = deskTips({ ...all, next: south, people: [free], news: sighting(lost) });
      expect(tips.some((t) => t.key.startsWith('seen-'))).toBe(false);
    }
    expect(deskTips({ ...all, next: south, people: [free], news: null })[0].key).toBe('ground-side-s');
  });

  test('what to do near the pet is the advice engine\'s sentence, passed in: none is written here', () => {
    expect(deskTips({ ...all, news: sighting() })[0].advice).toBe('');
    const words = fs.readFileSync(path.join(__dirname, '..', '..', 'app/lib/searchDesk.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(words).toMatch(/advice: advice \|\| '',/);
    expect(words).not.toMatch(/\b(chase|call (his|her|their|its) name|approach|crouch|sit down|treats?|food|lure|bait)\b/i);
    // The place is the sighting's, read by the function that makes the link: nothing in this file holds a place.
    expect(words).not.toMatch(/\blat\b|\blng\b|latitude|longitude|geolocation/i);
  });

  test('she hurries nobody about it, promises nothing, and nothing cheers', () => {
    const said = [sighting(), sighting({ place: null }), sighting({ ownerGoingAt: ago(5) }), sighting({ at: ago(26 * HOUR), sentAt: ago(10) })]
      .map((s) => deskTips({ ...all, news: s })[0])
      .flatMap((t) => [t.say, t.short, t.note]);
    expect(said).toHaveLength(12);
    for (const line of said) {
      expect(line).not.toMatch(/!|hurry|quick|fast|asap|right away|right now|urgent|go now|before/i);
      expect(line).not.toMatch(/\bwill (find|work|bring|be)|works\b|best|guarantee|always|sure to|still there|good news|great/i);
      expect(line).not.toMatch(/\bsafe\b|\u2014/);
    }
  });
});

describe('what a button for one of those says', () => {
  test('each names what it does, and who to', () => {
    expect(actLabel({ do: 'go' })).toBe('Directions');
    expect(actLabel({ do: 'ask', name: 'Sarah' })).toBe('Ask Sarah');
    expect(actLabel({ do: 'pick' })).toBe('Ask someone else');
    expect(actLabel({ do: 'answer', name: 'Dana' })).toBe('Answer Dana');
    expect(actLabel({ do: 'checked' })).toBe('Looked at it now');
    expect(actLabel({ do: 'setup' })).toBe('Set it up');
    expect(actLabel({ do: 'share' })).toBe('Share the page');
    expect(actLabel({ do: 'unknown' })).toBe('');
    expect(actLabel(null)).toBe('');
  });

  test('once someone was asked the page says who and for what', () => {
    expect(askedWords('Mike', south)).toBe('You asked Mike to search the south side.');
    expect(askedWords('Mike', seen)).toBe('You asked Mike to go to the sighting.');
    expect(askedWords('Mike', null)).toBe('You asked Mike.');
  });
});
