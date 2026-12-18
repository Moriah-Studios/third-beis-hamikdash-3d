/**
 * Non-Intrusive Cinema Theater Bar for Watching Live 3D Tanach & Gemara Stories.
 *
 * Lazy-loaded strictly on demand (0 bytes at initial startup).
 * Leaves >85% of the 3D Sanctuary completely unobstructed while playing smooth multi-scene
 * animated glides with bilingual subtitles, Tanach/Gemara citations, Play/Pause, and Prev/Next.
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import { sceneKeysBlocked } from '../cinematic/flythrough';
import type { Lang } from '../data/i18n';
import type { StoryId } from '../data/grandeur';
import type { StoryLabelProjection } from '../builders/storyStage';
import { TANACH_STORIES, type StoryScene, type TanachStorySpec } from '../data/stories';
import { STORY_COMMENTARIES } from '../data/storyCommentaries';
import type { StoryAudioCue } from '../engine/playthroughSfx';

export interface VRStoryView {
  readonly id: StoryId;
  readonly storyTitle: string;
  readonly sceneCountLabel: string;
  readonly sceneIdx: number;
  readonly totalScenes: number;
  readonly sceneTitle: string;
  readonly narration: string;
  readonly citation: string;
  readonly progress: number;
  readonly playing: boolean;
  readonly soundOn: boolean;
  readonly signature: string;
}

export interface StoryTheaterHost {
  applyScene(spec: TanachStorySpec, scene: StoryScene, sceneIdx: number): void;
  playStoryCue?(cue: StoryAudioCue): void;
  stopStoryAmbience?(): void;
  setSfxEnabled?(on: boolean): void;
  openSource(sourceId: string): void;
  onExit(): void;
}

export interface StoryTheaterController {
  start(id: StoryId): void;
  jumpScene(idx: number): void;
  close(): void;
  setLanguage(lang: Lang): void;
  syncSound(on: boolean): void;
  update(dt: number): void;
  updateLabels(labels: readonly StoryLabelProjection[]): void;
  getVrView(): VRStoryView | null;
  runVrAction(action: 'prev' | 'next' | 'toggle_play' | 'toggle_sound' | 'close'): void;
  readonly active: boolean;
  readonly playing: boolean;
  readonly sceneElapsed: number;
  readonly currentSceneId: string | null;
  dispose(): void;
}

function esc(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function createStoryTheater(
  parent: HTMLElement,
  host: StoryTheaterHost,
  initialLang: Lang,
): StoryTheaterController {
  const labelLayer = document.createElement('div');
  labelLayer.className = 'st-label-layer';
  labelLayer.hidden = true;
  parent.appendChild(labelLayer);

  const labelEls: HTMLDivElement[] = [];
  for (let i = 0; i < 6; i++) {
    const el = document.createElement('div');
    el.className = 'st-char-label';
    el.hidden = true;
    labelLayer.appendChild(el);
    labelEls.push(el);
  }

  const bar = document.createElement('section');
  bar.className = 'story-theater';
  bar.hidden = true;
  bar.setAttribute('aria-live', 'polite');
  parent.appendChild(bar);

  const commentary = document.createElement('section');
  commentary.className = 'st-commentary';
  commentary.id = 'st-commentaries';
  commentary.hidden = true;
  commentary.tabIndex = 0;
  commentary.setAttribute('aria-labelledby', 'st-commentary-title');
  parent.appendChild(commentary);

  let lang: Lang = initialLang;
  let spec: TanachStorySpec | null = null;
  let sceneIdx = 0;
  let elapsed = 0;
  let playing = true;
  let soundOn = true;
  let progFill: HTMLElement | null = null;
  let opener: HTMLElement | null = null;
  let resumeAfterReading = false;

  // The theater bar can scroll on phones. Anchor the card alongside it so the
  // bar's overflow cannot clip the card.
  const positionCommentary = (): void => {
    if (commentary.hidden) return;
    const rect = bar.getBoundingClientRect();
    commentary.style.setProperty('--st-commentary-bottom', `${window.innerHeight - rect.top + 8}px`);
    commentary.style.setProperty('--st-commentary-width', `${rect.width}px`);
  };
  const barObserver = new ResizeObserver(positionCommentary);
  barObserver.observe(bar);
  window.addEventListener('resize', positionCommentary);

  const commentaryTitle = (): string => lang === 'he' ? 'מפרשים' : 'Commentaries';
  const renderCommentary = (): void => {
    if (!spec) return;
    commentary.lang = lang;
    commentary.dir = lang === 'he' ? 'rtl' : 'ltr';
    commentary.innerHTML = `
      <h3 class="st-commentary-title" id="st-commentary-title">${commentaryTitle()}</h3>
      ${STORY_COMMENTARIES[spec.id].map(({ commentator, work, explanation }) => `
        <article class="st-commentary-card">
          <h4 class="st-commentary-name">${esc(commentator[lang])}</h4>
          <span class="st-commentary-work">${esc(work[lang])}</span>
          <p class="st-commentary-text">${esc(explanation[lang])}</p>
        </article>
      `).join('')}
    `;
  };

  const syncBodyClasses = (on: boolean): void => {
    document.body.classList.toggle('story-active', on);
    document.body.classList.toggle('has-story-theater', on);
  };

  let compact = false;
  const render = (): void => {
    if (!spec) {
      bar.hidden = true;
      bar.innerHTML = '';
      labelLayer.hidden = true;
      for (const el of labelEls) el.hidden = true;
      syncBodyClasses(false);
      progFill = null;
      return;
    }
    bar.hidden = false;
    bar.classList.toggle('is-compact', compact);
    const scrollTop = bar.querySelector('.st-reading')?.scrollTop ?? 0;
    const sameScene = bar.dataset.scene === `${spec.id}-${sceneIdx}`;
    bar.dataset.scene = `${spec.id}-${sceneIdx}`;
    labelLayer.hidden = false;
    syncBodyClasses(true);
    const isHe = lang === 'he';
    const scene = spec.scenes[sceneIdx]!;
    const total = spec.scenes.length;

    const active = document.activeElement;
    const control = active && bar.contains(active) ? active.getAttributeNames().find(name => name.startsWith('data-st-')) : null;
    const jump = active?.getAttribute('data-st-jump');
    bar.innerHTML = `
      <div class="st-top">
        <div class="st-meta">
          <span class="st-badge">${esc(isHe ? 'סיפור בתלת־ממד' : '3D Story')}</span>
          <span class="st-story-title">${esc(spec.title[lang])}</span>
          <span class="st-count" dir="ltr">${sceneIdx + 1}/${total}</span>
        </div>
        <div class="st-controls" dir="ltr">
          <button type="button" class="pt-mini-btn" data-st-prev ${sceneIdx === 0 ? 'disabled' : ''}><span class="st-symbol" aria-hidden="true">◀</span><span class="st-label">${esc(isHe ? 'הקודם' : 'Prev')}</span></button>
          <button type="button" class="pt-mini-btn pt-auto-btn" data-st-play>${esc(playing ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'נגן' : 'Play'))}</button>
          <button type="button" class="pt-mini-btn${soundOn ? ' is-sfx-on' : ''}" data-st-sound aria-pressed="${soundOn}" title="${esc(isHe ? 'צלילים ואווירה' : 'Toggle story soundscape')}"><span class="st-symbol" aria-hidden="true">${soundOn ? '🔊' : '🔇'}</span><span class="st-label">${esc(soundOn ? (isHe ? 'צליל' : 'Sound On') : (isHe ? 'מושתק' : 'Muted'))}</span></button>
          <button type="button" class="pt-mini-btn" data-st-next ${sceneIdx >= total - 1 ? 'disabled' : ''}><span class="st-symbol" aria-hidden="true">▶</span><span class="st-label">${esc(isHe ? 'הבא' : 'Next')}</span></button>
          <button type="button" class="pt-mini-btn" data-st-toggle aria-expanded="${!compact}">${compact ? (isHe ? 'קרא' : 'Read') : (isHe ? 'מזער' : 'Hide')}</button>
          <button type="button" class="pt-mini-btn" data-st-close><span class="st-symbol" aria-hidden="true">✕</span><span class="st-label">${esc(isHe ? 'סיום' : 'Exit')}</span></button>
        </div>
      </div>
      <div class="pt-bar st-scrub" data-st-scrub role="slider" tabindex="0" aria-label="${esc(isHe ? 'התקדמות הסצנה' : 'Scene progress')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.min(100, (elapsed / scene.durationSec) * 100))}"><i data-st-fill style="width:${Math.min(100, (elapsed / scene.durationSec) * 100).toFixed(1)}%"></i></div>
      <h3 class="st-scene-title">${esc(scene.title[lang])}</h3>
      <div class="st-reading" data-st-reading tabindex="0">
        <p class="st-narration">${esc(scene.narration[lang])}</p>
        <span class="pt-cite">${esc(scene.citation[lang])}</span>
      </div>
      <div class="st-foot">
        <button type="button" class="st-commentary-toggle" lang="${lang}" data-st-commentary aria-controls="${commentary.id}" aria-expanded="${!commentary.hidden}">${commentaryTitle()} <bdi dir="ltr">(${STORY_COMMENTARIES[spec.id].length})</bdi></button>
        <div class="st-dots">
          ${spec.scenes.map((_, i) => `<button type="button" class="st-dot${i === sceneIdx ? ' is-on' : ''}" data-st-jump="${i}" aria-label="${i + 1}"></button>`).join('')}
        </div>
        ${scene.sourceId ? `<button type="button" class="pt-src-link" data-st-src="${scene.sourceId}">${esc(isHe ? 'למקורות' : 'Sources')}</button>` : '<span></span>'}
      </div>
    `;
    if (sameScene && scrollTop) {
      bar.querySelector<HTMLElement>('.st-reading')?.scrollTo({ top: scrollTop, behavior: 'instant' });
    }
    progFill = bar.querySelector('[data-st-fill]');
    if (control) {
      const selector = jump != null ? `[data-st-jump="${jump}"]` : `[${control}]:not(:disabled)`;
      (bar.querySelector<HTMLElement>(selector) ?? bar.querySelector<HTMLElement>('[data-st-play]'))?.focus({ preventScroll: true });
    }
    positionCommentary();
  };

  const enterScene = (idx: number): void => {
    if (!spec) return;
    sceneIdx = Math.max(0, Math.min(spec.scenes.length - 1, idx));
    elapsed = 0;
    const scene = spec.scenes[sceneIdx]!;
    host.applyScene(spec, scene, sceneIdx);
    if (soundOn && playing) {
      host.playStoryCue?.(scene.audioCue);
    } else {
      host.stopStoryAmbience?.();
    }
    render();
  };

  const start = (id: StoryId): void => {
    commentary.hidden = true;
    resumeAfterReading = false;
    if (!spec) opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    spec = TANACH_STORIES[id];
    playing = true;
    syncBodyClasses(true);
    enterScene(0);
  };

  const close = (): void => {
    host.stopStoryAmbience?.();
    if (!spec) {
      syncBodyClasses(false);
      return;
    }
    spec = null;
    playing = false;
    commentary.hidden = true;
    resumeAfterReading = false;
    render();
    host.onExit();
    const back = opener?.isConnected && opener !== document.body && !opener.closest('[hidden], [inert]') && opener.getClientRects().length
      ? opener : document.querySelector<HTMLElement>('[data-ref="guide"]');
    back?.focus({ preventScroll: true });
    opener = null;
  };

  const syncProgress = (ratio: number): void => {
    if (!progFill) return;
    const percent = Math.min(100, ratio * 100);
    progFill.style.width = `${percent.toFixed(1)}%`;
    const slider = progFill.parentElement;
    const value = String(Math.round(percent));
    if (slider && slider.getAttribute('aria-valuenow') !== value) slider.setAttribute('aria-valuenow', value);
  };

  const update = (dt: number): void => {
    if (!spec || !playing) return;
    const scene = spec.scenes[sceneIdx]!;
    elapsed += dt;
    syncProgress(elapsed / scene.durationSec);
    if (elapsed >= scene.durationSec) {
      if (sceneIdx + 1 < spec.scenes.length) {
        enterScene(sceneIdx + 1);
      } else {
        playing = false;
        host.stopStoryAmbience?.();
        render();
      }
    }
  };

  const toggleSound = (): void => {
    if (!spec) return;
    soundOn = !soundOn;
    host.setSfxEnabled?.(soundOn);
    if (!soundOn) {
      host.stopStoryAmbience?.();
    } else if (playing) {
      host.playStoryCue?.(spec.scenes[sceneIdx]!.audioCue);
    }
    render();
  };

  const closeCommentary = (resume: boolean): void => {
    commentary.hidden = true;
    if (resume && resumeAfterReading && spec) {
      playing = true;
      if (soundOn) host.playStoryCue?.(spec.scenes[sceneIdx]!.audioCue);
    }
    resumeAfterReading = false;
  };

  const toggleCommentary = (): void => {
    if (commentary.hidden) {
      resumeAfterReading = playing;
      if (playing) host.stopStoryAmbience?.();
      playing = false;
      renderCommentary();
      commentary.hidden = false;
      commentary.scrollTop = 0;
      render();
      commentary.focus({ preventScroll: true });
    } else {
      closeCommentary(true);
      render();
      bar.querySelector<HTMLButtonElement>('[data-st-commentary]')?.focus({ preventScroll: true });
    }
  };

  const togglePlay = (): void => {
    if (!spec) return;
    const wasReading = !commentary.hidden;
    if (wasReading) closeCommentary(false);
    if (!playing && sceneIdx === spec.scenes.length - 1 && elapsed >= spec.scenes[sceneIdx]!.durationSec) {
      playing = true;
      enterScene(0);
    } else {
      playing = !playing;
      if (playing && soundOn) {
        host.playStoryCue?.(spec.scenes[sceneIdx]!.audioCue);
      } else if (!playing) {
        host.stopStoryAmbience?.();
      }
      render();
    }
    if (wasReading) bar.querySelector<HTMLButtonElement>('[data-st-play]')?.focus({ preventScroll: true });
  };

  bar.addEventListener('click', (ev) => {
    const scrub = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-st-scrub]');
    if (scrub && spec) {
      const rect = scrub.getBoundingClientRect();
      if (rect.width > 0) {
        const raw = (ev.clientX - rect.left) / rect.width;
        const ratio = Math.max(0, Math.min(0.99, lang === 'he' ? 1 - raw : raw));
        elapsed = ratio * spec.scenes[sceneIdx]!.durationSec;
        syncProgress(ratio);
      }
      return;
    }
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if ('stToggle' in btn.dataset) {
      compact = !compact;
      if (compact) closeCommentary(true);
      render();
      return;
    }
    if ('stClose' in btn.dataset) { close(); return; }
    if ('stSound' in btn.dataset) { toggleSound(); return; }
    if ('stPlay' in btn.dataset) { togglePlay(); return; }
    if ('stCommentary' in btn.dataset) { toggleCommentary(); return; }
    if ('stPrev' in btn.dataset && sceneIdx > 0) { enterScene(sceneIdx - 1); return; }
    if ('stNext' in btn.dataset && sceneIdx + 1 < spec.scenes.length) { enterScene(sceneIdx + 1); return; }
    if (btn.dataset.stJump !== undefined) { enterScene(Number(btn.dataset.stJump)); return; }
    if (btn.dataset.stSrc) { host.openSource(btn.dataset.stSrc); }
  });

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!spec || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (sceneKeysBlocked(ev)) return;
    const target = ev.target as HTMLElement | null;
    if (target?.closest?.('[data-st-scrub]') && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(ev.code)) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const duration = spec.scenes[sceneIdx]!.durationSec;
      const forward = ev.code === 'ArrowUp' || ev.code === (lang === 'he' ? 'ArrowLeft' : 'ArrowRight');
      const ratio = ev.code === 'Home' ? 0 : ev.code === 'End' ? 1
        : Math.max(0, Math.min(1, elapsed / duration + (forward ? 0.05 : -0.05)));
      elapsed = duration * ratio;
      // Hold the last frame so End cannot trigger an automatic scene change.
      if (ratio === 1 && playing) togglePlay();
      syncProgress(ratio);
      return;
    }
    if (ev.code !== 'Escape' && target && commentary.contains(target)) return;
    if (ev.code === 'Space') {
      if (target?.closest?.('button')) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      togglePlay();
    } else if (ev.code === 'ArrowRight' || ev.code === 'ArrowLeft') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const dir = (ev.code === 'ArrowRight') === (lang === 'en') ? 1 : -1;
      const next = sceneIdx + dir;
      if (next >= 0 && next < spec.scenes.length) enterScene(next);
    } else if (ev.code === 'Escape') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (ev.repeat) return;
      if (commentary.hidden) close();
      else toggleCommentary();
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  const placed = labelEls.map(() => ({ x: 0, y: 0 }));
  const updateLabels = (labels: readonly StoryLabelProjection[]): void => {
    if (!spec) {
      for (const el of labelEls) el.hidden = true;
      return;
    }
    // Simple vertical de-overlap so adjacent character nameplates never collide on screen
    let count = 0;
    for (let i = 0; i < labelEls.length; i++) {
      const el = labelEls[i]!;
      const lbl = labels[i];
      if (!lbl) {
        el.hidden = true;
        continue;
      }
      el.hidden = false;
      let y = Math.round(lbl.y);
      const x = Math.round(lbl.x);
      for (let j = 0; j < count; j++) {
        const prev = placed[j]!;
        if (Math.abs(x - prev.x) < 165 && Math.abs(y - prev.y) < 30) {
          y = prev.y - 30;
        }
      }
      placed[count]!.x = x;
      placed[count++]!.y = y;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      el.style.opacity = lbl.opacity.toFixed(2);
      const txt = lbl.text[lang];
      if (el.textContent !== txt) el.textContent = txt;
    }
  };

  const getVrView = (): VRStoryView | null => {
    if (!spec) return null;
    const isHe = lang === 'he';
    const scene = spec.scenes[sceneIdx]!;
    const totalScenes = spec.scenes.length;
    const progress = Math.min(1, elapsed / scene.durationSec);
    return {
      id: spec.id,
      storyTitle: spec.title[lang],
      sceneCountLabel: isHe ? `סצנה ${sceneIdx + 1}/${totalScenes}` : `Scene ${sceneIdx + 1}/${totalScenes}`,
      sceneIdx,
      totalScenes,
      sceneTitle: scene.title[lang],
      narration: scene.narration[lang],
      citation: scene.citation[lang],
      progress,
      playing,
      soundOn,
      signature: `${spec.id}|${sceneIdx}|${playing}|${soundOn}|${lang}`,
    };
  };

  const runVrAction = (action: 'prev' | 'next' | 'toggle_play' | 'toggle_sound' | 'close'): void => {
    if (!spec) return;
    if (action === 'close') { close(); return; }
    if (action === 'toggle_play') { togglePlay(); return; }
    if (action === 'toggle_sound') { toggleSound(); return; }
    if (action === 'prev' && sceneIdx > 0) { enterScene(sceneIdx - 1); return; }
    if (action === 'next' && sceneIdx + 1 < spec.scenes.length) { enterScene(sceneIdx + 1); }
  };

  return {
    start,
    jumpScene: enterScene,
    close,
    setLanguage(next: Lang) {
      lang = next;
      if (!commentary.hidden) renderCommentary();
      if (spec) render();
    },
    syncSound(on: boolean) {
      if (soundOn === on) return;
      soundOn = on;
      if (!soundOn) host.stopStoryAmbience?.();
      else if (spec && playing) {
        const sc = spec.scenes[sceneIdx];
        if (sc) host.playStoryCue?.(sc.audioCue);
      }
      if (spec) render();
    },
    update,
    updateLabels,
    getVrView,
    runVrAction,
    get active() { return spec !== null; },
    get playing() { return spec !== null && playing; },
    get sceneElapsed() { return elapsed; },
    get currentSceneId() { return spec?.scenes[sceneIdx]?.id ?? null; },
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', positionCommentary);
      barObserver.disconnect();
      host.stopStoryAmbience?.();
      syncBodyClasses(false);
      labelLayer.remove();
      bar.remove();
      commentary.remove();
    },
  };
}
