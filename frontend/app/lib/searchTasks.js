/**
 * The tasks of one search that are not searching ground (SearchTask):
 * reading them, setting one up, and keeping it. What each is, and which
 * suit which animal, is app/lib/searchPlan.js.
 *
 * They are set up and kept by whoever runs the search. Where a feeding
 * station or a trap is must not reach everyone with the link: people who
 * mean well go and stand at it, and that is what keeps the animal away.
 * So the route sends them only to the person running the search and to a
 * force looking for the pet.
 */
import prisma from '@/app/lib/prisma';
import { TASK_KINDS, KEPT_KINDS, SHARED_KINDS, gearFor, taskOf } from '@/app/lib/searchPlan';
import { readKit } from '@/app/lib/searchKit';

const NOTE_CHARS = 280;
const PLACE_CHARS = 120;
/** How many tasks one search can have open: a list longer than this is not being run. */
export const MAX_OPEN_TASKS = 30;
export const TASK_ACTIONS = ['checked', 'done', 'drop'];

const clean = (text, max) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, max) || null;

/** A task as the screen is sent it. No account id leaves the server. */
export function taskForScreen(row) {
  return {
    id: row.id,
    kind: TASK_KINDS.includes(row.kind) ? row.kind : 'OTHER',
    note: row.note || '',
    place: row.place || '',
    status: row.status,
    by: row.createdByName || null,
    createdAt: row.createdAt,
    checkedAt: row.checkedAt || null,
    doneAt: row.doneAt || null,
  };
}

/** The tasks of a search: open ones first, newest first, then what was finished. */
export async function listTasks(caseId) {
  const rows = await prisma.searchTask.findMany({ where: { caseId, status: { in: ['OPEN', 'DONE'] } }, orderBy: [{ status: 'desc' }, { createdAt: 'desc' }], take: 80 });
  return rows.map(taskForScreen);
}

/**
 * What the people helping can do besides searching ground, in the order that suits the animal: flyers, posts
 * and door to door, each with what the site made for it. Nobody has to set these up first. Founder,
 * 2026-12-23: an owner rallying people "can't be wasting energy on trying to delegate tasks here and there.
 * The people that they rally around them also need to know what to do." Where whoever runs the search has
 * said which corners or streets, that is the task's `place`. [{ kind, title, doing, what, place, gear }]: no
 * id, no name, never a note, and never a station, a camera or a trap.
 */
export async function helperWays(caseId, name = 'the pet', order = SHARED_KINDS) {
  const kinds = (order || []).filter((kind) => SHARED_KINDS.includes(kind));
  if (!kinds.length) return [];
  const [rows, kit] = await Promise.all([
    prisma.searchTask.findMany({ where: { caseId, status: 'OPEN', kind: { in: kinds } }, orderBy: { createdAt: 'desc' }, take: 12, select: { kind: true, place: true } }).catch(() => []),
    readKit(caseId),
  ]);
  return kinds.map((kind) => {
    const { title, doing, what } = taskOf(kind, name);
    const place = (rows || []).find((row) => row.kind === kind && row.place)?.place || '';
    return { kind, title, doing, what, place, gear: gearFor(kind, kit) };
  });
}

/** Set a task up. Resolves to { task } or { error: 'BAD_KIND' | 'TOO_MANY' }. */
export async function addTask({ caseId, searcher, kind, note = '', place = '' }) {
  if (!TASK_KINDS.includes(kind)) return { error: 'BAD_KIND' };
  const open = await prisma.searchTask.count({ where: { caseId, status: 'OPEN' } });
  if (open >= MAX_OPEN_TASKS) return { error: 'TOO_MANY' };
  const row = await prisma.searchTask.create({
    data: { caseId, kind, note: clean(note, NOTE_CHARS), place: clean(place, PLACE_CHARS), createdById: String(searcher.userId || searcher.id), createdByName: searcher.firstName || null },
  });
  return { task: taskForScreen(row) };
}

/**
 * Keep a task: say it was looked at ('checked', for a station, a camera or
 * a trap), finish it ('done'), or take it off the list ('drop'). Resolves
 * to { task } or { error: 'NOT_FOUND' | 'BAD_ACTION' | 'NOT_KEPT' }.
 */
export async function actOnTask({ caseId, id, action, note = undefined, now = Date.now() }) {
  if (!TASK_ACTIONS.includes(action)) return { error: 'BAD_ACTION' };
  const before = await prisma.searchTask.findFirst({ where: { id: String(id), caseId, status: 'OPEN' } });
  if (!before) return { error: 'NOT_FOUND' };
  if (action === 'checked' && !KEPT_KINDS.includes(before.kind)) return { error: 'NOT_KEPT' };
  const when = new Date(now);
  const data = action === 'checked' ? { checkedAt: when } : action === 'done' ? { status: 'DONE', doneAt: when } : { status: 'DROPPED' };
  const words = note === undefined ? {} : { note: clean(note, NOTE_CHARS) };
  const row = await prisma.searchTask.update({ where: { id: before.id }, data: { ...data, ...words } });
  return { task: taskForScreen(row) };
}
