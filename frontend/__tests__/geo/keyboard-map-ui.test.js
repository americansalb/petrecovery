/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import KeyboardMap from '@/app/geo/components/KeyboardMap';
import { appleKeyboard, ignoreGameShortcut } from '@/app/geo/lib/mapKeyboard';

test('keyboard map pans, zooms and places without submitting the game', () => {
  const pan = jest.fn(), zoom = jest.fn(), place = jest.fn(() => ({ lat: 20, lng: 35 }));
  const gameKey = jest.fn();
  const view = render(<div onKeyDown={gameKey}><KeyboardMap interactive pan={pan} zoom={zoom} place={place}><button>Zoom control</button></KeyboardMap></div>);
  const map = screen.getByRole('group', { name: 'Guess map' });
  act(() => map.focus());
  expect(screen.getByText(/Arrow keys move ·/)).toBeVisible();
  fireEvent.keyDown(map, { key: 'ArrowLeft' });
  fireEvent.keyDown(map, { key: '+' });
  fireEvent.keyDown(map, { key: 'Enter' });
  expect(pan).toHaveBeenCalledWith(-1, 0);
  expect(zoom).toHaveBeenCalledWith(1);
  expect(place).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('20.00 latitude, 35.00 longitude');
  expect(gameKey).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
  expect(place).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(map, { key: 'Tab' });
  expect(gameKey).toHaveBeenCalledTimes(2);
  view.rerender(<KeyboardMap interactive={false} place={place}>Result</KeyboardMap>);
  fireEvent.keyDown(screen.getByRole('group', { name: 'Answer map' }), { key: 'Enter' });
  expect(place).toHaveBeenCalledTimes(1);
  view.rerender(<KeyboardMap interactive place={place}>Next round</KeyboardMap>);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

/**
 * A tap or a click focuses the map too, because it is the nearest
 * focusable thing under the pointer. That is not a keyboard player, and
 * drawing the keyboard instructions over the map for it put "Arrow keys
 * move" across the top of every phone's map the moment it was touched.
 */
test('a tap on the map does not draw the keyboard instructions over it', () => {
  render(<KeyboardMap interactive pan={jest.fn()} zoom={jest.fn()} place={jest.fn()}><span>Tiles</span></KeyboardMap>);
  const map = screen.getByRole('group', { name: 'Guess map' });
  fireEvent.pointerDown(map);
  act(() => map.focus());
  expect(screen.queryByText(/Arrow keys move ·/)).toBeNull();
  // Leaving and coming back by keyboard still gets them.
  act(() => map.blur());
  act(() => map.focus());
  expect(screen.getByText(/Arrow keys move ·/)).toBeVisible();
});

/**
 * "Space or Enter guesses too" is written under the map. A click left the
 * focus on it, and the next Enter moved the pin to the middle of the map.
 */
test('Enter after a click is left for the guess, and the arrows take it back', () => {
  const place = jest.fn(() => ({ lat: 0, lng: 0 })), gameKey = jest.fn();
  render(<div onKeyDown={gameKey}><KeyboardMap interactive pan={jest.fn()} zoom={jest.fn()} place={place}><span>Tiles</span></KeyboardMap></div>);
  const map = screen.getByRole('group', { name: 'Guess map' });
  fireEvent.pointerDown(map);
  act(() => map.focus());
  fireEvent.keyDown(map, { key: 'Enter' });
  expect(place).not.toHaveBeenCalled();
  expect(gameKey).toHaveBeenCalledTimes(1);
  expect(ignoreGameShortcut({ target: map })).toBe(false);
  fireEvent.keyDown(map, { key: 'ArrowLeft' });
  expect(screen.getByText(/Arrow keys move ·/)).toBeVisible();
  expect(ignoreGameShortcut({ target: map })).toBe(true);
  fireEvent.keyDown(map, { key: 'Enter' });
  expect(place).toHaveBeenCalledTimes(1);
  expect(gameKey).toHaveBeenCalledTimes(1);
});

test('Apple keyboard adapter wraps longitude, bounds zoom and uses the visible centre', () => {
  const mapkit = {
    Coordinate: function (latitude, longitude) { Object.assign(this, { latitude, longitude }); },
    CoordinateSpan: function (latitudeDelta, longitudeDelta) { Object.assign(this, { latitudeDelta, longitudeDelta }); },
    CoordinateRegion: function (center, span) { Object.assign(this, { center, span }); },
  };
  const mapRef = { current: { region: { center: { latitude: 80, longitude: 179 }, span: { latitudeDelta: 60, longitudeDelta: 60 } } } };
  const onPin = jest.fn();
  const keys = appleKeyboard(mapRef, mapkit, onPin);
  keys.pan(1, -1);
  expect(mapRef.current.region.center).toEqual({ latitude: 85, longitude: -171 });
  keys.zoom(1);
  expect(mapRef.current.region.span).toEqual({ latitudeDelta: 30, longitudeDelta: 30 });
  expect(keys.place()).toEqual({ lat: 85, lng: -171 });
  expect(onPin).toHaveBeenCalledWith({ lat: 85, lng: -171 });
  for (let i = 0; i < 12; i++) keys.zoom(-1);
  expect(mapRef.current.region.span).toEqual({ latitudeDelta: 150, longitudeDelta: 360 });
  mapRef.current = null;
  expect(keys.place()).toBeNull();
  expect(() => keys.pan(1, 0)).not.toThrow();
});

test('global game shortcuts leave links, controls, dialogs and keyboard maps alone', () => {
  const view = render(<div><button><span>Button child</span></button><a href="/geo">Link</a><div data-keyboard-map="steering"><span>Map child</span></div><div data-keyboard-map=""><span>Clicked map child</span></div><dialog open><p>Account form</p></dialog><p>Game background</p></div>);
  for (const label of ['Button child', 'Link', 'Map child', 'Account form']) {
    expect(ignoreGameShortcut({ target: screen.getByText(label) })).toBe(true);
  }
  expect(ignoreGameShortcut({ target: screen.getByText('Game background') })).toBe(false);
  expect(ignoreGameShortcut({ target: screen.getByText('Clicked map child') })).toBe(false);
  expect(ignoreGameShortcut({ defaultPrevented: true })).toBe(true);
  view.unmount();
});
