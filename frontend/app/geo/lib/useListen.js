'use client';

import { useEffect, useState } from 'react';
import { loadGeoConfig } from './serverConfig';

/**
 * Is Listen open? null until the server has said, then yes or no
 * (server/listen.js). A screen that cannot find out leaves Listen off:
 * a game that might not start is worse than one not mentioned.
 */
export function useListen() {
  const [open, setOpen] = useState(null);
  useEffect(() => {
    let live = true;
    loadGeoConfig({ shouldStop: () => !live })
      .then((data) => live && data && setOpen(Boolean(data.games?.listen)))
      .catch(() => live && setOpen(false));
    return () => {
      live = false;
    };
  }, []);
  return open;
}
