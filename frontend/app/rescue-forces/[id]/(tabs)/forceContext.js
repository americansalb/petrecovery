'use client';

/**
 * What every part of a Rescue Force's page shares, set by ./ForceShell.js:
 * the force, its members and pets, who is looking, the Lost / Found /
 * Reunited filters, duty, and the ways to join, share and open a sheet.
 */

import { createContext, useContext } from 'react';

export const ForceContext = createContext(null);

export function useForce() {
  return useContext(ForceContext);
}
