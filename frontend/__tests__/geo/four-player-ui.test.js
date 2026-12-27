/** @jest-environment jsdom */
/**
 * Four players in a room, as their phones show it: the lobby's seats and
 * teams, everybody at the top of a round, and what a round came to.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import LobbyPanel from '@/app/geo/components/rooms/LobbyPanel';
import MatchHud from '@/app/geo/components/rooms/MatchHud';
import RevealPanel, { revealHeight } from '@/app/geo/components/rooms/RevealPanel';
import StandingsPanel from '@/app/geo/components/rooms/StandingsPanel';
import { nameList, roundOutcome, teamRound } from '@/app/geo/lib/matchPresentation';
import { isOlderState } from '@/app/geo/lib/useRoom';

const NAMES = ['Ada', 'Grace', 'Mira', 'Jules'];
function table({ teams = false, count = 4, you = 0, host = 0, players = {}, room = {}, reveal = null } = {}) {
  const list = NAMES.slice(0, count).map((name, i) => ({
    id: `p${i}`, name, color: '#facc15', you: i === you, isHost: i === host, online: true, guessed: false,
    hp: 6000, score: 0, roundWins: 0, eliminated: false, team: teams ? i % 2 : null, placement: i + 1, ...players[i],
  }));
  return {
    room: { code: 'ABC234', name: 'Friday', variant: 'duel', size: 4, status: 'lobby', phase: 'lobby', roundIndex: 0, roundsTotal: 5, config: { game: 'script', time: 60, teams }, ...room },
    me: list[you] ? { ...list[you] } : null,
    players: list,
    reveal,
  };
}
const guess = (i, score, damage = 0, extra = {}) => ({ playerId: `p${i}`, score, damage, distanceKm: 100, timedOut: false, rank: 1, ...extra });
const actions = () => ({ onStart: jest.fn(), onLeave: jest.fn(), onSetup: jest.fn(), onTeam: jest.fn(), onShuffle: jest.fn(), onRemove: jest.fn() });

describe('the lobby', () => {
  test('a host alone is asked to invite, not to start', () => {
    render(<LobbyPanel state={table({ count: 1 })} {...actions()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Invite your friends');
    expect(screen.queryByRole('button', { name: /Start game/ })).toBeNull();
    expect(screen.getAllByText('Open seat')).toHaveLength(3);
  });

  test('2v2 waits for four, and a free for all starts with two', () => {
    const on = actions();
    const { rerender } = render(<LobbyPanel state={table({ teams: true, count: 3 })} {...on} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Waiting for 1 more');
    expect(screen.queryByRole('button', { name: /Start game/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Free for all' }));
    expect(on.onSetup).toHaveBeenCalledWith({ teams: false });
    rerender(<LobbyPanel state={table({ count: 2 })} {...on} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }));
    expect(on.onStart).toHaveBeenCalledTimes(1);
  });

  test('a guest swaps with somebody on the other team and cannot remove them', async () => {
    const on = actions();
    render(<LobbyPanel state={table({ teams: true, you: 1 })} {...on} />);
    expect(screen.queryByRole('button', { name: 'Free for all' })).toBeNull();
    // Their own teammate is not something to press.
    expect(screen.queryByRole('button', { name: /Jules/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Mira/ }));
    expect(screen.queryByRole('button', { name: /Remove/, hidden: true })).toBeNull();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Swap teams', hidden: true })); });
    expect(on.onTeam).toHaveBeenCalledWith({ with: 'p2' });
  });

  test('when the host has been away a while, anybody can start', () => {
    const state = table({ you: 1, room: { hostAway: true } });
    const { rerender } = render(<LobbyPanel state={state} {...actions()} />);
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument();
    rerender(<LobbyPanel state={{ ...state, room: { ...state.room, hostAway: false } }} {...actions()} />);
    expect(screen.queryByRole('button', { name: 'Start game' })).toBeNull();
    expect(screen.getByText('Waiting for Ada to start.')).toBeInTheDocument();
  });
});

describe('the top of a round', () => {
  const playing = { status: 'playing', phase: 'guessing' };
  test('a free for all shows all four, you first, in an order that does not move with health', () => {
    const order = () => within(screen.getByRole('list', { name: 'Players in this match' })).getAllByRole('listitem').map((li) => li.querySelector('.pe-side-name').textContent);
    const { rerender } = render(<MatchHud state={table({ you: 2, room: playing })} secondsLeft={40} onLeave={() => {}} />);
    expect(order()).toEqual(['You', 'Ada', 'Grace', 'Jules']);
    const later = table({ you: 2, room: playing, players: { 0: { hp: 100 }, 3: { hp: 0, eliminated: true } } });
    later.players.reverse();
    rerender(<MatchHud state={later} secondsLeft={40} onLeave={() => {}} />);
    expect(order()).toEqual(['You', 'Ada', 'Grace', 'Jules']);
    expect(screen.getByText('Out')).toBeInTheDocument();
  });
  test('a 2v2 shows two teams with one health bar each, yours first', () => {
    const { container } = render(<MatchHud state={table({ teams: true, you: 1, room: playing, players: { 1: { hp: 4200 }, 3: { hp: 4200 } } })} secondsLeft={40} onLeave={() => {}} />);
    const teams = [...container.querySelectorAll('[data-team]')].map((el) => [el.dataset.team, el.dataset.teamHp]);
    expect(teams).toEqual([['1', '4200'], ['0', '6000']]);
    expect(screen.getByText('You and Jules')).toBeInTheDocument();
  });
});

describe('what a round came to', () => {
  const room = { status: 'playing', phase: 'reveal' };
  const reveal = { guesses: [guess(0, 900), guess(1, 4000), guess(2, 3100), guess(3, 0, 0, { timedOut: true })], scriptAnswer: { name: 'Lao', endonym: '' } };
  test('a team is its better guess', () => {
    const hurt = { ...reveal, guesses: [guess(0, 900, 900), guess(1, 4000), guess(2, 3100, 900), guess(3, 0, 0, { timedOut: true })] };
    const state = table({ teams: true, room, reveal: hurt, players: { 0: { hp: 5100 }, 2: { hp: 5100 } } });
    expect(teamRound(state).map((t) => [t.name, t.best, t.damage, t.hp, t.rows.map((r) => r.player.name)])).toEqual([
      ['Orange', 4000, 0, 6000, ['Grace', 'Jules']],
      ['Blue', 3100, 900, 5100, ['Mira', 'Ada']],
    ]);
    expect(roundOutcome(state)).toMatchObject({ title: 'Orange takes the round.', tone: 'rival' });
    expect(roundOutcome(table({ teams: true, you: 3, room, reveal }))).toMatchObject({ title: 'Your team took the round.', tone: 'win' });
  });
  test('teams on the same score tie, and a round nobody scored is nobody\'s', () => {
    expect(roundOutcome(table({ teams: true, room, reveal: { guesses: [guess(0, 500), guess(1, 500)] } })).title).toBe('The teams tied.');
    expect(roundOutcome(table({ teams: true, room, reveal: { guesses: [guess(0, 0), guess(1, 0)] } })).title).toBe('No points this round.');
  });
  test('being knocked out is said before a missing pin', () => {
    const state = table({ you: 3, room, players: { 3: { hp: 0, eliminated: true } }, reveal: { guesses: [guess(0, 4000), guess(3, 0, 4000, { timedOut: true, rank: 2 })] } });
    expect(roundOutcome(state).title).toBe('You are out.');
  });
  test('the panel grows with the players in it and only the host can skip', () => {
    const four = table({ room, reveal });
    expect(revealHeight(four)).toBeGreaterThan(revealHeight(table({ count: 2, room, reveal: { ...reveal, guesses: reveal.guesses.slice(0, 2) } })));
    const { rerender } = render(<RevealPanel state={four} secondsLeft={9} onNext={() => {}} onReact={() => {}} />);
    expect(screen.getByRole('button', { name: 'Start the next round now' })).toBeInTheDocument();
    expect(screen.getByText('No guess')).toBeInTheDocument();
    rerender(<RevealPanel state={table({ you: 1, room, reveal })} secondsLeft={9} onNext={() => {}} onReact={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Start the next round now' })).toBeNull();
  });
});

test('a finished 2v2 belongs to the team, both players of it', () => {
  const players = { 0: { hp: 0, eliminated: true, placement: 2 }, 2: { hp: 0, eliminated: true, placement: 2 }, 1: { hp: 3000, placement: 1 }, 3: { hp: 3000, placement: 1 } };
  const room = { status: 'finished', phase: 'finished' };
  const { rerender } = render(<StandingsPanel state={table({ teams: true, you: 3, room, players })} onRematch={() => {}} onLeave={() => {}} />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your team won');
  rerender(<StandingsPanel state={table({ teams: true, you: 0, room, players })} onRematch={() => {}} onLeave={() => {}} />);
  expect(screen.getByRole('heading', { level: 1 })).not.toHaveTextContent('Your team won');
  expect(screen.getByRole('button', { name: /Play again/ })).toBeInTheDocument();
});

test('names read the way a person would say them', () => {
  const { players } = table();
  expect(nameList(players, { cap: true })).toBe('You, Grace, Mira and Jules');
  expect(nameList(players.slice(1, 3))).toBe('Grace and Mira');
  expect(nameList(players.slice(1, 2))).toBe('Grace');
});

describe('an answer that arrives late', () => {
  const at = (version, roundIndex, phase) => ({ room: { version, roundIndex, phase } });
  test.each([
    ['an older version', at(4, 1, 'guessing'), at(3, 1, 'guessing'), true],
    ['the same version, back a phase', at(4, 1, 'reveal'), at(4, 1, 'guessing'), true],
    ['the same version, back a round', at(4, 2, 'loading'), at(4, 1, 'reveal'), true],
    ['the same version again', at(4, 1, 'guessing'), at(4, 1, 'guessing'), false],
    ['the next round', at(4, 1, 'reveal'), at(5, 2, 'loading'), false],
    ['the first answer', null, at(1, -1, 'lobby'), false],
  ])('%s', (_, previous, next, older) => { expect(isOlderState(previous, next)).toBe(older); });
});
