/** @jest-environment jsdom */
/**
 * "Has seen the ask" is said to whoever runs a search, about a person. So
 * the page of the person asked says it only when the ask was in front of
 * them: the tab they are looking at, the box on the screen, and nothing
 * lying over it. On a phone's first screen the ask lay under the pinned
 * bar, inside the screen's edges, and it was reported as seen.
 */
import React from 'react';
import { render, act } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import useShown from '@/app/cases/[caseNumber]/components/useShown';

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function Probe({ name, tell }) {
  const box = useShown(name, tell);
  return (
    <div>
      <div ref={box} data-testid="box">
        <p data-testid="words">Avery asked you to search it.</p>
      </div>
      <div data-testid="bar">Search the west side</div>
    </div>
  );
}

let watchers;
let onTop;
let visible;

beforeEach(() => {
  watchers = [];
  onTop = null;
  visible = 'visible';
  window.IntersectionObserver = class {
    constructor(said, options) {
      this.said = said;
      this.options = options;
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
  document.elementFromPoint = jest.fn(() => onTop);
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visible });
  // A frame is the next tick here.
  window.requestAnimationFrame = (run) => setTimeout(run, 0);
  window.cancelAnimationFrame = (id) => clearTimeout(id);
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  delete window.IntersectionObserver;
  delete document.elementFromPoint;
  delete document.visibilityState;
});

const cross = (isIntersecting) => act(() => watchers[watchers.length - 1].said([{ isIntersecting }]));
const scroll = () =>
  act(() => {
    window.dispatchEvent(new Event('scroll'));
    jest.runOnlyPendingTimers();
  });

describe('something is said to have been shown', () => {
  test('when it is on the screen, in the tab being looked at, with nothing over it', () => {
    const tell = jest.fn();
    const view = render(<Probe name="area-1" tell={tell} />);
    expect(tell).not.toHaveBeenCalled();
    expect(watchers[0].el).toBe(view.getByTestId('box'));
    expect(watchers[0].options).toEqual({ threshold: 0.5 });
    // What is at the middle of the box is the box's own words.
    onTop = view.getByTestId('words');
    cross(true);
    expect(tell).toHaveBeenCalledTimes(1);
  });

  test('not while a bar lies over it, though it is inside the screen\'s edges', () => {
    const tell = jest.fn();
    const view = render(<Probe name="area-1" tell={tell} />);
    onTop = view.getByTestId('bar');
    cross(true);
    expect(tell).not.toHaveBeenCalled();
    // Scrolling under the bar changes nothing.
    scroll();
    expect(tell).not.toHaveBeenCalled();
    // Scrolled clear of it, it is said, and once.
    onTop = view.getByTestId('box');
    scroll();
    expect(tell).toHaveBeenCalledTimes(1);
    scroll();
    cross(true);
    expect(tell).toHaveBeenCalledTimes(1);
  });

  test('not when nothing is at that point at all', () => {
    const tell = jest.fn();
    render(<Probe name="area-1" tell={tell} />);
    onTop = null;
    cross(true);
    expect(tell).not.toHaveBeenCalled();
  });

  test('not while it is off the screen, whatever is at that point', () => {
    const tell = jest.fn();
    const view = render(<Probe name="area-1" tell={tell} />);
    onTop = view.getByTestId('box');
    cross(false);
    scroll();
    expect(tell).not.toHaveBeenCalled();
    // A scroll off the screen asks the page nothing.
    expect(document.elementFromPoint).not.toHaveBeenCalled();
  });

  test('not in a tab nobody is looking at, and then when they come back to it', () => {
    const tell = jest.fn();
    const view = render(<Probe name="area-1" tell={tell} />);
    onTop = view.getByTestId('box');
    visible = 'hidden';
    cross(true);
    expect(tell).not.toHaveBeenCalled();
    visible = 'visible';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(tell).toHaveBeenCalledTimes(1);
  });

  test('nothing is watched once the search knows it was shown, and the watching ends with the box', () => {
    const tell = jest.fn();
    const view = render(<Probe name="" tell={tell} />);
    expect(watchers).toHaveLength(0);
    view.rerender(<Probe name="area-2" tell={tell} />);
    expect(watchers).toHaveLength(1);
    view.unmount();
    expect(watchers[0].gone).toBe(true);
    scroll();
    expect(tell).not.toHaveBeenCalled();
  });

  test('a browser that cannot say what is on the screen is taken at its word that the page is open', () => {
    delete window.IntersectionObserver;
    delete document.elementFromPoint;
    const tell = jest.fn();
    render(<Probe name="area-1" tell={tell} />);
    expect(tell).toHaveBeenCalledTimes(1);
  });
});

describe('who uses it', () => {
  const steps = read('app/cases/[caseNumber]/components/AreaSteps.js');

  test('the ask a person was sent, and the words written to them', () => {
    expect(steps).toMatch(/import useShown from '\.\/useShown';/);
    expect(steps).toMatch(/const box = useShown\(area\?\.askedOfMe && area\.askedSeen === false \? area\.id : '', flow\.sawAsk\);/);
    expect(steps).toMatch(/const box = useShown\(unseen\.join\(' '\), \(\) => flow\.sawWords\(unseen\)\);/);
    // One way of deciding it, not a second one beside it.
    expect(steps).not.toMatch(/IntersectionObserver/);
  });

  test('it sends nothing itself and keeps nothing', () => {
    const hook = read('app/cases/[caseNumber]/components/useShown.js');
    expect(hook).not.toMatch(/fetch\(|localStorage|sessionStorage|navigator\./);
  });
});
