/** @jest-environment jsdom */
/**
 * One page: whoever runs a search runs it from the pet's own page.
 *
 * Founder, 2026-12-27, having tapped a pet on his Rescue Force's page and
 * then "Open Tiffany's search": "it takes me to another page. I feel like I
 * mentioned this multiple times that I don't want to have to go to another
 * page. I should be able to do everything I need to from this as a rescuer,
 * from this page." The site knows him as the owner of the live test pets,
 * and until this was built the search on a pet's page was switched off for
 * its owner. Of the page then drawn for someone whose pet is lost: "I want
 * to know if I'm able to communicate with other people that are in the
 * search actively right now. I want to know who is my total search team,
 * who is active right now, how I can delegate tasks", and: "Where can they
 * see all of the tasks that may be necessary? Where can they get
 * suggestions on what to do next? And where can they see their AI companion
 * that helps them through every step?" He picked the drawing on 2026-12-28
 * with "Build one page" (the canvas "Rescue Force page redesign", "one
 * page. Nothing opens another screen").
 *
 * What is held here:
 *
 *  - the owner is someone who can search, known by what the server says of
 *    them and never by anything typed;
 *  - their main action is the slide everyone has, and beside it are Sarama
 *    with the one thing she would do next, the plan, and their team;
 *  - one thing in front and the rest folded, never taken away ("a
 *    cluttered design is a poor design", "I don't want to necessarily
 *    remove features");
 *  - nobody is said to be anywhere, and no person is put on the map;
 *  - a visitor's page asks the server for none of it;
 *  - the search screen is still there for what this page does not do yet,
 *    as one quiet link.
 *
 * The sentences themselves are held by __tests__/lib/search-desk.test.js,
 * the slide by __tests__/force-today.test.js and __tests__/area-search.test.js,
 * the phone's sheet by __tests__/pet-page-phone.test.js.
 */
import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen, fireEvent, within, waitFor, act } from '@testing-library/react';

jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, className }) => <a href={href} className={className}>{children}</a> }));
jest.mock('@/app/components/AskSarama', () => ({ __esModule: true, default: ({ name, inside }) => <p data-inside={String(Boolean(inside))}>Ask Sarama about {name}</p> }));

import OwnerDesk from '@/app/cases/[caseNumber]/components/OwnerDesk';
import { RING } from '@/app/lib/searchCircle';
import { planFor, taskOf } from '@/app/lib/searchPlan';
import { SARAMA_POSES } from '@/app/mission-control/lib/saramaArt';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
/** A source file without its comments: what runs and what is drawn. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const PET = 'app/cases/[caseNumber]';
const page = read(`${PET}/CasePageClient.js`);
const deskSource = read(`${PET}/components/OwnerDesk.js`);
const hook = read(`${PET}/components/useSearchDesk.js`);
const words = read('app/lib/searchDesk.js');

const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
const south = { id: 'z1', key: 'side-s', ring: RING.SIDE, name: 'South side', status: 'UNSEARCHED', on: 0, coming: 0, searchCount: 0 };
const person = (over = {}) => ({ handle: 'h-sarah', name: 'Sarah', kind: 'member', joinedAt: ago(300), state: 'free', on: null, since: null, asked: null, walked: 0, lastWalkedAt: null, lastOn: null, stopped: null, late: null, ...over });
const dana = () => person({ handle: 'h-dana', name: 'Dana', state: 'walking', on: { unit: 'area', id: 'z2', title: 'North side' }, since: ago(12) });

const pet = { species: 'DOG', temperament: 'SCARED', name: 'Max' };
const thePlan = planFor(pet);
const kinds = thePlan.order.map((kind) => ({ ...taskOf(kind, 'Max'), gear: kind === 'FLYERS' ? [{ type: 'print', label: 'Print the poster, 11 by 17', href: '/kit/poster.pdf' }] : [] }));

const ok = () => jest.fn(async () => ({ ok: true }));
const aDesk = (over = {}) => ({ on: true, plan: { plan: thePlan, kinds, tasks: [] }, talk: [], busy: '', problem: '', clear: jest.fn(), ask: ok(), unask: ok(), write: ok(), tell: ok(), setUp: ok(), keep: ok(), ...over });
const aFlow = (over = {}) => ({ people: [dana(), person()], next: south, areas: [south], held: null, ...over });
const show = (over = {}) => {
  const desk = over.desk || aDesk();
  const onShare = jest.fn();
  const view = render(<OwnerDesk desk={desk} flow={over.flow || aFlow()} name="Max" caseNumber="AUS-2026-0001" onShare={onShare} updates={over.updates || null} narrow={Boolean(over.narrow)} talk={Boolean(over.talk)} />);
  return { desk, onShare, ...view };
};

beforeAll(() => {
  // jsdom has no layout: the page brings the team's card to where the person is looking, and here there is nowhere to bring it.
  Element.prototype.scrollIntoView = jest.fn();
});

describe('the owner is someone who can search, from this page', () => {
  test('the page no longer leaves them out of its search', () => {
    // Until 2026-12-28 this line ended "&& !c.viewerIsOwner": the owner was given a link to another screen. The rule
    // is now app/lib/searchHome.js's, which the links sent about a search ask too, and it names no owner.
    expect(page).toMatch(/const canSearch = ready && runsOnPetPage\(c\);/);
    expect(read('app/lib/searchHome.js')).not.toMatch(/viewerIsOwner|isOwner|reporterId/);
    expect(page).toMatch(/const ownSearch = canSearch && c\.viewerIsOwner === true;/);
    // Their search is read as their page opens: this is where they run it, as the search screen was.
    expect(page).toMatch(/started: ownSearch \|\| groundStarted,/);
  });

  test('who they are is what the server says of the reader: their account, or the owner\'s key, never anything typed', () => {
    expect(read('app/api/public/missions/[caseNumber]/route.js')).toMatch(/const viewerIsOwner = Boolean\(viewerId && viewerId === missionData\.reporterId\) \|\| holdsOwnerKey\(request, missionData\);/);
    // Nothing on the owner's part of the page takes an address, a key or a link from a field.
    for (const source of [deskSource, hook]) expect(code(source)).not.toMatch(/type="email"|ownerKey|owner_key|\btoken\b|[?&]k=|[?&]t=/);
    // And the routes it calls decide for themselves who is asking: switching this on proves nothing to them.
    expect(hook).toMatch(/Every one of them decides for itself who is asking \(app\/lib\/searcher\.js\)/);
  });

  test('their main action is the slide everyone has, and "Open the search" is left for a report this page cannot search', () => {
    const computer = page.slice(page.indexOf('--- Computers ---'));
    expect(computer).toMatch(/if \(ownSearch\) \{[\s\S]{0,400}<AreaButton flow=\{flow\} name=\{name\} fallbackHref=\{missionHref\} \/>\s*\{stepCard\(true\)\}\s*\{plainPage && ownerLinks\(true\)\}/);
    expect(computer).toMatch(/\} else if \(open && isOwner\) \{[\s\S]{0,400}<Lit href=\{missionHref\}>/);
    expect(page.match(/<Lit href=\{missionHref\}>/g)).toHaveLength(1);
    // The steps of taking an area are the ones everyone has, in the same card (area-search.test.js).
    expect(page).toMatch(/own=\{isOwner\}/);
  });

  test('beside it: Sarama, the plan and the team, then everything else one line each', () => {
    // A recent sighting is the first thing her card says (below), so its own card above hers is there only until
    // the search's picture is read.
    expect(page).toMatch(/right: ownSearch \? \([\s\S]{0,700}\{hot && deskNews\?\.id !== hot\.id && <HotSighting s=\{hot\} \/>\}\s*\{ownerDesk\(false\)\}\s*\{ownerFolds\}\s*\{deskLink\}/);
    expect(page).toMatch(/const ownerDesk = \(isNarrow\) => <OwnerDesk desk=\{desk\} flow=\{flow\} name=\{name\} caseNumber=\{caseRefNumber\} onShare=\{share\} updates=\{updates\} narrow=\{isNarrow\} talk=\{talk\} \/>;/);
    // Share, the flyers and the day the pet is home are quiet links by the slide.
    const links = page.slice(page.indexOf('const ownerLinks = (dark) => {'), page.indexOf('const alertedCount'));
    expect(links).toMatch(/onClick=\{share\}/);
    expect(links).toMatch(/href="#share-kit"/);
    expect(links).toMatch(/onClick=\{\(\) => setSheet\('home'\)\}/);
  });

  test('no yellow fill is on their page: not the slide, not what Sarama offers, not what is chosen under "Your report"', () => {
    // Founder, 2026-12-27, on the live page: "now the clip art yellow thing is back. I don't know why you keep
    // using this clip art yellow design. Adding a little highlight thing doesn't fix it".
    expect(code(deskSource).match(/bg-flash-\d+/g)).toEqual(['bg-flash-400']);
    // (That one is the pip of the plan's next step, five pixels high.)
    expect(deskSource).toMatch(/const PIP = \{ done: 'bg-emerald-600', part: 'bg-emerald-300', next: 'bg-flash-400', todo: 'bg-midnight-200' \};/);
    const panel = read(`${PET}/components/OwnerPanel.js`);
    expect(panel).toMatch(/const CHOSEN = \{ bare: 'border-white bg-white text-midnight-900', old: /);
    expect(panel).toMatch(/className=\{`\$\{CHIP\} \$\{on \? CHOSEN\[bare \? 'bare' : 'old'\] : /);
    expect(panel).toMatch(/<button type="submit" disabled=\{phoneBusy\} className=\{SAVE\[bare \? 'bare' : 'old'\]\}>/);
    expect(panel.slice(panel.indexOf('const SAVE = {'), panel.indexOf('};', panel.indexOf('const SAVE = {'))).split('\n')[1]).not.toMatch(/flash/);
    // The quiet links by the slide and the line to the search screen are outlines.
    for (const name of ['QUIET', 'QUIET_LIGHT']) {
      const lines = page.split('\n');
      const at = lines.findIndex((l) => l.startsWith(`const ${name} =`));
      expect(`${lines[at]} ${lines[at + 1]}`).not.toMatch(/bg-flash/);
    }
  });

  test('a change in "Your report" reads the pet again in place: the line stays open under the hand that changed it', () => {
    // Loading the page afresh (setAttempt) puts its skeleton up, which shuts every line that was open.
    const at = page.indexOf('const ownerPanelProps = {');
    const props = page.slice(at, page.indexOf('};', at));
    expect(props).toMatch(/onChanged: \(\) => \{\s*refreshPet\(\);\s*loadRoom\(\);\s*\},/);
    expect(props).not.toMatch(/setAttempt/);
    // refreshPet keeps the page as it is while the pet is read.
    const refresh = page.slice(page.indexOf('const refreshPet = useCallback('), page.indexOf('const loadRoom = useCallback('));
    expect(refresh).toMatch(/setGot\(\(g\) => \(g\.ref === caseNumber \? \{ ref: caseNumber, c: data \} : g\)\);/);
    expect(refresh).not.toMatch(/setState\(/);
  });

  test('the owner sends no sighting of their own pet from here, and nothing cheers on their page', () => {
    expect(page).toMatch(/const canSee = canSearch && !ownSearch;/);
    expect(page).toMatch(/trail=\{isOwner \? null : flow\.trail\}/);
    expect(code(deskSource)).not.toMatch(/trail|pawsLeft|paw prints|confetti|celebrat|Well done|Great job|Thank you/i);
  });
});

describe('what the page asks the server for', () => {
  test('nothing of the desk for anyone but the person running the search', () => {
    expect(page).toMatch(/const desk = useSearchDesk\(\{ caseId: ownSearch \? c\.id : null, caseNumber: ownSearch \? c\.missionNumber \|\| caseNumber : '', on: ownSearch, reloadBoard: reloadFlow, onTold: refreshPet \}\);/);
    expect(hook).toMatch(/const live = on && caseId && caseNumber;/);
    expect(hook).toMatch(/if \(!live\) return undefined;\s*readPlan\(\);\s*readTalk\(\);/);
    expect(hook).toMatch(/plan: mine \? got\.plan : null,\s*talk: mine \? got\.talk : null,/);
  });

  test('it reads only while the page is in front of someone, and no faster than the search screen does', () => {
    expect(hook).toMatch(/const READ_EVERY_MS = 30000;/);
    expect(hook).toMatch(/const PLAN_EVERY_MS = 120000;/);
    expect(hook).toMatch(/const seen = \(\) => document\.visibilityState === 'visible';/);
    expect(hook).toMatch(/if \(!seen\(\)\) return;\s*readTalk\(\);\s*board\.current\?\.\(\);/);
    expect(hook).toMatch(/clearInterval\(often\);\s*clearInterval\(seldom\);/);
  });

  test('these are the search\'s own routes, so what is done here is done on the search screen too', () => {
    expect(hook).toMatch(/json\('PATCH', \{ unit: 'area', id: area\.id, action: 'ask', person: handle, note \}\)/);
    expect(hook).toMatch(/json\('PATCH', \{ unit: 'area', action: 'unask', person: handle \}\)/);
    expect(hook).toMatch(/call\(`\$\{url\}\/message`, json\('POST', \{ text, to: handle \}\)\)/);
    expect(hook).toMatch(/call\(`\/api\/missions\/\$\{encodeURIComponent\(caseId\)\}\/notes`, json\('POST', \{ content: text \}\)\)/);
    expect(hook).toMatch(/call\(`\$\{url\}\/plan`, json\('POST', \{ kind, place, note \}\)\)/);
    expect(hook).toMatch(/call\(`\$\{url\}\/plan`, json\('PATCH', \{ id, action \}\)\)/);
    // A person is known to the page by the search's handle for them, never by an id.
    expect(code(hook)).not.toMatch(/searcherId|userId|personId|volunteerId/);
    // No new route was made for any of it.
    expect(fs.existsSync(path.join(__dirname, '..', 'app', 'api', 'mission', '[missionId]', 'desk'))).toBe(false);
  });

  test('an ask the search refuses is said in this page\'s words, which say what the site knows', () => {
    const refused = hook.slice(hook.indexOf('const ASK_WORDS = {'), hook.indexOf('};', hook.indexOf('const ASK_WORDS = {')));
    expect(refused).toContain("ON_IT: 'They already have that area.'");
    expect(refused).toContain("SOMEONE_ON_IT: 'Someone has that area now.'");
    expect(refused).not.toMatch(/is searching|is there|is out|walking/i);
    expect(hook).toMatch(/return res\.error \? \{ error: ASK_WORDS\[res\.code\] \|\| res\.error \} : res;/);
  });
});

describe('the search screen', () => {
  test('is one quiet link under everything, for what this page does not do yet', () => {
    const link = page.slice(page.indexOf('const deskLink = ownSearch ? ('), page.indexOf('const ownerDesk = (isNarrow)'));
    expect(link).toMatch(/<a href=\{missionHref\} className="flex min-h-\[52px\] shrink-0 items-center gap-3 rounded-2xl bg-white px-4 py-2 ring-1 ring-midnight-200">/);
    expect(link).toContain('The search screen');
    expect(link).toContain('Put an area first, widen the search, see the photo from above');
    expect(link).not.toMatch(/<Lit|<Slide|rf-beam|flash/);
    // On a phone it is the last thing in the sheet.
    const phone = page.slice(page.indexOf('if (narrow) {'), page.indexOf('--- Computers ---'));
    expect(phone).toMatch(/\{deskLink\}/);
  });

  test('lends this page nothing, and its older words for people are not said here', () => {
    // Until 2026-12-29 the page borrowed that screen's drawing of Sarama. He said of it: "Sarama is not same
    // as logo seems like another dog". She is the logo's own picture here now (app/components/SaramaFace.js).
    const from = (source) => [...source.matchAll(/from '(@\/app\/mission-control\/[^']+)'/g)].map((m) => m[1]);
    expect(from(deskSource)).toEqual([]);
    expect(from(hook)).toEqual([]);
    expect(from(words)).toEqual([]);
    // That screen's older words for the people on a search are its own, and are not said here.
    for (const source of [deskSource, hook, words]) expect(code(source)).not.toMatch(/is walking|out looking|out walking|is searching it|Nobody is out/i);
  });
});

describe('Sarama, the plan and the team, on a computer', () => {
  test('Sarama says the one thing she would do next, with the button that does it', async () => {
    const { desk } = show();
    const sarama = screen.getByRole('region', { name: 'Sarama' });
    expect(within(sarama).getByText('What I would do next')).toBeTruthy();
    expect(within(sarama).getByText('Nobody has the south side yet. Sarah has no area. I would ask Sarah.')).toBeTruthy();
    // The box to ask her is in her own card, where the canvas drew it.
    expect(within(sarama).getByText('Ask Sarama about Max').getAttribute('data-inside')).toBe('true');
    fireEvent.click(within(sarama).getByRole('button', { name: 'Ask Sarah' }));
    await waitFor(() => expect(desk.ask).toHaveBeenCalledWith('h-sarah', south));
    // The page says it went, where the team is.
    expect(await screen.findByText('You asked Sarah to search the south side.')).toBeTruthy();
  });

  test('she has more than one thing, a step at a time, and never greets', () => {
    show({ desk: aDesk({ talk: [{ id: 'm1', fromDesk: false, from: 'Dana', fromHandle: 'h-dana', text: 'Gate on Oak St is locked.', at: ago(10) }] }) });
    const sarama = screen.getByRole('region', { name: 'Sarama' });
    expect(within(sarama).getByRole('button', { name: 'The next thing Sarama would do' }).textContent).toBe('1 of 3');
    fireEvent.click(within(sarama).getByRole('button', { name: 'The next thing Sarama would do' }));
    expect(within(sarama).getByText('Dana wrote to you 10 minutes ago. I would answer.')).toBeTruthy();
    fireEvent.click(within(sarama).getByRole('button', { name: 'The next thing Sarama would do' }));
    expect(within(sarama).getByText('Next in the plan: flyers.')).toBeTruthy();
    // A step of the plan comes with the plan's own sentence for it.
    expect(within(sarama).getByText(taskOf('FLYERS', 'Max').what)).toBeTruthy();
    expect(sarama.textContent).not.toMatch(/\b(Hi|Hello|Hey|Welcome)\b|!/);
  });

  test('"I would answer" opens the box to write to that person', () => {
    show({ desk: aDesk({ talk: [{ id: 'm1', fromDesk: false, from: 'Dana', fromHandle: 'h-dana', text: 'Gate on Oak St is locked.', at: ago(10) }] }), flow: aFlow({ next: { ...south, on: 1, status: 'IN_PROGRESS' } }) });
    fireEvent.click(screen.getByRole('button', { name: 'Answer Dana' }));
    expect(screen.getByRole('textbox', { name: 'Write to Dana' })).toBeTruthy();
  });

  test('the plan is one line, which opens to every task in the plan\'s order with what the site made for it', async () => {
    const { desk } = show();
    const plan = screen.getByRole('region', { name: 'The plan' });
    const line = within(plan).getByRole('button', { name: /The plan for a wary dog/ });
    expect(line.getAttribute('aria-expanded')).toBe('false');
    expect(line.textContent).toContain('0 of 8 set up');
    expect(within(plan).queryByText('Feeding station')).toBeNull();
    fireEvent.click(line);
    // What kind of search this is, and what that means for people on foot: the plan's own two sentences.
    expect(within(plan).getByText(thePlan.about)).toBeTruthy();
    expect(within(plan).getByText(thePlan.footNote)).toBeTruthy();
    const titles = within(plan).getAllByRole('listitem').map((li) => li.querySelector('button span span').textContent);
    expect(titles).toEqual(['Flyers', 'Posts online', 'Shelters and vets', 'Feeding station', 'Camera on the station', 'Humane trap', 'Scent of home', 'Door to door']);
    // A step opens to what it is, the files the site already made, and the way to put it on the list.
    fireEvent.click(within(plan).getByRole('button', { name: /^Flyers/ }));
    expect(within(plan).getByText(taskOf('FLYERS', 'Max').what)).toBeTruthy();
    expect(within(plan).getByRole('link', { name: 'Print the poster, 11 by 17' }).getAttribute('href')).toBe('/kit/poster.pdf');
    fireEvent.click(within(plan).getByRole('button', { name: 'Put it on the list and ask helpers' }));
    // The place is asked in the task's own words.
    fireEvent.change(within(plan).getByRole('textbox', { name: 'Which corners or streets' }), { target: { value: 'Oak St and 3rd' } });
    fireEvent.click(within(plan).getByRole('button', { name: 'Put it on the list' }));
    await waitFor(() => expect(desk.setUp).toHaveBeenCalledWith('FLYERS', { place: 'Oak St and 3rd', note: '' }));
  });

  test('a task with no place is not asked for one, and a station on the list can be said to be looked at', async () => {
    const station = { id: 't7', kind: 'STATION', status: 'OPEN', place: 'Behind the shed', note: '', createdAt: ago(600), checkedAt: ago(90) };
    const { desk } = show({ desk: aDesk({ plan: { plan: thePlan, kinds, tasks: [station] } }) });
    const plan = screen.getByRole('region', { name: 'The plan' });
    fireEvent.click(within(plan).getByRole('button', { name: /The plan for a wary dog/ }));
    fireEvent.click(within(plan).getByRole('button', { name: /^Shelters and vets/ }));
    fireEvent.click(within(plan).getByRole('button', { name: 'Put it on the list' }));
    expect(within(plan).queryByRole('textbox', { name: /Where|Which/ })).toBeNull();
    expect(within(plan).getByRole('textbox', { name: 'A note' })).toBeTruthy();
    fireEvent.click(within(plan).getByRole('button', { name: /^Feeding station/ }));
    expect(within(plan).getByText('Behind the shed')).toBeTruthy();
    fireEvent.click(within(plan).getByRole('button', { name: 'Looked at it now' }));
    await waitFor(() => expect(desk.keep).toHaveBeenCalledWith('t7', 'checked'));
  });

  test('the team: who has an area now and when they took it, with everyone else one tap under', async () => {
    const { desk } = show();
    const team = screen.getByRole('region', { name: 'Your team' });
    expect(within(team).getByText('2 people. 1 has an area now.')).toBeTruthy();
    expect(within(team).getByText('Have an area now')).toBeTruthy();
    expect(within(team).getByText('Dana')).toBeTruthy();
    expect(within(team).getByText('Took the north side 12 minutes ago')).toBeTruthy();
    expect(within(team).queryByText('Sarah')).toBeNull();
    fireEvent.click(within(team).getByRole('button', { name: /1 more with no area now/ }));
    expect(within(team).getByText('Joined 5 hours ago. No area yet')).toBeTruthy();
    // Someone with no area can be asked for the one that needs someone, by name.
    fireEvent.click(within(team).getByRole('button', { name: 'Ask Sarah to search South side' }));
    await waitFor(() => expect(desk.ask).toHaveBeenCalledWith('h-sarah', south));
    // Nobody who has an area is asked for another.
    expect(within(team).queryByRole('button', { name: /Ask Dana/ })).toBeNull();
  });

  test('an ask can be taken back while it keeps the area', async () => {
    const mike = person({ handle: 'h-mike', name: 'Mike', state: 'asked', asked: { id: 'z1', title: 'South side', at: ago(4), seenAt: null, holds: true } });
    const { desk } = show({ flow: aFlow({ people: [dana(), mike], next: { ...south, coming: 1 } }) });
    const team = screen.getByRole('region', { name: 'Your team' });
    expect(within(team).getByText('Asked')).toBeTruthy();
    expect(within(team).getByText('Asked for the south side 4 minutes ago. Has not seen the ask yet')).toBeTruthy();
    fireEvent.click(within(team).getByRole('button', { name: 'Take back the ask to Mike' }));
    await waitFor(() => expect(desk.unask).toHaveBeenCalledWith('h-mike'));
  });

  test('a word to one person and a word to everyone are two things, and each says who is shown it', async () => {
    const { desk } = show({ updates: [{ id: 'u1', content: 'Max was seen by the creek.', createdAt: ago(15) }] });
    const team = screen.getByRole('region', { name: 'Your team' });
    // What they told everyone is in the talk, so they see that it went.
    expect(within(team).getByText('You to everyone:')).toBeTruthy();
    expect(within(team).getByText('Max was seen by the creek.')).toBeTruthy();
    fireEvent.click(within(team).getByRole('button', { name: 'Write to Dana' }));
    expect(within(team).getByText("Dana is shown it on Max's page.")).toBeTruthy();
    fireEvent.change(within(team).getByRole('textbox', { name: 'Write to Dana' }), { target: { value: 'Is the gate open?' } });
    fireEvent.submit(within(team).getByRole('textbox', { name: 'Write to Dana' }).closest('form'));
    await waitFor(() => expect(desk.write).toHaveBeenCalledWith('h-dana', 'Is the gate open?'));
    // A word to everyone is the public update, and the box says so before it is sent.
    expect(within(team).getByText("Shown on Max's page, to anyone who opens it.")).toBeTruthy();
    fireEvent.change(within(team).getByRole('textbox', { name: 'Tell everyone helping' }), { target: { value: 'Thank you all.' } });
    fireEvent.submit(within(team).getByRole('textbox', { name: 'Tell everyone helping' }).closest('form'));
    await waitFor(() => expect(desk.tell).toHaveBeenCalledWith('Thank you all.'));
    expect(await within(team).findAllByText('Sent.')).not.toHaveLength(0);
  });

  test('words that did not go stay in the box', async () => {
    const { desk } = show({ desk: aDesk({ tell: jest.fn(async () => ({ error: 'That did not go through. Try again in a moment.' })) }) });
    const box = screen.getByRole('textbox', { name: 'Tell everyone helping' });
    fireEvent.change(box, { target: { value: 'Thank you all.' } });
    await act(async () => {
      fireEvent.submit(box.closest('form'));
    });
    expect(desk.tell).toHaveBeenCalled();
    expect(box.value).toBe('Thank you all.');
    expect(screen.queryByText('Sent.')).toBeNull();
  });

  test('the person running the search is on their own team\'s list when they have an area', () => {
    show({ flow: aFlow({ held: { ...south, on: 1, claimedAt: ago(12), mine: true } }) });
    const team = screen.getByRole('region', { name: 'Your team' });
    expect(within(team).getByText('2 people. You and 1 other have an area now.')).toBeTruthy();
    expect(within(team).getByText('You')).toBeTruthy();
    expect(within(team).getByText('Took the south side 12 minutes ago')).toBeTruthy();
  });

  test('nobody is said to be anywhere, on any of it', () => {
    // Founder, 2026-12-26: "Don't say they are there now FYI unless we are literally tracking its gps".
    const mike = person({ handle: 'h-mike', name: 'Mike', state: 'asked', asked: { id: 'z1', title: 'South side', at: ago(4), seenAt: ago(1), holds: true } });
    const jo = person({ handle: 'h-jo', name: 'Jo', stopped: { id: 'z3', title: 'East side', at: ago(50) } });
    show({ flow: aFlow({ people: [dana(), mike, jo, person()], held: { ...south, on: 1, claimedAt: ago(3), mine: true } }) });
    fireEvent.click(screen.getByRole('button', { name: /more with no area now/ }));
    expect(document.body.textContent).not.toMatch(/\bis (there|here|out|walking|searching|at|on)\b|\bout (looking|walking|now)\b|\bright now\b|\bon (their|the) way\b|\blocation\b/i);
    // A person is a letter in a circle on a list. The owner's part of the page puts nobody on the map.
    expect(code(deskSource)).not.toMatch(/ForceMap|leaflet|Marker|\blat\b|\blng\b|latitude|longitude|geolocation/i);
    expect(code(words)).not.toMatch(/\blat\b|\blng\b|latitude|longitude|geolocation/i);
  });

  test('before the search is read it says so, and never that there is nothing to do', () => {
    show({ desk: aDesk({ plan: null, talk: null }), flow: aFlow({ people: null, next: null, areas: [] }) });
    expect(screen.getByText('Reading how the search stands.')).toBeTruthy();
    expect(screen.getByText('Reading who is on the search.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'The plan' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/nothing (is )?(waiting|to do)|all caught up|all done/i);
  });

  test('a team of nobody says how people join, and a refusal is said where the team is', () => {
    show({ desk: aDesk({ problem: 'Someone has that area now.' }), flow: aFlow({ people: [] }) });
    const team = screen.getByRole('region', { name: 'Your team' });
    expect(within(team).getByText('Nobody has joined on the site yet.')).toBeTruthy();
    expect(within(team).getByText("People join from the link to Max's page. They are listed here once they do.")).toBeTruthy();
    expect(within(team).getByRole('alert').textContent).toBe('Someone has that area now.');
  });

  test('with nobody to ask, what she would do is share the page: the page\'s own share', () => {
    const { onShare } = show({ flow: aFlow({ people: [] }) });
    fireEvent.click(screen.getByRole('button', { name: 'Share the page' }));
    expect(onShare).toHaveBeenCalledTimes(1);
  });
});

describe('on a phone it is two lines of the sheet, each opening in place', () => {
  test('one line is what Sarama would do next, the other is the team', () => {
    show({ narrow: true, desk: aDesk({ talk: [{ id: 'm1', fromDesk: false, from: 'Dana', fromHandle: 'h-dana', text: 'Gate on Oak St is locked.', at: ago(10) }] }) });
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toBe('Next I would ask Sarah to search the south side.');
    // A word nobody has answered shows on the team's line.
    expect(buttons[1].textContent).toBe('DYour team: 1 has an area now1 new');
    // Nothing else of the desk is on the sheet until one is opened.
    expect(screen.queryByText('Have an area now')).toBeNull();
    expect(screen.queryByText(/The plan for/)).toBeNull();
    expect(screen.queryByText('Ask Sarama about Max')).toBeNull();
  });

  test('Sarama\'s opens to the thing she would do, the plan under it, and the box to ask her', () => {
    show({ narrow: true });
    fireEvent.click(screen.getByRole('button', { name: /Next I would ask Sarah/ }));
    const sarama = screen.getByRole('region', { name: 'Sarama' });
    expect(within(sarama).getByText('Nobody has the south side yet. Sarah has no area. I would ask Sarah.')).toBeTruthy();
    expect(within(sarama).getByRole('button', { name: /The plan for a wary dog/ })).toBeTruthy();
    expect(within(sarama).getByText('Ask Sarama about Max')).toBeTruthy();
    // And it closes again: the sheet is the map's, not hers.
    fireEvent.click(within(sarama).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region', { name: 'Sarama' })).toBeNull();
  });

  test('the team\'s opens to the same team, and counts the reader when they have an area', () => {
    show({ narrow: true, flow: aFlow({ held: { ...south, on: 1, claimedAt: ago(12), mine: true } }) });
    expect(screen.getByRole('button', { name: /Your team: 2 have an area now/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Your team/ }));
    const team = screen.getByRole('region', { name: 'Your team' });
    expect(within(team).getByText('2 people. You and 1 other have an area now.')).toBeTruthy();
    expect(within(team).getByText('Have an area now')).toBeTruthy();
    expect(within(team).getByRole('textbox', { name: 'Tell everyone helping' })).toBeTruthy();
  });

  test('what a line opens is brought onto the screen, clear of the bars: the lines are at the foot of the sheet', () => {
    Element.prototype.scrollIntoView.mockClear();
    show({ narrow: true });
    // Nothing moves the page when it opens.
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Next I would ask Sarah/ }));
    const sarama = screen.getByRole('region', { name: 'Sarama' });
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(sarama);
    expect(Element.prototype.scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest', behavior: 'smooth' });
    expect(sarama.className).toMatch(/scroll-mt-20 scroll-mb-24/);
    fireEvent.click(screen.getByRole('button', { name: /Your team/ }));
    const team = screen.getByRole('region', { name: 'Your team' });
    expect(Element.prototype.scrollIntoView.mock.instances[1]).toBe(team);
    expect(team.className).toMatch(/scroll-mt-20 scroll-mb-24/);
  });

  describe('opened from the notice of a word: what was written is in front of them', () => {
    // "Sarah wrote about the search for Max" in the bell opens this page with ?talk=1 (app/lib/searchHome.js). The
    // search screen had the word on the card in front of its reader; here the talk is at the foot of the team.
    const talkOf = (team) => within(team).getByText('Team talk').parentElement;
    const said = [{ id: 'm1', fromDesk: false, from: 'Sarah', fromHandle: 'h-sarah', text: 'Gate on Oak St is locked.', at: ago(2) }];

    test('on a phone the team is open, and it is the talk that is brought onto the screen', () => {
      Element.prototype.scrollIntoView.mockClear();
      show({ narrow: true, talk: true, desk: aDesk({ talk: said }) });
      const team = screen.getByRole('region', { name: 'Your team' });
      expect(within(team).getByText('Gate on Oak St is locked.')).toBeTruthy();
      // Her card is not opened over it: one thing opens.
      expect(screen.queryByRole('region', { name: 'Sarama' })).toBeNull();
      // Not the top of the team: with many people on it, the talk would be below the screen.
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(talkOf(team));
      expect(Element.prototype.scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest', behavior: 'smooth' });
      expect(talkOf(team).className).toMatch(/scroll-mt-20 scroll-mb-24/);
    });

    test('closed and opened again by hand, the team comes on from its top as it always does', () => {
      show({ narrow: true, talk: true, desk: aDesk({ talk: said }) });
      fireEvent.click(within(screen.getByRole('region', { name: 'Your team' })).getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('region', { name: 'Your team' })).toBeNull();
      Element.prototype.scrollIntoView.mockClear();
      fireEvent.click(screen.getByRole('button', { name: /Your team/ }));
      const team = screen.getByRole('region', { name: 'Your team' });
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(team);
    });

    test('on a computer the team is on the page already, and the talk is brought to where they are looking', () => {
      Element.prototype.scrollIntoView.mockClear();
      show({ talk: true, desk: aDesk({ talk: said }) });
      const team = screen.getByRole('region', { name: 'Your team' });
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(talkOf(team));
      // Her card stays where it is: it is the first thing on a computer.
      expect(screen.getByRole('region', { name: 'Sarama' })).toBeTruthy();
    });

    test('it waits for the team to be read: there is nothing to bring on before that', () => {
      Element.prototype.scrollIntoView.mockClear();
      const desk = aDesk({ talk: said });
      const view = show({ narrow: true, talk: true, desk, flow: aFlow({ people: null }) });
      expect(within(screen.getByRole('region', { name: 'Your team' })).getByText('Reading who is on the search.')).toBeTruthy();
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      view.rerender(<OwnerDesk desk={desk} flow={aFlow()} name="Max" caseNumber="AUS-2026-0001" onShare={jest.fn()} updates={null} narrow talk />);
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(talkOf(screen.getByRole('region', { name: 'Your team' })));
    });

    test('opened any other way, the page opens as it did: nothing is open and nothing moves', () => {
      Element.prototype.scrollIntoView.mockClear();
      show({ narrow: true, desk: aDesk({ talk: said }) });
      expect(screen.queryByRole('region', { name: 'Your team' })).toBeNull();
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    });

    test('the page reads the address once for each time the pet is opened, and brings a helper their talk', () => {
      // Once: the page keeps reading the talk, and a word that arrives later must not move the page under a thumb.
      expect(page).toMatch(/const \[talk, setTalk\] = useState\(false\);\s*const talkRead = useRef\(null\);/);
      expect(page).toMatch(/if \(talkRead\.current === caseId\) return;\s*talkRead\.current = caseId;\s*setTalk\(canSearch && talkAsked\(window\.location\.search\)\);/);
      // Someone helping has what was written to them under the slide (AreaSteps.js, Said): that is what comes on.
      expect(page).toMatch(/if \(!talk \|\| ownSearch \|\| !written\) return;\s*setTalk\(false\);\s*document\.getElementById\(SAID_ID\)\?\.scrollIntoView\(\{ block: 'nearest', behavior: 'smooth' \}\);/);
      // As the page opens or not at all: a word that comes minutes later is new, and moves nothing.
      expect(page).toMatch(/const TALK_WAIT_MS = 15000;/);
      expect(page).toMatch(/if \(!talk\) return undefined;\s*const late = setTimeout\(\(\) => setTalk\(false\), TALK_WAIT_MS\);\s*return \(\) => clearTimeout\(late\);/);
      const steps = read('app/cases/[caseNumber]/components/AreaSteps.js');
      expect(steps).toMatch(/export const SAID_ID = 'rf-said';/);
      // Clear of the top bar, and of a phone's pinned bar and its tabs, which are taller than the tabs alone.
      expect(steps).toMatch(/<div ref=\{box\} id=\{SAID_ID\} className=\{`flex scroll-mb-36 scroll-mt-20 flex-col gap-2 rounded-xl px-3 py-2\.5 \$\{t\.well\}`\}>/);
      // It is drawn in one place at a time, so the one id is one element.
      expect(steps.match(/<Said /g)).toHaveLength(2);
      expect(steps.match(/id=\{SAID_ID\}/g)).toHaveLength(1);
    });
  });

  describe('her card grows a moment after it opens, when the box to ask her is drawn', () => {
    let watchers;
    beforeEach(() => {
      jest.useFakeTimers();
      watchers = [];
      window.ResizeObserver = class {
        constructor(said) {
          this.said = said;
          this.gone = false;
          watchers.push(this);
        }
        observe(el) {
          this.el = el;
        }
        disconnect() {
          this.gone = true;
        }
      };
      Element.prototype.scrollIntoView.mockClear();
    });
    afterEach(() => {
      delete window.ResizeObserver;
      jest.useRealTimers();
    });
    const open = () => {
      show({ narrow: true });
      expect(watchers).toHaveLength(0);
      fireEvent.click(screen.getByRole('button', { name: /Next I would ask Sarah/ }));
      const sarama = screen.getByRole('region', { name: 'Sarama' });
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(watchers).toHaveLength(1);
      expect(watchers[0].el).toBe(sarama);
      return sarama;
    };
    const grow = (el, to) => {
      Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => to });
      watchers[0].said();
    };

    test('it is brought onto the screen again', () => {
      const sarama = open();
      // The observer's first word is the size the card already has: nothing moves for that.
      watchers[0].said();
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      grow(sarama, 331);
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(2);
      expect(Element.prototype.scrollIntoView.mock.instances[1]).toBe(sarama);
    });

    test('once its reader touches the screen the page is theirs to move: a task they open moves nothing', () => {
      const sarama = open();
      expect(watchers[0].gone).toBe(false);
      fireEvent.pointerDown(document.body);
      expect(watchers[0].gone).toBe(true);
      fireEvent.click(within(sarama).getByRole('button', { name: /The plan for a wary dog/ }));
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    });

    test('it is not followed for long, and not at all once it is closed', () => {
      const sarama = open();
      jest.advanceTimersByTime(7999);
      expect(watchers[0].gone).toBe(false);
      jest.advanceTimersByTime(1);
      expect(watchers[0].gone).toBe(true);
      fireEvent.click(within(sarama).getByRole('button', { name: 'Close' }));
      fireEvent.click(screen.getByRole('button', { name: /Next I would ask Sarah/ }));
      expect(watchers).toHaveLength(2);
      fireEvent.click(within(screen.getByRole('region', { name: 'Sarama' })).getByRole('button', { name: 'Close' }));
      expect(watchers[1].gone).toBe(true);
    });
  });

  test('a computer has all three in front, and opening the page moves nothing', () => {
    Element.prototype.scrollIntoView.mockClear();
    show();
    expect(screen.getByRole('region', { name: 'Sarama' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Your team' })).toBeTruthy();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('the pet was seen: the way there is on their page', () => {
  // The emails and the text that say a pet was seen open this page (founder, 2026-12-28, asked whether the emailed
  // owner's link should open the pet's page instead of the search screen: "Pet page links"). The search screen gave
  // an owner who came from one a card with where, when and "Directions", which also told the person who saw the pet
  // that the owner was coming. A page with less on it than the one it replaces is not shipped, so it is here.
  const { adviceFor } = require('@/app/lib/adviceFor');
  const sighting = (over = {}) => ({ id: 's1', at: ago(20), sentAt: ago(19), lat: 30.2701, lng: -97.7412, place: 'Elm St', ownerSeenAt: null, ownerGoingAt: null, etaMinutes: null, ...over });
  const lostAt = ago(600);
  const seenDesk = (over = {}, more = {}) =>
    aDesk({ seen: { sightings: [sighting(over)], timeZone: 'America/Chicago', pet: { species: 'DOG', howOut: null, description: null }, lostAt }, saw: ok(), going: ok(), ...more });
  const WAY = 'https://www.google.com/maps/dir/?api=1&destination=30.2701,-97.7412';

  let watchers;
  let onTop;
  beforeEach(() => {
    watchers = [];
    onTop = undefined;
    window.IntersectionObserver = class {
      constructor(said) {
        this.said = said;
        watchers.push(this);
      }
      observe(el) {
        this.el = el;
      }
      disconnect() {
        this.gone = true;
      }
    };
    // What is at the middle of the box: by default the box's own words, as when nothing lies over it.
    document.elementFromPoint = jest.fn(() => (onTop === undefined ? watchers[watchers.length - 1]?.el || null : onTop));
  });
  afterEach(() => {
    delete window.IntersectionObserver;
    delete document.elementFromPoint;
  });
  const onScreen = () => act(() => watchers[watchers.length - 1].said([{ isIntersecting: true }]));

  test('on a computer her card leads with it: where, when, the way there, and what the way there also does', () => {
    show({ desk: seenDesk({ note: 'Seen by Jo.' }) });
    const sarama = screen.getByRole('region', { name: 'Sarama' });
    expect(within(sarama).getByText('Max was seen near Elm St 20 minutes ago.')).toBeTruthy();
    // What the person who saw the pet sent with it, as the page's own card for a recent sighting said it.
    expect(within(sarama).getByText('Seen by Jo.')).toBeTruthy();
    const way = within(sarama).getByRole('link', { name: 'Directions' });
    expect(way.getAttribute('href')).toBe(WAY);
    // It opens beside the search, which stays where it is.
    expect(way.getAttribute('target')).toBe('_blank');
    expect(way.getAttribute('rel')).toBe('noopener noreferrer');
    expect(within(sarama).getByText('Directions also tells the person who saw Max that you are coming.')).toBeTruthy();
    // It is the one thing in front: no second button beside it.
    expect(within(sarama).queryByRole('button', { name: /^Ask / })).toBeNull();
    // And the thing she would have said without it is her next one, one step on.
    fireEvent.click(within(sarama).getByRole('button', { name: 'The next thing Sarama would do' }));
    expect(within(sarama).getByText('Nobody has the south side yet. Sarah has no area. I would ask Sarah.')).toBeTruthy();
  });

  test('what to do near the pet is the advice engine\'s own first line, under its name', () => {
    show({ desk: seenDesk() });
    const first = adviceFor({ petSpecies: 'DOG', escapeScenario: null, petDescription: null, lastSeenAt: lostAt }).mistakes[0].full;
    expect(first.length).toBeGreaterThan(10);
    const line = screen.getByText('ReunitePets advice.').closest('p');
    expect(line.textContent).toBe(`ReunitePets advice. ${first}`);
    // The screen writes none of its own.
    expect(deskSource).toMatch(/adviceFor\(\{ petSpecies: seen\.pet\?\.species, escapeScenario: seen\.pet\?\.howOut, petDescription: seen\.pet\?\.description, lastSeenAt: seen\.lostAt \}\)\.mistakes\[0\]\?\.full/);
  });

  test('"Directions" tells the person who saw the pet that the owner is going, and tells them once', async () => {
    const { desk } = show({ desk: seenDesk() });
    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: 'Directions' }));
    });
    expect(desk.going).toHaveBeenCalledTimes(1);
    expect(desk.going).toHaveBeenCalledWith('s1');
  });

  test('once they said so the page says the person was told and when, and opening the way again tells nobody', async () => {
    const { desk } = show({ desk: seenDesk({ ownerSeenAt: ago(8), ownerGoingAt: ago(5) }) });
    expect(screen.getByText(/^The person who saw Max was told you are coming, at \d{1,2}:\d{2} (am|pm)\.$/)).toBeTruthy();
    const way = screen.getByRole('link', { name: 'Directions' });
    expect(way.getAttribute('href')).toBe(WAY);
    await act(async () => {
      fireEvent.click(way);
    });
    expect(desk.going).not.toHaveBeenCalled();
  });

  test('"has seen it" is said to the person who sent it only once her sentence was on the screen', () => {
    const { desk } = show({ desk: seenDesk() });
    // Fetched and drawn is not seen: the card may be below the screen's edge.
    expect(desk.saw).not.toHaveBeenCalled();
    expect(watchers).toHaveLength(1);
    expect(watchers[0].el.textContent).toBe('Max was seen near Elm St 20 minutes ago.');
    onScreen();
    expect(desk.saw).toHaveBeenCalledTimes(1);
    expect(desk.saw).toHaveBeenCalledWith('s1');
  });

  test('a card that something lies over was not seen', () => {
    onTop = document.body;
    const { desk } = show({ desk: seenDesk() });
    onScreen();
    expect(desk.saw).not.toHaveBeenCalled();
  });

  test('one they already opened is not said again', () => {
    const { desk } = show({ desk: seenDesk({ ownerSeenAt: ago(8) }) });
    expect(screen.getByText('Max was seen near Elm St 20 minutes ago.')).toBeTruthy();
    expect(watchers).toHaveLength(0);
    expect(desk.saw).not.toHaveBeenCalled();
  });

  test('while she is saying something else it is not on the screen, so it is not said to be seen', () => {
    const { desk } = show({ desk: seenDesk() });
    fireEvent.click(within(screen.getByRole('region', { name: 'Sarama' })).getByRole('button', { name: 'The next thing Sarama would do' }));
    expect(screen.queryByText('Max was seen near Elm St 20 minutes ago.')).toBeNull();
    expect(watchers[0].gone).toBe(true);
    expect(desk.saw).not.toHaveBeenCalled();
  });

  describe('on a phone', () => {
    test('her line says it, and the way there is on the line: one tap from the first screen, as it was on the search screen', async () => {
      const { desk } = show({ desk: seenDesk(), narrow: true });
      expect(screen.queryByRole('region', { name: 'Sarama' })).toBeNull();
      // The pet's own line above says when and where, so hers is short and the way there fits beside it.
      const line = screen.getByRole('button', { name: 'Max was seen.' });
      expect(line.getAttribute('aria-expanded')).toBe('false');
      const way = screen.getByRole('link', { name: 'Directions' });
      expect(way.getAttribute('href')).toBe(WAY);
      expect(way.getAttribute('target')).toBe('_blank');
      // A link inside a button cannot be tapped: it is beside the line, in the same row, never in it or under it.
      expect(line.contains(way)).toBe(false);
      expect(way.parentElement).toBe(line.parentElement);
      expect(way.parentElement.className).toMatch(/\bflex\b/);
      expect(way.parentElement.className).not.toMatch(/flex-col/);
      expect(screen.getByText('Directions also tells the person who saw Max that you are coming.')).toBeTruthy();
      await act(async () => {
        fireEvent.click(way);
      });
      expect(desk.going).toHaveBeenCalledWith('s1');
    });

    test('the line on the screen is what was seen; opened, her card is', () => {
      const { desk } = show({ desk: seenDesk(), narrow: true });
      expect(watchers[0].el.textContent).toBe('Max was seen.');
      // The closed line is looked for again when it becomes her card: the look moves with what is drawn.
      fireEvent.click(screen.getByRole('button', { name: 'Max was seen.' }));
      const sarama = screen.getByRole('region', { name: 'Sarama' });
      expect(watchers[0].gone).toBe(true);
      const now = watchers[watchers.length - 1];
      expect(sarama.contains(now.el)).toBe(true);
      expect(desk.saw).not.toHaveBeenCalled();
      act(() => now.said([{ isIntersecting: true }]));
      expect(desk.saw).toHaveBeenCalledTimes(1);
      // Open, the way there is in her card once, not twice, and her whole sentence is there.
      expect(screen.getAllByRole('link', { name: 'Directions' })).toHaveLength(1);
      expect(within(sarama).getByText('Max was seen near Elm St 20 minutes ago.')).toBeTruthy();
    });

    test('with no sighting her line and the sheet are as they were', () => {
      show({ narrow: true });
      expect(screen.getByRole('button', { name: /Next I would ask Sarah/ })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Directions' })).toBeNull();
    });

    describe('as the page opens, her line is brought clear of the bars', () => {
      // Found by opening the emailed link on a phone (2026-12-28). The first screen ended at her line: what
      // Directions also does, which has to be read before it is tapped, lay under the tab bar, and where the
      // slide had a caution over it the whole line did, and "seen" was rightly never said. So the line, the way
      // there and that sentence are brought on while the page is as it opened.
      const looking = (over = {}) => aFlow({ step: 'look', ...over });
      const lineOf = () => screen.getByRole('button', { name: 'Max was seen.' }).parentElement.parentElement;
      const brought = () => Element.prototype.scrollIntoView.mock.instances;
      let sizes;
      beforeEach(() => {
        sizes = [];
        window.ResizeObserver = class {
          constructor(said) {
            this.said = said;
            this.els = [];
            this.gone = false;
            sizes.push(this);
          }
          observe(el) {
            this.els.push(el);
          }
          disconnect() {
            this.gone = true;
          }
        };
        Element.prototype.scrollIntoView.mockClear();
      });
      afterEach(() => {
        delete window.ResizeObserver;
        delete document.body.offsetHeight;
      });

      test('with the way there and what the way there also does', () => {
        show({ desk: seenDesk(), flow: looking(), narrow: true });
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
        expect(Element.prototype.scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest', behavior: 'smooth' });
        const box = brought()[0];
        expect(box).toBe(lineOf());
        // Clear of the top bar and of a phone's tab bar.
        expect(box.className).toMatch(/scroll-mt-20 scroll-mb-24/);
        expect(within(box).getByRole('link', { name: 'Directions' })).toBeTruthy();
        expect(within(box).getByText('Directions also tells the person who saw Max that you are coming.')).toBeTruthy();
      });

      test('a caution that arrives over the slide a moment later pushes it down, and it is brought on again', () => {
        show({ desk: seenDesk(), flow: looking(), narrow: true });
        expect(sizes).toHaveLength(1);
        // It watches itself and the page above it.
        expect(sizes[0].els).toEqual([lineOf(), document.body]);
        sizes[0].said();
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
        Object.defineProperty(document.body, 'offsetHeight', { configurable: true, get: () => 81 });
        sizes[0].said();
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(2);
        expect(brought()[1]).toBe(lineOf());
      });

      test('once its reader touches the screen the page is theirs to move: a sighting that comes then moves nothing', () => {
        const { rerender, onShare } = show({ flow: looking(), narrow: true });
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
        fireEvent.pointerDown(document.body);
        rerender(<OwnerDesk desk={seenDesk()} flow={looking()} name="Max" caseNumber="AUS-2026-0001" onShare={onShare} updates={null} narrow talk={false} />);
        expect(screen.getByRole('link', { name: 'Directions' })).toBeTruthy();
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      });

      test('a page they have not touched is brought to a sighting that comes while it is open', () => {
        const { rerender, onShare } = show({ flow: looking(), narrow: true });
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
        rerender(<OwnerDesk desk={seenDesk()} flow={looking()} name="Max" caseNumber="AUS-2026-0001" onShare={onShare} updates={null} narrow talk={false} />);
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
        expect(brought()[0]).toBe(lineOf());
      });

      test('touching the screen ends it: the line is not followed after that', () => {
        show({ desk: seenDesk(), flow: looking(), narrow: true });
        expect(sizes[0].gone).toBe(false);
        fireEvent.pointerDown(document.body);
        expect(sizes[0].gone).toBe(true);
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      });

      test('after the way there was taken too: the line says what was done and is still the way back to the route', () => {
        show({ desk: seenDesk({ ownerSeenAt: ago(8), ownerGoingAt: ago(5) }), flow: looking(), narrow: true });
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
        const box = brought()[0];
        expect(box).toBe(lineOf());
        expect(within(box).getByRole('link', { name: 'Directions' })).toBeTruthy();
        expect(within(box).getByText(/^The person who saw Max was told you are coming, at /)).toBeTruthy();
      });

      test('a sighting that is no longer news leads nothing, and nothing is brought', () => {
        show({ desk: seenDesk({ at: ago(300), sentAt: ago(299), ownerSeenAt: ago(200) }), flow: looking(), narrow: true });
        expect(screen.queryByRole('link', { name: 'Directions' })).toBeNull();
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      });

      test('not over a card the page was opened on: an area someone was asked for, or the talk', () => {
        show({ desk: seenDesk(), flow: looking({ step: 'area' }), narrow: true });
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
        show({ desk: seenDesk(), flow: looking({ step: 'taken' }), narrow: true });
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
        // From the notice of a word it is the talk that is brought on, never her line.
        show({ desk: seenDesk(), flow: looking(), narrow: true, talk: true });
        for (const el of brought()) expect(el.getAttribute('aria-label')).not.toBe('Sarama');
        for (const el of brought()) expect(within(el).queryByRole('link', { name: 'Directions' })).toBeNull();
      });

      test('a computer has her card in front already, and opening the page moves nothing', () => {
        show({ desk: seenDesk(), flow: looking() });
        expect(screen.getByRole('link', { name: 'Directions' })).toBeTruthy();
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      });

      test('the rule, as written', () => {
        expect(deskSource).toMatch(/const lineBox = useBrought\(narrow && still && !guide && !teamOpen && !talk && flow\.step === 'look' && Boolean\(way\), true\);/);
        expect(deskSource).toMatch(/<div ref=\{lineBox\} className=\{`\$\{ON_SCREEN\} flex flex-col rounded-2xl bg-midnight-50 ring-1 ring-midnight-200`\}>/);
        expect(deskSource).toMatch(/const moved = \(\) => setStill\(false\);\s*TOUCHES\.forEach\(\(kind\) => window\.addEventListener\(kind, moved, \{ capture: true, passive: true \}\)\);/);
        expect(deskSource).toMatch(/if \(page\) grown\.observe\(document\.body\);/);
      });
    });
  });

  test('no sighting, no step: the page is as it was, and nothing is told to anyone', () => {
    const { desk } = show({ desk: aDesk({ seen: { sightings: [], timeZone: 'America/Chicago', pet: { species: 'DOG' }, lostAt }, saw: ok(), going: ok() }) });
    expect(screen.queryByRole('link', { name: 'Directions' })).toBeNull();
    expect(screen.getByText('Nobody has the south side yet. Sarah has no area. I would ask Sarah.')).toBeTruthy();
    expect(desk.saw).not.toHaveBeenCalled();
    expect(desk.going).not.toHaveBeenCalled();
  });

  test('it is said once: her card is the card, with no second one above it', () => {
    // Before this the page drew its card for a recent sighting ("Seen 5 minutes ago near Elm St") above hers, and
    // the two said the same thing one over the other (founder, 2026-12-27: "a cluttered design is a poor design").
    // For whoever runs the search that card is hers now. It is still drawn until the search's own picture is read,
    // and when the two disagree about which sighting is the newest.
    expect(page).toMatch(/const deskNews = ownSearch \? newsSighting\(desk\.seen\?\.sightings \|\| \[\], Date\.now\(\)\) : null;/);
    expect(page).toMatch(/\{hot && deskNews\?\.id !== hot\.id && <HotSighting s=\{hot\} \/>\}\s*\{ownerDesk\(false\)\}/);
    // Everyone else's page is as it was: the card, and no way there, which is the owner's.
    expect(page).toMatch(/\{hot && <HotSighting s=\{hot\} \/>\}\s*\{searchCard\}/);
    expect(page.match(/<HotSighting s=\{hot\} \/>/g)).toHaveLength(2);
  });

  test('the page reads the sightings from the picture it already read, and answers on the search\'s own route', () => {
    // No route was added: the picture is the one the talk comes from, and the answer is the search screen's.
    expect(hook).toMatch(/sightings: Array\.isArray\(p\.sightings\) \? p\.sightings : \[\],/);
    expect(hook).toMatch(/const res = await call\(`\$\{url\}\/answer`, \{ \.\.\.json\('POST', \{ sightingId, action \}\), keepalive: true \}\);/);
    expect(hook).toMatch(/const saw = useCallback\(\(sightingId\) => answer\(sightingId, 'seen'\), \[answer\]\);/);
    expect(hook).toMatch(/const going = useCallback\(\(sightingId\) => answer\(sightingId, 'going'\), \[answer\]\);/);
    expect(hook.match(/fetch\(/g)).toHaveLength(1);
    // The route itself lets only the owner say it.
    expect(read('app/api/mission/[missionId]/answer/route.js')).toMatch(/if \(!searcher\?\.isOwner\) return NextResponse\.json\(\{ error: 'Only the owner can answer a sighting\.' \}, \{ status: 403 \}\);/);
    // No position is read to say how far away they are: this page asks no computer where it is.
    for (const source of [deskSource, hook]) expect(code(source)).not.toMatch(/geolocation|getCurrentPosition|etaMinutes/);
  });
});

describe('her words and the plan\'s are written in one place each, never in the screen', () => {
  test('the screen draws what the words file says, and writes no advice of its own', () => {
    expect(deskSource).toMatch(/<p ref=\{shown\} className="text-\[15px\] font-semibold leading-\[22px\] text-midnight-900">\s*\{tip\.say\}\s*<\/p>/);
    expect(deskSource).toMatch(/\{tip\.more && <p className=\{SOFT\}>\{tip\.more\}<\/p>\}/);
    expect(deskSource).toMatch(/\{step\.what && <p className=\{SOFT\}>\{step\.what\}<\/p>\}/);
    expect(deskSource).toMatch(/\{data\.plan\?\.about && <p className=\{SOFT\}>\{data\.plan\.about\}<\/p>\}/);
    expect(deskSource).toMatch(/\{data\.plan\?\.footNote && <p className=\{SOFT\}>\{data\.plan\.footNote\}<\/p>\}/);
    // How to search, and what a station or a trap is for, are the plan's and the brief's to say.
    expect(code(deskSource)).not.toMatch(/\b(chase|call (his|her|their|its) name|look low|treats?|bedding|bait|lure|likely to|most (pets|dogs|cats))\b/i);
    expect(code(words)).not.toMatch(/\b(chase|call (his|her|their|its) name|look low|treats?|bedding|bait|lure|most (pets|dogs|cats))\b/i);
  });

  test('she is drawn small, as the logo draws her', () => {
    expect(deskSource.match(/<SaramaFace size=\{36\} \/>/g)).toHaveLength(2);
    expect(deskSource).not.toMatch(/SaramaPose/);
    // Her lines still name a pose each, for the search screen's drawing of her.
    const poses = [...words.matchAll(/pose: '([a-z]+)'/g)].map((m) => m[1]);
    expect(poses.length).toBeGreaterThan(3);
    for (const pose of poses) expect(SARAMA_POSES).toContain(pose);
    // Paws up is for something done by someone helping. To the person whose pet is missing she is calm.
    expect(poses).not.toContain('cheer');
  });

  test('no em dash and no promise in any of it', () => {
    for (const source of [deskSource, hook, words]) {
      expect(source).not.toMatch(/\u2014/);
      expect(code(source)).not.toMatch(/always free|forever|guarantee|we never|no ads/i);
    }
  });
});
