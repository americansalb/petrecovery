/**
 * The one place CaseStatus becomes words a person reads.
 *
 * Pages had been inventing their own vocabularies, and /my-alerts invented
 * one that did not exist at all: it switched on OPEN, ACTIVE_SEARCH and
 * RESOLVED, none of which are CaseStatus values. The result was a badge
 * showing the raw enum, filter tabs that matched nothing, and a "Mark as
 * Found" button that never rendered.
 *
 * Wording follows what the rest of the site already shows: "Reunited!"
 * from the outcome modal, "Reunited" from the lost-and-found filter.
 *
 * Keep this in step with `enum CaseStatus` in prisma/schema.prisma.
 */

export const CASE_STATUSES = [
  'ACTIVE',
  'IN_PROGRESS',
  'SIGHTING_REPORTED',
  'REUNITED',
  'CLOSED_OTHER',
];

const LABELS = {
  ACTIVE: 'Reported',
  IN_PROGRESS: 'Search underway',
  SIGHTING_REPORTED: 'Sighting reported',
  REUNITED: 'Reunited',
  CLOSED_OTHER: 'Closed',
};

// The pet colors of app/lib/petColors.js: a pet still missing is red
// whether or not a search has started, a sighting is orange, home is green.
const LOST = { bg: '#fee2e2', border: '#dc2626', text: '#991b1b' };
const COLORS = {
  ACTIVE: LOST,
  IN_PROGRESS: LOST,
  SIGHTING_REPORTED: { bg: '#ffedd5', border: '#ea580c', text: '#9a3412' },
  REUNITED: { bg: '#d1fae5', border: '#059669', text: '#065f46' },
  CLOSED_OTHER: { bg: '#f3f4f6', border: '#6b7280', text: '#374151' },
};

const NEUTRAL = { bg: '#f3f4f6', border: '#6b7280', text: '#374151' };

export function caseStatusLabel(status) {
  return LABELS[status] || 'Reported';
}

export function caseStatusColors(status) {
  return COLORS[status] || NEUTRAL;
}

/**
 * Still being searched for: the pet is not home and the case is not closed.
 * This is the group the public API calls LIVE.
 */
/** The statuses of a case that is still being searched for: what a database filter for "open" lists. */
export const OPEN_CASE_STATUSES = Object.freeze(['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED']);

export function isCaseOpen(status) {
  return OPEN_CASE_STATUSES.includes(status);
}

/**
 * A status change leaves a line in the report's updates (POST
 * /api/missions/[missionId]/status): "Status changed from ACTIVE to
 * CLOSED_OTHER. Notes: <the reason>". This reads one back as { from, to,
 * reason }, or null for something a person wrote. The reason is for whoever
 * runs the report, so the public page leaves these lines out.
 */
export function readStatusLine(content) {
  const m = /^Status changed from (\w+) to (\w+)(?:\. Notes: ([\s\S]*))?$/.exec(String(content || '').trim());
  return m ? { from: m[1], to: m[2], reason: m[3] || '' } : null;
}
