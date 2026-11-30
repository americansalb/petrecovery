/**
 * The searches as data for the simulation, without an address
 * (app/lib/searchExport.js, GET /api/admin/search-export).
 */
import { exportRow, exportCode, fromLost, numberSearchers, BAND_HOURS, outcomeOf } from '@/app/lib/searchExport';

const HOUR = 60 * 60 * 1000;
const created = new Date('2026-11-20T18:00:00Z');
const LOST = { lat: 30.2672, lng: -97.7431 };

/** A dog reported "1 to 6 hours ago" (stored as three hours before the report), found 400 m north by the owner. */
const MABEL = {
  id: 'case-mabel',
  petSpecies: 'DOG',
  petSize: 'MEDIUM',
  details: { sizeUnknown: true, temperament: 'SHY' },
  escapeScenario: null,
  status: 'REUNITED',
  resolution: 'FOUND_BY_OWNER',
  resolvedAt: new Date(created.getTime() + 48 * HOUR),
  expiresAt: null,
  createdAt: created,
  lastSeenAt: new Date(created.getTime() - 3 * HOUR),
  lastSeenLatitude: LOST.lat,
  lastSeenLongitude: LOST.lng,
  lastSeenAddress: '501 Congress Ave, Austin, TX',
  ownerName: 'Ana Ruiz',
  ownerPhone: '5125550199',
  caseNumber: 'AUS-2026-0099',
  foundLatitude: 30.2708,
  foundLongitude: -97.7431,
  foundWhen: 'TODAY',
  sightings: [
    { sightedAt: new Date(created.getTime() + 5 * HOUR), latitude: 30.2690, longitude: -97.7431, certaintyLevel: 4, witnessState: null },
    { sightedAt: new Date(created.getTime() + 2 * HOUR), latitude: 30.2600, longitude: -97.7431, certaintyLevel: 2, witnessState: 'NOT_THE_PET' },
  ],
  followUps: [{ day: 14, answer: 'STILL_MISSING', answeredAt: new Date(created.getTime() + 14 * 24 * HOUR) }],
  zones: numberSearchers([
    { ring: 0, fromMeters: 0, toMeters: 150, bearingFrom: 0, bearingTo: 360, heartLatitude: LOST.lat, heartLongitude: LOST.lng, visits: [
      { searcherId: 'u-ana', startedAt: new Date(created.getTime() + HOUR), endedAt: new Date(created.getTime() + 2 * HOUR), outcome: 'SEARCHED', covered: 'ALL' },
      { searcherId: 'v:vol-1', startedAt: new Date(created.getTime() + 3 * HOUR), endedAt: null, outcome: null, covered: null },
    ] },
  ]),
  tasks: [{ kind: 'FLYERS', status: 'DONE', createdAt: new Date(created.getTime() + HOUR), doneAt: new Date(created.getTime() + 4 * HOUR) }],
};

test('nothing that names a place or a person leaves', () => {
  const text = JSON.stringify(exportRow(MABEL, { secret: 's' }));
  for (const word of ['Congress', 'Ana', 'Ruiz', '5125550199', 'AUS-2026', 'case-mabel', 'u-ana', 'vol-1', '30.27', '-97.74']) {
    expect(text).not.toContain(word);
  }
});

test('the case is a code that is the same each time and is not the case', () => {
  expect(exportCode('case-mabel', 's')).toBe(exportCode('case-mabel', 's'));
  expect(exportCode('case-mabel', 's')).not.toBe(exportCode('case-other', 's'));
  expect(exportCode('case-mabel', 's')).toHaveLength(12);
});

test('places are metres and degrees from where the pet got out', () => {
  expect(fromLost(LOST, 30.2708, -97.7431)).toEqual({ distanceM: 400, bearingDeg: 0 });
  expect(fromLost(LOST, 30.2672, -97.739)).toMatchObject({ bearingDeg: 90 });
  expect(fromLost(LOST, 0, 0)).toBeNull();
});

test('a time answered as a band carries its range, not a midpoint', () => {
  const row = exportRow(MABEL, { secret: 's' });
  expect(row.lost.band).toBe('1_to_6_hours');
  expect(row.lost).toMatchObject({ earliestH: -6, latestH: -1 });
  expect(row.reportedH).toBe(3);
  expect(BAND_HOURS.more_than_2_weeks).toEqual([168, null]);
});

test('the outcome, the found spot, sightings, searches and tasks', () => {
  const row = exportRow(MABEL, { secret: 's' });
  expect(row).toMatchObject({ species: 'DOG', temperament: 'SHY', size: null });
  expect(row.outcome).toMatchObject({ state: 'HOME', how: 'FOUND_BY_OWNER', endedH: 51, foundWhen: 'TODAY', found: { distanceM: 400, bearingDeg: 0 } });
  expect(row.sightings.map((s) => s.ruledOut)).toEqual([true, false]);
  expect(row.sightings[1]).toMatchObject({ atH: 8, distanceM: 200, bearingDeg: 0, certainty: 4 });
  // Only finished searches count; the one still on the area is not a search yet.
  expect(row.searches).toEqual([expect.objectContaining({ ring: 0, startedH: 4, endedH: 5, covered: 'ALL', searcher: 1, outcome: 'SEARCHED' })]);
  expect(row.tasks).toEqual([{ kind: 'FLYERS', status: 'DONE', setH: 4, doneH: 7 }]);
});

test('a search that went quiet is EXPIRED, and an open one is censored at the last "still missing"', () => {
  const lostAt = MABEL.lastSeenAt.getTime();
  const open = { ...MABEL, status: 'ACTIVE', resolution: null, resolvedAt: null };
  const checkIns = [{ day: 14, answer: 'STILL_MISSING', atH: 339 }];
  expect(outcomeOf(open, checkIns, lostAt, created.getTime() + 20 * 24 * HOUR)).toMatchObject({ state: 'OPEN', lastKnownMissingH: 339 });
  const expired = { ...open, expiresAt: new Date(created.getTime() + 30 * 24 * HOUR) };
  expect(outcomeOf(expired, [], lostAt, created.getTime() + 40 * 24 * HOUR)).toMatchObject({ state: 'EXPIRED', endedH: 723, lastKnownMissingH: 3 });
  expect(outcomeOf({ ...open, status: 'CLOSED_OTHER', resolution: 'SEARCH_CEASED' }, [], lostAt)).toMatchObject({ state: 'STOPPED' });
});

test('a report with no lost point is left out', () => {
  expect(exportRow({ ...MABEL, lastSeenLatitude: null })).toBeNull();
});

test('the route is staff only', () => {
  const src = require('fs').readFileSync(require('path').join(process.cwd(), 'app/api/admin/search-export/route.js'), 'utf8');
  expect(src).toMatch(/session\.user\.role !== 'ADMIN'/);
  expect(src).not.toMatch(/lastSeenAddress|ownerName|ownerPhone|ownerEmail|caseNumber/);
});
