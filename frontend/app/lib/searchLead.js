/**
 * Handing a search to someone else.
 *
 * Founder, 2026-12-23, on a searcher an owner pays for: "a dedicated
 * person ... they are going to take the lead, right? If the owner doesn't
 * want to or cannot". Until that day only the owner ran a search.
 *
 * Only the owner hands a search over, and only the owner takes it back:
 * app/lib/searcher.js says why no role in a Rescue Force can stand in for
 * that. It goes to one person at a time, someone already on this search's
 * list, named by their handle (app/lib/searchTeam.js) so that no id leaves
 * the server. That person then runs the search as the owner does (`leads`
 * and `seesNames` in searcher.js, and answering a sighting). Saying the
 * pet is home and handing the search on stay the owner's.
 *
 * Nothing here knows whether the person is paid or certified: a booking,
 * when there is one, sets the same field.
 */
import prisma from '@/app/lib/prisma';
import { teamOf } from '@/app/lib/searchTeam';

/** Who a search was handed to, as its list names them: { handle, name }, or null. `people` is the list before `forDesk`. */
export function leadOf(people = [], leadId = null) {
  if (!leadId) return null;
  const person = people.find((p) => p && p.id === leadId);
  return person ? { handle: person.handle, name: person.name || 'A helper' } : null;
}

/** Hands the search to the person with this handle. Resolves to { lead } or { error, status }. */
export async function handLead({ caseId, ownerId, handle, now = new Date() }) {
  const wanted = String(handle || '');
  if (!wanted) return { error: 'Say who the search goes to.', status: 400 };
  const people = await teamOf(caseId, { ownerId });
  const person = people.find((p) => p.handle === wanted && p.id !== ownerId);
  if (!person) return { error: 'That person is not on this search.', status: 404 };
  await prisma.case.update({ where: { id: caseId }, data: { leadId: person.id, leadAt: now } });
  return { lead: { handle: person.handle, name: person.name || 'A helper' } };
}

/** Takes the search back: the owner runs it alone again. */
export async function takeLeadBack(caseId) {
  await prisma.case.update({ where: { id: caseId }, data: { leadId: null, leadAt: null } });
  return { lead: null };
}
