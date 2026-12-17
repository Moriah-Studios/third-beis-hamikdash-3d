/**
 * Floating 3D Keilim Inspector Studio HUD Overlay.
 *
 * Lazy-loaded alongside `src/builders/keilimInspector.ts`.
 * Provides vessel quick-switch pills, Exploded View slider/toggle, X/Y/Z Cutaway Slicing
 * with depth & flip controls, X-Ray Shell & Turntable toggles, and an interactive Halachic
 * Parts Breakdown panel with Torah dimensions and citations.
 *
 * Uses `.ki-*` CSS classes styled in `src/styles/main.css`, full ARIA labeling, RTL/LTR
 * `dir` awareness, Escape-to-close keyboard handling, and 100% pure Hebrew in `he`.
 */
import type { Lang } from '../data/i18n';
import {
  INSPECTABLE_KEILIM,
  type CutawayAxis,
  type InspectableKliId,
  type KliInspectionState,
} from '../builders/keilimInspector';

export interface KeilimInspectorUiOptions {
  /** Container element for the floating overlay. Defaults to `document.body`. */
  readonly parent?: HTMLElement;
  /** Initial UI language (`'en'` or `'he'`). Defaults to `'en'`. */
  readonly initialLang?: Lang;
  onSelectKli(id: InspectableKliId): void;
  onExplodeChange(value: number): void;
  onCutawayChange(axis: CutawayAxis, pos: number, flip: boolean): void;
  onXrayChange(on: boolean): void;
  onTurntableChange?(on: boolean): void;
  onSelectPart(partId: string | null): void;
  onResetView(): void;
  onOpenSource(sourceId: string): void;
  onClose(): void;
}

export interface KeilimInspectorUi {
  open(state: KliInspectionState, initialExplode?: number): void;
  setKli(state: KliInspectionState): void;
  setSelectedPart(partId: string | null): void;
  setLanguage(lang: Lang): void;
  close(): void;
  readonly active: boolean;
  dispose(): void;
}

const LABELS = {
  en: {
    dialogLabel: '3D Sacred Vessels Studio Inspector',
    studioBadge: '3D Keilim Studio',
    vesselSwitcher: 'Choose sacred vessel',
    resetView: 'Reset View',
    fullSource: 'Full Torah Source',
    exitStudio: 'Exit Studio',
    controlsLabel: 'Inspection controls',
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
    turntable: 'Spin',
    partsHeading: 'Halachic Parts Breakdown',
    partsCount: (n: number) => `${n} parts`,
    showAll: 'Show All',
    shellBadge: 'Shell',
    measureLabel: 'Dimensions',
    sourceLabel: 'Torah Source',
    collapseParts: 'Toggle parts list',
    studioHint: 'Drag to orbit · Scroll to zoom · Click any part to inspect',
  },
  he: {
    dialogLabel: 'מעבדת כלי המקדש בתלת־ממד',
    studioBadge: 'מעבדת כלי המקדש',
    vesselSwitcher: 'בחירת כלי מקדש',
    resetView: 'איפוס מבט',
    fullSource: 'מקורות מלאים',
    exitStudio: 'יציאה',
    controlsLabel: 'כלי בחינה וחתך',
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
    turntable: 'סיבוב',
    partsHeading: 'פירוט חלקי הכלי בהלכה',
    partsCount: (n: number) => `${n} חלקים`,
    showAll: 'הצג הכול',
    shellBadge: 'מעטפת',
    measureLabel: 'מידות',
    sourceLabel: 'מקור בהלכה',
    collapseParts: 'פתיחה או סגירה של רשימת החלקים',
    studioHint: 'גררו לסיבוב · גללו לתקריב · לחצו על חלק להתמקדות',
  },
} as const;

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function createKeilimInspectorUi(options: KeilimInspectorUiOptions): KeilimInspectorUi {
  const hostParent = options.parent ?? document.body;

  const root = document.createElement('section');
  root.className = 'ki-overlay';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'false');
  root.hidden = true;
  hostParent.appendChild(root);

  let lang: Lang = options.initialLang ?? 'en';
  let active = false;
  let state: KliInspectionState | null = null;
  let explodeVal = 0;
  let cutawayAxis: CutawayAxis = 'off';
  let cutawayPos = 0.5;
  let cutawayFlip = false;
  let xrayOn = false;
  let turntableOn = false;
  let selectedPartId: string | null = null;
  let partsCollapsed = false;

  const syncBodyClass = (on: boolean): void => {
    document.body.classList.toggle('keilim-studio-active', on);
  };

  const resetControlState = (): void => {
    explodeVal = 0;
    cutawayAxis = 'off';
    cutawayPos = 0.5;
    cutawayFlip = false;
    xrayOn = false;
    selectedPartId = null;
  };

  const render = (): void => {
    if (!active || !state) {
      root.hidden = true;
      root.innerHTML = '';
      syncBodyClass(false);
      return;
    }

    const t = LABELS[lang];
    const isHe = lang === 'he';
    const { kli, parts } = state;
    const explodePct = Math.round(explodeVal * 100);
    const slicePct = Math.round(cutawayPos * 100);
    const hasXrayParts = parts.some((p) => p.xrayShell);

    root.hidden = false;
    root.dir = isHe ? 'rtl' : 'ltr';
    root.setAttribute('aria-label', t.dialogLabel);
    syncBodyClass(true);

    const vesselPillsHtml = INSPECTABLE_KEILIM.map((k) => {
      const isCurrent = k.id === kli.id;
      return `<button type="button" class="ki-vessel-btn${isCurrent ? ' is-active' : ''}" data-ki-kli="${k.id}" aria-pressed="${isCurrent}">${esc(k.shortTitle[lang])}</button>`;
    }).join('');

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

    const partsHtml = parts
      .map((part) => {
        const isSel = selectedPartId === part.id;
        return `
          <div class="ki-part-card${isSel ? ' is-selected' : ''}" data-ki-part-card="${esc(part.id)}">
            <button type="button" class="ki-part-trigger" data-ki-part="${esc(part.id)}" aria-expanded="${isSel}">
              <span class="ki-part-title">${esc(part.name[lang])}</span>
              <span class="ki-part-meta">
                ${part.xrayShell ? `<span class="ki-shell-tag">${esc(t.shellBadge)}</span>` : ''}
                <span class="ki-part-chevron" aria-hidden="true">${isSel ? '▾' : isHe ? '◂' : '▸'}</span>
              </span>
            </button>
            ${
              isSel
                ? `<div class="ki-part-body">
                    <div class="ki-part-measure">
                      <span class="ki-part-label">${esc(t.measureLabel)}</span>
                      <span>${esc(part.measure[lang])}</span>
                    </div>
                    <p class="ki-part-detail">${esc(part.detail[lang])}</p>
                    <div class="ki-part-cite">
                      <span class="ki-part-label">${esc(t.sourceLabel)}</span>
                      <span>${esc(part.citation[lang])}</span>
                    </div>
                  </div>`
                : ''
            }
          </div>`;
      })
      .join('');

    root.innerHTML = `
      <header class="ki-header">
        <div class="ki-header-top">
          <div class="ki-title-group">
            <div class="ki-title-row">
              <span class="ki-badge">${esc(t.studioBadge)}</span>
              <span class="ki-measure-pill">${esc(kli.measure[lang])}</span>
            </div>
            <h2 class="ki-title">${esc(kli.title[lang])}${isHe ? '' : ` <span class="ki-title-he" lang="he">${esc(kli.title.he)}</span>`}</h2>
            <p class="ki-subtitle">${esc(kli.subtitle[lang])}</p>
          </div>
          <div class="ki-header-actions">
            <button type="button" class="ki-action-btn" data-ki-reset>${esc(t.resetView)}</button>
            <button type="button" class="ki-action-btn ki-action-gold" data-ki-source="${esc(kli.sourceId)}">${esc(t.fullSource)}</button>
            <button type="button" class="ki-close-btn" data-ki-close aria-label="${esc(t.exitStudio)}" title="${esc(t.exitStudio)}">
              <span>${esc(t.exitStudio)}</span>
              <span aria-hidden="true">×</span>
            </button>
          </div>
        </div>
        <nav class="ki-vessel-tabs" aria-label="${esc(t.vesselSwitcher)}">
          ${vesselPillsHtml}
        </nav>
      </header>

      <aside class="ki-controls" aria-label="${esc(t.controlsLabel)}">
        <div class="ki-control-group">
          <div class="ki-control-head">
            <label class="ki-control-label" for="ki-explode-slider">${esc(t.explodeTitle)}</label>
            <span class="ki-value" data-ki-explode-val>${explodePct}%</span>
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
            ${cutawayAxis !== 'off' ? `<span class="ki-value" data-ki-slice-val>${slicePct}%</span>` : ''}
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

        <p class="ki-hint">${esc(t.studioHint)}</p>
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
              class="ki-collapse-btn"
              data-ki-collapse-parts
              aria-expanded="${!partsCollapsed}"
              aria-label="${esc(t.collapseParts)}"
            >${partsCollapsed ? '+' : '−'}</button>
          </div>
        </div>
        <div class="ki-parts-list">
          ${partsHtml}
        </div>
        <div class="ki-parts-footer">
          <p class="ki-kli-summary">${esc(kli.summary[lang])}</p>
          <span class="ki-kli-cite">${esc(kli.citation[lang])}</span>
        </div>
      </aside>
    `;
  };

  // Delegated click handler
  const onClick = (ev: MouseEvent): void => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const btn = target.closest<HTMLElement>('button');
    if (!btn) return;

    const kliId = btn.dataset.kiKli as InspectableKliId | undefined;
    if (kliId && state && kliId !== state.kli.id) {
      resetControlState();
      options.onSelectKli(kliId);
      return;
    }

    if (btn.hasAttribute('data-ki-close')) {
      options.onClose();
      return;
    }

    if (btn.hasAttribute('data-ki-reset')) {
      selectedPartId = null;
      options.onSelectPart(null);
      options.onResetView();
      render();
      return;
    }

    const srcId = btn.dataset.kiSource;
    if (srcId) {
      options.onOpenSource(srcId);
      return;
    }

    if (btn.hasAttribute('data-ki-explode-toggle')) {
      explodeVal = explodeVal > 0.5 ? 0 : 1;
      options.onExplodeChange(explodeVal);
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
      // Keep the newly expanded card comfortably in view inside the scrollable list
      if (selectedPartId) {
        const card = root.querySelector<HTMLElement>(`[data-ki-part-card="${CSS.escape(selectedPartId)}"]`);
        card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  };

  // Delegated smooth input handler (updates readouts live without tearing down the slider DOM)
  const onInput = (ev: Event): void => {
    const input = ev.target as HTMLInputElement | null;
    if (!input) return;

    if (input.hasAttribute('data-ki-explode')) {
      const pct = Number(input.value);
      explodeVal = Math.max(0, Math.min(1, pct / 100));
      const readout = root.querySelector<HTMLElement>('[data-ki-explode-val]');
      if (readout) readout.textContent = `${Math.round(pct)}%`;
      const toggleBtn = root.querySelector<HTMLButtonElement>('[data-ki-explode-toggle]');
      if (toggleBtn) {
        const t = LABELS[lang];
        toggleBtn.textContent = explodeVal > 0.5 ? t.assembleBtn : t.explodeBtn;
        toggleBtn.classList.toggle('is-active', explodeVal > 0.05);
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

  // Escape key closes Studio Mode cleanly
  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!active) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      options.onClose();
    }
  };

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  window.addEventListener('keydown', onKeyDown, true);

  return {
    open(nextState, initialExplode = 0) {
      active = true;
      state = nextState;
      resetControlState();
      explodeVal = Math.max(0, Math.min(1, initialExplode));
      render();
    },
    setKli(nextState) {
      state = nextState;
      resetControlState();
      if (active) render();
    },
    setSelectedPart(partId) {
      selectedPartId = partId;
      if (active) render();
    },
    setLanguage(nextLang) {
      if (lang === nextLang) return;
      lang = nextLang;
      if (active) render();
    },
    close() {
      if (!active) return;
      active = false;
      state = null;
      resetControlState();
      turntableOn = false;
      render();
    },
    get active() {
      return active;
    },
    dispose() {
      active = false;
      state = null;
      syncBodyClass(false);
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      window.removeEventListener('keydown', onKeyDown, true);
      root.remove();
    },
  };
}
