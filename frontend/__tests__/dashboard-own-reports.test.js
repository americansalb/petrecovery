/** @jest-environment jsdom */
/**
 * The dashboard (app/dashboard/page.js), rendered: an owner's own missing
 * pet leads the page whether or not they ever saved a profile for it.
 *
 * Testing found an owner who reported Pip, with no saved pet profile, saw
 * nothing about Pip: the missing-pet cards were built from saved profiles
 * alone. The owner's open lost reports are in `missions` (isOwner), and
 * now lead the page too, each with a way into the search.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('next-auth/react', () => ({ __esModule: true, useSession: () => ({ data: { user: { id: 'u-avery', name: 'Avery Stone' } }, status: 'authenticated' }) }));
jest.mock('next/navigation', () => ({ __esModule: true, useRouter: () => ({ push: jest.fn() }), useSearchParams: () => ({ get: () => null }) }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, className }) => <a href={href} className={className}>{children}</a> }));

import DashboardPage from '@/app/dashboard/page';

const mission = (over = {}) => ({
  id: 'case-pip', missionNumber: 'AUS-2026-0042', petName: 'Pip', petSpecies: 'DOG', petPhotoUrl: null,
  hoursMissing: 50, sightings: 2, status: 'IN_PROGRESS', isOwner: true, squadsHelping: [], totalVolunteers: 0, ...over,
});

function serve(data) {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ user: { firstName: 'Avery' }, pets: [], squads: [], missions: [], nearbyAlerts: [], activeSearches: [], forcePets: [], ...data }) }));
}

afterEach(() => {
  delete global.fetch;
});

test('an owner who reported Pip and saved no profile sees Pip first, with the search one tap away', async () => {
  serve({ missions: [mission()] });
  render(<DashboardPage />);
  expect(await screen.findByText('Pip has been missing 2d')).toBeTruthy();
  expect(screen.getByText("Pip still isn't home.")).toBeTruthy();
  expect(screen.getByText(/Mission AUS-2026-0042 · 2 sightings/)).toBeTruthy();
  // Their search is run from Pip's own page (founder, 2026-12-28: "Pet page links"): the button opens it, not another screen.
  const open = screen.getByText('Open search').closest('a');
  expect(open.getAttribute('href')).toBe('/cases/AUS-2026-0042');
  // The card itself opens the same page.
  expect(screen.getByText('Pip has been missing 2d').closest('a').getAttribute('href')).toBe('/cases/AUS-2026-0042');
});

test('a saved pet with an open report is shown once, by its profile', async () => {
  serve({
    pets: [{ id: 'pet-pip', name: 'Pip', species: 'DOG', primaryPhotoUrl: null, hasPhoto: false, missing: { caseId: 'case-pip', caseNumber: 'AUS-2026-0042', status: 'IN_PROGRESS', hoursMissing: 50 } }],
    missions: [mission()],
  });
  render(<DashboardPage />);
  expect(await screen.findByText('Pip has been missing 2d')).toBeTruthy();
  expect(screen.getAllByText('Open search')).toHaveLength(1);
});

test('a search someone else owns is not shown as the person\'s own missing pet', async () => {
  serve({ missions: [mission({ isOwner: false, myAreas: 4 })], pets: [{ id: 'pet-bo', name: 'Bo', species: 'CAT', primaryPhotoUrl: null, hasPhoto: true, missing: null }] });
  render(<DashboardPage />);
  expect(await screen.findByText('Searches you joined')).toBeTruthy();
  expect(screen.queryByText('Open search')).toBeNull();
  expect(screen.getByText(/you searched 4 areas/)).toBeTruthy();
});

test('an owner with an open lost report is not told they have no animal: the reported pet is counted', async () => {
  // The page said "You haven't added an animal yet" right under "Pip has been missing 3d" (2026-11-17).
  serve({ missions: [mission()] });
  render(<DashboardPage />);
  expect(await screen.findByText('Your animals')).toBeTruthy();
  expect(screen.queryByText(/haven.t added an animal yet/)).toBeNull();
  // Pip has a row of their own under "Your animals", which opens the report: it is Pip's record.
  const row = screen.getByText('Missing 2d').closest('a');
  expect(row.getAttribute('href')).toBe('/cases/AUS-2026-0042');
  expect(row.textContent).toMatch(/Pip/);
});

test('someone with no animal and no report of their own is still asked to add one', async () => {
  serve({ missions: [mission({ isOwner: false, myAreas: 1 })] });
  render(<DashboardPage />);
  expect(await screen.findByText(/haven.t added an animal yet/)).toBeTruthy();
});
