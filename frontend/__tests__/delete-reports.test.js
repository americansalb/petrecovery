/** @jest-environment node */
/**
 * An admin can delete a report, and every table that writes a report's id
 * down is accounted for (founder, 2026-12-29: "AS THE DEV i AM TRYING TO
 * DELETE TEST ONES AND i AM UNABLE TO").
 *
 * Both delete routes named columns that do not exist, so every delete had
 * failed. A mock takes any column, so these lists are held to the schema
 * the database is made from.
 */
import { Prisma } from '@prisma/client';
import { getServerSession } from 'next-auth';

const calls = [];
const mockRows = [];
const mockTx = new Proxy({}, {
  get: (_, table) => new Proxy({}, {
    get: (__, verb) => async (args) => {
      calls.push([table, verb, args]);
      if (table === 'case' && verb === 'findMany') return mockRows.filter((r) => args.where.id.in.includes(r.id));
      return { count: 1 };
    },
  }),
});
jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: { $transaction: jest.fn((fn) => fn(mockTx)) } }));
jest.mock('next-auth', () => ({ getServerSession: jest.fn() }));
jest.mock('@/app/lib/auth', () => ({ authOptions: {} }));
jest.mock('@/lib/logging', () => ({ logEvent: jest.fn(async () => {}) }));
jest.mock('@/app/lib/cascade/redrawLater', () => ({ scheduleKitRedraw: jest.fn() }));

import { CLEARED, KEPT, UNLINKED, deleteReports } from '@/app/lib/deleteReports';
import { DELETE } from '@/app/api/missions/[missionId]/route';
import { POST } from '@/app/api/missions/bulk/route';

const models = Object.fromEntries(Prisma.dmmf.datamodel.models.map((m) => [m.name[0].toLowerCase() + m.name.slice(1), m]));
const AT = new Date('2026-12-29T12:00:00Z');
const report = (over = {}) => ({ id: 'c1', caseNumber: 'CAR-2026-TEST01', petName: 'Max', petId: 'p1', createdAt: AT, pet: { createdAt: new Date(AT.getTime() - 40) }, ...over });
beforeEach(() => {
  calls.length = 0;
  mockRows.splice(0, mockRows.length, report());
});

test('every table and column it names is in the schema', () => {
  for (const [table, column] of [...CLEARED, ...UNLINKED]) expect([table, column, Boolean(models[table]?.fields.some((f) => f.name === column))]).toEqual([table, column, true]);
  for (const table of KEPT) expect([table, Boolean(models[table])]).toEqual([table, true]);
  // What is unlinked can be empty.
  for (const [table, column] of UNLINKED) expect(models[table].fields.find((f) => f.name === column).isRequired).toBe(false);
});

test('no table that writes a report\'s id down is forgotten', () => {
  const named = new Set([...CLEARED, ...UNLINKED].map(([table]) => table).concat(KEPT, 'squadPost'));
  const forgotten = Object.entries(models)
    .filter(([, m]) => m.fields.some((f) => /^(caseId|missionId|\w+CaseId)$/.test(f.name)))
    // One that the database links goes with the report, or with a part of it.
    .filter(([, m]) => !m.fields.some((f) => f.relationFromFields?.some((x) => /^(caseId|missionId|\w+CaseId)$/.test(x)) && f.relationOnDelete === 'Cascade'))
    .filter(([, m]) => !m.fields.some((f) => f.type === 'CaseActivation' && f.relationOnDelete === 'Cascade'))
    .map(([name]) => name)
    .filter((name) => !named.has(name));
  expect(forgotten).toEqual([]);
});

test('the proof of a waiver and what a person spent are never touched', async () => {
  await deleteReports(['c1']);
  const touched = new Set(calls.map(([table]) => table));
  for (const table of KEPT) expect(touched.has(table)).toBe(false);
  expect(calls.find(([t, v]) => t === 'case' && v === 'deleteMany')[2]).toEqual({ where: { id: { in: ['c1'] } } });
});

test('the pet\'s record goes only when the report made it', async () => {
  const petCall = () => calls.find(([t]) => t === 'pet');
  await deleteReports(['c1']);
  expect(petCall()[2]).toMatchObject({ where: { id: { in: ['p1'] }, cases: { none: {} } }, data: { isDeleted: true } });
  calls.length = 0;
  mockRows.splice(0, 1, report({ pet: { createdAt: new Date('2025-01-01') } })); // a pet with a health book, reported lost later
  await deleteReports(['c1']);
  expect(petCall()).toBeUndefined();
});

describe('who can, and what the page is told', () => {
  const one = () => DELETE(new Request('http://x', { method: 'DELETE' }), { params: { missionId: 'c1' } });
  const many = (ids) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ action: 'delete', ids }) }));
  test('an admin deletes one, or several', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'a', role: 'ADMIN' } });
    expect(await (await one()).json()).toEqual({ success: true, deleted: 'CAR-2026-TEST01' });
    mockRows.push(report({ id: 'c2', caseNumber: 'CAR-2026-TEST02' }));
    expect(await (await many(['c1', 'c2'])).json()).toMatchObject({ success: true, affected: 2 });
  });
  test('one that is not there is said to be not there', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'a', role: 'ADMIN' } });
    mockRows.length = 0;
    expect((await one()).status).toBe(404);
  });
  test('nobody else can', async () => {
    for (const session of [null, { user: { id: 'u', role: 'USER' } }]) {
      getServerSession.mockResolvedValue(session);
      expect([401, 403]).toContain((await one()).status);
      expect([401, 403]).toContain((await many(['c1'])).status);
    }
    expect(calls).toHaveLength(0);
  });
});

test('a row of the admin\'s list opens the pet\'s page, so a report is looked at before it is deleted', () => {
  const page = require('fs').readFileSync(require('path').join(__dirname, '..', 'app/admin/missions/page.js'), 'utf8');
  expect(page).toMatch(/const openReport = \(caseItem\) => router\.push\('\/cases\/' \+ encodeURIComponent\(caseItem\.missionNumber\)\);/);
  // Delete is not such a row, and on a phone it stays on the screen.
  expect(page).toMatch(/position: 'sticky', right: 0, [^\n]*onClick=\{\(e\) => e\.stopPropagation\(\)\}>/);
});
