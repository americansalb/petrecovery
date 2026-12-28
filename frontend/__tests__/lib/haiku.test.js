/**
 * The current Claude Haiku, and the five calls that ask it.
 *
 * Until 2026-12-28 these five named the model before it by a dated id and
 * read its answer from content[0]. The current Haiku thinks before it
 * answers, so content[0] is its thinking and the words come after; a limit
 * sized for the answer alone can run out before the first word; and it can
 * decline, which arrives as an ordinary answer. app/lib/ai/haiku.js holds
 * the model's name and how an answer is read. This file holds that, and
 * reads the five calls' source so that none of them drifts back.
 */

import fs from 'fs';
import path from 'path';
import Anthropic from '@anthropic-ai/sdk';
import { HAIKU_MODEL, haiku, readAnswer, statusOf } from '@/app/lib/ai/haiku';
import { SARAMA_MODEL } from '@/app/lib/sarama/budget';

const FRONTEND = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(FRONTEND, rel), 'utf8');

/** Every source file under app/. */
function sourceFiles(dir = 'app') {
  const out = [];
  for (const entry of fs.readdirSync(path.join(FRONTEND, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...sourceFiles(rel));
    else if (/\.(js|jsx|mjs|ts|tsx)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

/** The five calls that moved, with what each asks for. */
const CALLS = {
  'app/api/sarama/route.js': { maxTokens: 'MAX_TOKENS = 2000', effort: "EFFORT = 'medium'" },
  'app/api/ai/analyze-pet/route.js': { maxTokens: 'MAX_TOKENS = 2000', effort: "EFFORT = 'low'" },
  'app/lib/ai/comparePetPhotos.js': { maxTokens: 'MAX_TOKENS = 2000', effort: "EFFORT = 'low'" },
  'app/lib/cascade/aiCopy.js': { maxTokens: 'MAX_TOKENS = 4000', effort: "EFFORT = 'low'" },
  'app/lib/cascade/actions/shareTargets.js': { maxTokens: 'SWEEP_MAX_TOKENS = 6000', effort: "SWEEP_EFFORT = 'medium'" },
};

/** The one call that still asks by hand, and names another model. The founder has not asked for it to move. */
const BY_HAND = 'app/api/ai/parse-medication/route.js';

describe('the model', () => {
  test('is the current Haiku, named without a date', () => {
    expect(HAIKU_MODEL).toBe('claude-haiku-5-5');
  });

  test("is the one Sarama's question box runs on, whose prices are written beside it", () => {
    expect(HAIKU_MODEL).toBe(SARAMA_MODEL);
  });

  test('a client is the site key, one try, and the time limit it was given', () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = 'test-key';
    try {
      const client = haiku(20000);
      expect(client).toBeInstanceOf(Anthropic);
      expect(client.apiKey).toBe('test-key');
      expect(client.maxRetries).toBe(0);
      expect(client.timeout).toBe(20000);
    } finally {
      if (saved === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = saved;
    }
  });
});

describe('reading an answer', () => {
  const thinking = { type: 'thinking', thinking: '', signature: 'sig' };

  test('the words are the text blocks, and an answer begins with thinking', () => {
    const answer = { stop_reason: 'end_turn', content: [thinking, { type: 'text', text: '{"species":"dog"}' }] };
    expect(readAnswer(answer)).toEqual({ text: '{"species":"dog"}', declined: false, category: null, cut: false });
  });

  test('text in several blocks is one text, joined as it was written', () => {
    const answer = {
      stop_reason: 'end_turn',
      content: [thinking, { type: 'text', text: '{"verdict":"SA' }, thinking, { type: 'text', text: 'ME"}\n' }],
    };
    expect(readAnswer(answer).text).toBe('{"verdict":"SAME"}');
  });

  test('blocks that are not text are not words', () => {
    const answer = {
      stop_reason: 'end_turn',
      content: [
        thinking,
        { type: 'redacted_thinking', data: 'x' },
        { type: 'server_tool_use', id: 't', name: 'web_search', input: { query: 'q' } },
        { type: 'web_search_tool_result', tool_use_id: 't', content: [{ type: 'web_search_result', title: 'A', url: 'https://example.com' }] },
        { type: 'tool_use', id: 'u', name: 'x', input: { text: 'not this' } },
        { type: 'text', text: null },
        { type: 'text', text: 'the answer' },
      ],
    };
    expect(readAnswer(answer).text).toBe('the answer');
  });

  test('a declined answer has no words, whatever came with it, and gives its reason', () => {
    const answer = {
      stop_reason: 'refusal',
      stop_details: { type: 'refusal', category: 'cyber', explanation: 'Declined.' },
      content: [thinking, { type: 'text', text: 'Here is the first half of' }],
    };
    expect(readAnswer(answer)).toEqual({ text: '', declined: true, category: 'cyber', cut: false });
  });

  test('a declined answer need not give a reason', () => {
    expect(readAnswer({ stop_reason: 'refusal', stop_details: { type: 'refusal', category: null, explanation: null }, content: [] })).toEqual({
      text: '',
      declined: true,
      category: null,
      cut: false,
    });
    expect(readAnswer({ stop_reason: 'refusal', content: [] }).category).toBeNull();
  });

  test('an answer that ran into max_tokens says so, with whatever words it reached', () => {
    expect(readAnswer({ stop_reason: 'max_tokens', content: [thinking] })).toEqual({ text: '', declined: false, category: null, cut: true });
    expect(readAnswer({ stop_reason: 'max_tokens', content: [thinking, { type: 'text', text: '{"species":"d' }] })).toEqual({
      text: '{"species":"d',
      declined: false,
      category: null,
      cut: true,
    });
  });

  test('nothing to read is no words, not a crash', () => {
    for (const answer of [undefined, null, {}, { content: null }, { content: 'words' }, { stop_reason: 'end_turn', content: [null, 'x'] }]) {
      expect(readAnswer(answer).text).toBe('');
    }
  });
});

describe('a request that failed', () => {
  test('has the status the API answered with', () => {
    expect(statusOf(Anthropic.APIError.generate(529, { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }, undefined, new Headers()))).toBe(529);
    expect(statusOf(Anthropic.APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'bad' } }, undefined, new Headers()))).toBe(400);
  });

  test('has none when no answer came', () => {
    expect(statusOf(new Anthropic.APIConnectionTimeoutError())).toBeNull();
    expect(statusOf(new Anthropic.APIConnectionError({ message: 'Connection error.' }))).toBeNull();
    expect(statusOf(new Anthropic.APIUserAbortError())).toBeNull();
    expect(statusOf(new TypeError('fetch failed'))).toBeNull();
    // Something else that happens to carry a status is not the API's answer.
    expect(statusOf(Object.assign(new Error('nope'), { status: 500 }))).toBeNull();
    expect(statusOf(undefined)).toBeNull();
  });
});

describe('the five calls', () => {
  test.each(Object.keys(CALLS))('%s asks the current Haiku through the SDK', (file) => {
    const source = read(file);
    expect(source).toMatch(/import \{[^}]*\bHAIKU_MODEL\b[^}]*\bhaiku\b[^}]*\} from '@\/app\/lib\/ai\/haiku';/);
    expect(source).toMatch(/haiku\(\w+\)\.messages\.create\(\{\s*model: HAIKU_MODEL,/);
    // One place asks, and it is the SDK: no request written by hand beside it.
    expect(source.match(/\.messages\.create\(/g)).toHaveLength(1);
    expect(source).not.toContain('api.anthropic.com');
    expect(source).not.toContain('anthropic-version');
    expect(source).not.toContain('x-api-key');
    // No model is named here: the name is in one file.
    expect(source).not.toMatch(/['"`]claude-/);
  });

  test.each(Object.entries(CALLS))('%s leaves room to think and says how hard', (file, { maxTokens, effort }) => {
    const source = read(file);
    expect(source).toContain(`${maxTokens};`);
    expect(source).toContain(`${effort};`);
    const [maxName] = maxTokens.split(' ');
    const [effortName] = effort.split(' ');
    expect(source).toMatch(new RegExp(`max_tokens: ${maxName},\\s*output_config: \\{ effort: ${effortName}[,} ]`));
  });

  test.each(Object.keys(CALLS))('%s sends nothing the model turns away', (file) => {
    // Comments say what is not sent, so they are taken out before looking.
    const code = read(file)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const setting of ['temperature', 'top_p', 'top_k', 'budget_tokens', 'fallbacks']) {
      expect(code).not.toMatch(new RegExp(`\\b${setting}\\b`));
    }
    // Thinking is left to the model, which is how it runs unless told otherwise.
    expect(code).not.toMatch(/\bthinking\s*:/);
  });

  test.each(Object.keys(CALLS))('%s reads whether the model declined before it reads anything else, and never content[0]', (file) => {
    const source = read(file);
    expect(source).not.toMatch(/content\s*(\?\.)?\s*\[\s*0\s*\]/);
    const asked = source.indexOf('.messages.create(');
    const after = source.slice(asked);
    const declined = after.search(/readAnswer\(|stop_reason === 'refusal'/);
    expect(declined).toBeGreaterThan(-1);
    // Nothing reads the answer's content between the call and that check.
    expect(after.slice(0, declined)).not.toMatch(/\.content\b/);
  });
});

describe('every model the site names', () => {
  const named = sourceFiles()
    .map((file) => ({ file, ids: [...new Set(read(file).match(/claude-(?:haiku|sonnet|opus|fable|mythos|instant|\d)[a-z0-9.-]*/g) || [])] }))
    .filter(({ ids }) => ids.length);

  test('is named in a file that owns it', () => {
    expect(named.map(({ file, ids }) => `${file}: ${ids.join(', ')}`).sort()).toEqual([
      `${BY_HAND}: claude-opus-4-8`,
      'app/lib/ai/haiku.js: claude-haiku-5-5',
      'app/lib/sarama/budget.js: claude-haiku-5-5',
    ]);
  });

  test('none carries a date: a dated name is an older model', () => {
    for (const { file, ids } of named) {
      for (const id of ids) expect(`${file}: ${id}`).not.toMatch(/\d{8}/);
    }
  });

  test('only the medication reader still writes its request by hand', () => {
    const byHand = sourceFiles().filter((file) => read(file).includes('api.anthropic.com'));
    expect(byHand).toEqual([BY_HAND]);
  });
});
