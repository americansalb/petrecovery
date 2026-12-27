/**
 * What Sarama's answers cost, and each person's limit
 * (app/lib/sarama/budget.js).
 *
 * Founder, 2026-12-27: "Haiku with a limit we can give to people. Keep it
 * $10 limit for me right nnow as a dev". The model, the prices and the
 * $10 are written here as numbers, so changing one is a decision and not a
 * slip: a wrong price makes the limit a lie in either direction.
 */

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: {
    user: { findUnique: jest.fn() },
    saramaUsage: { aggregate: jest.fn(), create: jest.fn(), delete: jest.fn(), update: jest.fn() },
  },
}));

import prisma from '@/app/lib/prisma';
import {
  SARAMA_MODEL,
  PRICE,
  DEV_LIMIT_CENTS,
  LIMIT_MAX_CENTS,
  costMicros,
  reserveMicros,
  limitCentsFor,
  limitFromAdmin,
  dollars,
  allowanceFor,
  reserve,
  settle,
  release,
} from '@/app/lib/sarama/budget';

beforeEach(() => {
  jest.clearAllMocks();
  prisma.saramaUsage.delete.mockResolvedValue({});
  prisma.saramaUsage.update.mockResolvedValue({});
});

describe('the model and its prices', () => {
  test('she answers on the current Claude Haiku, named without a date', () => {
    expect(SARAMA_MODEL).toBe('claude-haiku-5-5');
  });

  test('the price list is Anthropic\'s for that model, in dollars for a million tokens', () => {
    expect(PRICE.longOver).toBe(100000);
    expect(PRICE.short).toEqual({ input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 });
    expect(PRICE.long).toEqual({ input: 0.5, cacheWrite: 0.625, cacheRead: 0.05, output: 2.5 });
  });

  test('an answer costs its tokens at those prices, in millionths of a dollar', () => {
    expect(costMicros({ input_tokens: 3000, output_tokens: 400 })).toBe(500);
    expect(costMicros({ input_tokens: 1000, cache_creation_input_tokens: 2000, cache_read_input_tokens: 2000, output_tokens: 100 })).toBe(100 + 250 + 20 + 50);
  });

  test('it is rounded up, never down: the ledger never says less than the bill', () => {
    expect(costMicros({ input_tokens: 1 })).toBe(1);
    expect(costMicros({ input_tokens: 11, output_tokens: 1 })).toBe(2);
    expect(costMicros({ input_tokens: 3000, output_tokens: 400 })).toBe(500);
    expect(costMicros({})).toBe(0);
    expect(costMicros({ input_tokens: -5, output_tokens: NaN })).toBe(0);
  });

  test('a prompt over 100,000 tokens is on the higher card, with its cache reads and writes counted in its length', () => {
    expect(costMicros({ input_tokens: 100000, output_tokens: 1000 })).toBe(10000 + 500);
    expect(costMicros({ input_tokens: 100001, output_tokens: 1000 })).toBe(Math.ceil(100001 * 0.5) + 2500);
    expect(costMicros({ input_tokens: 1, cache_read_input_tokens: 100000, output_tokens: 0 })).toBe(Math.ceil(0.5 + 5000));
  });

  test('what is set aside before asking is more than the answer can cost', () => {
    // 12,000 characters are about 3,500 tokens: half a token a character is well over.
    expect(reserveMicros(12000, 2000)).toBe(750 + 1000);
    expect(reserveMicros(12000, 2000)).toBeGreaterThan(costMicros({ cache_creation_input_tokens: 4500, output_tokens: 2000 }));
    expect(reserveMicros(0, 0)).toBe(0);
  });
});

describe('each person\'s limit', () => {
  test('whoever runs the site has $10 without being given one', () => {
    expect(DEV_LIMIT_CENTS).toBe(1000);
    expect(limitCentsFor({ role: 'ADMIN', saramaLimitCents: null })).toBe(1000);
  });

  test('everybody else has none until an admin gives one', () => {
    for (const role of ['USER', 'GUEST', 'PATROL', 'MODERATOR']) expect(limitCentsFor({ role, saramaLimitCents: null })).toBe(0);
    expect(limitCentsFor(null)).toBe(0);
    expect(limitCentsFor(undefined)).toBe(0);
  });

  test('a limit that was given is the limit, for an admin too, and 0 is a limit', () => {
    expect(limitCentsFor({ role: 'USER', saramaLimitCents: 250 })).toBe(250);
    expect(limitCentsFor({ role: 'ADMIN', saramaLimitCents: 0 })).toBe(0);
    expect(limitCentsFor({ role: 'ADMIN', saramaLimitCents: 2500 })).toBe(2500);
    expect(limitCentsFor({ role: 'USER', saramaLimitCents: -40 })).toBe(0);
    expect(limitCentsFor({ role: 'USER', saramaLimitCents: 99999999 })).toBe(LIMIT_MAX_CENTS);
  });

  test('what an admin types is a whole number of cents up to $100, or nothing for the role\'s own', () => {
    expect(limitFromAdmin(null)).toBeNull();
    expect(limitFromAdmin('')).toBeNull();
    expect(limitFromAdmin(500)).toBe(500);
    expect(limitFromAdmin('500')).toBe(500);
    expect(limitFromAdmin(0)).toBe(0);
    expect(limitFromAdmin(LIMIT_MAX_CENTS)).toBe(10000);
    for (const bad of [1.5, -1, LIMIT_MAX_CENTS + 1, 'ten', NaN, {}, true]) expect(() => limitFromAdmin(bad)).toThrow(/whole number of cents/);
  });

  test('dollars are written with two places', () => {
    expect(dollars(1000)).toBe('$10.00');
    expect(dollars(987)).toBe('$9.87');
    expect(dollars(-3)).toBe('$0.00');
  });
});

describe('where a person stands', () => {
  test('someone with no limit is not offered her, and nothing of theirs is counted', async () => {
    prisma.user.findUnique.mockResolvedValue({ role: 'USER', saramaLimitCents: null });
    expect(await allowanceFor('u1')).toEqual({ limitCents: 0, spentMicros: 0, leftCents: 0, on: false });
    expect(prisma.saramaUsage.aggregate).not.toHaveBeenCalled();
    expect(await allowanceFor(null)).toEqual({ limitCents: 0, spentMicros: 0, leftCents: 0, on: false });
  });

  test('what is left is the limit less everything written down, in whole cents', async () => {
    prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN', saramaLimitCents: null });
    prisma.saramaUsage.aggregate.mockResolvedValue({ _sum: { costMicros: 25000 } });
    expect(await allowanceFor('dev')).toEqual({ limitCents: 1000, spentMicros: 25000, leftCents: 997, on: true });
    expect(prisma.saramaUsage.aggregate).toHaveBeenCalledWith({ where: { userId: 'dev' }, _sum: { costMicros: true } });
  });

  test('someone who has used theirs up still has a limit, with nothing left', async () => {
    prisma.user.findUnique.mockResolvedValue({ role: 'USER', saramaLimitCents: 100 });
    prisma.saramaUsage.aggregate.mockResolvedValue({ _sum: { costMicros: 1000500 } });
    expect(await allowanceFor('u2')).toEqual({ limitCents: 100, spentMicros: 1000500, leftCents: 0, on: true });
  });
});

describe('the ledger', () => {
  test('the most an answer can cost is written down before the total is read', async () => {
    const order = [];
    prisma.saramaUsage.create.mockImplementation(async () => {
      order.push('write');
      return { id: 'row-1' };
    });
    prisma.saramaUsage.aggregate.mockImplementation(async () => {
      order.push('read');
      return { _sum: { costMicros: 1750 } };
    });
    expect(await reserve({ userId: 'dev', caseId: 'case-1', micros: 1750, limitCents: 1000 })).toBe('row-1');
    expect(order).toEqual(['write', 'read']);
    expect(prisma.saramaUsage.create).toHaveBeenCalledWith({
      data: { userId: 'dev', caseId: 'case-1', model: 'claude-haiku-5-5', costMicros: 1750, settled: false },
      select: { id: true },
    });
    expect(prisma.saramaUsage.delete).not.toHaveBeenCalled();
  });

  test('past the limit, what was set aside is taken back and nothing is given', async () => {
    prisma.saramaUsage.create.mockResolvedValue({ id: 'row-2' });
    prisma.saramaUsage.aggregate.mockResolvedValue({ _sum: { costMicros: 10000001 } });
    expect(await reserve({ userId: 'dev', micros: 1750, limitCents: 1000 })).toBeNull();
    expect(prisma.saramaUsage.delete).toHaveBeenCalledWith({ where: { id: 'row-2' } });
  });

  test('exactly at the limit is inside it', async () => {
    prisma.saramaUsage.create.mockResolvedValue({ id: 'row-3' });
    prisma.saramaUsage.aggregate.mockResolvedValue({ _sum: { costMicros: 10000000 } });
    expect(await reserve({ userId: 'dev', micros: 1750, limitCents: 1000 })).toBe('row-3');
  });

  test('when the answer comes back the row says what it did cost', async () => {
    expect(await settle('row-1', { input_tokens: 400, cache_creation_input_tokens: 2600, output_tokens: 300 })).toBe(40 + 325 + 150);
    expect(prisma.saramaUsage.update).toHaveBeenCalledWith({ where: { id: 'row-1' }, data: { costMicros: 515, inputTokens: 3000, outputTokens: 300, settled: true } });
  });

  test('a row for a question that was never asked goes', async () => {
    await release('row-9');
    expect(prisma.saramaUsage.delete).toHaveBeenCalledWith({ where: { id: 'row-9' } });
  });
});
