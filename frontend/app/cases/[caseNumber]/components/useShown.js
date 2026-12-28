'use client';

import { useEffect, useRef } from 'react';

/**
 * Says once that something is in front of someone: the tab is the one they
 * are looking at, the thing is on the screen, and nothing lies over it.
 * `key` names the thing and is empty once the search knows it was shown.
 * The people running a search read "seen" from this ("Has seen the ask"),
 * so it is said by the screen that showed it and never because the page
 * only fetched it. Returns the ref for the element.
 *
 * Inside the screen's edges is not the same as on the screen. A phone pins
 * a bar and its tabs over the foot of the page, and on a first screen an
 * ask lay under them: the person running the search was told it had been
 * seen by someone who had not scrolled to it. So what is at the middle of
 * the box has to be the box.
 */
export default function useShown(key, tell) {
  const box = useRef(null);
  const told = useRef(tell);
  told.current = tell;
  useEffect(() => {
    const el = box.current;
    if (!key || !el) return undefined;
    let done = false;
    let frame = 0;
    let inView = typeof IntersectionObserver === 'undefined';
    const covered = () => {
      if (typeof document.elementFromPoint !== 'function') return false;
      const at = el.getBoundingClientRect();
      const top = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
      return !top || !el.contains(top);
    };
    const check = () => {
      if (done || !inView || document.visibilityState !== 'visible' || covered()) return;
      done = true;
      told.current?.();
    };
    const watch =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              inView = entries.some((e) => e.isIntersecting);
              check();
            },
            { threshold: 0.5 }
          );
    watch?.observe(el);
    // The observer speaks when the box crosses the screen's edge. A bar stops covering it without that, so a
    // scroll looks again, once a frame, and only while there is something left to say.
    const onScroll = () => {
      if (done || !inView || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        check();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      watch?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('visibilitychange', check);
    };
  }, [key]);
  return box;
}
