/**
 * The database filter for "reports near a place", from what an admin types.
 *
 * A report has no city or state of its own, only the address as the map
 * wrote it, and that is "Austin, TX 78704" from one source and "Austin,
 * Travis County, Texas, 78703, United States" from another. So a state is
 * looked for by its name and by its two letters where an address has them,
 * and anything else anywhere in the address. "Austin, TX" is both.
 *
 * Pure. Gives a list of Prisma conditions that all have to hold.
 */
import { STATE_NAME, normalizeState } from '@/app/lib/usStates';

export function placeWhere(text) {
  return String(text || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((part) => {
      const code = normalizeState(part);
      const name = STATE_NAME[code];
      if (!name) return { lastSeenAddress: { contains: part, mode: 'insensitive' } };
      // ", IN" would also be the start of ", Indian Hills": the letters stand alone.
      return { OR: [{ lastSeenAddress: { contains: name, mode: 'insensitive' } }, { lastSeenAddress: { contains: `, ${code} ` } }, { lastSeenAddress: { contains: `, ${code},` } }, { lastSeenAddress: { endsWith: `, ${code}` } }] };
    });
}
