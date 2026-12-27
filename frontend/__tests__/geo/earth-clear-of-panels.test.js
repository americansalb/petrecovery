/** @jest-environment jsdom */

/**
 * The globe sits in whatever part of the screen the panels leave
 * (app/geo/lib/useInset.js). When it does not, the answer is under the
 * list of who scored what, which on a phone on its side is where it was.
 */
import { render } from '@testing-library/react';
import { useRef } from 'react';
import { useInset } from '@/app/geo/lib/useInset';

let seen;
function Stage({ panels }) {
  const host = useRef(null);
  seen = useInset(host);
  return <div ref={host} data-host>{panels.map((at) => <div key={at.join()} data-covers data-at={at.join()} />)}</div>;
}

/** Panels as [left, top, width, height] on a screen of the size given. */
function screenOf(width, height, panels) {
  const at = (node) => (node.dataset.at ? node.dataset.at.split(',').map(Number) : [0, 0, width, height]);
  const spies = [
    ['offsetLeft', 0], ['offsetTop', 1], ['offsetWidth', 2], ['offsetHeight', 3], ['clientWidth', 2], ['clientHeight', 3],
  ].map(([name, i]) => jest.spyOn(HTMLElement.prototype, name, 'get').mockImplementation(function read() { return at(this)[i]; }));
  const parent = jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function read() { return this.parentElement; });
  render(<Stage panels={panels} />);
  [...spies, parent].forEach((spy) => spy.mockRestore());
  return seen;
}

beforeEach(() => {
  global.ResizeObserver = class { observe() {} disconnect() {} };
});
afterEach(() => { delete global.ResizeObserver; });

test('a phone: the words take the top and the scores take the bottom', () => {
  expect(screenOf(390, 664, [[0, 66, 390, 80], [0, 400, 390, 264]])).toEqual({ top: 146, right: 0, bottom: 264, left: 0 });
});

test('a desktop: the words and the scores are one column down the left', () => {
  expect(screenOf(1280, 800, [[28, 84, 486, 90], [28, 190, 486, 586]])).toEqual({ top: 0, right: 0, bottom: 0, left: 514 });
});

test('a phone on its side: a column each side would leave nothing, so the short one counts from the top', () => {
  expect(screenOf(844, 390, [[14, 60, 405, 76], [422, 0, 422, 390]])).toEqual({ top: 136, right: 422, bottom: 0, left: 0 });
});

test('a panel with nothing in it takes nothing', () => {
  expect(screenOf(390, 664, [[0, 0, 0, 0]])).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
});
