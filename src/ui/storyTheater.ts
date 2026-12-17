/**
 * Non-Intrusive Cinema Theater Bar for Watching Live 3D Tanach & Gemara Stories.
 *
 * Lazy-loaded strictly on demand (0 bytes at initial startup).
 * Leaves >85% of the 3D Sanctuary completely unobstructed while playing smooth multi-scene
 * animated glides with bilingual subtitles, Tanach/Gemara citations, Play/Pause, and Prev/Next.
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { Lang } from '../data/i18n';
import type { StoryId } from '../data/grandeur';
import type { StoryLabelProjection } from '../builders/storyStage';
import { TANACH_STORIES, type StoryScene, type TanachStorySpec } from '../data/stories';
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

  let lang: Lang = initialLang;
  let spec: TanachStorySpec | null = null;
  let sceneIdx = 0;
  let elapsed = 0;
  let playing = true;
  let soundOn = true;
  let progFill: HTMLElement | null = null;

  const syncBodyClasses = (on: boolean): void => {
    document.body.classList.toggle('story-active', on);
    document.body.classList.toggle('has-story-theater', on);
  };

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
    labelLayer.hidden = false;
    syncBodyClasses(true);
    const isHe = lang === 'he';
    const scene = spec.scenes[sceneIdx]!;
    const total = spec.scenes.length;

    bar.innerHTML = `
      <div class="st-top">
        <div class="st-meta">
          <span class="st-badge">${esc(isHe ? 'סיפור בתלת־ממד' : '3D Story')}</span>
          <span class="st-story-title">${esc(spec.title[lang])}</span>
          <span class="st-count" dir="ltr">${sceneIdx + 1}/${total}</span>
        </div>
        <div class="st-controls">
          <button type="button" class="pt-mini-btn" data-st-prev ${sceneIdx === 0 ? 'disabled' : ''}>${esc(isHe ? 'הקודם' : 'Prev')}</button>
          <button type="button" class="pt-mini-btn pt-auto-btn" data-st-play>${esc(playing ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'נגן' : 'Play'))}</button>
          <button type="button" class="pt-mini-btn${soundOn ? ' is-sfx-on' : ''}" data-st-sound aria-pressed="${soundOn}" title="${esc(isHe ? 'צלילים ואווירה' : 'Toggle story soundscape')}">${esc(soundOn ? (isHe ? 'צליל' : 'Sound On') : (isHe ? 'מושתק' : 'Muted'))}</button>
          <button type="button" class="pt-mini-btn" data-st-next ${sceneIdx >= total - 1 ? 'disabled' : ''}>${esc(isHe ? 'הבא' : 'Next')}</button>
          <button type="button" class="pt-mini-btn" data-st-close>${esc(isHe ? 'סיום' : 'Exit')}</button>
        </div>
      </div>
      <div class="pt-bar st-scrub" data-st-scrub role="slider" tabindex="0" aria-label="${esc(isHe ? 'התקדמות הסצנה' : 'Scene progress')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.min(100, (elapsed / scene.durationSec) * 100))}"><i data-st-fill style="width:${Math.min(100, (elapsed / scene.durationSec) * 100).toFixed(1)}%"></i></div>
      <h3 class="st-scene-title">${esc(scene.title[lang])}</h3>
      <p class="st-narration">${esc(scene.narration[lang])}</p>
      <div class="st-foot">
        <span class="pt-cite">${esc(scene.citation[lang])}</span>
        <div class="st-dots">
          ${spec.scenes.map((_, i) => `<button type="button" class="st-dot${i === sceneIdx ? ' is-on' : ''}" data-st-jump="${i}" aria-label="${i + 1}"></button>`).join('')}
        </div>
        ${scene.sourceId ? `<button type="button" class="pt-src-link" data-st-src="${scene.sourceId}">${esc(isHe ? 'למקורות' : 'Sources')}</button>` : '<span></span>'}
      </div>
    `;
    progFill = bar.querySelector('[data-st-fill]');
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
    render();
    host.onExit();
  };

  const update = (dt: number): void => {
    if (!spec || !playing) return;
    const scene = spec.scenes[sceneIdx]!;
    elapsed += dt;
    if (progFill) progFill.style.width = `${Math.min(100, (elapsed / scene.durationSec) * 100).toFixed(1)}%`;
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

  const togglePlay = (): void => {
    if (!spec) return;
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
  };

  bar.addEventListener('click', (ev) => {
    const scrub = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-st-scrub]');
    if (scrub && spec) {
      const rect = scrub.getBoundingClientRect();
      if (rect.width > 0) {
        const raw = (ev.clientX - rect.left) / rect.width;
        const ratio = Math.max(0, Math.min(0.99, lang === 'he' ? 1 - raw : raw));
        elapsed = ratio * spec.scenes[sceneIdx]!.durationSec;
        if (progFill) progFill.style.width = `${(ratio * 100).toFixed(1)}%`;
        scrub.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
      }
      return;
    }
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if ('stClose' in btn.dataset) { close(); return; }
    if ('stSound' in btn.dataset) { toggleSound(); return; }
    if ('stPlay' in btn.dataset) { togglePlay(); return; }
    if ('stPrev' in btn.dataset && sceneIdx > 0) { enterScene(sceneIdx - 1); return; }
    if ('stNext' in btn.dataset && sceneIdx + 1 < spec.scenes.length) { enterScene(sceneIdx + 1); return; }
    if (btn.dataset.stJump !== undefined) { enterScene(Number(btn.dataset.stJump)); return; }
    if (btn.dataset.stSrc) { host.openSource(btn.dataset.stSrc); }
  });

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!spec || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const target = ev.target as HTMLElement | null;
    if (target?.closest?.('input, select, textarea')) return;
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
      close();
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
      host.stopStoryAmbience?.();
      syncBodyClasses(false);
      labelLayer.remove();
      bar.remove();
    },
  };
}
