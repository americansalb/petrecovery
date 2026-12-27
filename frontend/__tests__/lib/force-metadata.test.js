/**
 * What a pasted link to a Rescue Force says about it
 * (app/rescue-forces/[id]/(tabs)/forceMetadata.js, docs/LINK_PREVIEWS.md).
 *
 * Forces made automatically were once given a description nobody wrote:
 * "The official rescue squad for Carpentersville. Auto-created to help
 * reunite pets with their families. Join to help coordinate local pet
 * searches!" It was still the first thing a link to the live force said on
 * 2026-12-27. A force that holds it is described as one with no
 * description is; a description someone wrote is theirs to keep.
 */

jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: { rescueForce: { findFirst: jest.fn() } } }));
jest.mock('@/app/lib/config', () => ({ __esModule: true, getBaseUrl: () => 'https://www.reunitepets.org' }));

import prisma from '@/app/lib/prisma';
import { forceMetadata } from '@/app/rescue-forces/[id]/(tabs)/forceMetadata';

const FORCE = { name: 'Carpentersville Pet Rescue', description: null, slogan: null, photoUrl: null, logoUrl: null, city: 'Carpentersville', state: 'IL', successfulReunions: 0, isActive: true };
const MACHINE = 'The official rescue squad for Carpentersville. Auto-created to help reunite pets with their families. Join to help coordinate local pet searches!';
const said = async (force) => {
  prisma.rescueForce.findFirst.mockResolvedValue(force);
  return (await forceMetadata('force-1')).description;
};

beforeEach(() => jest.clearAllMocks());

test('the old machine-written description is never what a link says', async () => {
  expect(await said({ ...FORCE, description: MACHINE })).toBe('Volunteers who search for lost pets in Carpentersville, IL.');
  expect(await said({ ...FORCE, description: MACHINE, successfulReunions: 2 })).toBe('Volunteers who search for lost pets in Carpentersville, IL. 2 pets reunited.');
  for (const text of [await said({ ...FORCE, description: MACHINE })]) expect(text).not.toMatch(/squad|Auto-created|Join to help/);
});

test('a description someone wrote is kept, and a slogan comes before it', async () => {
  expect(await said({ ...FORCE, description: 'We search the Fox River trail every weekend.' })).toBe('We search the Fox River trail every weekend.');
  expect(await said({ ...FORCE, slogan: 'No pet left behind', description: MACHINE })).toBe('No pet left behind');
  // What the report route writes for a force it makes today is plain, and stays.
  const now = 'Neighbors who search for lost pets in Carpentersville. Set up automatically when the first pet was reported here.';
  expect(await said({ ...FORCE, description: now })).toBe(now);
});

test('a force with nothing written, and one with no town', async () => {
  expect(await said(FORCE)).toBe('Volunteers who search for lost pets in Carpentersville, IL.');
  expect(await said({ ...FORCE, city: null, state: null })).toBe('Volunteers who search for lost pets.');
});
