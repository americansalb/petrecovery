/**
 * What Sarama's answers cost, and how much of it each person may spend.
 *
 * Founder, 2026-12-27, asked whether Sarama should answer questions as an
 * AI: "Haiku with a limit we can give to people. Keep it $10 limit for me
 * right nnow as a dev". So:
 *
 *  - She answers on Claude Haiku, the current one, and no other model.
 *  - Every person has a limit in dollars. An admin gives it, one person at
 *    a time (`User.saramaLimitCents`, on the admin's page for that person).
 *    Whoever runs the site (the ADMIN role) has $10 without being given
 *    one. Everybody else has none until they are given one, and without a
 *    limit she is not offered at all: the page looks as it did.
 *  - The limit is a total, not a month's. It does not come back by itself:
 *    it is raised by an admin. Nothing here was asked to renew.
 *  - Every answer is written down with what it cost (`SaramaUsage`), from
 *    the token counts the model reports and the price list below. The row
 *    is written BEFORE the model is asked, at the most the answer can
 *    cost, so two questions sent at once cannot both slip under the limit,
 *    and it is set to the real cost when the answer comes back.
 *
 * Prices are Anthropic's for Claude Haiku 5.5, read from its price list on
 * 2026-12-27 (https://platform.claude.com/docs/en/about-claude/pricing).
 * A change of price or of model is a change to this file and its test.
 */
import prisma from '@/app/lib/prisma';

/** The model she answers on. */
export const SARAMA_MODEL = 'claude-haiku-5-5';

/**
 * Dollars for a million tokens, which is millionths of a dollar for one
 * token. Two price cards, chosen by how long the whole prompt is: its
 * input tokens, cache reads and cache writes together.
 */
export const PRICE = {
  longOver: 100_000,
  short: { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 },
  long: { input: 0.5, cacheWrite: 0.625, cacheRead: 0.05, output: 2.5 },
};

/** What whoever runs the site may spend without being given a limit: $10. */
export const DEV_LIMIT_CENTS = 1000;
/** The most an admin can give one person: $100. A larger number is a typing mistake. */
export const LIMIT_MAX_CENTS = 10000;

const MICROS_PER_CENT = 10000;
const whole = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
/** Up to the next whole number: a sum that is whole but for the last bit of arithmetic stays whole, and nothing is less than 0. */
const up = (n) => Math.max(0, Math.ceil(n - 1e-9));

/**
 * What one answer cost, in millionths of a dollar, from the usage the
 * model reports. Rounded up, so the ledger never says less than the bill.
 */
export function costMicros(usage = {}) {
  const input = whole(usage.input_tokens);
  const write = whole(usage.cache_creation_input_tokens);
  const read = whole(usage.cache_read_input_tokens);
  const output = whole(usage.output_tokens);
  const card = input + write + read > PRICE.longOver ? PRICE.long : PRICE.short;
  return up(input * card.input + write * card.cacheWrite + read * card.cacheRead + output * card.output);
}

/**
 * The most one answer can cost, before it is asked for: every character of
 * the prompt counted as half a token (text is three to four characters a
 * token, so this is well over), all of it at the price of a cache write,
 * and every token the answer is allowed.
 */
export function reserveMicros(promptChars, maxTokens) {
  const input = Math.ceil(whole(promptChars) / 2);
  const card = input > PRICE.longOver ? PRICE.long : PRICE.short;
  return up(input * card.cacheWrite + whole(maxTokens) * card.output);
}

/**
 * A person's limit in cents: the one they were given, or else what their
 * role has. `user`: { role, saramaLimitCents }.
 */
export function limitCentsFor(user) {
  if (!user) return 0;
  if (Number.isInteger(user.saramaLimitCents)) return Math.min(LIMIT_MAX_CENTS, Math.max(0, user.saramaLimitCents));
  return user.role === 'ADMIN' ? DEV_LIMIT_CENTS : 0;
}

/**
 * A limit as an admin typed it, or null to go back to the role's own.
 * Throws a sentence for anything that is not a whole number of cents from
 * 0 to the most that can be given.
 */
export function limitFromAdmin(value) {
  if (value === null || value === '') return null;
  const cents = typeof value === 'string' ? Number(value) : value;
  if (!Number.isInteger(cents) || cents < 0 || cents > LIMIT_MAX_CENTS) {
    throw new Error(`A Sarama limit is a whole number of cents from 0 to ${LIMIT_MAX_CENTS}.`);
  }
  return cents;
}

/** Cents as dollars, for a person to read: "$9.87". */
export const dollars = (cents) => `$${(Math.max(0, cents) / 100).toFixed(2)}`;

const sumOf = async (userId) => {
  const got = await prisma.saramaUsage.aggregate({ where: { userId }, _sum: { costMicros: true } });
  return Number(got?._sum?.costMicros || 0);
};

/**
 * Where a person stands: { limitCents, spentMicros, leftCents, on }. `on`
 * is whether she is offered to them at all, which is whether they have a
 * limit. Someone who has used theirs up still has one.
 */
export async function allowanceFor(userId) {
  if (!userId) return { limitCents: 0, spentMicros: 0, leftCents: 0, on: false };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, saramaLimitCents: true } });
  const limitCents = limitCentsFor(user);
  if (!limitCents) return { limitCents: 0, spentMicros: 0, leftCents: 0, on: false };
  const spentMicros = await sumOf(userId);
  return { limitCents, spentMicros, leftCents: Math.max(0, Math.floor((limitCents * MICROS_PER_CENT - spentMicros) / MICROS_PER_CENT)), on: true };
}

/**
 * Set aside the most an answer can cost. The row is written first and the
 * total is read after, so of two questions sent at once at least one sees
 * both. Returns the row's id, or null where it would pass the limit (the
 * row is then taken back).
 */
export async function reserve({ userId, caseId = null, micros, limitCents }) {
  const row = await prisma.saramaUsage.create({
    data: { userId, caseId, model: SARAMA_MODEL, costMicros: micros, settled: false },
    select: { id: true },
  });
  const spent = await sumOf(userId);
  if (spent > limitCents * MICROS_PER_CENT) {
    await prisma.saramaUsage.delete({ where: { id: row.id } }).catch(() => null);
    return null;
  }
  return row.id;
}

/** The answer came back: the row says what it cost. Returns that cost. */
export async function settle(id, usage) {
  const cost = costMicros(usage);
  await prisma.saramaUsage.update({
    where: { id },
    data: { costMicros: cost, inputTokens: whole(usage?.input_tokens) + whole(usage?.cache_creation_input_tokens) + whole(usage?.cache_read_input_tokens), outputTokens: whole(usage?.output_tokens), settled: true },
  });
  return cost;
}

/** The model was never asked, or refused the request outright: nothing was spent, and the row goes. */
export async function release(id) {
  await prisma.saramaUsage.delete({ where: { id } }).catch(() => null);
}
