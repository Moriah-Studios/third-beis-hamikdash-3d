/**
 * Does the viewer have a keyboard? A tablet with a keyboard cover, or a Chromebook, has a touch screen as well, and the
 * browser does not tell about the keyboard. The first key does. From then on the hints name the keys.
 */
let used = false;

/** Call with each key. True for the first key of a real keyboard. An on-screen keyboard writes into a field, so its keys do not count. */
export function noteKeyboard(event: KeyboardEvent): boolean {
  if (used || !event.code || (event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return false;
  used = true;
  return true;
}

/** True where the hints speak of the thumb pad and of tapping. */
export const showTouchHints = (): boolean => !used && window.matchMedia('(pointer: coarse)').matches;
