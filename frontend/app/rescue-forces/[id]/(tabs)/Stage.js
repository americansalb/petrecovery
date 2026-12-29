'use client';

import { useEffect, useRef } from 'react';

/**
 * The stage a Rescue Force's page and a pet's page share: the map is the
 * page, and panels sit over it.
 *
 * On a computer wide enough the panels are a column left and a column
 * right of the map; on a narrower one they are one column on the left; on
 * a phone the map stays under the navbar and the panels ride up over it as
 * a sheet. The map is held under the universal navbar (sticky top-16),
 * never in its place (CLAUDE.md).
 *
 * The force's page and a pet's page are the same stage with different
 * panels (founder, 2026-12-27: "They have to be like a part of one"). The
 * map given here is one element that stays put while the panels change, so
 * opening a pet flies the same map in and nothing is loaded again. `scene`
 * names what the panels are showing: when it changes they slide in afresh.
 *
 * `alone`: a pet no force has yet, with no force's row above the stage.
 * `night`: a phone's sheet is midnight, for the page of an animal someone saw.
 *
 * `screen`: someone is out on an area of this pet's search, and the search
 * has the whole screen: the address is the pet's search view, which
 * app/lib/navChrome.js lists with the takeovers, so there is no bar to stay
 * under. The same map covers the screen edge to edge, and their one card
 * stands at its foot on a phone and in its corner on a computer. The map is
 * the same element as before, so nothing is loaded again. 'low': a sighting
 * is being put on the map, and on a phone the card keeps to the lower half
 * so there is map to tap.
 *
 * When the panels change in place, the column starts at its top, and the
 * new panels take the keyboard's place on the page, so someone using a
 * screen reader or the Tab key lands in what just opened.
 */
export default function Stage({ map, over = null, left, right = null, scene = 'force', alone = false, night = false, scrollLeft = false, leftClass = '', screen = false }) {
  const panels = useRef(null);
  const first = useRef(null);
  const was = useRef(scene);
  useEffect(() => {
    if (was.current === scene) return;
    was.current = scene;
    if (panels.current) panels.current.scrollTop = 0;
    first.current?.focus({ preventScroll: true });
  }, [scene]);
  return (
    <div className={screen ? 'fixed inset-0 z-40 overflow-hidden bg-midnight-100' : `lg:relative lg:min-h-[600px] lg:overflow-hidden ${alone ? 'lg:h-[calc(100vh-65px)]' : 'lg:h-[calc(100vh-121px)]'}`}>
      {/* The map: the whole stage on a computer, held under the navbar on a phone while the sheet rides over it. */}
      <div id="pet-map" className={screen ? 'absolute inset-0 isolate bg-midnight-100' : 'sticky top-16 isolate h-[40vh] min-h-[290px] bg-midnight-100 lg:absolute lg:inset-0 lg:top-0 lg:h-auto lg:min-h-0'}>
        {map}
        {over}
      </div>

      {/* The panels: a sheet on a phone, one column on a narrow computer, left and right of the map on a wide one. */}
      <div
        ref={panels}
        // The map reads this card's height, to keep their area clear of it (ForceMap.js, padding).
        data-rf-sheet={screen ? '' : undefined}
        className={
          screen
            ? `rf-quiet-scroll absolute inset-x-0 bottom-0 z-10 overflow-y-auto overscroll-contain rounded-t-[20px] bg-white shadow-[0_-6px_20px_rgba(15,23,42,0.16)] lg:inset-x-auto lg:bottom-auto lg:left-4 lg:top-4 lg:max-h-[calc(100dvh-32px)] lg:w-[384px] lg:rounded-2xl lg:bg-transparent lg:shadow-none ${screen === 'low' ? 'max-h-[52dvh]' : 'max-h-[72dvh]'}`
            : `relative z-10 -mt-4 rounded-t-[20px] ${night ? 'bg-midnight-900' : 'bg-white'} pb-28 shadow-[0_-6px_20px_rgba(15,23,42,0.16)] lg:absolute lg:bottom-4 lg:left-4 lg:top-4 lg:mt-0 lg:flex lg:w-[384px] lg:flex-col lg:gap-3 lg:overflow-y-auto lg:rounded-none lg:bg-transparent lg:pb-0 lg:shadow-none xl:static xl:contents`
        }
      >
        <div
          key={`left-${scene}`}
          ref={first}
          tabIndex={-1}
          className={screen ? 'outline-none' : `rf-left rf-from-left rf-quiet-scroll flex flex-col gap-3 px-4 outline-none lg:px-0 xl:absolute xl:bottom-4 xl:left-4 xl:top-4 xl:z-10 xl:w-[384px] ${leftClass} ${scrollLeft ? 'xl:overflow-y-auto' : ''}`}
        >
          {left}
        </div>
        {!screen && right && (
          <div key={`right-${scene}`} className="rf-from-right rf-quiet-scroll mt-3 flex flex-col gap-3 px-4 lg:mt-0 lg:px-0 xl:absolute xl:bottom-4 xl:right-4 xl:top-4 xl:z-10 xl:w-[340px] xl:overflow-y-auto">
            {right}
          </div>
        )}
      </div>
    </div>
  );
}
