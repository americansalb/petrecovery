'use client';

import { useEffect } from 'react';

/**
 * Keep the screen on while `active`.
 *
 * A round is sixty seconds of looking at a sentence or a photograph
 * without touching anything, and thirty is a common phone's limit: the
 * screen went dark, the browser stopped polling, and the player was
 * marked away in the middle of their own guess. The browser drops the
 * lock whenever the tab is hidden, so it is asked for again on return.
 * Where there is no such thing (older Safari), nothing happens.
 */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !navigator.wakeLock?.request) return undefined;
    let lock = null;
    let done = false;
    const hold = async () => {
      if (done || document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (done) next.release().catch(() => {});
        else lock = next;
      } catch {
        /* Low battery, or not allowed here. The game plays on. */
      }
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', hold);
      lock?.release?.().catch(() => {});
    };
  }, [active]);
}
