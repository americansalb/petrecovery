'use client';

/**
 * A pet's search view: when the page is the map and one card.
 *
 * Founder, 2026-12-27, of the screen someone has while out on an area:
 * "when actively sarchign it needs to be simple", "i just need quick access
 * to my controls and see my location". 2026-12-28, of the pet's page with
 * every panel still on it: "there are stil la lot of distrcting text is
 * this the immersigve sarch view". And of the view shown to him for it:
 * "Build search view".
 *
 * The view is an address, /cases/<caseNumber>/search, and nothing else: no
 * state of its own says the bars are gone. app/lib/navChrome.js lists the
 * address with the takeovers, so the top bar, the phone's tab bar, the
 * footer and the owner's strip step aside by the one rule they already
 * follow, and come back the moment the address is the pet's page again.
 *
 * - It begins when an area is taken on this page: the address is put in
 *   place with history.pushState, so nothing is loaded and the browser's
 *   Back is the way out. `enter` does the same for the "Search view" pill.
 * - A page opened by someone who already has an area stays the page. A
 *   link opens on what it is about (a word, an ask, a sighting), and the
 *   pill is one tap away.
 * - `leave` is the pill that names the pet's page. Where this page put the
 *   address in place it steps back over it, so the pill and the browser's
 *   Back are one way out. Where the address was opened some other way (a
 *   phone reading the tab again) the pet's page takes its place.
 * - `leaveTo` is for a part of the pet's page asked for from the view (the
 *   flyers, under More): the page comes back and the browser goes to that
 *   part, as the part's own link does on the page.
 * - The address holds only for someone out on an area. Once the page knows
 *   (`known`: the pet, then the search's own board) anyone else is on the
 *   pet's page: a link someone copied, an area since searched or given up.
 *   Until it knows, the screen waits in the view, with the way out on it.
 *
 * `ready`: the search's board has been read. `step`: the step of the search
 * this person is at (useAreaSearch.js).
 */

import { useCallback, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { petInPath, petPath, searchViewPath, inSearchView } from '@/app/rescue-forces/[id]/(tabs)/forceContext';

/** Out on an area: it is theirs, or they have just said it was searched and are being asked how it went. */
export const isOut = (step) => step === 'taken' || step === 'debrief';

// How long a step back is waited for before the pill works again.
const BACK_MS = 1500;
// A part of the page asked for from the view: looked for this often, this many times, once the page is back.
const PART_MS = 50;
const PART_TRIES = 40;
// A step back puts the page where it was scrolled to before, a moment after it lands: the part is gone to again.
const PART_SETTLE_MS = 160;

export default function useSearchView({ ready = false, step = 'look', known = false } = {}) {
  const pathname = usePathname() || '';
  const atView = inSearchView(pathname);
  const out = isOut(step);

  const enter = useCallback(() => {
    if (typeof window === 'undefined') return;
    const ref = petInPath(window.location.pathname);
    if (!ref || inSearchView(window.location.pathname)) return;
    // Marked as this page's own step, so leaving can step back over it. What the address asked for (?search=,
    // ?talk=, ?seen=) stays on the step before, and is not carried into the view.
    window.history.pushState({ rfView: true }, '', searchViewPath(ref));
  }, []);

  // One step back is asked for once: a second tap, or the search read again, must not step back twice.
  const leaving = useRef(false);
  useEffect(() => {
    if (!atView) leaving.current = false;
  }, [atView]);
  const leave = useCallback(() => {
    if (typeof window === 'undefined' || leaving.current || !inSearchView(window.location.pathname)) return;
    if (window.history.state?.rfView) {
      leaving.current = true;
      window.history.back();
      // A browser that did not step back leaves the pill working.
      window.setTimeout(() => {
        leaving.current = false;
      }, BACK_MS);
    } else {
      window.history.replaceState(null, '', petPath(petInPath(window.location.pathname)));
    }
  }, []);

  // A part of the pet's page (the element with this id), asked for from the view: the page comes back, and once
  // it has drawn that part the browser goes to it. Setting the address's own "#part" is what the part's link
  // does on the page, so whatever opens on that link opens here too.
  const leaveTo = useCallback(
    (id) => {
      if (typeof window === 'undefined' || !id) return;
      leave();
      let tries = 0;
      const go = () => {
        tries += 1;
        if (!inSearchView(window.location.pathname) && document.getElementById(id)) {
          window.location.hash = id;
          // Seen in a browser: after a step back the page stayed at its top, with the part opened far below.
          window.setTimeout(() => document.getElementById(id)?.scrollIntoView?.({ block: 'start' }), PART_SETTLE_MS);
        } else if (tries < PART_TRIES) window.setTimeout(go, PART_MS);
      };
      window.setTimeout(go, PART_MS);
    },
    [leave]
  );

  // An area taken here, now: the search takes the screen. The step before must be one this page showed, so a
  // page that opens on an area already taken stays the page.
  const was = useRef(null);
  useEffect(() => {
    const before = was.current;
    was.current = ready ? step : null;
    if (before && !isOut(before) && out) enter();
  }, [ready, step, out, enter]);

  // The address without an area to be out on: the pet's page.
  useEffect(() => {
    if (atView && known && !out) leave();
  }, [atView, known, out, leave]);

  return {
    // The address is the view's.
    atView,
    out,
    // The view is what the page draws: for someone out on an area, and while the page does not know yet.
    on: atView && (out || !known),
    enter,
    leave,
    leaveTo,
  };
}
