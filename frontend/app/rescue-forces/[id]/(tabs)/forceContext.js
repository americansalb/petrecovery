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

/**
 * A pet's search view: its page while someone is out on an area of its
 * search, with the whole screen. The address is the pet's with one more
 * step, "/cases/AUS-2026-0001/search", so `petInPath` reads the pet from it
 * as from the pet's page, and app/lib/navChrome.js lists it with the
 * takeovers. The pet's page puts it in the address and takes it out
 * (app/cases/[caseNumber]/components/useSearchView.js). No link is built
 * to it: it holds only for someone who has an area, and a link opens on
 * what it is about.
 */
const SEARCH_VIEW = 'search';
export const searchViewPath = (caseNumber) => `${petPath(caseNumber)}/${SEARCH_VIEW}`;
export function inSearchView(pathname) {
  if (!pathname || !pathname.startsWith(PET_PATH)) return false;
  const parts = pathname.slice(PET_PATH.length).split('/');
  return parts.length === 2 && Boolean(parts[0]) && parts[1] === SEARCH_VIEW;
}

/** A click that should open in place: a plain one. With a modifier key the link opens in a new tab, as links do. */
export const plainClick = (e) => !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/**
 * "Take this area", asked by the slide on the force's page and done by the
 * pet's page once it has opened in place (CasePageClient.js). It is kept
 * here, in this tab's memory, and never in the address: the address is
 * what gets copied and sent, and a link must not take an area for whoever
 * opens it. Read once, and forgotten after a few seconds if the pet never
 * opened.
 */
const TAKE_KEPT_MS = 15000;
let take = null;
export function askTake(caseNumber) {
  take = caseNumber ? { caseNumber, at: Date.now() } : null;
}
export function takeAsked(caseNumber) {
  const mine = take && take.caseNumber === caseNumber && Date.now() - take.at < TAKE_KEPT_MS;
  if (mine || (take && Date.now() - take.at >= TAKE_KEPT_MS)) take = null;
  return Boolean(mine);
}
