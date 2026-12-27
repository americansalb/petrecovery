/** @jest-environment jsdom */

/**
 * The product is a game. The interface was a directory of features.
 *
 * Founder, 2026-09-22: "the entire interface feels poorly designed...
 * like the person that made it does not know the purpose of the app but
 * only each individual feature." Photographed on a production build,
 * that sentence has four screens behind it:
 *
 *   The front door carried two Multiplayer controls side by side - the
 *   navigation tab and an in-page Solo/Multiplayer toggle - both ending
 *   at /geo/rooms, on the one screen where the only thing a stranger
 *   should have to decide is Street or Script.
 *
 *   Profile's Record tab was five headings over five zeros for
 *   everybody who had not played: three identical "Unplaced, 0 of 5
 *   placement games" cards, one per ladder, then "No rated games yet",
 *   "None yet", "0 Street rounds today".
 *
 *   Rankings opened on a grid of six league emblems above a table with
 *   nobody in it, explaining a rating a first-time visitor has no way
 *   to have.
 *
 *   Opening a room refused until the host typed a name, with the button
 *   dead until they did, and then asked them to sign in anyway - the
 *   same "we don't make it easy" the sign-in card had.
 *
 * These pin the fixes. Each one fails if the screen goes back to
 * listing what exists instead of doing what it is for.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import GameMenu from '@/app/geo/components/home/GameMenu';
import ProfileClient from '@/app/geo/components/ProfileClient';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  usePathname: () => '/geo',
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/app/geo/lib/profile', () => ({
  ensureProfile: jest.fn(async () => ({})),
  profileHeaders: () => ({}),
}));
jest.mock('@/app/geo/lib/savedGame', () => ({ latestSavedGame: async () => null }));
const mockConfig = { providers: { apple: { configured: true } } };
jest.mock('@/app/geo/lib/serverConfig', () => ({ loadGeoConfig: async () => mockConfig }));
jest.mock('@/app/geo/lib/appleMapKit', () => ({ initializeMapKit: jest.fn(async () => {}) }));
const { ensureProfile } = require('@/app/geo/lib/profile');

const answer = (data) => ({ ok: true, json: async () => data });

afterEach(() => { jest.clearAllMocks(); });

describe('the front door', () => {
  beforeEach(() => {
    global.fetch = jest.fn(async () => answer({}));
  });

  test('offers multiplayer once, not twice', async () => {
    await act(async () => { render(<GameMenu />); });
    // The navigation owns the tab; the page used to hold a second
    // control with the same word going to the same place.
    const toggle = screen.queryByRole('group', { name: 'Play with' });
    expect(toggle).toBeNull();
    expect(screen.queryByRole('button', { name: /Multiplayer/ })).toBeNull();
  });

  const games = () => screen.getAllByRole('button', { name: /^Play (Script|Street|Listen)\./ });

  test('every game is a button that says Play, with one line on what you do in it', async () => {
    // Founder, 2026-12-27, of the names alone with one Play button under
    // them: "I didn't realize that they were buttons to play... I didn't
    // understand that they were games."
    await act(async () => { render(<GameMenu />); });
    expect(games().map((b) => b.dataset.playGame)).toEqual(['script', 'street']);
    for (const button of games()) {
      expect(button).toHaveTextContent(/Play$/);
      expect(button.querySelector('.pe-game-card-line').textContent.length).toBeGreaterThan(10);
      expect(button).not.toHaveAttribute('aria-pressed');
    }
  });

  test('pressing a game starts that game, with nothing to choose first', async () => {
    for (const [name, url] of [[/^Play Script\./, /^\/geo\/script\/play\?/], [/^Play Street\./, /^\/geo\/play\?/]]) {
      mockPush.mockClear();
      const view = render(<GameMenu />);
      await act(async () => {});
      fireEvent.click(screen.getByRole('button', { name }));
      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush.mock.calls[0][0]).toMatch(url);
      // One press is one game, however many times it is tapped.
      for (const button of games()) expect(button).toBeDisabled();
      view.unmount();
    }
  });

  test('Listen is a third game once it can be played, and is not mentioned before', async () => {
    const before = render(<GameMenu />);
    await act(async () => {});
    expect(before.container).not.toHaveTextContent(/Listen/);
    before.unmount();
    mockConfig.games = { listen: true };
    mockPush.mockClear();
    await act(async () => { render(<GameMenu />); });
    fireEvent.click(screen.getByRole('button', { name: /^Play Listen\./ }));
    expect(mockPush.mock.calls[0][0]).toMatch(/^\/geo\/listen\/play\?/);
    delete mockConfig.games;
  });

  test('the way to play with somebody is named for what it does', async () => {
    await act(async () => { render(<GameMenu />); });
    expect(screen.getByRole('link', { name: /Play with friends/ })).toHaveAttribute('href', '/geo/rooms');
  });
});

describe("a profile with nothing in it", () => {
  const blank = {
    ok: true,
    signedIn: false,
    name: 'Player',
    points: 0,
    ratings: {},
    recent: [],
    badges: [],
    usage: { rounds: 0 },
  };

  const renderProfile = async (profile) => {
    // The page asks ensureProfile for the player, not the API directly.
    ensureProfile.mockResolvedValue(profile);
    global.fetch = jest.fn(async () => answer({ shop: { points: 0, items: [] } }));
    await act(async () => { render(<ProfileClient />); });
  };

  test('says how a record is started instead of listing five empty sections', async () => {
    await renderProfile(blank);
    expect(await screen.findByText(/after your first game/)).toBeInTheDocument();
    // The three identical Unplaced cards, one per ladder, are the thing
    // this replaces.
    expect(screen.queryByText('Unplaced')).toBeNull();
    expect(screen.queryByText(/No rated games yet/)).toBeNull();
    expect(screen.getByRole('link', { name: /Play a game/ })).toHaveAttribute('href', '/geo');
  });

  test('the real record comes back the moment there is one', async () => {
    await renderProfile({ ...blank, usage: { rounds: 3 } });
    expect((await screen.findAllByText('Unplaced')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/after your first game/)).toBeNull();
  });

  test('points outlive the day, so yesterday still counts', async () => {
    // usage.rounds is today's meter and resets overnight. Somebody who
    // played yesterday, never got within 100 km of anything and has
    // not touched a rated game would otherwise be told this morning
    // that their record had not started.
    await renderProfile({ ...blank, points: 46, usage: { rounds: 0 } });
    expect(await screen.findByRole('tabpanel')).toBeInTheDocument();
    expect(screen.queryByText(/after your first game/)).toBeNull();
  });

  test('one badge is a record too', async () => {
    await renderProfile({
      ...blank,
      badges: [{ countryCode: 'JP', flag: '🇯🇵', name: 'Japan', bestKm: 12 }],
    });
    expect(await screen.findByText('Japan')).toBeInTheDocument();
    expect(screen.queryByText(/after your first game/)).toBeNull();
  });
});

test('Rankings opens on the board, not on a legend for a rating nobody has', () => {
  const fs = require('fs');
  const path = require('path');
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/geo/leaderboard/page.js'),
    'utf8',
  );
  // RankPath draws the six leagues. It belongs with the explanation it
  // is a legend for, inside the disclosure, not above the table.
  const details = src.indexOf('How rating works');
  const closes = src.indexOf('</details>', details);
  const emblems = src.indexOf('<RankPath />');
  expect(emblems).toBeGreaterThan(details);
  expect(emblems).toBeLessThan(closes);
  // And only there.
  expect(src.split('<RankPath />').length - 1).toBe(1);
});
