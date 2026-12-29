/** @jest-environment node */
/**
 * The admin's list of reports can be filtered (founder, 2026-12-29: "the
 * pageneeds to be fixed i cxant use filterws"). Two faults stood behind it:
 * the page was taken away for every letter typed, so a box lost the cursor
 * after one, and the route did not read the city or the state.
 */
import { readFileSync } from 'fs';
import path from 'path';
import { getServerSession } from 'next-auth';

const mockDb = { case: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) } };
jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: mockDb }));
jest.mock('next-auth', () => ({ getServerSession: jest.fn(async () => ({ user: { id: 'a', role: 'ADMIN' } })) }));
jest.mock('@/app/lib/auth', () => ({ authOptions: {} }));
jest.mock('@/app/lib/authz', () => ({ isAdmin: jest.fn(async () => true) }));
jest.mock('@/lib/logging', () => ({ logEvent: jest.fn(async () => {}) }));

import { placeWhere } from '@/app/lib/reportPlace';

const page = readFileSync(path.join(__dirname, '..', 'app/admin/missions/page.js'), 'utf8');
/** Whether an address passes, the way the database would say. */
const passes = (address, text) => {
  const one = (c) => (c.OR ? c.OR.some(one) : test1(address, c.lastSeenAddress));
  const test1 = (a, f) => (f.endsWith !== undefined ? a.endsWith(f.endsWith) : f.mode ? a.toLowerCase().includes(f.contains.toLowerCase()) : a.includes(f.contains));
  return placeWhere(text).every(one);
};

describe('a place, however the address writes it', () => {
  const SHORT = 'Zilker Park, Austin, TX 78704';
  const LONG = 'Andrew Zilker Road, Austin, Travis County, Texas, 78703, United States';
  test.each(['austin', 'TX', 'tx', 'Texas', 'Austin, TX', 'austin, texas', ' zilker '])('"%s" finds both', (text) => {
    expect(passes(SHORT, text)).toBe(true);
    expect(passes(LONG, text)).toBe(true);
  });
  test('another state is not found by its letters inside a word', () => {
    expect(passes('4 Main Street, Indian Hills, CO 80454', 'IN')).toBe(false);
    expect(passes('4 Main Street, Gary, IN', 'IN')).toBe(true);
    expect(passes(SHORT, 'Tulsa')).toBe(false);
  });
  test('nothing typed asks for nothing', () => {
    expect(placeWhere('')).toEqual([]);
    expect(placeWhere(' , ')).toEqual([]);
  });
});

test('the route filters by place, kind and status together, and still by city and state', async () => {
  const { GET } = await import('@/app/api/missions/route');
  const where = async (q) => {
    await GET(new Request(`http://x/api/missions?${q}`));
    return mockDb.case.findMany.mock.calls.at(-1)[0].where;
  };
  expect(getServerSession).toBeDefined();
  expect(await where('place=Austin&status=ACTIVE&reportType=LOST')).toMatchObject({ status: 'ACTIVE', reportType: 'LOST', AND: placeWhere('Austin') });
  expect((await where('city=Austin&state=TX')).AND).toEqual([...placeWhere('Austin'), ...placeWhere('TX')]);
  expect(await where('search=%20')).toEqual({});
});

describe('the page', () => {
  test('stays on the screen while a filter is typed', () => {
    // The only thing the page is ever drawn as is the whole page: "Loading" is a word on it, not a screen instead of it.
    expect(page).not.toMatch(/if \([^)]*loading[^)]*\) (\{\s*)?return/);
    expect(page).toMatch(/const settled = useSettled\(query, 300\);/);
    expect(page).toMatch(/if \(mine !== newest\.current\) return;/);
  });
  test('deletes nothing that is out of sight, and says what it will delete', () => {
    expect(page).toMatch(/if \(!offset\) setPicked\(new Set\(\)\);/);
    expect(page).toMatch(/const chosen = list\.filter\(\(r\) => picked\.has\(r\.id\)\);/);
    expect(page).toMatch(/\{asking\.map\(\(r\) => \(/);
    expect(page).toMatch(/deleted for good/);
  });
  test('a row opens the pet\'s page, so a report is looked at before it is deleted', () => {
    expect(page).toMatch(/<Link href=\{`\/cases\/\$\{encodeURIComponent\(r\.missionNumber\)\}`\}/);
  });
});
