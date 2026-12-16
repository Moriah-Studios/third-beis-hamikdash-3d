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
import { TANACH_STORIES, type StoryScene, type TanachStorySpec } from '../data/stories';

export interface StoryTheaterHost {
  applyScene(spec: TanachStorySpec, scene: StoryScene, sceneIdx: number): void;
  openSource(sourceId: string): void;
  onExit(): void;
}

export interface StoryTheaterController {
  start(id: StoryId): void;
  close(): void;
  setLanguage(lang: Lang): void;
  update(dt: number): void;
  readonly active: boolean;
  readonly playing: boolean;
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
  let progFill: HTMLElement | null = null;

  const render = (): void => {
    if (!spec) {
      bar.hidden = true;
      bar.innerHTML = '';
      document.body.classList.remove('story-active');
      progFill = null;
      return;
    }
    bar.hidden = false;
    document.body.classList.add('story-active');
    const isHe = lang === 'he';
    const scene = spec.scenes[sceneIdx]!;
    const total = spec.scenes.length;

    bar.innerHTML = `
      <div class="st-top">
        <div class="st-meta">
          <span class="st-badge">${esc(isHe ? 'סיפור בתלת־ממד' : '3D Story')}</span>
          <span class="st-story-title">${esc(spec.title[lang])}</span>
          <span class="st-count">${sceneIdx + 1}/${total}</span>
        </div>
        <div class="st-controls">
          <button type="button" class="pt-mini-btn" data-st-prev ${sceneIdx === 0 ? 'disabled' : ''}>${esc(isHe ? 'הקודם' : 'Prev')}</button>
          <button type="button" class="pt-mini-btn pt-auto-btn" data-st-play>${esc(playing ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'נגן' : 'Play'))}</button>
          <button type="button" class="pt-mini-btn" data-st-next ${sceneIdx >= total - 1 ? 'disabled' : ''}>${esc(isHe ? 'הבא' : 'Next')}</button>
          <button type="button" class="pt-mini-btn" data-st-close>${esc(isHe ? 'סיום' : 'Exit')}</button>
        </div>
      </div>
      <div class="pt-bar"><i data-st-fill style="width:${Math.min(100, (elapsed / scene.durationSec) * 100).toFixed(1)}%"></i></div>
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
    host.applyScene(spec, spec.scenes[sceneIdx]!, sceneIdx);
    render();
  };

  const start = (id: StoryId): void => {
    spec = TANACH_STORIES[id];
    playing = true;
    enterScene(0);
  };

  const close = (): void => {
    if (!spec) return;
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
        render();
      }
    }
  };

  bar.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if ('stClose' in btn.dataset) { close(); return; }
    if ('stPlay' in btn.dataset) {
      if (!playing && sceneIdx === spec.scenes.length - 1 && elapsed >= spec.scenes[sceneIdx]!.durationSec) {
        playing = true;
        enterScene(0);
      } else {
        playing = !playing;
        render();
      }
      return;
    }
    if ('stPrev' in btn.dataset && sceneIdx > 0) { enterScene(sceneIdx - 1); return; }
    if ('stNext' in btn.dataset && sceneIdx + 1 < spec.scenes.length) { enterScene(sceneIdx + 1); return; }
    if (btn.dataset.stJump !== undefined) { enterScene(Number(btn.dataset.stJump)); return; }
    if (btn.dataset.stSrc) { host.openSource(btn.dataset.stSrc); }
  });

  return {
    start,
    close,
    setLanguage(next: Lang) {
      lang = next;
      if (spec) render();
    },
    update,
    get active() { return spec !== null; },
    get playing() { return spec !== null && playing; },
    dispose() {
      document.body.classList.remove('story-active');
      bar.remove();
    },
  };
}
