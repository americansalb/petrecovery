/**
 * What a person is told to do on a search (app/lib/searchSteps.js).
 *
 * Founder, 2026-12-23: the owner is "told what to do ... based on their
 * actual data that they've inputted", rallies people "as fast as
 * possible" without "trying to delegate tasks here and there", and "the
 * people that they rally around them also need to know what to do".
 */
import { builtOn, goneWords, helperSteps, kindOfAdvice, lastSeenOf, ownerSteps, petLook, rallyMessage, staysOpen } from '@/app/lib/searchSteps';
import { FINDINGS, findingFor } from '@/app/lib/findings';
import { areaName, pickList } from '@/app/lib/searchRecord';
import { planFor } from '@/app/lib/searchPlan';

const NOW = new Date('2026-12-23T18:00:00Z').getTime();
const ago = (minutes) => new Date(NOW - minutes * 60000).toISOString();

const picture = (over = {}) => ({
  id: 'case-1',
  caseNumber: 'AUS-2026-0001',
  timeZone: 'America/Chicago',
  pet: { name: 'Max', species: 'DOG', breed: 'Golden Retriever', color: 'Golden', temperament: 'SCARED' },
  guide: {
    lure: 'Comes to a shaken food bag.',
    places: "Grandma's at 12 Oak St.",
    health: 'Needs insulin twice a day.',
    lookFor: 'Blue collar.',
    facts: ['Male, not neutered', 'Senior'],
    microchipped: true,
    howOut: 'Dashed out a door',
  },
  lastSeen: { lat: 30.27, lng: -97.74, at: ago(40 * 60), place: 'Zilker Park' },
  sightings: [],
  ...over,
});
const item = (lead, rest = 'More words.') => ({ lead, rest, full: `${lead} ${rest}` });
const plan = (over = {}) => ({
  plan: planFor({ species: 'DOG', temperament: 'SCARED', name: 'Max' }),
  kinds: [
    { kind: 'FLYERS', title: 'Flyers', doing: 'Put up flyers', what: 'Corners people pass.', where: 'Which corners or streets', gear: [{ type: 'print', label: 'Print the poster', href: 'https://cdn.example/poster.pdf' }] },
    { kind: 'POSTS', title: 'Posts', doing: 'Post in the local groups', what: 'Local groups.', where: 'Which groups', gear: [{ type: 'copy', label: 'Copy the words', text: 'LOST DOG' }] },
    { kind: 'CALLS', title: 'Calls', doing: 'Call the shelters and vets', what: 'Ask each one.', where: '', gear: [{ type: 'call', label: 'Call Austin Animal Center', href: 'tel:5129780500' }] },
    { kind: 'STATION', title: 'Feeding station', doing: 'Set up a feeding station', what: 'Food near a sighting.', where: 'Where it is', gear: [] },
    { kind: 'CAMERA', title: 'Camera', doing: 'Point a camera at the feeding station', what: 'A camera.', where: 'Where it is', gear: [] },
    { kind: 'TRAP', title: 'Trap', doing: 'Set a humane trap', what: 'A trap.', where: 'Where it is', gear: [] },
    { kind: 'OTHER', title: 'Something else', doing: 'Something else', what: '', where: '', gear: [] },
  ],
  tasks: [],
  advice: {
    source: 'ReunitePets advice: a dog, days 1 to 3',
    steps: [item('Expand your search radius to 2 miles in all directions.'), item('Contact your 3 nearest animal shelters by phone right now.')],
    more: [item('Create and distribute professional flyers.'), item('Stop and talk to every person you see walking.')],
    mistakes: [item("Don't chase")],
  },
  ...over,
});
const board = (over = {}) => ({
  focus: { kind: 'lost', lat: 30.27, lng: -97.74, at: ago(40 * 60), sightingId: null, moved: false },
  areas: [
    { id: 'a1', ring: 1, name: 'North side', status: 'UNSEARCHED', priority: 6, on: 0, searchCount: 0 },
    { id: 'a2', ring: 1, name: 'East side', status: 'SEARCHED', priority: 6, on: 0, searchCount: 1, searchedAt: ago(60) },
  ],
  ways: [
    { kind: 'FLYERS', title: 'Flyers', doing: 'Put up flyers', what: 'Corners people pass.', place: '', gear: [{ type: 'print', label: 'Print the poster', href: 'https://cdn.example/poster.pdf' }] },
    { kind: 'POSTS', title: 'Posts', doing: 'Post in the local groups', what: 'Local groups.', place: '', gear: [] },
    { kind: 'DOORS', title: 'Door to door', doing: 'Go door to door', what: 'Houses nearby.', place: 'Oak St', gear: [] },
  ],
  people: [],
  ...over,
});
const seen = (over = {}) => ({ id: 's1', at: ago(25), lat: 30.2648, lng: -97.7689, place: 'Barton Springs Pool', sure: 5, note: 'Drinking from the spillway.', ownerGoingAt: null, ...over });

describe('the words the steps are made of', () => {
  test('an item of the advice is matched to the task of the plan it names, so it comes with what the site made', () => {
    expect(kindOfAdvice(item('Contact your 3 nearest animal shelters by phone right now.'))).toBe('CALLS');
    expect(kindOfAdvice(item('Create and distribute professional flyers.'))).toBe('FLYERS');
    expect(kindOfAdvice(item('Post on Nextdoor and Facebook.'))).toBe('POSTS');
    expect(kindOfAdvice(item('Set up a feeding station with a trail camera.'))).toBe('STATION');
    expect(kindOfAdvice(item('Check security camera footage with neighbors.'))).not.toBe('CAMERA');
    expect(kindOfAdvice(item('Knock on every door on the block.'))).toBe('DOORS');
    expect(kindOfAdvice(item('Expand your search radius to 2 miles in all directions.'))).toBeNull();
  });

  test('how long the pet has been gone is said the way a person says it', () => {
    expect(goneWords(ago(5 * 60), NOW)).toBe('5 hours');
    expect(goneWords(ago(40 * 60), NOW)).toBe('1 day 16 hours');
    expect(goneWords(ago(4 * 24 * 60 + 120), NOW)).toBe('4 days');
  });

  test('what the steps are built on is the owner\'s own answers, and only the ones given', () => {
    expect(builtOn(picture(), NOW)).toEqual(['Golden Retriever', 'male, not neutered', 'senior', 'scared, will run or hide', 'dashed out a door', 'missing 1 day 16 hours']);
    expect(builtOn(picture({ guide: {}, pet: { name: 'Max', species: 'DOG' } }), NOW)).toEqual(['Dog', 'missing 1 day 16 hours']);
  });

  test('a colour that is already in the breed is not said twice', () => {
    expect(petLook({ color: 'Golden', breed: 'Golden Retriever' })).toBe('Golden Retriever');
    expect(petLook({ color: 'black', breed: 'Labrador' })).toBe('Black Labrador');
    expect(petLook({ color: 'Grey', species: 'CAT' })).toBe('Grey cat');
  });
});

describe('the owner is told what to do', () => {
  test('a fresh sighting comes first, with the witness\'s words and what the owner entered that bears on it', () => {
    const { steps } = ownerSteps({ picture: picture({ sightings: [seen()] }), plan: plan(), board: board(), now: NOW });
    expect(steps[0]).toMatchObject({ type: 'SIGHTING', title: 'Go to Barton Springs Pool', record: { going: 's1' } });
    expect(steps[0].why).toBe('Max was seen there 25 minutes ago. The person who saw it was sure.');
    expect(steps[0].body[0]).toContain('Drinking from the spillway.');
    expect(steps[0].from).toEqual(['Comes to a shaken food bag.', 'Needs insulin twice a day.']);
    expect(steps[0].gear[0]).toMatchObject({ type: 'link', label: 'Directions' });
  });

  test('a sighting the owner is already going to, or one more than a day old, is not the step to do now', () => {
    const going = ownerSteps({ picture: picture({ sightings: [seen({ ownerGoingAt: ago(5) })] }), plan: plan(), board: board(), now: NOW });
    expect(going.steps[0].type).not.toBe('SIGHTING');
    expect(going.done.some((s) => s.type === 'SIGHTING')).toBe(true);
    const old = ownerSteps({ picture: picture({ sightings: [seen({ at: ago(30 * 60) })] }), plan: plan(), board: board(), now: NOW });
    expect(old.steps.some((s) => s.type === 'SIGHTING')).toBe(false);
  });

  test('getting people looking is one message to send, and it says what they will be told to do', () => {
    const { steps } = ownerSteps({ picture: picture(), plan: plan(), board: board(), link: 'https://www.reunitepets.org/mission-control?mission=AUS-2026-0001', now: NOW });
    expect(steps[0]).toMatchObject({ type: 'RALLY', title: 'Get people looking', why: 'Nobody has joined yet.' });
    expect(steps[0].gear).toHaveLength(1);
    expect(steps[0].gear[0].text).toContain('https://www.reunitepets.org/mission-control?mission=AUS-2026-0001');
    expect(steps[0].body.join(' ')).toMatch(/You do not give out tasks/);
    expect(steps[0].body.join(' ')).toMatch(/check around their own home/);
  });

  test('no step hands a task or an area to a person', () => {
    const { steps } = ownerSteps({ picture: picture({ sightings: [seen()] }), plan: plan(), board: board(), now: NOW });
    for (const step of steps) {
      expect(Object.keys(step.record).sort().join()).toMatch(/^(going|check|kind|kind,note)$/);
      expect(JSON.stringify(step)).not.toMatch(/"(ask|claim|assign)/);
    }
  });

  test('the places the owner named are a step, in their own words', () => {
    const { steps } = ownerSteps({ picture: picture(), plan: plan(), board: board(), now: NOW });
    const places = steps.find((s) => s.id === 'places');
    expect(places).toMatchObject({ title: 'Check the places Max knows', from: ["Grandma's at 12 Oak St."] });
  });

  test('a step the advice names comes with what the site made for it, the finding behind it and the owner\'s facts', () => {
    const { steps } = ownerSteps({ picture: picture(), plan: plan(), board: board(), now: NOW });
    const calls = steps.find((s) => s.id === 'task:CALLS');
    expect(calls.title).toBe('Call the shelters and vets');
    expect(calls.body[0]).toMatch(/^Contact your 3 nearest animal shelters/);
    expect(calls.gear[0]).toMatchObject({ type: 'call' });
    expect(calls.from).toEqual(['Max is microchipped.', 'Needs insulin twice a day.']);
    expect(calls.finding).toMatchObject({ source: expect.stringMatching(/Lord/) });
    const flyers = steps.find((s) => s.id === 'task:FLYERS');
    expect(flyers.gear[0].label).toBe('Print the poster');
    expect(flyers.where).toBe('Which corners or streets');
  });

  test('an item of the advice that names no task is a step in the advice\'s own words', () => {
    const { steps } = ownerSteps({ picture: picture(), plan: plan(), board: board(), now: NOW });
    const radius = steps.find((s) => s.type === 'ADVICE');
    expect(radius.title).toBe('Expand your search radius to 2 miles in all directions.');
    expect(radius.record).toEqual({ kind: 'OTHER', note: 'Expand your search radius to 2 miles in all directions.' });
  });

  test('a feeding station is offered once there is a sighting, and a camera and a trap once there is a station', () => {
    const none = ownerSteps({ picture: picture(), plan: plan(), board: board(), now: NOW }).steps.map((s) => s.id);
    expect(none).not.toContain('task:STATION');
    const withSighting = ownerSteps({ picture: picture({ sightings: [seen({ at: ago(30 * 60) })] }), plan: plan(), board: board(), now: NOW }).steps.map((s) => s.id);
    expect(withSighting).toContain('task:STATION');
    expect(withSighting).not.toContain('task:TRAP');
    const station = { id: 't1', kind: 'STATION', status: 'OPEN', createdAt: ago(60), checkedAt: null, note: '', place: 'By the pool' };
    const withStation = ownerSteps({ picture: picture(), plan: plan({ tasks: [station] }), board: board(), now: NOW });
    expect(withStation.steps.map((s) => s.id)).toEqual(expect.arrayContaining(['task:CAMERA', 'task:TRAP']));
    expect(withStation.done.map((s) => s.id)).toContain('task:STATION');
  });

  test('a station that is due a look comes back as a step', () => {
    const station = { id: 't1', kind: 'STATION', status: 'OPEN', createdAt: ago(30 * 60), checkedAt: null, note: '', place: 'By the pool' };
    const { steps } = ownerSteps({ picture: picture(), plan: plan({ tasks: [station] }), board: board(), now: NOW });
    expect(steps[0]).toMatchObject({ type: 'CHECK', record: { check: 't1' } });
  });

  test('what is done leaves the list: a task of that kind, or the note of a step that is advice alone', () => {
    const tasks = [
      { id: 't1', kind: 'CALLS', status: 'DONE', createdAt: ago(50), note: '', place: '' },
      { id: 't2', kind: 'OTHER', status: 'DONE', createdAt: ago(20), note: 'Expand your search radius to 2 miles in all directions.', place: '' },
      { id: 't3', kind: 'OTHER', status: 'DONE', createdAt: ago(10), note: 'Sent the link to people', place: '' },
    ];
    const { steps, done } = ownerSteps({ picture: picture(), plan: plan({ tasks }), board: board(), now: NOW });
    expect(steps.map((s) => s.id)).not.toEqual(expect.arrayContaining(['task:CALLS', 'rally']));
    expect(steps.some((s) => s.type === 'ADVICE' && /Expand your search/.test(s.title))).toBe(false);
    expect(done.map((s) => s.id)).toEqual(['rally', 'advice:steps:0', 'task:CALLS']);
  });

  test('flyers, posts and door to door stay on the list so helpers see where; a station stays to be looked at', () => {
    expect(['FLYERS', 'POSTS', 'DOORS', 'STATION', 'CAMERA', 'TRAP'].every(staysOpen)).toBe(true);
    expect(['CALLS', 'SCENT', 'OTHER'].some(staysOpen)).toBe(false);
  });

  test('the message to send says who, where and when by the clock, and carries the link', () => {
    const text = rallyMessage(picture({ sightings: [seen()] }), 'https://www.reunitepets.org/mission-control?mission=AUS-2026-0001', NOW);
    expect(text).toMatch(/^Max is missing: Golden Retriever\. Last seen today at 11:35 am near Barton Springs Pool\. Blue collar\./);
    expect(text).toMatch(/mission-control\?mission=AUS-2026-0001$/);
    expect(text).not.toMatch(/ago/);
  });
});

describe('a person who comes to help is told what to do', () => {
  const friendly = planFor({ species: 'DOG', temperament: 'FRIENDLY', name: 'Max' });
  const wary = planFor({ species: 'DOG', temperament: 'SCARED', name: 'Max' });

  test('their own home first, then ground on foot for an animal people on foot help find', () => {
    const { steps } = helperSteps({ picture: picture(), board: board(), plan: friendly, now: NOW });
    expect(steps.map((s) => s.id)).toEqual(['own', 'ground', 'FLYERS', 'POSTS', 'DOORS']);
    expect(steps[0].body[0]).toMatch(/^First look around your own home/);
  });

  test('for a dog that runs from strangers, two other things come before people on foot, with the plan\'s own sentence', () => {
    const { steps } = helperSteps({ picture: picture(), board: board(), plan: wary, now: NOW });
    expect(steps.map((s) => s.id)).toEqual(['own', 'FLYERS', 'POSTS', 'ground', 'DOORS']);
    expect(steps.find((s) => s.id === 'ground').body).toEqual([wary.footNote]);
  });

  test('the ground step says where the pet was last seen and how much has been searched lately, and gives no area', () => {
    const moved = board({ focus: { kind: 'seen', lat: 30.2648, lng: -97.7689, at: ago(25), sightingId: 's1', moved: true } });
    const { steps } = helperSteps({ picture: picture({ sightings: [seen()] }), board: moved, plan: friendly, now: NOW });
    const ground = steps.find((s) => s.id === 'ground');
    expect(ground.why).toBe('Max was last seen 25 minutes ago near Barton Springs Pool, and the areas round that spot are listed first. 1 of 2 areas was searched in the last 12 hours or is being searched now.');
    expect(JSON.stringify(ground)).not.toMatch(/North side|East side/);
  });

  test('the other ways to help come with their files and the place the owner said, with nobody setting them up', () => {
    const { steps } = helperSteps({ picture: picture(), board: board(), plan: friendly, now: NOW });
    expect(steps.find((s) => s.id === 'FLYERS').gear[0].label).toBe('Print the poster');
    expect(steps.find((s) => s.id === 'DOORS').why).toBe('Where: Oak St');
  });

  test('what this person has done is marked, and a search with no ground has no ground step', () => {
    const { steps } = helperSteps({ picture: picture(), board: board({ areas: [] }), plan: friendly, did: { own: ago(5) }, now: NOW });
    expect(steps.find((s) => s.id === 'own').done).toBe(ago(5));
    expect(steps.some((s) => s.id === 'ground')).toBe(false);
  });
});

describe('where the pet was last seen', () => {
  test('is the sighting the search is centered on, or where it was lost', () => {
    expect(lastSeenOf(picture())).toMatchObject({ kind: 'lost', place: 'Zilker Park' });
    const moved = board({ focus: { kind: 'seen', lat: 30.2648, lng: -97.7689, at: ago(25), sightingId: 's1', moved: true } });
    expect(lastSeenOf(picture({ sightings: [seen()] }), moved)).toMatchObject({ kind: 'seen', id: 's1', lat: 30.2648, place: 'Barton Springs Pool' });
  });
});

describe('the list of areas a helper picks from', () => {
  const areas = [
    { id: 'old', ring: 1, name: 'North side', status: 'UNSEARCHED', priority: 5, on: 0, searchCount: 0, earlier: true },
    { id: 'seen', ring: 3, name: 'Where Max was seen', status: 'IN_PROGRESS', priority: 10, on: 1, full: true, searchCount: 0, sightingAt: ago(25) },
    { id: 'new', ring: 1, name: 'North side', status: 'UNSEARCHED', priority: 9, on: 0, searchCount: 0, earlier: false },
  ];

  test('lists every area, the ground round where the pet was last seen first, and picks none', () => {
    const list = pickList(areas);
    expect(list.now.map((a) => a.id)).toEqual(['new', 'seen']);
    expect(list.earlier.map((a) => a.id)).toEqual(['old']);
    expect(Object.keys(list).sort()).toEqual(['earlier', 'now']);
  });

  test('the circle round a sighting is named with how long ago the sighting was', () => {
    expect(areaName(areas[1], NOW)).toBe('Where Max was seen 25 min ago');
    expect(areaName(areas[0], NOW)).toBe('North side');
  });
});

describe('published findings', () => {
  test('each is a sentence of what a study counted, with its source and a link to it', () => {
    for (const finding of Object.values(FINDINGS)) {
      expect(finding.text.length).toBeGreaterThan(40);
      expect(finding.source).toMatch(/\b(19|20)\d\d\b/);
      expect(finding.href).toMatch(/^https:\/\/(pmc\.ncbi\.nlm\.nih\.gov|pubmed\.ncbi\.nlm\.nih\.gov|www\.frontiersin\.org|doi\.org)\//);
    }
  });

  test('none is a claim about this pet or a promise that a tactic works', () => {
    for (const finding of Object.values(FINDINGS)) {
      for (const words of [finding.text, finding.counted]) {
        expect(words).not.toMatch(/\byour (pet|dog|cat)\b|\bwill (find|come|return)\b|\bworks\b|\bchance of finding (your|this)\b/i);
      }
    }
  });

  test('the count a screen sets large is a count the sentence itself gives, and what was counted reads on from it', () => {
    for (const finding of Object.values(FINDINGS)) {
      // "49 of 101" is in the sentence as "49 of the 101"; "70%" and "3 in 4" as written.
      for (const number of finding.figure.match(/\d[\d,]*%?/g)) expect(finding.text).toContain(number);
      // Every number said beside the count is in the sentence too: nothing is added to what the study counted.
      for (const number of finding.counted.match(/\d[\d,]*%?/g) || []) expect(finding.text).toContain(number);
      // It starts in lower case, so the count and the words are one sentence, and ends as one.
      expect(finding.counted).toMatch(/^[a-z].*\.$/);
    }
  });

  test('a step gets the finding for its species, or none', () => {
    expect(findingFor('DOG', 'CALLS')).toBe(FINDINGS.DOG_AGENCY);
    expect(findingFor('CAT', 'SEARCH')).toBe(FINDINGS.CAT_SEARCH);
    expect(findingFor('RABBIT', 'SEARCH')).toBeNull();
    expect(findingFor('DOG', 'TRAP')).toBeNull();
  });
});

describe('flyers and homes marked on the map', () => {
  const box = (id, name, lat) => ({ id, name, ring: 1, status: 'UNSEARCHED', on: 0, searchCount: 0, outline: [[lat, 0], [lat, 1], [lat + 1, 1], [lat + 1, 0], [lat, 0]] });
  const areas = [box('n', 'North side', 2), box('s', 'South side', 0)];
  const pin = (kind, lat, minutes = 60) => ({ id: `${kind}${lat}`, kind, lat: lat + 0.5, lng: 0.5, at: ago(minutes) });
  const steps = (pins) => ownerSteps({ picture: picture(), plan: plan(), board: board({ areas, pins }), now: NOW });

  test('while a side has no flyer, the owner is told which one, and the step stays open even if it was once put down as done', () => {
    const pins = [pin('FLYERS', 2)];
    const { steps: todo, done } = steps(pins);
    const step = todo.find((s) => s.kind === 'FLYERS');
    expect(step).toMatchObject({ title: 'Put flyers on the south side', why: '1 flyer is up, and none on the south side.' });
    expect(done.some((s) => s.kind === 'FLYERS')).toBe(false);
    const again = ownerSteps({ picture: picture(), plan: plan({ tasks: [{ id: 't1', kind: 'FLYERS', status: 'OPEN', note: '', place: '', createdAt: ago(300) }] }), board: board({ areas, pins }), now: NOW });
    expect(again.steps.some((s) => s.kind === 'FLYERS')).toBe(true);
  });

  test('once every side has one the step is done, whoever put them up', () => {
    const { steps: todo, done } = steps([pin('FLYERS', 2), pin('FLYERS', 0)]);
    expect(todo.some((s) => s.kind === 'FLYERS')).toBe(false);
    expect(done.some((s) => s.kind === 'FLYERS')).toBe(true);
  });

  test('with none marked the step is the plan\'s own', () => {
    expect(steps([]).steps.find((s) => s.kind === 'FLYERS').title).toBe('Put up flyers');
  });

  test('a helper is told the same side, and how many homes were asked', () => {
    const { steps: todo } = helperSteps({ picture: picture(), plan: planFor({ species: 'DOG', temperament: 'SCARED', name: 'Max' }), board: board({ areas, pins: [pin('FLYERS', 2), pin('DOORS', 2), pin('DOORS', 0)] }), now: NOW });
    expect(todo.find((s) => s.id === 'FLYERS').title).toBe('Put flyers on the south side');
    expect(todo.find((s) => s.id === 'DOORS')).toMatchObject({ title: 'Go door to door', why: '2 homes have been asked so far.' });
  });
});
