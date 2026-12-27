/**
 * A language's own name, when it is not the name above it. Tok Pisin is
 * Tok Pisin either way, and printing it twice read as a glitch; so did
 * Edo beside Ẹdo.
 */
const plain = (name) => String(name || '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

export function endonymOf(answer) {
  const own = String(answer?.endonym || '').trim();
  return own && plain(own) !== plain(answer?.name) ? own : '';
}
