/** What a control does, without the parts that change with the language, so its replacement can be recognised. */
const controlKey = (el: HTMLElement): string => {
  const data = Object.entries(el.dataset)
    .filter(([name]) => !name.endsWith('Title'))
    .map(([name, value]) => `${name}=${value}`)
    .sort()
    .join('&');
  return `${data}|${el.getAttribute('href') ?? ''}`;
};

const twins = (box: HTMLElement, tag: string, key: string): HTMLElement[] =>
  [...box.querySelectorAll<HTMLElement>(tag)].filter((el) => controlKey(el) === key);

/**
 * Call before the content of `box` is written anew, and call the returned function after it. The control that had the
 * keyboard focus gets it back, or `fallback` does if that control is gone. Focus outside `box` is left alone.
 */
export function holdFocus(box: HTMLElement, fallback: string): () => void {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === box || !box.contains(active)) return () => {};
  const { tagName } = active;
  const key = controlKey(active);
  const nth = twins(box, tagName, key).indexOf(active);
  return () => {
    if (document.activeElement !== active && box.contains(document.activeElement)) return;
    const same = twins(box, tagName, key);
    const target = same[nth] ?? same[0];
    target?.focus({ preventScroll: true });
    if (!target || document.activeElement !== target) box.querySelector<HTMLElement>(fallback)?.focus({ preventScroll: true });
  };
}
