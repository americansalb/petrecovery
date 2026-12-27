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

const PET_PATH = '/cases/';

/** The pet the address names, or null on the force's own pages: "/cases/AUS-2026-0001" is that pet, open. */
export function petInPath(pathname) {
  if (!pathname || !pathname.startsWith(PET_PATH)) return null;
  const ref = pathname.slice(PET_PATH.length).split('/')[0];
  try {
    return decodeURIComponent(ref) || null;
  } catch {
    return ref || null;
  }
}

/** A pet's own address. */
export const petPath = (caseNumber) => `${PET_PATH}${encodeURIComponent(caseNumber)}`;

/** A click that should open in place: a plain one. With a modifier key the link opens in a new tab, as links do. */
export const plainClick = (e) => !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

