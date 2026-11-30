/**
 * The check-in token: the link in the day 14 and day 28 messages that asks
 * an owner "Is <Pet> still missing?" (app/lib/cascade/followups.js).
 *
 * The owner may open it on any phone or computer, signed in or not, so the
 * link carries its own proof: an HMAC over the case, the day of the check-in
 * and an expiry, signed with the site's secret. It lets the holder answer
 * that one question for that one case: still missing, home, or stopped
 * looking (GET/POST /api/check-in, and POST /api/missions/[id]/status for
 * the last two). Nothing else. It lasts three weeks, past the next check-in.
 *
 * The token is the whole path segment, "caseId.day.exp.signature", so a link
 * that is cut or edited simply fails.
 */

import crypto from 'crypto';
import { CHECK_IN_TOKEN_HEADER } from './checkInHeader';

export { CHECK_IN_TOKEN_HEADER };
const TTL_MS = 21 * 24 * 60 * 60 * 1000;

function secret() {
  return process.env.NEXTAUTH_SECRET || '';
}

function sign(caseId, day, exp) {
  return crypto.createHmac('sha256', secret()).update(`check-in.${caseId}.${day}.${exp}`).digest('base64url');
}

/** "caseId.day.exp.signature", or null when there is no secret to sign with. */
export function signCheckInToken(caseId, day, { now = Date.now(), ttlMs = TTL_MS } = {}) {
  if (!secret() || !caseId || !Number.isInteger(day)) return null;
  const exp = now + ttlMs;
  return `${caseId}.${day}.${exp}.${sign(caseId, day, exp)}`;
}

/** { caseId, day } when `token` is sound and has not expired, otherwise null. */
export function readCheckInToken(token, { now = Date.now() } = {}) {
  if (!secret() || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [caseId, dayStr, expStr, sig] = parts;
  const day = Number(dayStr);
  const exp = Number(expStr);
  if (!caseId || !Number.isInteger(day) || !Number.isFinite(exp) || exp < now || !sig) return null;
  const want = sign(caseId, day, exp);
  if (sig.length !== want.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  return { caseId, day };
}
