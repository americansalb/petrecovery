/**
 * Follow-up engine - the gentle day-1/3/7 check-ins that keep a search alive,
 * and on days 14 and 28 one question: "Is <Pet> still missing?".
 *
 * The question is how a search that goes quiet gets an ending. A search for a
 * pet that came home is closed; one for a pet never found used to stop
 * without a word (a guest's report ends after 30 days, the rest stay open),
 * so the record only knew the searches that ended well. The answer, one tap
 * on a signed link (app/lib/checkInToken.js, app/check-in/[token]), is kept
 * on the follow-up row: still missing, home, or stopped looking.
 *
 * At report time the `followups` action persists three PENDING CaseFollowUp
 * rows (dueAt in the future). They are delivered by draining due rows: a
 * secret-gated /api/cascade/sweep endpoint (wire a cron ping to it) AND an
 * opportunistic piggyback drain from runCascade + the case-page read, so the
 * reminders go out with zero extra infrastructure. Draining is idempotent: a
 * row is claimed atomically (PENDING -> SUCCESS) before it's sent, so two
 * concurrent drainers never double-send.
 */

import prisma from '@/app/lib/prisma';
import { sendEmail, renderBrandedEmail, escapeHtml } from '@/app/lib/email';
import { sendSms, formatPhoneNumber } from '@/app/lib/sms';
import { isDeliverableEmail } from '@/app/lib/placeholderEmail';
import { getEmailBaseUrl } from '@/app/lib/config';
import { signCheckInToken } from '@/app/lib/checkInToken';

/** The days that ask "Is <Pet> still missing?": day 28 comes before a guest's report ends at 30. */
export const CHECK_IN_DAYS = [14, 28];
export const FOLLOWUP_DAYS = [1, 3, 7, ...CHECK_IN_DAYS];

/** The answers to the check-in. HOME and STOPPED also end the search, through the status route. */
export const CHECK_IN_ANSWERS = ['STILL_MISSING', 'HOME', 'STOPPED'];

const DAY_MS = 24 * 60 * 60 * 1000;

/** A case is done receiving nudges once it's resolved in any way. */
export function isResolved(c) {
  return Boolean(
    c?.resolvedAt ||
      c?.resolution ||
      (c?.status && !['ACTIVE', 'PENDING'].includes(c.status))
  );
}

/**
 * The right channel for a case: email when the owner gave an address mail
 * can reach, a text when they gave only a phone, and null when there is
 * neither. A phone-only report stores "Not provided" as its owner email,
 * which used to count as an address: its reminders were queued as email to
 * "Not provided".
 */
export function followUpChannel(c) {
  if (isDeliverableEmail(c?.ownerEmail)) return 'email';
  if (formatPhoneNumber(c?.ownerPhone || '')) return 'sms';
  return null;
}

/** Day-specific, encouraging copy. Never clinical - this is a hard week. */
export function followUpMessage(day, c) {
  const name = c?.petName || 'your pet';
  // subject/heading/preheader/smsText are plain text (heading is escaped in
  // renderBrandedEmail); bodyHtml is raw HTML, so it uses the escaped name.
  const nameHtml = escapeHtml(name);
  if (CHECK_IN_DAYS.includes(day)) {
    const weeks = Math.round(day / 7);
    return {
      checkIn: true,
      subject: `Is ${name} still missing?`,
      preheader: `One tap tells us where the search for ${name} stands.`,
      heading: `Is ${name} still missing?`,
      bodyHtml: `<p style="margin:0 0 14px;">You reported ${nameHtml} lost ${weeks} weeks ago. Tell us where things stand: still missing, home, or you have stopped looking. It takes one tap.</p>
        <p style="margin:0 0 14px;">If ${nameHtml} is still missing, the search stays open and your page keeps working. If ${nameHtml} is home, everyone who helped is told.</p>`,
      smsText: `Is ${name} still missing? One tap to tell us:`,
      ctaLabel: `Answer for ${name}`,
    };
  }
  if (day <= 1) {
    return {
      subject: `Day one of the search for ${name}`,
      preheader: `Most pets are found close to home in the first 48 hours.`,
      heading: `Keep going. ${name} is likely still close`,
      bodyHtml: `<p style="margin:0 0 14px;">The first two days matter most, and most pets are found within a few blocks of where they went missing. Walk the immediate area again at dawn and dusk, when it's quiet. Bring their favorite treats and a familiar-smelling blanket.</p>
        <p style="margin:0 0 14px;">Your flyers and share images are ready on your case page. Print a few, post them at eye level on corners and mailboxes, and share the link one more time. The person who spots ${nameHtml} is often just one share away.</p>
        <p style="margin:0 0 14px;">If you have a minute, answer the few questions in "Details that help finders" on your case page: how ${nameHtml} acts with strangers, any medication, the collar. Each one goes on the flyer.</p>
        <p style="margin:0 0 14px;"><strong>Watch for scams.</strong> Anyone who asks for money, gift cards or a "transport fee" before ${nameHtml} is back in your hands is a scammer, every time. Photos prove nothing; scammers reuse yours and make new ones with AI. Ask for a video call with the pet, or meet in a public place, and never pay a reward before ${nameHtml} is physically with you.</p>`,
      smsText: `Day 1 searching for ${name}: most pets are found close to home in the first 48h. Walk the area at dawn/dusk & re-share your case page:`,
    };
  }
  if (day <= 3) {
    return {
      subject: `Still searching for ${name}? Widen the net`,
      preheader: `A few days in. Time to widen the search and re-post.`,
      heading: `Three days in: widen the circle`,
      bodyHtml: `<p style="margin:0 0 14px;">If ${nameHtml} hasn't turned up nearby, it's time to widen the search radius and refresh your flyers so they don't blend into the background. Call every shelter and vet within ~20 miles and file a lost report in person if you can. Staff see dozens of animals a day.</p>
        <p style="margin:0 0 14px;">Re-posting on local groups now (not just the first day) reaches people who missed it. Your ready-to-post images and captions are still on your case page.</p>`,
      smsText: `Day 3 for ${name}: widen your radius, call shelters/vets within ~20mi & re-post your flyer. Everything's on your case page:`,
    };
  }
  return {
    subject: `One week in. Don't give up on ${name}`,
    preheader: `Pets are reunited weeks and even months later. Keep searching.`,
    heading: `One week in: keep the search alive`,
    bodyHtml: `<p style="margin:0 0 14px;">A week is hard, but pets are reunited with their families weeks and even months after going missing. Keep your flyers up and refresh the ones that have faded or come down. Visit the shelters again in person. Animals get transferred, and a photo on file isn't the same as your eyes on the kennels.</p>
      <p style="margin:0 0 14px;">Leave something with ${nameHtml}'s scent outside your door overnight. Keep sharing your case page. The community is still looking with you.</p>`,
    smsText: `Day 7 for ${name}: pets are found weeks later too. Refresh flyers, revisit shelters in person & keep sharing your case page:`,
  };
}

/** Deliver one follow-up over its channel. Throws on hard failure (caller records it). */
async function deliverFollowUp(fu, c) {
  const baseUrl = getEmailBaseUrl();
  const msg = followUpMessage(fu.day, c);
  // A check-in links to its own one-tap page; the other reminders to the pet's page.
  let url = `${baseUrl}/cases/${c.caseNumber}`;
  if (msg.checkIn) {
    const token = signCheckInToken(c.id, fu.day);
    if (!token) throw new Error('no secret to sign the check-in link');
    url = `${baseUrl}/check-in/${token}`;
  }

  // The case as it is now decides the channel, so a reminder queued as email to "Not provided" before the fix
  // goes by text. A send that did not go is a failure, recorded on the row: it used to say SUCCESS whatever happened.
  const channel = followUpChannel(c) || fu.channel;
  if (channel === 'sms') {
    if (!formatPhoneNumber(c.ownerPhone || '')) throw new Error('no phone on file for SMS follow-up');
    const sent = await sendSms(c.ownerPhone, `${msg.smsText} ${url}`, { userId: c.reporterId, messageType: 'FOLLOW_UP' });
    if (!sent?.success) throw new Error(`text not sent: ${sent?.error || 'unknown'}`);
    return;
  }
  if (!isDeliverableEmail(c.ownerEmail)) {
    throw new Error('no deliverable email for follow-up');
  }
  const html = renderBrandedEmail({
    preheader: msg.preheader,
    heading: msg.heading,
    bodyHtml: msg.bodyHtml,
    ctaLabel: msg.ctaLabel || `Open ${c.petName || 'your'} case page`,
    ctaUrl: url,
    footnote: `You're getting this because you reported ${c.petName || 'a pet'} lost. It stops automatically once they're home.`,
  });
  const sent = await sendEmail({ to: c.ownerEmail, subject: msg.subject, html });
  if (!sent?.success) throw new Error(`email not sent: ${sent?.error || 'unknown'}`);
}

/**
 * Send every due follow-up (bounded, oldest first). Idempotent + concurrency
 * safe via an atomic PENDING->SUCCESS claim. Returns a small stats object.
 */
export async function drainDueFollowUps({ limit = 25 } = {}) {
  const now = new Date();
  const due = await prisma.caseFollowUp.findMany({
    where: { status: 'PENDING', dueAt: { lte: now } },
    orderBy: { dueAt: 'asc' },
    take: Math.max(1, Math.min(limit, 100)),
    include: { case: true },
  });

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const fu of due) {
    // Atomically claim the row so a concurrent drainer can't also send it.
    const claim = await prisma.caseFollowUp.updateMany({
      where: { id: fu.id, status: 'PENDING' },
      data: { status: 'SUCCESS', sentAt: now },
    });
    if (claim.count === 0) continue; // another drainer got it first

    const c = fu.case;
    if (!c || isResolved(c)) {
      await prisma.caseFollowUp.update({
        where: { id: fu.id },
        data: { status: 'SKIPPED', error: c ? 'case resolved' : 'case missing' },
      });
      skipped += 1;
      continue;
    }

    try {
      await deliverFollowUp(fu, c);
      sent += 1;
    } catch (err) {
      await prisma.caseFollowUp.update({
        where: { id: fu.id },
        data: { status: 'FAILED', error: String(err?.message || err).slice(0, 300) },
      });
      failed += 1;
    }
  }

  return { processed: due.length, sent, skipped, failed };
}

/** Fire-and-forget bounded drain for piggybacking on other requests. Never throws. */
export function piggybackDrain(limit = 5) {
  Promise.resolve()
    .then(() => drainDueFollowUps({ limit }))
    .catch(() => {});
}
