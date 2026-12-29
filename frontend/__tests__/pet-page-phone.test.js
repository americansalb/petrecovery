/** @jest-environment jsdom */
/**
 * A pet's page on a phone. The founder, 2026-11-17: "Terrible UX
 * over the phone wow ... Phone experience should be for the phone". At 393px
 * the page was 6.2 screens long, the real place was 3,300px down, the newest
 * sighting under a 680px box, and the pinned bar wrapped "I've seen Max" onto
 * three lines and cut the owner's number.
 *
 * What is held here: the finder's box shows the owner's approach line and
 * keeps the rest one tap away; the sighting line names a street, never a
 * house; the pinned bar on a phone is one row that never wraps; the flyers
 * are folded and absent when there are none; and the page gives a visitor
 * who is not signed in the two ways to help, the owner their own page.
 *
 * Since 2026-12-27 the pet's page is its Rescue Force's page flown in to the
 * pet (the founder: "They have to be like a part of one"), so on a phone it
 * is a sheet over the map, under lg as the force's page is. Every rule above
 * holds in the sheet. What changed: the photo is a small one beside the
 * name, with the map over it; the search leads, as on the force's page,
 * with "I've seen" under it; and tablets get the sheet too.
 *
 * Since 2026-12-28 the search's main action is a slide, and the pet's owner
 * has the same sheet as anyone, marked "Your pet", with the slide, Sarama
 * and their team in it (founder: "Build one page"). No yellow button is on
 * the phone's bar: the one that was there is an orange edge, the colour of
 * a sighting.
 */
import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen, fireEvent } from '@testing-library/react';

jest.mock('@/app/components/report/recoveryKit/RecoveryKit', () => {
  const ReactLib = require('react');
  function FakeKit({ onEmptyChange }) {
    ReactLib.useEffect(() => onEmptyChange(global.__kitEmpty !== false), [onEmptyChange]);
    return <p>The kit</p>;
  }
  return { __esModule: true, default: FakeKit };
});

import { IfYouSee } from '@/app/cases/[caseNumber]/components/FinderGuide';
import { LatestSighting } from '@/app/cases/[caseNumber]/components/PhoneTop';
import RecoveryKitPanel from '@/app/cases/[caseNumber]/components/RecoveryKitPanel';

const dir = path.join(__dirname, '..', 'app', 'cases', '[caseNumber]');
const page = fs.readFileSync(path.join(dir, 'CasePageClient.js'), 'utf8');
const sticky = fs.readFileSync(path.join(dir, 'components', 'StickyActions.js'), 'utf8');
const phoneBranch = page.slice(page.indexOf('if (narrow) {'), page.indexOf('--- Computers ---'));

const guide = {
  approach: "Don't chase, call out or stare. Max will run.",
  health: 'Needs insulin twice a day.',
  lookFor: 'Blue collar.',
  facts: ['Male', 'Senior'],
  microchipped: true,
};

describe('"If you see Max" on a phone', () => {
  test('shows the owner\'s approach line, and the rest only after "More about Max"', () => {
    render(<IfYouSee name="Max" Name="Max" guide={guide} hasReward rewardAmount={500} description="Friendly golden." looks="Golden Retriever · Large" postedBy="Posted by Avery, the owner" />);
    expect(screen.getByText('If you see Max')).toBeTruthy();
    expect(screen.getByText(guide.approach)).toBeTruthy();
    const more = screen.getByRole('button', { name: 'More about Max' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    // A medical need is in sight from the start: it changes how fast a finder should call.
    expect(screen.getByText('Needs insulin twice a day.').closest('[hidden]')).toBeNull();
    expect(screen.getByText('Friendly golden.').closest('[hidden]')).not.toBeNull();
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Friendly golden.').closest('[hidden]')).toBeNull();
    expect(screen.getByText('$500 reward, paid once Max is home.')).toBeTruthy();
  });

  test('a pet with no approach line (found, home) gets "More about" alone, and nothing when there is nothing', () => {
    const { container, rerender } = render(<IfYouSee name="this dog" Name="This dog" guide={null} description="Found by the creek." />);
    expect(screen.queryByText(/If you see/)).toBeNull();
    expect(screen.getByRole('button', { name: 'More about this dog' })).toBeTruthy();
    rerender(<IfYouSee name="this dog" Name="This dog" guide={null} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('the newest sighting, one line to the map', () => {
  test('names the street and never the house number', () => {
    render(<LatestSighting s={{ sightedAt: new Date(Date.now() - 9 * 60000).toISOString(), address: '4001 Ramsey Ave, Austin, TX 78756' }} />);
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('#pet-map');
    expect(link.textContent).toBe('Seen 9 minutes ago near Ramsey Ave');
  });

  test('a sighting sent with only a pin reads without a place', () => {
    render(<LatestSighting s={{ sightedAt: new Date(Date.now() - 5 * 60000).toISOString(), address: 'Marked on the map' }} />);
    expect(screen.getByRole('link').textContent).toBe('Seen 5 minutes ago');
  });
});

describe('the flyers on a phone', () => {
  afterEach(() => {
    delete global.__kitEmpty;
  });

  test('are one closed row that opens the kit', () => {
    global.__kitEmpty = false;
    render(<RecoveryKitPanel caseNumber="AUS-2026-0001" petName="Max" folded />);
    const row = screen.getByRole('button', { name: 'Flyers to print and share' });
    expect(row.closest('section').hidden).toBe(false);
    expect(screen.getByText('The kit').closest('[hidden]')).not.toBeNull();
    fireEvent.click(row);
    expect(screen.getByText('The kit').closest('[hidden]')).toBeNull();
  });

  test('are not shown when the pet has no kit, while the kit stays mounted to say when it has one', () => {
    global.__kitEmpty = true;
    const { container } = render(<RecoveryKitPanel caseNumber="AUS-2026-0001" petName="Max" folded />);
    expect(container.querySelector('#share-kit').hidden).toBe(true);
    expect(screen.getByText('The kit')).toBeTruthy();
  });
});

describe("the phone's page", () => {
  test('is its own branch, under lg where the panels are a sheet over the map, and computers keep theirs', () => {
    expect(page).toMatch(/const narrow = useMedia\('\(max-width: 1023\.98px\)'\);/);
    expect(page.indexOf('if (narrow) {')).toBeGreaterThan(0);
    expect(page.indexOf('--- Computers ---')).toBeGreaterThan(page.indexOf('if (narrow) {'));
    expect(phoneBranch.length).toBeGreaterThan(1000);
    // The photo is the small one beside the name: the map has the top of the screen.
    expect(phoneBranch).toMatch(/<PhoneTop [^>]*actionsId=\{ACTIONS_ID\} compact>/);
  });

  test('a visitor who is not signed in gets the two ways to help, and no job picker or force needs', () => {
    expect(phoneBranch).toMatch(/\{signedIn && !isOwner && helpFold\}/);
    // The search is here, in the sheet: the slide names the area to search next and takes it (area-search.test.js).
    expect(phoneBranch).toMatch(/\{!seeing\.open && <AreaButton id=\{SEARCH_ID\} flow=\{flow\} name=\{seenName\} fallbackHref=\{missionHref\} size="md" head=\{false\} dark=\{false\} ownerName=\{callWho\} \/>\}/);
    // "I've seen" opens the sighting's card here (sighting-in-page.test.js).
    expect(phoneBranch).toMatch(/<Ghost onClick=\{openSeen\} tint="seen" dark=\{false\}/);
  });

  test('the owner\'s number shows whole: it never truncates, only the name before it does', () => {
    expect(phoneBranch).toMatch(/<span className="min-w-0 truncate">Call \{callWho\}<\/span>\s*<span className="ml-auto shrink-0 whitespace-nowrap font-bold tabular-nums">\{phone\.display\}<\/span>/);
  });

  test('the owner of a report with no search here keeps their own page: no finder\'s box, no pinned bar', () => {
    expect(phoneBranch).toMatch(/\{!ownerView && \(\s*<IfYouSee/);
    // Nor is the bar pinned across a step of the search, which has its own controls.
    expect(phoneBranch).toMatch(/if \(status\.key === 'lost' && !isOwner && plainPage && hasGround\) \{/);
    expect(phoneBranch).toMatch(/isOwner && open && <OwnerPanel \{\.\.\.ownerPanelProps\} reunitedButton=\{false\} \/>/);
    // "Open Max's search" is left for a lost pet with no place on the map, which this page cannot search.
    expect(phoneBranch).toMatch(/\} else if \(ownerView\) \{\s*top = \(\s*<OwnerTop /);
    expect(phoneBranch).toMatch(/Open \$\{shortName\}'s search/);
    expect(phoneBranch).toMatch(/const ownerView = isOwner && open;/);
    expect(phoneBranch).toMatch(/if \(ownSearch\) \{[\s\S]*\} else if \(ownerView\) \{/);
  });

  test('the owner of a search has the sheet everyone has, marked "Your pet", with the slide, Sarama and their team', () => {
    // Founder, 2026-12-27, of the owner's phone as it was: "I'm not that big of a fan of the phone layout ... a
    // little bit more cleaner". He picked the map with one sheet ("Build one page", 2026-12-28).
    const own = phoneBranch.slice(phoneBranch.indexOf('if (ownSearch) {'), phoneBranch.indexOf('} else if (ownerView) {'));
    expect(own).toMatch(/<PhoneTop\s/);
    expect(own).toMatch(/chip="Your pet"/);
    expect(own).toMatch(/<AreaButton id=\{SEARCH_ID\} flow=\{flow\} name=\{seenName\} fallbackHref=\{missionHref\} size="md" head=\{false\} dark=\{false\} \/>\s*\{ownerDesk\(true\)\}\s*\{ownerLinks\(false\)\}/);
    // The newest sighting is one line by the name, orange while the search still follows it: no box of its own.
    expect(own).toMatch(/sighting=\{null\}\s*seen=\{seenLine \? \{ text: seenLine, fresh: Boolean\(latest && seenFresh\) \} : null\}/);
    // Everything the owner's page had is under it, one line each, and the force's other pets too: someone out
    // looking for their own pet can come on another ("what if I'm searching for Tiffany ... and I find monkey?").
    expect(phoneBranch).toMatch(/\{ownSearch \? \(\s*<>\s*\{ownerSees\}\s*\{ownerReport\}\s*\{ownerFolds\}\s*<\/>/);
    expect(phoneBranch).toMatch(/\{\(!ownerView \|\| ownSearch\) && others\}/);
    // No pinned bar for them: the slide is the first thing in their sheet.
    expect(phoneBranch).not.toMatch(/<StickyActions[^>]*>[^<]*\{ownSearch/);
  });

  test('the pinned bar on a phone is one row of 56px whose buttons cannot wrap onto a second', () => {
    expect(sticky).toMatch(/if \(compact\) \{\s*return \(\s*<div className="fixed inset-x-0 bottom-16 z-40 flex h-14 items-center/);
    expect(page).toMatch(/const BAR_SEEN_WIDE = 'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap/);
    // No yellow button on the bar: "I've seen" has the orange edge a sighting has everywhere on these pages.
    expect(page).not.toMatch(/const BAR_PRIMARY\b/);
    for (const name of ['BAR_SEEN_WIDE', 'BAR_SEEN', 'BAR_SEARCH', 'BAR_DARK']) {
      const line = page.split('\n').find((l) => l.startsWith(`const ${name} =`));
      const value = line.trim().endsWith('=') ? page.split('\n')[page.split('\n').indexOf(line) + 1] : line;
      expect(value).not.toMatch(/flash/);
    }
    expect(page).toMatch(/const BAR_DARK =\s*'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap/);
    expect(phoneBranch).toMatch(/<span className="truncate">I&apos;ve seen \{seenName\}<\/span>/);
  });

  test('the bar carries both things to do, for everyone: the area to search next, and "I\'ve seen"', () => {
    // Until 2026-12-27 someone not signed in was given "I've seen" alone. On a phone's first screen it lay across
    // the search button, whose top edge showed above it: the one way to help search was out of sight.
    const bar = phoneBranch.slice(phoneBranch.indexOf("if (status.key === 'lost' && !isOwner && plainPage && hasGround) {"), phoneBranch.indexOf("} else if (status.key === 'lost' && !isOwner && plainPage) {"));
    expect(bar).toMatch(/<StickyActions watchId=\{ACTIONS_ID\} partId=\{SEARCH_ID\} compact>/);
    expect(bar).toMatch(/<button type="button" onClick=\{\(\) => openArea\(\)\} className=\{BAR_SEARCH\}>\s*<span className=\{BAR_WORDS\}>\{flow\.held \? 'Your area' : flow\.next \? searchLabelShort\(flow\.next\) : `Help search for \$\{barSeen\}`\}<\/span>/);
    expect(bar).toMatch(/<button type="button" onClick=\{openSeen\} aria-label=\{`I've seen \$\{name\}`\} className=\{BAR_SEEN\}>/);
    // The same bar whether or not they are signed in.
    expect(bar).not.toMatch(/signedIn/);
    // The owner's number is one tap from the bar where there is one, said whole to a screen reader. Share is on
    // the map's corner, and takes the number's place where there is none.
    expect(bar).toMatch(/\{phone \? \(\s*<a href=\{`tel:\$\{phone\.tel\}`\} aria-label=\{`Call \$\{callWho\}, \$\{phone\.display\}`\} className=\{ICON_BUTTON\}>/);
    expect(bar).toMatch(/<button type="button" onClick=\{share\} aria-label="Share" className=\{ICON_BUTTON\}>/);
  });

  test('the bar\'s words are whole: two lines inside the same 44px button, and a sighting said shortly', () => {
    // Beside the other buttons, "Go to where Max was seen" read "Go to where Max ..." on one line.
    expect(page).toMatch(/const BAR_WORDS = 'line-clamp-2 min-w-0 whitespace-normal text-left text-sm leading-\[1\.15\] min-\[390px\]:text-\[15px\]'/);
    expect(page).toMatch(/const BAR_SMALL = 'line-clamp-2 min-w-0 whitespace-normal text-left text-sm leading-\[1\.15\]'/);
    expect(page).toMatch(/const BAR_SEARCH = 'inline-flex h-11 min-w-0 flex-\[1\.3\] /);
    expect(page).toMatch(/const BAR_SEEN = 'inline-flex h-11 min-w-0 flex-1 /);
    // A long name is "this dog" on the bar, where there is room for few words.
    expect(phoneBranch).toMatch(/const barSeen = petName\.length > 10 \? `this \$\{species\}` : name;/);
    expect(phoneBranch).not.toMatch(/<span className="truncate">\{flow\.held/);
  });

  test('the bar does not say "search" twice: its own button goes while the card\'s is on the screen above it', () => {
    const bar = phoneBranch.slice(phoneBranch.indexOf("if (status.key === 'lost' && !isOwner && plainPage && hasGround) {"), phoneBranch.indexOf("} else if (status.key === 'lost' && !isOwner && plainPage) {"));
    expect(bar).toMatch(/\{\(\{ partSeen \}\) => \(/);
    expect(bar).toMatch(/\{!partSeen && \(\s*<button type="button" onClick=\{\(\) => openArea\(\)\} className=\{BAR_SEARCH\}>/);
    // Then "I've seen" has the bar's width and its full words, as it had before.
    expect(bar).toMatch(/\{partSeen \? \(\s*<button type="button" onClick=\{openSeen\} className=\{BAR_SEEN_WIDE\}>\s*<Eye[^>]*\/>\s*<span className="truncate">I&apos;ve seen \{seenName\}<\/span>/);
    expect(page).toMatch(/<AreaButton id=\{SEARCH_ID\} flow=\{flow\}/);
    // "On the screen" is above the tab bar and above the bar itself: a button the bar lies across is not seen.
    expect(sticky).toMatch(/const part = partId \? document\.getElementById\(partId\) : null;/);
    expect(sticky).toMatch(/setPartSeen\(entry\.intersectionRatio >= 0\.6\), \{ rootMargin: '0px 0px -120px 0px'/);
    expect(sticky).toMatch(/const inside = typeof children === 'function' \? children\(\{ partSeen \}\) : children;/);
  });

  test('a search this page cannot give ground for keeps the way to the search screen, and "I\'ve seen" for everyone', () => {
    const rest = phoneBranch.slice(phoneBranch.indexOf("} else if (status.key === 'lost' && !isOwner && plainPage) {"), phoneBranch.indexOf('} else if (placing) {'));
    expect(rest).toMatch(/<Link href=\{missionHref\} className=\{BAR_DARK\}>/);
    expect(rest).toMatch(/<span className="truncate">I&apos;ve seen \{seenName\}<\/span>/);
  });

  test('a found pet\'s call button is pinned only once the card\'s own has left the screen', () => {
    // Watching the whole block of buttons put "Call the finder" directly under "Call the finder (512) 555-0102".
    expect(page).toMatch(/<Lit id=\{narrow \? FOUND_CALL_ID : undefined\} href=\{`tel:\$\{phone\.tel\}`\}/);
    expect(phoneBranch).toMatch(/\} else if \(isFound && phone && !isOwner\) \{[\s\S]{0,400}<StickyActions watchId=\{FOUND_CALL_ID\} compact>/);
    expect(phoneBranch.match(/<StickyActions watchId=\{ACTIONS_ID\} compact>/g)).toHaveLength(1);
  });

  test('the newest sighting keeps its street: the words take a second line before they are cut', () => {
    const top = fs.readFileSync(path.join(dir, 'components', 'PhoneTop.js'), 'utf8');
    const line = top.slice(top.indexOf('export function LatestSighting'), top.indexOf('export default function PhoneTop'));
    expect(line).toMatch(/<span className="line-clamp-2 min-w-0 flex-1 text-base font-semibold leading-snug text-midnight-900">\{words\}<\/span>/);
    expect(line).not.toMatch(/className="[^"]*truncate/);
  });
});
