/**
 * The five Haiku calls, sent for real. Skipped unless it is asked for.
 *
 * Every other test of these calls replaces `fetch`, so none of them shows
 * what the model answers, what a real photo costs, or whether an answer
 * runs out of room. This one sends each call's own request, through the
 * call's own code, to the address the SDK is pointed at, and prints what
 * came back and what it cost.
 *
 * It spends money: a few cents a run, most of it the web searches for
 * groups to share in. So it runs only when all three of these are set:
 *
 *   HAIKU_LIVE=1 ANTHROPIC_API_KEY=<a key> HAIKU_LIVE_PHOTOS=<a folder> npx jest __tests__/live
 *
 *  - HAIKU_LIVE_PHOTOS is a folder holding at least two photos of pets
 *    (jpg, png, webp or gif). The first by name is read, and the first two
 *    are compared. They are read from the disk and handed to the two photo
 *    calls as if the site's image host had served them.
 *  - HAIKU_LIVE_REPORT=<a file> also writes the report there.
 *  - ANTHROPIC_BASE_URL, if set, is where the SDK sends. That is how a
 *    session with no key runs this against a stand-in for the API, and the
 *    report says in its first line which of the two answered.
 *
 * It never calls the live site, writes to no database (the group directory
 * is replaced), and asks no map server for anything.
 *
 * What it holds an answer to is what the site needs from it, not its
 * wording: it came from the current Haiku, it ended by itself (it did not
 * run out of room and was not declined), and the call's own code could use
 * it. Read the printed answers as well: whether a photo was read well is
 * for a person to judge, and so is whether each answer came well inside the
 * time its call allows (the report says how long each took).
 */

import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: {
    communityGroup: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      upsert: jest.fn().mockResolvedValue({}),
    },
  },
}));
jest.mock('@/app/lib/rateLimit', () => ({
  __esModule: true,
  withRateLimitAsync: jest.fn().mockResolvedValue({ success: true }),
  checkGlobalLimitAsync: jest.fn().mockResolvedValue({ success: true }),
  rateLimitResponse: jest.fn(),
}));

import { POST as wizard } from '@/app/api/sarama/route';
import { POST as analyzePet } from '@/app/api/ai/analyze-pet/route';
import { comparePetPhotos } from '@/app/lib/ai/comparePetPhotos';
import { generateAiCopy } from '@/app/lib/cascade/aiCopy';
import { sweepArea } from '@/app/lib/cascade/actions/shareTargets';
import { HAIKU_MODEL } from '@/app/lib/ai/haiku';
import { costMicros } from '@/app/lib/sarama/budget';

const LIVE = process.env.HAIKU_LIVE === '1';
/** A name no real server answers to: the two photo calls only fetch from the site's own image host. */
const PHOTO_HOST = 'live-check-photos.test';
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };
/** Anthropic's price for the web search tool, read 2026-12-28: $10 for 1,000 searches, in millionths of a dollar each. */
const SEARCH_MICROS = 10000;

const lines = [];
const say = (...parts) => lines.push(parts.join(' '));
const dollars = (micros) => `$${(micros / 1e6).toFixed(6)}`;

/** Every answer the Messages API gave, with the request it answered. */
const exchanges = [];
/** Whether Anthropic's own address answered. A stand-in's token counts are its own guesses, and nobody is billed for them. */
let real = false;
const counted = () => (real ? '' : ' (the stand-in\'s own count, not a bill)');
let photos = [];
let realFetch;

function photoFiles() {
  const dir = process.env.HAIKU_LIVE_PHOTOS;
  if (!dir || !fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => TYPES[path.extname(name).toLowerCase()])
    .sort()
    .map((name) => ({ name, file: path.join(dir, name), type: TYPES[path.extname(name).toLowerCase()] }));
}

const photoUrl = (index) => `https://${PHOTO_HOST}/${index}${path.extname(photos[index].name).toLowerCase()}`;

/** What the last call sent and got, with a line for the report. */
function lastExchange() {
  const exchange = exchanges[exchanges.length - 1];
  const { request, answer, ms } = exchange;
  const searches = answer.usage?.server_tool_use?.web_search_requests || 0;
  const cost = costMicros(answer.usage) + searches * SEARCH_MICROS;
  say(`  sent: model ${request.model}, max_tokens ${request.max_tokens}, effort ${request.output_config?.effort}`);
  say(
    `  got:  model ${answer.model}, stop_reason ${answer.stop_reason}, blocks [${(answer.content || []).map((b) => b.type).join(', ')}]`
  );
  // Each call gives up after a time of its own (15 to 25 seconds, beside each call) and then does without an answer.
  say(`  took: ${(ms / 1000).toFixed(1)} seconds`);
  say(
    `  used: ${answer.usage?.input_tokens} input and ${answer.usage?.output_tokens} output tokens${searches ? `, ${searches} web search${searches === 1 ? '' : 'es'}` : ''}: ${dollars(cost)}${counted()}`
  );
  return { ...exchange, cost };
}

/** What every one of the five has to be true of, whatever the answer says. */
function expectAWholeAnswerFromTheCurrentHaiku({ request, answer }) {
  expect(request.model).toBe(HAIKU_MODEL);
  // The API names the model that answered. A different one means the request was served by something else.
  expect(answer.model.startsWith(HAIKU_MODEL)).toBe(true);
  // Not "max_tokens" (it ran out of room, thinking included) and not "refusal" (it declined).
  expect(answer.stop_reason).toBe('end_turn');
}

const post = (url, body) => new NextRequest(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

(LIVE ? describe : describe.skip)('the five Haiku calls, sent for real', () => {
  jest.setTimeout(180000);

  beforeAll(() => {
    photos = photoFiles();
    if (!process.env.ANTHROPIC_API_KEY) throw new Error('HAIKU_LIVE=1 needs ANTHROPIC_API_KEY.');
    if (photos.length < 2) throw new Error('HAIKU_LIVE=1 needs HAIKU_LIVE_PHOTOS: a folder with at least two photos of pets.');
    process.env.AI_IMAGE_HOST_ALLOWLIST = PHOTO_HOST;

    realFetch = global.fetch;
    global.fetch = async (input, init) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url);
      if (url.hostname === PHOTO_HOST) {
        const photo = photos[parseInt(url.pathname.slice(1), 10)];
        const bytes = fs.readFileSync(photo.file);
        return new Response(bytes, { status: 200, headers: { 'content-type': photo.type, 'content-length': String(bytes.length) } });
      }
      const started = Date.now();
      const response = await realFetch(input, init);
      if (url.pathname.endsWith('/v1/messages')) {
        const answer = await response.clone().json().catch(() => null);
        if (response.ok && answer) exchanges.push({ request: JSON.parse(init.body), answer, ms: Date.now() - started });
        else say(`  the API answered ${response.status}: ${JSON.stringify(answer)}`);
      }
      return response;
    };

    const base = process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com';
    real = new URL(base).hostname === 'api.anthropic.com';
    say(real ? `ANSWERED BY THE REAL MODEL (${base})` : `ANSWERED BY A STAND-IN, NOT THE MODEL (${base})`);
    say(`Photos: ${photos.slice(0, 2).map((p) => `${p.name} (${fs.statSync(p.file).size} bytes)`).join(', ')}`);
    say('');
  });

  afterAll(() => {
    if (realFetch) global.fetch = realFetch;
    const total = exchanges.reduce((sum, { answer }) => sum + costMicros(answer.usage) + (answer.usage?.server_tool_use?.web_search_requests || 0) * SEARCH_MICROS, 0);
    say(`Whole run: ${exchanges.length} requests, ${dollars(total)}${counted()}`);
    const report = `${lines.join('\n')}\n`;
    process.stdout.write(`\n${report}`);
    if (process.env.HAIKU_LIVE_REPORT) fs.writeFileSync(process.env.HAIKU_LIVE_REPORT, report);
  });

  test("the report wizard's Sarama (POST /api/sarama)", async () => {
    say("1. The report wizard's Sarama");
    const response = await wizard(
      post('http://localhost:3000/api/sarama', {
        message: 'My dog Max slipped his collar near Sinclair Avenue about an hour ago',
        conversationHistory: [{ role: 'assistant', content: "Hi, I'm Sarama. What kind of pet are we looking for?" }],
        collectedData: {},
      })
    );
    const data = await response.json();
    say(`  she said: ${JSON.stringify(data.message)}`);
    say(`  quick replies: ${JSON.stringify(data.quickReplies)}`);
    expect(response.status).toBe(200);
    expectAWholeAnswerFromTheCurrentHaiku(lastExchange());
    expect(data.message.trim()).not.toBe('');
    // Her words, with the quick replies taken out of them and offered as buttons.
    expect(data.message).not.toMatch(/\[\/?QUICK_REPLIES\]/);
    expect(Array.isArray(data.quickReplies)).toBe(true);
    expect(data.quickReplies.length).toBeGreaterThan(0);
    say('');
  });

  test("reading a pet's photo (POST /api/ai/analyze-pet)", async () => {
    say(`2. Reading a pet's photo: ${photos[0].name}`);
    const response = await analyzePet(post('http://localhost:3000/api/ai/analyze-pet', { imageUrl: photoUrl(0) }));
    const data = await response.json();
    say(`  the route returned: ${JSON.stringify(data)}`);
    expect(response.status).toBe(200);
    const exchange = lastExchange();
    expectAWholeAnswerFromTheCurrentHaiku(exchange);
    // The photo went as it is on the disk.
    const sent = exchange.request.messages[0].content[0];
    expect(sent.source.media_type).toBe(photos[0].type);
    expect(Buffer.from(sent.source.data, 'base64').equals(fs.readFileSync(photos[0].file))).toBe(true);
    // The route's answer for words it cannot parse looks like its answer for "not a pet", so the model's own
    // words are checked too: they hold the JSON the route asks for.
    const words = exchange.answer.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    say(`  the model's words: ${JSON.stringify(words)}`);
    expect(JSON.parse(words.match(/\{[\s\S]*\}/)[0])).toHaveProperty('species');
    expect(['DOG', 'CAT', 'BIRD', 'RABBIT', 'OTHER']).toContain(data.species);
    expect(data.confidence).toBeGreaterThanOrEqual(0);
    expect(data.confidence).toBeLessThanOrEqual(1);
    say('');
  });

  test("comparing two pets' photos (comparePetPhotos)", async () => {
    say(`3. Comparing two photos: ${photos[0].name} and ${photos[1].name}`);
    const result = await comparePetPhotos(photoUrl(0), photoUrl(1));
    say(`  the call returned: ${JSON.stringify(result)}`);
    const exchange = lastExchange();
    expectAWholeAnswerFromTheCurrentHaiku(exchange);
    const [first, second] = exchange.request.messages[0].content;
    expect(Buffer.from(first.source.data, 'base64').equals(fs.readFileSync(photos[0].file))).toBe(true);
    expect(Buffer.from(second.source.data, 'base64').equals(fs.readFileSync(photos[1].file))).toBe(true);
    expect(result).not.toBeNull();
    expect(['SAME', 'DIFFERENT', 'UNSURE']).toContain(result.verdict);
    say('');
  });

  test("the words for a search's posts (generateAiCopy)", async () => {
    say("4. The words for a search's posts");
    const copy = await generateAiCopy({
      petName: 'Max',
      petSpecies: 'DOG',
      petBreed: 'Beagle',
      petColor: 'Tricolor',
      status: 'LOST',
      reportType: 'LOST',
      caseNumber: 'AUS-2026-LIVE01',
      lastSeenAddress: 'Sinclair Ave, Austin, TX, USA',
      distinctiveMarks: 'white tip on the tail',
      hasReward: false,
    });
    say(`  source: ${copy.source}`);
    say(`  headline: ${JSON.stringify(copy.headline)}`);
    say(`  plea: ${JSON.stringify(copy.plea)}`);
    say(`  description: ${JSON.stringify(copy.description)}`);
    say(`  nextdoor: ${JSON.stringify(copy.captions.nextdoor)}`);
    say(`  hashtags: ${JSON.stringify(copy.hashtags)}`);
    say(`  search plan: ${JSON.stringify(copy.searchPlan.narrative)} (${copy.searchPlan.sections.length} sections)`);
    // The instructions say never to use one. Whether the model kept to that is reported, not required here.
    say(`  an em dash anywhere in it: ${JSON.stringify(copy).includes('\u2014') ? 'YES' : 'no'}`);
    expectAWholeAnswerFromTheCurrentHaiku(lastExchange());
    // 'fallback' would mean the model's answer could not be used and the site wrote the copy itself.
    expect(copy.source).toBe('ai');
    say('');
  });

  test('where to share a search (sweepArea)', async () => {
    say('5. Where to share a search: Austin, TX');
    // Coordinates are given so that no map server is asked for the city's.
    const sweep = await sweepArea('Austin', 'TX', { lat: 30.2672, lng: -97.7431 });
    say(`  ok: ${sweep.ok}${sweep.reason ? ` (${sweep.reason})` : ''}, groups the search surfaced: ${sweep.candidates}, kept: ${sweep.groups.length}`);
    for (const group of sweep.groups) say(`    ${group.category}: ${group.name} (${group.coverage || 'no area given'}) ${group.url}`);
    const exchange = lastExchange();
    expectAWholeAnswerFromTheCurrentHaiku(exchange);
    expect(sweep.ok).toBe(true);
    // It searched: at the low effort level this model is more likely to answer without searching.
    expect(exchange.answer.content.some((b) => b.type === 'web_search_tool_result')).toBe(true);
    // Whether its list was used, or the plain filter on the group's name had to stand in for it.
    const words = exchange.answer.content.filter((b) => b.type === 'text' && b.text).map((b) => b.text).join('\n');
    let listed = false;
    try {
      listed = Array.isArray(JSON.parse(words.match(/\{[\s\S]*\}/)[0]).keep);
    } catch {
      listed = false;
    }
    say(`  the model's list could be read: ${listed ? 'yes' : 'NO (the filter on names was used instead)'}`);
    say('');
  });
});
