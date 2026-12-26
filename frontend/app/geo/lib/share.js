/**
 * Hand something to a friend: the phone's own share sheet where there is
 * one, the clipboard where there is not.
 *
 * Returns 'shared', 'copied', 'dismissed' (they closed the sheet, which
 * is not an error) or 'failed'.
 */
export async function shareOrCopy({ title, text, url }) {
  if (canShare()) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'dismissed';
      /* A sheet that would not open falls through to the clipboard. */
    }
  }
  return (await copyText([text, url].filter(Boolean).join('\n'))) ? 'copied' : 'failed';
}

/** Only where a thumb is the pointer: a desktop share sheet is a detour from Copy. */
export function canShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' &&
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copy this:', text);
    return false;
  }
}
