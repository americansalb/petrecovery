/**
 * comparePetPhotos: the two-photo Claude vision call behind stray-vs-lost
 * matching. The contract is "null on ANY failure" so matching always
 * degrades to attribute-only, and the paid call never happens without
 * passing the global spend ceiling first.
 */

const mockCheckGlobalLimitAsync = jest.fn();
jest.mock('@/app/lib/rateLimit', () => ({
  __esModule: true,
  checkGlobalLimitAsync: (...args) => mockCheckGlobalLimitAsync(...args),
}));

import { comparePetPhotos } from '@/app/lib/ai/comparePetPhotos';
import { answered, answeredWith, declined, ranOut, turnedAway, isAnthropic, sentToAnthropic, expectFitsCurrentHaiku, thought } from '../helpers/haikuAnswer';

const ALLOWED_HOST = 'cdn.example.com';
const PHOTO_A = `https://${ALLOWED_HOST}/a.jpg`;
const PHOTO_B = `https://${ALLOWED_HOST}/b.jpg`;

function imageResponse() {
  return new Response(new ArrayBuffer(1024), {
    status: 200,
    headers: { 'content-type': 'image/jpeg', 'content-length': '1024' },
  });
}

// The model's answer is a real Response in the current Haiku's shape: its thinking first, then its words
// (helpers/haikuAnswer.js). The call goes through the SDK, which uses this same `fetch`. A function replaces the
// whole answer.
function wireFetch(anthropicText = '{"verdict":"SAME","confidence":0.85,"reason":"matching tabby markings"}') {
  global.fetch = jest.fn(async (url) => {
    if (isAnthropic(url)) {
      return typeof anthropicText === 'function' ? anthropicText() : answered(anthropicText);
    }
    return imageResponse();
  });
}

function anthropicCalls() {
  return sentToAnthropic(global.fetch).length;
}

describe('comparePetPhotos', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCheckGlobalLimitAsync.mockResolvedValue({ success: true });
    process.env.ANTHROPIC_API_KEY = 'test-key';
    process.env.AI_IMAGE_HOST_ALLOWLIST = ALLOWED_HOST;
    // The SDK sends to Anthropic's own address unless this names another.
    delete process.env.ANTHROPIC_BASE_URL;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    wireFetch();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.AI_IMAGE_HOST_ALLOWLIST;
  });

  test('happy path returns a normalized verdict', async () => {
    const result = await comparePetPhotos(PHOTO_A, PHOTO_B);
    expect(result).toEqual({
      verdict: 'SAME',
      confidence: 0.85,
      reason: 'matching tabby markings',
    });
  });

  test('missing ANTHROPIC_API_KEY returns null without any fetch', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const result = await comparePetPhotos(PHOTO_A, PHOTO_B);
    expect(result).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('photo on a non-allowlisted host returns null without any fetch', async () => {
    const result = await comparePetPhotos('https://evil.example.com/a.jpg', PHOTO_B);
    expect(result).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('global spend ceiling short-circuits BEFORE the paid call', async () => {
    mockCheckGlobalLimitAsync.mockResolvedValue({ success: false });
    const result = await comparePetPhotos(PHOTO_A, PHOTO_B);
    expect(result).toBeNull();
    expect(anthropicCalls()).toBe(0);
  });

  test('malformed model output returns null', async () => {
    wireFetch('sorry, I cannot help with that');
    const result = await comparePetPhotos(PHOTO_A, PHOTO_B);
    expect(result).toBeNull();
  });

  test('unknown verdict value returns null', async () => {
    wireFetch('{"verdict":"MAYBE","confidence":0.5,"reason":"hmm"}');
    const result = await comparePetPhotos(PHOTO_A, PHOTO_B);
    expect(result).toBeNull();
  });

  test('Anthropic error status returns null, and the request is not sent a second time', async () => {
    wireFetch(() => turnedAway(529));
    const result = await comparePetPhotos(PHOTO_A, PHOTO_B);
    expect(result).toBeNull();
    expect(anthropicCalls()).toBe(1);
    expect(console.error).toHaveBeenCalledWith('[compare-pets] Anthropic error:', 529);
  });

  test('no answer at all returns null, and the request is not sent a second time', async () => {
    wireFetch(() => {
      throw new TypeError('fetch failed');
    });
    expect(await comparePetPhotos(PHOTO_A, PHOTO_B)).toBeNull();
    expect(anthropicCalls()).toBe(1);
  });

  // The call runs on the current Claude Haiku. What that model needs from a request and how its answers differ
  // from the model before it are in app/lib/ai/haiku.js.
  test('the current Haiku is asked through the SDK with room to think, a low effort, and nothing it turns away', async () => {
    await comparePetPhotos(PHOTO_A, PHOTO_B);
    const [sent] = sentToAnthropic(global.fetch);
    expect(sent.url).toBe('https://api.anthropic.com/v1/messages');
    expect(sent.headers.get('authorization')).toBe('Bearer test-key');
    expect(sent.headers.get('anthropic-version')).toBe('2026-10-21');
    expectFitsCurrentHaiku(sent.body, { max_tokens: 2000, effort: 'low' });
    expect(sent.body.messages).toHaveLength(1);
    const [first, second, words] = sent.body.messages[0].content;
    // Both photos themselves, in the order the question names them, then the question.
    const photo = { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.alloc(1024).toString('base64') } };
    expect(first).toEqual(photo);
    expect(second).toEqual(photo);
    expect(words.type).toBe('text');
    expect(words.text).toContain('Photo 1 is an animal a shelter took in. Photo 2 is from a lost-pet report.');
    expect(words.text).toContain('"reason": "one short sentence"');
  });

  test('an answer that begins with thinking is read from its text, wherever the text comes', async () => {
    // The model before this one put all of its words in the first block, which is where this call used to look.
    wireFetch(() =>
      answeredWith([
        { type: 'thinking', thinking: '', signature: 'sig' },
        { type: 'text', text: '{"verdict":"UNSURE",' },
        { type: 'thinking', thinking: '', signature: 'sig' },
        { type: 'text', text: '"confidence":0.4,"reason":"similar build, markings not visible"}' },
      ])
    );
    expect(await comparePetPhotos(PHOTO_A, PHOTO_B)).toEqual({ verdict: 'UNSURE', confidence: 0.4, reason: 'similar build, markings not visible' });
  });

  test('a pair the model declines returns null, and what it wrote before declining is not used', async () => {
    wireFetch(() => declined('general_harms', thought('{"verdict":"SAME","confidence":0.9,"reason":"same collar"}')));
    expect(await comparePetPhotos(PHOTO_A, PHOTO_B)).toBeNull();
    expect(console.error).toHaveBeenCalledWith('[compare-pets] the model declined:', 'general_harms');
  });

  test('an answer that ran out while the model was thinking returns null', async () => {
    wireFetch(() => ranOut());
    expect(await comparePetPhotos(PHOTO_A, PHOTO_B)).toBeNull();
    expect(console.error).toHaveBeenCalledWith('[compare-pets] the answer ran into max_tokens');
  });

  test('an answer that has not come in 20 seconds is given up on', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'performance', 'hrtime', 'Date'] });
    global.fetch = jest.fn((url, init) => {
      if (!isAnthropic(url)) return Promise.resolve(imageResponse());
      // Never answers: it ends only when the caller gives up on it.
      return new Promise((_, reject) => {
        init.signal.addEventListener('abort', () => reject(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' })));
      });
    });
    let settled = false;
    const pending = comparePetPhotos(PHOTO_A, PHOTO_B).then((result) => {
      settled = true;
      return result;
    });
    await jest.advanceTimersByTimeAsync(19000);
    expect(anthropicCalls()).toBe(1);
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1500);
    expect(await pending).toBeNull();
  });

  test('confidence is clamped into [0,1]', async () => {
    wireFetch('{"verdict":"DIFFERENT","confidence":7,"reason":"wrong species"}');
    const result = await comparePetPhotos(PHOTO_A, PHOTO_B);
    expect(result.verdict).toBe('DIFFERENT');
    expect(result.confidence).toBe(1);
  });
});
