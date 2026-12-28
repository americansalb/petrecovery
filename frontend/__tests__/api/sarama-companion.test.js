/**
 * Asking Sarama about a search (POST /api/sarama/companion), and whether
 * she is offered at all (GET).
 *
 * Founder, 2026-12-27: "Haiku with a limit we can give to people. Keep it
 * $10 limit for me right nnow as a dev". The paid call comes last: nobody
 * signed out, nobody without a limit and nobody past their limit reaches
 * the model, and every answer is written down with what it cost.
 */

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: {
    user: { findUnique: jest.fn() },
    case: { findFirst: jest.fn() },
    searchTask: { findMany: jest.fn() },
    saramaUsage: { aggregate: jest.fn(), create: jest.fn(), delete: jest.fn(), update: jest.fn() },
  },
}));
jest.mock('next-auth', () => ({ __esModule: true, getServerSession: jest.fn() }));
jest.mock('@/app/lib/auth', () => ({ __esModule: true, authOptions: {} }));
jest.mock('@/app/lib/searcher', () => ({ __esModule: true, searcherFor: jest.fn() }));
jest.mock('@/app/lib/forceGround', () => ({ __esModule: true, readForceGround: jest.fn() }));
jest.mock('@/app/lib/rateLimit', () => {
  const { NextResponse } = require('next/server');
  return {
    __esModule: true,
    RateLimitPresets: { SEARCH_READ: {} },
    withRateLimitAsync: jest.fn(async () => ({ success: true })),
    checkGlobalLimitAsync: jest.fn(async () => ({ success: true })),
    rateLimitResponse: jest.fn(() => NextResponse.json({ error: 'Too many requests' }, { status: 429 })),
  };
});
jest.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {
    constructor(status, name = 'APIError') {
      super(name);
      this.status = status;
      this.name = name;
    }
  }
  class AuthenticationError extends APIError {
    constructor() {
      super(401, 'AuthenticationError');
    }
  }
  class PermissionDeniedError extends APIError {
    constructor() {
      super(403, 'PermissionDeniedError');
    }
  }
  class RateLimitError extends APIError {
    constructor() {
      super(429, 'RateLimitError');
    }
  }
  const create = jest.fn();
  const Anthropic = jest.fn().mockImplementation(() => ({ messages: { create } }));
  Object.assign(Anthropic, { APIError, AuthenticationError, PermissionDeniedError, RateLimitError, create });
  return { __esModule: true, default: Anthropic };
});

import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import Anthropic from '@anthropic-ai/sdk';
import prisma from '@/app/lib/prisma';
import { searcherFor } from '@/app/lib/searcher';
import { readForceGround } from '@/app/lib/forceGround';
import { withRateLimitAsync, checkGlobalLimitAsync } from '@/app/lib/rateLimit';
import { GET, POST } from '@/app/api/sarama/companion/route';

const NOW = Date.now();
const PET = {
  id: 'case-1',
  caseNumber: 'CAR-2026-TIFFNY',
  status: 'ACTIVE',
  reportType: 'LOST',
  petName: 'Tiffany',
  petSpecies: 'DOG',
  petBreed: 'Husky',
  petColor: 'Grey and white',
  details: { temperament: 'SHY' },
  lastSeenAt: new Date(NOW - 6 * 24 * 60 * 60 * 1000),
  lastSeenAddress: '412 Kings Rd, Carpentersville, IL',
  lastSeenLatitude: 42.12,
  lastSeenLongitude: -88.25,
};
const GROUND = { started: true, total: 5, searched: 2, taken: 1, quiet: ['North side'], next: { name: 'North side', line: 'Not searched yet' }, seen: null };
const ANSWER = {
  stop_reason: 'end_turn',
  content: [
    { type: 'thinking', thinking: '', signature: 'sig' },
    { type: 'text', text: 'Next in the plan is calls to the shelters and vets nearby.' },
  ],
  usage: { input_tokens: 300, cache_creation_input_tokens: 2700, cache_read_input_tokens: 0, output_tokens: 400 },
};

const ask = (body) =>
  POST(new NextRequest('https://www.reunitepets.org/api/sarama/companion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
const question = (more = {}) => ({ caseNumber: 'CAR-2026-TIFFNY', message: 'What do I do next?', ...more });
const sent = () => Anthropic.create.mock.calls[0][0];

beforeEach(() => {
  jest.clearAllMocks();
  process.env.ANTHROPIC_API_KEY = 'test-key';
  withRateLimitAsync.mockResolvedValue({ success: true });
  checkGlobalLimitAsync.mockResolvedValue({ success: true });
  getServerSession.mockResolvedValue({ user: { id: 'dev' } });
  prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN', saramaLimitCents: null });
  prisma.case.findFirst.mockResolvedValue(PET);
  prisma.searchTask.findMany.mockResolvedValue([{ kind: 'FLYERS', status: 'DONE' }, { kind: 'POSTS', status: 'OPEN' }]);
  prisma.saramaUsage.aggregate.mockResolvedValue({ _sum: { costMicros: 2000 } });
  prisma.saramaUsage.create.mockResolvedValue({ id: 'row-1' });
  prisma.saramaUsage.delete.mockResolvedValue({});
  prisma.saramaUsage.update.mockResolvedValue({});
  searcherFor.mockResolvedValue({ id: 'dev', userId: 'dev', firstName: 'Avery', isOwner: true, leads: true, seesNames: true });
  readForceGround.mockResolvedValue({ searches: [GROUND], goal: { fresh: 0, total: 0 } });
  Anthropic.create.mockResolvedValue(ANSWER);
});

afterAll(() => {
  delete process.env.ANTHROPIC_API_KEY;
});

describe('who is answered', () => {
  test('nobody who is signed out: a limit belongs to an account', async () => {
    getServerSession.mockResolvedValue(null);
    const res = await ask(question());
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe('SIGN_IN');
    expect(Anthropic.create).not.toHaveBeenCalled();
    expect(prisma.saramaUsage.create).not.toHaveBeenCalled();
  });

  test('nobody without a limit, and nothing is set aside for them', async () => {
    prisma.user.findUnique.mockResolvedValue({ role: 'USER', saramaLimitCents: null });
    const res = await ask(question());
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('NO_LIMIT');
    expect(Anthropic.create).not.toHaveBeenCalled();
    expect(prisma.saramaUsage.create).not.toHaveBeenCalled();
  });

  test('someone an admin gave a limit to is answered', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'sarah' } });
    prisma.user.findUnique.mockResolvedValue({ role: 'USER', saramaLimitCents: 200 });
    searcherFor.mockResolvedValue({ id: 'sarah', userId: 'sarah', firstName: 'Sarah', isOwner: false, leads: false, seesNames: true });
    const res = await ask(question());
    expect(res.status).toBe(200);
    expect(prisma.saramaUsage.create.mock.calls[0][0].data.userId).toBe('sarah');
  });

  test('too many requests are turned away before anything else is read', async () => {
    withRateLimitAsync.mockResolvedValue({ success: false });
    expect((await ask(question())).status).toBe(429);
    expect(getServerSession).not.toHaveBeenCalled();
    withRateLimitAsync.mockResolvedValue({ success: true });
    checkGlobalLimitAsync.mockResolvedValue({ success: false });
    const busy = await ask(question());
    expect(busy.status).toBe(503);
    expect((await busy.json()).code).toBe('BUSY');
    expect(Anthropic.create).not.toHaveBeenCalled();
  });

  test('a site without its key says she cannot answer, and asks nobody', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const res = await ask(question());
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe('SARAMA_UNCONFIGURED');
    expect(Anthropic.create).not.toHaveBeenCalled();
  });
});

describe('the limit', () => {
  test('the most the answer can cost is set aside before the model is asked', async () => {
    const order = [];
    prisma.saramaUsage.create.mockImplementation(async () => {
      order.push('set aside');
      return { id: 'row-1' };
    });
    Anthropic.create.mockImplementation(async () => {
      order.push('model');
      return ANSWER;
    });
    await ask(question());
    expect(order).toEqual(['set aside', 'model']);
    const held = prisma.saramaUsage.create.mock.calls[0][0].data;
    expect(held).toMatchObject({ userId: 'dev', caseId: 'case-1', model: 'claude-haiku-5-5', settled: false });
    // Every character as half a token at the dearest input price, and every token she may answer with.
    expect(held.costMicros).toBeGreaterThan(1000);
    expect(held.costMicros).toBeLessThan(5000);
  });

  test('past the limit she says it is used up, and the model is not asked', async () => {
    prisma.saramaUsage.aggregate.mockResolvedValue({ _sum: { costMicros: 10000001 } });
    const res = await ask(question());
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({ code: 'LIMIT_REACHED', leftCents: 0, limitCents: 1000 });
    expect(Anthropic.create).not.toHaveBeenCalled();
    expect(prisma.saramaUsage.delete).toHaveBeenCalledWith({ where: { id: 'row-1' } });
  });

  test('what the model says it used is what is written down', async () => {
    const res = await ask(question());
    expect(res.status).toBe(200);
    // 300 at $0.10, 2,700 written to the cache at $0.125, 400 out at $0.50, for a million.
    expect(prisma.saramaUsage.update).toHaveBeenCalledWith({ where: { id: 'row-1' }, data: { costMicros: 30 + 338 + 200, inputTokens: 3000, outputTokens: 400, settled: true } });
    expect(await res.json()).toMatchObject({ limitCents: 1000, leftCents: 999 });
  });

  test('a request the API turned away was never billed: its money goes back', async () => {
    Anthropic.create.mockRejectedValue(new Anthropic.APIError(400, 'BadRequestError'));
    const res = await ask(question());
    expect(res.status).toBe(502);
    expect(prisma.saramaUsage.delete).toHaveBeenCalledWith({ where: { id: 'row-1' } });
    expect(prisma.saramaUsage.update).not.toHaveBeenCalled();
  });

  test('an answer lost on the way may have been billed: what was set aside stays counted', async () => {
    Anthropic.create.mockRejectedValue(new Error('timed out'));
    const res = await ask(question());
    expect(res.status).toBe(502);
    expect(prisma.saramaUsage.delete).not.toHaveBeenCalled();
    const server = new Anthropic.APIError(529, 'OverloadedError');
    Anthropic.create.mockRejectedValue(server);
    await ask(question());
    expect(prisma.saramaUsage.delete).not.toHaveBeenCalled();
  });

  test('a busy model and a refused key are said in plain words', async () => {
    Anthropic.create.mockRejectedValue(new Anthropic.RateLimitError());
    const busy = await ask(question());
    expect(busy.status).toBe(503);
    expect((await busy.json()).code).toBe('BUSY');
    Anthropic.create.mockRejectedValue(new Anthropic.AuthenticationError());
    const refused = await ask(question());
    expect(refused.status).toBe(503);
    expect((await refused.json()).code).toBe('SARAMA_UNCONFIGURED');
  });
});

describe('what the model is sent', () => {
  test('the current Haiku, with nothing the model rejects and nothing that widens her', async () => {
    await ask(question());
    const body = sent();
    expect(body.model).toBe('claude-haiku-5-5');
    expect(body.max_tokens).toBe(3000);
    expect(body.output_config).toEqual({ effort: 'high' });
    for (const key of ['temperature', 'top_p', 'top_k', 'fallbacks', 'tools', 'thinking']) expect(body).not.toHaveProperty(key);
  });

  test('what does not change first, kept between questions; how the search stands after it', async () => {
    await ask(question());
    const [stable, state] = sent().system;
    expect(stable.cache_control).toEqual({ type: 'ephemeral' });
    expect(stable.text).toContain('Answer from the sources below and from nothing else.');
    expect(stable.text).toContain('<the_plan>');
    expect(state.cache_control).toBeUndefined();
    expect(state.text).toContain('The area the page names to search next: North side (Not searched yet).');
  });

  test('the question last, after what was said before it', async () => {
    await ask(question({ history: [{ role: 'user', content: 'Hello' }, { role: 'assistant', content: 'Hello.' }] }));
    expect(sent().messages).toEqual([
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hello.' },
      { role: 'user', content: 'What do I do next?' },
    ]);
  });

  test('nobody\'s name: the ground is read without names, and the reader\'s own is not sent', async () => {
    await ask(question());
    expect(readForceGround).toHaveBeenCalledWith([{ id: 'case-1', caseNumber: 'CAR-2026-TIFFNY', name: 'Tiffany', lat: 42.12, lng: -88.25 }], expect.objectContaining({ withNames: false }));
    const all = JSON.stringify(sent());
    expect(all).not.toContain('Avery');
    expect(all).not.toContain('412');
  });

  test('whoever runs the search is told the next task; someone helping is not told of a station or a trap', async () => {
    await ask(question());
    expect(sent().system[0].text).toContain('Feeding station.');
    expect(sent().system[1].text).toContain('The next task in the plan that nobody has set up: Shelters and vets.');
    expect(sent().system[0].text).toContain("You are talking with Tiffany's owner, who runs this search.");
    Anthropic.create.mockClear();
    searcherFor.mockResolvedValue({ id: 'dev', userId: 'dev', isOwner: false, leads: false });
    await ask(question());
    expect(sent().system[0].text).not.toContain('Feeding station.');
    expect(sent().system[1].text).not.toContain('The next task in the plan');
  });

  test('an admin who is not the owner is told what the owner is, and is not called the owner', async () => {
    searcherFor.mockResolvedValue({ id: 'dev', userId: 'dev', isOwner: false, leads: true, admin: true });
    await ask(question());
    expect(sent().system[0].text).toContain("They are not Tiffany's owner.");
    expect(sent().system[0].text).toContain('Feeding station.');
  });

  test('someone only looking, whom the search does not know, is someone helping', async () => {
    searcherFor.mockResolvedValue(null);
    await ask(question());
    expect(sent().system[0].text).toContain('You are talking with someone who is helping look for Tiffany.');
    expect(sent().system[0].text).not.toContain('Feeding station.');
  });
});

describe('what she answers', () => {
  test('the words of the answer, wherever they come after the model\'s thinking', async () => {
    const res = await ask(question());
    expect((await res.json()).reply).toBe('Next in the plan is calls to the shelters and vets nearby.');
  });

  test('a question the model declines is answered in her own words, and still written down', async () => {
    Anthropic.create.mockResolvedValue({ stop_reason: 'refusal', content: [], usage: { input_tokens: 3000, output_tokens: 0 } });
    const res = await ask(question());
    expect(res.status).toBe(200);
    expect((await res.json()).reply).toBe("I can't answer that one. I can help with the search for Tiffany: what to do next, how to look, and how the search stands.");
    expect(prisma.saramaUsage.update).toHaveBeenCalled();
  });

  test('an answer that ran out before any words is not shown as empty', async () => {
    Anthropic.create.mockResolvedValue({ stop_reason: 'max_tokens', content: [{ type: 'thinking', thinking: '', signature: 's' }], usage: { input_tokens: 3000, output_tokens: 3000 } });
    expect((await (await ask(question())).json()).reply).toBe('I could not finish that answer. Ask me again in a few words.');
  });
});

describe('what is asked of her', () => {
  test('a question and a pet, and no more than 600 letters', async () => {
    expect((await ask({ caseNumber: 'CAR-2026-TIFFNY', message: '   ' })).status).toBe(400);
    expect((await ask({ message: 'What next?' })).status).toBe(400);
    expect((await ask('not json')).status).toBe(400);
    const long = await ask(question({ message: 'a'.repeat(601) }));
    expect(long.status).toBe(400);
    expect((await long.json()).code).toBe('TOO_LONG');
    expect(Anthropic.create).not.toHaveBeenCalled();
  });

  test('only an open search for a lost pet', async () => {
    prisma.case.findFirst.mockResolvedValue(null);
    expect((await ask(question())).status).toBe(404);
    prisma.case.findFirst.mockResolvedValue({ ...PET, reportType: 'FOUND' });
    expect((await ask(question())).status).toBe(409);
    prisma.case.findFirst.mockResolvedValue({ ...PET, status: 'RESOLVED' });
    expect((await ask(question())).status).toBe(409);
    expect(Anthropic.create).not.toHaveBeenCalled();
  });
});

describe('whether she is offered', () => {
  const offered = async () => (await GET(new NextRequest('https://www.reunitepets.org/api/sarama/companion'))).json();

  test('to someone with a limit, with what is left of it', async () => {
    expect(await offered()).toEqual({ on: true, limitCents: 1000, leftCents: 999 });
  });

  test('not to someone signed out, without a limit, or on a site without its key', async () => {
    getServerSession.mockResolvedValue(null);
    expect(await offered()).toEqual({ on: false });
    getServerSession.mockResolvedValue({ user: { id: 'u' } });
    prisma.user.findUnique.mockResolvedValue({ role: 'USER', saramaLimitCents: null });
    expect(await offered()).toEqual({ on: false });
    prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN', saramaLimitCents: null });
    delete process.env.ANTHROPIC_API_KEY;
    expect(await offered()).toEqual({ on: false });
  });
});

describe('the page', () => {
  const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

  test('draws nothing for someone who is not offered her, and asks nothing for a visitor', () => {
    const box = read('app/components/AskSarama.js');
    expect(box).toContain("if (status !== 'authenticated' || !allowance?.on || !caseNumber) return null;");
    // A visitor's page (and a crawler's) makes no request about a limit: a limit belongs to an account.
    expect(box).toContain("if (status !== 'authenticated') return undefined;");
  });

  test('has her box on an open search for a lost pet, on a computer and on a phone', () => {
    const page = read('app/cases/[caseNumber]/CasePageClient.js');
    expect(page).toContain("{open && status.key === 'lost' && !ownSearch && <AskSarama caseNumber={caseRefNumber} name={name} dark />}");
    expect(page).toContain("{open && status.key === 'lost' && !ownSearch && <AskSarama caseNumber={caseRefNumber} name={name} />}");
  });

  test('for whoever runs the search the box is inside her own card, where the canvas drew it', () => {
    // Founder, 2026-12-27: "where can they see their AI companion that helps them through every step?" On the
    // page of someone running a search she has a card, with the step she would take next, and the box is in it.
    const desk = read('app/cases/[caseNumber]/components/OwnerDesk.js');
    expect(desk).toContain('<AskSarama caseNumber={caseNumber} name={name} inside className="border-t border-midnight-200 pt-3" />');
    const box = read('app/components/AskSarama.js');
    expect(box).toMatch(/inside = false/);
    // Still nothing for someone with no limit: the card is hers without it.
    expect(box).toContain("if (status !== 'authenticated' || !allowance?.on || !caseNumber) return null;");
  });

  test('stores no question and no answer: the ledger has counts and a cost', () => {
    const schema = read('prisma/schema.prisma');
    const table = schema.slice(schema.indexOf('model SaramaUsage {'), schema.indexOf('}', schema.indexOf('model SaramaUsage {')));
    expect(table).toContain('costMicros');
    expect(table).not.toMatch(/question|answer|message|content|text/i);
  });

  test('an admin gives a limit on the page for that person, checked by the same rule', () => {
    expect(read('app/api/admin/users/[id]/route.js')).toContain('data.saramaLimitCents = limitFromAdmin(updates.saramaLimitCents);');
    expect(read('app/admin/users/[id]/page.js')).toContain('body: JSON.stringify({ saramaLimitCents: cents })');
  });
});
