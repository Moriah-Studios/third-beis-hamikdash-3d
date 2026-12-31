/**
 * The bar that compares two study presets: the first as the solid model, the second as the translucent overlay, with a
 * list of every reading on which they differ. A row marks its dispute in the model and flies to it.
 *
 * Loaded on demand. It never touches the scene: `ShittahCompareBarHost` does. Its styles are the `.cmp-*` rules in main.css.
 */
import type { TempleEraId } from '../data/eras';
import { baseLang, getLocaleContent, isLocalePackLoaded, localizeShittahControl, localizeShittahPreset, t } from '../data/i18n';
import type { BaseLang, Lang } from '../data/i18n';
import { diffShittahPresets } from '../data/shittahDiff';
import type { ShittahDiffRow, ShittahDiffSummary, ShittahFocusCamera } from '../data/shittahDiff';
import { SHITTAH_CONTROLS, SHITTAH_PRESETS, shittahChoices } from '../data/shittos';
import type { ShittahOptions, ShittahPresetId } from '../data/shittos';

export interface ShittahCompareBarHost {
  getLang(): Lang;
  getEra(): TempleEraId;
  /** Make this preset the solid model. Also called by `open()`, since the overlay is true only over its own base. */
  onApplyPresetA(presetId: ShittahPresetId): void;
  /** `opacity` is the percentage on the slider, from 0 to 85. */
  onChangeComparison(presetA: ShittahPresetId, presetB: ShittahPresetId, opacity: number): void;
  onHighlightKey(key: keyof ShittahOptions | null): void;
  onFocusCamera(cam: ShittahFocusCamera): void;
  onClose(): void;
}

export interface ShittahCompareBarController {
  open(initialA?: ShittahPresetId, initialB?: ShittahPresetId): void;
  /** Does nothing when the bar is closed. */
  close(): void;
  isOpen(): boolean;
  /** Call it again when the words of the language have arrived: until then the bar speaks English or Hebrew. */
  setLang(lang: Lang): void;
  setEra(era: TempleEraId): void;
  /** The solid model was changed elsewhere. Never calls `onApplyPresetA`. */
  syncPresetA(presetId: ShittahPresetId): void;
  /** Removes the bar without any call to the host. */
  dispose(): void;
}

/** The first sentence of a text, without its full stop. A sentence ends after a word, not after an initial like "R.". */
const firstSentence = (text: string): string => (/^.*?\p{L}{3}[)\]»”"’]*(?=[.!?](?:\s|$))/su.exec(text)?.[0] ?? text.replace(/[.!?]$/, ''));

/**
 * What a row says about the difference. English and Hebrew have their measures in `shittahDiff.ts`. The other languages say it in
 * their own words: the measures of the two readings where their locale has them, else the first sentence about each reading.
 */
export function shittahDelta(row: ShittahDiffRow, lang: Lang): string {
  const pack = getLocaleContent(lang);
  const control = SHITTAH_CONTROLS.find(({ key }) => key === row.key)!;
  const [a, b] = [row.valueA, row.valueB].map((value) => {
    const at = control.values.findIndex((v) => v === value);
    const summary = pack?.shittahSummaries[row.key]?.[at];
    return pack?.shittahFacts[row.key]?.[at] ?? (summary && firstSentence(summary));
  });
  const versus = pack?.compareBarWords.compareVersus;
  if (a && b && versus) return `${a} · ${versus} ${b}`;
  return baseLang(lang) === 'he' ? row.deltaHe : row.deltaEn;
}

const FALLBACK = {
  en: {
    compareTitle: 'Shittah Visual Compare',
    compareBaseLabel: 'Solid Model',
    compareGhostLabel: 'Ghost Overlay',
    compareSwap: 'Swap opinions',
    compareOpacity: 'Overlay opacity',
    compareDiffCount: 'differences',
    compareIdentical: 'Both presets agree on every modelled reading.',
    compareGhostBadge: '3D',
    compareCollapse: 'Toggle details',
    compareClose: 'Exit compare',
  },
  he: {
    compareTitle: 'השוואת שיטות בתלת־ממד',
    compareBaseLabel: 'דגם מוצק',
    compareGhostLabel: 'שכבה שקופה',
    compareSwap: 'החלפת השיטות',
    compareOpacity: 'שקיפות השכבה',
    compareDiffCount: 'הבדלים',
    compareIdentical: 'שתי השיטות שוות בכל הפרטים המודגמים.',
    compareGhostBadge: 'תלת־ממד',
    compareCollapse: 'הצגה או הסתרה של הפירוט',
    compareClose: 'סגירת ההשוואה',
  },
} as const satisfies Record<BaseLang, Record<string, string>>;
type Word = keyof (typeof FALLBACK)['en'];

/** `t` throws where a text is missing. */
function word(lang: Lang, key: Word): string {
  try {
    return t(lang, key);
  } catch {
    return getLocaleContent(lang)?.compareBarWords[key] ?? FALLBACK[baseLang(lang)][key];
  }
}

const svg = (path: string): string =>
  `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
const ICONS = {
  close: svg('M5 5l10 10M15 5 5 15'),
  swap: svg('M3 7h13M12.5 3.5 16 7l-3.5 3.5M17 13H4M7.5 9.5 4 13l3.5 3.5'),
  collapse: svg('M5 8l5 5 5-5'),
  expand: svg('M5 12l5-5 5 5'),
} as const;

const DEFAULT_A: ShittahPresetId = 'rambam_yechezkel';
const DEFAULT_B: ShittahPresetId = 'rashi_middos';
const DEFAULT_OPACITY = 42;

const BAR_HTML = `
  <div class="cmp-head">
    <h2 class="cmp-title"></h2>
    <span class="cmp-badge" role="status"></span>
    <button type="button" class="cmp-collapse" aria-controls="cmp-list" aria-expanded="true">${ICONS.collapse}</button>
    <button type="button" class="cmp-close">${ICONS.close}</button>
  </div>
  <div class="cmp-pickers">
    <label><span class="cmp-label"><span class="cmp-swatch-a" aria-hidden="true"></span><span data-cmp="base"></span></span><select class="cmp-select-a"></select></label>
    <button type="button" class="cmp-swap">${ICONS.swap}</button>
    <label><span class="cmp-label"><span class="cmp-swatch-b" aria-hidden="true"></span><span data-cmp="ghost"></span></span><select class="cmp-select-b"></select></label>
  </div>
  <div class="cmp-opacity-row cmp-label">
    <label for="cmp-opacity"></label>
    <input type="range" id="cmp-opacity" class="cmp-opacity" min="0" max="85" step="5" value="${DEFAULT_OPACITY}">
    <output for="cmp-opacity" dir="ltr"></output>
  </div>
  <p class="cmp-same cmp-empty" hidden></p>
  <div class="cmp-list" id="cmp-list" role="group"></div>`;

const setText = (element: HTMLElement, text: string): void => {
  if (element.textContent !== text) element.textContent = text;
};
/** An icon button has no text, so its name goes into the label and the tooltip. */
const setName = (button: HTMLElement, name: string): void => {
  button.setAttribute('aria-label', name);
  button.title = name;
};
function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

/** Whether the element is on the page and in view, so that the focus does not fall to the body. */
const canFocus = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el !== document.body && el.isConnected && el.getClientRects().length > 0
  && !el.closest('[hidden], [inert]') && getComputedStyle(el).visibility !== 'hidden';

export function createShittahCompareBar(host: ShittahCompareBarHost): ShittahCompareBarController {
  const root = document.createElement('aside');
  root.className = 'cmp-bar';
  root.setAttribute('role', 'region');
  root.hidden = true;
  root.inert = true;
  root.innerHTML = BAR_HTML;
  const part = <T extends HTMLElement>(selector: string): T => {
    const found = root.querySelector<T>(selector);
    if (!found) throw new Error(`Compare bar: no part ${selector}`);
    return found;
  };
  const title = part('.cmp-title');
  const badge = part('.cmp-badge');
  const collapse = part<HTMLButtonElement>('.cmp-collapse');
  const closeButton = part<HTMLButtonElement>('.cmp-close');
  const swap = part<HTMLButtonElement>('.cmp-swap');
  const selectA = part<HTMLSelectElement>('.cmp-select-a');
  const selectB = part<HTMLSelectElement>('.cmp-select-b');
  const slider = part<HTMLInputElement>('.cmp-opacity');
  const percent = part<HTMLOutputElement>('output');
  const same = part('.cmp-same');
  const list = part('.cmp-list');
  const listening = new AbortController();
  const { signal } = listening;

  let lang = host.getLang();
  /** Whether the words of `lang` were there when the bar was last written. */
  let complete = false;
  let opened = false;
  let expanded = true;
  let presetA = DEFAULT_A;
  let presetB = DEFAULT_B;
  let diff: ShittahDiffSummary = diffShittahPresets(presetA, presetB);
  let highlighted: keyof ShittahOptions | null = null;
  let opener: Element | null = null;

  const showHighlight = (): void => {
    for (const row of list.querySelectorAll<HTMLElement>('.cmp-row')) row.setAttribute('aria-pressed', String(row.dataset.diffKey === highlighted));
  };
  const highlight = (key: keyof ShittahOptions | null): void => {
    if (key === highlighted) return;
    highlighted = key;
    showHighlight();
    host.onHighlightKey(key);
  };

  function rowOf(row: ShittahDiffRow): HTMLButtonElement {
    const base = baseLang(lang);
    const control = SHITTAH_CONTROLS.find(({ key }) => key === row.key)!;
    const words = localizeShittahControl(lang, control);
    // The labels come in the order of the values.
    const label = (value: string, fallback: ShittahDiffRow['optionLabelA']): string => {
      const at = control.values.findIndex((v) => v === value);
      return words.options[at]?.label ?? shittahChoices(control, lang)[at]?.label ?? fallback[base];
    };
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cmp-row';
    button.dataset.diffKey = row.key;
    const head = span('cmp-row-head', '');
    head.append(span('cmp-row-title', words.title));
    if (row.has3dGhost) head.append(span('cmp-badge cmp-ghost', word(lang, 'compareGhostBadge')));
    const delta = span('cmp-delta', shittahDelta(row, lang));
    delta.lang = lang;
    delta.dir = base === 'he' ? 'rtl' : 'ltr';
    button.append(head, span('cmp-value-a', label(row.valueA, row.optionLabelA)), span('cmp-value-b', label(row.valueB, row.optionLabelB)), delta);
    return button;
  }

  const renderList = (): void => {
    const focused = document.activeElement instanceof HTMLElement && list.contains(document.activeElement) ? document.activeElement.dataset.diffKey : undefined;
    list.replaceChildren(...diff.rows.map(rowOf));
    showHighlight();
    if (focused) list.querySelector<HTMLElement>(`[data-diff-key="${focused}"]`)?.focus({ preventScroll: true });
    const none = diff.rows.length === 0;
    list.hidden = none || !expanded;
    same.hidden = !none;
    collapse.hidden = none;
    collapse.setAttribute('aria-expanded', String(expanded));
    collapse.innerHTML = expanded ? ICONS.collapse : ICONS.expand;
    const count = `${diff.rows.length} ${word(lang, 'compareDiffCount')}`;
    setText(badge, count);
    selectA.value = presetA;
    selectB.value = presetB;
  };
  const renderOpacity = (): void => {
    const text = `${slider.value}%`;
    setText(percent, text);
    slider.setAttribute('aria-valuetext', text);
  };
  const render = (): void => {
    complete = isLocalePackLoaded(lang);
    root.lang = lang;
    root.dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    root.setAttribute('aria-label', word(lang, 'compareTitle'));
    setText(title, word(lang, 'compareTitle'));
    setName(collapse, word(lang, 'compareCollapse'));
    setName(closeButton, word(lang, 'compareClose'));
    setName(swap, word(lang, 'compareSwap'));
    setText(part('[data-cmp="base"]'), word(lang, 'compareBaseLabel'));
    setText(part('[data-cmp="ghost"]'), word(lang, 'compareGhostLabel'));
    setText(part('label[for="cmp-opacity"]'), word(lang, 'compareOpacity'));
    setText(same, word(lang, 'compareIdentical'));
    list.setAttribute('aria-label', word(lang, 'compareDiffCount'));
    for (const select of [selectA, selectB]) {
      select.replaceChildren(...SHITTAH_PRESETS.map((preset) => {
        const option = document.createElement('option');
        option.value = preset.id;
        option.textContent = localizeShittahPreset(lang, preset).name;
        return option;
      }));
    }
    renderOpacity();
    renderList();
  };

  const tellHost = (): void => host.onChangeComparison(presetA, presetB, Number(slider.value));
  /**
   * Compare these two. The state changes before the host hears of it, because the host answers `onApplyPresetA` with
   * `syncPresetA` at once. It can also close the bar there.
   */
  const choose = (a: ShittahPresetId, b: ShittahPresetId, applyBase: boolean): void => {
    presetA = a;
    presetB = b;
    diff = diffShittahPresets(a, b);
    renderList();
    if (applyBase) host.onApplyPresetA(a);
    if (!opened || presetA !== a || presetB !== b) return;
    tellHost();
    if (highlighted && !diff.rows.some(({ key }) => key === highlighted)) highlight(null);
  };

  const close = (): void => {
    if (!opened) return;
    opened = false;
    const hadFocus = root.contains(document.activeElement);
    highlight(null);
    root.hidden = true;
    root.inert = true;
    host.onClose();
    // The HUD writes its buttons anew in another language, so the one that opened the bar may be gone.
    if (hadFocus) [opener, document.querySelector('[data-rail="shittos"]')].find(canFocus)?.focus({ preventScroll: true });
    opener = null;
  };

  collapse.addEventListener('click', () => {
    expanded = !expanded;
    renderList();
  }, { signal });
  closeButton.addEventListener('click', close, { signal });
  swap.addEventListener('click', () => choose(presetB, presetA, true), { signal });
  selectA.addEventListener('change', () => choose(selectA.value as ShittahPresetId, presetB, true), { signal });
  selectB.addEventListener('change', () => choose(presetA, selectB.value as ShittahPresetId, false), { signal });
  slider.addEventListener('input', () => {
    renderOpacity();
    tellHost();
  }, { signal });
  list.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>('.cmp-row') : null;
    const row = diff.rows.find(({ key }) => key === button?.dataset.diffKey);
    if (!row) return;
    // A second press takes the mark away and leaves the view where it is.
    if (row.key === highlighted) return highlight(null);
    highlight(row.key);
    if (row.focusCamera) host.onFocusCamera(row.focusCamera);
  }, { signal });
  // The shortcuts of the HUD leave every key inside the bar to the bar.
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }, { signal });

  root.dataset.era = host.getEra();
  render();
  document.body.append(root);

  return {
    open(initialA = DEFAULT_A, initialB = initialA === DEFAULT_B ? DEFAULT_A : DEFAULT_B) {
      if (signal.aborted) return;
      if (!opened) {
        opener = document.activeElement;
        opened = true;
        root.hidden = false;
        root.inert = false;
      }
      choose(initialA, initialB, true);
    },
    close,
    isOpen: () => opened,
    setLang(next) {
      if (next === lang && complete === isLocalePackLoaded(next)) return;
      lang = next;
      render();
    },
    setEra(era) {
      root.dataset.era = era;
    },
    syncPresetA(id) {
      if (opened && id !== presetA) choose(id, presetB, false);
    },
    dispose() {
      opened = false;
      listening.abort();
      root.remove();
    },
  };
}
