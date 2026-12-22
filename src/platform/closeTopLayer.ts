/**
 * Back on Android closes one layer, as Escape does. Every window, drawer and mode of the site already answers Escape in
 * the right order, and calls `preventDefault()` when it did something. So Back sends an Escape and looks at the answer.
 * Returns false when nothing was open.
 */
export function closeTopLayer(): boolean {
  // The browser itself closes a <dialog> on Escape. A key that a script sends does not do that.
  const dialog = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
  if (dialog) {
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
    return true;
  }
  // On the opening screen the first Escape closes a menu, but the second one enters the scene. Back must not do that.
  const { body } = document;
  const opening = !body.classList.contains('is-ready') && !body.classList.contains('is-failed');
  if (opening && !document.querySelector('#loader .loader-menu:not([hidden])')) return false;

  const escape = (target: Element): boolean => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const active = document.activeElement;
  if (active && active !== body && escape(active)) return true;
  // A text field keeps Escape for itself, or the focus is outside the open window.
  return escape(body);
}
