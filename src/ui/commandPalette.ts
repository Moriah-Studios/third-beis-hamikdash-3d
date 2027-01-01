/**
 * The command palette: one search over every story, ceremony, vessel, shittah, offering, playthrough, era and source.
 *
 * Load it on demand. The index itself loads on the first opening. The focus stays in the search field, and the
 * highlighted result is announced through `aria-activedescendant`. The styles are the `.cmdp-*` rules of `main.css`.
 */
import {
  baseLang,
  ensureLocalePack,
  getLocaleContent,
  getLocaleSourceTitle,
  getLoadedLocale,
  isLocalePackLoaded,
  t,
  type Lang,
} from '../data/i18n';
import {
  buildSearchIndex,
  normalizeSearchQuery,
  searchCatalog,
  type SearchAction,
  type SearchCategory,
  type SearchItem,
} from '../data/searchIndex';
import { LEARNING_ENTRY } from '../data/learningEntry';
import { scrollIntoContainer } from './scrollGuard';

export { runSearchAction } from './searchActions';

export interface CommandPaletteHost {
  getLang(): Lang;
  onSelect(action: SearchAction): void;
  onOpenChange?(open: boolean): void;
}

export interface CommandPaletteController {
  open(initialCategory?: SearchCategory): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  setLang(lang: Lang): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Words: [English, Hebrew]. They are used while i18n.ts has no such key.
// ---------------------------------------------------------------------------

const FALLBACK = {
  searchOpen: ['Search everything', 'חיפוש בכל התוכן'],
  searchPlaceholder: ['Search stories, vessels, sources…', 'חיפוש סיפורים, כלים ומקורות…'],
  searchNoResults: ['No results found', 'לא נמצאו תוצאות'],
  searchShortcutHint: ['Up and down to move · Enter to open · Esc to close', 'חצים למעבר · כניסה לפתיחה · יציאה לסגירה'],
  searchCatAll: ['All', 'הכול'],
  searchCatStories: ['Stories', 'סיפורים'],
  searchCatCeremonies: ['Ceremonies', 'מעמדות'],
  searchCatKeilim: ['Vessels', 'כלים'],
  searchCatShittos: ['Opinions', 'שיטות'],
  searchCatKorbanos: ['Offerings', 'קרבנות'],
  searchCatPlaythroughs: ['Playthroughs', 'מסלולי חוויה'],
  searchCatEras: ['Eras', 'תקופות'],
  searchCatSources: ['Sources', 'מקורות'],
  searchCatTools: ['Tools & Views', 'כלים ותצוגות'],
  searchLoading: ['Loading…', 'טוען…'],
  searchLoadError: ['The search could not load. Close it and try again.', 'החיפוש לא נטען. סגרו אותו ונסו שוב.'],
  searchClear: ['Clear the search', 'ניקוי החיפוש'],
  close: ['Close', 'סגירה'],
} as const satisfies Record<string, readonly [string, string]>;

type WordKey = keyof typeof FALLBACK;

/** `t` throws for a key that does not exist. */
function word(lang: Lang, key: WordKey): string {
  try {
    return t(lang, key);
  } catch {
    return getLocaleContent(lang)?.commandPaletteWords[key] ?? FALLBACK[key][baseLang(lang) === 'he' ? 1 : 0];
  }
}

const CATEGORIES: readonly { readonly id: SearchCategory; readonly label: WordKey }[] = [
  { id: 'all', label: 'searchCatAll' },
  { id: 'stories', label: 'searchCatStories' },
  { id: 'ceremonies', label: 'searchCatCeremonies' },
  { id: 'keilim', label: 'searchCatKeilim' },
  { id: 'shittos', label: 'searchCatShittos' },
  { id: 'korbanos', label: 'searchCatKorbanos' },
  { id: 'playthroughs', label: 'searchCatPlaythroughs' },
  { id: 'eras', label: 'searchCatEras' },
  { id: 'sources', label: 'searchCatSources' },
  { id: 'tools', label: 'searchCatTools' },
];

const LABEL_OF = Object.fromEntries(CATEGORIES.map(({ id, label }) => [id, label])) as Record<SearchCategory, WordKey>;

/** All results of one category are listed. Over all categories together, only the best. */
const LIMIT_ALL = 40;

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

const svg = (body: string): string =>
  `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

const SEARCH_SVG = svg('<circle cx="7" cy="7" r="4.5"/><path d="M10.4 10.4 14 14"/>');
const X_SVG = svg('<path d="M4 4l8 8M12 4l-8 8"/>');

const CATEGORY_SVG: Readonly<Record<SearchItem['category'], string>> = {
  // An open scroll
  stories: svg('<path d="M4 2.5h8v11H4zM2.5 2.5h11M2.5 13.5h11M6 6h4M6 8.5h4"/>'),
  // A calendar
  ceremonies: svg('<path d="M2.5 4h11v9.5h-11zM2.5 7h11M5.5 2.2V5M10.5 2.2V5"/>'),
  // A cup
  keilim: svg('<path d="M4 2.5h8c0 4-1.5 6-4 6s-4-2-4-6zM8 8.5v5M5 13.5h6"/>'),
  // Two readings side by side
  shittos: svg('<path d="M8 4C6.5 2.9 4.5 2.7 2 3v9.5c2.5-.3 4.5-.1 6 1 1.5-1.1 3.5-1.3 6-1V3c-2.5-.3-4.5-.1-6 1zM8 4v9.5"/>'),
  // The fire of the altar
  korbanos: svg('<path d="M8 1.8c.5 2.5 3 3.2 3 5.7a3 3 0 0 1-6 0c0-1.3.8-2 1.3-2.8.5.8 1.2 1 1.2 1 .5-1.2.8-2.4.5-3.9zM2.5 13.5h11M4 11.5h8"/>'),
  // A person on foot
  playthroughs: svg('<circle cx="8.5" cy="3" r="1.3"/><path d="M8.3 5.5 7.5 9.3l2.3 1.7.7 3M7.5 9.3 5.5 14M4.8 8l1.5-2 2-.5 1.7 2 1.7.5"/>'),
  // A building with pillars
  eras: svg('<path d="M2 6l6-3.5L14 6zM3.5 6v6M6.5 6v6M9.5 6v6M12.5 6v6M2 13.5h12"/>'),
  // A closed book
  sources: svg('<path d="M3.5 3.5c0-.8.5-1.3 1.3-1.3h7.7v9.6H4.8c-.8 0-1.3.4-1.3 1s.5 1 1.3 1h7.7M3.5 3.5v9.3M6.5 5h3.5"/>'),
  // Tool sliders
  tools: svg('<path d="M3 4.5h10M3 8h10M3 11.5h10"/><circle cx="6" cy="4.5" r="1.4"/><circle cx="10.5" cy="8" r="1.4"/><circle cx="5.5" cy="11.5" r="1.4"/>'),
};

const TOOL_TITLE_KEYS: Partial<Record<string, string>> = {
  guided_tour: 'guidedTour',
  classroom_mode: 'classroomMode',
  shiur_studio: 'shiurBuilder',
  learning_passport: 'learningPassport',
  offline_classroom: 'offlineClassroomBtn',
  sanctuary_cutaway: 'sanctuaryCutaway',
  keilim_studio: 'keilimStudio',
  compare_shittos: 'compareShittos',
  kedushah_zones: 'kedushahZones',
  present_day_overlay: 'todayTitle',
  lens_subterranean: 'lensSubterranean',
  lens_certainty: 'lensCertainty',
  lens_sightlines: 'lensSightlines',
  lens_era_ghost: 'lensEraGhost',
  lens_find_pins: 'lensFindPins',
  lens_horizon_compass: 'lensHorizonCompass',
  lens_stratigraphy: 'lensStratigraphy',
  lens_stations_journey: 'lensStationsJourney',
  print_sources: 'printSheet',
};

// ---------------------------------------------------------------------------
// Localized titles
// ---------------------------------------------------------------------------

/** In Yiddish, French, Russian and Spanish, show the translated title where there is one. The base words still find it. */
function localizeItems(items: readonly SearchItem[], lang: Lang): readonly SearchItem[] {
  const pack = getLoadedLocale(lang);
  if (!pack) return items;
  const rtl = baseLang(lang) === 'he';
  return items.map((item) => {
    const { action } = item;
    if (action.kind === 'tool' && action.id === 'daily_learning') {
      const [title, subtitle] = LEARNING_ENTRY[lang];
      return rtl ? { ...item, titleHe: title, subtitleHe: subtitle } : { ...item, titleEn: title, subtitleEn: subtitle };
    }
    const era = action.kind === 'era' ? pack.eras[action.id] : undefined;
    const pt = action.kind === 'playthrough' ? pack.playthroughs[action.id] : undefined;
    const toolKey = action.kind === 'tool' ? TOOL_TITLE_KEYS[action.id] : undefined;
    const toolTitle = toolKey ? (() => { try { return t(lang, toolKey); } catch { return undefined; } })() : undefined;
    const title = toolTitle
      ?? (action.kind === 'story' ? pack.stories[action.id]
      : action.kind === 'ceremony' ? pack.festivals[action.id]
        : action.kind === 'shittah' ? pack.shittahPresets[action.id]?.name
          : action.kind === 'korban' ? pack.korbanos[item.id.slice(7)]
            : action.kind === 'korban_seq' ? pack.korbanos[action.id]
              : action.kind === 'kli' ? getLocaleSourceTitle(lang, item.sourceId ?? action.id)
                : action.kind === 'source' ? getLocaleSourceTitle(lang, action.id)
                  : pt ? pt.title
                    : era?.name);
    if (!title) return item;
    if (rtl) {
      const subtitle = pt?.subtitle ?? era?.subtitle ?? item.subtitleHe;
      return {
        ...item,
        titleHe: title,
        subtitleHe: subtitle,
        keywords: normalizeSearchQuery(`${title} ${subtitle} ${item.titleHe} ${item.subtitleHe} ${item.keywords}`),
      };
    }
    const subtitle = pt?.subtitle ?? era?.subtitle ?? item.subtitleEn;
    return {
      ...item,
      titleEn: title,
      subtitleEn: subtitle,
      keywords: normalizeSearchQuery(`${title} ${subtitle} ${item.titleEn} ${item.subtitleEn} ${item.keywords}`),
    };
  });
}

// ---------------------------------------------------------------------------
// The palette
// ---------------------------------------------------------------------------

let instances = 0;

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  attributes: Readonly<Record<string, string>> = {},
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  return el;
}

export function createCommandPalette(host: CommandPaletteHost): CommandPaletteController {
  const uid = `cmdp-${++instances}`;
  const listeners = new AbortController();
  const { signal } = listeners;

  let lang = host.getLang();
  let opened = false;
  let category: SearchCategory = 'all';
  /** The index as it was built, and the same items with the titles of `itemsLang`. */
  let index: readonly SearchItem[] | null = null;
  let items: readonly SearchItem[] = [];
  let itemsLang: Lang | null = null;
  let failed = false;
  let results: readonly SearchItem[] = [];
  let active = -1;
  let returnFocus: HTMLElement | null = null;

  // --- Elements ---

  const backdrop = make('div', 'cmdp-backdrop', { role: 'dialog', 'aria-modal': 'true' });
  backdrop.hidden = true;
  backdrop.inert = true;

  const panel = make('div', 'cmdp-panel');
  const header = make('div', 'cmdp-header');
  const searchIcon = make('span', 'cmdp-search-icon', { 'aria-hidden': 'true' });
  searchIcon.innerHTML = SEARCH_SVG;
  const input = make('input', 'cmdp-input', {
    type: 'search',
    role: 'combobox',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    enterkeyhint: 'go',
    'aria-autocomplete': 'list',
    'aria-expanded': 'true',
    'aria-controls': `${uid}-list`,
  });
  const clearButton = make('button', 'cmdp-clear', { type: 'button' });
  clearButton.innerHTML = X_SVG;
  clearButton.hidden = true;
  const closeButton = make('button', 'cmdp-close', { type: 'button' });
  closeButton.innerHTML = X_SVG;
  header.append(searchIcon, input, clearButton, closeButton);

  const cats = make('div', 'cmdp-cats', { role: 'tablist' });
  const pills = CATEGORIES.map(({ id }) => {
    const button = make('button', 'cmdp-cat', { type: 'button', role: 'tab', 'data-cat': id, 'aria-controls': `${uid}-list` });
    const label = make('span', 'cmdp-cat-label');
    const count = make('span', 'cmdp-cat-count');
    button.append(label, ' ', count);
    cats.append(button);
    return { id, button, label, count };
  });

  const list = make('div', 'cmdp-list', { id: `${uid}-list`, role: 'listbox' });
  const empty = make('div', 'cmdp-empty', { role: 'status' });
  empty.hidden = true;

  const footer = make('div', 'cmdp-footer');
  const hint = make('span', 'cmdp-hint');
  // A ratio reads from left to right in Hebrew too.
  const count = make('span', 'cmdp-count', { dir: 'ltr', role: 'status' });
  footer.append(hint, count);

  panel.append(header, cats, list, empty, footer);
  backdrop.append(panel);
  document.body.append(backdrop);

  // --- Rendering ---

  const setActive = (next: number, scroll = true): void => {
    list.children[active]?.setAttribute('aria-selected', 'false');
    active = next;
    const row = list.children[active];
    if (!row) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    row.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', row.id);
    if (scroll) scrollIntoContainer(row, list, { block: 'nearest', pad: 4 });
  };

  const makeRow = (item: SearchItem, idx: number): HTMLElement => {
    const hebrew = baseLang(lang) === 'he';
    const row = make('button', 'cmdp-item', {
      type: 'button',
      role: 'option',
      id: `${uid}-item-${idx}`,
      tabindex: '-1',
      'aria-selected': 'false',
      'data-idx': String(idx),
    });
    const icon = make('span', 'cmdp-item-icon', { 'aria-hidden': 'true' });
    icon.innerHTML = CATEGORY_SVG[item.category];
    const body = make('span', 'cmdp-item-body');
    const title = make('span', 'cmdp-item-title');
    title.textContent = hebrew ? item.titleHe : item.titleEn;
    const sub = make('span', 'cmdp-item-sub');
    sub.textContent = hebrew ? item.subtitleHe : item.subtitleEn;
    body.append(title, sub);
    const badge = make('span', 'cmdp-item-badge');
    badge.textContent = word(lang, LABEL_OF[item.category]);
    row.append(icon, body, badge);
    return row;
  };

  const renderWords = (): void => {
    const dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    panel.dir = dir;
    panel.lang = lang;
    const name = word(lang, 'searchOpen');
    backdrop.setAttribute('aria-label', name);
    list.setAttribute('aria-label', name);
    cats.setAttribute('aria-label', name);
    input.setAttribute('aria-label', name);
    input.placeholder = word(lang, 'searchPlaceholder');
    for (const [button, key] of [[clearButton, 'searchClear'], [closeButton, 'close']] as const) {
      button.setAttribute('aria-label', word(lang, key));
      button.title = word(lang, key);
    }
    for (const pill of pills) pill.label.textContent = word(lang, LABEL_OF[pill.id]);
    hint.textContent = word(lang, 'searchShortcutHint');
  };

  const renderResults = (): void => {
    if (index && itemsLang !== lang) {
      items = localizeItems(index, lang);
      // Until the language pack arrives the English titles stand in for it.
      itemsLang = isLocalePackLoaded(lang) ? lang : null;
    }
    const matches = searchCatalog(items, input.value, 'all', Infinity);
    const inCategory = category === 'all' ? matches : matches.filter((item) => item.category === category);
    results = category === 'all' ? searchCatalog(items, input.value, 'all', LIMIT_ALL) : inCategory;

    for (const pill of pills) {
      const selected = pill.id === category;
      pill.button.setAttribute('aria-selected', String(selected));
      pill.button.tabIndex = selected ? 0 : -1;
      const total = pill.id === 'all' ? matches.length : matches.filter((item) => item.category === pill.id).length;
      pill.count.textContent = index ? String(total) : '';
    }

    active = -1;
    list.replaceChildren(...results.map(makeRow));
    list.scrollTop = 0;
    list.hidden = results.length === 0;
    list.setAttribute('aria-busy', String(!index && !failed));
    empty.hidden = results.length > 0;
    empty.textContent = results.length > 0 ? ''
      : word(lang, index ? 'searchNoResults' : failed ? 'searchLoadError' : 'searchLoading');
    count.textContent = !index ? ''
      : results.length < inCategory.length ? `${results.length} / ${inCategory.length}` : String(inCategory.length);
    clearButton.hidden = input.value === '';
    setActive(results.length > 0 ? 0 : -1, false);
  };

  const render = (): void => {
    renderWords();
    renderResults();
  };

  // --- Loading ---

  const load = async (): Promise<void> => {
    if (index) return;
    failed = false;
    try {
      index = await buildSearchIndex();
    } catch (error) {
      console.error('The search index did not load', error);
      failed = true;
    }
    if (opened) renderResults();
  };

  const loadLocale = async (): Promise<void> => {
    if (isLocalePackLoaded(lang)) return;
    try {
      await ensureLocalePack(lang);
    } catch {
      return; // English stands in.
    }
    if (opened) render();
  };

  // --- Opening and closing ---

  const setCategory = (next: SearchCategory): void => {
    category = next;
    renderResults();
    scrollIntoContainer(pills.find((pill) => pill.id === next)?.button, cats, { block: 'none', inline: 'nearest', pad: 8 });
  };

  const focusInput = (): void => {
    input.focus({ preventScroll: true });
    input.select();
  };

  const open = (initialCategory?: SearchCategory): void => {
    if (signal.aborted) return;
    if (opened) {
      if (initialCategory) setCategory(initialCategory);
      focusInput();
      return;
    }
    const focused = document.activeElement;
    returnFocus = focused instanceof HTMLElement && focused !== document.body ? focused : null;
    lang = host.getLang();
    category = initialCategory ?? 'all';
    opened = true;
    backdrop.hidden = false;
    backdrop.inert = false;
    const loaded = load();
    render();
    focusInput();
    host.onOpenChange?.(true);
    void loaded;
    void loadLocale();
  };

  const close = (): void => {
    if (!opened) return;
    opened = false;
    backdrop.hidden = true;
    backdrop.inert = true;
    host.onOpenChange?.(false);
    const back = returnFocus;
    returnFocus = null;
    if (back?.isConnected && !back.closest('[hidden], [inert]') && back.getClientRects().length > 0) {
      back.focus({ preventScroll: true });
    } else if (document.activeElement instanceof HTMLElement && backdrop.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  };

  const choose = (idx: number): void => {
    const item = results[idx];
    if (!item) return;
    // Close first, so that what opens next can take the focus.
    close();
    host.onSelect(item.action);
  };

  // --- Input ---

  const trapTab = (event: KeyboardEvent): void => {
    const stops = [...panel.querySelectorAll<HTMLElement>('input, button')]
      .filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
    const focused = document.activeElement;
    const at = stops.findIndex((el) => el === focused);
    const edge = event.shiftKey ? 0 : stops.length - 1;
    if (at !== -1 && at !== edge) return;
    event.preventDefault();
    stops.at(event.shiftKey ? -1 : 0)?.focus({ preventScroll: true });
  };

  const movePill = (event: KeyboardEvent): void => {
    const at = pills.findIndex((pill) => pill.id === category);
    const forward = (event.key === 'ArrowRight') === (panel.dir === 'ltr');
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? pills.length - 1
      : (at + (forward ? 1 : -1) + pills.length) % pills.length;
    setCategory(pills[next]!.id);
    pills[next]!.button.focus({ preventScroll: true });
  };

  // While the palette is open it holds the keyboard: the film, the walker, the HUD and its shortcuts stay out.
  window.addEventListener('keydown', (event) => {
    if (!opened) return;
    event.stopPropagation();
    // Keys of an input method that is still composing a word belong to it.
    if (event.isComposing) return;
    const target = event.target instanceof Element ? event.target : null;

    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) close();
    } else if (event.key === 'Tab') {
      trapTab(event);
    } else if ((event.code === 'KeyK' || event.key.toLowerCase() === 'k') && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      // The shortcut that opens the palette also closes it. If it was already handled, this is the press that opened it.
      if (!event.defaultPrevented && !event.repeat) close();
      event.preventDefault();
    } else if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) setActive((active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else if (event.key === 'Enter') {
      // The clear, close and category buttons keep their own Enter.
      if (target && panel.contains(target) && target.closest('button:not(.cmdp-item)')) return;
      event.preventDefault();
      // A held Enter that pressed the search button must not also choose the first result.
      if (!event.repeat) choose(active);
    } else if (target?.closest('.cmdp-cat') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      movePill(event);
    }
  }, { signal, capture: true });

  input.addEventListener('input', renderResults, { signal });

  // A press on a result leaves the focus, and the keyboard of a phone, in the field.
  list.addEventListener('mousedown', (event) => {
    if ((event.target as Element).closest('.cmdp-item')) event.preventDefault();
  }, { signal });

  // `pointermove` and not `pointerover`: scrolling with the arrows must not let a resting pointer take the highlight.
  list.addEventListener('pointermove', (event) => {
    const row = (event.target as Element).closest<HTMLElement>('.cmdp-item');
    if (row && Number(row.dataset.idx) !== active) setActive(Number(row.dataset.idx), false);
  }, { signal });

  backdrop.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target === backdrop) {
      close();
      return;
    }
    const button = target.closest<HTMLButtonElement>('button');
    if (!button) return;
    if (button === closeButton) close();
    else if (button === clearButton) {
      input.value = '';
      renderResults();
      focusInput();
    } else if (button.dataset.cat) setCategory(button.dataset.cat as SearchCategory);
    else if (button.dataset.idx) choose(Number(button.dataset.idx));
  }, { signal });

  return {
    open,
    close,
    toggle: () => (opened ? close() : open()),
    isOpen: () => opened,
    setLang: (next) => {
      if (next === lang) return;
      lang = next;
      if (!opened) return;
      render();
      void loadLocale();
    },
    dispose: () => {
      close();
      listeners.abort();
      backdrop.remove();
    },
  };
}
