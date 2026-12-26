/**
 * Floating 3D Keilim Inspector Studio HUD Overlay.
 *
 * Lazy-loaded alongside `src/builders/keilimInspector.ts`.
 * Provides:
 *   - Desktop (> 820px): Refined 3-zone museum layout (top header + vessel switcher,
 *     bottom-start controls with quick-preset chips, collapsible bottom-end Halachic Parts panel).
 *   - Mobile (<= 820px): Compact 2-row header + single unified collapsible tabbed bottom dock
 *     (quick 1-row bar by default leaving >70% pure 3D, expandable Controls / Parts tabs,
 *     and a minimized floating capsule leaving >80% pure 3D) + floating Selected-Part banner
 *     for direct 3D tap inspection.
 *
 * Uses `.ki-*` CSS classes styled in `src/styles/main.css`, full ARIA labeling, RTL/LTR
 * `dir` awareness, Escape-to-close keyboard handling, and 100% pure Hebrew in `he`.
 */
import { sceneKeysBlocked } from '../cinematic/flythrough';
import { baseLang, getLocaleContent, getLocaleKeliName, getLocaleKeliTitle, localizeShittahControl } from '../data/i18n';
import type { Lang } from '../data/i18n';
import { SHITTAH_CONTROLS, type ShittahOptions } from '../data/shittos';
import { canonicalizeShittah } from '../data/shittahDefaults';
import { AMAH_STANDARDS, scaleHalachicMetric, type AmahStandardId } from '../data/units';
import { shittahControlsForSource } from './sourcesView';
import {
  INSPECTABLE_KEILIM,
  KEILIM_ARCHAEOLOGY_PAIRS,
  KLI_CATEGORIES,
  setKeilimStudioBottomFraction,
  type CutawayAxis,
  type InspectableKliId,
  type KliInspectionState,
  type KliPartInfo,
} from '../builders/keilimInspector';
import { scrollIntoContainer } from './scrollGuard';
import { SHARE_ICON, buildKeilimShareUrl, encodeShittah, shareItem, shareLabel } from './shareLink';

type NamedKli = (typeof INSPECTABLE_KEILIM)[number];
/** A vessel's name in the language of the page. English and Hebrew live on the vessel, the other languages in their packs. */
const fullName = (lang: Lang, kli: NamedKli): string => getLocaleKeliTitle(lang, kli.id) ?? kli.title[baseLang(lang)];
const shortName = (lang: Lang, kli: NamedKli): string => getLocaleKeliName(lang, kli.id) ?? kli.shortTitle[baseLang(lang)];

export type MobileDockMode = 'mini' | 'quick' | 'controls' | 'parts';

export interface KeilimInspectorUiOptions {
  /** Container element for the floating overlay. Defaults to `document.body`. */
  readonly parent?: HTMLElement;
  /** Initial UI language (`'en'` or `'he'`). Defaults to `'en'`. */
  readonly initialLang?: Lang;
  /** Initial halachic amah standard. Defaults to `'rav_chaim_naeh'` (48 cm). */
  readonly initialAmahStandard?: AmahStandardId;
  /** Initial active Shittah options so vessels show & toggle their applicable scholarly opinions. */
  readonly initialShittah?: Readonly<ShittahOptions>;
  onSelectKli(id: InspectableKliId): void;
  onShittahChange?(patch: Partial<ShittahOptions>): void;
  onExplodeChange(value: number): void;
  onCutawayChange(axis: CutawayAxis, pos: number, flip: boolean): void;
  onXrayChange(on: boolean): void;
  onTurntableChange?(on: boolean): void;
  onCompareChange?(secondaryId: InspectableKliId | null): void;
  onSelectPart(partId: string | null): void;
  onResetView(): void;
  onOpenSource(sourceId: string): void;
  onExportGlb?(kliId: InspectableKliId): Promise<void> | void;
  onViewportBottomChange?(fraction: number): void;
  onClose(): void;
}

export interface KeilimInspectorUi {
  open(state: KliInspectionState, initialExplode?: number): void;
  setKli(state: KliInspectionState): void;
  setSelectedPart(partId: string | null): void;
  setCompareId?(id: InspectableKliId | null): void;
  setLanguage(lang: Lang): void;
  setAmahStandard(id: AmahStandardId): void;
  setShittah?(shittah: Readonly<ShittahOptions>): void;
  close(): void;
  readonly active: boolean;
  readonly explode: number;
  dispose(): void;
}

const LABELS = {
  en: {
    dialogLabel: '3D Sacred Vessels Studio Inspector',
    studioBadge: '3D Keilim Studio',
    categorySwitcher: 'Choose a category',
    vesselSwitcher: 'Choose sacred vessel',
    resetView: 'Reset View',
    fullSource: 'Full Torah Source',
    exportGlb: 'Export GLB',
    exportingGlb: 'Exporting…',
    exitStudio: 'Exit Studio',
    controlsLabel: 'Inspection controls',
    presetsLabel: 'Quick view presets',
    presetAssembled: 'Assembled',
    presetExploded: 'Exploded',
    presetXray: 'X-Ray',
    presetCutaway: 'Cutaway',
    compareBtn: 'Compare Side-by-Side',
    compareOffBtn: 'Exit Compare',
    comparePrimary: 'Primary Torah Source',
    compareArch: 'Archaeological Context',
    explodeTitle: 'Exploded View',
    explodeBtn: 'Explode',
    assembleBtn: 'Assemble',
    cutawayTitle: 'Cutaway Slice',
    axisOff: 'Off',
    axisX: 'X',
    axisY: 'Y',
    axisZ: 'Z',
    sliceDepth: 'Slice Depth',
    flipSlice: 'Flip Side',
    xrayShell: 'X-Ray Shell',
    quickXray: 'X-Ray',
    turntable: 'Spin',
    partsHeading: 'Halachic Parts Breakdown',
    partsCount: (n: number) => `${n} parts`,
    showAll: 'Show All',
    shellBadge: 'Shell',
    measureLabel: 'Dimensions',
    sourceLabel: 'Torah Source',
    collapseParts: 'Toggle parts list',
    studioHint: 'Drag to orbit · Scroll to zoom · Click any part to inspect',
    mobileHint: 'Drag to orbit · Pinch to zoom · Tap any 3D part',
    tabControls: 'Controls',
    tabParts: (n: number) => `Parts (${n})`,
    minimizeDock: 'Minimize controls',
    partDetails: 'Details',
    clearSelection: 'Clear selection',
    shittosHeading: 'Shittos on This Vessel',
    shittosCount: (n: number) => (n === 1 ? '1 shittah' : `${n} shittos`),
  },
  he: {
    dialogLabel: 'מעבדת כלי המקדש בתלת־ממד',
    studioBadge: 'מעבדת כלי המקדש',
    categorySwitcher: 'בחירת קבוצה',
    vesselSwitcher: 'בחירת כלי מקדש',
    resetView: 'איפוס מבט',
    fullSource: 'מקורות מלאים',
    exportGlb: 'ייצוא דגם',
    exportingGlb: 'מייצא…',
    exitStudio: 'יציאה',
    controlsLabel: 'כלי בחינה וחתך',
    presetsLabel: 'מצבי תצוגה מהירים',
    presetAssembled: 'מורכב',
    presetExploded: 'מפורק',
    presetXray: 'שקיפות',
    presetCutaway: 'חתך',
    compareBtn: 'השוואה צד לצד',
    compareOffBtn: 'סיום השוואה',
    comparePrimary: 'מקור תורה וחז״ל',
    compareArch: 'הקשר ארכאולוגי',
    explodeTitle: 'תצוגה מפורקת',
    explodeBtn: 'פירוק',
    assembleBtn: 'הרכבה',
    cutawayTitle: 'חתך פנימי',
    axisOff: 'כבוי',
    axisX: 'רוחב',
    axisY: 'גובה',
    axisZ: 'אורך',
    sliceDepth: 'עומק החתך',
    flipSlice: 'הפוך צד',
    xrayShell: 'שקיפות מעטפת',
    quickXray: 'שקיפות',
    turntable: 'סיבוב',
    partsHeading: 'פירוט חלקי הכלי בהלכה',
    partsCount: (n: number) => `${n} חלקים`,
    showAll: 'הצג הכול',
    shellBadge: 'מעטפת',
    measureLabel: 'מידות',
    sourceLabel: 'מקור בהלכה',
    collapseParts: 'פתיחה או סגירה של רשימת החלקים',
    studioHint: 'גררו לסיבוב · גללו לתקריב · לחצו על חלק להתמקדות',
    mobileHint: 'גררו לסיבוב · צבטו לתקריב · הקישו על חלק בכלי',
    tabControls: 'בקרות',
    tabParts: (n: number) => `חלקים (${n})`,
    minimizeDock: 'מזעור סרגל הבקרה',
    partDetails: 'פרטים',
    clearSelection: 'ניקוי בחירה',
    shittosHeading: 'שיטות בכלי זה',
    shittosCount: (n: number) => (n === 1 ? 'שיטה אחת' : `${n} שיטות`),
  },
} as const;

/**
 * Finds from excavations are Archaeological Context beside the Torah sources, never in their place,
 * so the vessel panel names them as such instead of calling them Halachic parts or Torah sources.
 */
const ARCHAEOLOGY_LABELS = {
  en: {
    fullSource: 'Archaeological Context Source',
    partsHeading: 'Archaeological Parts Breakdown',
    sourceLabel: 'Archaeological Source',
  },
  he: {
    fullSource: 'מקור והקשר ארכאולוגי',
    partsHeading: 'פירוט חלקים ארכאולוגי',
    sourceLabel: 'מקור ארכאולוגי',
  },
} as const;

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export const HALACHIC_MEASURE_RE = /(?:amos|amah|tefach|אמות|אמה|טפח)/i;
export const METRIC_TUPLE_RE = /(\d+(?:\.\d+)?(?:\s*×\s*\d+(?:\.\d+)?)*)(\s*)(cm|ס״מ|מ׳|m)(?![A-Za-z\u0590-\u05FF³²])/g;

/**
 * Rescale halachic cm/m dimension tuples for Torah exhibits derived from amos/tefachim
 * when `amahStandard` differs from Rav Chaim Naeh (48 cm), leaving archaeological artifacts
 * untouched, and wrap numeric `×` dimension tuples in `<span dir="ltr">` so RTL never reverses them.
 */
function formatMeasure(
  s: string,
  lang: Lang,
  amahStandard: AmahStandardId,
  isArchaeology: boolean,
  appendScaleTag = false,
): string {
  const { text, didScale } = scaleHalachicMetric(s, amahStandard, {
    isArchaeology,
    requireHalachicUnit: true,
  });
  const formatted = esc(text).replace(/[\d½⅓⅔¼¾⅛.,]+(?:\s*×\s*[\d½⅓⅔¼¾⅛.,]+)+/g, (tuple) => `<span dir="ltr">${tuple}</span>`);
  if (appendScaleTag && didScale && amahStandard === 'chazon_ish') {
    const amahCm = String(Math.round(AMAH_STANDARDS[amahStandard].meters * 1000) / 10);
    const locTag = getLocaleContent(lang)?.miscUi.chazonIshScaleTag;
    if (locTag) {
      return locTag.replace('{0}', formatted).replace('{1}', `<span dir="ltr">${amahCm}</span>`);
    }
    return baseLang(lang) === 'he'
      ? `${formatted} · חזון איש <span dir="ltr">${amahCm}</span> ס״מ`
      : `${formatted} · Chazon Ish ${amahCm} cm`;
  }
  return formatted;
}

const CHEVRON_SVG = '<svg class="ki-part-chevron-icon" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M4.25 2.25 8 6l-3.75 3.75" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function createKeilimInspectorUi(options: KeilimInspectorUiOptions): KeilimInspectorUi {
  const hostParent = options.parent ?? document.body;

  const root = document.createElement('section');
  root.className = 'ki-overlay';
  // Keep both navigation rows inside the viewport at every breakpoint.
  root.style.gridTemplateColumns = 'minmax(0, 1fr)';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'false');
  root.hidden = true;
  root.inert = true;
  hostParent.appendChild(root);

  let lang: Lang = options.initialLang ?? 'en';
  let amahStandard: AmahStandardId = options.initialAmahStandard ?? 'rav_chaim_naeh';
  let currentShittah: Readonly<ShittahOptions> | null = options.initialShittah ?? null;
  let active = false;
  let renderedPack: ReturnType<typeof getLocaleContent> = null;
  let state: KliInspectionState | null = null;
  let explodeVal = 0;
  let cutawayAxis: CutawayAxis = 'off';
  let cutawayPos = 0.5;
  let cutawayFlip = false;
  let xrayOn = false;
  let turntableOn = false;
  let compareId: InspectableKliId | null = null;
  let selectedPartId: string | null = null;
  let partsCollapsed = false;
  let exportingGlb = false;
  let mobileDock: MobileDockMode = 'quick';
  let lastBottomFraction = -1;
  let bottomSyncRaf = 0;
  let returnFocus: HTMLElement | null = null;
  const isVisibleElement = (el: HTMLElement | null): el is HTMLElement =>
    !!el && el.isConnected && el !== document.body && el.getClientRects().length > 0
    && !el.closest('[hidden], [inert]') && getComputedStyle(el).visibility !== 'hidden';

  const applyBottomFraction = (fraction: number): void => {
    const clamped = fraction > 0.01 ? Math.max(0.2, Math.min(0.6, fraction)) : 0;
    if (Math.abs(clamped - lastBottomFraction) < 0.005) return;
    const hadPrev = lastBottomFraction >= 0;
    lastBottomFraction = clamped;
    setKeilimStudioBottomFraction(clamped);
    options.onViewportBottomChange?.(clamped);
    // Smoothly reframe the whole vessel when expanding/collapsing the mobile bottom sheet.
    if (hadPrev && active && !selectedPartId) {
      options.onSelectPart(null);
    }
  };

  const syncDockBottomFraction = (): void => {
    if (bottomSyncRaf) {
      cancelAnimationFrame(bottomSyncRaf);
      bottomSyncRaf = 0;
    }
    const isPortraitExpanded =
      active &&
      (mobileDock === 'controls' || mobileDock === 'parts') &&
      window.innerWidth <= 820 &&
      window.innerHeight > 420;
    if (!isPortraitExpanded) {
      applyBottomFraction(0);
      return;
    }
    bottomSyncRaf = requestAnimationFrame(() => {
      bottomSyncRaf = 0;
      if (!active || (mobileDock !== 'controls' && mobileDock !== 'parts') || window.innerWidth > 820 || window.innerHeight <= 420) {
        applyBottomFraction(0);
        return;
      }
      const dockEl = root.querySelector<HTMLElement>('.ki-dock-stack');
      const measured = dockEl ? dockEl.getBoundingClientRect().height : 0;
      const vh = Math.max(1, window.innerHeight);
      applyBottomFraction(measured > 40 ? measured / vh : 0.48);
    });
  };

  // Pointer swipe tracking on the mobile dock top bar & live pointer-capability hint selection (mouse vs touch).
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeActive = false;
  let suppressNextClick = false;
  const coarsePointerQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: coarse)')
    : null;
  let pointerOverride: 'coarse' | 'fine' | null = null;
  const isCoarsePointer = (): boolean => (pointerOverride ? pointerOverride === 'coarse' : Boolean(coarsePointerQuery?.matches));
  const hintForCurrentPointer = (): string => {
    const eff = baseLang(lang);
    const yi = getLocaleContent(lang)?.keilimUi;
    const coarse = isCoarsePointer();
    return coarse ? (yi?.mobileHint ?? LABELS[eff].mobileHint) : (yi?.studioHint ?? LABELS[eff].studioHint);
  };
  const syncPointerHint = (): void => {
    const hintEl = root.querySelector<HTMLElement>('[data-ki-hint]');
    if (hintEl) hintEl.textContent = hintForCurrentPointer();
  };
  const onPointerCapabilityChange = (): void => {
    pointerOverride = null;
    if (active) syncPointerHint();
  };
  coarsePointerQuery?.addEventListener?.('change', onPointerCapabilityChange);

  const syncBodyClass = (on: boolean): void => {
    document.body.classList.toggle('keilim-studio-active', on);
  };

  const resetControlState = (): void => {
    explodeVal = 0;
    cutawayAxis = 'off';
    cutawayPos = 0.5;
    cutawayFlip = false;
    xrayOn = false;
    compareId = null;
    selectedPartId = null;
  };

  const scrollSelectedPartIntoView = (): void => {
    if (!selectedPartId) return;
    const card = root.querySelector<HTMLElement>(`[data-ki-part-card="${CSS.escape(selectedPartId)}"]`);
    scrollIntoContainer(card, partsScroller(), { block: 'nearest', behavior: 'smooth', pad: 8 });
  };

  /** What scrolls in the parts panel: the list, or the whole panel on a phone on its side. */
  const partsScroller = (): HTMLElement | null => {
    const panel = root.querySelector<HTMLElement>('.ki-parts-panel');
    return panel && getComputedStyle(panel).overflowY === 'auto' ? panel : root.querySelector<HTMLElement>('.ki-parts-list');
  };

  const scrollActiveVesselIntoView = (): void => {
    for (const pill of root.querySelectorAll<HTMLElement>('.ki-nav-row .is-active')) {
      scrollIntoContainer(pill, pill.parentElement, { block: 'none', inline: 'center', pad: 8 });
    }
  };

  const railObserver = new ResizeObserver(() => {
    const header = root.querySelector('.ki-header');
    if (!header) return;
    root.style.setProperty('--ki-nav-bottom', `${Math.ceil(header.getBoundingClientRect().bottom)}px`);
    for (const row of root.querySelectorAll<HTMLElement>('.ki-nav-row')) {
      const rail = row.querySelector('nav')!;
      const content = Array.from(rail.children).reduce((sum, pill) => sum + pill.getBoundingClientRect().width, 0)
        + (rail.children.length - 1) * parseFloat(getComputedStyle(rail).columnGap);
      row.classList.toggle('is-scrollable', content > row.clientWidth);
    }
    // Arrows narrow the scrollport. Center the selected buttons after layout, including in RTL.
    scrollActiveVesselIntoView();
  });

  const render = (): void => {
    railObserver.disconnect();
    if (!active || !state) {
      root.hidden = true;
      root.inert = true;
      root.innerHTML = '';
      delete root.dataset.mobileDock;
      delete root.dataset.partsCollapsed;
      syncBodyClass(false);
      syncDockBottomFraction();
      return;
    }

    const prevControlsScroll = root.querySelector<HTMLElement>('.ki-controls')?.scrollTop ?? 0;
    const prevPartsScroll = partsScroller()?.scrollTop ?? 0;
    const prevFocusEl = document.activeElement instanceof HTMLElement && root.contains(document.activeElement)
      ? document.activeElement
      : null;
    const prevFocusAttr = prevFocusEl?.getAttributeNames().find((n) => n.startsWith('data-ki-')) ?? null;
    const prevFocusVal = prevFocusAttr && prevFocusEl ? prevFocusEl.getAttribute(prevFocusAttr) : null;
    const prevFocusId = prevFocusEl?.id ?? '';

    const { kli, parts } = state;
    const eff = baseLang(lang);
    const locPack = getLocaleContent(lang);
    renderedPack = locPack;
    const yi = locPack?.keilimUi;
    const canonShittah = currentShittah ? canonicalizeShittah(currentShittah) : null;
    const kliCardKey = kli.id === 'kiyor'
      ? (canonShittah?.kiyorSpigots === 'original_2' ? 'kiyor:two_dadim'
        : canonShittah?.kiyorMuchni === 'rambam_holding_tank' ? 'kiyor:rambam_holding_tank'
        : 'kiyor')
      : kli.id;
    const cardLoc = locPack?.keilimCards?.[kliCardKey] ?? locPack?.keilimCards?.[kli.id];
    const kliMeasureText = cardLoc?.measure ?? kli.measure[eff];
    const kliSubtitleText = cardLoc?.subtitle ?? kli.subtitle[eff];
    const kliSummaryText = cardLoc?.summary ?? kli.summary[eff];
    const kliCitationText = cardLoc?.citation ?? kli.citation[eff];
    const partTextOf = (part: KliPartInfo) => {
      const variantKey =
        part.id === 'kano' && canonShittah?.kiyorPedestalShape === 'overturned_pot_tosafos' ? 'kano:overturned_pot_tosafos'
        : part.id === 'dadim' && canonShittah?.kiyorSpigots === 'original_2' ? 'dadim:original_2'
        : part.id === 'muchni' && canonShittah?.kiyorMuchni === 'rambam_holding_tank' ? 'muchni:rambam_holding_tank'
        : part.id;
      const pLoc = locPack?.keilimParts?.[variantKey] ?? locPack?.keilimParts?.[part.id];
      return {
        name: pLoc?.name ?? part.name[eff],
        measure: pLoc?.measure ?? part.measure[eff],
        detail: pLoc?.detail ?? part.detail[eff],
        citation: pLoc?.citation ?? part.citation[eff],
      };
    };
    const category = KLI_CATEGORIES.find((group) => group.vessels.some((id) => id === kli.id))!;
    const isArchaeology = category.id === 'archaeology';
    const baseT = { ...LABELS[eff], ...(isArchaeology ? ARCHAEOLOGY_LABELS[eff] : {}) };
    const t = yi
      ? {
          ...baseT,
          ...yi,
          partsCount: (n: number) => (yi.partsCount ?? '{0}').replace('{0}', String(n)),
          tabParts: (n: number) => (yi.tabParts ?? '({0})').replace('{0}', String(n)),
          shittosCount: (n: number) => (n === 1 ? (yi.shittosCountOne ?? baseT.shittosCount(1)) : (yi.shittosCount ?? '{0}').replace('{0}', String(n))),
          ...(isArchaeology
            ? {
                fullSource: yi.archFullSource ?? baseT.fullSource,
                partsHeading: yi.archPartsHeading ?? baseT.partsHeading,
                sourceLabel: yi.archSourceLabel ?? baseT.sourceLabel,
              }
            : {}),
        }
      : baseT;
    const isHe = eff === 'he';
    const explodePct = Math.round(explodeVal * 100);
    const slicePct = Math.round(cutawayPos * 100);
    const hasXrayParts = parts.some((p) => p.xrayShell);
    const selectedPart = selectedPartId ? parts.find((p) => p.id === selectedPartId) ?? null : null;

    const isAssembled = explodeVal <= 0.05 && !xrayOn && cutawayAxis === 'off';
    const isExploded = explodeVal >= 0.85;
    const isCutaway = cutawayAxis !== 'off';
    const pairedId = KEILIM_ARCHAEOLOGY_PAIRS[kli.id] ?? null;
    const pairedKli = pairedId ? INSPECTABLE_KEILIM.find((item) => item.id === pairedId) ?? null : null;
    const compareActive = Boolean(compareId && pairedId && compareId === pairedId);
    const compareLegendHtml = compareActive && pairedKli
      ? `<div class="ki-compare-legend" role="status" aria-live="polite">
          <span class="ki-compare-pill is-primary">${esc(isArchaeology ? t.compareArch : t.comparePrimary)}: ${esc(shortName(lang, kli))}</span>
          <span class="ki-compare-pill is-secondary">${esc(isArchaeology ? t.comparePrimary : t.compareArch)}: ${esc(shortName(lang, pairedKli))}</span>
        </div>`
      : '';

    root.hidden = false;
    root.inert = false;
    root.dir = isHe ? 'rtl' : 'ltr';
    root.dataset.mobileDock = mobileDock;
    root.dataset.partsCollapsed = partsCollapsed ? 'true' : 'false';
    root.setAttribute('aria-label', t.dialogLabel);
    syncBodyClass(true);

    const categoryHtml = KLI_CATEGORIES.map((group) => {
      const current = group === category;
      return `<button type="button" class="ki-category-btn${current ? ' is-active' : ''}" data-ki-category="${group.id}" aria-pressed="${current}">
        ${esc(getLocaleKeliName(lang, group.id) ?? group.title[eff])}<span class="ki-category-count">${group.vessels.length}</span>
      </button>`;
    }).join('');
    const vesselPillsHtml = category.vessels.map((id) => {
      const k = INSPECTABLE_KEILIM.find((item) => item.id === id)!;
      const isCurrent = k.id === kli.id;
      return `<button type="button" class="ki-vessel-btn${isCurrent ? ' is-active' : ''}" data-ki-kli="${k.id}" aria-pressed="${isCurrent}">${esc(shortName(lang, k))}</button>`;
    }).join('');
    const navRow = (name: string, label: string, buttons: string) => `
      <div class="ki-nav-row" dir="ltr">
        <button type="button" class="ki-action-btn" data-ki-scroll="-1" aria-label="${esc(yi?.scrollLeft ?? (isHe ? 'גלילה שמאלה' : 'Scroll left'))}">‹</button>
        <nav class="ki-${name}-tabs" dir="${isHe ? 'rtl' : 'ltr'}" aria-label="${esc(label)}">${buttons}</nav>
        <button type="button" class="ki-action-btn" data-ki-scroll="1" aria-label="${esc(yi?.scrollRight ?? (isHe ? 'גלילה ימינה' : 'Scroll right'))}">›</button>
      </div>`;

    const axisButtons: readonly [CutawayAxis, string][] = [
      ['off', t.axisOff],
      ['x', t.axisX],
      ['y', t.axisY],
      ['z', t.axisZ],
    ];
    const axisHtml = axisButtons
      .map(
        ([axis, label]) =>
          `<button type="button" class="ki-seg-btn${cutawayAxis === axis ? ' is-active' : ''}" data-ki-axis="${axis}" aria-pressed="${cutawayAxis === axis}">${esc(label)}</button>`,
      )
      .join('');

    const shittahControls = currentShittah ? shittahControlsForSource(kli.sourceId) : [];
    const shittosHtml = currentShittah && shittahControls.length
      ? `
          <details class="ki-shittos-box" open>
            <summary class="ki-shittos-summary">
              <span class="ki-shittos-title">${esc(t.shittosHeading)}</span>
              <span class="ki-parts-count">${esc(t.shittosCount(shittahControls.length))}</span>
            </summary>
            <div class="ki-shittos-list">
              ${shittahControls.map((control) => {
                const loc = localizeShittahControl(lang, control);
                return `
                  <div class="ki-shittah-group" role="group" aria-label="${esc(loc.title)}">
                    <span class="ki-shittah-name">${esc(loc.title)}</span>
                    <div class="ki-shittah-chips">
                      ${loc.options.map((opt, idx) => {
                        const activeOpt = control.values[idx] === canonShittah![control.key];
                        return `<button type="button" class="ki-shittah-chip${activeOpt ? ' is-active' : ''}" data-ki-shittah="${control.key}" data-ki-shittah-opt="${idx}" aria-pressed="${activeOpt}" title="${esc(opt.description)}">${esc(opt.label)}</button>`;
                      }).join('')}
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </details>`
      : '';

    const partsHtml = parts
      .map((part) => {
        const isSel = selectedPartId === part.id;
        const pt = partTextOf(part);
        return `
          <div class="ki-part-card${isSel ? ' is-selected' : ''}" data-ki-part-card="${esc(part.id)}">
            <button type="button" class="ki-part-trigger" data-ki-part="${esc(part.id)}" aria-expanded="${isSel}">
              <span class="ki-part-title">${esc(pt.name)}</span>
              <span class="ki-part-meta">
                ${part.xrayShell ? `<span class="ki-shell-tag">${esc(t.shellBadge)}</span>` : ''}
                <span class="ki-part-chevron" aria-hidden="true">${CHEVRON_SVG}</span>
              </span>
            </button>
            ${
              isSel
                ? `<div class="ki-part-body">
                    <div class="ki-part-measure">
                      <span class="ki-part-label">${esc(t.measureLabel)}</span>
                      <span>${formatMeasure(pt.measure, eff, amahStandard, isArchaeology)}</span>
                    </div>
                    <p class="ki-part-detail">${esc(pt.detail)}</p>
                    <div class="ki-part-cite">
                      <span class="ki-part-label">${esc(t.sourceLabel)}</span>
                      <span>${esc(pt.citation)}</span>
                    </div>
                  </div>`
                : ''
            }
          </div>`;
      })
      .join('');

    const selPt = selectedPart ? partTextOf(selectedPart) : null;
    const selectedBannerHtml = selectedPart && selPt
      ? `
        <div class="ki-part-banner" role="region" aria-label="${esc(selPt.name)}">
          <div class="ki-part-banner-info">
            <div class="ki-part-banner-head">
              <strong class="ki-part-banner-name">${esc(selPt.name)}</strong>
              <span class="ki-part-banner-measure">${formatMeasure(selPt.measure, eff, amahStandard, isArchaeology)}</span>
            </div>
            <p class="ki-part-banner-note">${esc(selPt.detail)}</p>
          </div>
          <div class="ki-part-banner-actions">
            <button type="button" class="ki-banner-btn ki-banner-details" data-ki-banner-details>${esc(t.partDetails)}</button>
            <button type="button" class="ki-banner-btn ki-banner-close" data-ki-clear-part aria-label="${esc(t.clearSelection)}" title="${esc(t.clearSelection)}">×</button>
          </div>
        </div>`
      : '';

    const quickSecondaryBtn = hasXrayParts
      ? `<button type="button" class="ki-quick-btn${xrayOn ? ' is-active' : ''}" data-ki-xray aria-pressed="${xrayOn}">${esc(t.quickXray)}</button>`
      : `<button type="button" class="ki-quick-btn${turntableOn ? ' is-active' : ''}" data-ki-spin aria-pressed="${turntableOn}">${esc(t.turntable)}</button>`;

    const mobileSubtitle = isHe ? kliSubtitleText : kli.title.he;
    const amahCm = String(Math.round(AMAH_STANDARDS[amahStandard].meters * 1000) / 10);
    const amahUnit = isHe ? 'ס״מ' : 'cm';
    const amahAria = yi?.amahAria
      ? yi.amahAria.replace('{0}', amahCm)
      : isHe
        ? `מידת האמה הפעילה: ${amahCm} ס״מ`
        : `Active amah standard: ${amahCm} cm`;
    const amahPillHtml = isArchaeology
      ? ''
      : `<span class="ki-amah-pill${amahStandard === 'chazon_ish' ? ' is-chazon-ish' : ''}" aria-label="${esc(amahAria)}"><span dir="ltr">${amahCm}</span> ${amahUnit}</span>`;

    root.innerHTML = `
      <header class="ki-header" style="grid-template-columns:minmax(0,1fr)">
        <div class="ki-header-top">
          <div class="ki-title-group">
            <div class="ki-title-row">
              <span class="ki-badge">${esc(t.studioBadge)}</span>
              <span class="ki-measure-pill">${formatMeasure(kliMeasureText, eff, amahStandard, isArchaeology, true)}</span>
            </div>
            <h2 class="ki-title">
              <span class="ki-title-main">${esc(cardLoc?.title ?? fullName(lang, kli))}</span>${isHe ? '' : ` <span class="ki-title-he" lang="he">${esc(kli.title.he)}</span>`}
            </h2>
            <div class="ki-mobile-sub-row">
              <p class="ki-mobile-sub"${isHe ? '' : ' lang="he"'}>${esc(mobileSubtitle)}</p>
              ${amahPillHtml}
            </div>
            <p class="ki-subtitle">${esc(kliSubtitleText)}</p>
          </div>
          <div class="ki-header-actions">
            <button type="button" class="ki-action-btn ki-desktop-only" data-ki-reset>${esc(t.resetView)}</button>
            ${options.onExportGlb ? `<button type="button" class="ki-action-btn ki-desktop-only" data-ki-export${exportingGlb ? ' disabled' : ''}>${esc(exportingGlb ? t.exportingGlb : t.exportGlb)}</button>` : ''}
            ${pairedKli ? `<button type="button" class="ki-action-btn ki-desktop-only${compareActive ? ' is-active' : ''}" data-ki-compare aria-pressed="${compareActive}">${esc(compareActive ? t.compareOffBtn : t.compareBtn)}</button>` : ''}
            <button type="button" class="ki-action-btn ki-action-gold ki-desktop-only" data-ki-source="${esc(kli.sourceId)}">${esc(t.fullSource)}</button>
            <button type="button" class="ki-action-btn ki-share-btn" data-ki-share aria-label="${esc(`${shareLabel(lang, 'share')}: ${fullName(lang, kli)}`)}" title="${esc(shareLabel(lang, 'shareKli'))}">${SHARE_ICON}<span class="ki-share-label">${esc(shareLabel(lang, 'share'))}</span></button>
            <button type="button" class="ki-close-btn" data-ki-close aria-label="${esc(t.exitStudio)}" title="${esc(t.exitStudio)}">
              <span class="ki-close-label">${esc(t.exitStudio)}</span>
              <span class="ki-close-icon" aria-hidden="true">×</span>
            </button>
          </div>
        </div>
        ${navRow('category', t.categorySwitcher, categoryHtml)}
        ${navRow('vessel', t.vesselSwitcher, vesselPillsHtml)}
        ${compareLegendHtml}
      </header>

      <div class="ki-dock-stack">
        ${selectedBannerHtml}

        <div class="ki-dock">
          <div class="ki-mobile-mini" role="toolbar" aria-label="${esc(t.controlsLabel)}">
            <button type="button" class="ki-mini-pill-btn${explodeVal > 0.05 ? ' is-active' : ''}" data-ki-explode-toggle>
              ${esc(explodeVal > 0.5 ? t.assembleBtn : t.explodeBtn)}
            </button>
            <span class="ki-mini-sep" aria-hidden="true"></span>
            <button type="button" class="ki-mini-pill-btn" data-ki-dock-tab="controls">
              ${esc(t.tabControls)}
            </button>
            <span class="ki-mini-sep" aria-hidden="true"></span>
            <button type="button" class="ki-mini-pill-btn${selectedPartId ? ' has-selection' : ''}" data-ki-dock-tab="parts">
              ${esc(t.tabParts(parts.length))}
            </button>
          </div>

          <div class="ki-mobile-tabs" data-ki-swipe-bar>
            <span class="ki-dock-grabber" aria-hidden="true"></span>
            <div class="ki-mobile-tabs-row">
              <button
                type="button"
                class="ki-dock-chevron-btn"
                data-ki-dock-minimize
                aria-label="${esc(t.minimizeDock)}"
                title="${esc(t.minimizeDock)}"
              >
                <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3.5 5.75 8 10.25l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <div class="ki-mobile-tab-pills" role="tablist" aria-label="${esc(t.controlsLabel)}">
                <button
                  type="button"
                  role="tab"
                  class="ki-dock-tab${mobileDock === 'controls' ? ' is-active' : ''}"
                  data-ki-dock-tab="controls"
                  aria-selected="${mobileDock === 'controls'}"
                  tabindex="${mobileDock === 'parts' ? -1 : 0}"
                >${esc(t.tabControls)}</button>
                <button
                  type="button"
                  role="tab"
                  class="ki-dock-tab${mobileDock === 'parts' ? ' is-active' : ''}${selectedPartId ? ' has-selection' : ''}"
                  data-ki-dock-tab="parts"
                  aria-selected="${mobileDock === 'parts'}"
                  tabindex="${mobileDock === 'parts' ? 0 : -1}"
                >${esc(t.tabParts(parts.length))}</button>
              </div>
            </div>
          </div>

          <div class="ki-mobile-quick">
            <span class="ki-quick-label">${esc(t.explodeBtn)}</span>
            <input
              class="ki-slider ki-quick-slider"
              type="range"
              min="0"
              max="100"
              step="1"
              value="${explodePct}"
              aria-label="${esc(t.explodeTitle)}"
              data-ki-explode
            />
            <span class="ki-value ki-quick-val" dir="ltr" data-ki-explode-val>${explodePct}%</span>
            ${quickSecondaryBtn}
          </div>

          <aside class="ki-controls" aria-label="${esc(t.controlsLabel)}">
            <div class="ki-presets-row" role="group" aria-label="${esc(t.presetsLabel)}">
              <button type="button" class="ki-preset-chip${isAssembled ? ' is-active' : ''}" data-ki-preset="assembled" aria-pressed="${isAssembled}">${esc(t.presetAssembled)}</button>
              <button type="button" class="ki-preset-chip${isExploded ? ' is-active' : ''}" data-ki-preset="exploded" aria-pressed="${isExploded}">${esc(t.presetExploded)}</button>
              <button type="button" class="ki-preset-chip${xrayOn ? ' is-active' : ''}" data-ki-preset="xray" aria-pressed="${xrayOn}"${hasXrayParts ? '' : ' disabled'}>${esc(t.presetXray)}</button>
              <button type="button" class="ki-preset-chip${isCutaway ? ' is-active' : ''}" data-ki-preset="cutaway" aria-pressed="${isCutaway}">${esc(t.presetCutaway)}</button>
              ${pairedKli ? `<button type="button" class="ki-preset-chip ki-compare-chip ki-mobile-only${compareActive ? ' is-active' : ''}" data-ki-compare aria-pressed="${compareActive}">${esc(compareActive ? t.compareOffBtn : t.compareBtn)}</button>` : ''}
            </div>

            <div class="ki-control-group">
              <div class="ki-control-head">
                <label class="ki-control-label" for="ki-explode-slider">${esc(t.explodeTitle)}</label>
                <span class="ki-value" dir="ltr" data-ki-explode-val>${explodePct}%</span>
              </div>
              <div class="ki-slider-row">
                <input
                  id="ki-explode-slider"
                  class="ki-slider"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value="${explodePct}"
                  data-ki-explode
                />
                <button type="button" class="ki-mini-btn${explodeVal > 0.05 ? ' is-active' : ''}" data-ki-explode-toggle>
                  ${esc(explodeVal > 0.5 ? t.assembleBtn : t.explodeBtn)}
                </button>
              </div>
            </div>

            <div class="ki-control-group">
              <div class="ki-control-head">
                <span class="ki-control-label">${esc(t.cutawayTitle)}</span>
                ${cutawayAxis !== 'off' ? `<span class="ki-value" dir="ltr" data-ki-slice-val>${slicePct}%</span>` : ''}
              </div>
              <div class="ki-seg-group" role="group" aria-label="${esc(t.cutawayTitle)}">
                ${axisHtml}
              </div>
              ${
                cutawayAxis !== 'off'
                  ? `<div class="ki-slider-row ki-slice-row">
                      <input
                        class="ki-slider"
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value="${slicePct}"
                        aria-label="${esc(t.sliceDepth)}"
                        data-ki-slice-pos
                      />
                      <button type="button" class="ki-mini-btn${cutawayFlip ? ' is-active' : ''}" data-ki-slice-flip aria-pressed="${cutawayFlip}">
                        ${esc(t.flipSlice)}
                      </button>
                    </div>`
                  : ''
              }
            </div>

            <div class="ki-toggle-row">
              <button
                type="button"
                class="ki-toggle-btn${xrayOn ? ' is-active' : ''}"
                data-ki-xray
                aria-pressed="${xrayOn}"
                ${hasXrayParts ? '' : 'disabled'}
              >${esc(t.xrayShell)}</button>
              <button
                type="button"
                class="ki-toggle-btn${turntableOn ? ' is-active' : ''}"
                data-ki-spin
                aria-pressed="${turntableOn}"
              >${esc(t.turntable)}</button>
            </div>

            <div class="ki-mobile-actions">
              <button type="button" class="ki-action-btn" data-ki-reset>${esc(t.resetView)}</button>
              ${options.onExportGlb ? `<button type="button" class="ki-action-btn" data-ki-export${exportingGlb ? ' disabled' : ''}>${esc(exportingGlb ? t.exportingGlb : t.exportGlb)}</button>` : ''}
              <button type="button" class="ki-action-btn ki-action-gold" data-ki-source="${esc(kli.sourceId)}">${esc(t.fullSource)}</button>
            </div>

            <p class="ki-hint" data-ki-hint>${esc(isCoarsePointer() ? t.mobileHint : t.studioHint)}</p>
          </aside>

          <aside class="ki-parts-panel${partsCollapsed ? ' is-collapsed' : ''}" aria-label="${esc(t.partsHeading)}">
            <div class="ki-parts-head">
              <div class="ki-parts-head-title">
                <h3 class="ki-parts-heading">${esc(t.partsHeading)}</h3>
                <span class="ki-parts-count">${esc(t.partsCount(parts.length))}</span>
              </div>
              <div class="ki-parts-head-actions">
                ${
                  selectedPartId
                    ? `<button type="button" class="ki-link-btn" data-ki-clear-part>${esc(t.showAll)}</button>`
                    : ''
                }
                <button
                  type="button"
                  class="ki-collapse-btn ki-desktop-only"
                  data-ki-collapse-parts
                  aria-expanded="${!partsCollapsed}"
                  aria-label="${esc(t.collapseParts)}"
                >${partsCollapsed ? '+' : '−'}</button>
              </div>
            </div>
            <div class="ki-mobile-parts-bar">
              <button type="button" class="ki-action-btn" data-ki-reset>${esc(t.resetView)}</button>
              ${options.onExportGlb ? `<button type="button" class="ki-action-btn" data-ki-export${exportingGlb ? ' disabled' : ''}>${esc(exportingGlb ? t.exportingGlb : t.exportGlb)}</button>` : ''}
              <button type="button" class="ki-action-btn ki-action-gold" data-ki-source="${esc(kli.sourceId)}">${esc(t.fullSource)}</button>
            </div>
            <div class="ki-parts-list">
              ${shittosHtml}
              ${partsHtml}
            </div>
            <div class="ki-parts-footer">
              <p class="ki-kli-summary">${esc(kliSummaryText)}</p>
              <span class="ki-kli-cite">${esc(kliCitationText)}</span>
            </div>
          </aside>
        </div>
      </div>
    `;

    railObserver.observe(root.querySelector('.ki-header')!);
    const controlsEl = root.querySelector<HTMLElement>('.ki-controls');
    if (controlsEl && prevControlsScroll !== 0) controlsEl.scrollTop = prevControlsScroll;
    const partsListEl = partsScroller();
    if (partsListEl && prevPartsScroll !== 0) partsListEl.scrollTop = prevPartsScroll;
    if (prevFocusEl) {
      let restored: HTMLElement | null = null;
      if (prevFocusId) restored = root.querySelector<HTMLElement>(`#${CSS.escape(prevFocusId)}`);
      if (!restored && prevFocusAttr) {
        const selector = prevFocusVal !== null && prevFocusVal !== ''
          ? `[${prevFocusAttr}="${CSS.escape(prevFocusVal)}"]`
          : `[${prevFocusAttr}]`;
        restored = [...root.querySelectorAll<HTMLElement>(selector)].find((el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0)
          ?? root.querySelector<HTMLElement>(selector);
      }
      if (restored && !restored.hasAttribute('disabled')) restored.focus({ preventScroll: true });
      else (root.querySelector<HTMLElement>('.ki-close-btn') ?? root.querySelector<HTMLElement>('.ki-vessel-btn.is-active'))?.focus({ preventScroll: true });
    }
    syncDockBottomFraction();
  };

  // Delegated click handler
  const onClick = (ev: MouseEvent): void => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const btn = target.closest<HTMLElement>('button');
    if (!btn) return;

    if (btn.dataset.kiScroll) {
      const rail = btn.parentElement!.querySelector('nav')!;
      rail.scrollBy({ left: Number(btn.dataset.kiScroll) * rail.clientWidth * 0.75,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      return;
    }
    const group = KLI_CATEGORIES.find(({ id }) => id === btn.dataset.kiCategory);
    if (group && group.vessels.some((id) => id === state?.kli.id)) return;
    const kliId = group?.vessels[0] ?? (btn.dataset.kiKli as InspectableKliId | undefined);
    if (kliId && state && kliId !== state.kli.id) {
      resetControlState();
      options.onSelectKli(kliId);
      root.querySelector<HTMLElement>(group ? '.ki-category-btn.is-active' : '.ki-vessel-btn.is-active')?.focus({ preventScroll: true });
      return;
    }

    if (btn.hasAttribute('data-ki-close')) {
      options.onClose();
      return;
    }

    if (btn.hasAttribute('data-ki-share') && state) {
      const { kli } = state;
      const shittahParam = currentShittah ? encodeShittah(currentShittah) : '';
      void shareItem(buildKeilimShareUrl({ kliId: kli.id, explode: explodeVal, lang, shittahParam }), fullName(lang, kli), lang);
      return;
    }

    if (btn.hasAttribute('data-ki-export') && state && options.onExportGlb) {
      if (exportingGlb) return;
      const targetKliId = state.kli.id;
      exportingGlb = true;
      render();
      void Promise.resolve(options.onExportGlb(targetKliId)).finally(() => {
        exportingGlb = false;
        if (active) render();
      });
      return;
    }

    if (btn.hasAttribute('data-ki-reset')) {
      selectedPartId = null;
      compareId = null;
      options.onCompareChange?.(null);
      options.onSelectPart(null);
      options.onResetView();
      render();
      return;
    }

    if (btn.hasAttribute('data-ki-compare') && state) {
      const pair = KEILIM_ARCHAEOLOGY_PAIRS[state.kli.id] ?? null;
      if (pair) {
        compareId = compareId === pair ? null : pair;
        options.onCompareChange?.(compareId);
        render();
      }
      return;
    }

    const srcId = btn.dataset.kiSource;
    if (srcId) {
      options.onOpenSource(srcId);
      return;
    }

    const shittahKey = btn.dataset.kiShittah as keyof ShittahOptions | undefined;
    if (shittahKey && options.onShittahChange) {
      const control = SHITTAH_CONTROLS.find((c) => c.key === shittahKey);
      const optVal = control?.values[Number(btn.dataset.kiShittahOpt)];
      if (control && optVal !== undefined) {
        options.onShittahChange({ [control.key]: optVal } as Partial<ShittahOptions>);
      }
      return;
    }

    if (btn.hasAttribute('data-ki-dock-minimize')) {
      mobileDock = mobileDock === 'mini' ? 'quick' : 'mini';
      render();
      return;
    }

    const dockTab = btn.dataset.kiDockTab as 'controls' | 'parts' | undefined;
    if (dockTab) {
      mobileDock = mobileDock === dockTab ? 'quick' : dockTab;
      render();
      if (mobileDock === 'parts') {
        scrollSelectedPartIntoView();
      }
      return;
    }

    if (btn.hasAttribute('data-ki-banner-details')) {
      mobileDock = 'parts';
      partsCollapsed = false;
      render();
      scrollSelectedPartIntoView();
      return;
    }

    const preset = btn.dataset.kiPreset as 'assembled' | 'exploded' | 'xray' | 'cutaway' | undefined;
    if (preset) {
      if (preset === 'assembled') {
        explodeVal = 0;
        xrayOn = false;
        cutawayAxis = 'off';
        cutawayFlip = false;
        options.onExplodeChange(0);
        options.onXrayChange(false);
        options.onCutawayChange('off', cutawayPos, false);
      } else if (preset === 'exploded') {
        explodeVal = explodeVal >= 0.85 ? 0 : 1;
        options.onExplodeChange(explodeVal);
      } else if (preset === 'xray') {
        xrayOn = !xrayOn;
        if (xrayOn && cutawayAxis !== 'off') {
          cutawayAxis = 'off';
          cutawayFlip = false;
          options.onCutawayChange('off', cutawayPos, false);
        }
        options.onXrayChange(xrayOn);
      } else if (preset === 'cutaway') {
        if (cutawayAxis === 'off') {
          if (xrayOn) {
            xrayOn = false;
            options.onXrayChange(false);
          }
          // Slice across the Ark's long axis (Z) to expose all three nested walls, Luchos, Sefer Torah & Kapores.
          cutawayAxis = state?.kli.id === 'aron_habris' ? 'z' : 'x';
          cutawayPos = 0.5;
          cutawayFlip = false;
        } else {
          cutawayAxis = 'off';
          cutawayFlip = false;
        }
        options.onCutawayChange(cutawayAxis, cutawayPos, cutawayFlip);
      }
      if (preset === 'assembled' || preset === 'exploded') options.onSelectPart(selectedPartId);
      render();
      return;
    }

    if (btn.hasAttribute('data-ki-explode-toggle')) {
      explodeVal = explodeVal > 0.5 ? 0 : 1;
      options.onExplodeChange(explodeVal);
      options.onSelectPart(selectedPartId);
      render();
      return;
    }

    const axis = btn.dataset.kiAxis as CutawayAxis | undefined;
    if (axis) {
      cutawayAxis = axis;
      if (axis === 'off') {
        cutawayFlip = false;
      }
      options.onCutawayChange(cutawayAxis, cutawayPos, cutawayFlip);
      render();
      return;
    }

    if (btn.hasAttribute('data-ki-slice-flip')) {
      cutawayFlip = !cutawayFlip;
      options.onCutawayChange(cutawayAxis, cutawayPos, cutawayFlip);
      render();
      return;
    }

    if (btn.hasAttribute('data-ki-xray')) {
      xrayOn = !xrayOn;
      options.onXrayChange(xrayOn);
      render();
      return;
    }

    if (btn.hasAttribute('data-ki-spin')) {
      turntableOn = !turntableOn;
      options.onTurntableChange?.(turntableOn);
      render();
      return;
    }

    if (btn.hasAttribute('data-ki-clear-part')) {
      selectedPartId = null;
      options.onSelectPart(null);
      options.onResetView();
      render();
      return;
    }

    if (btn.hasAttribute('data-ki-collapse-parts')) {
      partsCollapsed = !partsCollapsed;
      render();
      return;
    }

    const partId = btn.dataset.kiPart;
    if (partId) {
      selectedPartId = selectedPartId === partId ? null : partId;
      options.onSelectPart(selectedPartId);
      render();
      scrollSelectedPartIntoView();
    }
  };

  // Delegated smooth input handler (updates readouts live without tearing down the slider DOM)
  const onInput = (ev: Event): void => {
    const input = ev.target as HTMLInputElement | null;
    if (!input) return;

    if (input.hasAttribute('data-ki-explode')) {
      const pct = Number(input.value);
      const rounded = Math.round(pct);
      explodeVal = Math.max(0, Math.min(1, pct / 100));
      for (const slider of root.querySelectorAll<HTMLInputElement>('[data-ki-explode]')) {
        if (slider !== input) slider.value = String(rounded);
      }
      for (const readout of root.querySelectorAll<HTMLElement>('[data-ki-explode-val]')) {
        readout.textContent = `${rounded}%`;
      }
      const yi2 = getLocaleContent(lang)?.keilimUi;
      const base2 = LABELS[baseLang(lang)];
      const t = yi2 ? { ...base2, assembleBtn: yi2.assembleBtn ?? base2.assembleBtn, explodeBtn: yi2.explodeBtn ?? base2.explodeBtn } : base2;
      for (const toggleBtn of root.querySelectorAll<HTMLButtonElement>('[data-ki-explode-toggle]')) {
        toggleBtn.textContent = explodeVal > 0.5 ? t.assembleBtn : t.explodeBtn;
        toggleBtn.classList.toggle('is-active', explodeVal > 0.05);
      }
      const assembledChip = root.querySelector<HTMLButtonElement>('[data-ki-preset="assembled"]');
      const explodedChip = root.querySelector<HTMLButtonElement>('[data-ki-preset="exploded"]');
      const isAssembled = explodeVal <= 0.05 && !xrayOn && cutawayAxis === 'off';
      const isExploded = explodeVal >= 0.85;
      if (assembledChip) {
        assembledChip.classList.toggle('is-active', isAssembled);
        assembledChip.setAttribute('aria-pressed', String(isAssembled));
      }
      if (explodedChip) {
        explodedChip.classList.toggle('is-active', isExploded);
        explodedChip.setAttribute('aria-pressed', String(isExploded));
      }
      options.onExplodeChange(explodeVal);
      return;
    }

    if (input.hasAttribute('data-ki-slice-pos')) {
      const pct = Number(input.value);
      cutawayPos = Math.max(0, Math.min(1, pct / 100));
      const readout = root.querySelector<HTMLElement>('[data-ki-slice-val]');
      if (readout) readout.textContent = `${Math.round(pct)}%`;
      options.onCutawayChange(cutawayAxis, cutawayPos, cutawayFlip);
    }
  };

  // Swipe-down / swipe-up gesture on mobile dock header bar + convertible touch/mouse live hint updates
  const onPointerDown = (ev: PointerEvent): void => {
    if (ev.pointerType === 'touch' && !isCoarsePointer()) {
      pointerOverride = 'coarse';
      syncPointerHint();
    } else if (ev.pointerType === 'mouse' && isCoarsePointer()) {
      pointerOverride = 'fine';
      syncPointerHint();
    }
    // Clear any leftover swipe suppression so a touch swipe (which emits no click) never swallows the next tap.
    suppressNextClick = false;
    const target = ev.target as HTMLElement | null;
    if (!target?.closest('[data-ki-swipe-bar]')) return;
    swipeActive = true;
    swipeStartX = ev.clientX;
    swipeStartY = ev.clientY;
  };

  const onPointerUp = (ev: PointerEvent): void => {
    if (!swipeActive) return;
    swipeActive = false;
    const dx = ev.clientX - swipeStartX;
    const dy = ev.clientY - swipeStartY;
    if (Math.abs(dy) < 34 || Math.abs(dy) <= Math.abs(dx) * 1.25) return;

    if (dy > 0) {
      // Swipe down: collapse expanded tab -> quick -> mini
      mobileDock = mobileDock === 'controls' || mobileDock === 'parts' ? 'quick' : 'mini';
      suppressNextClick = true;
      render();
    } else if (mobileDock === 'quick') {
      // Swipe up from quick bar -> expand Controls
      mobileDock = 'controls';
      suppressNextClick = true;
      render();
    }
  };

  // Reframe once the thumb is released, leaving orbit controls alone while dragging.
  const onChange = (ev: Event): void => {
    if (ev.target instanceof HTMLInputElement && ev.target.hasAttribute('data-ki-explode')) {
      options.onSelectPart(selectedPartId);
    }
  };

  const onPointerCancel = (): void => {
    swipeActive = false;
  };

  // Escape key closes Studio Mode cleanly (yielding to open HUD drawers/modals via sceneKeysBlocked).
  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!active || sceneKeysBlocked(ev)) return;
    const target = ev.target as HTMLElement | null;
    if (target?.closest?.('.ki-mobile-tab-pills[role="tablist"]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) {
      const tabs = [...root.querySelectorAll<HTMLButtonElement>('.ki-mobile-tab-pills [role="tab"]')];
      const cur = tabs.indexOf(target.closest<HTMLButtonElement>('[role="tab"]')!);
      if (cur >= 0 && tabs.length) {
        ev.preventDefault();
        ev.stopPropagation();
        const dir = baseLang(lang) === 'he' ? -1 : 1;
        const nextIdx = ev.key === 'Home' ? 0
          : ev.key === 'End' ? tabs.length - 1
            : (cur + (ev.key === 'ArrowRight' ? dir : -dir) + tabs.length) % tabs.length;
        const nextTab = tabs[nextIdx]!;
        const nextDock = nextTab.dataset.kiDockTab as 'controls' | 'parts' | undefined;
        if (nextDock && nextDock !== mobileDock) {
          mobileDock = nextDock;
          render();
          if (mobileDock === 'parts') scrollSelectedPartIntoView();
          root.querySelector<HTMLButtonElement>(`.ki-mobile-tab-pills [data-ki-dock-tab="${nextDock}"]`)?.focus({ preventScroll: true });
        } else {
          nextTab.focus({ preventScroll: true });
        }
        return;
      }
    }
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      options.onClose();
    }
  };

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointerup', onPointerUp);
  root.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('resize', syncDockBottomFraction);

  return {
    open(nextState, initialExplode = 0) {
      if (!active) {
        const current = document.activeElement;
        returnFocus = current instanceof HTMLElement && isVisibleElement(current)
          ? current
          : document.querySelector<HTMLElement>('[data-rail="views"]');
      }
      active = true;
      state = nextState;
      resetControlState();
      mobileDock = 'quick';
      explodeVal = Math.max(0, Math.min(1, initialExplode));
      render();
      scrollActiveVesselIntoView();
      (root.querySelector<HTMLElement>('.ki-close-btn') ?? root.querySelector<HTMLElement>('.ki-vessel-btn.is-active'))?.focus({ preventScroll: true });
    },
    setKli(nextState) {
      state = nextState;
      resetControlState();
      if (active) {
        render();
        scrollActiveVesselIntoView();
      }
    },
    setSelectedPart(partId) {
      selectedPartId = partId;
      if (active) {
        render();
        if (partId) scrollSelectedPartIntoView();
      }
    },
    setCompareId(id) {
      compareId = id;
      if (active) render();
    },
    setLanguage(nextLang) {
      if (lang === nextLang && renderedPack === getLocaleContent(nextLang)) return;
      lang = nextLang;
      if (active) {
        render();
        scrollActiveVesselIntoView();
      }
    },
    setAmahStandard(nextAmah) {
      if (amahStandard === nextAmah) return;
      amahStandard = nextAmah;
      if (active) {
        render();
        scrollActiveVesselIntoView();
      }
    },
    setShittah(nextShittah) {
      currentShittah = nextShittah;
      if (active) {
        render();
        scrollActiveVesselIntoView();
      }
    },
    close() {
      if (!active) return;
      active = false;
      state = null;
      resetControlState();
      turntableOn = false;
      mobileDock = 'quick';
      render();
      const back = returnFocus;
      returnFocus = null;
      if (isVisibleElement(back)) {
        back.focus({ preventScroll: true });
      } else {
        const fallback = document.querySelector<HTMLElement>('[data-rail="views"]');
        if (isVisibleElement(fallback)) fallback.focus({ preventScroll: true });
      }
    },
    get active() {
      return active;
    },
    get explode() {
      return explodeVal;
    },
    dispose() {
      active = false;
      state = null;
      syncBodyClass(false);
      syncDockBottomFraction();
      railObserver.disconnect();
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      root.removeEventListener('change', onChange);
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointerup', onPointerUp);
      root.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', syncDockBottomFraction);
      coarsePointerQuery?.removeEventListener?.('change', onPointerCapabilityChange);
      root.remove();
    },
  };
}
