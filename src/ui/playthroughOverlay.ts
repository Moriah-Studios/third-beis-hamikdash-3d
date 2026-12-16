/**
 * Sleek, compact, non-intrusive interactive Playthrough HUD card docked neatly to the bottom-start corner,
 * leaving >80% of the 3D Beis HaMikdash completely unobstructed while guiding the user through
 * eye-level Oleh Regel, Kohen, Bikkurim, Yom Kippur, and Sukkos journeys.
 */
import type { Lang } from '../data/i18n';
import {
  PLAYTHROUGHS,
  PLAYTHROUGH_SUMMARIES,
  type BilingualText,
  type PlaythroughChoice,
  type PlaythroughId,
  type PlaythroughSpec,
  type PlaythroughStep,
} from '../data/playthroughs';

export interface PlaythroughHost {
  applyStep(spec: PlaythroughSpec, step: PlaythroughStep): void;
  openSource(sourceId: string): void;
  onExit(): void;
}

export interface PlaythroughController {
  start(id: PlaythroughId): void;
  close(): void;
  setLanguage(lang: Lang): void;
  readonly active: boolean;
  readonly currentId: PlaythroughId | null;
  dispose(): void;
}

function esc(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function createPlaythroughOverlay(
  parent: HTMLElement,
  host: PlaythroughHost,
  initialLang: Lang,
): PlaythroughController {
  const root = document.createElement('aside');
  root.className = 'pt-card';
  root.hidden = true;
  root.setAttribute('aria-live', 'polite');
  parent.appendChild(root);

  let lang: Lang = initialLang;
  let spec: PlaythroughSpec | null = null;
  let stepIdx = 0;
  let picked: PlaythroughChoice | null = null;
  let completed = false;
  let collapsed = false;
  const badges: BilingualText[] = [];

  const render = (): void => {
    if (!spec) {
      root.hidden = true;
      root.innerHTML = '';
      return;
    }
    root.hidden = false;
    root.classList.toggle('is-collapsed', collapsed);
    const total = spec.steps.length;
    const isHe = lang === 'he';

    const closeLabel = isHe ? 'סיום' : 'Exit';
    const collapseLabel = collapsed ? (isHe ? 'הרחב' : 'Expand') : (isHe ? 'מזער' : 'Hide');

    if (completed) {
      const nextIdx = (PLAYTHROUGH_SUMMARIES.findIndex((s) => s.id === spec!.id) + 1) % PLAYTHROUGH_SUMMARIES.length;
      const nextSummary = PLAYTHROUGH_SUMMARIES[nextIdx]!;
      root.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(spec.roleBadge[lang])}</span>
            <span class="pt-progress">${isHe ? 'הושלם' : 'Complete'}</span>
          </div>
          <div class="pt-head-btns">
            <button type="button" class="pt-mini-btn" data-pt-close>${esc(closeLabel)}</button>
          </div>
        </div>
        <h3 class="pt-title pt-done-title">${esc(spec.completionTitle[lang])}</h3>
        <p class="pt-body">${esc(spec.completionSummary[lang])}</p>
        ${badges.length ? `<div class="pt-badges">${badges.map((b) => `<span class="pt-badge">✦ ${esc(b[lang])}</span>`).join('')}</div>` : ''}
        <div class="pt-footer">
          <button type="button" class="pt-btn pt-btn-primary" data-pt-next-journey="${nextSummary.id}">
            ${isHe ? 'המסלול הבא: ' : 'Next: '}${esc(nextSummary[lang].title)}
          </button>
          <button type="button" class="pt-btn" data-pt-replay>${isHe ? 'שחק שוב' : 'Replay'}</button>
        </div>
      `;
      return;
    }

    const step = spec.steps[stepIdx]!;
    const stepCounter = isHe ? `שלב ${stepIdx + 1} מתוך ${total}` : `Step ${stepIdx + 1} / ${total}`;
    const canAdvance = picked?.correct === true;
    const nextBtnLabel = stepIdx + 1 < total
      ? (isHe ? 'המשך לשלב הבא' : 'Continue')
      : (isHe ? 'סיום המסע' : 'Complete Journey');

    root.innerHTML = `
      <div class="pt-head">
        <div class="pt-head-meta">
          <span class="pt-role">${esc(spec.roleBadge[lang])}</span>
          <span class="pt-progress">${esc(stepCounter)}</span>
        </div>
        <div class="pt-head-btns">
          <button type="button" class="pt-mini-btn" data-pt-toggle>${esc(collapseLabel)}</button>
          <button type="button" class="pt-mini-btn" data-pt-close>${esc(closeLabel)}</button>
        </div>
      </div>
      <div class="pt-bar"><i style="width:${((stepIdx + (canAdvance ? 1 : 0.2)) / total) * 100}%"></i></div>
      ${collapsed ? `<div class="pt-collapsed-title">${esc(step.title[lang])}</div>` : `
        <div class="pt-loc">${esc(step.location[lang])}</div>
        <h3 class="pt-title">${esc(step.title[lang])}</h3>
        <p class="pt-body">${esc(step.narrative[lang])}</p>
        <div class="pt-prompt">${esc(step.prompt[lang])}</div>
        <div class="pt-choices">
          ${step.choices.map((c) => {
            const isPicked = picked?.id === c.id;
            const cls = isPicked ? (c.correct ? ' is-correct' : ' is-wrong') : (canAdvance && c.correct ? ' is-correct' : '');
            return `<button type="button" class="pt-choice${cls}" data-pt-choice="${c.id}" ${canAdvance && !isPicked ? 'disabled' : ''}>${esc(c.label[lang])}</button>`;
          }).join('')}
        </div>
        ${picked ? `
          <div class="pt-feedback ${picked.correct ? 'is-ok' : 'is-try'}">
            <p class="pt-fb-text">${esc(picked.feedback[lang])}</p>
            <div class="pt-fb-foot">
              <span class="pt-cite">${esc(picked.citation[lang])}</span>
              ${picked.sourceId ? `<button type="button" class="pt-src-link" data-pt-src="${picked.sourceId}">${isHe ? 'למקורות' : 'Sources'}</button>` : ''}
            </div>
          </div>
        ` : ''}
        ${badges.length ? `<div class="pt-badges">${badges.map((b) => `<span class="pt-badge">✦ ${esc(b[lang])}</span>`).join('')}</div>` : ''}
        ${canAdvance ? `
          <div class="pt-footer">
            <button type="button" class="pt-btn pt-btn-primary" data-pt-advance>${esc(nextBtnLabel)}</button>
          </div>
        ` : ''}
      `}
    `;
  };

  const enterStep = (idx: number): void => {
    if (!spec) return;
    stepIdx = idx;
    picked = null;
    completed = false;
    collapsed = false;
    host.applyStep(spec, spec.steps[stepIdx]!);
    render();
  };

  const start = (id: PlaythroughId): void => {
    spec = PLAYTHROUGHS[id];
    badges.length = 0;
    enterStep(0);
  };

  const close = (): void => {
    if (!spec) return;
    spec = null;
    picked = null;
    completed = false;
    badges.length = 0;
    render();
    host.onExit();
  };

  const onClick = (ev: MouseEvent): void => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if ('ptClose' in btn.dataset) {
      close();
      return;
    }
    if ('ptToggle' in btn.dataset) {
      collapsed = !collapsed;
      render();
      return;
    }
    if ('ptReplay' in btn.dataset) {
      badges.length = 0;
      enterStep(0);
      return;
    }
    if (btn.dataset.ptNextJourney) {
      start(btn.dataset.ptNextJourney as PlaythroughId);
      return;
    }
    if (btn.dataset.ptSrc) {
      host.openSource(btn.dataset.ptSrc);
      return;
    }
    if ('ptAdvance' in btn.dataset) {
      if (stepIdx + 1 < spec.steps.length) {
        enterStep(stepIdx + 1);
      } else {
        completed = true;
        render();
      }
      return;
    }
    const choiceId = btn.dataset.ptChoice;
    if (choiceId) {
      const step = spec.steps[stepIdx]!;
      const chosen = step.choices.find((c) => c.id === choiceId);
      if (!chosen) return;
      picked = chosen;
      if (chosen.correct && chosen.badge && !badges.some((b) => b.en === chosen.badge!.en)) {
        badges.push(chosen.badge);
      }
      render();
    }
  };
  root.addEventListener('click', onClick);

  return {
    start,
    close,
    setLanguage(next: Lang) {
      lang = next;
      if (spec) render();
    },
    get active() { return spec !== null; },
    get currentId() { return spec?.id ?? null; },
    dispose() {
      root.removeEventListener('click', onClick);
      root.remove();
    },
  };
}
