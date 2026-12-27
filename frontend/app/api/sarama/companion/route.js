import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import Anthropic from '@anthropic-ai/sdk';
import { authOptions } from '@/app/lib/auth';
import prisma from '@/app/lib/prisma';
import { withRateLimitAsync, checkGlobalLimitAsync, rateLimitResponse, RateLimitPresets } from '@/app/lib/rateLimit';
import { missionWhere } from '@/app/lib/shareMetadata';
import { isCaseOpen } from '@/app/lib/caseStatus';
import { searcherFor } from '@/app/lib/searcher';
import { readForceGround } from '@/app/lib/forceGround';
import { SARAMA_MODEL, allowanceFor, reserve, reserveMicros, settle, release } from '@/app/lib/sarama/budget';
import { companionPrompt, turnsFrom, FALLBACK, QUESTION_MAX } from '@/app/lib/sarama/companion';

/**
 * Ask Sarama about one pet's search (POST), and whether she is offered to
 * this person at all (GET).
 *
 * Founder, 2026-12-27: "Haiku with a limit we can give to people. Keep it
 * $10 limit for me right nnow as a dev". She answers on Claude Haiku, from
 * the site's own words for that search and nothing else
 * (app/lib/sarama/companion.js), inside the limit that person has
 * (app/lib/sarama/budget.js).
 *
 * In this order, and the paid call comes last:
 *  1. Too many requests from one address, or from everyone at once, are
 *     turned away.
 *  2. Only someone signed in is answered: a limit belongs to an account.
 *  3. Someone with no limit is told so. Their page never offered her.
 *  4. The most the answer can cost is set aside. If that would pass the
 *     limit, she says the limit is used up and the model is not asked.
 *  5. The model is asked once. What it reports it used is written down.
 *
 * No question and no answer is stored. What goes to the model is the
 * question, the last few turns, and the search as companion.js says it:
 * no person's name, no phone number, no house number.
 */

/**
 * Room for the model to think and then answer in a few sentences: its thinking counts toward this, and an answer
 * that runs out before its first word is no answer. It is a ceiling, not a cost: an answer is billed for what it
 * used (at most 0.15 cents of output at this size).
 */
const MAX_TOKENS = 3000;
/** Following her rules matters more than a second saved: Anthropic's own advice for an assistant that must keep to them. */
const EFFORT = 'high';
const GLOBAL_PER_MIN = parseInt(process.env.SARAMA_COMPANION_MAX_PER_MIN || '60', 10);

const PET_SELECT = {
  id: true,
  caseNumber: true,
  status: true,
  reportType: true,
  petName: true,
  petSpecies: true,
  petBreed: true,
  petColor: true,
  details: true,
  lastSeenAt: true,
  lastSeenAddress: true,
  lastSeenLatitude: true,
  lastSeenLongitude: true,
};

const say = (body, status = 200) => NextResponse.json(body, { status });
const configured = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function GET(request) {
  const limit = await withRateLimitAsync(request, RateLimitPresets.SEARCH_READ, 'sarama-companion-read');
  if (!limit.success) return rateLimitResponse(limit);
  const session = await getServerSession(authOptions).catch(() => null);
  const allowance = await allowanceFor(session?.user?.id || null).catch(() => null);
  // Offered only where she can answer: a person with a limit, on a site that has its key.
  if (!allowance?.on || !configured()) return say({ on: false });
  return say({ on: true, limitCents: allowance.limitCents, leftCents: allowance.leftCents });
}

export async function POST(request) {
  const limit = await withRateLimitAsync(request, { windowMs: 60 * 1000, maxRequests: 12, blockDurationMs: 60 * 1000 }, 'sarama-companion');
  if (!limit.success) return rateLimitResponse(limit);
  const everyone = await checkGlobalLimitAsync('sarama:companion', { windowMs: 60 * 1000, maxRequests: GLOBAL_PER_MIN });
  if (!everyone.success) return say({ error: 'Sarama is busy right now. Ask again in a minute.', code: 'BUSY' }, 503);

  const session = await getServerSession(authOptions).catch(() => null);
  const userId = session?.user?.id || null;
  if (!userId) return say({ error: 'Sign in to ask Sarama.', code: 'SIGN_IN' }, 401);
  if (!configured()) {
    console.error('Sarama cannot answer: ANTHROPIC_API_KEY is not set.');
    return say({ error: 'Sarama cannot answer questions right now. Everything else on the page still works.', code: 'SARAMA_UNCONFIGURED' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return say({ error: 'That did not arrive whole. Ask again.', code: 'BAD_REQUEST' }, 400);
  }
  const question = typeof body?.message === 'string' ? body.message.trim() : '';
  const caseRef = typeof body?.caseNumber === 'string' ? body.caseNumber.trim() : '';
  if (!question || !caseRef) return say({ error: 'Type a question for Sarama.', code: 'BAD_REQUEST' }, 400);
  if (question.length > QUESTION_MAX) return say({ error: `Ask it in ${QUESTION_MAX} letters or fewer.`, code: 'TOO_LONG' }, 400);

  const allowance = await allowanceFor(userId);
  if (!allowance.on) return say({ error: 'Sarama does not answer questions on this account yet.', code: 'NO_LIMIT' }, 403);

  const pet = await prisma.case.findFirst({ where: missionWhere(caseRef), select: PET_SELECT });
  if (!pet) return say({ error: 'This does not match a pet.', code: 'NOT_FOUND' }, 404);
  if (pet.reportType !== 'LOST' || !isCaseOpen(pet.status)) return say({ error: 'There is no search open for this pet.', code: 'NO_SEARCH' }, 409);

  const now = Date.now();
  const searcher = await searcherFor(request, pet.id).catch(() => null);
  // The owner runs the search; the site's admins see it as the owner does; everyone else is helping.
  const role = searcher?.isOwner ? 'owner' : searcher?.leads ? 'lead' : 'helper';
  const [tasks, ground] = await Promise.all([
    prisma.searchTask.findMany({ where: { caseId: pet.id }, orderBy: { createdAt: 'asc' }, select: { kind: true, status: true } }).catch(() => []),
    // Read with no names: nobody's name is handed to the model.
    readForceGround([{ id: pet.id, caseNumber: pet.caseNumber, name: pet.petName, lat: pet.lastSeenLatitude, lng: pet.lastSeenLongitude }], { withNames: false, now })
      .then((read) => read.searches[0] || null)
      .catch(() => null),
  ]);
  const { stable, state } = companionPrompt({ pet, role, tasks, ground, now });
  const messages = [...turnsFrom(body?.history), { role: 'user', content: question }];

  const chars = stable.length + state.length + messages.reduce((sum, m) => sum + m.content.length, 0);
  const held = await reserve({ userId, caseId: pet.id, micros: reserveMicros(chars, MAX_TOKENS), limitCents: allowance.limitCents });
  if (!held) return say({ error: 'Your Sarama limit is used up.', code: 'LIMIT_REACHED', limitCents: allowance.limitCents, leftCents: 0 }, 402);

  let response;
  try {
    const client = new Anthropic({ timeout: 25 * 1000, maxRetries: 1 });
    response = await client.messages.create({
      model: SARAMA_MODEL,
      max_tokens: MAX_TOKENS,
      output_config: { effort: EFFORT },
      // What does not change between questions first, kept by the model for the next one; how the search stands after it.
      system: [
        { type: 'text', text: stable, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: state },
      ],
      messages,
    });
  } catch (error) {
    // A request the API turned away was never billed, and its money goes back. Anything else may have been
    // answered and billed before it was lost, so what was set aside stays counted.
    const refusedOutright = error instanceof Anthropic.APIError && error.status >= 400 && error.status < 500;
    if (refusedOutright) await release(held);
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      console.error('Sarama cannot answer: the Anthropic key was refused.');
      return say({ error: 'Sarama cannot answer questions right now. Everything else on the page still works.', code: 'SARAMA_UNCONFIGURED' }, 503);
    }
    if (error instanceof Anthropic.RateLimitError) return say({ error: 'Sarama is busy right now. Ask again in a minute.', code: 'BUSY' }, 503);
    console.error('Sarama could not answer:', error instanceof Anthropic.APIError ? `${error.status} ${error.name}` : error?.name || 'error');
    return say({ error: 'Sarama could not answer just now. Ask again in a minute.', code: 'UPSTREAM' }, 502);
  }

  await settle(held, response.usage).catch((error) => console.error('Sarama usage was not written:', error?.name || 'error'));
  const name = pet.petName || 'this pet';
  // A reply can begin with thinking: the words are the text blocks, wherever they come.
  const text = (response.content || []).filter((block) => block.type === 'text').map((block) => block.text).join('\n').trim();
  const reply = response.stop_reason === 'refusal' ? FALLBACK.refused(name) : text || FALLBACK.empty();
  const after = await allowanceFor(userId).catch(() => allowance);
  return say({ reply, limitCents: after.limitCents, leftCents: after.leftCents });
}
