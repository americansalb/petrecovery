'use client';

/**
 * Whether a search has the whole screen right now.
 *
 * The chrome policy (app/lib/navChrome.js) is decided by the address, and
 * an immersive route removes the whole bar. One takeover is not an address:
 * someone out on an area of a pet's search has the map as their screen and
 * their controls on it, on the pet's own page, until they say the area was
 * searched or go back to the page. The page says so here, and the bars read
 * it beside the policy.
 *
 * One switch, set by the pet's page alone (`usePetView`), and it always
 * comes with a visible way back out: the pill on the map that names the
 * pet's page.
 */
import { useSyncExternalStore } from 'react';

let on = false;
const heard = new Set();

export function setTakeover(next) {
  const now = Boolean(next);
  if (on === now) return;
  on = now;
  heard.forEach((hear) => hear());
}

const listen = (hear) => {
  heard.add(hear);
  return () => heard.delete(hear);
};

/** True while a search has the screen. False on the server and on the first paint. */
export function useTakeover() {
  return useSyncExternalStore(listen, () => on, () => false);
}
