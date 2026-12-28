/**
 * The current Claude Haiku, and how the site's short AI calls ask it and
 * read what it answers.
 *
 * Five calls use this file: the report wizard's Sarama (app/api/sarama),
 * reading a pet's photo (app/api/ai/analyze-pet), comparing two photos
 * (./comparePetPhotos.js), the words for a search's posts
 * (app/lib/cascade/aiCopy.js) and where to share a search
 * (app/lib/cascade/actions/shareTargets.js). Sarama's question box keeps
 * its model beside its prices (app/lib/sarama/budget.js), and a test holds
 * the two to one model.
 *
 * What this model does that the one before it did not, and what a call has
 * to do about it (Anthropic's migration guide for the model, read
 * 2026-12-28):
 *  - It thinks before it answers, and the thinking counts toward
 *    max_tokens. A limit sized for the answer alone can run out before the
 *    first word, so every call leaves room for it and says how hard to
 *    think (output_config.effort).
 *  - An answer can begin with a thinking block. The words are the text
 *    blocks, wherever they come: readAnswer below, never content[0].
 *  - It can decline a request. That comes back as an ordinary answer whose
 *    stop_reason is "refusal", and whatever content came with it is
 *    unfinished. readAnswer says so and gives no words, and each call then
 *    does what it already did when there was no answer.
 *  - It turns away temperature, top_p and top_k, and a conversation that
 *    ends on words put in its own mouth. No call sends either.
 */

import Anthropic from '@anthropic-ai/sdk';

export const HAIKU_MODEL = 'claude-haiku-5-5';

/**
 * A client for one request: the site's own key, one try, given up after
 * `timeoutMs`. One try because each of these calls already has something
 * to do when no answer comes, and whoever is waiting should not also wait
 * through a second and a third attempt.
 */
export function haiku(timeoutMs) {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: timeoutMs, maxRetries: 0 });
}

/**
 * What an answer holds.
 *  - `text`: the words of its text blocks, in order. Empty when the model
 *    declined, whatever content came before it declined.
 *  - `declined`: the model declined the request. `category` is the reason
 *    it gave, and null when it gave none.
 *  - `cut`: the answer ran into max_tokens, so `text` may stop part way or
 *    be empty.
 */
export function readAnswer(message) {
  if (message?.stop_reason === 'refusal') {
    return { text: '', declined: true, category: message.stop_details?.category ?? null, cut: false };
  }
  const text = (Array.isArray(message?.content) ? message.content : [])
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('')
    .trim();
  return { text, declined: false, category: null, cut: message?.stop_reason === 'max_tokens' };
}

/**
 * The status the API answered with when it turned a request away, or null
 * when no answer came at all (it timed out, or the connection was lost).
 */
export function statusOf(error) {
  return error instanceof Anthropic.APIError && Number.isInteger(error.status) ? error.status : null;
}
