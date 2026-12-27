/** @jest-environment jsdom */

/**
 * Listen's Play button (components/listen/ClipPlayer.js). A browser only
 * lets sound start from a press, so the first round waits for one and the
 * rounds after it start by themselves.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ClipPlayer from '@/app/geo/components/listen/ClipPlayer';
import { allowSound } from '@/app/geo/lib/clipAudio';

let played;
let refuse;
// One element for the whole page, as in the browser (lib/clipAudio.js).
const audio = Object.assign(new EventTarget(), {
  duration: 2,
  currentTime: 0,
  pause: jest.fn(),
  play: async () => {
    if (refuse) throw Object.assign(new Error('no'), { name: refuse });
    played.push(audio.src);
  },
});
global.Audio = function Audio() { return audio; };

beforeEach(() => {
  allowSound(false);
  played = [];
  refuse = null;
  audio.pause.mockClear();
  let made = 0;
  URL.createObjectURL = jest.fn((blob) => blob.clip || `blob:silence-${made++}`);
  URL.revokeObjectURL = jest.fn();
  global.fetch = jest.fn(async (url) => ({ ok: true, blob: async () => ({ clip: `blob:${/t=(\w+)&n=(\d)/.exec(url).slice(1).join('-')}` }) }));
});

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const end = async () => { act(() => { audio.dispatchEvent(new Event('ended')); }); await settle(); };

test('waits for a press, then plays every sentence in order and offers it again', async () => {
  render(<ClipPlayer token="one" clips={2} auto />);
  await settle();
  expect(played).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await settle();
  expect(screen.getByRole('status')).toHaveTextContent('Sentence 1 of 2');
  await end();
  expect(screen.getByRole('status')).toHaveTextContent('Sentence 2 of 2');
  await end();
  expect(played).toEqual(['blob:one-0', 'blob:one-1']);
  expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument();
  // Each sentence was asked for once.
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('after the first press a new round starts by itself, and stops when it is over', async () => {
  const first = render(<ClipPlayer token="one" clips={1} auto />);
  await settle();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await settle();
  first.unmount();
  expect(audio.pause).toHaveBeenCalled();
  render(<ClipPlayer token="two" clips={1} auto />);
  await settle();
  expect(played).toEqual(['blob:one-0', 'blob:two-0']);
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
});

test('the answer never starts by itself', async () => {
  render(<ClipPlayer token="one" clips={1} auto />);
  await settle();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await settle();
  render(<ClipPlayer token="answer" clips={1} />);
  await settle();
  expect(played).not.toContain('blob:answer-0');
});

test('a browser that refuses sound leaves the Play button, not an error', async () => {
  render(<ClipPlayer token="one" clips={1} auto />);
  await settle();
  refuse = 'NotAllowedError';
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await settle();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
});

test('audio that does not arrive says so, and Try again asks for it again', async () => {
  const good = global.fetch;
  global.fetch = jest.fn(async () => ({ ok: false }));
  render(<ClipPlayer token="one" clips={1} auto />);
  await settle();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await settle();
  expect(screen.getByRole('alert')).toHaveTextContent('The audio did not load.');
  global.fetch = good;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await settle();
  expect(played).toContain('blob:one-0');
});
