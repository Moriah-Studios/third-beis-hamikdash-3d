/**
 * Living-World Interactive Playthrough HUD ("Walk in Their Footsteps").
 *
 * Supports three live-switchable modes:
 *  - `first_person` (default): eye-level walking (WASD / Arrows / touch joystick / Auto-Walk) with
 *    live 3D NPCs, animals, surroundings, directional compass bar, and E / click-to-interact.
 *  - `overhead`: elevated 3rd-person follow-cam showing your animated 3D avatar in halachic or
 *    period-appropriate attire (including Modern-Day Frum Yom Tov dress in Bayis Shlishi!)
 *    plus carried/following items (Paschal lamb, Bikkurim basket, Shiloach flask, silver machtah).
 *  - `story`: optional click-through guided camera-fly mode for quick reading without walking.
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { Vec3 } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import type { Lang } from '../data/i18n';
import type { WalkPerspective } from '../cinematic/flythrough';
import {
  PLAYTHROUGHS,
  PLAYTHROUGH_SUMMARIES,
  type BilingualText,
  type PlaythroughChoice,
  type PlaythroughId,
  type PlaythroughSpec,
  type PlaythroughStep,
} from '../data/playthroughs';
import {
  ERA_SHORT_LABELS,
  getBystanderDirection,
  getDressNote,
  getEraStepContext,
  PLAYTHROUGH_META,
  resolveStepLayout,
  STEP_INTERACTIONS,
  type JourneyBystander,
  type PlayerPropId,
  type StepWorldLayout,
} from '../data/playthroughWorldData';
import type { InteractableInfo, PlaythroughWorldState } from '../builders/playthroughWorld';

export type PlaythroughPlayMode = 'first_person' | 'overhead' | 'story';

export interface PlaythroughHost {
  applyScene(opts: {
    spec: PlaythroughSpec;
    step: PlaythroughStep;
    stepIdx: number;
    era: TempleEraId;
    mode: PlaythroughPlayMode;
    layout: StepWorldLayout;
    worldState: PlaythroughWorldState;
    repositionWalker: boolean;
  }): void;
  setWalkPerspective(perspective: WalkPerspective): void;
  startAutoWalk(waypointsAmos: readonly (readonly [number, number])[], stopRadiusAmos: number, onArrive?: () => void): void;
  cancelAutoWalk(): void;
  openSource(sourceId: string): void;
  onExit(): void;
}

export interface PlaythroughController {
  start(id: PlaythroughId, eraOverride?: TempleEraId): void;
  close(): void;
  setLanguage(lang: Lang): void;
  setMode(mode: PlaythroughPlayMode): void;
  setEra(era: TempleEraId): void;
  /** Interact with the active station or a specific bystander (from 3D click or E key). */
  interact(target?: InteractableInfo): void;
  /** Live per-frame HUD compass & proximity prompt updater (cheap, only writes DOM when text changes). */
  updateProximity(opts: {
    feetAmos: Vec3;
    yaw: number;
    autoWalking: boolean;
    nearest: { info: InteractableInfo; distAmos: number } | null;
    stationPos: Vec3 | null;
  }): void;
  readonly active: boolean;
  readonly currentId: PlaythroughId | null;
  readonly currentEra: TempleEraId | null;
  readonly currentMode: PlaythroughPlayMode;
  readonly dialogueOpen: boolean;
  dispose(): void;
}

function esc(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function relativeArrow(playerAmos: Vec3, yaw: number, targetAmos: Vec3): { arrow: string; distM: number } {
  const dx = targetAmos[0] - playerAmos[0];
  const dz = targetAmos[2] - playerAmos[2];
  const distM = Math.max(0, Math.round(Math.hypot(dx, dz) * 0.48));
  if (distM <= 2) return { arrow: '◉', distM };
  // Camera forward vector is (-sin(yaw), -cos(yaw)); right vector is (cos(yaw), -sin(yaw))
  const fwd = dx * -Math.sin(yaw) + dz * -Math.cos(yaw);
  const right = dx * Math.cos(yaw) + dz * -Math.sin(yaw);
  const ang = Math.atan2(right, fwd); // 0 = straight ahead, +PI/2 = right, -PI/2 = left
  const oct = Math.round(ang / (Math.PI / 4));
  const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'] as const;
  return { arrow: arrows[((oct % 8) + 8) % 8]!, distM };
}

export function createPlaythroughOverlay(
  parent: HTMLElement,
  host: PlaythroughHost,
  initialLang: Lang,
): PlaythroughController {
  const wrap = document.createElement('div');
  wrap.className = 'pt-layer';
  wrap.hidden = true;
  parent.appendChild(wrap);

  // 1. Sleek Top Compass & Mode/Era Bar
  const compass = document.createElement('div');
  compass.className = 'pt-compass';
  wrap.appendChild(compass);

  // 2. Bottom-Center Floating Interaction Prompt Pill + tiny controls hint
  const promptWrap = document.createElement('div');
  promptWrap.className = 'pt-prompt-wrap';
  wrap.appendChild(promptWrap);

  const interactBtn = document.createElement('button');
  interactBtn.type = 'button';
  interactBtn.className = 'pt-interact-pill';
  interactBtn.hidden = true;
  promptWrap.appendChild(interactBtn);

  const controlsHint = document.createElement('div');
  controlsHint.className = 'pt-walk-hint';
  promptWrap.appendChild(controlsHint);

  // 3. Compact Dialogue / Story / Bystander Card (bottom-start; hidden while freely walking!)
  const card = document.createElement('aside');
  card.className = 'pt-card';
  card.hidden = true;
  card.setAttribute('aria-live', 'polite');
  wrap.appendChild(card);

  let lang: Lang = initialLang;
  let spec: PlaythroughSpec | null = null;
  let era: TempleEraId = 'bayis_sheni';
  let mode: PlaythroughPlayMode = 'first_person';
  let stepIdx = 0;
  let picked: PlaythroughChoice | null = null;
  let completed = false;
  let collapsed = false;
  let stationOpen = false;
  let openBystander: JourneyBystander | null = null;
  let isAutoWalking = false;
  let lastFeet: Vec3 = [0, 0, 0];
  let lastStationPos: Vec3 | null = null;
  let nearestTarget: { info: InteractableInfo; distAmos: number } | null = null;
  const badges: BilingualText[] = [];
  const props = new Set<PlayerPropId>();

  // Cached DOM refs inside compass for zero-thrash live distance updates
  let compassDistEl: HTMLElement | null = null;
  let compassAutoBtn: HTMLButtonElement | null = null;
  let lastDistText = '';
  let lastPillText = '';

  const worldState = (): PlaythroughWorldState => ({
    specId: spec!.id,
    era,
    stepIdx,
    props,
    completed,
  });

  const renderControlsHint = (): void => {
    if (!spec || mode === 'story' || stationOpen || completed) {
      controlsHint.hidden = true;
      return;
    }
    controlsHint.hidden = false;
    controlsHint.textContent = lang === 'he'
      ? (mode === 'overhead'
        ? 'חיצים להליכה · לחיצה על הרצפה לצעידה · גרירה לסיבוב · לחיצה על אנשים לשיחה'
        : 'חיצים להליכה · גרירה למבט סביב · לחיצה על אנשים וחפצים לאינטראקציה')
      : (mode === 'overhead'
        ? 'WASD / Arrows walk · Click ground to walk · Drag to orbit · Click people or press E'
        : 'WASD / Arrows walk · Drag to look · Press E or Click people & objects to interact');
  };

  const renderCompass = (): void => {
    if (!spec) {
      compass.innerHTML = '';
      compassDistEl = null;
      compassAutoBtn = null;
      return;
    }
    const isHe = lang === 'he';
    const meta = PLAYTHROUGH_META[spec.id];
    const step = spec.steps[stepIdx]!;
    const interact = STEP_INTERACTIONS[spec.id][stepIdx]!;
    const total = spec.steps.length;
    const dress = getDressNote(meta.role, era, props.has('bigdei_lavan'));

    const eraOptions = meta.availableEras.map((e) =>
      `<option value="${e}"${e === era ? ' selected' : ''}>${esc(ERA_SHORT_LABELS[e][lang])}</option>`,
    ).join('');

    const stepLabel = completed
      ? (isHe ? 'המסע הושלם!' : 'Journey Complete!')
      : `${interact.actionVerb[lang]} — ${interact.actorName[lang]}`;

    const modeBtn = (m: PlaythroughPlayMode, en: string, he: string) =>
      `<button type="button" class="pt-mode-btn${mode === m ? ' is-active' : ''}" data-pt-mode="${m}" aria-pressed="${mode === m}">${esc(isHe ? he : en)}</button>`;

    compass.innerHTML = `
      <div class="pt-compass-row">
        <div class="pt-compass-left">
          <span class="pt-role">${esc(spec.roleBadge[lang])}</span>
          <span class="pt-progress">${isHe ? `${stepIdx + 1}/${total}` : `${stepIdx + 1}/${total}`}</span>
          <select class="pt-era-select" data-pt-era aria-label="${isHe ? 'בחר תקופה' : 'Choose Era'}">${eraOptions}</select>
        </div>
        <div class="pt-compass-mid">
          <span class="pt-compass-dist" data-pt-dist>${esc(lastDistText || (isHe ? '● קרוב' : '● Nearby'))}</span>
          <span class="pt-compass-obj">${esc(stepLabel)}</span>
        </div>
        <div class="pt-compass-right">
          <div class="pt-mode-group" role="group" aria-label="${isHe ? 'מצב תצוגה' : 'Play Mode'}">
            ${modeBtn('first_person', '1st Person', 'גוף ראשון')}
            ${modeBtn('overhead', 'Overhead', 'מבט על')}
            ${modeBtn('story', 'Story', 'סיפור')}
          </div>
          ${mode !== 'story' && !completed ? `
            <button type="button" class="pt-mini-btn pt-auto-btn${isAutoWalking ? ' is-walking' : ''}" data-pt-autowalk>
              ${esc(isAutoWalking ? (isHe ? 'עצור' : 'Stop') : (isHe ? 'הלך ליעד' : 'Walk There'))}
            </button>
          ` : ''}
          <button type="button" class="pt-mini-btn" data-pt-close>${esc(isHe ? 'סיום' : 'Exit')}</button>
        </div>
      </div>
      <div class="pt-compass-sub">
        <span class="pt-dress-note">${esc(dress[lang])}</span>
        ${badges.length ? `<span class="pt-inv-inline">${badges.map((b) => `<i class="pt-badge">• ${esc(b[lang])}</i>`).join('')}</span>` : ''}
      </div>
    `;
    compassDistEl = compass.querySelector('[data-pt-dist]');
    compassAutoBtn = compass.querySelector('[data-pt-autowalk]');
    // Keep reference to step title for screen readers
    compass.setAttribute('aria-label', step.title[lang]);
  };

  const renderCard = (): void => {
    if (!spec) {
      card.hidden = true;
      card.innerHTML = '';
      return;
    }
    const isHe = lang === 'he';

    // Completion card (always visible once completed)
    if (completed) {
      card.hidden = false;
      card.classList.remove('is-collapsed');
      const nextIdx = (PLAYTHROUGH_SUMMARIES.findIndex((s) => s.id === spec!.id) + 1) % PLAYTHROUGH_SUMMARIES.length;
      const nextSummary = PLAYTHROUGH_SUMMARIES[nextIdx]!;
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(spec.roleBadge[lang])}</span>
            <span class="pt-progress">${isHe ? 'הושלם' : 'Complete'}</span>
          </div>
          <div class="pt-head-btns">
            <button type="button" class="pt-mini-btn" data-pt-close>${esc(isHe ? 'סיום' : 'Exit')}</button>
          </div>
        </div>
        <h3 class="pt-title pt-done-title">${esc(spec.completionTitle[lang])}</h3>
        <p class="pt-body">${esc(spec.completionSummary[lang])}</p>
        ${badges.length ? `<div class="pt-badges">${badges.map((b) => `<span class="pt-badge">• ${esc(b[lang])}</span>`).join('')}</div>` : ''}
        <div class="pt-footer">
          <button type="button" class="pt-btn pt-btn-primary" data-pt-next-journey="${nextSummary.id}">
            ${isHe ? 'המסלול הבא: ' : 'Next: '}${esc(nextSummary[lang].title)}
          </button>
          <button type="button" class="pt-btn" data-pt-replay>${isHe ? 'שחק שוב' : 'Replay'}</button>
        </div>
      `;
      return;
    }

    // Bystander speech & live halachic/historical directions bubble
    if (openBystander && !stationOpen && mode !== 'story') {
      const b = openBystander;
      const dir = getBystanderDirection(b, spec.id, stepIdx, era, lastFeet, lastStationPos);
      card.hidden = false;
      card.classList.remove('is-collapsed');
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(b.role[lang])}</span>
          </div>
          <div class="pt-head-btns">
            <button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(isHe ? 'סגור' : 'Close')}</button>
          </div>
        </div>
        <h3 class="pt-title">${esc(b.name[lang])}</h3>
        <p class="pt-body">${esc(b.speech[lang])}</p>
        ${dir ? `<p class="pt-dir-box">${esc(dir[lang])}</p>` : ''}
        <div class="pt-fb-foot">
          <span class="pt-cite">${esc(b.citation[lang])}</span>
          <div class="pt-head-btns">
            ${b.sourceId ? `<button type="button" class="pt-src-link" data-pt-src="${b.sourceId}">${isHe ? 'למקורות' : 'Sources'}</button>` : ''}
            ${dir ? `<button type="button" class="pt-btn pt-btn-primary pt-btn-sm" data-pt-follow-dir>${esc(isHe ? 'צעד לפי ההכוונה' : 'Follow Directions')}</button>` : ''}
          </div>
        </div>
      `;
      return;
    }

    // In first-person or overhead walking mode, keep card hidden until the user interacts!
    if (mode !== 'story' && !stationOpen) {
      card.hidden = true;
      card.innerHTML = '';
      return;
    }

    card.hidden = false;
    card.classList.toggle('is-collapsed', collapsed);
    const step = spec.steps[stepIdx]!;
    const interact = STEP_INTERACTIONS[spec.id][stepIdx]!;
    const eraNote = getEraStepContext(spec.id, stepIdx, era);
    const total = spec.steps.length;
    const canAdvance = picked?.correct === true;
    const nextBtnLabel = stepIdx + 1 < total
      ? (mode === 'story' ? (isHe ? 'המשך לשלב הבא' : 'Continue') : (isHe ? 'המשך ללכת לשלב הבא' : 'Continue Walking'))
      : (isHe ? 'סיום המסע' : 'Complete Journey');

    card.innerHTML = `
      <div class="pt-head">
        <div class="pt-head-meta">
          <span class="pt-role">${esc(interact.actorName[lang])}</span>
          <span class="pt-progress">${isHe ? `שלב ${stepIdx + 1} מתוך ${total}` : `Step ${stepIdx + 1} / ${total}`}</span>
        </div>
        <div class="pt-head-btns">
          ${mode === 'story'
            ? `<button type="button" class="pt-mini-btn" data-pt-toggle>${esc(collapsed ? (isHe ? 'הרחב' : 'Expand') : (isHe ? 'מזער' : 'Hide'))}</button>`
            : `<button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(isHe ? 'חזור להליכה' : 'Keep Walking')}</button>`}
        </div>
      </div>
      <div class="pt-bar"><i style="width:${((stepIdx + (canAdvance ? 1 : 0.2)) / total) * 100}%"></i></div>
      ${collapsed && mode === 'story' ? `<div class="pt-collapsed-title">${esc(step.title[lang])}</div>` : `
        <div class="pt-loc">${esc(era === PLAYTHROUGH_META[spec.id].defaultEra ? `${step.location[lang]} · ${ERA_SHORT_LABELS[era][lang]}` : ERA_SHORT_LABELS[era][lang])}</div>
        <h3 class="pt-title">${esc(step.title[lang])}</h3>
        <p class="pt-body">${esc(mode === 'story' ? step.narrative[lang] : interact.greeting[lang])}</p>
        ${eraNote ? `<p class="pt-dir-box">${esc(eraNote[lang])}</p>` : ''}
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
        ${canAdvance ? `
          <div class="pt-footer">
            <button type="button" class="pt-btn pt-btn-primary" data-pt-advance>${esc(nextBtnLabel)}</button>
          </div>
        ` : ''}
      `}
    `;
  };

  const renderAll = (): void => {
    wrap.hidden = !spec;
    document.body.classList.toggle('pt-active', spec !== null);
    renderCompass();
    renderCard();
    renderControlsHint();
    if (!spec || mode === 'story' || stationOpen || completed || !nearestTarget) {
      interactBtn.hidden = true;
    }
  };

  const applyCurrentScene = (repositionWalker: boolean): void => {
    if (!spec) return;
    const step = spec.steps[stepIdx]!;
    const layout = resolveStepLayout(spec.id, stepIdx, era);
    host.applyScene({
      spec,
      step,
      stepIdx,
      era,
      mode,
      layout,
      worldState: worldState(),
      repositionWalker,
    });
  };

  const enterStep = (idx: number, repositionWalker: boolean): void => {
    if (!spec) return;
    stepIdx = idx;
    picked = null;
    completed = false;
    collapsed = false;
    stationOpen = mode === 'story';
    openBystander = null;
    applyCurrentScene(repositionWalker);
    renderAll();
  };

  const start = (id: PlaythroughId, eraOverride?: TempleEraId): void => {
    spec = PLAYTHROUGHS[id];
    const meta = PLAYTHROUGH_META[id];
    era = eraOverride && meta.availableEras.includes(eraOverride) ? eraOverride : meta.defaultEra;
    badges.length = 0;
    props.clear();
    isAutoWalking = false;
    lastDistText = '';
    lastPillText = '';
    nearestTarget = null;
    enterStep(0, true);
  };

  const close = (): void => {
    if (!spec) return;
    spec = null;
    picked = null;
    completed = false;
    stationOpen = false;
    openBystander = null;
    isAutoWalking = false;
    nearestTarget = null;
    badges.length = 0;
    props.clear();
    host.cancelAutoWalk();
    renderAll();
    host.onExit();
  };

  const setMode = (next: PlaythroughPlayMode): void => {
    if (next === mode) return;
    const wasStory = mode === 'story';
    mode = next;
    if (!spec) return;
    if (next === 'story') {
      host.cancelAutoWalk();
      stationOpen = true;
      openBystander = null;
      applyCurrentScene(false);
    } else if (wasStory) {
      stationOpen = false;
      openBystander = null;
      applyCurrentScene(true);
    } else {
      host.setWalkPerspective(next);
    }
    renderAll();
  };

  const setEra = (nextEra: TempleEraId): void => {
    if (!spec) return;
    const meta = PLAYTHROUGH_META[spec.id];
    if (!meta.availableEras.includes(nextEra) || nextEra === era) return;
    era = nextEra;
    host.cancelAutoWalk();
    openBystander = null;
    applyCurrentScene(true);
    renderAll();
  };

  const triggerAutoWalkToStation = (): void => {
    if (!spec || completed || mode === 'story') return;
    const layout = resolveStepLayout(spec.id, stepIdx, era);
    stationOpen = false;
    openBystander = null;
    host.startAutoWalk(layout.autoWalkVia, Math.min(4.2, layout.interactRadius * 0.6), () => {
      stationOpen = true;
      renderAll();
    });
    isAutoWalking = true;
    renderAll();
  };

  const interact = (target?: InteractableInfo): void => {
    if (!spec || completed) return;
    const chosen = target ?? nearestTarget?.info ?? null;
    if (!chosen) return;
    if (chosen.kind === 'station') {
      host.cancelAutoWalk();
      openBystander = null;
      stationOpen = true;
      renderAll();
      return;
    }
    if (chosen.kind === 'bystander' && chosen.bystander) {
      host.cancelAutoWalk();
      stationOpen = false;
      openBystander = chosen.bystander;
      renderAll();
    }
  };

  const updateProximity: PlaythroughController['updateProximity'] = ({
    feetAmos, yaw, autoWalking, nearest, stationPos,
  }) => {
    if (!spec) return;
    lastFeet = feetAmos;
    lastStationPos = stationPos;
    nearestTarget = nearest;

    if (autoWalking !== isAutoWalking) {
      isAutoWalking = autoWalking;
      if (compassAutoBtn) {
        compassAutoBtn.classList.toggle('is-walking', isAutoWalking);
        compassAutoBtn.textContent = isAutoWalking
          ? (lang === 'he' ? 'עצור' : 'Stop')
          : (lang === 'he' ? 'הלך ליעד' : 'Walk There');
      }
    }

    // Update live directional arrow & distance in top bar
    if (compassDistEl && stationPos && !completed) {
      const { arrow, distM } = relativeArrow(feetAmos, yaw, stationPos);
      const nextText = distM <= 3
        ? (lang === 'he' ? '◉ הגעת!' : '◉ Arrived!')
        : (lang === 'he' ? `${arrow} ${distM} מ׳` : `${arrow} ${distM} m`);
      if (nextText !== lastDistText) {
        lastDistText = nextText;
        compassDistEl.textContent = nextText;
      }
    }

    // Update floating bottom-center interact pill
    const showPill = mode !== 'story' && !stationOpen && !completed && nearest !== null;
    interactBtn.hidden = !showPill;
    if (showPill && nearest) {
      const { info } = nearest;
      const pillText = lang === 'he'
        ? `• ${info.verb.he} — ${info.name.he}`
        : `[E] ${info.verb.en} — ${info.name.en}`;
      if (pillText !== lastPillText) {
        lastPillText = pillText;
        interactBtn.textContent = pillText;
      }
    }

    // Auto-dismiss bystander speech bubble if user walks far away (>18 amos)
    if (openBystander) {
      const d = Math.hypot(openBystander.posAmos[0] - feetAmos[0], openBystander.posAmos[1] - feetAmos[2]);
      if (d > 20) {
        openBystander = null;
        renderCard();
      }
    }
  };

  // Event listeners
  interactBtn.addEventListener('click', () => interact());

  compass.addEventListener('change', (ev) => {
    const sel = (ev.target as HTMLElement | null)?.closest<HTMLSelectElement>('select[data-pt-era]');
    if (sel) setEra(sel.value as TempleEraId);
  });

  wrap.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if (btn === interactBtn) return;

    if ('ptClose' in btn.dataset) {
      close();
      return;
    }
    if ('ptDismiss' in btn.dataset) {
      stationOpen = false;
      openBystander = null;
      renderAll();
      return;
    }
    if ('ptToggle' in btn.dataset) {
      collapsed = !collapsed;
      renderCard();
      return;
    }
    if (btn.dataset.ptMode) {
      setMode(btn.dataset.ptMode as PlaythroughPlayMode);
      return;
    }
    if ('ptAutowalk' in btn.dataset) {
      if (isAutoWalking) {
        host.cancelAutoWalk();
        isAutoWalking = false;
        renderCompass();
      } else {
        triggerAutoWalkToStation();
      }
      return;
    }
    if ('ptFollowDir' in btn.dataset) {
      triggerAutoWalkToStation();
      return;
    }
    if ('ptReplay' in btn.dataset) {
      badges.length = 0;
      props.clear();
      enterStep(0, true);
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
        // Keep the player standing right where they are when walking freely (don't teleport unless in Story mode!)
        enterStep(stepIdx + 1, mode === 'story');
      } else {
        completed = true;
        stationOpen = true;
        applyCurrentScene(false);
        renderAll();
      }
      return;
    }
    const choiceId = btn.dataset.ptChoice;
    if (choiceId) {
      const step = spec.steps[stepIdx]!;
      const chosen = step.choices.find((c) => c.id === choiceId);
      if (!chosen) return;
      picked = chosen;
      if (chosen.correct) {
        if (chosen.badge && !badges.some((b) => b.en === chosen.badge!.en)) {
          badges.push(chosen.badge);
        }
        const grant = STEP_INTERACTIONS[spec.id][stepIdx]?.grantProp;
        if (grant && !props.has(grant)) {
          props.add(grant);
          // Immediately refresh 3D player avatar so the lamb / basket / flask / Bigdei Lavan appears right away!
          applyCurrentScene(false);
        }
      }
      renderAll();
    }
  });

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!spec || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const t = ev.target as HTMLElement | null;
    if (t?.closest?.('input, select, textarea')) return;
    if (ev.code === 'KeyE' && mode !== 'story' && !stationOpen && !completed && nearestTarget) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      interact(nearestTarget.info);
    } else if (ev.code === 'Escape' && (stationOpen || openBystander) && mode !== 'story') {
      ev.preventDefault();
      stationOpen = false;
      openBystander = null;
      renderAll();
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  return {
    start,
    close,
    setLanguage(next: Lang) {
      lang = next;
      lastDistText = '';
      lastPillText = '';
      if (spec) renderAll();
    },
    setMode,
    setEra,
    interact,
    updateProximity,
    get active() { return spec !== null; },
    get currentId() { return spec?.id ?? null; },
    get currentEra() { return spec ? era : null; },
    get currentMode() { return mode; },
    get dialogueOpen() { return stationOpen || openBystander !== null; },
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      document.body.classList.remove('pt-active');
      wrap.remove();
    },
  };
}
