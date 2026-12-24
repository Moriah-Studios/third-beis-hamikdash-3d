/**
 * Museum-grade 7-Era Transition Screen controller (`.era-veil`).
 *
 * Renders a reverent obsidian-and-gold Sanctuary transition card with:
 * - Chronological 7-era timeline strip (auto-mirrored in RTL for Hebrew & Yiddish)
 * - Departure -> destination node emphasis & directional progress rule
 * - Hebrew Sanctuary heading, localized title (deduplicated when identical),
 *   compact historical period pill, 1-line subtitle, and primary Torah citation
 * - 3-stage determinate progress bar (scaleX on compositor) + 6-language stage copy
 * - Anti-flicker minimum visible hold (~260 ms) + smooth 220 ms crossfade-out
 * - Monotonic token cancellation so rapid multi-era switches never hang or leak timers
 * - One language at a time: a locale pack that is still loading never mixes its words with the English fallback
 */
import { TEMPLE_ERA_IDS } from '../data/eraLayout';
import type { TempleEraId, TempleEraSpec } from '../data/eras';
import { baseLang, isLocalePackLoaded, isRtlLang, localizeEraName, localizeEraSubtitle, type Lang } from '../data/i18n';

export type EraTransitionStage = 'loading' | 'building' | 'entering';

export interface EraTransitionLocale {
  readonly srPrefix: string;
  readonly stages: Readonly<Record<EraTransitionStage, string>>;
  readonly shortNames: Readonly<Record<TempleEraId, string>>;
  readonly periodPills: Readonly<Record<TempleEraId, string>>;
}

export const ERA_TRANSITION_LOCALES: Readonly<Record<Lang, EraTransitionLocale>> = {
  en: {
    srPrefix: 'Transitioning to',
    stages: {
      loading: 'Preparing Sanctuary modules…',
      building: 'Constructing architecture, vessels & terrain…',
      entering: 'Illuminating & entering the Sanctuary…',
    },
    shortNames: {
      mishkan: 'Mishkan',
      shiloh: 'Shiloh',
      givon: 'Givon',
      bayis_rishon: 'First',
      bayis_sheni_ezra: 'Ezra',
      bayis_sheni: 'Herod',
      bayis_shlishi: 'Third',
    },
    periodPills: {
      mishkan: '1 Nissan 2449 · Wilderness',
      shiloh: '369 years · Stone & Curtains',
      givon: '44 years · Hills of Binyamin',
      bayis_rishon: '410 years · First Temple',
      bayis_sheni_ezra: 'Return from Bavel · Pre-Herod',
      bayis_sheni: '420 years · Second Temple',
      bayis_shlishi: 'Prophetic Vision · Yechezkel 40–48',
    },
  },
  he: {
    srPrefix: 'עובר אל',
    stages: {
      loading: 'טוען את רכיבי המקדש…',
      building: 'בונה את האדריכלות, הכלים והשטח…',
      entering: 'מאיר את המקדש ונכנס פנימה…',
    },
    shortNames: {
      mishkan: 'משכן',
      shiloh: 'שילה',
      givon: 'גבעון',
      bayis_rishon: 'ראשון',
      bayis_sheni_ezra: 'עזרא',
      bayis_sheni: 'הורדוס',
      bayis_shlishi: 'שלישי',
    },
    periodPills: {
      mishkan: 'א׳ בניסן 2449 · המדבר',
      shiloh: '369 שנה · בית אבנים ויריעות',
      givon: '44 שנה · הרי בנימין',
      bayis_rishon: '410 שנה · בית המקדש הראשון',
      bayis_sheni_ezra: 'שיבת ציון · קודם בנין הורדוס',
      bayis_sheni: '420 שנה · בית המקדש השני',
      bayis_shlishi: 'חזון נבואי · יחזקאל מ׳–מ״ח',
    },
  },
  yi: {
    srPrefix: 'גייט אַריבער צו',
    stages: {
      loading: 'לאָדט די מקדש־מאָדולן…',
      building: 'בויט די אַרכיטעקטור, כלים און געגנט…',
      entering: 'באַלייכט דעם מקדש און גייט אַריין…',
    },
    shortNames: {
      mishkan: 'משכן',
      shiloh: 'שילה',
      givon: 'גבעון',
      bayis_rishon: 'ראשון',
      bayis_sheni_ezra: 'עזרא',
      bayis_sheni: 'הורדוס',
      bayis_shlishi: 'שלישי',
    },
    periodPills: {
      mishkan: 'א׳ ניסן 2449 · מדבר',
      shiloh: '369 יאָר · בית אבנים און יריעות',
      givon: '44 יאָר · בערג פון בנימין',
      bayis_rishon: '410 יאָר · ערשטער בית המקדש',
      bayis_sheni_ezra: 'שיבת ציון · פאַר בנין הורדוס',
      bayis_sheni: '420 יאָר · צווייטער בית המקדש',
      bayis_shlishi: 'נבואה־חזון · יחזקאל מ׳–מ״ח',
    },
  },
  fr: {
    srPrefix: 'Passage vers',
    stages: {
      loading: 'Chargement des modules du Sanctuaire…',
      building: 'Construction de l’architecture, des ustensiles et du terrain…',
      entering: 'Mise en lumière et entrée dans le Sanctuaire…',
    },
    shortNames: {
      mishkan: 'Michkan',
      shiloh: 'Chilo',
      givon: 'Guivon',
      bayis_rishon: '1er',
      bayis_sheni_ezra: 'Ezra',
      bayis_sheni: 'Hérode',
      bayis_shlishi: '3e',
    },
    periodPills: {
      mishkan: '1er Nissan 2449 · Désert',
      shiloh: '369 ans · Pierre et tentures',
      givon: '44 ans · Collines de Binyamin',
      bayis_rishon: '410 ans · Premier Temple',
      bayis_sheni_ezra: 'Retour de Babylone · Avant Hérode',
      bayis_sheni: '420 ans · Second Temple',
      bayis_shlishi: 'Vision prophétique · Ézéchiel 40–48',
    },
  },
  ru: {
    srPrefix: 'Переход к:',
    stages: {
      loading: 'Загрузка модулей Святилища…',
      building: 'Построение архитектуры, утвари и рельефа…',
      entering: 'Освещение и вход в Святилище…',
    },
    shortNames: {
      mishkan: 'Мишкан',
      shiloh: 'Шило',
      givon: 'Гивон',
      bayis_rishon: '1-й',
      bayis_sheni_ezra: 'Эзра',
      bayis_sheni: 'Ирод',
      bayis_shlishi: '3-й',
    },
    periodPills: {
      mishkan: '1 нисана 2449 · Пустыня',
      shiloh: '369 лет · Камень и пологи',
      givon: '44 года · Холмы Биньямина',
      bayis_rishon: '410 лет · Первый Храм',
      bayis_sheni_ezra: 'Возвращение из Вавилона · до Ирода',
      bayis_sheni: '420 лет · Второй Храм',
      bayis_shlishi: 'Пророческое видение · Йехезкель 40–48',
    },
  },
  es: {
    srPrefix: 'Cambiando a',
    stages: {
      loading: 'Cargando módulos del Santuario…',
      building: 'Construyendo arquitectura, utensilios y terreno…',
      entering: 'Iluminando y entrando al Santuario…',
    },
    shortNames: {
      mishkan: 'Mishkán',
      shiloh: 'Shiló',
      givon: 'Guivón',
      bayis_rishon: '1.º',
      bayis_sheni_ezra: 'Ezra',
      bayis_sheni: 'Herodes',
      bayis_shlishi: '3.º',
    },
    periodPills: {
      mishkan: '1 de Nisán 2449 · Desierto',
      shiloh: '369 años · Piedra y cortinas',
      givon: '44 años · Colinas de Biniamín',
      bayis_rishon: '410 años · Primer Templo',
      bayis_sheni_ezra: 'Retorno de Bavel · Pre-Herodes',
      bayis_sheni: '420 años · Segundo Templo',
      bayis_shlishi: 'Visión profética · Yejezkel 40–48',
    },
  },
};

export const STAGE_PROGRESS: Readonly<Record<EraTransitionStage, number>> = {
  loading: 0.22,
  building: 0.62,
  entering: 0.94,
};

export const ERA_VEIL_MIN_VISIBLE_MS = 260;
export const ERA_VEIL_FADE_OUT_MS = 220;

export interface EraTransitionShowOptions {
  readonly fromEra: TempleEraId;
  readonly toEra: TempleEraId;
  readonly lang: Lang;
  /** The last language whose pack arrived. The veil opens in it while the pack of `lang` is still loading. */
  readonly fallbackLang?: Lang;
  readonly stage?: EraTransitionStage;
  readonly immediate?: boolean;
  readonly delayMs?: number;
}

export interface EraTransitionVeilOptions {
  readonly container: HTMLElement;
  readonly statusEl: HTMLElement;
  readonly eraMap: Readonly<Record<TempleEraId, TempleEraSpec>>;
  readonly canShow?: () => boolean;
  readonly minVisibleMs?: number;
  readonly fadeOutMs?: number;
  readonly now?: () => number;
}

export interface EraTransitionVeilController {
  show(opts: EraTransitionShowOptions): number;
  setStage(stage: EraTransitionStage, token?: number, progressOverride?: number): void;
  hide(token?: number, options?: { readonly immediate?: boolean }): void;
  /** Redraw in `lang`. Without its pack the veil keeps its present language, so call this again when the pack has loaded. */
  setLanguage(lang: Lang): void;
  /** The HUD wrote itself anew, for example in another language. Cover its new nodes while the veil is up. */
  refreshObscured(): void;
  isVisible(): boolean;
  isActive(): boolean;
  getToken(): number;
  dispose(): void;
}

/** The language to draw in: `lang` when its words are here, else the last complete one, else the built-in base language. */
export function readyVeilLang(lang: Lang, fallback: Lang): Lang {
  if (isLocalePackLoaded(lang)) return lang;
  return isLocalePackLoaded(fallback) ? fallback : baseLang(lang);
}

/** Format a compact primary Torah citation (`work ref`) from `TEMPLE_ERA_MAP`. */
export function primaryEraCitation(spec: TempleEraSpec, lang: Lang): string {
  const first = spec[baseLang(lang)].citations[0];
  return first ? `${first.work} ${first.ref}` : '';
}

/** Whether to show a separate localized title beneath the primary Hebrew Sanctuary heading. */
export function distinctLocalizedEraTitle(spec: TempleEraSpec, lang: Lang): string | null {
  if (lang === 'he') return null;
  const localized = localizeEraName(lang, spec).trim();
  if (!localized || localized === spec.he.name.trim()) return null;
  return localized;
}

export function createEraTransitionVeil(options: EraTransitionVeilOptions): EraTransitionVeilController {
  const {
    container,
    statusEl,
    eraMap,
    canShow = () => true,
    minVisibleMs = ERA_VEIL_MIN_VISIBLE_MS,
    fadeOutMs = ERA_VEIL_FADE_OUT_MS,
    now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  } = options;

  let rootEl: HTMLDivElement | null = null;
  let railSpanEl: HTMLSpanElement | null = null;
  let nodeEls: readonly { readonly id: TempleEraId; readonly item: HTMLDivElement; readonly label: HTMLSpanElement }[] = [];
  let heTitleEl: HTMLParagraphElement | null = null;
  let localizedTitleEl: HTMLParagraphElement | null = null;
  let periodEl: HTMLParagraphElement | null = null;
  let subtitleEl: HTMLParagraphElement | null = null;
  let citationEl: HTMLParagraphElement | null = null;
  let barFillEl: HTMLSpanElement | null = null;
  let stageLabelEl: HTMLParagraphElement | null = null;

  let token = 0;
  let active = false;
  let shownAt = 0;
  let delayTimer: number | undefined;
  let holdTimer: number | undefined;
  let fadeTimer: number | undefined;

  let currentFrom: TempleEraId = 'bayis_shlishi';
  let currentTo: TempleEraId = 'bayis_shlishi';
  let currentLang: Lang = 'en';
  /** What the page asked for. It differs from `currentLang` only while that pack is loading. */
  let wantedLang: Lang = 'en';
  let currentStage: EraTransitionStage = 'loading';
  let currentProgress = STAGE_PROGRESS.loading;
  const inertedEls = new Set<HTMLElement>();
  let savedFocus: HTMLElement | null = null;
  /** The keyboard put the focus there, so it must not fall back to the page when that control is gone. */
  let savedByKeyboard = false;

  const isModalLayer = (el: HTMLElement): boolean => {
    const role = el.getAttribute('role');
    if (role === 'dialog' || el.getAttribute('aria-modal') === 'true') return true;
    const cl = el.classList;
    if (
      cl.contains('fb-modal')
      || cl.contains('apps-modal')
      || cl.contains('acct-backdrop')
      || cl.contains('passport-modal')
      || cl.contains('cmdp-backdrop')
    ) {
      return true;
    }
    if (!cl.contains('hud') && typeof el.querySelector === 'function') {
      return Boolean(el.querySelector('[role="dialog"][aria-modal="true"]'));
    }
    return false;
  };

  const collectObscuredTargets = (): HTMLElement[] => {
    const targets: HTMLElement[] = [];
    const topChildren = Array.from(container.children ?? []) as HTMLElement[];
    for (const child of topChildren) {
      if (child === rootEl || child === statusEl) continue;
      if (child.classList.contains('hud')) {
        const hudChildren = Array.from(child.children ?? []) as HTMLElement[];
        for (const hudChild of hudChildren) {
          if (!isModalLayer(hudChild)) targets.push(hudChild);
        }
      } else if (!isModalLayer(child)) {
        targets.push(child);
      }
    }
    return targets;
  };

  const applyObscuredInert = (): void => {
    const doc = container.ownerDocument as Document & { activeElement?: Element | null };
    const activeEl = (doc?.activeElement ?? null) as HTMLElement | null;
    // A HUD that was written anew left its old nodes behind.
    for (const el of inertedEls) {
      if (el.isConnected === false) inertedEls.delete(el);
    }
    for (const el of collectObscuredTargets()) {
      if (el.inert) continue;
      if (
        (!savedFocus || savedFocus.isConnected === false)
        && activeEl
        && (activeEl === el || (typeof el.contains === 'function' && el.contains(activeEl)))
      ) {
        savedFocus = activeEl;
        savedByKeyboard = typeof activeEl.matches === 'function' && activeEl.matches(':focus-visible');
      }
      el.inert = true;
      inertedEls.add(el);
    }
    if (savedFocus && doc?.activeElement === savedFocus && typeof savedFocus.blur === 'function') {
      savedFocus.blur();
    }
  };

  const isElementStillFocusable = (el: HTMLElement): boolean => {
    if (el.isConnected === false) return false;
    let cur: HTMLElement | null = el;
    while (cur) {
      if (cur.hidden || cur.inert) return false;
      cur = cur.parentElement ?? null;
    }
    return true;
  };

  /** On a phone the HUD closes its drawer as soon as an era is chosen there. A closed drawer stays inert. */
  const isClosedDrawer = (el: HTMLElement): boolean =>
    el.classList.contains('hud-drawer') && !(el.parentElement?.classList.contains('has-drawer') ?? false);

  /** The control that opened the veil, or its successor in a HUD that was written anew. */
  const focusTarget = (saved: HTMLElement, byKeyboard: boolean): HTMLElement | null => {
    if (isElementStillFocusable(saved)) return saved;
    if (typeof container.querySelector !== 'function') return null;
    const ref = saved.dataset.ref;
    const successor = ref && saved.isConnected === false ? container.querySelector<HTMLElement>(`[data-ref="${ref}"]`) : null;
    if (successor && isElementStillFocusable(successor)) return successor;
    const trigger = byKeyboard ? container.querySelector<HTMLElement>('.hud-brand-trigger') : null;
    return trigger && isElementStillFocusable(trigger) ? trigger : null;
  };

  const releaseObscuredInert = (): void => {
    for (const el of inertedEls) {
      if (!isClosedDrawer(el)) el.inert = false;
    }
    inertedEls.clear();
    if (!savedFocus) return;
    const toRestore = focusTarget(savedFocus, savedByKeyboard);
    savedFocus = null;
    savedByKeyboard = false;
    const doc = container.ownerDocument as Document & {
      activeElement?: Element | null;
      body?: Element | null;
      documentElement?: Element | null;
    };
    const activeEl = doc?.activeElement ?? null;
    const nothingFocused = !activeEl || activeEl === doc?.body || activeEl === doc?.documentElement;
    if (nothingFocused && toRestore && typeof toRestore.focus === 'function') {
      toRestore.focus({ preventScroll: true });
    }
  };

  const clearTimers = (): void => {
    if (delayTimer !== undefined) {
      window.clearTimeout(delayTimer);
      delayTimer = undefined;
    }
    if (holdTimer !== undefined) {
      window.clearTimeout(holdTimer);
      holdTimer = undefined;
    }
    if (fadeTimer !== undefined) {
      window.clearTimeout(fadeTimer);
      fadeTimer = undefined;
    }
  };

  const prefersReducedMotion = (): boolean =>
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ensureDom = (): HTMLDivElement => {
    if (rootEl) return rootEl;
    const doc = container.ownerDocument;
    const root = doc.createElement('div');
    root.id = 'era-veil';
    root.className = 'era-veil';
    root.setAttribute('aria-hidden', 'true');
    root.hidden = true;

    const card = doc.createElement('div');
    card.className = 'era-veil-card';

    // 7-era chronological timeline strip
    const timeline = doc.createElement('div');
    timeline.className = 'era-veil-timeline';
    timeline.setAttribute('aria-hidden', 'true');

    const rail = doc.createElement('div');
    rail.className = 'era-veil-rail';
    const railSpan = doc.createElement('span');
    railSpan.className = 'era-veil-rail-span';
    rail.appendChild(railSpan);
    timeline.appendChild(rail);

    const builtNodes: { id: TempleEraId; item: HTMLDivElement; label: HTMLSpanElement }[] = [];
    for (const id of TEMPLE_ERA_IDS) {
      const item = doc.createElement('div');
      item.className = 'era-veil-node';
      item.dataset.era = id;
      item.dataset.state = 'idle';
      const dot = doc.createElement('span');
      dot.className = 'era-veil-dot';
      const label = doc.createElement('span');
      label.className = 'era-veil-node-label';
      item.append(dot, label);
      timeline.appendChild(item);
      builtNodes.push({ id, item, label });
    }

    const divider = doc.createElement('div');
    divider.className = 'era-veil-divider';
    divider.setAttribute('aria-hidden', 'true');

    const heTitle = doc.createElement('p');
    heTitle.className = 'era-veil-he';
    heTitle.lang = 'he';
    heTitle.dir = 'rtl';

    const localizedTitle = doc.createElement('p');
    localizedTitle.className = 'era-veil-title';

    const period = doc.createElement('p');
    period.className = 'era-veil-period';

    const subtitle = doc.createElement('p');
    subtitle.className = 'era-veil-subtitle';

    const citation = doc.createElement('p');
    citation.className = 'era-veil-citation';

    const progressWrap = doc.createElement('div');
    progressWrap.className = 'era-veil-progress-wrap';

    const bar = doc.createElement('div');
    bar.className = 'era-veil-bar';
    bar.setAttribute('aria-hidden', 'true');
    const barFill = doc.createElement('span');
    barFill.className = 'era-veil-bar-fill';
    bar.appendChild(barFill);

    const stageLabel = doc.createElement('p');
    stageLabel.className = 'era-veil-stage';

    progressWrap.append(bar, stageLabel);
    card.append(timeline, divider, heTitle, localizedTitle, period, subtitle, citation, progressWrap);
    root.appendChild(card);
    container.appendChild(root);

    rootEl = root;
    railSpanEl = railSpan;
    nodeEls = builtNodes;
    heTitleEl = heTitle;
    localizedTitleEl = localizedTitle;
    periodEl = period;
    subtitleEl = subtitle;
    citationEl = citation;
    barFillEl = barFill;
    stageLabelEl = stageLabel;
    return root;
  };

  const applyProgress = (progress: number): void => {
    const clamped = Math.max(0.06, Math.min(1, progress));
    currentProgress = clamped;
    if (barFillEl) {
      barFillEl.style.transform = `scaleX(${clamped.toFixed(3)})`;
    }
    if (railSpanEl) {
      const fromIdx = TEMPLE_ERA_IDS.indexOf(currentFrom);
      const toIdx = TEMPLE_ERA_IDS.indexOf(currentTo);
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) {
        railSpanEl.style.opacity = '0';
        railSpanEl.style.width = '0%';
      } else {
        const spanScale = prefersReducedMotion() ? 1 : Math.max(0.18, clamped);
        railSpanEl.style.opacity = '1';
        railSpanEl.style.transform = `scaleX(${spanScale.toFixed(3)})`;
      }
    }
  };

  const renderContent = (): void => {
    if (!rootEl) return;
    const spec = eraMap[currentTo];
    if (!spec) return;
    const loc = ERA_TRANSITION_LOCALES[currentLang];
    const dir = isRtlLang(currentLang) ? 'rtl' : 'ltr';
    rootEl.lang = currentLang;
    rootEl.dir = dir;
    rootEl.dataset.fromEra = currentFrom;
    rootEl.dataset.toEra = currentTo;
    rootEl.dataset.stage = currentStage;

    const fromIdx = TEMPLE_ERA_IDS.indexOf(currentFrom);
    const toIdx = TEMPLE_ERA_IDS.indexOf(currentTo);
    const minIdx = Math.min(fromIdx, toIdx);
    const maxIdx = Math.max(fromIdx, toIdx);

    for (let i = 0; i < nodeEls.length; i++) {
      const node = nodeEls[i]!;
      node.label.textContent = loc.shortNames[node.id];
      if (i === toIdx) node.item.dataset.state = 'to';
      else if (i === fromIdx && fromIdx !== toIdx) node.item.dataset.state = 'from';
      else if (fromIdx !== toIdx && i > minIdx && i < maxIdx) node.item.dataset.state = 'between';
      else node.item.dataset.state = 'idle';
    }

    if (railSpanEl) {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) {
        railSpanEl.style.insetInlineStart = '0%';
        railSpanEl.style.width = '0%';
        railSpanEl.style.opacity = '0';
        railSpanEl.dataset.travel = 'none';
      } else {
        const startPct = (minIdx / (TEMPLE_ERA_IDS.length - 1)) * 100;
        const widthPct = ((maxIdx - minIdx) / (TEMPLE_ERA_IDS.length - 1)) * 100;
        railSpanEl.style.insetInlineStart = `${startPct.toFixed(4)}%`;
        railSpanEl.style.width = `${widthPct.toFixed(4)}%`;
        railSpanEl.dataset.travel = toIdx > fromIdx ? 'forward' : 'backward';
      }
    }

    if (heTitleEl) heTitleEl.textContent = spec.he.name;

    if (localizedTitleEl) {
      const distinctTitle = distinctLocalizedEraTitle(spec, currentLang);
      if (distinctTitle) {
        localizedTitleEl.textContent = distinctTitle;
        localizedTitleEl.hidden = false;
      } else {
        localizedTitleEl.textContent = '';
        localizedTitleEl.hidden = true;
      }
    }

    if (periodEl) {
      periodEl.textContent = loc.periodPills[currentTo];
    }

    if (subtitleEl) {
      subtitleEl.textContent = localizeEraSubtitle(currentLang, spec);
    }

    if (citationEl) {
      const cit = primaryEraCitation(spec, currentLang);
      citationEl.lang = baseLang(currentLang) === 'he' ? 'he' : 'en';
      citationEl.dir = baseLang(currentLang) === 'he' ? 'rtl' : 'ltr';
      citationEl.textContent = cit;
      citationEl.hidden = !cit;
    }

    if (stageLabelEl) {
      stageLabelEl.textContent = loc.stages[currentStage];
    }

    applyProgress(currentProgress);
  };

  const announceStatus = (): void => {
    const spec = eraMap[currentTo];
    if (!spec) return;
    const loc = ERA_TRANSITION_LOCALES[currentLang];
    const name = localizeEraName(currentLang, spec);
    const nextDir = isRtlLang(currentLang) ? 'rtl' : 'ltr';
    const nextText = `${loc.srPrefix} ${name}…`;
    if (statusEl.textContent !== nextText || statusEl.lang !== currentLang || statusEl.dir !== nextDir) {
      statusEl.lang = currentLang;
      statusEl.dir = nextDir;
      statusEl.textContent = nextText;
    }
  };

  const finishHide = (): void => {
    clearTimers();
    active = false;
    shownAt = 0;
    if (rootEl) {
      rootEl.classList.remove('is-visible', 'is-leaving');
      rootEl.hidden = true;
    }
    statusEl.textContent = '';
    releaseObscuredInert();
  };

  const beginFadeOut = (expectedToken: number): void => {
    if (expectedToken !== token) return;
    if (!rootEl || rootEl.hidden) {
      finishHide();
      return;
    }
    applyProgress(1);
    active = false;
    releaseObscuredInert();
    const fadeDuration = prefersReducedMotion() ? 0 : fadeOutMs;
    if (fadeDuration <= 0) {
      finishHide();
      return;
    }
    rootEl.classList.add('is-leaving');
    rootEl.classList.remove('is-visible');
    fadeTimer = window.setTimeout(() => {
      if (expectedToken !== token) return;
      finishHide();
    }, fadeDuration);
  };

  const show = (opts: EraTransitionShowOptions): number => {
    const myToken = ++token;
    clearTimers();
    if (!canShow()) {
      finishHide();
      return myToken;
    }
    const stage = opts.stage ?? 'loading';
    const alreadyVisible = Boolean(rootEl && !rootEl.hidden && !rootEl.classList.contains('is-leaving'));
    currentFrom = opts.fromEra;
    currentTo = opts.toEra;
    wantedLang = opts.lang;
    currentLang = readyVeilLang(wantedLang, opts.fallbackLang ?? currentLang);
    currentStage = stage;
    currentProgress = STAGE_PROGRESS[stage];

    const reveal = (): void => {
      if (myToken !== token || !canShow()) return;
      const root = ensureDom();
      active = true;
      root.classList.remove('is-leaving');
      // A delayed veil may find that the pack arrived in the meantime.
      currentLang = readyVeilLang(wantedLang, currentLang);
      renderContent();
      applyObscuredInert();
      announceStatus();
      if (root.hidden) {
        root.hidden = false;
        // Flush layout once so opacity transitions cleanly from 0 -> 1.
        void root.offsetWidth;
        shownAt = now();
      } else if (!alreadyVisible || shownAt === 0) {
        shownAt = now();
      }
      root.classList.add('is-visible');
    };

    if (opts.immediate !== false || alreadyVisible) {
      reveal();
    } else {
      active = true;
      delayTimer = window.setTimeout(reveal, opts.delayMs ?? 140);
    }
    return myToken;
  };

  const setStage = (stage: EraTransitionStage, expectedToken?: number, progressOverride?: number): void => {
    if (expectedToken !== undefined && expectedToken !== token) return;
    currentStage = stage;
    const targetProgress = progressOverride ?? STAGE_PROGRESS[stage];
    // Never move the progress bar backwards within the same transition.
    currentProgress = Math.max(currentProgress, targetProgress);
    if (!rootEl || rootEl.hidden) return;
    rootEl.dataset.stage = stage;
    if (stageLabelEl) {
      stageLabelEl.textContent = ERA_TRANSITION_LOCALES[currentLang].stages[stage];
    }
    applyProgress(currentProgress);
  };

  const hide = (expectedToken?: number, hideOpts?: { readonly immediate?: boolean }): void => {
    if (expectedToken !== undefined && expectedToken !== token) return;
    const activeToken = expectedToken ?? token;
    clearTimers();
    if (!rootEl || rootEl.hidden) {
      if (hideOpts?.immediate) token += 1;
      finishHide();
      return;
    }
    if (hideOpts?.immediate) {
      // Advance monotonic token so any late setStage/hide from the canceled transition is ignored.
      token += 1;
      finishHide();
      return;
    }
    applyProgress(1);
    const elapsed = shownAt > 0 ? Math.max(0, now() - shownAt) : minVisibleMs;
    const remainingHold = Math.max(0, minVisibleMs - elapsed);
    if (remainingHold > 0) {
      holdTimer = window.setTimeout(() => beginFadeOut(activeToken), remainingHold);
    } else {
      beginFadeOut(activeToken);
    }
  };

  const refreshObscured = (): void => {
    if (active && rootEl && !rootEl.hidden) applyObscuredInert();
  };

  const setLanguage = (lang: Lang): void => {
    wantedLang = lang;
    if (!isLocalePackLoaded(lang)) return;
    currentLang = lang;
    if (!rootEl || rootEl.hidden) return;
    renderContent();
    refreshObscured();
    announceStatus();
  };

  const isVisible = (): boolean => Boolean(rootEl && !rootEl.hidden);
  const isActive = (): boolean => active;
  const getToken = (): number => token;

  const dispose = (): void => {
    token++;
    finishHide();
    rootEl?.remove();
    rootEl = null;
    railSpanEl = null;
    nodeEls = [];
    heTitleEl = null;
    localizedTitleEl = null;
    periodEl = null;
    subtitleEl = null;
    citationEl = null;
    barFillEl = null;
    stageLabelEl = null;
  };

  return {
    show,
    setStage,
    hide,
    setLanguage,
    refreshObscured,
    isVisible,
    isActive,
    getToken,
    dispose,
  };
}
