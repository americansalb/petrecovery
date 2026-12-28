/**
 * What Anthropic's Messages API sends back, for tests of the calls that go
 * through the real SDK with only `fetch` replaced. So a test reads the
 * request as it leaves the server (the address, the headers, the JSON body)
 * and the call reads a real HTTP answer.
 *
 * The answers are shaped as the current Haiku shapes them: an answer begins
 * with a thinking block (empty text and a signature, which is what the API
 * returns unless a summary is asked for) and its words come after it. A call
 * that reads content[0] finds no words here, as it would on the live model.
 */

const USAGE = { input_tokens: 120, output_tokens: 40 };

/** An answer's content: the model's thinking first, then its words. */
function thought(text) {
  return [
    { type: 'thinking', thinking: '', signature: 'sig' },
    { type: 'text', text },
  ];
}

/** A whole message as the API returns it. */
function message(content, { stop_reason = 'end_turn', stop_details = null, usage = USAGE } = {}) {
  return {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-5-5',
    content,
    stop_reason,
    stop_sequence: null,
    stop_details,
    usage,
  };
}

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'request-id': 'req_test' },
  });
}

/** The model answered with these words. */
const answered = (text, more) => reply(message(thought(text), more));

/** The model answered with this content, block for block. */
const answeredWith = (content, more) => reply(message(content, more));

/**
 * The model declined: an ordinary 200 whose stop_reason is "refusal". `partial` is what it had written before it
 * declined, which a call must not use.
 */
const declined = (category = 'general_harms', partial = []) =>
  reply(message(partial, { stop_reason: 'refusal', stop_details: { type: 'refusal', category, explanation: category ? 'Declined.' : null } }));

/** The answer ran into max_tokens while the model was still thinking: no words at all. */
const ranOut = () => reply(message([{ type: 'thinking', thinking: '', signature: 'sig' }], { stop_reason: 'max_tokens' }));

/** The API turned the request away. */
const turnedAway = (status = 529, type = 'overloaded_error', text = 'Overloaded') =>
  reply({ type: 'error', error: { type, message: text }, request_id: 'req_test' }, status);

const isAnthropic = (url) => /\/v1\/messages$/.test(new URL(String(url)).pathname) && new URL(String(url)).hostname === 'api.anthropic.com';

/** Every request `fetch` was given for the Messages API, as { url, headers, body }. */
function sentToAnthropic(fetchMock) {
  return fetchMock.mock.calls
    .filter(([url]) => isAnthropic(url))
    .map(([url, init]) => ({ url: String(url), headers: new Headers(init?.headers), body: JSON.parse(init.body) }));
}

/**
 * What every one of these requests has to hold on the current Haiku, whatever else it sends: the model's name with
 * no date on it, room to think, a level of effort, and none of what the model turns away.
 */
function expectFitsCurrentHaiku(body, { max_tokens, effort }) {
  expect(body.model).toBe('claude-haiku-5-5');
  expect(body.max_tokens).toBe(max_tokens);
  expect(body.output_config.effort).toBe(effort);
  // Non-default sampling settings are turned away by the model, and any value by the API version the SDK sends.
  for (const key of ['temperature', 'top_p', 'top_k']) expect(body).not.toHaveProperty(key);
  // This model has no fallback on Anthropic's side, and a thinking budget is turned away.
  expect(body).not.toHaveProperty('fallbacks');
  expect(body.thinking?.budget_tokens).toBeUndefined();
  // Never words put in the model's mouth: the conversation ends on a turn that is not the model's.
  expect(body.messages[body.messages.length - 1].role).toBe('user');
}

module.exports = { answered, answeredWith, declined, ranOut, turnedAway, isAnthropic, sentToAnthropic, expectFitsCurrentHaiku, thought, message };
