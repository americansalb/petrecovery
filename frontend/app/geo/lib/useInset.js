'use client';

import { useEffect, useRef, useState } from 'react';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const same = (a, b) => a.length === b.length && a.every((node, i) => node === b[i]);

/** Where a node is in the host, without the transform it may be arriving on. */
function placeOf(node, host) {
  let top = 0;
  let left = 0;
  for (let n = node; n && n !== host; n = n.offsetParent) {
    top += n.offsetTop;
    left += n.offsetLeft;
  }
  return { top, left, right: left + node.offsetWidth, bottom: top + node.offsetHeight, width: node.offsetWidth };
}

/**
 * How much of each edge the panels lying over the globe take, so the globe
 * can sit in what is left of the screen. A panel says so itself with
 * `data-covers`: one that runs most of the way across takes a strip off the
 * top or the bottom, and a column takes one off its side. Two columns that
 * leave no room between them (a phone on its side) are not both columns:
 * the shorter one is counted from the top.
 */
export function useInset(hostRef) {
  const [inset, setInset] = useState(NONE);
  const watched = useRef({ nodes: [], observer: null });
  // Every render: panels come and go with the round, and this is one
  // query unless they have.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    const nodes = [...host.querySelectorAll('[data-covers]')];
    if (watched.current.observer && same(nodes, watched.current.nodes)) return;
    watched.current.observer?.disconnect();
    const measure = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      const next = { ...NONE };
      const seats = nodes.map((node) => placeOf(node, host)).filter((at) => at.width && at.bottom > at.top);
      const lefts = seats.filter((at) => at.width <= width * 0.62 && at.left + at.right < width);
      const rights = seats.filter((at) => at.width <= width * 0.62 && at.left + at.right >= width);
      const reach = (list, far) => Math.max(0, ...list.map(far));
      const tall = (list) => reach(list, (at) => at.bottom - at.top);
      const facing = lefts.length && rights.length && reach(lefts, (at) => at.right) + reach(rights, (at) => width - at.left) > width * 0.7;
      const over = !facing ? [] : tall(lefts) < tall(rights) ? lefts : rights;
      for (const at of seats) {
        if (over.includes(at)) next.top = Math.max(next.top, at.bottom);
        else if (at.width > width * 0.62) {
          if (at.top + at.bottom < height) next.top = Math.max(next.top, at.bottom);
          else next.bottom = Math.max(next.bottom, height - at.top);
        } else if (at.left + at.right < width) next.left = Math.max(next.left, at.right);
        else next.right = Math.max(next.right, width - at.left);
      }
      setInset((was) => (Object.keys(next).every((side) => Math.abs(was[side] - next[side]) < 2) ? was : next));
    };
    const observer = new ResizeObserver(measure);
    [host, ...nodes].forEach((node) => observer.observe(node));
    watched.current = { nodes, observer };
    measure();
  });
  useEffect(() => () => {
    watched.current.observer?.disconnect();
    watched.current = { nodes: [], observer: null };
  }, []);
  return inset;
}
