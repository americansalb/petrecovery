/**
 * Security & contract tests for POST /api/ai/analyze-pet
 *
 * This route is intentionally unauthenticated (it runs in the report-creation /
 * finder funnel), so it is safe-by-construction instead of safe-behind-a-login.
 * These tests pin the acceptance criteria the team ratified in Delphi discussion 1:
 *   (a) SSRF host allowlist - only our own image host(s), never arbitrary URLs
 *   (b) request timeout + image size cap
 *   (c) anonymous rate limit
 *   (d) model output validated/normalized to Prisma enums
 *   (e) hard per-window spend ceiling on the paid Anthropic call
 *
 * Verified-but-unfixed residual gaps (see Tester msg 318) are encoded with
 * `test.failing` / `test.todo` so CI stays green today AND turns red the moment
 * a gap is fixed (prompting removal of the marker). They are NOT silent.
 */

import { NextRequest } from 'next/server';

// Rate limit: default to "allowed". Individual tests override.
// Two limiters: per-IP (withRateLimitAsync) and the global spend ceiling
// (checkGlobalLimitAsync - the AC-e fix that defends total Anthropic cost).
const mockWithRateLimitAsync = jest.fn();
const mockCheckGlobalLimitAsync = jest.fn();
const mockRateLimitResponse = jest.fn(() =>
  new Response(JSON.stringify({ error: 'rate limited' }), { status: 429 })
);
jest.mock('@/app/lib/rateLimit', () => ({
  __esModule: true,
  withRateLimitAsync: (...args) => mockWithRateLimitAsync(...args),
  checkGlobalLimitAsync: (...args) => mockCheckGlobalLimitAsync(...args),
  rateLimitResponse: (...args) => mockRateLimitResponse(...args),
}));

import { POST } from '@/app/api/ai/analyze-pet/route';
import { answered, answeredWith, declined, ranOut, turnedAway, isAnthropic, sentToAnthropic, expectFitsCurrentHaiku, thought } from '../helpers/haikuAnswer';

const ALLOWED_HOST = 'cdn.example.com';
const ALLOWED_IMAGE_URL = `https://${ALLOWED_HOST}/uploads/pet.jpg`;

function req(body) {
  return new NextRequest('http://localhost:3000/api/ai/analyze-pet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// A real Response for the image fetch (realm-safe across jest workers, unlike a
// plain object - the route reads .ok/.headers.get()/.arrayBuffer()).
function imageResponse({ contentType = 'image/jpeg', contentLength = '2048', bytes = 2048, status = 200 } = {}) {
  const headers = {};
  if (contentType !== null) headers['content-type'] = contentType;
  if (contentLength !== null) headers['content-length'] = String(contentLength);
  return new Response(new ArrayBuffer(bytes), { status, headers });
}

// Route makes two outbound requests: the image, then Anthropic (through the SDK, which calls this same `fetch`).
// The model's answer is a real Response in the current Haiku's shape: its thinking first, then its words
// (helpers/haikuAnswer.js). `anthropic` replaces the whole answer.
function wireFetch({ image, anthropicText = '{"species":"dog","colors":["brown"],"size":"MEDIUM","confidence":0.9,"isIndoor":null}', anthropic } = {}) {
  global.fetch = jest.fn(async (url) => {
    if (isAnthropic(url)) return anthropic ? anthropic() : answered(anthropicText);
    // Fresh Response per call (a Response body can only be read once).
    return image ? image() : imageResponse();
  });
}

describe('POST /api/ai/analyze-pet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWithRateLimitAsync.mockResolvedValue({ success: true });
    mockCheckGlobalLimitAsync.mockResolvedValue({ success: true });
    process.env.AI_IMAGE_HOST_ALLOWLIST = ALLOWED_HOST;
    process.env.ANTHROPIC_API_KEY = 'test-key';
    delete process.env.BUNNY_CDN_URL;
    // The SDK sends to Anthropic's own address unless this names another.
    delete process.env.ANTHROPIC_BASE_URL;
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('(a) SSRF host allowlist - must reject non-allowlisted URLs WITHOUT fetching', () => {
    const ssrfPayloads = [
      ['link-local metadata (http)', 'http://169.254.169.254/latest/meta-data/'],
      ['link-local metadata (https)', 'https://169.254.169.254/latest/meta-data/'],
      ['loopback internal port', 'http://localhost:5432/'],
      ['internal service by name', 'http://redis:6379/'],
      ['file scheme', 'file:///etc/passwd'],
      ['arbitrary external host', 'https://evil.example.com/pet.jpg'],
      ['non-https allowlisted host', `http://${ALLOWED_HOST}/pet.jpg`],
    ];

    test.each(ssrfPayloads)('rejects %s with 400 and no outbound fetch', async (_label, imageUrl) => {
      wireFetch();
      const res = await POST(req({ imageUrl }));
      expect(res.status).toBe(400);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('fails closed when no allowlist is configured', async () => {
      delete process.env.AI_IMAGE_HOST_ALLOWLIST;
      delete process.env.BUNNY_CDN_URL;
      wireFetch();
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(400);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('(b) image fetch guards - media type + size', () => {
    test('rejects unsupported media type (text/html passthrough) with 400', async () => {
      wireFetch({ image: () => imageResponse({ contentType: 'text/html' }) });
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(400);
    });

    test('rejects oversize image declared via Content-Length with 413', async () => {
      wireFetch({ image: () => imageResponse({ contentLength: String(20 * 1024 * 1024) }) });
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(413);
    });

    test('rejects oversize image when Content-Length is absent (streamed byte ceiling)', async () => {
      // G2 fix: body is streamed with a running byte ceiling, so an absent/lying
      // Content-Length cannot force unbounded buffering - and oversize still 413s.
      wireFetch({ image: () => imageResponse({ contentLength: null, bytes: 20 * 1024 * 1024 }) });
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(413);
    });
  });

  describe('(c) rate limiting', () => {
    test('returns the rate-limit response when the limiter blocks', async () => {
      mockWithRateLimitAsync.mockResolvedValue({ success: false });
      wireFetch();
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(429);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('(d) model output is normalized/clamped to Prisma enums', () => {
    test('lowercase + dirty model output is coerced to enums', async () => {
      wireFetch({
        anthropicText:
          'Here you go: {"species":"dog","colors":["Brown ","WHITE",42],"size":"medium","confidence":1.7,"isIndoor":"yes"}',
      });
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.species).toBe('DOG');
      expect(body.size).toBe('MEDIUM');
      expect(body.colors).toEqual(['brown', 'white']); // non-strings dropped, lowercased
      expect(body.confidence).toBe(1); // clamped to [0,1]
      expect(body.isIndoor).toBeNull(); // non-boolean -> null
    });

    test('unknown species falls back to OTHER, never an invalid enum', async () => {
      wireFetch({ anthropicText: '{"species":"dragon","colors":[],"size":"HUGE","confidence":0.5}' });
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      const body = await res.json();
      expect(body.species).toBe('OTHER');
      expect(body.size).toBe(''); // unknown size -> empty, not invalid enum
    });

    test('malformed (non-JSON) model output fails soft: 200 + empty OTHER analysis, never a crash', async () => {
      // Intentional contract: photo analysis only auto-fills optional fields, so a
      // model hiccup degrades to an empty analysis rather than failing the report flow.
      wireFetch({ anthropicText: 'I cannot analyze this image.' });
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toEqual({ species: 'OTHER', colors: [], size: '', confidence: 0, isIndoor: null });
    });
  });

  describe('input validation', () => {
    test('missing imageUrl -> 400', async () => {
      wireFetch();
      const res = await POST(req({}));
      expect(res.status).toBe(400);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('happy path', () => {
    test('allowlisted image + valid model output -> 200 with normalized analysis', async () => {
      wireFetch();
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toEqual({
        species: 'DOG',
        colors: ['brown'],
        size: 'MEDIUM',
        confidence: 0.9,
        isIndoor: null,
      });
      // Two fetches: image, then Anthropic.
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });

  // The call runs on the current Claude Haiku. What that model needs from a request and how its answers differ
  // from the model before it are in app/lib/ai/haiku.js.
  describe('the current Haiku', () => {
    const ask = () => POST(req({ imageUrl: ALLOWED_IMAGE_URL }));

    test('is asked through the SDK with room to think, a low effort, and nothing it turns away', async () => {
      wireFetch();
      await ask();
      const [sent] = sentToAnthropic(global.fetch);
      expect(sent.url).toBe('https://api.anthropic.com/v1/messages');
      // The key goes where the SDK puts it, and the version is the SDK's own, not one pinned here.
      expect(sent.headers.get('authorization')).toBe('Bearer test-key');
      expect(sent.headers.get('anthropic-version')).toBe('2026-10-21');
      expectFitsCurrentHaiku(sent.body, { max_tokens: 2000, effort: 'low' });
      expect(sent.body.messages).toHaveLength(1);
      const [photo, words] = sent.body.messages[0].content;
      // The photo itself, as the image host served it: 2,048 bytes of JPEG.
      expect(photo).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.alloc(2048).toString('base64') } });
      expect(words.type).toBe('text');
      expect(words.text).toContain('Analyze this pet photo. Return ONLY valid JSON with these fields:');
      expect(words.text).toContain('Return ONLY the JSON, no other text.');
    });

    test('an answer that begins with thinking is read from its text, wherever the text comes', async () => {
      // Thinking, part of the JSON, more thinking, the rest of it. The model before this one put all of its words
      // in the first block, which is where this route used to look.
      wireFetch({
        anthropic: () =>
          answeredWith([
            { type: 'thinking', thinking: '', signature: 'sig' },
            { type: 'text', text: '{"species":"cat","colors":["gray"],' },
            { type: 'thinking', thinking: '', signature: 'sig' },
            { type: 'text', text: '"size":"","confidence":0.8,"isIndoor":true}' },
          ]),
      });
      const res = await ask();
      expect(await res.json()).toEqual({ species: 'CAT', colors: ['gray'], size: '', confidence: 0.8, isIndoor: true });
    });

    test('a photo the model declines fails soft, and what it wrote before declining is not used', async () => {
      wireFetch({ anthropic: () => declined('general_harms', thought('{"species":"dog","colors":["brown"],"size":"LARGE","confidence":0.9,"isIndoor":null}')) });
      const res = await ask();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ species: 'OTHER', colors: [], size: '', confidence: 0, isIndoor: null });
      expect(console.error).toHaveBeenCalledWith('analyze-pet: no answer to read:', 'the model declined (general_harms)');
    });

    test('an answer that ran out while the model was thinking fails soft too', async () => {
      wireFetch({ anthropic: () => ranOut() });
      const res = await ask();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ species: 'OTHER', colors: [], size: '', confidence: 0, isIndoor: null });
    });

    test('a request the API turns away is a 502, and it is not sent a second time', async () => {
      wireFetch({ anthropic: () => turnedAway(529) });
      const res = await ask();
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'AI analysis failed' });
      expect(sentToAnthropic(global.fetch)).toHaveLength(1);
    });

    test('no answer at all is a 504, and it is not sent a second time', async () => {
      wireFetch({
        anthropic: () => {
          throw new TypeError('fetch failed');
        },
      });
      const res = await ask();
      expect(res.status).toBe(504);
      expect(sentToAnthropic(global.fetch)).toHaveLength(1);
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
      const pending = ask().then((res) => {
        settled = true;
        return res;
      });
      await jest.advanceTimersByTimeAsync(19000);
      expect(sentToAnthropic(global.fetch)).toHaveLength(1);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1500);
      expect((await pending).status).toBe(504);
    });
  });

  // ---------------------------------------------------------------------------
  // Residual gaps I reported (Tester msg 318) - now FIXED by the developer.
  // These regression tests lock the fixes so they can't silently regress.
  // ---------------------------------------------------------------------------
  describe('hardening regressions (G1/G3 fixes - keep them fixed)', () => {
    test('G1 [AC-a]: image fetch disables redirect-following so an allowlisted host cannot 302 to an internal IP', async () => {
      wireFetch();
      await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      const imageCall = global.fetch.mock.calls.find(([u]) => !String(u).includes('anthropic'));
      expect(imageCall).toBeDefined();
      // 'error' (reject) or 'manual' (don't follow) both close the open-redirect SSRF.
      expect(imageCall[1].redirect).toMatch(/^(error|manual)$/);
    });

    test('G3 [AC-e]: a tripped GLOBAL spend ceiling returns 503 and never calls Anthropic', async () => {
      mockCheckGlobalLimitAsync.mockResolvedValue({ success: false });
      wireFetch();
      const res = await POST(req({ imageUrl: ALLOWED_IMAGE_URL }));
      expect(res.status).toBe(503);
      // The image may be fetched, but the paid Anthropic call must NOT happen.
      const anthropicCalled = global.fetch.mock.calls.some(([u]) => String(u).includes('anthropic'));
      expect(anthropicCalled).toBe(false);
    });
  });
});
