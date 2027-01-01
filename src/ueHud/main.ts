/**
 * Entry point for the dedicated, zero-Three.js UE5 Desktop + VR Website-Quality HUD (`dist-ue-hud/`).
 *
 * Mounts our exact production `TempleHUD` (`src/ui/hud.ts` + `src/ui/hudDrawers.ts`) and lazy
 * panels (Command Palette Search, Listen In, UE5 Account Status Dialog, Learning Passport,
 * Story Theater, Classroom Bar, Shittah Compare, Print Sheet) wired to the versioned
 * bidirectional UE5 bridge (`src/ueHud/bridge.ts`).
 */
import '../styles/base.css';
import '../styles/main.css';
import './ueHud.css';

import { AMAH, type Vec3 } from '../data/dimensions';
import { TEMPLE_ERA_IDS } from '../data/eraLayout';
import { TEMPLE_ERA_MAP, type EraCamera, type TempleEraId } from '../data/eras';
import type { AweMomentId, PlaythroughMenuId, StoryId } from '../data/grandeur';
import {
  FESTIVAL_IDS,
  baseLang,
  ensureHebrewSources,
  ensureLocalePack,
  isLang,
  isRtlLang,
  localizeEraName,
  type Lang,
} from '../data/i18n';
import type { LiveMikdashMoment } from '../data/liveSchedule';
import { recordEraVisited, recordKeliInspected, recordPlaythroughCompleted, recordStoryWatched } from '../data/progressStore';
import {
  DEFAULT_SHITTAH,
  changedShittahKeys,
  ensureShittos,
  getLoadedShittos,
  type ShittahOptions,
  type ShittahPresetId,
} from '../data/shittahDefaults';
import { SOURCE_INDEX_MAP } from '../data/sourcesIndex';
import { AMAH_STANDARDS, BASE_AMAH_METERS, templeAmosToWorldMeters, type AmahStandardId } from '../data/units';
import {
  getAccountSnapshot,
  saveBookmark,
  saveShittahPreset,
  subscribeAccount,
  type AccountSnapshot,
} from '../data/accountClient';
import type { AudioBusName, AudioMixerState } from '../engine/audioEngine';
import type { InspectableKliId } from '../builders/keilimInspector';
import type { PresentDayMode } from '../builders/presentDayMount';
import type { AvodahRealismMode, SequenceLibrary } from '../data/sequencesMeta';
import type { SearchAction } from '../data/searchIndex';
import type { CinematicFlythrough } from '../cinematic/flythrough';
import { TempleHUD, type AvodahGuideLibrary, type EventLibrary, type GuideId, type HudActions, type HudMode, type Quality } from '../ui/hud';
import { setMinimapAmahScale } from '../ui/minimap';
import { sourceView, type VisualContextLensState } from '../ui/sourcesView';
import type { CommandPaletteController } from '../ui/commandPalette';
import type { ListenInController } from '../ui/listenInPanel';
import type { PassportModalController } from '../ui/passportModal';
import type { StoryTheaterController } from '../ui/storyTheater';
import type { ShittahCompareBarController } from '../ui/shittahCompareBar';
import {
  DEFAULT_UE_VR_STATE,
  UE_BRIDGE_PROTOCOL_VERSION,
  UeHudBridge,
  lightingPresetForHour,
  ueCmToWorldMeters,
  worldMetersToUeCm,
  type UeHudRunMode,
  type UeInboundEvent,
  type UeKedushahZoneSync,
  type UeVrState,
} from './bridge';
import { UeFilmController, isElementActuallyVisible, topDialog } from './shims/flythroughShim';
import { UeAudioEngine } from './shims/ueAudioEngine';
import { createUeAccountDialog, type UeAccountDialogController, type UeAccountProfile } from './ueAccountDialog';
import { createUeOverlays } from './vrToolbar';

declare const __APP_VERSION__: string | undefined;

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.1.0';
const LANGUAGE_KEY = 'beis-hamikdash:lang';
const ERA_IDS = new Set<string>(TEMPLE_ERA_IDS);
const FESTIVAL_ID_SET = new Set<string>(FESTIVAL_IDS);

/** Pure localized engine summary (zero Latin in HE/YI; H5 + M5). */
const ENGINE_LABEL: Readonly<Record<Lang, string>> = {
  en: 'Unreal Engine 5',
  he: 'מנוע תלת־ממד מקומי',
  yi: 'לאָקאַלער דרײַ־דימענסיע מאָטאָר',
  fr: 'Moteur 3D natif',
  ru: 'Локальный 3D-движок',
  es: 'Motor 3D nativo',
};

/** Pure localized fallback display name when `accountToken` omits `user.name` (M-A; 0 Latin in HE/YI). */
const DEFAULT_ACCOUNT_NAME: Readonly<Record<Lang, string>> = {
  en: 'Explorer',
  he: 'חוקר',
  yi: 'פֿאָרשער',
  fr: 'Explorateur',
  ru: 'Исследователь',
  es: 'Explorador',
};

const INTERACTIVE_UI_SELECTOR = [
  'button', 'a', 'input', 'select', 'textarea', 'summary',
  '[role="button"]', '[role="dialog"]:not([hidden])', '[aria-modal="true"]',
  '[data-ue-interactive="1"]',
  '.hud-panel', '.hud-top', '.hud-rail', '.hud-modes-float', '.hud-timeline',
  '.hud-era-menu:not([hidden])',
  '.hud-live:not([hidden])', '.hud-live-more', '.hud-live-promo:not([hidden])', '.hud-live-day:not([hidden])',
  '.hud-stage:not([hidden])', '.hud-restore', '.hud-walk-exit:not([hidden])', '.hud-today-pill:not([hidden])', '.hud-pad',
  '.temple-minimap', '.ue-vr-dock', '.ue-ruler-pill:not([hidden])',
  '.listen-in:not([hidden])', '.listen-near:not([hidden])',
  '.cmdp-panel', '.cmdp-backdrop', '.acct-modal', '.acct-dialog', '.pp-modal', '.pp-dialog',
  '.fb-modal', '.fb-dialog', '.apps-modal', '.apps-dialog', '.sc-modal', '.wn-modal',
  '.story-theater', '.st-commentary', '.classroom-bar', '.cmp-bar',
].join(', ');

const LEGAL_REWRITES: Readonly<Record<string, string>> = {
  '/terms': './terms.html',
  '/privacy': './privacy.html',
  '/LICENSE': './LICENSE',
};

function parseInitialLang(params: URLSearchParams): Lang {
  const fromQuery = params.get('lang');
  if (fromQuery && isLang(fromQuery)) return fromQuery;
  try {
    const saved = window.localStorage.getItem(LANGUAGE_KEY);
    if (saved && isLang(saved)) return saved;
  } catch {
    // Ignore restricted storage.
  }
  return 'en';
}

function parseInitialEra(params: URLSearchParams): TempleEraId {
  const raw = params.get('era');
  return raw && ERA_IDS.has(raw) ? (raw as TempleEraId) : 'bayis_shlishi';
}

function parseRunMode(params: URLSearchParams): UeHudRunMode {
  const raw = (params.get('ueMode') ?? params.get('mode') ?? '').toLowerCase();
  return raw === 'vr' ? 'vr' : 'desktop';
}

function isElementInteractiveVisible(el: Element): boolean {
  if (!isElementActuallyVisible(el)) return false;
  if (el.closest('.hud-drawer') && !el.closest('.hud.has-drawer')) return false;
  const style = getComputedStyle(el);
  return style.pointerEvents !== 'none';
}

/** Hide web-only Settings controls (Export GLB, WebGL/WebGPU renderer switcher) and rewrite legal links (H5, L1). */
function sanitizeUeDom(root: HTMLElement): void {
  for (const sel of ['[data-ref="export"]', '[data-ref="rendererSummary"]']) {
    for (const node of root.querySelectorAll<HTMLElement>(sel)) {
      if (!node.hidden) node.hidden = true;
      if (!node.inert) node.inert = true;
    }
  }
  for (const sel of root.querySelectorAll<HTMLElement>('[data-ref="renderer"]')) {
    const row = sel.closest<HTMLElement>('.hud-setting-row') ?? sel;
    if (!row.hidden) row.hidden = true;
    if (!row.inert) row.inert = true;
  }
  for (const anchor of root.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const rawHref = anchor.getAttribute('href');
    if (rawHref && Object.hasOwn(LEGAL_REWRITES, rawHref)) {
      anchor.setAttribute('href', LEGAL_REWRITES[rawHref]!);
    }
  }
}

async function boot(): Promise<void> {
  const ui = document.getElementById('ui');
  if (!ui) throw new Error('Missing #ui container in ue-hud.html');

  const params = new URLSearchParams(window.location.search);
  let ueMode: UeHudRunMode = parseRunMode(params);
  let lang: Lang = parseInitialLang(params);
  let era: TempleEraId = parseInitialEra(params);
  let today: PresentDayMode = 'off';
  let todayOpacity = 0.72;
  let shittah: ShittahOptions = { ...DEFAULT_SHITTAH };
  let quality: Quality = 'high';
  let showKohanim = true;
  let showOtherPeople = true;
  let overheardVoices = false;
  let immersiveUi = false;
  let scaleRefOn = false;
  let existingPlatformOn = false;
  let matmoniyosOn = false;
  let cutawayOn = false;
  let kedushahOn = false;
  let measuringOn = false;
  let rishonBroadWall = false;
  let timelapseOn = false;
  let realismMode: AvodahRealismMode = 'classroom';
  let stageLabelsOn = false;

  const lenses: { -readonly [K in keyof VisualContextLensState]: boolean } = {
    subterranean: false,
    certainty: false,
    sightlines: false,
    eraGhost: false,
    findPins: false,
    horizonCompass: false,
    stratigraphy: false,
    stationsJourney: false,
  };

  let vrState: UeVrState = { ...DEFAULT_UE_VR_STATE, active: ueMode === 'vr' };
  let activeZone: UeKedushahZoneSync | null = null;
  let lastFps: number | null = null;
  let packVersion: string | null = null;
  let viewerPos = { x: 0, y: 12, z: 60 };
  let viewerYaw = 0;

  let eventsLib: EventLibrary | null = null;
  let sequencesLib: SequenceLibrary | null = null;
  let avodahGuideLib: AvodahGuideLibrary | null = null;
  let eventsPromise: Promise<void> | null = null;
  let liveMoment: LiveMikdashMoment | null = null;
  let liveFollowing = false;

  let sequenceState: { id: GuideId; stage: number; playing: boolean; seconds: number } | null = null;
  const seqScratch = { id: 'tamid' as GuideId, stage: 0, playing: false, progress: 0 };
  const liveScratch: { moment: LiveMikdashMoment; following: boolean } = {
    moment: null as unknown as LiveMikdashMoment,
    following: false,
  };

  // Consistent UE5 account state (H8 fix — no broken 404 /auth/me on static loopback mounts;
  // monotonic sequence counter + AbortController prevents stale /auth/me responses from overwriting newer state).
  let ueAccountProfile: UeAccountProfile | null = null;
  let ueAccountOverride: AccountSnapshot | null = null;
  let ueAccountUsesFallbackName = false;
  let ueAccountDialog: UeAccountDialogController | null = null;
  let accountTokenSeq = 0;
  let accountFetchAbort: AbortController | null = null;
  const advanceAccountTokenSeq = (): number => {
    accountTokenSeq += 1;
    if (accountFetchAbort) {
      accountFetchAbort.abort();
      accountFetchAbort = null;
    }
    return accountTokenSeq;
  };
  let palette: CommandPaletteController | null = null;
  let listenIn: ListenInController | null = null;
  let passportModal: PassportModalController | null = null;
  let storyTheater: StoryTheaterController | null = null;
  let activeStoryId: StoryId | null = null;
  let classroomCtrl: { readonly enabled: boolean; setEnabled(on: boolean): void; setLanguage(l: Lang): void; setCutawayActive(v: boolean): void; setKedushahActive(v: boolean): void; dispose(): void } | null = null;
  let compareBar: ShittahCompareBarController | null = null;
  let audioEngine: UeAudioEngine | null = null;
  let userMutedAudio = false;
  let mixerPreview: AudioMixerState = {
    enabled: false,
    master: 0.78,
    ambient: 0.85,
    music: 0.82,
    sfx: 0.9,
    ui: 0.65,
    hrtf: false,
  };

  let pendingPresetClick: ShittahPresetId | null = null;
  let lastPointerClient: { x: number; y: number } | null = null;
  let hudReady = false;

  /** Strictly ancestor-aware check for open modal dialogs (C1 & M1 fix). */
  const isModalBlocking = (): boolean => Boolean(
    palette?.isOpen()
    || ueAccountDialog?.isOpen
    || passportModal?.isOpen
    || document.body.classList.contains('has-search')
    || Boolean(topDialog()),
  );

  const isPointOverUi = (x: number, y: number): boolean => {
    if (typeof document.elementsFromPoint === 'function') {
      const stack = document.elementsFromPoint(x, y);
      for (const el of stack) {
        if (el === document.documentElement || el === document.body || el === ui || el.classList.contains('hud')) continue;
        const interactive = el.closest(INTERACTIVE_UI_SELECTOR);
        if (interactive && isElementInteractiveVisible(interactive)) return true;
      }
      return false;
    }
    return false;
  };

  let bridge!: UeHudBridge;
  const syncPointerOverUi = (): void => {
    if (!hudReady) return;
    const modalOpen = isModalBlocking();
    if (ueMode === 'vr') {
      bridge.setPointerOverUi(true, modalOpen);
      return;
    }
    if (modalOpen) {
      bridge.setPointerOverUi(true, true);
      return;
    }
    if (!lastPointerClient) {
      bridge.setPointerOverUi(false, false);
      return;
    }
    const over = isPointOverUi(lastPointerClient.x, lastPointerClient.y);
    bridge.setPointerOverUi(over, false);
  };

  const applyModeClasses = (): void => {
    document.documentElement.classList.toggle('ue-mode-vr', ueMode === 'vr');
    document.documentElement.classList.toggle('ue-mode-desktop', ueMode === 'desktop');
    document.body.classList.toggle('ue-mode-vr', ueMode === 'vr');
    document.body.classList.toggle('ue-mode-desktop', ueMode === 'desktop');
    document.documentElement.dataset.ueMode = ueMode;
  };
  applyModeClasses();

  const applyDocLang = (next: Lang): void => {
    document.documentElement.lang = next;
    document.documentElement.dir = isRtlLang(next) ? 'rtl' : 'ltr';
  };
  applyDocLang(lang);

  await Promise.all([
    ensureLocalePack(lang).catch(() => {}),
    lang === 'he' || lang === 'yi' ? ensureHebrewSources().catch(() => {}) : Promise.resolve(),
  ]);

  bridge = new UeHudBridge();
  const film = new UeFilmController({
    bridge,
    initialEra: era,
    initialSolarHour: 12,
    onChange: () => {
      hud.sync();
      syncPointerOverUi();
    },
  });

  const amahScale = (std: AmahStandardId = shittah.amahStandard): number =>
    AMAH_STANDARDS[std].meters / BASE_AMAH_METERS;

  const templeMeters = (amos: Vec3): Vec3 =>
    templeAmosToWorldMeters(amos[0], amos[1], amos[2], amahScale(shittah.amahStandard));

  const ensureAudio = (): UeAudioEngine | null => {
    if (audioEngine) return audioEngine;
    try {
      audioEngine = new UeAudioEngine(mixerPreview);
      return audioEngine;
    } catch {
      return null;
    }
  };

  const setUnifiedSound = async (on: boolean): Promise<boolean> => {
    userMutedAudio = !on;
    const engine = ensureAudio();
    if (!engine) return false;
    const playing = await engine.setEnabled(on);
    mixerPreview = engine.state;
    listenIn?.syncSound();
    hud.sync();
    return playing;
  };

  const loadEventsAndSequences = (): Promise<void> => {
    if (eventsLib && sequencesLib && avodahGuideLib) return Promise.resolve();
    return (eventsPromise ??= Promise.all([
      import('../data/events'),
      import('../data/sequences'),
      import('../data/avodahGuide').catch(() => null),
    ]).then(([ev, seq, guide]) => {
      eventsLib = ev;
      sequencesLib = seq;
      avodahGuideLib = guide;
      hud.sync();
    }).catch((err: unknown) => {
      eventsPromise = null;
      console.error('[ue-hud] Failed to load Avodah/Events data:', err);
    }));
  };

  const getSequenceStages = (id: GuideId): readonly { readonly id: string; readonly durationSec: number }[] => {
    try {
      if (FESTIVAL_ID_SET.has(id)) {
        return eventsLib?.getEventForEra(id as Parameters<EventLibrary['getEventForEra']>[0], era)?.stages ?? [];
      }
      return sequencesLib?.getSequenceForEra(
        id as Parameters<SequenceLibrary['getSequenceForEra']>[0],
        era,
        shittah.evenHashtiyah,
        shittah.yomKippurMusafOrder,
      )?.stages ?? [];
    } catch {
      return [];
    }
  };

  const emitFlyToSource = (sourceId: string): void => {
    const entry = SOURCE_INDEX_MAP[sourceId];
    if (!entry) return;
    film.suppressNextFlyToView(80);
    const cam: EraCamera | undefined = sourceView(sourceId, era) ?? entry.focusAmos;
    const cameraMeters = cam
      ? {
          pos: entry.category === 'archaeology' && cam === entry.focusAmos
            ? [cam.pos[0] * AMAH, cam.pos[1] * AMAH, cam.pos[2] * AMAH] as [number, number, number]
            : [...templeMeters(cam.pos)] as [number, number, number],
          target: entry.category === 'archaeology' && cam === entry.focusAmos
            ? [cam.target[0] * AMAH, cam.target[1] * AMAH, cam.target[2] * AMAH] as [number, number, number]
            : [...templeMeters(cam.target)] as [number, number, number],
          ...(cam.fov !== undefined ? { fov: cam.fov } : {}),
        }
      : undefined;
    bridge.emit({
      type: 'flyToSource',
      sourceId,
      ...(entry.era ? { eraId: entry.era } : {}),
      ...(cam ? { cameraAmos: cam } : {}),
      ...(cameraMeters ? { cameraMeters, ueCm: worldMetersToUeCm(cameraMeters.target) } : {}),
    });
  };

  const syncTelemetry = (): void => {
    const eraTitle = localizeEraName(lang, TEMPLE_ERA_MAP[era]).split(' (')[0]!;
    overlays.syncTelemetry({
      eraTitle,
      amahStandard: shittah.amahStandard,
      zone: activeZone,
      fps: lastFps,
      packVersion,
      headsetName: vrState.headsetName,
    });
  };

  const setEraInternal = (next: TempleEraId, fly: boolean): void => {
    const changed = era !== next;
    era = next;
    film.setEra(next);
    recordEraVisited(next);
    if (changed || fly) {
      bridge.emit({ type: 'setEra', eraId: next, fly });
    }
    compareBar?.setEra(next);
    syncTelemetry();
    hud.sync();
  };

  const setSolarHourInternal = (hour: number): void => {
    liveFollowing = false;
    timelapseOn = false;
    film.setSolarHour(hour);
    const preset = lightingPresetForHour(film.solarHour);
    const isNight = film.solarHour < 5.5 || film.solarHour >= 19.25;
    bridge.emit({ type: 'setSolarHour', hour: film.solarHour, timelapse: false });
    bridge.emit({ type: 'setLighting', preset });
    bridge.emit({ type: 'setTimeOfDay', hour: film.solarHour, preset, isNight, timelapse: false });
    hud.sync();
  };

  const setLanguageInternal = (next: Lang): void => {
    if (next === lang) return;
    lang = next;
    applyDocLang(next);
    try {
      window.localStorage.setItem(LANGUAGE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
    bridge.emit({ type: 'setLanguage', lang: next, rtl: isRtlLang(next) });
    void Promise.all([
      ensureLocalePack(next).catch(() => {}),
      next === 'he' || next === 'yi' ? ensureHebrewSources().catch(() => {}) : Promise.resolve(),
    ]).then(() => {
      hud.setLanguage(next);
      overlays.setLanguage(next);
      palette?.setLang(next);
      if (ueAccountUsesFallbackName && ueAccountProfile && ueAccountOverride?.user) {
        const localized = DEFAULT_ACCOUNT_NAME[next];
        ueAccountProfile = { ...ueAccountProfile, name: localized };
        ueAccountOverride = { ...ueAccountOverride, user: { ...ueAccountOverride.user, name: localized } };
        ueAccountDialog?.setProfile(ueAccountProfile);
      }
      ueAccountDialog?.setLanguage(next);
      listenIn?.setLanguage(next);
      passportModal?.setLanguage(next);
      storyTheater?.setLanguage(next);
      classroomCtrl?.setLanguage(next);
      compareBar?.setLang(next);
      sanitizeUeDom(document.body);
      syncTelemetry();
      hud.sync();
    });
  };

  const applyShittahInternal = (patch: Partial<ShittahOptions>): void => {
    const prevAmah = shittah.amahStandard;
    const changedKeys = changedShittahKeys(patch, shittah);
    const prev = shittah;
    shittah = { ...shittah, ...patch };
    const diffPatch: Partial<ShittahOptions> = {};
    for (const k of changedKeys) {
      (diffPatch as Record<string, unknown>)[k] = shittah[k];
    }

    const loadedShittos = getLoadedShittos();
    let matchedPresetId: ShittahPresetId | null = pendingPresetClick;
    pendingPresetClick = null;
    if (!matchedPresetId && loadedShittos && Object.keys(patch).length >= 10) {
      const hit = loadedShittos.SHITTAH_PRESETS.find((preset) =>
        (Object.keys(preset.options) as (keyof ShittahOptions)[]).every((k) => preset.options[k] === shittah[k]),
      );
      if (hit) matchedPresetId = hit.id;
    }

    if (matchedPresetId) {
      bridge.emit({ type: 'applyPreset', presetId: matchedPresetId, options: { ...shittah } });
    }
    if (changedKeys.length > 0) {
      bridge.emit({ type: 'setShittah', patch: diffPatch });
    }
    if (shittah.amahStandard !== prevAmah) {
      setMinimapAmahScale(amahScale(shittah.amahStandard));
      bridge.emit({
        type: 'setAmahStandard',
        std: shittah.amahStandard,
        meters: AMAH_STANDARDS[shittah.amahStandard].meters,
      });
      syncTelemetry();
    } else if (prev === shittah && changedKeys.length === 0 && !matchedPresetId) {
      return;
    }
    hud.sync();
  };

  const resolveStageIndex = (id: GuideId, stageOrId: number | string | undefined): number => {
    const stages = getSequenceStages(id);
    if (typeof stageOrId === 'number' && Number.isFinite(stageOrId)) {
      const clamped = Math.max(0, Math.floor(stageOrId));
      return stages.length > 0 ? Math.min(stages.length - 1, clamped) : clamped;
    }
    if (typeof stageOrId === 'string') {
      const found = stages.findIndex((s) => s.id === stageOrId);
      if (found >= 0) return found;
    }
    return 0;
  };

  const startSequenceInternal = (id: GuideId, stage: number | string, playing: boolean): void => {
    void loadEventsAndSequences().then(() => {
      const idx = resolveStageIndex(id, stage);
      sequenceState = { id, stage: idx, playing, seconds: 0 };
      bridge.emit({ type: 'startSequence', id, stage: sequenceState.stage, playing });
      hud.sync();
      syncPointerOverUi();
    });
  };

  const exitSequenceInternal = (): void => {
    if (!sequenceState) return;
    sequenceState = null;
    liveFollowing = false;
    bridge.emit({ type: 'exitSequence' });
    hud.sync();
    syncPointerOverUi();
  };

  const openStoryTheater = async (storyId: StoryId): Promise<void> => {
    recordStoryWatched(storyId);
    activeStoryId = storyId;
    bridge.emit({ type: 'startStory', storyId });
    const { createStoryTheater } = await import('../ui/storyTheater');
    storyTheater ??= createStoryTheater(ui, {
      applyScene(spec, scene, sceneIdx) {
        activeStoryId = spec.id;
        if (scene.era !== era) setEraInternal(scene.era, false);
        bridge.emit({ type: 'storyStep', storyId: spec.id, sceneIdx, sceneId: scene.id, action: 'jump' });
      },
      onSpeakingChange(speaking) {
        audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
        audioEngine?.setDuck('music', speaking ? 0.18 : 1);
      },
      onNoVoice(msg) { hud.toast(msg, 4500); },
      openSource(sourceId) {
        hud.openSource(sourceId);
        emitFlyToSource(sourceId);
      },
      onExit() {
        const exitingId = activeStoryId;
        activeStoryId = null;
        if (exitingId) {
          bridge.emit({ type: 'storyStep', storyId: exitingId, sceneIdx: -1, action: 'exit' });
        }
        syncPointerOverUi();
      },
    }, lang);
    storyTheater.setLanguage(lang);
    storyTheater.start(storyId, Boolean(audioEngine?.enabled));
    syncPointerOverUi();
  };

  const openListenInPanel = async (scriptId?: string): Promise<void> => {
    const [{ createListenInController }, { SpatialSoundscape }] = await Promise.all([
      import('../ui/listenInPanel'),
      import('../engine/spatialSoundscape'),
    ]);
    if (!listenIn) {
      const relativeFetch: typeof fetch = (input, init) => {
        if (typeof input === 'string' && input.startsWith('/audio/')) {
          return fetch(`./${input.slice(1)}`, init);
        }
        return fetch(input, init);
      };
      const soundscape = new SpatialSoundscape({
        getEngine: () => audioEngine?.asAudioEngine(),
        fetchImpl: relativeFetch,
      });
      listenIn = createListenInController(ui, lang, {
        getEngine: () => audioEngine?.asAudioEngine(),
        soundscape,
        getFrame: () => ({
          listener: viewerPos,
          era,
          night: film.solarHour < 5.5 || film.solarHour >= 19.25,
          holyDay: Boolean(liveMoment?.hebrewDate.isShabbos),
          scale: amahScale(shittah.amahStandard),
          reading: {
            sheniChambersOrder: shittah.sheniChambersOrder,
            ezrasNashim: shittah.ezrasNashim,
            outerCourt: shittah.outerCourt,
            rishonBroadWall,
          },
          interior: false,
          tunnel: false,
          blocked: Boolean(storyTheater?.active || sequenceState),
          quiet: film.mode === 'cinematic' && film.playing,
          kohanim: showKohanim,
          others: showOtherPeople,
        }),
        isMutedByUser: () => userMutedAudio,
        setSound(on) { void setUnifiedSound(on); },
        setHrtf(on) { actions.setAudioHrtf?.(on); },
        isHrtfOn: () => Boolean(audioEngine?.state.hrtf ?? mixerPreview.hrtf),
        onBeforeListen() {
          if (sequenceState?.playing) actions.playSequence(false);
        },
        onFlyNear(view) {
          const camMeters = { pos: templeMeters(view.pos), target: templeMeters(view.target), fov: view.fov };
          bridge.emit({ type: 'flyToView', viewId: 'listen_in', kind: 'listen_in', cameraAmos: view, cameraMeters: camMeters });
        },
        onOpenSource(sourceId) {
          hud.openSource(sourceId);
          emitFlyToSource(sourceId);
        },
        isDrawerOrModalOpen: () => hud.overlayOpen || actions.state.studyModalOpen,
      });
    }
    listenIn.open(scriptId);
    syncPointerOverUi();
  };

  const openAccountModal = (): void => {
    ueAccountDialog ??= createUeAccountDialog(document.body, lang, {
      onOpenPassport() { void openPassportModal(); },
      onSignOut() {
        advanceAccountTokenSeq();
        ueAccountProfile = null;
        ueAccountOverride = null;
        ueAccountUsesFallbackName = false;
        const btn = ui.querySelector<HTMLElement>('[data-ref="accountBtn"]');
        btn?.classList.remove('is-signed-in');
        bridge.emit({ type: 'accountSignOut' });
        hud.sync();
      },
      onClose() { syncPointerOverUi(); },
    });
    ueAccountDialog.setLanguage(lang);
    ueAccountDialog.setProfile(ueAccountProfile);
    ueAccountDialog.open();
    syncPointerOverUi();
  };

  const openPassportModal = async (options?: { focusOffline?: boolean }): Promise<void> => {
    const { createPassportModal } = await import('../ui/passportModal');
    passportModal ??= createPassportModal(ui, {
      onOpenEra(eraId) { setEraInternal(eraId, true); },
      onOpenStory(storyId) { void openStoryTheater(storyId); },
      onOpenKeilim(kliId) {
        recordKeliInspected(kliId);
        bridge.emit({ type: 'inspectKli', kliId });
      },
      onOpenPlaythrough(ptId) {
        recordPlaythroughCompleted(ptId);
        bridge.emit({ type: 'startPlaythrough', playthroughId: ptId });
      },
      onOpenShittah(key) { hud.openShittah(key); },
      onClose() { syncPointerOverUi(); },
    }, lang);
    passportModal.setLanguage(lang);
    passportModal.open(options);
    syncPointerOverUi();
  };

  const openShittahCompare = async (): Promise<void> => {
    const [shittosMod, { createShittahCompareBar }] = await Promise.all([
      ensureShittos(),
      import('../ui/shittahCompareBar'),
    ]);
    compareBar ??= createShittahCompareBar({
      getLang: () => lang,
      getEra: () => era,
      onApplyPresetA(presetId) {
        const hit = shittosMod.SHITTAH_PRESETS.find((p) => p.id === presetId);
        if (!hit) return;
        pendingPresetClick = presetId;
        applyShittahInternal(hit.options);
      },
      onChangeComparison(presetA, presetB, opacity) {
        bridge.emit({ type: 'compareShittos', active: true, presetA, presetB, opacity: opacity / 100 });
      },
      onHighlightKey(key) {
        if (key) {
          const ctrl = shittosMod.SHITTAH_CONTROLS.find((c) => c.key === key);
          if (ctrl) film.flyTo(templeMeters(ctrl.focusAmos.pos), templeMeters(ctrl.focusAmos.target), ctrl.focusAmos.fov);
        }
      },
      onFocusCamera(cam) {
        film.flyTo(templeMeters(cam.pos), templeMeters(cam.target));
      },
      onClose() {
        bridge.emit({ type: 'compareShittos', active: false });
        syncPointerOverUi();
      },
    });
    compareBar.setLang(lang);
    compareBar.setEra(era);
    compareBar.open();
    syncPointerOverUi();
  };

  const setClassroomInternal = async (on: boolean): Promise<void> => {
    if (on && !classroomCtrl) {
      const [{ createClassroomController }] = await Promise.all([
        import('../ui/classroomBar'),
        import('../styles/classroom.css'),
      ]);
      classroomCtrl = createClassroomController(ui, {
        previous() {
          const chs = film.chapters;
          const cur = film.getCurrentChapter();
          const idx = Math.max(0, chs.indexOf(cur) - 1);
          film.seek(chs[idx]!.start);
        },
        next() {
          const chs = film.chapters;
          const cur = film.getCurrentChapter();
          const idx = Math.min(chs.length - 1, chs.indexOf(cur) + 1);
          film.seek(chs[idx]!.start);
        },
        setCutaway(v) { actions.setSanctuaryCutaway(v); },
        setKedushah(v) { actions.setKedushah(v); },
        setLanguage(l) { actions.setLanguage(l); },
        print() { actions.printSheet(); },
        exit() { void setClassroomInternal(false); },
      });
    }
    classroomCtrl?.setLanguage(lang);
    classroomCtrl?.setEnabled(on);
    classroomCtrl?.setCutawayActive(cutawayOn);
    classroomCtrl?.setKedushahActive(kedushahOn);
    document.body.classList.toggle('is-classroom', on);
    bridge.emit({ type: 'setOverlay', overlay: 'classroom', value: on });
    hud.sync();
    syncPointerOverUi();
  };

  const handleSearchAction = (action: SearchAction): void => {
    switch (action.kind) {
      case 'era':
        setEraInternal(action.id, true);
        break;
      case 'source':
        hud.openSource(action.id);
        emitFlyToSource(action.id);
        break;
      case 'story':
        void openStoryTheater(action.id);
        break;
      case 'ceremony':
        startSequenceInternal(action.id, 0, true);
        break;
      case 'korban':
        startSequenceInternal('korbanos', action.stage, false);
        break;
      case 'korban_seq':
        startSequenceInternal(action.id, 0, false);
        break;
      case 'playthrough':
        recordPlaythroughCompleted(action.id);
        bridge.emit({ type: 'startPlaythrough', playthroughId: action.id });
        break;
      case 'kli':
        recordKeliInspected(action.id);
        bridge.emit({ type: 'inspectKli', kliId: action.id });
        if (Object.hasOwn(SOURCE_INDEX_MAP, action.id)) hud.openSource(action.id);
        break;
      case 'shittah':
        void ensureShittos().then((mod) => {
          const preset = mod.SHITTAH_PRESETS.find((p) => p.id === action.id);
          if (!preset) return;
          pendingPresetClick = preset.id;
          applyShittahInternal(preset.options);
        });
        break;
      case 'tool':
        switch (action.id) {
          case 'sanctuary_cutaway': actions.setSanctuaryCutaway(!cutawayOn); break;
          case 'kedushah_zones': actions.setKedushah(!kedushahOn); break;
          case 'measure_ruler': actions.setMeasure(!measuringOn); break;
          case 'lens_subterranean': actions.setVisualContextLens?.('subterranean', !lenses.subterranean); break;
          case 'lens_certainty': actions.setVisualContextLens?.('certainty', !lenses.certainty); break;
          case 'lens_sightlines': actions.setVisualContextLens?.('sightlines', !lenses.sightlines); break;
          case 'lens_era_ghost': actions.setVisualContextLens?.('eraGhost', !lenses.eraGhost); break;
          case 'lens_find_pins': actions.setVisualContextLens?.('findPins', !lenses.findPins); break;
          case 'lens_horizon_compass': actions.setVisualContextLens?.('horizonCompass', !lenses.horizonCompass); break;
          case 'lens_stratigraphy': actions.setVisualContextLens?.('stratigraphy', !lenses.stratigraphy); break;
          case 'lens_stations_journey': actions.setVisualContextLens?.('stationsJourney', !lenses.stationsJourney); break;
          case 'present_day_overlay': actions.setPresentDay(today === 'off' ? 'overlay' : 'off'); break;
          case 'daily_learning':
            if (hud.mode === 'hidden') hud.setMode('full');
            hud.openTab('daily');
            break;
          case 'learning_passport': void openPassportModal(); break;
          case 'offline_classroom': void openPassportModal({ focusOffline: true }); break;
          case 'classroom_mode': void setClassroomInternal(!(classroomCtrl?.enabled ?? false)); break;
          case 'compare_shittos': void openShittahCompare(); break;
          case 'print_sources': actions.printSheet(); break;
          case 'keilim_studio': bridge.emit({ type: 'inspectKli', kliId: 'aron_habris' }); break;
          case 'guided_tour': actions.openGuidedTour(); break;
          case 'shiur_studio': actions.openShiur(); break;
        }
        break;
    }
    hud.sync();
    syncPointerOverUi();
  };

  const openSearchPalette = async (): Promise<void> => {
    if (hud.mode === 'cinema') return;
    if (!palette) {
      const { createCommandPalette } = await import('../ui/commandPalette');
      palette = createCommandPalette({
        getLang: () => lang,
        onSelect: handleSearchAction,
        onOpenChange(open) {
          document.body.classList.toggle('has-search', open);
          syncPointerOverUi();
        },
      });
    }
    palette.setLang(lang);
    palette.open();
    const cmdp = document.querySelector<HTMLElement>('.cmdp-backdrop');
    if (cmdp && cmdp.parentElement === document.body && document.body.lastElementChild !== cmdp) {
      document.body.appendChild(cmdp);
    }
    syncPointerOverUi();
  };

  const actions: HudActions = {
    openSearch() { void openSearchPalette(); },
    openAccount() { openAccountModal(); },
    saveCurrentViewQuick() {
      const snap = ueAccountOverride ?? getAccountSnapshot();
      if (snap.status !== 'signed_in') {
        openAccountModal();
        return;
      }
      const cam = TEMPLE_ERA_MAP[era].overviewCameraAmos;
      void saveBookmark({
        kind: 'view',
        title: localizeEraName(lang, TEMPLE_ERA_MAP[era]),
        eraId: era,
        payload: {
          cameraAmos: { pos: [...cam.pos], target: [...cam.target], ...(cam.fov ? { fov: cam.fov } : {}) },
          solarHour: film.solarHour,
        },
      });
    },
    saveCurrentShittahQuick() {
      const snap = ueAccountOverride ?? getAccountSnapshot();
      if (snap.status !== 'signed_in') {
        openAccountModal();
        return;
      }
      void saveShittahPreset({ name: localizeEraName(lang, TEMPLE_ERA_MAP[era]), options: { ...shittah } });
    },
    applyCustomShittahPreset(options) {
      applyShittahInternal(options as Partial<ShittahOptions>);
    },
    toggleSourceBookmark(sourceId, title) {
      const snap = ueAccountOverride ?? getAccountSnapshot();
      if (snap.status !== 'signed_in') {
        openAccountModal();
        return;
      }
      void saveBookmark({ kind: 'source', sourceId, title, eraId: era });
    },
    state: {
      get era() { return era; },
      get today() { return today; },
      get todayOpacity() { return todayOpacity; },
      get shittah() { return shittah; },
      get sequence() {
        if (!sequenceState) return null;
        const stages = getSequenceStages(sequenceState.id);
        const dur = stages[sequenceState.stage]?.durationSec ?? 18;
        seqScratch.id = sequenceState.id;
        seqScratch.stage = sequenceState.stage;
        seqScratch.playing = sequenceState.playing;
        seqScratch.progress = Math.max(0, Math.min(1, sequenceState.seconds / Math.max(1, dur)));
        return seqScratch;
      },
      get events() { return eventsLib; },
      get sequences() { return sequencesLib; },
      get avodahGuide() { return avodahGuideLib; },
      get live() {
        if (!liveMoment) return null;
        liveScratch.moment = liveMoment;
        liveScratch.following = liveFollowing;
        return liveScratch;
      },
      get quality() { return quality; },
      get showPeople() { return showKohanim || showOtherPeople; },
      get showKohanim() { return showKohanim; },
      get showOtherPeople() { return showOtherPeople; },
      get overheardVoices() { return overheardVoices; },
      get immersiveUi() { return immersiveUi; },
      get renderer(): 'webgl' | 'webgpu' { return 'webgl'; },
      get rendererSummary() { return ENGINE_LABEL[lang]; },
      get webgpuSupported() { return false; },
      get sound() { return audioEngine?.enabled ?? false; },
      get soundAutoplayBlocked() { return Boolean(audioEngine?.autoplayBlocked); },
      get audioMixer() { return audioEngine?.state ?? mixerPreview; },
      get scaleRef() { return scaleRefOn; },
      get existingPlatform() { return existingPlatformOn; },
      get matmoniyos() { return matmoniyosOn; },
      get sanctuaryCutaway() { return cutawayOn; },
      get classroom() { return classroomCtrl?.enabled ?? false; },
      get kedushah() { return kedushahOn; },
      get visualContext() { return lenses; },
      get rishonBroadWall() { return rishonBroadWall; },
      get realism() { return realismMode; },
      get account() { return ueAccountOverride ?? getAccountSnapshot(); },
      get studyModalOpen() {
        return Boolean(palette?.isOpen() || ueAccountDialog?.isOpen || passportModal?.isOpen);
      },
      get isNight() { return film.solarHour < 5.5 || film.solarHour >= 19.25; },
      get liveNight() { return liveFollowing && (film.solarHour < 5.5 || film.solarHour >= 19.25); },
      get timelapse() { return timelapseOn; },
    },
    refresh() {
      hud.sync();
      sanitizeUeDom(ui);
      syncPointerOverUi();
    },
    setSolarHour: setSolarHourInternal,
    setTimelapse(on) {
      timelapseOn = Boolean(on);
      const preset = lightingPresetForHour(film.solarHour);
      const isNight = film.solarHour < 5.5 || film.solarHour >= 19.25;
      bridge.emit({ type: 'setSolarHour', hour: film.solarHour, timelapse: timelapseOn });
      bridge.emit({ type: 'setTimeOfDay', hour: film.solarHour, preset, isNight, timelapse: timelapseOn });
      hud.sync();
    },
    async exportGLB() {
      // WebGL-only GLB export is intentionally disabled in the zero-Three.js UE5 HUD bundle (H5).
      throw new Error('GLB export unavailable in UE5 HUD mode');
    },
    setLanguage: setLanguageInternal,
    setEra: setEraInternal,
    setPresentDay(mode, opacity) {
      today = mode;
      if (typeof opacity === 'number' && Number.isFinite(opacity)) todayOpacity = opacity;
      bridge.emit({ type: 'setOverlay', overlay: 'today', value: today, opacity: todayOpacity });
      hud.sync();
    },
    walkChannel() {
      if (era !== 'bayis_rishon' && era !== 'bayis_sheni' && era !== 'bayis_sheni_ezra') {
        setEraInternal('bayis_rishon', false);
      }
      bridge.emit({ type: 'flyToView', viewId: 'chizkiyahu_tunnel', kind: 'channel' });
      hud.sync();
    },
    visitLandmark(id) {
      if (today === 'off') today = 'overlay';
      bridge.emit({ type: 'setOverlay', overlay: 'today', value: today, opacity: todayOpacity });
      bridge.emit({ type: 'flyToView', viewId: id, kind: 'landmark' });
      hud.sync();
    },
    setScaleReference(on) {
      scaleRefOn = on;
      bridge.emit({ type: 'setOverlay', overlay: 'scaleRef', value: on });
      hud.sync();
    },
    setExistingPlatform(on) {
      existingPlatformOn = on;
      bridge.emit({ type: 'setOverlay', overlay: 'existingPlatform', value: on });
      hud.sync();
    },
    setMatmoniyos(on) {
      matmoniyosOn = on;
      bridge.emit({ type: 'setOverlay', overlay: 'matmoniyos', value: on });
      hud.sync();
    },
    setSanctuaryCutaway(on) {
      cutawayOn = on;
      classroomCtrl?.setCutawayActive(on);
      bridge.emit({ type: 'toggleCutaway', on });
      hud.sync();
    },
    dismissTopOverlay() {
      if (listenIn?.isOpen) { listenIn.close(); syncPointerOverUi(); return true; }
      if (compareBar?.isOpen()) { compareBar.close(); syncPointerOverUi(); return true; }
      if (cutawayOn) { actions.setSanctuaryCutaway(false); return true; }
      if (kedushahOn) { actions.setKedushah(false); return true; }
      if (lenses.subterranean) { actions.setVisualContextLens?.('subterranean', false); return true; }
      if (measuringOn) { actions.setMeasure(false); return true; }
      return false;
    },
    onHudModeChange(mode: HudMode) {
      if (mode === 'cinema') {
        palette?.close();
        compareBar?.close();
      }
      bridge.emit({ type: 'hudMode', mode });
      syncPointerOverUi();
    },
    openSpotlight(spotlight) {
      if (spotlight.shittah) applyShittahInternal(spotlight.shittah);
      setEraInternal(spotlight.era, false);
      if (spotlight.action?.kind === 'story') {
        void openStoryTheater(spotlight.action.storyId);
      } else if (spotlight.action?.kind === 'keilim') {
        bridge.emit({ type: 'inspectKli', kliId: spotlight.action.vesselId });
        hud.openSource(spotlight.sourceId);
      } else if (spotlight.action?.kind === 'playthrough') {
        bridge.emit({ type: 'startPlaythrough', playthroughId: spotlight.action.playthroughId });
      } else if (spotlight.action?.kind === 'event') {
        startSequenceInternal(spotlight.action.eventId, spotlight.action.stepId ?? 0, false);
      } else if (spotlight.action?.kind === 'view') {
        const { focus } = spotlight.action;
        if (spotlight.action.preset) film.flyToPoi(spotlight.action.preset);
        else film.flyTo(templeMeters(focus.pos), templeMeters(focus.target), focus.fov);
      } else if (spotlight.action?.kind === 'sequence') {
        startSequenceInternal(spotlight.action.sequenceId, spotlight.action.stageId ?? 0, false);
      } else {
        hud.openSource(spotlight.sourceId);
        emitFlyToSource(spotlight.sourceId);
      }
    },
    openGuidedTour() {
      bridge.emit({ type: 'flyToView', viewId: 'guided_tour', kind: 'awe' });
      hud.openTab('tour');
    },
    openListenIn(toggle) {
      if (toggle && listenIn?.isOpen) {
        listenIn.close();
        syncPointerOverUi();
      } else {
        void openListenInPanel();
      }
    },
    openShiur() {
      openAccountModal();
    },
    openPassport(options) {
      void openPassportModal(options);
    },
    openShittahCompare() {
      void openShittahCompare();
    },
    openArchStudio() {
      bridge.emit({ type: 'inspectKli', kliId: 'soreg_warning_stone' });
      hud.openSource('soreg_warning_stone');
    },
    printSheet() {
      void import('../ui/teacherSheet').then(({ openPrintableSourceSheet }) => {
        void openPrintableSourceSheet({ lang: baseLang(lang), era, shittah });
      });
    },
    setClassroom(on) { void setClassroomInternal(on); },
    setKedushah(on) {
      kedushahOn = on;
      classroomCtrl?.setKedushahActive(on);
      bridge.emit({ type: 'toggleKedushah', on });
      hud.sync();
    },
    setVisualContextLens(lens, on) {
      lenses[lens] = on;
      if (lens === 'subterranean') {
        bridge.emit({ type: 'toggleSubterranean', on });
      }
      bridge.emit({ type: 'setVisualLens', lens, on });
      hud.sync();
    },
    setRishonBroadWall(on) {
      rishonBroadWall = on;
      bridge.emit({ type: 'setOverlay', overlay: 'rishonBroadWall', value: on });
      hud.sync();
    },
    replayWalkthrough() {
      hud.openTab('tour');
    },
    setRealismMode(mode) {
      realismMode = mode;
      hud.sync();
    },
    openKeilimStudio(id?: InspectableKliId) {
      const kliId = id ?? 'aron_habris';
      recordKeliInspected(kliId);
      bridge.emit({ type: 'inspectKli', kliId });
      if (Object.hasOwn(SOURCE_INDEX_MAP, kliId)) hud.openSource(kliId);
    },
    playAweMoment(id: AweMomentId) {
      bridge.emit({ type: 'flyToView', viewId: id, kind: 'awe' });
    },
    startPlaythrough(id: PlaythroughMenuId) {
      recordPlaythroughCompleted(id);
      bridge.emit({ type: 'startPlaythrough', playthroughId: id });
    },
    watchStory(id: StoryId) {
      void openStoryTheater(id);
    },
    async enterVR() {
      bridge.emit({ type: 'vrCommand', action: 'enterVr', value: true });
      return true;
    },
    setShittah: applyShittahInternal,
    templeMeters,
    loadEvents() { void loadEventsAndSequences(); },
    startSequence: startSequenceInternal,
    goLive() {
      if (!liveMoment) return;
      liveFollowing = true;
      const preset = liveMoment.lighting;
      const hour = preset === 'tamid_morning' ? 7 : preset === 'midday' ? 12 : preset === 'tamid_afternoon' ? 15.5 : 21;
      film.setSolarHour(hour);
      bridge.emit({ type: 'setLighting', preset });
      bridge.emit({ type: 'setSolarHour', hour, timelapse: false });
      bridge.emit({ type: 'setTimeOfDay', hour, preset, isNight: preset === 'twilight', timelapse: false });
      if (liveMoment.kind === 'sequence') {
        startSequenceInternal(liveMoment.sequenceId, liveMoment.stageIndex, false);
      } else {
        startSequenceInternal(liveMoment.eventId, liveMoment.stageId, false);
      }
    },
    playSequence(playing) {
      if (!sequenceState) return;
      sequenceState = { ...sequenceState, playing };
      bridge.emit({ type: 'startSequence', id: sequenceState.id, stage: sequenceState.stage, playing });
      hud.sync();
    },
    exitSequence: exitSequenceInternal,
    setQuality(next) {
      quality = next;
      bridge.emit({ type: 'setQuality', preset: next });
      hud.sync();
    },
    setShowPeople(on) {
      showKohanim = showOtherPeople = on;
      bridge.emit({ type: 'setShowPeople', on });
      hud.sync();
    },
    setShowKohanim(on) {
      showKohanim = on;
      bridge.emit({ type: 'setShowKohanim', on });
      hud.sync();
    },
    setShowOtherPeople(on) {
      showOtherPeople = on;
      bridge.emit({ type: 'setShowOtherPeople', on });
      hud.sync();
    },
    setOverheardVoices(on) {
      overheardVoices = on;
      hud.sync();
    },
    setImmersiveUi(on) {
      immersiveUi = on;
      hud.sync();
    },
    toggleSound: () => setUnifiedSound(!(audioEngine?.enabled ?? false)),
    setAudioVolume(target: 'master' | AudioBusName, value: number) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
      mixerPreview = { ...mixerPreview, [target]: clamped };
      audioEngine?.setVolume(target, clamped);
      hud.sync();
    },
    setAudioHrtf(on) {
      mixerPreview = { ...mixerPreview, hrtf: on };
      audioEngine?.setHrtf(on);
      hud.sync();
    },
    shareUrl() {
      return `https://mikdash.app/?era=${encodeURIComponent(era)}&lang=${encodeURIComponent(lang)}`;
    },
    viewUrl() {
      return `https://mikdash.app/?era=${encodeURIComponent(era)}&hour=${film.solarHour.toFixed(2)}&lang=${encodeURIComponent(lang)}`;
    },
    feedbackDiagnostics() {
      return {
        era,
        lang,
        navMode: film.ueMode,
        quality,
        amahStandard: shittah.amahStandard,
      };
    },
    setMeasure(on) {
      measuringOn = on;
      hud.setMeasuring(on);
      overlays.setRuler(on);
      bridge.emit({ type: 'toggleRuler', on });
      hud.sync();
      syncPointerOverUi();
    },
    onNarratorSpeakingChange(speaking) {
      audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
      audioEngine?.setDuck('music', speaking ? 0.18 : 1);
    },
  };

  const hud = bridge.withRemoteSync(() => new TempleHUD(ui, film as unknown as CinematicFlythrough, actions, {
    mode: 'full',
    lang,
  }));

  const overlays = createUeOverlays(ui, lang, ueMode === 'vr', vrState, {
    onVrCommand(action, value) {
      if (action === 'locomotion' && (value === 'teleport' || value === 'smooth')) {
        vrState = { ...vrState, locomotion: value };
      } else if (action === 'snapTurn' && (value === 0 || value === 30 || value === 45)) {
        vrState = { ...vrState, snapAngle: value };
      } else if (action === 'heightMode' && (value === 'standing' || value === 'seated')) {
        vrState = { ...vrState, heightMode: value };
      } else if (action === 'comfortVignette' && typeof value === 'boolean') {
        vrState = { ...vrState, comfortVignette: value };
      } else if (action === 'toggleTablet' && typeof value === 'boolean') {
        vrState = { ...vrState, tabletVisible: value };
      }
      bridge.emit({ type: 'vrCommand', action, ...(value !== undefined ? { value } : {}) });
    },
    onCloseRuler() {
      measuringOn = false;
      hud.setMeasuring(false);
      bridge.emit({ type: 'toggleRuler', on: false });
      hud.sync();
      syncPointerOverUi();
    },
  });

  // Capture-phase semantic interceptors for presets, deduplicated flyToSource (M3), and legal links (L1).
  ui.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (!target) return;

    const legalLink = target.closest<HTMLAnchorElement>('a[href]');
    const rawHref = legalLink?.getAttribute('href');
    if (legalLink && rawHref && Object.hasOwn(LEGAL_REWRITES, rawHref)) {
      legalLink.setAttribute('href', LEGAL_REWRITES[rawHref]!);
    }

    const presetBtn = target.closest<HTMLElement>('[data-preset]');
    if (presetBtn?.dataset.preset) {
      pendingPresetClick = presetBtn.dataset.preset as ShittahPresetId;
    }

    const flyBtn = target.closest<HTMLElement>('[data-fly], .src-row[data-source]');
    const sourceId = flyBtn?.dataset.fly ?? flyBtn?.dataset.source;
    if (sourceId && Object.hasOwn(SOURCE_INDEX_MAP, sourceId)) {
      // Suppress the redundant generic `flyToView` that TempleHUD triggers synchronously next (M3).
      emitFlyToSource(sourceId);
    }
  }, { capture: true });

  // Bubble-phase listener for `[data-ref="stageLabels"]` so we read `aria-pressed` AFTER hud.ts flips it (H6).
  ui.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const labelsBtn = target?.closest<HTMLElement>('[data-ref="stageLabels"]');
    if (!labelsBtn) return;
    const next = labelsBtn.getAttribute('aria-pressed') === 'true';
    if (next !== stageLabelsOn) {
      stageLabelsOn = next;
      bridge.emit({ type: 'toggleLabels', on: next });
    }
  });

  // Boot-registered capture keydown coordinator (runs BEFORE lazily mounted CommandPalette)
  // so stacked Account-over-Search traps Tab/Shift+Tab/Escape strictly inside Account (M2).
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;
    const top = topDialog();
    if (ueAccountDialog?.isOpen && (!top || ueAccountDialog.element.contains(top))) {
      if (ueAccountDialog.handleKeyDown(event)) {
        syncPointerOverUi();
        return;
      }
    }
    if (event.key !== 'Escape') return;
    if (palette?.isOpen() && top?.closest('.cmdp-backdrop')) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      palette.close();
      syncPointerOverUi();
      return;
    }
    // After any other Escape handler runs, refresh pointerOverUi state (C1).
    window.requestAnimationFrame(() => syncPointerOverUi());
  }, { capture: true });

  // Observe modal/drawer attribute changes to keep DOM sanitization (H5/L1) and pointerOverUi (C1) synced.
  const domObserver = new MutationObserver(() => {
    sanitizeUeDom(document.body);
    syncPointerOverUi();
  });
  domObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['hidden', 'inert', 'class'],
  });
  sanitizeUeDom(document.body);

  // -------------------------------------------------------------------------
  // Pointer pass-through tracking (`pointerOverUi`) — C1 & M1
  // -------------------------------------------------------------------------
  const onPointerActivity = (event: PointerEvent | MouseEvent): void => {
    lastPointerClient = { x: event.clientX, y: event.clientY };
    if (!hudReady) return;
    const modalOpen = isModalBlocking();
    if (ueMode === 'vr' || modalOpen) {
      bridge.setPointerOverUi(true, modalOpen);
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const hitEl = target?.closest(INTERACTIVE_UI_SELECTOR) ?? null;
    const over = Boolean(hitEl && isElementInteractiveVisible(hitEl)) || isPointOverUi(event.clientX, event.clientY);
    bridge.setPointerOverUi(over, false);
  };

  const resetPointerOnLeave = (): void => {
    lastPointerClient = null;
    syncPointerOverUi();
  };

  window.addEventListener('pointermove', onPointerActivity, { capture: true, passive: true });
  window.addEventListener('pointerdown', onPointerActivity, { capture: true, passive: true });
  window.addEventListener('pointerover', onPointerActivity, { capture: true, passive: true });
  document.addEventListener('mouseleave', resetPointerOnLeave);
  document.addEventListener('transitionend', () => syncPointerOverUi(), { capture: true, passive: true });
  window.addEventListener('blur', resetPointerOnLeave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetPointerOnLeave();
  });

  // -------------------------------------------------------------------------
  // Inbound UE5 -> JS event handling (`window.__mikdashUeReceive`)
  // -------------------------------------------------------------------------
  const syncStageLabelsDom = (on: boolean): void => {
    stageLabelsOn = on;
    const btn = ui.querySelector<HTMLButtonElement>('[data-ref="stageLabels"]');
    if (btn && btn.getAttribute('aria-pressed') !== String(on)) {
      bridge.withRemoteSync(() => {
        if (sequenceState) {
          btn.click();
        }
        btn.setAttribute('aria-pressed', String(on));
      });
    }
  };

  const handleInbound = (event: UeInboundEvent): void => {
    switch (event.type) {
      case 'stateSync':
        bridge.withRemoteSync(() => {
          if (event.lang && isLang(event.lang) && event.lang !== lang) {
            setLanguageInternal(event.lang);
          }
          if (event.era && ERA_IDS.has(event.era) && event.era !== era) {
            era = event.era;
            film.setEra(era);
            compareBar?.setEra(era);
          }
          if (event.mode) {
            film.applyRemoteMode(event.mode);
          }
          if (typeof event.solarHour === 'number' && Number.isFinite(event.solarHour)) {
            film.setSolarHour(event.solarHour);
          }
          if (event.lighting) {
            film.setLighting(event.lighting);
          }
          if (typeof event.timelapse === 'boolean') {
            timelapseOn = event.timelapse;
          }
          if (event.shittah || event.amahStandard) {
            const nextAmah = event.amahStandard ?? event.shittah?.amahStandard ?? shittah.amahStandard;
            shittah = { ...shittah, ...(event.shittah ?? {}), amahStandard: nextAmah };
            setMinimapAmahScale(amahScale(shittah.amahStandard));
          }
          if (typeof event.cutaway === 'boolean') {
            cutawayOn = event.cutaway;
            classroomCtrl?.setCutawayActive(cutawayOn);
          }
          if (typeof event.ruler === 'boolean') {
            measuringOn = event.ruler;
            hud.setMeasuring(measuringOn);
            overlays.setRuler(measuringOn);
          }
          if (typeof event.subterranean === 'boolean') {
            lenses.subterranean = event.subterranean;
          }
          if (typeof event.kedushah === 'boolean') {
            kedushahOn = event.kedushah;
            classroomCtrl?.setKedushahActive(kedushahOn);
          }
          showKohanim = event.showKohanim ?? event.showPeople ?? showKohanim;
          showOtherPeople = event.showOtherPeople ?? event.showPeople ?? showOtherPeople;
          if (event.quality) {
            quality = event.quality;
          }
          if (event.sequenceId === null) {
            sequenceState = null;
          } else if (typeof event.sequenceId === 'string') {
            const seqId = event.sequenceId;
            const targetStage = event.stageIndex ?? sequenceState?.stage ?? 0;
            const targetTime = event.sequenceTime ?? 0;
            const targetPlaying = event.sequencePlaying ?? sequenceState?.playing ?? false;
            void loadEventsAndSequences().then(() => {
              bridge.withRemoteSync(() => {
                const idx = resolveStageIndex(seqId, targetStage);
                sequenceState = { id: seqId, stage: idx, playing: targetPlaying, seconds: targetTime };
                hud.sync();
                if (typeof event.labels === 'boolean') syncStageLabelsDom(event.labels);
              });
            });
          } else if (sequenceState && (event.stageIndex !== undefined || event.sequenceTime !== undefined || event.sequencePlaying !== undefined)) {
            sequenceState = {
              ...sequenceState,
              stage: event.stageIndex !== undefined ? resolveStageIndex(sequenceState.id, event.stageIndex) : sequenceState.stage,
              seconds: event.sequenceTime !== undefined ? event.sequenceTime : sequenceState.seconds,
              playing: event.sequencePlaying !== undefined ? event.sequencePlaying : sequenceState.playing,
            };
          }
          if (typeof event.labels === 'boolean') {
            syncStageLabelsDom(event.labels);
          }
          if (event.camera) {
            const cam = event.camera;
            if (cam.ueCm) {
              const [x, y, z] = ueCmToWorldMeters(cam.ueCm);
              viewerPos = { x, y, z };
            } else {
              viewerPos = {
                x: typeof cam.x === 'number' ? cam.x : viewerPos.x,
                y: typeof cam.y === 'number' ? cam.y : viewerPos.y,
                z: typeof cam.z === 'number' ? cam.z : viewerPos.z,
              };
            }
            if (typeof cam.yaw === 'number') viewerYaw = cam.yaw;
            else if (typeof cam.yawDeg === 'number') viewerYaw = (cam.yawDeg * Math.PI) / 180;
            hud.setViewer(viewerPos, viewerYaw);
            audioEngine?.syncListenerPose(viewerPos, viewerYaw);
          }
          if (event.kedushahZone !== undefined) {
            activeZone = event.kedushahZone;
          }
          if (typeof event.fps === 'number') {
            lastFps = event.fps;
          }
          if (typeof event.packVersion === 'string') {
            packVersion = event.packVersion;
          }
          if (event.vr) {
            vrState = { ...vrState, ...event.vr };
            if (typeof event.vr.active === 'boolean' && !params.has('ueMode')) {
              ueMode = event.vr.active ? 'vr' : 'desktop';
              applyModeClasses();
              overlays.setVrMode(ueMode === 'vr');
            }
            overlays.syncVrState(vrState);
          }
          syncTelemetry();
          hud.sync();
          syncPointerOverUi();
        });
        break;

      case 'pickSource':
        if (event.sourceId && Object.hasOwn(SOURCE_INDEX_MAP, event.sourceId)) {
          // Suppress `hudMode('full')` echo when restoring hidden HUD for remote pickSource (M3).
          bridge.withRemoteSync(() => {
            if (hud.mode !== 'full') hud.setMode('full');
            hud.openSource(event.sourceId);
            hud.focusSourceCard();
            hud.sync();
          });
          syncPointerOverUi();
        }
        break;

      case 'rulerMeasurement':
        if (event.clear || event.active === false) {
          measuringOn = false;
          hud.setMeasuring(false);
          overlays.setRuler(false, null);
        } else {
          measuringOn = true;
          hud.setMeasuring(true);
          overlays.setRuler(true, event);
        }
        hud.sync();
        syncPointerOverUi();
        break;

      case 'vrState':
        bridge.withRemoteSync(() => {
          vrState = {
            ...vrState,
            ...(event.active !== undefined ? { active: event.active } : {}),
            ...(event.locomotion !== undefined ? { locomotion: event.locomotion } : {}),
            ...(event.snapAngle !== undefined ? { snapAngle: event.snapAngle } : {}),
            ...(event.heightMode !== undefined ? { heightMode: event.heightMode } : {}),
            ...(event.comfortVignette !== undefined ? { comfortVignette: event.comfortVignette } : {}),
            ...(event.headsetName !== undefined ? { headsetName: event.headsetName } : {}),
            ...(event.tabletVisible !== undefined ? { tabletVisible: event.tabletVisible } : {}),
          };
          if (typeof event.active === 'boolean' && !params.has('ueMode')) {
            ueMode = event.active ? 'vr' : 'desktop';
            applyModeClasses();
            overlays.setVrMode(ueMode === 'vr');
          }
          overlays.syncVrState(vrState);
          syncTelemetry();
          syncPointerOverUi();
        });
        break;

      case 'accountToken': {
        const reqSeq = advanceAccountTokenSeq();
        if (!event.token) {
          ueAccountProfile = null;
          ueAccountOverride = null;
          ueAccountUsesFallbackName = false;
          ueAccountDialog?.setProfile(null);
          const btn = ui.querySelector<HTMLElement>('[data-ref="accountBtn"]');
          btn?.classList.remove('is-signed-in');
        } else {
          const baseSnap = getAccountSnapshot();
          const hasExplicitIdentity = Boolean(event.user?.name || event.user?.email);
          ueAccountUsesFallbackName = !hasExplicitIdentity;
          const name = event.user?.name || event.user?.email || DEFAULT_ACCOUNT_NAME[lang];
          const email = event.user?.email || '';
          ueAccountProfile = {
            token: event.token,
            ...(event.apiBaseUrl ? { apiBaseUrl: event.apiBaseUrl } : {}),
            name,
            email,
            syncState: 'local_bridge',
          };
          ueAccountOverride = {
            ...baseSnap,
            status: 'signed_in',
            authConfigured: true,
            user: {
              sub: 'ue-bridge',
              hasGoogle: false,
              email,
              name,
            },
          };
          ueAccountDialog?.setProfile(ueAccountProfile);
          // Only contact an explicitly provided remote API base URL using the bearer token (never local 404 /auth/me; H8).
          if (event.apiBaseUrl) {
            const ac = typeof AbortController === 'function' ? new AbortController() : null;
            accountFetchAbort = ac;
            const url = `${event.apiBaseUrl.replace(/\/+$/, '')}/auth/me`;
            void fetch(url, {
              headers: { Accept: 'application/json', Authorization: `Bearer ${event.token}` },
              ...(ac ? { signal: ac.signal } : {}),
            }).then(async (resp) => {
              if (reqSeq !== accountTokenSeq || ac?.signal.aborted || !resp.ok || !ueAccountProfile) return;
              const data = (await resp.json().catch(() => null)) as { user?: { name?: string; email?: string } } | null;
              if (reqSeq !== accountTokenSeq || ac?.signal.aborted || !ueAccountProfile) return;
              if (data?.user?.name && data.user.name.trim()) {
                ueAccountUsesFallbackName = false;
              }
              const verifiedName = (data?.user?.name && data.user.name.trim()) || ueAccountProfile.name;
              const verifiedEmail = data?.user?.email || ueAccountProfile.email;
              ueAccountProfile = { ...ueAccountProfile, name: verifiedName, email: verifiedEmail, syncState: 'synced' };
              ueAccountOverride = {
                ...ueAccountOverride!,
                user: { sub: 'ue-bridge', hasGoogle: false, name: verifiedName, email: verifiedEmail },
              };
              ueAccountDialog?.setProfile(ueAccountProfile);
              hud.sync();
            }).catch(() => {
              // Offline or aborted fetch keeps the current profile intact without surfacing network errors.
            }).finally(() => {
              if (accountFetchAbort === ac) accountFetchAbort = null;
            });
          }
        }
        hud.sync();
        break;
      }

      case 'openModal':
        switch (event.name) {
          case 'account':
            openAccountModal();
            break;
          case 'search':
            void openSearchPalette();
            break;
          case 'listenIn':
            void openListenInPanel();
            break;
          case 'passport':
            void openPassportModal({ focusOffline: event.tab === 'offline' });
            break;
          case 'source':
            if (event.sourceId && Object.hasOwn(SOURCE_INDEX_MAP, event.sourceId)) {
              hud.openSource(event.sourceId);
            }
            break;
          default:
            if (event.name === 'shittos' || event.name === 'sources' || event.name === 'avodah' || event.name === 'views' || event.name === 'settings' || event.name === 'tour' || event.name === 'eras' || event.name === 'play') {
              hud.openTab(event.name);
            }
            break;
        }
        syncPointerOverUi();
        break;

      case 'toast':
        if (event.message) {
          hud.toast(event.message, event.durationMs ?? 3500);
        }
        break;
    }
  };

  bridge.onReceive(handleInbound);

  subscribeAccount(() => {
    hud.sync();
  });

  // Load pure-math Live Now schedule right after HUD mount (100% offline, zero network).
  void import('../data/liveSchedule').then(({ getLiveMikdashMoment }) => {
    liveMoment = getLiveMikdashMoment(new Date());
    hud.sync();
  }).catch(() => {});

  // Keep film timeline, Avodah sequence progression (H6), Listen In soundscape & Story Theater ticking.
  let lastTick = performance.now();
  let lastSeqSyncAt = 0;
  let lastTickErrMsg = '';
  const tick = (now: number): void => {
    try {
      const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;
      if (film.mode === 'cinematic' && film.playing) {
        film.step(dt);
        hud.sync();
      }
      if (sequenceState && sequenceState.playing && dt > 0) {
        const stages = getSequenceStages(sequenceState.id);
        if (stages.length > 0) {
          const dur = stages[sequenceState.stage]?.durationSec ?? 18;
          sequenceState.seconds += dt;
          if (sequenceState.seconds >= dur) {
            if (sequenceState.stage + 1 < stages.length) {
              sequenceState.stage += 1;
              sequenceState.seconds = 0;
              bridge.emit({ type: 'startSequence', id: sequenceState.id, stage: sequenceState.stage, playing: true });
              hud.sync();
              lastSeqSyncAt = now;
            } else {
              sequenceState.seconds = dur;
              sequenceState.playing = false;
              bridge.emit({ type: 'startSequence', id: sequenceState.id, stage: sequenceState.stage, playing: false });
              hud.sync();
              lastSeqSyncAt = now;
            }
          } else if (now - lastSeqSyncAt >= 100) {
            hud.sync();
            lastSeqSyncAt = now;
          }
        }
      }
      if (listenIn) {
        listenIn.update(dt);
      }
      if (storyTheater?.active) {
        storyTheater.update(dt);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg !== lastTickErrMsg) {
        lastTickErrMsg = msg;
        console.error('[ue-hud] tick error:', err);
      }
    } finally {
      window.requestAnimationFrame(tick);
    }
  };
  window.requestAnimationFrame(tick);

  // Initial sync + optional ?source=... deep link + ready handshake to UE5 C++.
  recordEraVisited(era);
  syncTelemetry();
  hud.sync();
  const initialSource = params.get('source');
  if (initialSource && Object.hasOwn(SOURCE_INDEX_MAP, initialSource)) {
    hud.openSource(initialSource);
  }
  hudReady = true;
  bridge.emit({
    type: 'ready',
    mode: ueMode,
    lang,
    version: APP_VERSION,
    protocol: UE_BRIDGE_PROTOCOL_VERSION,
  }, { force: true });
  syncPointerOverUi();
}

void boot().catch((err: unknown) => {
  console.error('[ue-hud] Fatal startup error:', err);
});
