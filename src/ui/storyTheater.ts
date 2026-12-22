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
import { baseLang, getLocaleMisc, getLocaleStories, localizeStoryTitle, t } from '../data/i18n';
import type { Lang } from '../data/i18n';
import type { StoryId } from '../data/grandeur';
import type { StoryLabelProjection } from '../builders/storyStage';
import { TANACH_STORIES, type StoryScene, type TanachStorySpec } from '../data/stories';
import { STORY_COMMENTARIES } from '../data/storyCommentaries';
import { createNarrator, estimateNarrationMs, formatNoVoiceNotice, splitNarration, type Narrator } from '../engine/narrator';
import type { StoryAudioCue } from '../engine/playthroughSfx';
import { buildStoryShareUrl, shareItem, shareLabel } from './shareLink';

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
  playStoryCue?(cue: StoryAudioCue, sceneId?: string): void;
  stopStoryAmbience?(): void;
  setSfxEnabled?(on: boolean): void;
  onSpeakingChange?(speaking: boolean): void;
  onNoVoice?(msg: string): void;
  openSource(sourceId: string): void;
  /** The last scene has played to its end. */
  onFinish?(): void;
  onExit(): void;
}

export interface StoryTheaterController {
  start(id: StoryId, initialSoundOn?: boolean): void;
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

const stIcon = (path: string): string =>
  `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

const ST_ICONS = {
  prev: stIcon('<path d="M10 3.5 5.5 8 10 12.5"/>'),
  next: stIcon('<path d="M6 3.5 10.5 8 6 12.5"/>'),
  soundOn: stIcon('<path d="M2.5 6v4h2.6l3.2 2.8V3.2L5.1 6z"/><path d="M11 5.6a3.4 3.4 0 0 1 0 4.8M13 3.8a6 6 0 0 1 0 8.4"/>'),
  soundOff: stIcon('<path d="M2.5 6v4h2.6l3.2 2.8V3.2L5.1 6z"/><path d="m10.8 6 3.2 4m0-4-3.2 4"/>'),
  close: stIcon('<path d="m4 4 8 8M12 4 4 12"/>'),
  share: stIcon('<circle cx="12" cy="3.2" r="1.9"/><circle cx="4" cy="8" r="1.9"/><circle cx="12" cy="12.8" r="1.9"/><path d="m5.7 7 4.6-2.8M5.7 9l4.6 2.8"/>'),
};

interface ObstacleRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function rectsOverlap(l: number, t: number, r: number, b: number, o: ObstacleRect): boolean {
  return l < o.right && r > o.left && t < o.bottom && b > o.top;
}

/** A caption is read a little faster than it is spoken (about 17 letters a second in English). */
const CAPTION_READING_RATE = 1.15;

export interface StoryCaptionCue {
  readonly text: string;
  /** Second of the scene at which the next caption takes over. */
  readonly end: number;
}

/** Splits a narration into short captions for viewers who watch without the narrator. They fill at least `minSec`. */
export function storyCaptionCues(text: string, lang: Lang, minSec: number): readonly StoryCaptionCue[] {
  const chunks = splitNarration(text);
  const spans = chunks.map((chunk) => estimateNarrationMs(chunk, lang, CAPTION_READING_RATE) / 1000);
  const stretch = Math.max(1, minSec / Math.max(1e-3, spans.reduce((sum, span) => sum + span, 0)));
  let end = 0;
  return chunks.map((chunk, i) => ({ text: chunk, end: end += spans[i]! * stretch }));
}

/**
 * Narration often outlasts the authored glide. Instead of freezing on the last frame, the camera keeps
 * easing toward the same target, by at most 6% of the distance, until the text ends at `untilSec`.
 */
export function withStoryDrift(scene: StoryScene, untilSec: number): StoryScene {
  const last = scene.glide[scene.glide.length - 1];
  if (!last || scene.glide.length < 2 || untilSec - last.t < 2) return scene;
  const k = Math.min(0.06, (untilSec - last.t) * 0.006);
  const at = (i: 0 | 1 | 2): number => last.pos[i] + (last.target[i] - last.pos[i]) * k;
  return { ...scene, glide: [...scene.glide, { ...last, t: untilSec, pos: [at(0), at(1), at(2)] }] };
}

function esc(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function createStoryTheater(
  parent: HTMLElement,
  host: StoryTheaterHost,
  initialLang: Lang,
): StoryTheaterController {
  const setElHidden = (el: HTMLElement, hide: boolean): void => {
    el.hidden = hide;
    el.inert = hide;
  };

  const labelLayer = document.createElement('div');
  labelLayer.className = 'st-label-layer';
  setElHidden(labelLayer, true);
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
  setElHidden(bar, true);
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', baseLang(initialLang) === 'he' ? 'תיאטרון סיפור בתלת־ממד' : '3D Story Theater');
  parent.appendChild(bar);

  const commentary = document.createElement('section');
  commentary.className = 'st-commentary';
  commentary.id = 'st-commentaries';
  setElHidden(commentary, true);
  commentary.tabIndex = 0;
  commentary.setAttribute('aria-labelledby', 'st-commentary-title');
  parent.appendChild(commentary);

  const announcer = document.createElement('div');
  announcer.className = 'sr-only';
  announcer.dataset.stAnnouncer = '';
  announcer.setAttribute('role', 'status');
  announcer.setAttribute('aria-live', 'polite');
  announcer.setAttribute('aria-atomic', 'true');
  parent.appendChild(announcer);

  // Each cut opens from a short dip to dark, so that the cast and camera of the next scene do not pop in.
  const veil = document.createElement('div');
  veil.setAttribute('aria-hidden', 'true');
  veil.style.cssText = 'position:fixed;inset:0;background:#0b0806;opacity:0;pointer-events:none';
  parent.insertBefore(veil, labelLayer);
  let lastAnnounced = '';
  const announce = (msg: string): void => {
    const clean = msg.trim();
    if (!clean || clean === lastAnnounced) return;
    lastAnnounced = clean;
    announcer.textContent = clean;
  };

  let lang: Lang = initialLang;
  let spec: TanachStorySpec | null = null;
  let sceneIdx = 0;
  let elapsed = 0;
  let playing = true;
  let soundOn = true;
  let subtitleMode = true;
  let voiceOn = true;
  let labelsMode: 'brief' | 'on' | 'off' = 'brief';
  let currentChunk = '';
  let narrationDone = true;
  /** The last scene has played to its end, so Play starts the story again. */
  let finished = false;
  let captionCues: readonly StoryCaptionCue[] = [];
  /** Length of the present scene in seconds: its action, or its text when that takes longer. */
  let sceneSpan = 1;
  let scrubPointer: number | null = null;
  let narrator: Narrator | null = null;
  let lastNoVoiceKey = '';
  const interactive = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('deterministic') !== '1';
  let progFill: HTMLElement | null = null;
  let opener: HTMLElement | null = null;
  let resumeAfterReading = false;

  let cachedObstacles: {
    barRect: ObstacleRect | null;
    sideObstacles: ObstacleRect[];
    topBottom: number;
    vw: number;
    vh: number;
    sampledAt: number;
  } = { barRect: null, sideObstacles: [], topBottom: 0, vw: 0, vh: 0, sampledAt: -Infinity };
  const invalidateObstacles = (): void => {
    cachedObstacles.sampledAt = -Infinity;
  };
  const onResize = (): void => {
    positionCommentary();
    invalidateObstacles();
  };

  // The theater bar can scroll on phones. Anchor the card alongside it so the
  // bar's overflow cannot clip the card.
  const positionCommentary = (): void => {
    invalidateObstacles();
    if (commentary.hidden) return;
    const rect = bar.getBoundingClientRect();
    commentary.style.setProperty('--st-commentary-bottom', `${window.innerHeight - rect.top + 8}px`);
    commentary.style.setProperty('--st-commentary-width', `${rect.width}px`);
  };
  const barObserver = new ResizeObserver(positionCommentary);
  barObserver.observe(bar);
  window.addEventListener('resize', onResize);

  const stText = (en: string, he: string, miscKey?: keyof NonNullable<ReturnType<typeof getLocaleMisc>>): string => {
    const misc = getLocaleMisc(lang);
    const val = miscKey && misc ? misc[miscKey] : undefined;
    if (typeof val === 'string') return val;
    return baseLang(lang) === 'he' ? he : en;
  };
  const commentaryTitle = (): string => stText('Commentaries', 'מפרשים', 'commentaries');
  const renderCommentary = (): void => {
    if (!spec) return;
    const eff = baseLang(lang);
    commentary.lang = lang;
    commentary.dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    const closeLabel = stText('Close commentaries', 'סגירת מפרשים', 'closeCommentaries');
    commentary.innerHTML = `
      <div class="st-commentary-head">
        <h3 class="st-commentary-title" id="st-commentary-title">${commentaryTitle()}</h3>
        <button type="button" class="st-commentary-close" data-st-commentary-close aria-label="${closeLabel}" title="${closeLabel}"><span aria-hidden="true">${ST_ICONS.close}</span></button>
      </div>
      <div class="st-commentary-body">
        ${STORY_COMMENTARIES[spec.id].map(({ commentator, work, explanation }) => `
          <article class="st-commentary-card">
            <h4 class="st-commentary-name">${esc(commentator[eff])}</h4>
            <span class="st-commentary-work">${esc(work[eff])}</span>
            <p class="st-commentary-text">${esc(explanation[eff])}</p>
          </article>
        `).join('')}
      </div>
    `;
  };

  const syncBodyClasses = (on: boolean): void => {
    document.body.classList.toggle('story-active', on);
    document.body.classList.toggle('has-story-theater', on);
  };

  const firstSentence = (text: string): string => {
    const match = text.trim().match(/^.+?[.!?]+["”״’)]*(?=\s|$)/);
    return match ? match[0] : text.trim();
  };

  const sceneOverlay = (s: TanachStorySpec, idx: number) => {
    const sc = s.scenes[idx]!;
    return getLocaleStories(lang)?.[s.id]?.scenes[sc.id];
  };
  const sceneNarration = (): string =>
    spec ? sceneOverlay(spec, sceneIdx)?.narration ?? spec.scenes[sceneIdx]!.narration[baseLang(lang)] : '';
  /** The narrator (or its reading timer) paces the captions. Without it, the clock of the scene does. */
  const isNarrated = (): boolean => interactive && voiceOn && soundOn;
  const syncPacing = (): void => {
    if (!spec) return;
    const { durationSec } = spec.scenes[sceneIdx]!;
    const text = sceneNarration();
    captionCues = interactive ? storyCaptionCues(text, lang, durationSec) : [];
    sceneSpan = !interactive ? durationSec
      : Math.max(durationSec, isNarrated() ? estimateNarrationMs(text, lang) / 1000 : captionCues.at(-1)?.end ?? 0);
  };
  const captionText = (): string =>
    currentChunk
    || (captionCues.find((cue) => elapsed < cue.end) ?? captionCues.at(-1))?.text
    || firstSentence(sceneNarration());
  const syncSubtitleLine = (): void => {
    const el = bar.querySelector<HTMLElement>('[data-st-subtitle]');
    if (!el || !spec) return;
    const text = captionText();
    if (el.textContent !== text) el.textContent = text;
  };

  const stopNarration = (): void => {
    narrator?.stop();
    narrationDone = true;
    currentChunk = '';
  };

  const startSceneNarration = (): void => {
    syncPacing();
    if (!spec || !interactive || !voiceOn || !soundOn || !playing) {
      stopNarration();
      syncSubtitleLine();
      return;
    }
    narrator ??= createNarrator({
      onSpeakingChange: (speaking) => host.onSpeakingChange?.(speaking),
      onChunk: (chunk) => {
        currentChunk = chunk;
        syncSubtitleLine();
      },
    });
    narrator.setMuted(false);
    narrationDone = false;
    currentChunk = '';
    const locNarr = sceneOverlay(spec, sceneIdx)?.narration;
    const text = locNarr ?? spec.scenes[sceneIdx]!.narration[baseLang(lang)];
    const spokenLang: Lang = locNarr ? lang : baseLang(lang);
    const noVoiceKey = `${lang}:${spokenLang}`;
    if (!narrator.canSpeak(spokenLang) && lastNoVoiceKey !== noVoiceKey) {
      lastNoVoiceKey = noVoiceKey;
      host.onNoVoice?.(formatNoVoiceNotice(lang, spokenLang));
    }
    narrator.speak(text, spokenLang, () => {
      narrationDone = true;
    });
    syncSubtitleLine();
  };

  let compact = false;
  const render = (): void => {
    if (!spec) {
      setElHidden(bar, true);
      bar.innerHTML = '';
      bar.classList.remove('is-subtitle', 'is-compact');
      setElHidden(labelLayer, true);
      for (const el of labelEls) el.hidden = true;
      syncBodyClasses(false);
      progFill = null;
      return;
    }
    setElHidden(bar, false);
    bar.classList.toggle('is-compact', compact);
    bar.classList.toggle('is-subtitle', subtitleMode && !compact);
    const scrollTop = bar.querySelector('.st-reading')?.scrollTop ?? 0;
    const sameScene = bar.dataset.scene === `${spec.id}-${sceneIdx}`;
    bar.dataset.scene = `${spec.id}-${sceneIdx}`;
    setElHidden(labelLayer, labelsMode === 'off');
    syncBodyClasses(true);
    const isHe = baseLang(lang) === 'he';
    const eff = baseLang(lang);
    const scene = spec.scenes[sceneIdx]!;
    const locStory = getLocaleStories(lang)?.[spec.id];
    const locScene = locStory?.scenes[scene.id];
    const sceneTitleText = locScene?.title ?? scene.title[eff];
    const sceneNarrText = locScene?.narration ?? scene.narration[eff];
    const total = spec.scenes.length;

    const active = document.activeElement;
    const control = active && bar.contains(active) ? active.getAttributeNames().find(name => name.startsWith('data-st-')) : null;
    const jump = active?.getAttribute('data-st-jump');
    const misc = getLocaleMisc(lang);
    const toggleLabel = subtitleMode
      ? (misc?.read ?? (isHe ? 'קרא' : 'Read'))
      : (misc?.subtitles ?? (isHe ? 'כתוביות' : 'Subtitles'));
    const voiceActive = voiceOn && soundOn;
    const voiceLabel = voiceActive
      ? (misc?.voice ?? (isHe ? 'קריינות' : 'Voice'))
      : (misc?.voiceOff ?? (isHe ? 'ללא קול' : 'Voice Off'));
    const labelsText = labelsMode === 'brief'
      ? (misc?.labels ?? (isHe ? 'תוויות קצרות' : 'Labels'))
      : labelsMode === 'on'
        ? (misc?.labelsOn ?? (isHe ? 'תוויות קבועות' : 'Labels On'))
        : (misc?.labelsOff ?? (isHe ? 'ללא תוויות' : 'Labels Off'));
    const subtitleText = captionText();
    const progress = Math.min(100, (elapsed / sceneSpan) * 100);
    const soundLabel = soundOn
      ? (misc ? t(lang, 'soundOn') : (isHe ? 'צליל' : 'Sound On'))
      : (misc ? t(lang, 'soundOff') : (isHe ? 'מושתק' : 'Muted'));
    const storyBadgeText = misc ? t(lang, 'searchCatStories') : (isHe ? 'סיפור בתלת־ממד' : '3D Story');
    bar.innerHTML = `
      <p class="st-subtitle-line" data-st-subtitle>${esc(subtitleText)}</p>
      <div class="st-top">
        <div class="st-meta">
          <span class="st-badge">${esc(storyBadgeText)}</span>
          <span class="st-story-title">${esc(locStory?.title ?? localizeStoryTitle(lang, spec.id, spec.title[eff]))}</span>
          <span class="st-count" dir="ltr">${sceneIdx + 1}/${total}</span>
        </div>
        <div class="st-controls" dir="${isHe ? 'rtl' : 'ltr'}">
          <button type="button" class="pt-mini-btn" data-st-prev ${sceneIdx === 0 ? 'disabled' : ''}><span class="st-symbol" aria-hidden="true">${ST_ICONS.prev}</span><span class="st-label">${esc(t(lang, 'prev'))}</span></button>
          <button type="button" class="pt-mini-btn pt-auto-btn" data-st-play aria-keyshortcuts="Space">${esc(playing ? t(lang, 'pause') : finished ? t(lang, 'replay') : t(lang, 'play'))}</button>
          <button type="button" class="pt-mini-btn${soundOn ? ' is-sfx-on' : ''}" data-st-sound aria-pressed="${soundOn}" aria-keyshortcuts="M" title="${esc(soundLabel)}"><span class="st-symbol" aria-hidden="true">${soundOn ? ST_ICONS.soundOn : ST_ICONS.soundOff}</span><span class="st-label">${esc(soundLabel)}</span></button>
          <button type="button" class="pt-mini-btn${voiceActive ? ' is-sfx-on' : ''}" data-st-voice aria-pressed="${voiceActive}">${esc(voiceLabel)}</button>
          <button type="button" class="pt-mini-btn" data-st-labels aria-pressed="${labelsMode !== 'off'}">${esc(labelsText)}</button>
          <button type="button" class="pt-mini-btn" data-st-next ${sceneIdx >= total - 1 ? 'disabled' : ''}><span class="st-symbol" aria-hidden="true">${ST_ICONS.next}</span><span class="st-label">${esc(t(lang, 'next'))}</span></button>
          <button type="button" class="pt-mini-btn" data-st-toggle aria-expanded="${!subtitleMode}">${esc(toggleLabel)}</button>
          <button type="button" class="pt-mini-btn" data-st-share title="${esc(shareLabel(lang, 'shareStory'))}"><span class="st-symbol" aria-hidden="true">${ST_ICONS.share}</span><span class="st-label">${esc(shareLabel(lang, 'share'))}</span></button>
          <button type="button" class="pt-mini-btn" data-st-close><span class="st-symbol" aria-hidden="true">${ST_ICONS.close}</span><span class="st-label">${esc(misc?.exit ?? (isHe ? 'סיום' : 'Exit'))}</span></button>
        </div>
      </div>
      <div class="pt-bar st-scrub" data-st-scrub role="slider" tabindex="0" style="touch-action:none" aria-label="${esc(t(lang, 'filmTime'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress)}"><i data-st-fill style="width:${progress.toFixed(1)}%"></i></div>
      <h3 class="st-scene-title">${esc(sceneTitleText)}</h3>
      <div class="st-reading" data-st-reading tabindex="0">
        <p class="st-narration">${esc(sceneNarrText)}</p>
        <span class="pt-cite">${esc(scene.citation[eff])}</span>
      </div>
      <div class="st-foot">
        <button type="button" class="st-commentary-toggle" lang="${lang}" data-st-commentary aria-controls="${commentary.id}" aria-expanded="${!commentary.hidden}">${commentaryTitle()} <bdi dir="ltr">(${STORY_COMMENTARIES[spec.id].length})</bdi></button>
        <div class="st-dots">
          ${spec.scenes.map((sc, i) => {
            const name = esc(`${i + 1}. ${locStory?.scenes[sc.id]?.title ?? sc.title[eff]}`);
            return `<button type="button" class="st-dot${i === sceneIdx ? ' is-on' : ''}" data-st-jump="${i}" aria-label="${name}" title="${name}"${i === sceneIdx ? ' aria-current="step"' : ''}></button>`;
          }).join('')}
        </div>
        ${scene.sourceId ? `<button type="button" class="pt-src-link" data-st-src="${scene.sourceId}">${esc(t(lang, 'sources'))}</button>` : '<span></span>'}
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
    invalidateObstacles();
  };

  const enterScene = (idx: number): void => {
    if (!spec) return;
    sceneIdx = Math.max(0, Math.min(spec.scenes.length - 1, idx));
    elapsed = 0;
    finished = false;
    scrubPointer = null;
    const scene = spec.scenes[sceneIdx]!;
    currentChunk = '';
    syncPacing();
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (interactive && !reducedMotion) veil.animate?.([{ opacity: 0.92 }, { opacity: 0 }], { duration: 480, easing: 'ease-out' });
    host.applyScene(spec, withStoryDrift(scene, sceneSpan), sceneIdx);
    if (!soundOn || !playing) {
      host.stopStoryAmbience?.();
    }
    render();
    startSceneNarration();
    const locScene = sceneOverlay(spec, sceneIdx);
    const sceneTitleText = locScene?.title ?? scene.title[baseLang(lang)];
    // Without the narrator, a screen reader reads the whole scene. With it, only the opening line, to avoid two voices.
    announce(`${sceneTitleText}. ${isNarrated() ? firstSentence(sceneNarration()) : sceneNarration()}`);
  };

  const start = (id: StoryId, initialSoundOn?: boolean): void => {
    setElHidden(commentary, true);
    resumeAfterReading = false;
    lastNoVoiceKey = '';
    if (!spec) opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    spec = TANACH_STORIES[id];
    playing = true;
    if (initialSoundOn !== undefined) soundOn = initialSoundOn;
    syncBodyClasses(true);
    enterScene(0);
  };

  const close = (): void => {
    stopNarration();
    host.stopStoryAmbience?.();
    if (!spec) {
      syncBodyClasses(false);
      return;
    }
    spec = null;
    playing = false;
    setElHidden(commentary, true);
    resumeAfterReading = false;
    lastAnnounced = '';
    announcer.textContent = '';
    render();
    host.onExit();
    const back = opener?.isConnected && opener !== document.body && !opener.closest('[hidden], [inert]') && opener.getClientRects().length
      ? opener : document.querySelector<HTMLElement>('[data-rail="explore"]');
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

  /** Moves to a share of the present scene, from 0 to 1. The caption follows unless the narrator holds it. */
  const seek = (ratio: number): void => {
    const wasFinished = finished;
    elapsed = Math.max(0, Math.min(1, ratio)) * sceneSpan;
    finished = false;
    syncProgress(elapsed / sceneSpan);
    syncSubtitleLine();
    if (wasFinished) render();
  };
  const seekToPointer = (clientX: number): void => {
    const rect = bar.querySelector('[data-st-scrub]')?.getBoundingClientRect();
    if (!rect?.width) return;
    const raw = (clientX - rect.left) / rect.width;
    // Stop short of the end, so that letting go does not cut to the next scene.
    seek(Math.max(0, Math.min(0.99, baseLang(lang) === 'he' ? 1 - raw : raw)));
  };

  const update = (dt: number): void => {
    // A finger or pointer that holds the time bar also holds the clock.
    if (!spec || !playing || scrubPointer !== null) return;
    const scene = spec.scenes[sceneIdx]!;
    elapsed += dt;
    syncProgress(elapsed / sceneSpan);
    if (!currentChunk) syncSubtitleLine();
    const readyToAdvance = isNarrated() ? elapsed >= scene.durationSec && narrationDone : elapsed >= sceneSpan;
    if (readyToAdvance) {
      if (sceneIdx + 1 < spec.scenes.length) {
        enterScene(sceneIdx + 1);
      } else {
        playing = false;
        finished = true;
        stopNarration();
        host.stopStoryAmbience?.();
        render();
        host.onFinish?.();
      }
    }
  };

  const toggleSound = (): void => {
    if (!spec) return;
    soundOn = !soundOn;
    host.setSfxEnabled?.(soundOn);
    if (!soundOn) {
      stopNarration();
      syncPacing();
      host.stopStoryAmbience?.();
    } else if (playing) {
      const sc = spec.scenes[sceneIdx]!;
      host.playStoryCue?.(sc.audioCue, sc.id);
      startSceneNarration();
    }
    render();
  };

  const closeCommentary = (resume: boolean): void => {
    setElHidden(commentary, true);
    if (resume && resumeAfterReading && spec) {
      playing = true;
      const sc = spec.scenes[sceneIdx]!;
      if (soundOn) host.playStoryCue?.(sc.audioCue, sc.id);
      if (narrator?.paused) narrator.resume();
      else startSceneNarration();
    }
    resumeAfterReading = false;
  };

  const toggleCommentary = (): void => {
    if (commentary.hidden) {
      resumeAfterReading = playing;
      if (playing) {
        narrator?.pause();
        host.stopStoryAmbience?.();
      }
      playing = false;
      renderCommentary();
      setElHidden(commentary, false);
      const body = commentary.querySelector<HTMLElement>('.st-commentary-body');
      if (body) body.scrollTop = 0;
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
    if (!playing && sceneIdx === spec.scenes.length - 1 && (finished || elapsed >= sceneSpan)) {
      playing = true;
      enterScene(0);
    } else {
      playing = !playing;
      if (playing && soundOn) {
        const sc = spec.scenes[sceneIdx]!;
        host.playStoryCue?.(sc.audioCue, sc.id);
        if (!narrationDone && narrator?.paused) narrator.resume();
        else startSceneNarration();
      } else if (!playing) {
        narrator?.pause();
        host.stopStoryAmbience?.();
      }
      render();
    }
    if (wasReading) bar.querySelector<HTMLButtonElement>('[data-st-play]')?.focus({ preventScroll: true });
  };

  commentary.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-st-commentary-close]');
    if (!btn || commentary.hidden) return;
    closeCommentary(true);
    render();
    bar.querySelector<HTMLButtonElement>('[data-st-commentary]')?.focus({ preventScroll: true });
  });

  // The bar itself holds the pointer: its contents are rebuilt whenever a label changes.
  bar.addEventListener('pointerdown', (ev) => {
    if (!spec || ev.button !== 0 || !(ev.target as HTMLElement | null)?.closest('[data-st-scrub]')) return;
    scrubPointer = ev.pointerId;
    bar.setPointerCapture?.(ev.pointerId);
    seekToPointer(ev.clientX);
  });
  bar.addEventListener('pointermove', (ev) => {
    if (ev.pointerId === scrubPointer) seekToPointer(ev.clientX);
  });
  const endScrub = (ev: PointerEvent): void => {
    if (ev.pointerId === scrubPointer) scrubPointer = null;
  };
  bar.addEventListener('pointerup', endScrub);
  bar.addEventListener('pointercancel', endScrub);
  bar.addEventListener('lostpointercapture', endScrub);

  bar.addEventListener('click', (ev) => {
    if ((ev.target as HTMLElement | null)?.closest('[data-st-scrub]')) return;
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if ('stToggle' in btn.dataset) {
      subtitleMode = !subtitleMode;
      compact = false;
      if (subtitleMode) closeCommentary(true);
      render();
      return;
    }
    if ('stVoice' in btn.dataset) {
      if (!soundOn) {
        voiceOn = true;
        lastNoVoiceKey = '';
        toggleSound();
        return;
      }
      voiceOn = !voiceOn;
      if (voiceOn && playing && soundOn) {
        lastNoVoiceKey = '';
        startSceneNarration();
      } else {
        stopNarration();
        syncPacing();
      }
      render();
      return;
    }
    if ('stLabels' in btn.dataset) {
      labelsMode = labelsMode === 'brief' ? 'on' : labelsMode === 'on' ? 'off' : 'brief';
      setElHidden(labelLayer, labelsMode === 'off');
      if (labelsMode === 'off') for (const el of labelEls) el.hidden = true;
      render();
      return;
    }
    if ('stShare' in btn.dataset) {
      const name = getLocaleStories(lang)?.[spec.id]?.title ?? localizeStoryTitle(lang, spec.id, spec.title[baseLang(lang)]);
      void shareItem(buildStoryShareUrl({ storyId: spec.id, sceneIdx, lang }), name, lang);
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
      const forward = ev.code === 'ArrowUp' || ev.code === (baseLang(lang) === 'he' ? 'ArrowLeft' : 'ArrowRight');
      const ratio = ev.code === 'Home' ? 0 : ev.code === 'End' ? 1
        : Math.max(0, Math.min(1, elapsed / sceneSpan + (forward ? 0.05 : -0.05)));
      seek(ratio);
      // Hold the last frame so End cannot trigger an automatic scene change.
      if (ratio === 1 && playing) togglePlay();
      return;
    }
    if (ev.code !== 'Escape' && target && commentary.contains(target)) return;
    if (ev.code === 'Space') {
      if (target?.closest?.('button')) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      togglePlay();
    } else if (ev.code === 'KeyM' && !ev.repeat) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      toggleSound();
    } else if (ev.code === 'ArrowRight' || ev.code === 'ArrowLeft') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const dir = (ev.code === 'ArrowRight') === (baseLang(lang) !== 'he') ? 1 : -1;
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

  const labelMetrics = labelEls.map(() => ({ w: 0, h: 0, lang: '' }));
  const placed = labelEls.map(() => ({ x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, h: 0 }));

  const toVisibleRect = (el: Element | null, pad = 8): ObstacleRect | null => {
    if (!(el instanceof HTMLElement) || el.hidden) return null;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.05) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return { left: r.left - pad, top: r.top - pad, right: r.right + pad, bottom: r.bottom + pad };
  };

  const sampleObstacles = (now: number): typeof cachedObstacles => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (now - cachedObstacles.sampledAt < 200 && cachedObstacles.vw === vw && cachedObstacles.vh === vh) {
      return cachedObstacles;
    }
    const barRect = toVisibleRect(bar, 8);
    const topRect = toVisibleRect(document.querySelector('.hud-top'), 0);
    const topBottom = topRect ? Math.max(0, topRect.bottom) : 0;
    const sideObstacles: ObstacleRect[] = [];
    const commRect = toVisibleRect(commentary, 8);
    if (commRect) sideObstacles.push(commRect);
    for (const el of document.querySelectorAll('.temple-minimap, .hud-minimap, .hud-card')) {
      const r = toVisibleRect(el, 8);
      if (r) sideObstacles.push(r);
    }
    cachedObstacles = { barRect, sideObstacles, topBottom, vw, vh, sampledAt: now };
    return cachedObstacles;
  };

  const hitsAnyObstacle = (
    l: number,
    t: number,
    r: number,
    b: number,
    obs: typeof cachedObstacles,
  ): boolean => {
    if (l < 8 || r > obs.vw - 8 || t < obs.topBottom + 8 || b > obs.vh - 8) return true;
    if (obs.barRect && rectsOverlap(l, t, r, b, obs.barRect)) return true;
    for (const o of obs.sideObstacles) {
      if (rectsOverlap(l, t, r, b, o)) return true;
    }
    return false;
  };

  const updateLabels = (labels: readonly StoryLabelProjection[]): void => {
    if (!spec || !labels.length || labelsMode === 'off') {
      for (const el of labelEls) el.hidden = true;
      return;
    }
    const briefFade = labelsMode === 'brief'
      ? (elapsed <= 3.5 ? 1 : Math.max(0, 1 - (elapsed - 3.5) / 0.8))
      : 1;
    if (briefFade <= 0.02) {
      for (const el of labelEls) el.hidden = true;
      return;
    }
    const obs = sampleObstacles(performance.now());
    const minTop = obs.topBottom + 8;
    const maxPushUp = Math.min(180, obs.vh * 0.28);
    // Obstacle-aware placement with sibling vertical de-overlap
    let count = 0;
    for (let i = 0; i < labelEls.length; i++) {
      const el = labelEls[i]!;
      const lbl = labels[i];
      if (!lbl) {
        el.hidden = true;
        continue;
      }
      const txt = lbl.text[baseLang(lang)];
      const metric = labelMetrics[i]!;
      if (el.textContent !== txt) {
        el.textContent = txt;
        metric.w = 0;
        metric.h = 0;
      }
      if (metric.w === 0 || metric.lang !== lang) {
        el.style.opacity = '0';
        el.hidden = false;
        metric.w = el.offsetWidth || 180;
        metric.h = el.offsetHeight || 26;
        metric.lang = lang;
      }
      const halfW = metric.w / 2;
      const pillH = metric.h;
      const minX = halfW + 10;
      const maxX = obs.vw - halfW - 10;
      if (minX > maxX) {
        el.hidden = true;
        el.style.opacity = '0';
        continue;
      }
      let x = Math.round(Math.max(minX, Math.min(maxX, lbl.x)));
      const origY = Math.round(lbl.y);
      let y = Math.min(origY, obs.vh - 10);

      // Push above the bottom StoryTheater card (barRect already carries 8px pad)
      if (obs.barRect && rectsOverlap(x - halfW, y - pillH, x + halfW, y, obs.barRect)) {
        if (origY > obs.barRect.bottom + 8 || origY - obs.barRect.top > maxPushUp) {
          el.hidden = true;
          el.style.opacity = '0';
          continue;
        }
        y = Math.round(obs.barRect.top - 2);
      }

      // Avoid minimap, open commentary panel, and any visible HUD cards
      for (const o of obs.sideObstacles) {
        if (!rectsOverlap(x - halfW, y - pillH, x + halfW, y, o)) continue;
        const nudgeLeft = Math.round(o.left - halfW - 2);
        const nudgeRight = Math.round(o.right + halfW + 2);
        const preferLeft = (o.left + o.right) * 0.5 >= obs.vw * 0.5;
        const primary = preferLeft ? nudgeLeft : nudgeRight;
        const secondary = preferLeft ? nudgeRight : nudgeLeft;
        if (primary >= minX && primary <= maxX && !hitsAnyObstacle(primary - halfW, y - pillH, primary + halfW, y, obs)) {
          x = primary;
        } else if (secondary >= minX && secondary <= maxX && !hitsAnyObstacle(secondary - halfW, y - pillH, secondary + halfW, y, obs)) {
          x = secondary;
        } else if (origY <= o.bottom + 8 && origY - o.top <= maxPushUp && o.top - 2 - pillH >= minTop) {
          y = Math.round(o.top - 2);
        }
      }

      // Sibling vertical de-overlap (>= 28px pitch and clear of taller pills)
      for (let j = 0; j < count; j++) {
        const prev = placed[j]!;
        const horizHit = x - halfW < prev.right + 6 && x + halfW > prev.left - 6;
        const vertGap = Math.max(28, prev.h + 6);
        if (horizHit && Math.abs(y - prev.y) < vertGap) {
          y = prev.y - vertGap;
        }
      }

      // Final clearance check — hide cleanly rather than letting half a word peek behind UI
      if (hitsAnyObstacle(x - halfW, y - pillH, x + halfW, y, obs)) {
        el.hidden = true;
        el.style.opacity = '0';
        continue;
      }

      const slot = placed[count++]!;
      slot.x = x;
      slot.y = y;
      slot.left = x - halfW;
      slot.top = y - pillH;
      slot.right = x + halfW;
      slot.bottom = y;
      slot.h = pillH;
      el.hidden = false;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      el.style.opacity = (lbl.opacity * briefFade).toFixed(2);
    }
  };

  const getVrView = (): VRStoryView | null => {
    if (!spec) return null;
    const isHe = baseLang(lang) === 'he';
    const eff = baseLang(lang);
    const scene = spec.scenes[sceneIdx]!;
    const yiStory = getLocaleStories(lang)?.[spec.id];
    const yiScene = yiStory?.scenes[scene.id];
    const totalScenes = spec.scenes.length;
    const progress = Math.min(1, elapsed / sceneSpan);
    const sceneCountTpl = getLocaleMisc(lang)?.sceneCount;
    return {
      id: spec.id,
      storyTitle: yiStory?.title ?? localizeStoryTitle(lang, spec.id, spec.title[eff]),
      sceneCountLabel: sceneCountTpl
        ? sceneCountTpl.replace('{0}', String(sceneIdx + 1)).replace('{1}', String(totalScenes))
        : isHe ? `סצנה ${sceneIdx + 1}/${totalScenes}` : `Scene ${sceneIdx + 1}/${totalScenes}`,
      sceneIdx,
      totalScenes,
      sceneTitle: yiScene?.title ?? scene.title[eff],
      narration: yiScene?.narration ?? scene.narration[eff],
      citation: scene.citation[eff],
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
      bar.setAttribute('aria-label', getLocaleMisc(next)?.storyTheaterLabel ?? (baseLang(next) === 'he' ? 'תיאטרון סיפור בתלת־ממד' : '3D Story Theater'));
      for (const m of labelMetrics) { m.w = 0; m.h = 0; }
      invalidateObstacles();
      currentChunk = '';
      syncPacing();
      if (!commentary.hidden) renderCommentary();
      if (spec) {
        render();
        if (playing) startSceneNarration();
      }
    },
    syncSound(on: boolean) {
      if (soundOn === on) return;
      soundOn = on;
      if (!soundOn) {
        stopNarration();
        syncPacing();
        host.stopStoryAmbience?.();
      } else if (spec && playing) {
        const sc = spec.scenes[sceneIdx];
        if (sc) host.playStoryCue?.(sc.audioCue, sc.id);
        startSceneNarration();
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
      window.removeEventListener('resize', onResize);
      barObserver.disconnect();
      stopNarration();
      narrator?.dispose();
      narrator = null;
      host.stopStoryAmbience?.();
      syncBodyClasses(false);
      labelLayer.remove();
      veil.remove();
      bar.remove();
      commentary.remove();
      announcer.remove();
    },
  };
}
