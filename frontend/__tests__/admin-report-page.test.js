/** @jest-environment jsdom */
/**
 * The admin's page for one report works against the routes as they are.
 *
 * It showed an error for every report: it read `params.id` where the folder
 * is [missionId], `data.case` where the route answers with the report
 * itself, and names, statuses and lists the site no longer has. Each side
 * looked right on its own. So nothing here is a made-up answer: a request
 * the page makes goes to the route file at that address, which must exist
 * and take that method, and the report is made from the database's schema.
 */
import React from 'react';
import fs from 'fs';
import path from 'path';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getServerSession } from 'next-auth';

const mockRouter = { push: jest.fn() };
let mockParams = {};
const mockSession = { data: { user: { id: 'admin', role: 'ADMIN' } }, status: 'authenticated' };
jest.mock('next/navigation', () => ({ __esModule: true, useRouter: () => mockRouter, useParams: () => mockParams }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }) => <a href={href} {...rest}>{children}</a> }));
jest.mock('next-auth/react', () => ({ __esModule: true, useSession: () => mockSession }));
jest.mock('next-auth', () => ({ getServerSession: jest.fn() }));
jest.mock('@/app/lib/auth', () => ({ authOptions: {} }));
jest.mock('@/lib/logging', () => ({ logEvent: jest.fn(async () => {}) }));
jest.mock('@/app/lib/rateLimit', () => ({ withRateLimitAsync: jest.fn(async () => ({ success: true })), rateLimitResponse: jest.fn() }));
jest.mock('@/app/lib/cascade/redrawLater', () => ({ scheduleKitRedraw: jest.fn() }));
jest.mock('@/app/lib/searchEnd', () => ({ endSearch: jest.fn(async () => ({})) }));
// jsdom has no Response of its own: what a route answers with is all this needs.
jest.mock('next/server', () => ({ NextResponse: { json: (body, { status = 200 } = {}) => ({ status, ok: status < 300, json: async () => JSON.parse(JSON.stringify(body)) }) } }));
jest.mock('@/app/lib/prisma', () => {
  const db = {
    case: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    user: { findUnique: jest.fn(async () => ({ role: 'ADMIN', waiverAcceptedAt: null })) },
    rescueForce: { findMany: jest.fn(), findUnique: jest.fn() },
    caseAssignment: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(), deleteMany: jest.fn() },
    caseUpdate: { create: jest.fn() },
    squadPost: { createMany: jest.fn(async () => ({ count: 0 })) },
  };
  db.$transaction = jest.fn((run) => run(db));
  return { __esModule: true, default: db };
});

import prisma from '@/app/lib/prisma';
import AdminReportPage from '@/app/admin/missions/[missionId]/page';
import { CASE_STATUSES, caseStatusLabel, readStatusLine } from '@/app/lib/caseStatus';

// The client's Node build by name: in jsdom the package gives its browser build, which has no schema in it.
const { Prisma } = require('.prisma/client/index.js');

const APP = path.join(__dirname, '..', 'app');
const FOLDER = fs.readdirSync(path.join(APP, 'admin/missions')).find((name) => name.startsWith('['));
const ID = 'cmy9b7p9l000f5v9bq6bw2fag';
const AT = new Date('2026-12-29T18:00:00Z');

/** A row with every column the schema gives the table, and no other. */
function rowOf(model, given) {
  const { fields } = Prisma.dmmf.datamodel.models.find((m) => m.name === model);
  const names = fields.map((f) => f.name);
  for (const key of Object.keys(given)) if (!names.includes(key)) throw new Error(`${model} has no column ${key}`);
  const blank = { DateTime: AT, String: 'x', Int: 0, Float: 0, Boolean: false };
  const row = Object.fromEntries(fields.filter((f) => f.kind !== 'object').map((f) => [f.name, f.isRequired ? blank[f.type] ?? null : null]));
  return { ...row, ...given };
}

let db;
/** The route file at an address, as Next finds it: an exact folder first, then a [param] one. */
function routeAt(url) {
  let dir = APP;
  const params = {};
  for (const part of new URL(url, 'http://x').pathname.split('/').filter(Boolean)) {
    const names = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
    const param = names.find((name) => /^\[\w+\]$/.test(name));
    if (!names.includes(part) && param) params[param.slice(1, -1)] = decodeURIComponent(part);
    dir = path.join(dir, names.includes(part) ? part : param || part);
  }
  const file = path.join(dir, 'route.js');
  if (!fs.existsSync(file)) throw new Error(`The page asks for ${url}, and no route is there`);
  return { handlers: require(file), params };
}

const sent = [];
beforeEach(() => {
  jest.clearAllMocks();
  sent.length = 0;
  // The page is given the name its own folder has, as Next gives it.
  mockParams = { [FOLDER.slice(1, -1)]: ID };
  getServerSession.mockResolvedValue(mockSession.data);
  const force = (id, name, isActive = true) => rowOf('RescueForce', { id, name, city: 'Austin', state: 'TX', isActive });
  db = {
    forces: [force('f1', 'Austin Rescue Force'), force('f2', 'Cedar Park Rescue Force'), force('f3', 'Asleep Rescue Force', false)],
    report: rowOf('Case', {
      id: ID, caseNumber: 'AUS-2026-0004', petName: 'Pip', petSpecies: 'CAT', petColor: 'Grey', petBreed: 'Manx', petDescription: 'White feet',
      reportType: 'LOST', status: 'ACTIVE', priority: 'URGENT', lastSeenAddress: '6th St, Austin, TX', ownerName: 'Mike Rivera', ownerPhone: '512-555-0102', ownerEmail: 'mike@x.test', reporterId: 'mike',
      reporter: { id: 'mike', firstName: 'Mike', lastName: 'Rodriguez', email: 'mike@account.test' },
      assignments: [rowOf('CaseAssignment', { id: 'a1', rescueSquadId: 'f1', status: 'ACCEPTED', rescueSquad: { id: 'f1', name: 'Austin Rescue Force', city: 'Austin', state: 'TX' }, participants: [] })],
      updates: [rowOf('CaseUpdate', { id: 'u1', content: 'Posted flyers.', author: { id: 's', firstName: 'Sarah', lastName: 'Chen' } })],
      sightings: [],
    }),
  };
  const note = ({ data }) => {
    const made = rowOf('CaseUpdate', { id: `u${db.report.updates.length + 1}`, ...data });
    db.report.updates.unshift({ ...made, author: { id: 'admin', firstName: 'Avery', lastName: 'Admin' } });
    return made;
  };
  prisma.case.findFirst.mockImplementation(async ({ where }) => (where.id === ID ? db.report : null));
  prisma.case.findUnique.mockImplementation(async ({ where }) => (where.id === ID ? db.report : null));
  prisma.case.update.mockImplementation(async ({ data }) => (db.report = rowOf('Case', { ...db.report, ...data })));
  prisma.caseUpdate.create.mockImplementation(async (args) => note(args));
  prisma.rescueForce.findMany.mockImplementation(async () => db.forces);
  prisma.rescueForce.findUnique.mockImplementation(async ({ where }) => db.forces.find((f) => f.id === where.id) || null);
  prisma.caseAssignment.create.mockImplementation(async ({ data }) => {
    const made = rowOf('CaseAssignment', { id: `a-${data.rescueSquadId}`, ...data });
    db.report.assignments.push({ ...made, rescueSquad: db.forces.find((f) => f.id === data.rescueSquadId), participants: [] });
    return made;
  });
  prisma.caseAssignment.deleteMany.mockImplementation(async ({ where }) => {
    const before = db.report.assignments.length;
    db.report.assignments = db.report.assignments.filter((a) => where.rescueSquadId && a.rescueSquadId !== where.rescueSquadId);
    return { count: before - db.report.assignments.length };
  });
  global.fetch = jest.fn(async (url, { method = 'GET', body } = {}) => {
    const { handlers, params } = routeAt(url);
    if (!handlers[method]) throw new Error(`${url} does not take ${method}`);
    if (method !== 'GET') sent.push([method, url, JSON.parse(body)]);
    return handlers[method]({ url: `http://x${url}`, headers: new Headers(), json: async () => JSON.parse(body) }, { params });
  });
});
if (!global.Headers) global.Headers = Map;

async function open() {
  render(<AdminReportPage params={mockParams} />);
  await screen.findByRole('heading', { level: 1, name: 'Pip' });
  await screen.findByRole('option', { name: 'Cedar Park Rescue Force (Austin, TX)' });
}
const part = (name) => within(screen.getByRole('heading', { level: 2, name }).closest('section'));
const press = async (name) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test('it opens the report in its address, and says what the report says', async () => {
  await open();
  const text = document.body.textContent;
  for (const words of ['AUS-2026-0004', 'Lost cat', '6th St, Austin, TX', 'Urgent', 'Manx', 'Grey', 'White feet', 'Mike Rivera', '512-555-0102', 'mike@x.test', 'Mike Rodriguez, mike@account.test', 'Sarah Chen', 'Posted flyers.']) expect(text).toContain(words);
  expect(text).not.toMatch(/undefined|Invalid Date|\[object/);
  expect(screen.getByRole('link', { name: "Open the pet's page" }).getAttribute('href')).toBe('/cases/AUS-2026-0004');
});

test('a report that is not there says so, and there is a way back', async () => {
  mockParams = { [FOLDER.slice(1, -1)]: 'nobody' };
  render(<AdminReportPage params={mockParams} />);
  expect((await screen.findByRole('alert')).textContent).toMatch(/could not be opened: Mission not found/);
  expect(screen.getByRole('link', { name: 'Back to the list' }).getAttribute('href')).toBe('/admin/missions');
});

test('every status it offers is one the database has, and the reason is kept with the change', async () => {
  await open();
  const offered = [...screen.getByLabelText('Change it to').options].map((o) => o.value);
  expect(offered.sort()).toEqual(Prisma.dmmf.datamodel.enums.find((e) => e.name === 'CaseStatus').values.map((v) => v.name).sort());
  expect(offered).toEqual([...CASE_STATUSES].sort());

  type('Change it to', 'CLOSED_OTHER');
  type('Reason (optional)', 'The owner called.');
  await press('Save status');
  await waitFor(() => expect(part('Status').getByRole('status').textContent).toBe('The status is now Closed.'));
  expect(db.report).toMatchObject({ status: 'CLOSED_OTHER', resolutionNotes: 'The owner called.' });
  expect(part('Notes').getByText(/Status changed from Reported to Closed\./).parentElement.textContent).toContain('The owner called.');
});

test('a report put back to open has no outcome left over, which would still read as Reunited', async () => {
  Object.assign(db.report, { status: 'REUNITED', resolution: 'REUNITED', resolvedAt: AT, resolutionNotes: 'home' });
  await open();
  type('Change it to', 'ACTIVE');
  await press('Save status');
  await waitFor(() => expect(db.report.status).toBe('ACTIVE'));
  expect(db.report).toMatchObject({ resolution: null, resolvedAt: null, resolutionNotes: null });
});

test('a note is added and shown, and the box says who will read it', async () => {
  await open();
  expect(part('Notes').getByText("A note is kept with the report. It is not on the pet's page.")).toBeTruthy();
  type('Add a note', 'Called the shelter.');
  await press('Add note');
  await waitFor(() => expect(part('Notes').getByText('Called the shelter.')).toBeTruthy());
  expect(screen.getByLabelText('Add a note').value).toBe('');
});

test('an admin whose own pet it is reads that a note is public', async () => {
  db.report.reporterId = 'admin';
  await open();
  expect(part('Notes').getByText(/shown on the pet's page as the owner's update/)).toBeTruthy();
});

test('a force is added beside the one already on the report, and only an active one can be', async () => {
  await open();
  const names = [...screen.getByLabelText('Add a Rescue Force').options].map((o) => o.textContent);
  expect(names).toEqual(['Pick one', 'Cedar Park Rescue Force (Austin, TX)']);
  type('Add a Rescue Force', 'f2');
  await press('Add this force');
  await waitFor(() => expect(part('Rescue Forces').getByRole('link', { name: 'Cedar Park Rescue Force' })).toBeTruthy());
  expect(db.report.assignments.map((a) => a.rescueSquadId)).toEqual(['f1', 'f2']);
});

test('taking a force off is asked first, and names that force: the route takes them all off when none is named', async () => {
  window.confirm = jest.fn(() => false);
  await open();
  await press('Take Austin Rescue Force off this report');
  expect(sent).toEqual([]);
  window.confirm.mockReturnValue(true);
  await press('Take Austin Rescue Force off this report');
  await waitFor(() => expect(part('Rescue Forces').getByText('No Rescue Force is on this report.')).toBeTruthy());
  expect(sent).toEqual([['DELETE', `/api/missions/${ID}/assign-squad`, { squadId: 'f1' }]]);
});

test('what a route says is wrong is said beside the button, and the page stays', async () => {
  await open();
  prisma.caseUpdate.create.mockRejectedValueOnce(new Error('db down'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  type('Add a note', 'Lost?');
  await press('Add note');
  await waitFor(() => expect(part('Notes').getByRole('alert').textContent).toBe('That did not post. Try again in a moment.'));
  expect(screen.getByLabelText('Add a note').value).toBe('Lost?');
  console.error.mockRestore();
});

test('the list has a way to the page, and a status line is told from a person\'s words', () => {
  const list = fs.readFileSync(path.join(APP, 'admin/missions/page.js'), 'utf8');
  expect(list).toMatch(/href=\{'\/admin\/missions\/' \+ encodeURIComponent\(caseItem\.id\)\}/);
  expect(readStatusLine('Status changed from ACTIVE to CLOSED_OTHER. Notes: a\nb')).toEqual({ from: 'ACTIVE', to: 'CLOSED_OTHER', reason: 'a\nb' });
  expect(readStatusLine('Status changed from ACTIVE to REUNITED')).toEqual({ from: 'ACTIVE', to: 'REUNITED', reason: '' });
  expect(readStatusLine('He is home. Status changed from sad to happy')).toBeNull();
  expect(caseStatusLabel('REUNITED')).toBe('Reunited');
});
