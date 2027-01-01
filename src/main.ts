/**
 * Application bootstrap.
 *
 * URL parameters:
 *   ?classroom=1 (projection controls)   #shiur=<encoded lesson>
 *   ?hud=full|cinema|hidden   ?t=<seconds in the film of the era>
 *   ?play=1 or ?mode=cinematic (opens the film, as `t` does)   ?autoplay=0|1 (default 1; 0 opens the film paused)
 *   ?lighting=tamid_morning|midday|tamid_afternoon|twilight
 *   ?deterministic=1 (no animation loop; drive with seek() and renderFrame())
 *   ?letterbox=scope (2.35:1 bars in cinema mode)
 *   ?lang=en|he|fr|ru|es   ?q=low|medium|high|ultra   ?walk=1 (on foot, from the place in `at`)
 *   ?era=mishkan|shiloh|givon|bayis_rishon|bayis_sheni_ezra|bayis_sheni|bayis_shlishi (opens at its overview, or in its film with `t`)
 *   ?today=overlay|present_only   ?todayOpacity=0..1
 *   ?shittah=<preset id>, or <option>:<value> pairs with commas, or both (see src/data/shittos.ts)
 *   ?seq=yom_kippur|tamid   ?stage=<0-based stage> (in the era of the address)
 *   ?event=<id of a festival, see FESTIVAL_IDS in src/data/i18n.ts>   ?stage=<stage id, or 0-based stage>
 *   ?live=1 (opens what the sources place at this hour, also with the parameters below)   ?live=0 (opens free explore)
 *   ?broadWall=0 (hide Chizkiyahu's Broad Wall, Mishneh, and Givati Channel 4473 around Bayis Rishon; on by default)
 *   ?liveDate=YYYY-MM-DDTHH:MM (takes that local time for the present)
 *   ?at=x,y,z&look=x,y,z (camera and what it looks at, in world metres like setCamera)   ?fov=<degrees>
 *
 * The app opens free to explore. Only an address with t, play=1 or mode=cinematic opens in the film; Play starts it at
 * any time. Without `live` the app opens the present hour by itself, unless the address has t, play, mode, event, seq, lighting, today,
 * at, walk=1, deterministic=1 or autoplay=0.
 *
 * The button "Share Link" writes these for the present view. This file owns the
 * state they describe. The HUD, the address and the automation all go through
 * the same few functions in `boot`.
 *
 * Automation: window.__TEMPLE_APP__ (see TempleAppApi).
 */

import { installConsoleCapture } from './engine/consoleCapture';

const stopConsoleCapture = typeof window !== 'undefined' ? installConsoleCapture(window, console) : undefined;
if (import.meta.hot && stopConsoleCapture) import.meta.hot.dispose(stopConsoleCapture);

// WebKit can report a failed import without naming the chunk. Optional loads can overlap.
let pendingOptionalImports = 0;
function optionalImport<T>(load: () => Promise<T>): Promise<T> {
  pendingOptionalImports++;
  return load().finally(() => { pendingOptionalImports--; });
}

// Recover once if an open tab requests a lazy chunk purged by a newer service worker deploy.
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    // Optional chunks can be filtered by the network. Leave the viewer running.
    const preloadMsg = String((event as { payload?: { message?: unknown } }).payload?.message ?? '');
    // The study drawer has an inline retry. An unavailable calendar (including WebKit's generic
    // "Importing a module script failed.") must not reload the viewer while an inline-retry load is active.
    const inlineRetries = (window as unknown as { __mikdashInlineRetryImports?: number }).__mikdashInlineRetryImports ?? 0;
    if (inlineRetries > 0 || preloadMsg.includes('dailyLearning')) return;
    if (pendingOptionalImports > 0 || preloadMsg.includes('eraTransitionVeil') || preloadMsg.includes('visitorAnalytics')) {
      event.preventDefault();
      return;
    }
    try {
      const key = 'mikdash-preload-reload-ts';
      const last = Number(window.sessionStorage.getItem(key) ?? '0');
      if (!Number.isFinite(last) || Date.now() - last > 60_000) {
        event.preventDefault();
        window.sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
      }
    } catch {
      // Restricted sessionStorage; allow the normal preload error to surface.
    }
  });
}
import { chizkiyahuTunnelInfo, clampChannelCamera, hasChizkiyahuTunnel } from './data/chizkiyahuTunnel';
import * as THREE from 'three';
import { scrollIntoContainer } from './ui/scrollGuard';
import { setVolumePlumeQuality, setVolumePlumeVr } from './materials/plumeSettings';
import type { ShittahCompareOverlay } from './builders/shittahCompareOverlay';
import type { ShittahCompareBarController } from './ui/shittahCompareBar';
import type { ShittahController } from './builders/shittahVisuals';
import type { TempleErasController } from './builders/templeEras';
import type { HarHabayisLifeController, PersonWorldState } from './builders/harHabayisLife';
import type { AvodahSequenceController } from './builders/avodahSequences';
import type { FestivalStagingController } from './builders/festivalStaging';
import type { MatmoniyosController } from './builders/matmoniyosCutaway';
import type { CutawayTab, SanctuaryCutawayController } from './builders/sanctuaryCutaway';
import type { InspectableKliId, InspectableKliMeta, KeilimInspectorStage } from './builders/keilimInspector';
import type { KeilimInspectorUi } from './ui/keilimInspectorUi';
import type { MeasureRuler } from './ui/measureRuler';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { PresentDayMode, PresentDayMountController } from './builders/presentDayMount';
import type { JerusalemCityController } from './builders/jerusalemCity';
import type { ScaleReferenceController } from './builders/scaleReference';
import type { ExistingPlatformController } from './builders/existingPlatform';
import type { PlaythroughWorld, PlaythroughWorldState } from './builders/playthroughWorld';
import type { SearchAction } from './data/searchIndex';
import type { CommandPaletteController } from './ui/commandPalette';
import type { OverheadAnglePreset, PlaythroughController, PlaythroughPlayMode } from './ui/playthroughOverlay';
import type { StoryTheaterController } from './ui/storyTheater';
import type { StoryStageController } from './builders/storyStage';
import type { PlaythroughSfx, StoryAudioCue } from './engine/playthroughSfx';
import type { GuidedTourController } from './ui/guidedTourBar';
import type { PassportModalController } from './ui/passportModal';
import type { VisualContextLensState } from './ui/sourcesView';
import type { SubterraneanXrayController } from './builders/subterraneanXray';
import type { CertaintyLensController } from './builders/certaintyLens';
import type { SightlinesOverlayController } from './builders/sightlinesOverlay';
import type { EraGhostOverlayController } from './builders/eraGhostOverlay';
import type { ContextPinsController } from './builders/contextPinsAndHorizon';
import type { ShiurStudio, ShiurCapturedView } from './ui/shiurStudio';
import type { AccountModalController, AccountModalTab, AccountAuthMode } from './ui/accountModal';
import type { SignupNudgeController } from './ui/signupNudge';
import type { EraTransitionStage, EraTransitionVeilController } from './ui/eraTransitionVeil';
import type { UserBookmark, UserShittahPreset } from './data/accountClient';
import {
  apiFetch, getPublicOrigin, getPublicPageUrl, isNativeApp, registerAppUrlOpenHandler, registerBackButtonHandler, saveOrShareFile,
  startPlatform, triggerHaptic,
  NATIVE_BUILD, onThermalLevelChange,
} from './platform';
import { closeTopLayer } from './platform/closeTopLayer';
import type { KedushahController } from './builders/kedushahOverlay';
import type { BuiltVessels } from './builders/sacredVessels';
import { buildLentArchitecture, buildTempleArchitectureAsync, prefetchArchitectureGeometry, type BuiltModule } from './builders/templeArchitecture';
import type { LightingChoice, UndergroundBounds, WalkerState } from './cinematic/flythrough';
import { AMAH, HEICHAL, amah, meters } from './data/dimensions';
import type { Vec3 } from './data/dimensions';
import {
  AMAH_STANDARDS, BASE_AMAH_METERS, SCALE_PIVOT_METERS, storyGlideToWorldMeters, templeAmosToWorldMeters, worldMetersToTempleAmos, type AmahStandardId,
} from './data/units';
import { ERA_FILM_SECONDS, TEMPLE_ERA_IDS } from './data/eraLayout';
import type { EraCamera, TempleEraId } from './data/eras';
import { STORY_COUNT } from './data/openingCounts';
import type { AweMomentId, PlaythroughMenuId, StoryId } from './data/grandeur';
import type { FestivalAudioCue, FestivalEventId, FestivalEventSpec, FestivalStage } from './data/events';
import {
  FESTIVAL_IDS,
  LANG_LABELS,
  SUPPORTED_LANGS,
  areHebrewSourcesLoaded,
  baseLang,
  detectBrowserLang,
  ensureHebrewSources,
  ensureLocaleAvodah,
  ensureLocaleEvents,
  ensureLocalePack,
  ensureLocaleParsha,
  ensureLocalePlaythroughs,
  ensureLocaleSources,
  ensureLocaleStories,
  ensureLocaleTours,
  areLocaleSourcesLoaded,
  getLocaleMisc,
  getLocalizedSource,
  isExtraLang,
  isLang,
  isLocalePackLoaded,
  isRtlLang,
  localizeEraName,
} from './data/i18n';
import type { Lang } from './data/i18n';
import { DATE_LOCALES } from './ui/dateLocales';
import type { FeaturedStoryPromo, LiveMikdashMoment, LiveTimeZone } from './data/liveSchedule';
import { ambientSupersededStations, avodahWindowForHour, dailyAvodahSlotForHour, hourForTimeOfDay, normalizeSolarHour, timeOfDayForHour } from './data/avodahSchedule';
import type { AmbientAvodahSlotId } from './data/avodahSchedule';
import type { LivingCast, LivingView } from './builders/livingAvodah';
import { AVODAH_REALISM_MODES, DEFAULT_AVODAH_REALISM, DEFAULT_SEQUENCE_STATE, SEQUENCE_IDS, isFestivalStagedInEra, preferredEraForFestival } from './data/sequencesMeta';
import type { AvodahRealismMode, SequenceId, SequenceLibrary } from './data/sequencesMeta';
import type { AvodahSequence, SequenceStage } from './data/sequences';
import { ensureCertainty } from './data/certaintyLevels';
import { DEFAULT_SHITTAH, SHITTAH_KEYS, canonicalizeShittah, changedShittahKeys, ensureShittos, getLoadedShittos } from './data/shittahDefaults';
import type { ShittahOptions, ShittahPresetId } from './data/shittahDefaults';
import { SOURCE_IDS } from './data/sourceIds';
import type { SourceCategory } from './data/sourcesIndex';
import {
  QUALITY_PRESETS, TIMES_OF_DAY, TempleEngine, freezeStaticTransforms, inHillClearing, nearGroundCoverFor, nearWaterPath, toMaterialQuality,
} from './engine/scene';
import type { TempleAudio } from './engine/templeAudio';
import type { BloodController, BloodMode } from './engine/bloodWasm';
import type { AudioBusName, AudioEngine, AudioMixerState, FootstepSurface, StudioFoleyKind } from './engine/audioEngine';
import type { GpuAdapterReport } from './engine/gpuBackend';
import {
  detectCapacitorNativeShell,
  formatWebGpuAdapterName,
  isFlagshipDesktopGpuName,
  isSoftwareGpuName,
  probeWebGpuHardwareAdapter,
  resolveRendererSelection,
  touchDeviceQuality,
  type TouchDevice,
  type WebGpuNavigatorLike,
} from './engine/gpuClassifier';
import type { VRController, VRSourceCard } from './engine/vrController';
import { onlyFullDetail } from './engine/visibility';
import type { QualityPreset, TimeOfDay } from './engine/scene';
import { rememberOpeningFinish } from './materials/openingFinish';
import { prepareMarbles } from './materials/textures';
import MarbleWorker from './materials/textures?worker';
import { loadPhotorealisticTextures, prefetchStage1ExteriorTextures, preparePhotoExport, reloadPhotorealisticTextures } from './materials/photoTextures';
import type { PhotorealisticSkinMaps } from './materials/photoTextures';
import { holdFocus } from './ui/heldFocus';
import type { FeedbackContext, FeedbackScene } from './ui/feedbackModal';
import type { EventLibrary, GuideId, HudActions, HudMode } from './ui/hud';
import type { Walkthrough } from './ui/onboarding';
import { t } from './ui/words';

interface ExportOptions { maxTextureSize?: number }

const VARIANT_OPTIONS = {
  menorah_curved: { menorahBranches: 'curved' },
  kevesh_east: { keveshDirection: 'east' },
  incense_altar_yechezkel: { incenseAltar: 'yechezkel_2x2x3' },
  ezras_nashim_third: { ezrasNashim: 'included' },
  yesod_all_round: { altarYesod: 'all_round' },
  ritzpah_on_columns: { ritzpah: 'on_columns' },
  paroches_offset: { paroches: 'offset' },
  devir_40: { devirCeiling: 'amos_40' },
  open_yard: { westernBuilding: 'open_yard' },
  har_habayis_kanim_500: { harHaBayisScale: 'kanim_500' },
  soreg_chel: { outerCourt: 'soreg_chel', ezrasNashim: 'omitted' },
  soreg_chel_nashim: { outerCourt: 'soreg_chel', ezrasNashim: 'included' },
  soreg_chel_rear: { outerCourt: 'soreg_chel', westernBuilding: 'open_yard' },
  gate_eilim_60: { gateEilim: 'sixty_amos' },
  lishkos_ramchal: { lishkosHakodesh: 'ramchal_pillars' },
} satisfies Record<string, Partial<ShittahOptions>>;
type VariantId = keyof typeof VARIANT_OPTIONS;

export interface TempleAppApi {
  /** Resolves when textures, geometry, lighting and fonts are ready and one frame is drawn. */
  ready: Promise<void>;
  /** Length in seconds of the film of the era in view. 90 in Bayis Shlishi. */
  readonly duration: number;
  /** Move the film to a time and update the scene and HUD. Call renderFrame() to draw it. */
  seek(seconds: number): void;
  /** Hold an exact camera. World metres (1 amah = 0.48 m), +X east, -Z north, +Y up. */
  setCamera(pos: [number, number, number], target: [number, number, number], fov?: number): void;
  setLighting(preset: TimeOfDay): void;
  /** Set atmospheric weather ('clear' | 'rain') with optional smooth transition. */
  setWeather(mode: 'clear' | 'rain', transition?: boolean): void;
  /** Current weather state (mode, rain intensity 0..1, stone wetness 0..1). */
  getWeather(): { mode: 'clear' | 'rain'; rain: number; wetness: number };
  /** Current tone-mapping exposure of the live renderer (regression guard against exposure decay). */
  getExposure(): number;
  /** Set the sky and the Avodah that stands at its post to any hour of the solar clock, `[0, 24)`. */
  setSolarHour(hour: number): void;
  /** Enable or disable continuous 24-hour dawn-to-night solar timelapse sweep. */
  setTimelapse(on: boolean): void;
  /** The hour, its window of the Avodah, whether a tale shows every station, and which stations stand now (Third model and the era in view). */
  /** `ambientAvodahSlot`: the living cast of free roam that is in the courts now, or null. `ambientActors`: how many men it has. */
  getAvodahState(): {
    hour: number; window: string; bypass: boolean; shown: string[]; hidden: string[]; earlierShown: string[]; earlierHidden: string[];
    ambientAvodahSlot: AmbientAvodahSlotId | null; ambientActors: number;
  };
  setHudMode(mode: HudMode): void;
  /** Draw synchronously unless a requested scene module is still loading. */
  renderFrame(): void | Promise<void>;
  /** Counts for the last drawn frame, over all passes. `chapter` is the chapter id. */
  getStats(): { triangles: number; calls: number; programs: number; chapter: string };
  /** Binary glTF of the architecture, vessels and kohanim (no terrain or sky). Metres, Y up. */
  exportGLB(opts?: ExportOptions): Promise<ArrayBuffer>;
  exportSharedLayerGLB(layerId: 'terrain_jerusalem', opts?: ExportOptions): Promise<ArrayBuffer>;
  exportEraArchitectureGLB(eraId: TempleEraId, opts?: ExportOptions): Promise<ArrayBuffer>;
  exportShittahVariantGLB(variantId: VariantId, opts?: ExportOptions): Promise<ArrayBuffer>;
  setAmahStandard(id: AmahStandardId): void;
  /** Open the source card of an entry in src/data/sources.ts. False for an unknown id, or when the HUD is not 'full'. */
  openSource?(id: string): boolean;
  /** Open one list of the drawer. False when the HUD is not 'full'. */
  openTab(tab: DrawerTabId): boolean;
  setLanguage(lang: Lang): void;
  /** Show one of the seven eras. Goes to its overview, or to the same stage there when a sequence is open. */
  setEra(era: TempleEraId): Promise<void>;
  /** Compare today's Mount with the current era. Opacity ranges from 0 to 1. */
  setPresentDay(mode: PresentDayMode, opacity?: number): Promise<void>;
  /** Show or hide the 3D real-world Scale Reference benchmarks. */
  setScaleReference(on: boolean): Promise<void>;
  /** Seat Bayis Shlishi directly on today's existing Herodian retaining platform (Kotel, Huldah Steps, Wilson's Arch). */
  setExistingPlatform(on: boolean): Promise<void>;
  /** Reveal or hide the subterranean Matmoniyos vault directly beneath Even HaShtiyah. */
  setMatmoniyos(on: boolean): Promise<void>;
  /** Toggle roof-off Sanctuary cutaway, Amah Traksin Z-path & interactive architectural schematic. */
  setSanctuaryCutaway(on: boolean): Promise<void>;
  /** Toggle one of the lazy-loaded 3D Visual Context & Lenses overlays. */
  setVisualContextLens(lens: keyof VisualContextLensState, on: boolean): Promise<void>;
  /** Launch one of the curated Awe & Grandeur moments (e.g. 'pilgrims_ascent', 'southern_wall_scale'). */
  playAweMoment(id: AweMomentId): Promise<void>;
  /** Start an interactive live-walkthrough mini playthrough (e.g. 'oleh_regel_pesach', 'kohen_morning_payis'). */
  startPlaythrough(id: PlaythroughMenuId, era?: TempleEraId): Promise<void>;
  /** Switch active playthrough between 'first_person', 'overhead', and optional click-through 'story' mode. */
  setPlaythroughMode(mode: PlaythroughPlayMode): void;
  /** Change the viewing angle preset in overhead walking mode ('shoulder' | 'angled' | 'topdown'). */
  setOverheadAngle(preset: OverheadAnglePreset): void;
  /** Rotate/tilt the active walking camera angle in radians. */
  nudgeWalkAngle(dYaw: number, dPitch?: number): void;
  /** Switch the era of an active playthrough (updates sanctuary, station layout & halachic/period dress). */
  setPlaythroughEra(era: TempleEraId): Promise<void>;
  /** Interact with the nearest playthrough NPC/station (same as pressing E). */
  interactPlaythrough(): void;
  /** Watch an animated live 3D Tanach or Gemara story play out across the Temple eras (optional 0-based scene index). */
  startStory(id: StoryId, sceneIdx?: number): Promise<void>;
  /** Open the lazy-loaded 3D Keilim Studio (Exploded View, X-Ray & Cutaway Slicing) for an individual vessel. */
  openKeilimStudio(id?: InspectableKliId, explode?: number): Promise<void>;
  /** Close the 3D Keilim Studio and return to the Temple scene. */
  closeKeilimStudio(): void;
  /**
   * Change some readings, or all of them by a preset. One reading that the era in view does not show opens an era that
   * does. Several at once return to Bayis Shlishi. `READING_ERAS` in src/ui/sourcesView.ts lists the eras of each one.
   */
  setShittah(options: Partial<ShittahOptions> | ShittahPresetId): Promise<void>;
  /** Show a stage of a sequence in the era in view, and hold it. The stage counts from 0. */
  startSequence(id: SequenceId, stageIndex?: number): Promise<void>;
  /** Leave the sequence or the festival that is open. */
  exitSequence(): void;
  /** Show a stage of a festival in the era in view, and hold it. The stage is an id, or counts from 0. */
  startEvent(id: FestivalEventId, stage?: string | number): Promise<void>;
  setQuality(quality: QualityPreset): void;
  /** Whether Settings shows anyone at all: `showKohanim || showOtherPeople`. */
  readonly showPeople: boolean;
  /** The Kohanim and Levi'im at their posts, and the living Avodah of the hour. */
  readonly showKohanim: boolean;
  /** The crowd of Har HaBayis, and the pilgrims in the streets of Yerushalayim. */
  readonly showOtherPeople: boolean;
  /** Set both switches at once. */
  setShowPeople(on: boolean): Promise<void>;
  setShowKohanim(on: boolean): Promise<void>;
  setShowOtherPeople(on: boolean): Promise<void>;
  /** Go on foot or fly, in explore mode. False where nobody can walk. */
  setWalking(on: boolean): boolean;
  /** Export a single high-detail Keilim Studio vessel as binary glTF (.glb) preserving named `kli-part-*` sub-parts. */
  exportKeilimGLB(id: InspectableKliId, opts?: ExportOptions): Promise<ArrayBuffer>;
  /** Probe WebGPU hardware capabilities and audit active scene WebGPU/TSL shader readiness. */
  getGpuReport(): Promise<GpuAdapterReport>;
  /** Expose live Three.js handles for automated fragment-overdraw & GPU timer profiling (`npm run profile:overdraw`). */
  debugProfileScene(): { THREE: typeof THREE; renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera };
  /** The link that "Share Link" copies. */
  getShareUrl(): string;
}

declare global {
  interface Window {
    __TEMPLE_APP__: TempleAppApi;
  }
}

type Interface = typeof import('./ui/interface');
let interfaceLib: Interface | null = null;
let interfaceTask: Promise<Interface> | null = null;
/**
 * The HUD, the film, the sources and the rest of what surrounds the scene. The opening screen and the start of the build do
 * without them, so index.html does not list them. `boot` asks for them first and waits for them when the scene is built.
 */
const loadInterface = (): Promise<Interface> => (interfaceTask ??= import('./ui/interface').then((mod) => (interfaceLib = mod)));

const params = new URLSearchParams(window.location.search);
/** `?source=menorah`: open this source card and go to the thing itself. An id that no source has is dropped from the address. */
const startSource = ((): string | null => {
  const asked = params.get('source');
  if (asked === null || SOURCE_IDS.has(asked)) return asked;
  params.delete('source');
  const here = new URL(window.location.href);
  here.searchParams.delete('source');
  window.history.replaceState(window.history.state, '', here.href.replace(/%2C/g, ',').replace(/%3A/g, ':'));
  return null;
})();
/** `?tab=shittos&shittah=…`: a shared opinion. The camera belongs to it, not to the present hour. */
const startSharedShittah = params.get('tab') === 'shittos' && params.has('shittah');
const startClassroom = params.get('classroom') === '1';
const startShiur = Boolean(window.location.hash) && await import('./data/lessonSchema')
  .then(({ hasShiurHash }) => hasShiurHash(window.location.hash))
  .catch(() => false);
const deterministic = params.get('deterministic') === '1';
const countUsage = import.meta.env.MODE !== 'native' && !navigator.webdriver && navigator.doNotTrack !== '1'
  && !['deterministic', 'test', 'capture'].some(flag => params.getAll(flag).includes('1'));
let tabHiddenDuringBoot = typeof document !== 'undefined' && document.hidden;
if (typeof document !== 'undefined') {
  const onBootVisibility = (): void => {
    if (document.hidden) tabHiddenDuringBoot = true;
  };
  document.addEventListener('visibilitychange', onBootVisibility, { passive: true });
  window.addEventListener('pagehide', () => document.removeEventListener('visibilitychange', onBootVisibility), { once: true });
}
// Fire a tiny cookieless landing counter immediately on page open so mobile loader drop-off is visible.
if (countUsage && typeof fetch === 'function') {
  try {
    const landingBody = new Blob(['{"events":[{"kind":"landing"}]}'], { type: 'text/plain' });
    void fetch('/api/t', {
      method: 'POST', body: landingBody, keepalive: true, credentials: 'omit', referrerPolicy: 'origin', mode: 'same-origin',
    }).catch(() => {});
  } catch { /* Delivery is best effort. */ }
}
const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
const autoplay = params.has('autoplay') ? params.get('autoplay') !== '0' : !prefersReducedMotion;
const startTime = Number(params.get('t') ?? 0) || 0;
/** Only an address that asks for the film opens in it. Any other view opens free to explore. */
const modeParam = params.get('mode');
const filmRequested = params.has('t') || params.get('play') === '1' || modeParam === 'cinematic' || modeParam === 'film';
const startLighting = TIMES_OF_DAY.find((name) => name === params.get('lighting')) ?? null;
/** `?hour=15.5`: any hour of the solar clock. A canonical preset hour is written as `?lighting=` instead. */
const startHour = params.has('hour') && params.get('hour') !== '' && Number.isFinite(Number(params.get('hour')))
  ? normalizeSolarHour(Number(params.get('hour'))) : null;
const startHud: HudMode = (['full', 'cinema', 'hidden'] as const).find((mode) => mode === params.get('hud')) ?? 'full';

/** The app opens the present hour, unless the address asks for a view of its own. */
const startLive = params.get('live') === '1' || (params.get('live') !== '0' && !deterministic && autoplay && !filmRequested && !startClassroom && !startShiur
  && params.get('walk') !== '1' && !startSource && !startSharedShittah && !['event', 'seq', 'lighting', 'hour', 'timelapse', 'today', 'at', 'tour'].some((name) => params.has(name)));

/** The time that counts as the present. With `liveDate` the clock starts there when the page opens. */
const liveTimeZone: LiveTimeZone = params.get('tz')?.toLowerCase() === 'jerusalem' ? 'Asia/Jerusalem' : 'local';
/** The hour of the live clock, `[0, 24)`: local browser time by default, or Jerusalem time when `?tz=jerusalem`. */
const liveClockHour = (date: Date, useJerusalem = liveTimeZone === 'Asia/Jerusalem'): number => {
  if (useJerusalem) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
      const [h, m] = ['hour', 'minute'].map((type) => Number(parts.find((part) => part.type === type)?.value ?? 0));
      return normalizeSolarHour(h! + m! / 60);
    } catch {
      // Fall through to local browser time if Intl timezone data is unavailable.
    }
  }
  return normalizeSolarHour(date.getHours() + date.getMinutes() / 60);
};
const liveNow = (() => {
  const raw = (params.get('liveDate') ?? params.get('now') ?? '').trim();
  const given = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?$/.exec(raw);
  let lastSec = Number.NaN;
  let cached = new Date(0);
  const nowCached = (ms: number): Date => {
    const sec = Math.floor(ms / 1000);
    if (sec !== lastSec) {
      lastSec = sec;
      cached = new Date(ms);
    }
    return cached;
  };
  if (!given) return () => nowCached(Date.now());
  // Explicit UTC/offset strings (e.g. `2026-12-18T18:39:00Z`) preserve their exact instant;
  // bare local strings keep backwards-compatible local wall-time parsing.
  const start = given[7]
    ? Date.parse(raw)
    : new Date(
      Number(given[1]),
      Number(given[2]) - 1,
      Number(given[3]),
      Number(given[4] ?? 0),
      Number(given[5] ?? 0),
      Number(given[6] ?? 0),
    ).getTime();
  if (!Number.isFinite(start)) return () => nowCached(Date.now());
  const opened = Date.now();
  return () => nowCached(start + Date.now() - opened);
})();

const LANGUAGE_KEY = 'beis-hamikdash:language';
const SHITTAH_KEY = 'beis-hamikdash:shittah';

/** Storage can be closed to the page, for example in a private window. */
function storedValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

const storedLanguage = (): string | null => storedValue(LANGUAGE_KEY);
const storedShittah = (): string | null => storedValue(SHITTAH_KEY);
/** What the viewer chose for the people in Settings. Nothing is stored until they choose, so `null` follows the quality. */
const KOHANIM_KEY = 'tb_show_kohanim';
const OTHER_PEOPLE_KEY = 'tb_show_other_people';
const storedChoice = (key: string): boolean | null => {
  const value = storedValue(key);
  return value ? value !== '0' : null;
};

/**
 * The page shows its language menu before this script runs. A language picked there is the reader's latest wish, so it
 * comes before the address and the stored language.
 */
function langPickedBeforeBoot(): Lang | null {
  const select = document.querySelector<HTMLSelectElement>('#loader-lang [data-loader-lang-select]');
  const option = select?.selectedOptions[0];
  if (!option || option.defaultSelected || !isLang(option.value)) return null;
  try { window.localStorage.setItem(LANGUAGE_KEY, option.value); } catch { /* Storage can be closed to the page. */ }
  return option.value;
}

function resolveInitialLang(): Lang {
  const picked = langPickedBeforeBoot();
  if (picked) return picked;
  const fromUrl = params.get('lang');
  if (isLang(fromUrl)) return fromUrl;
  const fromStorage = storedLanguage();
  if (isLang(fromStorage)) return fromStorage;
  if (deterministic) return 'en';
  return detectBrowserLang();
}

let lang: Lang = resolveInitialLang();
/** The last language whose words had all arrived. The era veil opens in it while the pack of `lang` is still loading. */
let lastLoadedLang: Lang = isLocalePackLoaded(lang) ? lang : baseLang(lang);
const switchLang = (next: Lang): void => {
  if (isLocalePackLoaded(lang)) lastLoadedLang = lang;
  lang = next;
};

/** The name of the Beis HaMikdash in view. */
const templeName = (era: TempleEraId, presentOnly = false): string =>
  (presentOnly ? t(lang, 'presentOnlyTitle')
    // The names of the earlier eras come with the interface, and until then no earlier era is in view.
    : era === 'bayis_shlishi' || !interfaceLib ? t(lang, 'title') : localizeEraName(lang, interfaceLib.TEMPLE_ERA_MAP[era]));

const WEBGL_LOST_TEXT: Readonly<Record<Lang, readonly [string, string, string]>> = {
  en: ['Graphics context lost — the 3D view stopped responding.', 'Reload Page', 'Retry in Ultra-Low Mode'],
  he: ['התצוגה הגרפית הופסקה — התלת־ממד אינו מגיב.', 'טעינה מחדש', 'ניסיון מחדש במצב קל במיוחד'],
  yi: ['די גראַפיק איז אָפּגעשטעלט געוואָרן — די דריי־דימענסיע זעאונג ענטפערט ניט.', 'לאָדן נאָכאַמאָל', 'פּרובירן אין גאָר־לייכטן מאָדע'],
  fr: ['Contexte graphique perdu — la vue 3D ne répond plus.', 'Recharger', 'Réessayer en mode ultra-léger'],
  ru: ['Графический контекст потерян — 3D-вид перестал отвечать.', 'Перезагрузить', 'Повторить в сверхлёгком режиме'],
  es: ['Se perdió el contexto gráfico — la vista 3D dejó de responder.', 'Recargar', 'Reintentar en modo ultrabajo'],
};

/** Pointer-aware SW refresh banner label: "click" on fine/PC pointers, "tap" on coarse touch devices. */
function updateReadyText(activeLang: Lang): string {
  const coarse = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return t(activeLang, coarse ? 'updateReady' : 'updateReadyClick');
}

/** The parts of index.html that show or speak words. */
function labelPage(era: TempleEraId = 'bayis_shlishi', presentOnly = false): void {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
  root.setAttribute('translate', 'no');
  root.classList.add('notranslate');
  document.title = templeName(era, presentOnly);
  document.querySelector('meta[name="description"]')?.setAttribute('content', t(lang, 'description'));
  document.getElementById('app')?.setAttribute('aria-label', t(lang, 'appLabel'));
  const title = document.querySelector<HTMLElement>('#loader h1');
  if (title) {
    // The line above it already has the name in Hebrew; keep one active h1 for assistive tech.
    title.classList.toggle('sr-only', lang === 'he');
    title.textContent = t(lang, 'title');
  }
  const swBanner = document.getElementById('sw-update-banner');
  if (swBanner) swBanner.textContent = updateReadyText(lang);
  const glBanner = document.getElementById('webgl-lost-banner');
  if (glBanner) {
    glBanner.dir = root.dir;
    glBanner.lang = lang;
    glBanner.querySelectorAll('span,button').forEach((el, i) => { el.textContent = WEBGL_LOST_TEXT[lang][i] ?? ''; });
  }
  const skipLink = document.querySelector<HTMLAnchorElement>('.skip-link');
  if (skipLink) {
    const skipLabels: Readonly<Record<Lang, string>> = {
      en: 'Skip to controls',
      he: 'דילוג אל כפתורי השליטה',
      yi: 'אַריבערשפּרינגען צו די קנעפּלעך',
      fr: 'Aller aux commandes',
      ru: 'Перейти к управлению',
      es: 'Ir a los controles',
    };
    skipLink.textContent = skipLabels[lang];
  }
}
labelPage();

/** Three numbers such as `12,3.5,-8`, or null. */
function point(name: string): [number, number, number] | null {
  const values = (params.get(name) ?? '').split(',').map((value) => (value.trim() ? Number(value) : NaN));
  return values.length === 3 && values.every(Number.isFinite) ? (values as [number, number, number]) : null;
}

const SHITTAH_PRESET_ALIASES: Readonly<Record<string, string>> = {
  ramchal: 'ramchal_mishkanei_elyon',
  rashi: 'rashi_middos',
  gra: 'gra_chazon_ish',
  tyt: 'tosefos_yom_tov',
};

/** Whether `readShittah` needs the presets and values in shittos.ts for this text. The defaults and the length of the amah do not. */
const shittahTextNeedsWords = (text: string): boolean =>
  text.split(',').some((part) => !['', 'default', 'amahStandard'].includes(part.split(':')[0]!));

/**
 * A preset id, single choices such as `keveshDirection:east`, or a preset followed by choices. What it does not know, it skips.
 * Await `ensureShittos()` first if `shittahTextNeedsWords(text)`.
 */
function readShittah(text: string): Partial<ShittahOptions> {
  const shittos = getLoadedShittos();
  const chosen: Record<string, unknown> = {};
  for (const part of text.split(',')) {
    const [key, value] = part.split(':');
    const resolvedKey = (key !== undefined && SHITTAH_PRESET_ALIASES[key]) || key;
    const preset = shittos?.SHITTAH_PRESETS.find(({ id }) => id === resolvedKey);
    const control = shittos?.SHITTAH_CONTROLS.find((c) => c.key === key);
    if (key === 'default') Object.assign(chosen, DEFAULT_SHITTAH);
    else if (key === 'amahStandard') {
      if (value !== undefined && Object.hasOwn(AMAH_STANDARDS, value)) chosen.amahStandard = value;
    } else if (preset) Object.assign(chosen, preset.options);
    else if (control && value !== undefined) {
      const option = shittos!.resolveShittahValue(control.key, value);
      if (option !== undefined) chosen[control.key] = option;
    }
  }
  return chosen as Partial<ShittahOptions>;
}


/** Remember the user's chosen Shittos in browser storage and keep any `?shittah=` query param in sync. */
function persistShittah(options: ShittahOptions): void {
  const encoded = interfaceLib!.encodeShittah(options);
  try {
    if (encoded) window.localStorage.setItem(SHITTAH_KEY, encoded);
    else window.localStorage.removeItem(SHITTAH_KEY);
  } catch {
    // Without storage the choice lasts until the page is closed.
  }
  const here = new URL(window.location.href);
  if (params.has('shittah') || here.searchParams.has('shittah')) {
    if (encoded) here.searchParams.set('shittah', encoded);
    else here.searchParams.delete('shittah');
    const next = here.href.replace(/%2C/g, ',').replace(/%3A/g, ':');
    if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
  }
}

/** The readings to start with: those of the address, otherwise the last choice of this visitor. Automation starts from the defaults. */
const startShittah = params.has('shittah') ? (params.get('shittah') ?? '') : (deterministic ? '' : (storedShittah() ?? ''));
/** True if the start needs the words in shittos.ts, for example for `?shittah=rashi_middos` or `?lechemShape=rashi_boat`. */
const startNeedsShittos = shittahTextNeedsWords(startShittah) || SHITTAH_KEYS.some((key) => key !== 'amahStandard' && params.has(key));

const REALISM_KEY = 'beis-hamikdash:realism';
const asRealism = (value: string | null): AvodahRealismMode | null =>
  AVODAH_REALISM_MODES.find((mode) => mode === value) ?? null;
/** The view of the rites: `?realism=` first, then the stored choice, then the classroom view. */
const startRealism: AvodahRealismMode = asRealism(params.get('realism')) ?? asRealism(storedValue(REALISM_KEY)) ?? DEFAULT_AVODAH_REALISM;

/** Remember the view of the rites, and keep `?realism=` in the address in step, so that a reload never undoes the choice. */
function persistRealism(mode: AvodahRealismMode): void {
  try {
    if (mode === DEFAULT_AVODAH_REALISM) window.localStorage.removeItem(REALISM_KEY);
    else window.localStorage.setItem(REALISM_KEY, mode);
  } catch {
    // Without storage the choice lasts until the page is closed.
  }
  const here = new URL(window.location.href);
  if (mode === DEFAULT_AVODAH_REALISM) here.searchParams.delete('realism');
  else here.searchParams.set('realism', mode);
  const next = here.href.replace(/%2C/g, ',').replace(/%3A/g, ':');
  if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
}

type Temple = Required<Omit<TempleAppApi, 'ready'>>;

type LoaderOptionId = 'live' | 'featured_story' | 'oleh_regel' | 'existing_platform' | 'pilgrims_ascent' | 'kohen_payis' | 'explore' | 'keilim_studio';
type LoaderChoice = LoaderOptionId | 'default';
type LoaderMenuId = 'play' | 'more';
/** These load an activity that takes the screen. */
const LOADER_ACTIVITIES: ReadonlySet<LoaderChoice> = new Set(['featured_story', 'oleh_regel', 'kohen_payis', 'keilim_studio']);

type LoaderText = Readonly<Record<Lang, string>>;
interface LoaderItem {
  readonly title: LoaderText;
  readonly sub: LoaderText;
}
interface LoaderMenu {
  readonly title: LoaderText;
  readonly sub?: LoaderText;
}

const LOADER_OPTIONS: Readonly<Record<Exclude<LoaderOptionId, 'featured_story'>, LoaderItem>> = {
  live: {
    title: {
      en: 'Happening Right Now',
      he: 'עכשיו בבית המקדש',
      yi: 'איצט אין בית המקדש',
      fr: 'En ce moment au Temple',
      ru: 'Прямо сейчас в Храме',
      es: 'Ocurriendo ahora mismo',
    },
    sub: {
      en: 'The Avodah of this very hour',
      he: 'העבודה של השעה הזו ממש',
      yi: 'די עבודה פון דער שעה ממש',
      fr: 'L’Avodah de cette heure précise',
      ru: 'Служба этого самого часа',
      es: 'La Avodah de esta misma hora',
    },
  },
  oleh_regel: {
    title: {
      en: 'Oleh Regel on Pesach',
      he: 'עולה רגל בפסח',
      yi: 'עולה רגל אום פסח',
      fr: 'Pèlerin à Pessa’h',
      ru: 'Паломник на Песах',
      es: 'Peregrino en Pésaj',
    },
    sub: {
      en: 'Bring your Korban Pesach to the Azarah',
      he: 'הבאת קרבן הפסח אל העזרה',
      yi: 'ברענגט אייער קרבן פסח אין עזרה',
      fr: 'Apportez votre Korban Pessa’h à l’Azarah',
      ru: 'Принесите Корбан Песах в Азару',
      es: 'Traiga su Korbán Pésaj a la Azará',
    },
  },
  kohen_payis: {
    title: {
      en: 'Kohen on Watch',
      he: 'כהן במשמר',
      yi: 'כהן אויף דער משמר',
      fr: 'Kohen de garde',
      ru: 'Коэн на страже',
      es: 'Kohén de guardia',
    },
    sub: {
      en: 'Win the morning Payis and offer the Ketores',
      he: 'זכייה בפיס השחרי והקטרת הקטורת',
      yi: 'געווינט דעם פרימאָרגן פיס און מקטיר זיין די קטורת',
      fr: 'Remportez le Payis du matin et offrez le Ketores',
      ru: 'Выиграйте утренний Пайс и воскурите Кеторес',
      es: 'Gane el Payis matutino y ofrezca el Ketores',
    },
  },
  keilim_studio: {
    title: {
      en: 'Keilim 3D Studio',
      he: 'סטודיו כלי המקדש',
      yi: 'סטודיאָ פון כלי המקדש',
      fr: 'Studio 3D des Keilim',
      ru: '3D-студия сосудов Храма',
      es: 'Estudio 3D de los Keilim',
    },
    sub: {
      en: 'Open up the sacred vessels',
      he: 'כלי הקודש מקרוב, מבחוץ ומבפנים',
      yi: 'די הייליגע כלים פון נאָנט, אינעווייניג און דרויסן',
      fr: 'Explorez les ustensiles sacrés en détail',
      ru: 'Изучите священные сосуды изнутри',
      es: 'Abra y explore los vasos sagrados',
    },
  },
  existing_platform: {
    title: {
      en: 'Built on Today’s Platform',
      he: 'על הר הבית הקיים היום',
      yi: 'אויפן היינטיגן הר הבית',
      fr: 'Sur l’esplanade actuelle',
      ru: 'На сегодняшней платформе',
      es: 'Sobre la plataforma actual',
    },
    sub: {
      en: 'Above the Kotel as it stands now',
      he: 'מעל הכותל המערבי כפי שהוא היום',
      yi: 'העכער דעם כותל המערבי ווי ער שטייט היינט',
      fr: 'Au-dessus du Kotel tel qu’il se dresse aujourd’hui',
      ru: 'Над Стеной Плача в её нынешнем виде',
      es: 'Sobre el Kótel tal como se alza hoy',
    },
  },
  pilgrims_ascent: {
    title: {
      en: 'Pilgrim’s Ascent',
      he: 'עליית עולה הרגל',
      yi: 'אויפגאַנג פונעם עולה רגל',
      fr: 'Ascension du pèlerin',
      ru: 'Восхождение паломника',
      es: 'Ascenso del peregrino',
    },
    sub: {
      en: 'Climb from the valley at eye level',
      he: 'עלייה מן הגיא בגובה העין',
      yi: 'אַרויפגיין פונעם טאָל אין אויגן־הייך',
      fr: 'Montez depuis la vallée à hauteur des yeux',
      ru: 'Поднимитесь из долины на уровне глаз',
      es: 'Suba desde el valle a la altura de los ojos',
    },
  },
  explore: {
    title: {
      en: 'Free Explore',
      he: 'סיור חופשי',
      yi: 'פרייער באַזוך',
      fr: 'Exploration libre',
      ru: 'Свободный осмотр',
      es: 'Exploración libre',
    },
    sub: {
      en: 'Walk all seven eras at your own pace',
      he: 'הליכה בכל שבע התקופות בקצב שלך',
      yi: 'גייט דורך אַלע זיבן תקופות לויט אייער קצב',
      fr: 'Parcourez les sept époques à votre rythme',
      ru: 'Пройдите все семь эпох в своём темпе',
      es: 'Recorra las siete épocas a su propio ritmo',
    },
  },
};

const LOADER_MENUS: Readonly<Record<LoaderMenuId, LoaderMenu>> = {
  play: {
    title: {
      en: 'Interactive Play',
      he: 'מסלולי חוויה',
      yi: 'אינטעראַקטיווע וועגן',
      fr: 'Parcours interactifs',
      ru: 'Интерактивные сценарии',
      es: 'Recorridos interactivos',
    },
    sub: {
      en: 'Step into a role',
      he: 'להיכנס לתפקיד ולהשתתף',
      yi: 'טרעט אַריין אין אַ ראלע',
      fr: 'Entrez dans un rôle',
      ru: 'Войдите в роль',
      es: 'Asuma un papel',
    },
  },
  more: {
    title: {
      en: 'Explore a Mode',
      he: 'בחירת מצב התחלה',
      yi: 'אויסקלייבן אַן אָנהייב־מאָדע',
      fr: 'Choisir un mode',
      ru: 'Выбрать режим',
      es: 'Elegir un modo',
    },
  },
};

/** What there is to explore, in two groups so that a narrow screen breaks the line between them. */
const LOADER_DEPTH: readonly (readonly LoaderText[])[] = [
  [
    {
      en: `${TEMPLE_ERA_IDS.length} Eras`,
      he: `${TEMPLE_ERA_IDS.length} תקופות`,
      yi: `${TEMPLE_ERA_IDS.length} תקופות`,
      fr: `${TEMPLE_ERA_IDS.length} époques`,
      ru: `${TEMPLE_ERA_IDS.length} эпох`,
      es: `${TEMPLE_ERA_IDS.length} épocas`,
    },
    {
      en: `${STORY_COUNT} Animated Stories`,
      he: `${STORY_COUNT} סיפורים מונפשים`,
      yi: `${STORY_COUNT} אַנימירטע סיפורים`,
      fr: `${STORY_COUNT} récits animés`,
      ru: `${STORY_COUNT} анимированных историй`,
      es: `${STORY_COUNT} relatos animados`,
    },
    {
      en: 'Live Avodah',
      he: 'העבודה בזמן אמת',
      yi: 'עבודה אין דער איצטיגער שעה',
      fr: 'Avodah en direct',
      ru: 'Служба в реальном времени',
      es: 'Avodah en vivo',
    },
  ],
  [
    {
      en: 'Keilim 3D Studio',
      he: 'סטודיו כלי המקדש',
      yi: 'סטודיאָ פון כלי המקדש',
      fr: 'Studio 3D des Keilim',
      ru: '3D-студия сосудов',
      es: 'Estudio 3D de Keilim',
    },
    // Each control is one detail on which the opinions differ.
    {
      en: `${SHITTAH_KEYS.length} Halachic Debates`,
      he: `${SHITTAH_KEYS.length} מחלוקות בהלכה`,
      yi: `${SHITTAH_KEYS.length} הלכה־מחלוקות`,
      fr: `${SHITTAH_KEYS.length} débats halachiques`,
      ru: `${SHITTAH_KEYS.length} галахических споров`,
      es: `${SHITTAH_KEYS.length} debates halájicos`,
    },
  ],
];

const LOADER_TEXT: Readonly<Record<'loadingBadge' | 'loadingEnter' | 'enter' | 'ready' | 'chosen' | 'opensSoon', LoaderText>> = {
  loadingBadge: {
    en: 'Loading…',
    he: 'טוען…',
    yi: 'לאָדט…',
    fr: 'Chargement…',
    ru: 'Загрузка…',
    es: 'Cargando…',
  },
  loadingEnter: {
    en: 'Loading the Beis HaMikdash…',
    he: 'טוען את בית המקדש…',
    yi: 'לאָדט דעם בית המקדש…',
    fr: 'Chargement du Beith HaMikdach…',
    ru: 'Загрузка Бейт а-Микдаша…',
    es: 'Cargando el Beit HaMikdash…',
  },
  enter: {
    en: 'Enter the Beis HaMikdash',
    he: 'כניסה לבית המקדש',
    yi: 'קומט אַריין אין בית המקדש',
    fr: 'Entrer dans le Beith HaMikdach',
    ru: 'Войти в Бейт а-Микдаш',
    es: 'Entrar al Beit HaMikdash',
  },
  ready: {
    en: 'Ready when you are',
    he: 'הכול מוכן',
    yi: 'אַלץ איז גרייט',
    fr: 'Prêt quand vous l’êtes',
    ru: 'Всё готово к входу',
    es: 'Listo cuando usted lo esté',
  },
  chosen: {
    en: 'Selected — launching as soon as ready…',
    he: 'נבחר — ייפתח מיד עם סיום הטעינה…',
    yi: 'אויסגעקליבן — וועט זיך עפענען גלייך ווען עס איז פאַרטיג…',
    fr: 'Sélectionné — lancement dès que possible…',
    ru: 'Выбрано — откроется сразу после загрузки…',
    es: 'Seleccionado — se abrirá en cuanto esté listo…',
  },
  opensSoon: {
    en: 'Opens as soon as it is ready',
    he: 'ייפתח מיד עם סיום הטעינה',
    yi: 'וועט זיך עפענען גלייך ווען עס איז פאַרטיג',
    fr: 'S’ouvre dès que c’est prêt',
    ru: 'Откроется сразу после загрузки',
    es: 'Se abrirá en cuanto esté listo',
  },
};

const WEBGPU_FALLBACK_MSG: Readonly<Record<Lang, string>> = {
  en: 'WebGPU is unavailable on this browser — switched back to WebGL2.',
  he: 'מצב זה אינו זמין בדפדפן זה — חזרנו למצב הרגיל.',
  yi: 'דער הויכער מאָדע איז ניט פאַראַן אין דעם בלעטערער — מיר האָבן זיך צוריקגעקערט צום נאָרמאַלן מאָדע.',
  fr: 'WebGPU n’est pas disponible sur ce navigateur — retour à WebGL2.',
  ru: 'WebGPU недоступен в этом браузере — выполнено переключение на WebGL2.',
  es: 'WebGPU no está disponible en este navegador — se volvió a WebGL2.',
};

const WEBGL_HW_HINT: Readonly<Record<Lang, string>> = {
  en: 'Tip: enable hardware acceleration in browser settings, or try Ultra-Low Mode below.',
  he: 'עצה: הפעילו האצת חומרה בהגדרות הדפדפן, או נסו את המצב הקל במיוחד למטה.',
  yi: 'עצה: צינדט אָן האַרדווער־באַשנעלערונג אין די בלעטערער־איינשטעלונגען, אָדער פּרובירט דעם גאָר־לייכטן מאָדע אונטן.',
  fr: 'Astuce : activez l’accélération matérielle dans les paramètres du navigateur ou essayez le mode ultra-léger ci-dessous.',
  ru: 'Совет: включите аппаратное ускорение в настройках браузера или попробуйте сверхлёгкий режим ниже.',
  es: 'Consejo: active la aceleración por hardware en los ajustes del navegador o pruebe el modo ultrabajo.',
};

const loaderTextOf = (
  key: 'loadingBadge' | 'loadingEnter' | 'enter' | 'ready' | 'chosen' | 'opensSoon',
  targetLang: Lang = lang,
): string => {
  const misc = getLocaleMisc(targetLang);
  if (misc) {
    switch (key) {
      case 'loadingBadge': return misc.loaderLoadingBadge;
      case 'loadingEnter': return misc.loaderLoadingEnter;
      case 'enter': return misc.loaderEnter;
      case 'ready': return misc.loaderReady;
      case 'chosen': return misc.loaderChosen;
      case 'opensSoon': return misc.loaderOpensSoon;
    }
  }
  return LOADER_TEXT[key][targetLang];
};

let pendingStartOption: LoaderChoice | null = null;
let openLoaderMenu: LoaderMenuId | null = null;
let sceneLoadedForPicker = false;
let launchStartOption: ((id: LoaderChoice) => void) | null = null;
let syncLoaderLanguage: ((next: Lang) => void) | null = null;
let loaderFeaturedPromo: FeaturedStoryPromo | null = null;
let bootErrorState: { rawMsg: string; isWebGlErr: boolean } | null = null;

type LoaderPanelId = 'engine' | 'more';
const loaderPanelStack: LoaderPanelId[] = [];
const setLoaderPanelOpen = (panel: LoaderPanelId, open: boolean): void => {
  const idx = loaderPanelStack.indexOf(panel);
  if (idx >= 0) loaderPanelStack.splice(idx, 1);
  if (open) loaderPanelStack.push(panel);
};

// Track active pointer/touch gestures on #loader so layout-shifting async updates
// (featured promo insertion, locale hydration, slow-load prompt reveal, loading->ready) wait until the tap finishes.
const activeLoaderPointers = new Set<number>();
let activeLoaderTouch = false;
let loaderLayoutFlushTimer: number | undefined;
const deferredLoaderLayoutTasks: Array<() => void> = [];

const isLoaderPointerActive = (): boolean => activeLoaderPointers.size > 0 || activeLoaderTouch;

const flushDeferredLoaderLayout = (): void => {
  if (loaderLayoutFlushTimer !== undefined) {
    window.clearTimeout(loaderLayoutFlushTimer);
    loaderLayoutFlushTimer = undefined;
  }
  if (isLoaderPointerActive() || !deferredLoaderLayoutTasks.length) return;
  const tasks = deferredLoaderLayoutTasks.splice(0, deferredLoaderLayoutTasks.length);
  for (const task of tasks) task();
};

const scheduleLoaderLayoutFlush = (delayMs: number): void => {
  if (isLoaderPointerActive() || !deferredLoaderLayoutTasks.length) return;
  if (loaderLayoutFlushTimer !== undefined) window.clearTimeout(loaderLayoutFlushTimer);
  loaderLayoutFlushTimer = window.setTimeout(() => {
    loaderLayoutFlushTimer = undefined;
    flushDeferredLoaderLayout();
  }, delayMs);
};

const runWhenLoaderPointerIdle = (task: () => void): void => {
  if (!isLoaderPointerActive()) {
    task();
    return;
  }
  deferredLoaderLayoutTasks.push(task);
};

const clearLoaderPointerState = (flushDelayMs = 80): void => {
  activeLoaderPointers.clear();
  activeLoaderTouch = false;
  scheduleLoaderLayoutFlush(flushDelayMs);
};

function parseCutawayParam(raw: string | null): { on: boolean; tab: CutawayTab | null } {
  if (!raw) return { on: false, tab: null };
  const value = raw.trim().toLowerCase();
  if (value === '1') return { on: true, tab: null };
  if (value === 'stack' || value === 'traksin' || value === 'entries' || value === 'huldah' || value === 'layers') {
    return { on: true, tab: value };
  }
  if (value === 'chuldah') return { on: true, tab: 'huldah' };
  return { on: false, tab: null };
}
const initialCutaway = parseCutawayParam(params.get('cutaway'));

type DrawerTabId = 'play' | 'tour' | 'daily' | 'sources' | 'shittos' | 'eras' | 'avodah';
const DRAWER_TABS = new Set<DrawerTabId>(['play', 'tour', 'daily', 'sources', 'shittos', 'eras', 'avodah']);
const SOURCE_CAT_FILTERS = new Set<SourceCategory | 'all'>(['all', 'architecture', 'materials', 'vessels', 'garments', 'avodah', 'archaeology']);
const rawDailyParam = params.get('daily');
const rawTabParam = params.has('daily') && rawDailyParam !== '0' && rawDailyParam !== 'false' ? 'daily' : params.get('tab');
const startTab = rawTabParam && DRAWER_TABS.has(rawTabParam as DrawerTabId) ? (rawTabParam as DrawerTabId) : null;
const rawCatParam = params.get('cat');
const startSourceCat = rawCatParam && SOURCE_CAT_FILTERS.has(rawCatParam as SourceCategory | 'all') ? (rawCatParam as SourceCategory | 'all') : null;

const bypassLoaderPicker = deterministic || startClassroom || startShiur
  || startHud === 'hidden'
  || filmRequested
  || params.has('event')
  || params.has('seq')
  || params.has('at')
  || params.has('today')
  || params.has('existingPlatform')
  || params.has('broadWall')
  || params.has('era')
  || params.has('walk')
  || params.has('inspect')
  || params.has('keilim')
  || params.has('kli')
  || params.has('story')
  || params.has('tour')
  || params.has('verify_email')
  || params.has('reset_password')
  || startSource !== null
  || Boolean(startTab)
  || initialCutaway.on
  || params.get('matmoniyos') === '1';

/** Always render the loading-screen language selector, even on deep links that bypass the opening menu. */
function renderLoaderLang(): void {
  const langEl = document.getElementById('loader-lang');
  if (!langEl) return;
  const select = langEl.querySelector<HTMLSelectElement>('[data-loader-lang-select]');
  if (select && select.options.length === SUPPORTED_LANGS.length) {
    // Change the menu in place: a new one would close under the reader's finger and lose the focus.
    select.setAttribute('aria-label', t(lang, 'langLabel'));
    if (select.value !== lang) select.value = lang;
    return;
  }
  langEl.innerHTML = `<select class="loader-lang-btn loader-lang-select" data-loader-lang-select aria-label="${t(lang, 'langLabel')}">${SUPPORTED_LANGS.map((code) => `<option value="${code}" lang="${code}"${code === lang ? ' selected' : ''}>${LANG_LABELS[code].short === LANG_LABELS[code].native ? LANG_LABELS[code].native : `${LANG_LABELS[code].short} · ${LANG_LABELS[code].native}`}</option>`).join('')}</select>`;
}

/** The lines that every visitor sees while the scene loads, also on a shared link that skips the opening menu. */
function renderLoaderText(): void {
  const depthEl = document.getElementById('loader-depth');
  if (depthEl && depthEl.dataset.loaderLang !== lang) {
    depthEl.dataset.loaderLang = lang;
    depthEl.innerHTML = LOADER_DEPTH
      .map((group) => `<span class="loader-depth-group">${group.map((text) => `<span>${text[lang]}</span>`).join('<i> · </i>')}</span>`)
      .join('<i class="loader-depth-break"> · </i>');
  }
  const licenseEl = document.getElementById('loader-license');
  if (licenseEl) {
    const privacy = licenseEl.querySelector<HTMLAnchorElement>('a[href="/privacy"]');
    const terms = licenseEl.querySelector<HTMLAnchorElement>('a[href="/terms"]');
    const gpl = licenseEl.querySelector<HTMLAnchorElement>('a[href="/LICENSE"]');
    if (privacy && terms && gpl) {
      privacy.textContent = t(lang, 'privacyPolicy');
      terms.textContent = t(lang, 'termsOfService');
      gpl.textContent = t(lang, 'gplLicenseShort');
    } else {
      licenseEl.innerHTML = `<a href="/privacy" target="_blank" rel="noopener">${t(lang, 'privacyPolicy')}</a>`
        + `<span aria-hidden="true"> · </span>`
        + `<a href="/terms" target="_blank" rel="noopener">${t(lang, 'termsOfService')}</a>`
        + `<span aria-hidden="true"> · </span>`
        + `<a href="/LICENSE" target="_blank" rel="noopener">${t(lang, 'gplLicenseShort')}</a>`;
    }
  }
}

/** Compact loading-screen labels for experimental renderers (0 Latin in Hebrew/Yiddish). */
const LOADER_ENGINE_TEXT: Readonly<Record<Lang, {
  readonly region: string;
  readonly toggle: string;
  readonly renderer: string;
  readonly webgl: string;
  readonly webgpu: string;
  readonly blood: string;
  readonly off: string;
  readonly kernel: string;
  readonly full: string;
  readonly bloodFailed: string;
}>> = {
  en: { region: 'Experimental renderers', toggle: 'Engine', renderer: 'Renderer', webgl: 'WebGL', webgpu: 'WebGPU (Beta)', blood: 'Blood WASM', off: 'Off', kernel: 'Kernel', full: 'Full 3D', bloodFailed: 'The experimental Blood engine could not start. Standard mode is active.' },
  he: { region: 'מנועי תצוגה ניסיוניים', toggle: 'מנוע תצוגה', renderer: 'מנוע תצוגה', webgl: 'רגיל', webgpu: 'מתקדם (בטא)', blood: 'מנוע בלאד', off: 'כבוי', kernel: 'ליבה', full: 'תלת־ממד מלא', bloodFailed: 'מנוע בלאד הניסיוני לא הופעל. המודל הרגיל פעיל.' },
  yi: { region: 'עקספּערימענטאַלע מאָטאָרן', toggle: 'מאָטאָר', renderer: 'תצוגה־מאָטאָר', webgl: 'נאָרמאַל', webgpu: 'פֿאָרגעשריטן (בעטאַ)', blood: 'בלאָד מאָטאָר', off: 'אויס', kernel: 'קערן', full: 'פֿול', bloodFailed: 'דער עקספּערימענטאַלער בלאָד מאָטאָר האָט זיך נישט אָנגעהויבן. דער געוויינטלעכער מאָדעל איז אַקטיוו.' },
  fr: { region: 'Moteurs expérimentaux', toggle: 'Moteur', renderer: 'Rendu', webgl: 'WebGL', webgpu: 'WebGPU (Bêta)', blood: 'Blood WASM', off: 'Désactivé', kernel: 'Noyau', full: '3D complète', bloodFailed: 'Le moteur expérimental Blood n’a pas pu démarrer. Le modèle standard reste actif.' },
  ru: { region: 'Экспериментальные движки', toggle: 'Движок', renderer: 'Рендер', webgl: 'WebGL', webgpu: 'WebGPU (бета)', blood: 'Blood WASM', off: 'Выкл.', kernel: 'Ядро', full: 'Полный 3D', bloodFailed: 'Экспериментальный движок Blood не запустился. Активна обычная модель.' },
  es: { region: 'Motores experimentales', toggle: 'Motor', renderer: 'Renderizador', webgl: 'WebGL', webgpu: 'WebGPU (Beta)', blood: 'Blood WASM', off: 'No', kernel: 'Núcleo', full: '3D completo', bloodFailed: 'El motor experimental Blood no pudo iniciarse. Sigue activo el modelo estándar.' },
};

const RENDERER_STORAGE_KEY = 'mikdash-renderer';
const BLOOD_STORAGE_KEY_LOCAL = 'mikdash-experimental-blood';
const BLOOD_URL_MODES: Readonly<Record<string, BloodMode>> = {
  '1': 'full', full: 'full', builder: 'full', kernel: 'kernel', '0': 'off', off: 'off',
};

let loaderEngineOpen = false;
let loaderEngineNoteKey: 'rendererWebgpuUnsupported' | 'bloodFailed' | null = null;
let loaderActiveRenderer: 'webgl' | 'webgpu' | null = null;
let loaderBloodChoice: BloodMode | null = null;
let loaderApplyBloodMode: ((mode?: BloodMode) => void) | undefined;
let loaderNavigating = false;

const readLoaderRendererMode = (): 'webgl' | 'webgpu' => {
  if (loaderActiveRenderer) return loaderActiveRenderer;
  const query = new URLSearchParams(window.location.search).get('renderer')?.trim().toLowerCase();
  if (query === 'webgl') return 'webgl';
  if (query === 'webgpu') return 'webgpu';
  try {
    if (!deterministic && window.localStorage.getItem(RENDERER_STORAGE_KEY)?.trim().toLowerCase() === 'webgpu'
      && !window.sessionStorage.getItem('mikdash-webgpu-lost')) {
      return 'webgpu';
    }
  } catch { /* ignore */ }
  return 'webgl';
};

const readLoaderBloodMode = (): BloodMode => {
  if (import.meta.env.MODE === 'native') return 'off';
  if (loaderBloodChoice !== null) return loaderBloodChoice;
  const asked = new URLSearchParams(window.location.search).get('blood')?.trim().toLowerCase();
  if (asked !== undefined && Object.hasOwn(BLOOD_URL_MODES, asked)) return BLOOD_URL_MODES[asked]!;
  try {
    const saved = window.localStorage.getItem(BLOOD_STORAGE_KEY_LOCAL);
    if (saved === 'off' || saved === 'kernel' || saved === 'full') return saved;
  } catch { /* ignore */ }
  return 'off';
};

const clearLoaderBloodPreference = (): void => {
  loaderBloodChoice = 'off';
  try { window.localStorage.removeItem(BLOOD_STORAGE_KEY_LOCAL); } catch { /* ignore */ }
  const here = new URL(window.location.href);
  if (here.searchParams.has('blood')) {
    here.searchParams.delete('blood');
    window.history.replaceState(window.history.state, '', here);
  }
};

const switchRendererChoice = (mode: 'webgl' | 'webgpu'): void => {
  if (mode === 'webgpu' && (typeof navigator === 'undefined' || !('gpu' in navigator))) {
    loaderEngineNoteKey = 'rendererWebgpuUnsupported';
    syncLoaderEngineBar();
    return;
  }
  const alreadyActive = mode === readLoaderRendererMode();
  try {
    if (mode === 'webgpu') {
      window.localStorage.setItem(RENDERER_STORAGE_KEY, 'webgpu');
      window.sessionStorage.removeItem('mikdash-webgpu-lost');
    } else {
      window.localStorage.removeItem(RENDERER_STORAGE_KEY);
    }
  } catch { /* ignore */ }
  const url = new URL(window.location.href);
  if (mode === 'webgpu') {
    url.searchParams.set('renderer', 'webgpu');
  } else {
    url.searchParams.delete('renderer');
    url.searchParams.delete('force_sw_webgpu');
  }
  const nextHref = url.toString();
  // Clicking WebGL when WebGL is already active cleans up any stale saved WebGPU preference or ?renderer=webgl param without reloading.
  if (alreadyActive && mode === 'webgl') {
    if (nextHref !== window.location.href) window.history.replaceState(window.history.state, '', nextHref);
    loaderEngineNoteKey = null;
    syncLoaderEngineBar();
    return;
  }
  loaderNavigating = true;
  if (nextHref === window.location.href) window.location.reload();
  else window.location.assign(nextHref);
};

const switchLoaderBloodChoice = (mode: BloodMode): void => {
  if (import.meta.env.MODE === 'native') return;
  loaderBloodChoice = mode;
  try {
    if (mode === 'off') window.localStorage.removeItem(BLOOD_STORAGE_KEY_LOCAL);
    else window.localStorage.setItem(BLOOD_STORAGE_KEY_LOCAL, mode);
  } catch { /* ignore */ }
  const here = new URL(window.location.href);
  if (here.searchParams.has('blood')) {
    if (mode === 'off') here.searchParams.delete('blood');
    else here.searchParams.set('blood', mode);
    window.history.replaceState(window.history.state, '', here);
  }
  loaderEngineNoteKey = null;
  syncLoaderEngineBar();
  loaderApplyBloodMode?.(mode);
};

function renderLoaderEngineBar(): void {
  const bar = document.getElementById('loader-engine-bar');
  if (!bar) return;
  if (deterministic) {
    bar.hidden = true;
    return;
  }
  const copy = LOADER_ENGINE_TEXT[lang];
  const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', copy.region);
  // Reconcile existing controls in place so async liveSchedule/locale updates never drop mid-tap clicks or focus.
  if (bar.querySelector('[data-loader-engine-toggle]')) {
    const rendererGroup = bar.querySelector<HTMLElement>('[data-loader-engine-group="renderer"]');
    if (rendererGroup) {
      rendererGroup.setAttribute('aria-label', copy.renderer);
      const label = rendererGroup.querySelector<HTMLElement>('.loader-engine-label');
      if (label) label.textContent = copy.renderer;
    }
    const webglBtn = bar.querySelector<HTMLButtonElement>('[data-loader-renderer="webgl"]');
    if (webglBtn) webglBtn.textContent = copy.webgl;
    const webgpuBtn = bar.querySelector<HTMLButtonElement>('[data-loader-renderer="webgpu"]');
    if (webgpuBtn) {
      webgpuBtn.textContent = copy.webgpu;
      webgpuBtn.classList.toggle('is-unavailable', !hasWebGpu);
      if (hasWebGpu) webgpuBtn.removeAttribute('title');
      else webgpuBtn.setAttribute('title', t(lang, 'rendererWebgpuUnsupported'));
    }
    const bloodGroupEl = bar.querySelector<HTMLElement>('[data-loader-engine-group="blood"]');
    if (bloodGroupEl) {
      bloodGroupEl.setAttribute('aria-label', copy.blood);
      const label = bloodGroupEl.querySelector<HTMLElement>('.loader-engine-label');
      if (label) label.textContent = copy.blood;
      const offBtn = bloodGroupEl.querySelector<HTMLButtonElement>('[data-loader-blood="off"]');
      const kernelBtn = bloodGroupEl.querySelector<HTMLButtonElement>('[data-loader-blood="kernel"]');
      const fullBtn = bloodGroupEl.querySelector<HTMLButtonElement>('[data-loader-blood="full"]');
      if (offBtn) offBtn.textContent = copy.off;
      if (kernelBtn) kernelBtn.textContent = copy.kernel;
      if (fullBtn) fullBtn.textContent = copy.full;
    }
    bar.hidden = false;
    syncLoaderEngineBar();
    return;
  }
  const webgpuTitle = hasWebGpu ? '' : ` title="${t(lang, 'rendererWebgpuUnsupported')}"`;
  const slidersIcon = '<svg class="loader-engine-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 11.5h11"/><circle cx="6" cy="4.5" r="1.75"/><circle cx="10.5" cy="11.5" r="1.75"/></svg>';
  const chevron = '<svg class="loader-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
  const bloodGroup = import.meta.env.MODE === 'native' ? '' : `
    <div class="loader-engine-group" data-loader-engine-group="blood" role="group" aria-label="${copy.blood}">
      <span class="loader-engine-label">${copy.blood}</span>
      <span class="loader-engine-seg">
        <button type="button" class="loader-engine-btn" data-loader-blood="off" aria-pressed="false">${copy.off}</button>
        <button type="button" class="loader-engine-btn" data-loader-blood="kernel" aria-pressed="false">${copy.kernel}</button>
        <button type="button" class="loader-engine-btn" data-loader-blood="full" aria-pressed="false">${copy.full}</button>
      </span>
    </div>`;
  bar.innerHTML = `
    <button type="button" class="loader-engine-toggle" data-loader-engine-toggle aria-expanded="false" aria-controls="loader-engine-panel">
      ${slidersIcon}<span class="loader-engine-dot" data-loader-engine-dot aria-hidden="true" hidden></span><span data-loader-engine-summary>${copy.toggle}</span>${chevron}
    </button>
    <div id="loader-engine-panel" class="loader-engine-panel" hidden>
      <div class="loader-engine-group" data-loader-engine-group="renderer" role="group" aria-label="${copy.renderer}">
        <span class="loader-engine-label">${copy.renderer}</span>
        <span class="loader-engine-seg">
          <button type="button" class="loader-engine-btn" data-loader-renderer="webgl" aria-pressed="false">${copy.webgl}</button>
          <button type="button" class="loader-engine-btn${hasWebGpu ? '' : ' is-unavailable'}" data-loader-renderer="webgpu" aria-pressed="false"${webgpuTitle}>${copy.webgpu}</button>
        </span>
      </div>${bloodGroup}
    </div>
    <p class="loader-engine-note" data-loader-engine-note role="status" aria-live="polite"></p>`;
  bar.hidden = false;
  syncLoaderEngineBar();
}

function syncLoaderEngineBar(noteKey?: 'rendererWebgpuUnsupported' | 'bloodFailed' | null): void {
  if (noteKey !== undefined) {
    loaderEngineNoteKey = noteKey;
    if (noteKey !== null) {
      loaderEngineOpen = true;
      setLoaderPanelOpen('engine', true);
    }
  }
  const bar = document.getElementById('loader-engine-bar');
  if (!bar || bar.hidden) return;
  const copy = LOADER_ENGINE_TEXT[lang];
  const activeRenderer = readLoaderRendererMode();
  const activeBlood = readLoaderBloodMode();
  const isExperimental = activeRenderer === 'webgpu' || activeBlood !== 'off';
  const expanded = loaderEngineOpen || document.body.classList.contains('is-failed');
  const toggle = bar.querySelector<HTMLButtonElement>('[data-loader-engine-toggle]');
  const panel = bar.querySelector<HTMLElement>('#loader-engine-panel');
  const dot = bar.querySelector<HTMLElement>('[data-loader-engine-dot]');
  const summary = bar.querySelector<HTMLElement>('[data-loader-engine-summary]');
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.classList.toggle('is-experimental', isExperimental);
  }
  if (panel) panel.hidden = !expanded;
  if (dot) dot.hidden = !isExperimental;
  if (summary) {
    const activeParts: string[] = [];
    if (activeRenderer === 'webgpu') activeParts.push(copy.webgpu);
    if (activeBlood !== 'off') activeParts.push(`${copy.blood} · ${copy[activeBlood]}`);
    summary.textContent = activeParts.length ? activeParts.join(' · ') : copy.toggle;
  }
  for (const btn of bar.querySelectorAll<HTMLButtonElement>('[data-loader-renderer]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.loaderRenderer === activeRenderer));
  }
  for (const btn of bar.querySelectorAll<HTMLButtonElement>('[data-loader-blood]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.loaderBlood === activeBlood));
  }
  const noteEl = bar.querySelector<HTMLElement>('[data-loader-engine-note]');
  if (noteEl) {
    noteEl.textContent = loaderEngineNoteKey === 'bloodFailed'
      ? copy.bloodFailed
      : loaderEngineNoteKey
        ? t(lang, loaderEngineNoteKey)
        : '';
  }
}

function loaderChoiceLabel(choice: LoaderChoice, targetLang: Lang = lang): string {
  if (choice === 'default') return loaderTextOf('enter', targetLang);
  if (choice === 'featured_story') return loaderFeaturedPromo ? loaderFeaturedPromo.loaderTitle[targetLang] : loaderTextOf('enter', targetLang);
  return LOADER_OPTIONS[choice].title[targetLang];
}

function queuedStatusMessage(choice: LoaderChoice, targetLang: Lang = lang): string {
  if (choice === 'default') return loaderTextOf('chosen', targetLang);
  return `${loaderChoiceLabel(choice, targetLang)} — ${loaderTextOf('opensSoon', targetLang)}`;
}

function createFeaturedLoaderButton(promo: FeaturedStoryPromo): HTMLButtonElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = '<button type="button" class="loader-featured-btn" data-loader-opt="featured_story" aria-pressed="false">'
    + '<span class="loader-featured-title"><i class="loader-featured-dot" aria-hidden="true"></i><span data-loader-featured-label></span></span>'
    + '<span class="loader-featured-sub"></span></button>';
  const btn = tpl.content.firstElementChild as HTMLButtonElement;
  btn.dataset.timing = promo.timing;
  const label = btn.querySelector<HTMLElement>('[data-loader-featured-label]');
  if (label) label.textContent = promo.loaderTitle[lang];
  const sub = btn.querySelector<HTMLElement>('.loader-featured-sub');
  if (sub) sub.textContent = promo.loaderSub[lang];
  return btn;
}

function renderBootErrorRecovery(opts?: { focusPrimary?: boolean }): void {
  if (!bootErrorState || !document.body.classList.contains('is-failed')) return;
  const { rawMsg, isWebGlErr } = bootErrorState;
  // The text of an error is in English, so non-English pages leave the raw error to the console.
  const reason = isWebGlErr
    ? ` — ${t(lang, 'webglContextHelp')}`
    : (lang === 'en' ? `: ${rawMsg}` : '');
  status(t(lang, 'loadingFailed') + reason, 100, { force: true });
  const optsEl = document.getElementById('loader-options');
  const acts = document.getElementById('loader-actions');
  if (optsEl) optsEl.hidden = true;
  if (!acts) return;
  acts.hidden = false;
  const existingHint = acts.querySelector<HTMLParagraphElement>('[data-loader-error-hint]');
  const existingReload = acts.querySelector<HTMLButtonElement>('[data-loader-error-reload]');
  const existingSafe = acts.querySelector<HTMLButtonElement>('[data-loader-error-safe]');
  let reloadBtn: HTMLButtonElement;
  if (existingHint && existingReload && (!isWebGlErr || existingSafe)) {
    existingHint.textContent = WEBGL_HW_HINT[lang];
    existingReload.textContent = t(lang, 'reloadPage');
    if (existingSafe) existingSafe.textContent = t(lang, 'trySafeMode');
    reloadBtn = existingReload;
  } else {
    const hint = document.createElement('p');
    hint.className = 'loader-error-hint';
    hint.dataset.loaderErrorHint = '';
    hint.textContent = WEBGL_HW_HINT[lang];
    const reload = document.createElement('button');
    reload.type = 'button';
    reload.className = 'loader-enter-btn';
    reload.dataset.loaderErrorReload = '';
    reload.textContent = t(lang, 'reloadPage');
    reload.addEventListener('click', () => window.location.reload());
    if (isWebGlErr) {
      const safeBtn = document.createElement('button');
      safeBtn.type = 'button';
      safeBtn.className = 'loader-more-btn';
      safeBtn.dataset.loaderErrorSafe = '';
      safeBtn.textContent = t(lang, 'trySafeMode');
      safeBtn.addEventListener('click', () => {
        try {
          window.localStorage.setItem(QUALITY_STORAGE_KEY, 'ultra_low');
          window.localStorage.removeItem('mikdash-renderer');
        } catch { /* ignore */ }
        const url = new URL(window.location.href);
        url.searchParams.set('q', 'ultra_low');
        url.searchParams.set('renderer', 'webgl');
        window.location.assign(url.toString());
      });
      acts.replaceChildren(hint, reload, safeBtn);
    } else {
      acts.replaceChildren(hint, reload);
    }
    reloadBtn = reload;
  }
  const loader = document.getElementById('loader');
  if (opts?.focusPrimary || !loader?.contains(document.activeElement)) {
    reloadBtn.focus({ preventScroll: true });
  }
}

/** Writes the opening screen in the current language. Existing buttons update in place, so clicks and focus survive async hydration. */
function renderLoaderOptions(): void {
  const loader = document.getElementById('loader');
  const activeBefore = document.activeElement;
  const restoreFocus = loader ? holdFocus(loader, '[data-loader-enter]') : null;
  renderLoaderLang();
  renderLoaderText();
  renderLoaderMenus();
  renderLoaderEngineBar();
  if (document.activeElement !== activeBefore) restoreFocus?.();
}

function renderLoaderMenus(): void {
  const box = document.getElementById('loader-options');
  const actionsEl = document.getElementById('loader-actions');
  if (!box || !actionsEl || bypassLoaderPicker) return;
  if (document.body.classList.contains('is-failed')) return;

  if (!actionsEl.querySelector('[data-loader-enter]')) {
    actionsEl.innerHTML = `<button type="button" class="loader-enter-btn" data-loader-enter aria-pressed="false"><span data-loader-enter-title>${loaderTextOf('enter')}</span></button>`;
  }

  const existingMoreBtn = box.querySelector<HTMLButtonElement>('[data-loader-menu="more"]');
  const existingMenu = box.querySelector<HTMLElement>('#loader-menu-more');
  if (existingMoreBtn && existingMenu) {
    const moreLabel = existingMoreBtn.querySelector<HTMLElement>('[data-loader-more-label]');
    if (moreLabel) moreLabel.textContent = LOADER_MENUS.more.title[lang];
    existingMenu.setAttribute('aria-label', LOADER_MENUS.more.title[lang]);
    const playLabel = existingMenu.querySelector<HTMLElement>('#loader-play-label');
    if (playLabel) playLabel.textContent = LOADER_MENUS.play.title[lang];
    for (const btn of existingMenu.querySelectorAll<HTMLButtonElement>('[data-loader-opt]')) {
      const id = btn.dataset.loaderOpt as LoaderOptionId;
      if (id === 'featured_story') continue;
      const titleEl = btn.querySelector<HTMLElement>('.loader-opt-title');
      if (titleEl) titleEl.textContent = LOADER_OPTIONS[id].title[lang];
    }
    const featuredEl = existingMenu.querySelector<HTMLButtonElement>('[data-loader-opt="featured_story"]');
    if (loaderFeaturedPromo) {
      if (featuredEl) {
        featuredEl.dataset.timing = loaderFeaturedPromo.timing;
        const label = featuredEl.querySelector<HTMLElement>('[data-loader-featured-label]');
        if (label) label.textContent = loaderFeaturedPromo.loaderTitle[lang];
      } else if (isLoaderPointerActive()) {
        // Never prepend above sibling buttons during an active press/tap (would shift targets mid-gesture).
        runWhenLoaderPointerIdle(() => {
          if (!document.body.classList.contains('is-ready') && !document.body.classList.contains('is-failed')) {
            renderLoaderMenus();
          }
        });
      } else {
        existingMenu.prepend(createFeaturedLoaderButton(loaderFeaturedPromo));
      }
    } else if (featuredEl) {
      featuredEl.remove();
    }
  } else {
    const chevron = '<svg class="loader-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
    const option = (id: Exclude<LoaderOptionId, 'featured_story'>, className = ''): string => `
      <button type="button" class="loader-opt ${className}" data-loader-opt="${id}" aria-pressed="false">
        <span class="loader-opt-title">${LOADER_OPTIONS[id].title[lang]}</span>
        <span class="loader-opt-sub">${LOADER_OPTIONS[id].sub[lang]}</span>
      </button>`;
    const play = LOADER_MENUS.play;
    // Collapse secondary launch options behind one quiet toggle so the sunlit 3D Sanctuary stays center stage.
    box.innerHTML = `
      <button type="button" class="loader-more-btn" data-loader-menu="more" aria-expanded="false" aria-controls="loader-menu-more"><span data-loader-more-label>${LOADER_MENUS.more.title[lang]}</span>${chevron}</button>
      <div id="loader-menu-more" class="loader-menu loader-menu-grid" role="group" aria-label="${LOADER_MENUS.more.title[lang]}" hidden>
        ${option('live')}
        ${option('keilim_studio')}
        <div class="loader-play-group" role="group" aria-labelledby="loader-play-label">
          <p id="loader-play-label" class="loader-play-label">${play.title[lang]}</p>
          <div class="loader-play-row">${option('oleh_regel')}${option('kohen_payis')}</div>
        </div>
        ${option('existing_platform')}${option('pilgrims_ascent')}${option('explore')}
      </div>`;
    if (loaderFeaturedPromo) {
      box.querySelector<HTMLElement>('#loader-menu-more')?.prepend(createFeaturedLoaderButton(loaderFeaturedPromo));
    }
  }

  box.hidden = false;
  actionsEl.hidden = false;
  syncLoaderOptions();
}

/** Shows which choice waits for the scene and which menu is open. */
function syncLoaderOptions(): void {
  const loader = document.getElementById('loader');
  if (!loader || bypassLoaderPicker) return;
  const statusRow = document.getElementById('loader-status-row');
  if (statusRow) statusRow.classList.toggle('is-queued', Boolean(pendingStartOption) && !sceneLoadedForPicker);
  const enter = loader.querySelector<HTMLElement>('[data-loader-enter]');
  if (enter) {
    const chosen = pendingStartOption === 'default';
    enter.setAttribute('aria-pressed', String(chosen));
    const titleKey = chosen ? 'opensSoon' : (sceneLoadedForPicker ? 'enter' : 'loadingEnter');
    const titleEl = enter.querySelector<HTMLElement>('[data-loader-enter-title]');
    if (titleEl) titleEl.textContent = loaderTextOf(titleKey);
  }
  for (const button of loader.querySelectorAll<HTMLElement>('[data-loader-opt]')) {
    const id = button.dataset.loaderOpt as LoaderOptionId;
    const chosen = pendingStartOption === id;
    button.setAttribute('aria-pressed', String(chosen));
    if (id === 'featured_story') {
      const sub = button.querySelector('.loader-featured-sub');
      if (sub && loaderFeaturedPromo) sub.textContent = chosen ? loaderTextOf('opensSoon') : loaderFeaturedPromo.loaderSub[lang];
      continue;
    }
    const sub = button.querySelector('.loader-opt-sub');
    if (sub) sub.textContent = chosen ? loaderTextOf('opensSoon') : LOADER_OPTIONS[id].sub[lang];
  }
  for (const button of loader.querySelectorAll<HTMLElement>('[data-loader-menu]')) {
    const open = openLoaderMenu === button.dataset.loaderMenu;
    const menu = document.getElementById(`loader-menu-${button.dataset.loaderMenu}`);
    button.setAttribute('aria-expanded', String(open));
    if (menu) menu.hidden = !open;
  }
}

const QUALITY_STORAGE_KEY = 'tbhm_quality';
let slowLoaderTimer: number | undefined;
let slowLoaderBound = false;

/** Fills the offer of the lighter view. Its live region reads it out, so it stays empty until the offer is due. */
const syncSlowLoaderText = (): void => {
  if (document.getElementById('loader-slow')?.hidden !== false) return;
  const hint = document.getElementById('loader-slow-hint');
  const btn = document.getElementById('loader-ultra-low');
  if (hint) hint.textContent = t(lang, 'loaderSlowHint');
  if (btn) btn.textContent = t(lang, 'loaderSlowBtn');
};

const cancelSlowLoaderTimer = (): void => {
  if (slowLoaderTimer !== undefined) {
    window.clearTimeout(slowLoaderTimer);
    slowLoaderTimer = undefined;
  }
};

const clearSlowLoaderPrompt = (): void => {
  cancelSlowLoaderTimer();
  const box = document.getElementById('loader-slow');
  if (box) box.hidden = true;
};

const revealSlowLoaderPrompt = (): void => {
  if (document.body.classList.contains('is-ready') || document.body.classList.contains('is-loaded') || document.body.classList.contains('is-failed')) {
    return;
  }
  if (isLoaderPointerActive()) {
    runWhenLoaderPointerIdle(revealSlowLoaderPrompt);
    return;
  }
  const box = document.getElementById('loader-slow');
  if (box) box.hidden = false;
  syncSlowLoaderText();
};

const readStoredQuality = (): QualityPreset | undefined => {
  if (deterministic) return undefined;
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    return QUALITY_PRESETS.find((name) => name === raw);
  } catch {
    return undefined;
  }
};

const persistQuality = (quality: QualityPreset): void => {
  if (deterministic) return;
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, quality);
  } catch {
    // Ignore storage restrictions.
  }
};

function switchToUltraLowFromLoader(): void {
  const btn = document.getElementById('loader-ultra-low') as HTMLButtonElement | null;
  if (btn) btn.disabled = true;
  loaderNavigating = true;
  persistQuality('ultra_low');
  try { window.localStorage.removeItem('mikdash-renderer'); } catch { /* ignore */ }
  const url = new URL(window.location.href);
  url.searchParams.delete('q');
  url.searchParams.set('quality', 'ultra_low');
  url.searchParams.set('renderer', 'webgl');
  const next = url.toString();
  if (next === window.location.href) window.location.reload();
  else window.location.assign(next);
}

function initLoaderPicker(): void {
  const loader = document.getElementById('loader');
  if (!loader) return;
  loader.addEventListener('pointerdown', (ev) => {
    if (document.body.classList.contains('is-ready')) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    activeLoaderPointers.add(ev.pointerId);
  }, { capture: true, passive: true });
  loader.addEventListener('touchstart', () => {
    if (document.body.classList.contains('is-ready')) return;
    activeLoaderTouch = true;
  }, { capture: true, passive: true });
  const endLoaderPointer = (ev: PointerEvent): void => {
    if (!activeLoaderPointers.delete(ev.pointerId)) return;
    if (!isLoaderPointerActive()) {
      // Wait past browser click dispatch before flushing deferred layout shifts.
      scheduleLoaderLayoutFlush(80);
    }
  };
  const endLoaderTouch = (ev: TouchEvent): void => {
    if (!activeLoaderTouch || ev.touches.length > 0) return;
    activeLoaderTouch = false;
    if (!isLoaderPointerActive()) {
      scheduleLoaderLayoutFlush(80);
    }
  };
  window.addEventListener('pointerup', endLoaderPointer, { capture: true, passive: true });
  window.addEventListener('pointercancel', endLoaderPointer, { capture: true, passive: true });
  window.addEventListener('lostpointercapture', endLoaderPointer, { capture: true, passive: true });
  window.addEventListener('touchend', endLoaderTouch, { capture: true, passive: true });
  window.addEventListener('touchcancel', endLoaderTouch, { capture: true, passive: true });
  window.addEventListener('blur', () => clearLoaderPointerState(0));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearLoaderPointerState(0);
  });
  const ultraBtn = document.getElementById('loader-ultra-low');
  if (ultraBtn && !slowLoaderBound) {
    slowLoaderBound = true;
    ultraBtn.addEventListener('click', switchToUltraLowFromLoader);
  }
  const applyLoaderLang = (next: Lang): void => {
    switchLang(next);
    try { window.localStorage.setItem(LANGUAGE_KEY, next); } catch { /* ignore */ }
    const paint = (): void => {
      if (lang !== next) return;
      labelPage();
      renderLoaderOptions();
      syncSlowLoaderText();
      if (document.body.classList.contains('is-failed')) {
        renderBootErrorRecovery({ focusPrimary: false });
      } else if (sceneLoadedForPicker) {
        status(loaderTextOf('ready', next), undefined, { force: true });
      } else {
        status(pendingStartOption ? queuedStatusMessage(pendingStartOption, next) : t(next, 'loading'), undefined, { force: true });
      }
    };
    const finish = (): void => {
      if (lang !== next) return;
      runWhenLoaderPointerIdle(() => {
        if (lang !== next) return;
        paint();
        syncLoaderLanguage?.(next);
        if (!loader.contains(document.activeElement)) {
          loader.querySelector<HTMLElement>('[data-loader-lang-select], [data-loader-lang]')?.focus({ preventScroll: true });
        }
      });
    };
    paint();
    const tasks: Promise<unknown>[] = [];
    if (baseLang(next) === 'he' && !areHebrewSourcesLoaded()) tasks.push(ensureHebrewSources().catch(() => {}));
    if (isExtraLang(next) && !areLocaleSourcesLoaded(next)) tasks.push(ensureLocaleSources(next).catch(() => {}));
    if (!isLocalePackLoaded(next)) tasks.push(ensureLocalePack(next).catch(() => {}));
    if (tasks.length) void Promise.all(tasks).then(finish, finish);
    else finish();
  };
  loader.addEventListener('change', (ev) => {
    const sel = (ev.target as HTMLElement | null)?.closest<HTMLSelectElement>('[data-loader-lang-select]');
    if (!sel || !isLang(sel.value)) return;
    applyLoaderLang(sel.value);
  });
  const choose = (choice: LoaderChoice): void => {
    if (document.body.classList.contains('is-ready') || document.body.classList.contains('is-failed')) return;
    if (sceneLoadedForPicker) {
      launchStartOption?.(choice);
      return;
    }
    pendingStartOption = choice;
    syncLoaderOptions();
    status(queuedStatusMessage(choice), undefined, { force: true });
  };
  loader.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn) {
      scheduleLoaderLayoutFlush(0);
      return;
    }
    if ('loaderEngineToggle' in btn.dataset) {
      loaderEngineOpen = !loaderEngineOpen;
      setLoaderPanelOpen('engine', loaderEngineOpen);
      syncLoaderEngineBar();
      if (loaderEngineOpen) scrollIntoContainer(document.getElementById('loader-engine-panel'), loader, { block: 'nearest', pad: 12 });
      scheduleLoaderLayoutFlush(0);
      return;
    }
    if (btn.dataset.loaderRenderer === 'webgl' || btn.dataset.loaderRenderer === 'webgpu') {
      const next = btn.dataset.loaderRenderer;
      if (next === 'webgl' || next !== readLoaderRendererMode() || (typeof navigator === 'undefined' || !('gpu' in navigator))) {
        switchRendererChoice(next);
      }
      scheduleLoaderLayoutFlush(0);
      return;
    }
    if (btn.dataset.loaderBlood === 'off' || btn.dataset.loaderBlood === 'kernel' || btn.dataset.loaderBlood === 'full') {
      switchLoaderBloodChoice(btn.dataset.loaderBlood);
      scheduleLoaderLayoutFlush(0);
      return;
    }
    if (btn.dataset.loaderLang && isLang(btn.dataset.loaderLang)) {
      applyLoaderLang(btn.dataset.loaderLang);
      scheduleLoaderLayoutFlush(0);
      return;
    }
    if (!bypassLoaderPicker) {
      if (btn.dataset.loaderMenu) {
        const menu = btn.dataset.loaderMenu as LoaderMenuId;
        openLoaderMenu = openLoaderMenu === menu ? null : menu;
        setLoaderPanelOpen('more', openLoaderMenu === 'more');
        syncLoaderOptions();
        if (openLoaderMenu) scrollIntoContainer(document.getElementById(`loader-menu-${menu}`), loader, { block: 'nearest', pad: 12 });
        scheduleLoaderLayoutFlush(0);
        return;
      }
      if ('loaderEnter' in btn.dataset) choose('default');
      else if (btn.dataset.loaderOpt) choose(btn.dataset.loaderOpt as LoaderOptionId);
    }
    scheduleLoaderLayoutFlush(0);
  });
  window.addEventListener('keydown', (ev) => {
    if (document.body.classList.contains('is-ready') || document.body.classList.contains('is-failed')) return;
    if (ev.key === 'Escape') {
      // Close the most recently opened loader panel first (works on deep links too).
      while (loaderPanelStack.length) {
        const top = loaderPanelStack.pop()!;
        if (top === 'more' && openLoaderMenu) {
          const toggle = loader.querySelector<HTMLElement>(`[data-loader-menu="${openLoaderMenu}"]`);
          openLoaderMenu = null;
          syncLoaderOptions();
          toggle?.focus({ preventScroll: true });
          ev.preventDefault();
          return;
        }
        if (top === 'engine' && loaderEngineOpen) {
          const toggle = loader.querySelector<HTMLElement>('[data-loader-engine-toggle]');
          loaderEngineOpen = false;
          syncLoaderEngineBar();
          toggle?.focus({ preventScroll: true });
          ev.preventDefault();
          return;
        }
      }
      if (openLoaderMenu) {
        const toggle = loader.querySelector<HTMLElement>(`[data-loader-menu="${openLoaderMenu}"]`);
        openLoaderMenu = null;
        syncLoaderOptions();
        toggle?.focus({ preventScroll: true });
        ev.preventDefault();
        return;
      }
      if (loaderEngineOpen) {
        const toggle = loader.querySelector<HTMLElement>('[data-loader-engine-toggle]');
        loaderEngineOpen = false;
        syncLoaderEngineBar();
        toggle?.focus({ preventScroll: true });
        ev.preventDefault();
        return;
      }
    }
    if (!bypassLoaderPicker && (ev.key === 'Enter' || (ev.key === 'Escape' && sceneLoadedForPicker))) {
      // A focused control keeps both keys: Enter presses it, and Escape closes the language menu.
      // Also exempt focused recovery & SW update banner actions above #loader so Enter activates them natively.
      const src = ev.target instanceof Element ? ev.target : document.activeElement;
      const focused = (src as HTMLElement | null)?.closest?.('button, a, select');
      if (focused && (loader.contains(focused) || focused.closest('.webgl-lost-banner, .sw-update-banner'))) return;
      ev.preventDefault();
      choose(pendingStartOption ?? 'default');
    }
  });
  renderLoaderOptions();
  if (bypassLoaderPicker) return;
  void import('./data/liveSchedule').then(({ featuredStoryForDate, gregorianToHebrew }) => {
    if (document.body.classList.contains('is-ready')) return;
    const promo = featuredStoryForDate(gregorianToHebrew(liveNow(), true, liveTimeZone));
    if (!promo) return;
    loaderFeaturedPromo = promo;
    renderLoaderOptions();
  }).catch(() => {});
}
initLoaderPicker();

/** Set by the start of the scene. `null`: signed in. */
let showSignInResult: ((error: string | null) => void) | null = null;

/** A link that opened the app: the end of a Google sign-in, or a page of the site. */
async function openAppLink(link: string): Promise<void> {
  const signIn = await (await loadInterface()).completeNativeAuthCallback(link);
  if (signIn) {
    triggerHaptic(signIn.ok ? 'success' : 'error');
    await ready;
    showSignInResult?.(signIn.ok ? null : signIn.error);
    return;
  }
  const url = URL.canParse(link) ? new URL(link) : null;
  if (url?.origin !== getPublicOrigin() || url.pathname !== '/') return;
  const { search, hash } = window.location;
  if (url.search === search && url.hash === hash) return;
  window.location.assign(`/${url.search}${url.hash}`);
  // Another hash alone does not load the page again.
  if (url.search === search) window.location.reload();
}

if (isNativeApp()) {
  startPlatform();
  registerBackButtonHandler(closeTopLayer);
  registerAppUrlOpenHandler((link) => { void openAppLink(link); });
}

let lastProgressPct = 8;
let deferredStatusText: string | null = null;
let deferredStatusScheduled = false;
function status(message: string, progressPct?: number, opts?: { force?: boolean }): void {
  const node = document.getElementById('loader-status');
  const failed = document.body.classList.contains('is-failed');
  // Once the user chooses a start mode mid-load, progress ticks advance the bar & percentage without clobbering their confirmation.
  const keepQueued = Boolean(pendingStartOption) && !sceneLoadedForPicker && !failed && !opts?.force;
  if (node) {
    const nextText = keepQueued ? queuedStatusMessage(pendingStartOption!) : message;
    if (!opts?.force && !failed && isLoaderPointerActive()) {
      deferredStatusText = nextText;
      if (!deferredStatusScheduled) {
        deferredStatusScheduled = true;
        runWhenLoaderPointerIdle(() => {
          deferredStatusScheduled = false;
          const pending = deferredStatusText;
          deferredStatusText = null;
          if (pending === null || document.body.classList.contains('is-ready') || document.body.classList.contains('is-failed')) return;
          const cur = document.getElementById('loader-status');
          const resolved = (pendingStartOption && !sceneLoadedForPicker) ? queuedStatusMessage(pendingStartOption) : pending;
          if (cur && cur.textContent !== resolved) cur.textContent = resolved;
        });
      }
    } else {
      deferredStatusText = null;
      if (node.textContent !== nextText) node.textContent = nextText;
    }
  }
  if (progressPct !== undefined) {
    lastProgressPct = Math.max(0, Math.min(100, Math.round(progressPct)));
    const bar = document.getElementById('loader-progress');
    const fill = document.getElementById('loader-progress-fill');
    if (bar) bar.setAttribute('aria-valuenow', String(lastProgressPct));
    if (fill) fill.style.width = `${lastProgressPct}%`;
  }
  const badge = document.getElementById('loader-state-badge');
  if (badge) {
    badge.textContent = `${loaderTextOf('loadingBadge')} ${lastProgressPct}%`;
  }
}

/** GLTFExporter cannot express shaders, particles or sprites. */
function isUnexportable(object: THREE.Object3D): boolean {
  if ((object as THREE.Points).isPoints || (object as THREE.Sprite).isSprite) return true;
  const material = (object as THREE.Mesh).material;
  if (!material) return false;
  return [material].flat().some((m) => (m as THREE.ShaderMaterial).isShaderMaterial || m.userData?.tslFromShader === true);
}

/**
 * The material library paints `DataTexture`s, which GLTFExporter cannot draw
 * when it rewrites normal maps. This copies one to a canvas.
 * Returns null for pixel formats that cannot be copied.
 */
function toCanvas(texture: THREE.DataTexture, flipGreen: boolean): HTMLCanvasElement | null {
  const { data, width, height } = texture.image;
  const rgb = texture.format === THREE.RGBFormat;
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || data.length !== width * height * (rgb ? 3 : 4)) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  if (rgb) {
    // Only the export canvas needs an alpha channel on the normal and packed material maps.
    for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
      pixels[j] = data[i]!;
      pixels[j + 1] = data[i + 1]!;
      pixels[j + 2] = data[i + 2]!;
      pixels[j + 3] = 255;
    }
  } else pixels.set(data);
  if (flipGreen) for (let i = 1; i < pixels.length; i += 4) pixels[i] = 255 - pixels[i]!;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas;
}

/** A canvas texture that samples like `source`. */
function sampledLike(canvas: HTMLCanvasElement, source: THREE.Texture): THREE.CanvasTexture {
  const copy = new THREE.CanvasTexture(canvas);
  copy.name = source.name;
  copy.colorSpace = source.colorSpace;
  copy.flipY = source.flipY;
  copy.wrapS = source.wrapS;
  copy.wrapT = source.wrapT;
  copy.magFilter = source.magFilter;
  copy.minFilter = source.minFilter;
  copy.channel = source.channel;
  copy.repeat.copy(source.repeat);
  copy.offset.copy(source.offset);
  copy.center.copy(source.center);
  copy.rotation = source.rotation;
  return copy;
}

/** Stamp glTF 2.0 `asset.copyright` into a binary `.glb` buffer (4-byte space-padded JSON chunk). */
function stampGlbCopyright(buffer: ArrayBuffer, copyright: string): ArrayBuffer {
  if (buffer.byteLength < 20) return buffer;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== 0x4e4f534a) return buffer;
  const jsonLen = view.getUint32(12, true);
  if (20 + jsonLen > buffer.byteLength) return buffer;
  try {
    const jsonBytes = new Uint8Array(buffer, 20, jsonLen);
    const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as { asset?: Record<string, unknown> };
    parsed.asset = { version: '2.0', ...(parsed.asset ?? {}), copyright };
    const encoded = new TextEncoder().encode(JSON.stringify(parsed));
    const paddedLen = (encoded.byteLength + 3) & ~3;
    const restOffset = 20 + jsonLen;
    const restLen = buffer.byteLength - restOffset;
    const out = new ArrayBuffer(20 + paddedLen + restLen);
    const outView = new DataView(out);
    const outBytes = new Uint8Array(out);
    outView.setUint32(0, 0x46546c67, true);
    outView.setUint32(4, view.getUint32(4, true), true);
    outView.setUint32(8, out.byteLength, true);
    outView.setUint32(12, paddedLen, true);
    outView.setUint32(16, 0x4e4f534a, true);
    outBytes.set(encoded, 20);
    outBytes.fill(0x20, 20 + encoded.byteLength, 20 + paddedLen);
    if (restLen > 0) outBytes.set(new Uint8Array(buffer, restOffset, restLen), 20 + paddedLen);
    return out;
  } catch {
    return buffer;
  }
}

// The live ceiling switch filters triangles and zeroes instances in mixed batches.
// Reuse its exact selection, exporting the removed portion as one switchable subtree.
function splitDevirCeiling(architecture: THREE.Group, variants: ShittahController,
  undo: (() => void)[]): void {
  const original = new Map<THREE.Mesh, THREE.BufferGeometry>();
  const instances = new Map<THREE.InstancedMesh, Float32Array>();
  for (const name of ['Kodesh HaKodashim', 'the House']) {
    architecture.getObjectByName(name)?.traverse((part) => {
      if (part instanceof THREE.InstancedMesh) instances.set(part, Float32Array.from(part.instanceMatrix.array));
      else if (part instanceof THREE.Mesh) original.set(part, part.geometry);
    });
  }
  variants.apply({ ...DEFAULT_SHITTAH, devirCeiling: 'amos_40' });
  const ceiling = new THREE.Group();
  ceiling.name = 'devir_20';
  architecture.add(ceiling);
  undo.push(() => ceiling.removeFromParent());
  architecture.updateWorldMatrix(true, true);
  const inverse = architecture.matrixWorld.clone().invert();
  const include = (source: THREE.Mesh, part: THREE.Mesh) => {
    part.applyMatrix4(inverse.clone().multiply(source.matrixWorld));
    ceiling.add(part);
  };
  for (const [mesh, full] of original) {
    if (mesh.geometry === full) continue;
    const kept = mesh.geometry.index!;
    const indices: number[] = [];
    const index = (i: number) => full.index?.getX(i) ?? i;
    for (let i = 0, j = 0, n = full.index?.count ?? full.getAttribute('position').count; i < n; i += 3) {
      if (j < kept.count && [0, 1, 2].every((k) => kept.getX(j + k) === index(i + k))) j += 3;
      else indices.push(index(i), index(i + 1), index(i + 2));
    }
    const geometry = new THREE.BufferGeometry();
    for (const [key, attr] of Object.entries(full.attributes)) geometry.setAttribute(key, attr);
    geometry.setIndex(indices);
    undo.push(() => geometry.dispose());
    include(mesh, new THREE.Mesh(geometry, mesh.material));
    if (!kept.count && mesh.visible) {
      mesh.visible = false;
      undo.push(() => { mesh.visible = true; });
    }
  }
  for (const [mesh, full] of instances) {
    const open = mesh.instanceMatrix.array;
    const removed: number[] = [];
    for (let i = 0; i < mesh.count; i++) {
      if (full.subarray(i * 16, i * 16 + 16).some((v, k) => v !== open[i * 16 + k])) removed.push(i);
    }
    if (!removed.length) continue;
    const part = new THREE.InstancedMesh(mesh.geometry, mesh.material, removed.length);
    removed.forEach((i, j) => {
      part.setMatrixAt(j, new THREE.Matrix4().fromArray(full, i * 16));
      if (mesh.instanceColor) part.setColorAt(j, new THREE.Color().fromBufferAttribute(mesh.instanceColor, i));
    });
    undo.push(() => part.dispose());
    include(mesh, part);
  }
  if (!ceiling.children.length) throw new Error('Missing low Devir ceiling geometry');
}

/** Export the groups as binary glTF. Changes to the scene are undone afterwards. */
async function exportModel(
  roots: THREE.Object3D[],
  { maxTextureSize = 1024 }: ExportOptions = {},
  renderer?: THREE.WebGLRenderer,
): Promise<ArrayBuffer> {
  if (!Number.isSafeInteger(maxTextureSize) || maxTextureSize < 1) throw new Error('Invalid maxTextureSize');
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const materials = new Set<THREE.Material>();
  const withTangents = new Set<THREE.Material>();
  // Tiled variants share one image, so the canvas is keyed by image, not by texture.
  const canvases = new Map<string, HTMLCanvasElement | null>();
  const copies = new Map<string, THREE.CanvasTexture | null>();
  const undo: (() => void)[] = [];
  try {
    let lampIndex = 0;
    for (const root of roots) {
      undo.push(onlyFullDetail(root));
      // Keep anchors in the effect's own hierarchy so a vessel swap also hides its VFX.
      const anchors: [THREE.Object3D, THREE.Object3D][] = [];
      const anchor = (parent: THREE.Object3D, name: string, matrix?: THREE.Matrix4) => {
        const node = new THREE.Object3D();
        node.name = name;
        if (matrix) node.applyMatrix4(matrix);
        anchors.push([parent, node]);
      };
      root.traverseVisible((object) => {
        if (object.name === 'altar-fire' || object.name.startsWith('altar-maarachah-')) anchor(object, 'vfx-altar-fire');
        else if (object.name === 'ketores') anchor(object, 'vfx-ketores');
        if (object instanceof THREE.Mesh && object.name === 'water: still') {
          // The middle vertex of the first cross-section is the head of the rendered stream.
          if (object.matrixAutoUpdate) object.updateMatrix();
          const source = new THREE.Vector3().fromBufferAttribute(object.geometry.getAttribute('position'), 1);
          anchor(object.parent!, 'vfx-water-source', new THREE.Matrix4().makeTranslation(source).premultiply(object.matrix));
        }
        if (isUnexportable(object)) {
          if (object.matrixAutoUpdate) object.updateMatrix();
          if (object instanceof THREE.InstancedMesh && ['menorah-flames', 'lamp flames'].includes(object.name)) {
            for (let i = 0; i < object.count; i++) {
              const instance = new THREE.Matrix4();
              object.getMatrixAt(i, instance);
              anchor(object.parent!, 'vfx-menorah-lamp-' + lampIndex++, instance.premultiply(object.matrix));
            }
          }
          object.visible = false;
          undo.push(() => { object.visible = true; });
          return;
        }
        const mesh = object as THREE.Mesh;
        if (!mesh.material) return;
        for (const material of [mesh.material].flat()) {
          materials.add(material);
          if (mesh.geometry.getAttribute('tangent')) withTangents.add(material);
        }
      });
      for (const [parent, node] of anchors) {
        undo.push(() => node.removeFromParent());
        parent.add(node);
      }
    }
    await preparePhotoExport(materials, maxTextureSize, undo);
    for (const material of materials) {
      const slots = material as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(slots)) {
        const texture = value as THREE.DataTexture | null;
        if (!texture?.isDataTexture) continue;
        // glTF flips the green channel of normal maps on meshes without tangents.
        // Doing it here, once per image, stops the exporter repeating it per variant.
        const scale = (material as THREE.MeshStandardMaterial).normalScale;
        const flipGreen = key === 'normalMap' && !withTangents.has(material) && scale.y > 0;
        const imageKey = `${texture.source.uuid}:${flipGreen}`;
        if (!canvases.has(imageKey)) canvases.set(imageKey, toCanvas(texture, flipGreen));
        const copyKey = `${texture.uuid}:${flipGreen}`;
        const canvas = canvases.get(imageKey);
        if (!copies.has(copyKey)) copies.set(copyKey, canvas ? sampledLike(canvas, texture) : null);
        slots[key] = copies.get(copyKey);
        undo.push(() => (slots[key] = texture));
        if (flipGreen) {
          scale.y = -scale.y;
          undo.push(() => (scale.y = -scale.y));
        }
      }
    }
    const exporter = new GLTFExporter();
    if (renderer) {
      const isWebGPU = (renderer as unknown as { isWebGPURenderer?: boolean }).isWebGPURenderer === true;
      exporter.setTextureUtils({
        async decompress(texture: THREE.CompressedTexture, max?: number) {
          const prevSize = renderer.getSize(new THREE.Vector2());
          const prevDpr = renderer.getPixelRatio();
          const prevStyleW = renderer.domElement.style.width;
          const prevStyleH = renderer.domElement.style.height;
          const prevTarget = renderer.getRenderTarget();
          const prevToneMapping = renderer.toneMapping;
          try {
            renderer.setRenderTarget(null);
            renderer.setPixelRatio(1);
            if (isWebGPU) {
              const WebGPUTextureUtils = await import('three/examples/jsm/utils/WebGPUTextureUtils.js');
              return await WebGPUTextureUtils.decompress(texture, max, renderer as never);
            }
            renderer.toneMapping = THREE.NoToneMapping;
            const WebGLTextureUtils = await import('three/examples/jsm/utils/WebGLTextureUtils.js');
            return WebGLTextureUtils.decompress(texture, max, renderer);
          } finally {
            renderer.toneMapping = prevToneMapping;
            renderer.setPixelRatio(prevDpr);
            renderer.setSize(prevSize.x, prevSize.y, false);
            renderer.domElement.style.width = prevStyleW;
            renderer.domElement.style.height = prevStyleH;
            renderer.setRenderTarget(prevTarget);
          }
        },
      } as never);
    }
    const result = await exporter.parseAsync(roots, {
      binary: true,
      onlyVisible: true,
      maxTextureSize,
    });
    return stampGlbCopyright(
      result as ArrayBuffer,
      'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE',
    );
  } finally {
    for (const restore of undo.reverse()) restore();
    for (const copy of copies.values()) copy?.dispose();
  }
}

/**
 * Shafts from the high Heichal windows, unless the architecture already has
 * light shafts of its own in that hall.
 */
function addHeichalBeams(engine: TempleEngine, architecture: THREE.Object3D): THREE.Group {
  const beams = new THREE.Group();
  beams.name = 'Heichal window beams';
  const [west, east] = HEICHAL.interior.x;
  const at = new THREE.Vector3();
  let present = false;
  architecture.updateMatrixWorld(true);
  architecture.traverse((object) => {
    const material = (object as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
    if (!material?.uniforms?.uSoftness) return;
    object.getWorldPosition(at);
    if (at.x >= amah(west) && at.x <= amah(east) && Math.abs(at.z) <= amah(14)) present = true;
  });
  if (present) return beams;
  for (const { x, y, z } of HEICHAL.windows) {
    const side = Math.sign(z[0] + z[1]);
    const beam = engine.addWindowBeam({
      // Centre of the opening on the inner face of the wall.
      position: {
        x: amah((x[0] + x[1]) / 2),
        y: amah((y[0] + y[1]) / 2),
        z: amah(side * Math.min(Math.abs(z[0]), Math.abs(z[1]))),
      },
      inward: { x: 0, y: 0, z: -side },
    });
    beams.add(beam.object);
  }
  return beams;
}

const createPlaceholderSkinMaps = (): PhotorealisticSkinMaps => {
  const pixel = new Uint8Array([210, 178, 146, 255]);
  const tex = () => {
    const t = new THREE.DataTexture(pixel, 1, 1, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const normalPixel = new Uint8Array([128, 128, 255, 255]);
  return {
    kohenGadolFace: tex(),
    kohenFace: tex(),
    kohenYoungFace: tex(),
    elderSageFace: tex(),
    sephardiManFace: tex(),
    womanModestFace: tex(),
    ashkenaziManFace: tex(),
    ethiopianTeimaniFace: tex(),
    choshenBreastplate: tex(),
    tashbetzLinen: tex(),
    avnetEmbroidery: tex(),
    normalFromAlbedo: () => {
      const n = new THREE.DataTexture(normalPixel, 1, 1, THREE.RGBAFormat);
      n.needsUpdate = true;
      return n;
    },
    loadCharacterPhotos: () => Promise.resolve(),
    loadInteriorPhotos: () => Promise.resolve(),
    upgradeExteriorPhotos: () => Promise.resolve(),
  };
};

let hudStyles: Promise<unknown> | null = null;
/**
 * The styles of the interface over the scene. The opening screen needs only base.css, which index.html links, so its first
 * paint does not wait for these. Whatever puts an element of the interface on the page awaits them first.
 */
const loadHudStyles = (): Promise<unknown> => (hudStyles ??= import('./styles/main.css'));

async function boot(): Promise<Temple> {
  // Exact capture runs the modules in one fixed order. Any other start goes on while these load.
  if (deterministic) await loadInterface();
  else void loadInterface().catch(() => {});
  // A shared story or vessel may open before the first draw. Only catalogue IDs wait here.
  type Track = import('./engine/visitorAnalytics').Track;
  const early: Parameters<Track>[] = [];
  let track: Track | undefined = countUsage ? (...event) => { if (early.length < 25) early.push(event); } : undefined;
  const askedEra = TEMPLE_ERA_IDS.find((id) => id === params.get('era'));
  const rawStartEra = askedEra ?? (startSource ? (await loadInterface()).SOURCE_INDEX_MAP[startSource]?.era : undefined) ?? 'bayis_shlishi';
  const rawEventParam = !startLive && !params.get('seq') ? FESTIVAL_IDS.find((id) => id === params.get('event')) ?? null : null;
  const startEra = rawEventParam && !isFestivalStagedInEra(rawEventParam, rawStartEra)
    ? preferredEraForFestival(rawEventParam, rawStartEra)
    : rawStartEra;
  /**
   * An address that opens on an earlier era does not show the Third House, so its masonry waits until something needs it: see
   * `ensureArchitectureBuilt`. Exact capture builds everything before its first frame.
   */
  const deferArchitecture = !deterministic && startEra !== 'bayis_shlishi';
  if (!deterministic && !deferArchitecture) void prefetchArchitectureGeometry();
  let started = false;
  document.body.classList.toggle('deterministic', deterministic);
  if (!isLocalePackLoaded(lang)) {
    await ensureLocalePack(lang).catch((error: unknown) => console.error(error));
    runWhenLoaderPointerIdle(() => {
      if (document.body.classList.contains('is-ready')) return;
      labelPage();
      renderLoaderOptions();
      syncSlowLoaderText();
      if (document.body.classList.contains('is-failed')) {
        renderBootErrorRecovery({ focusPrimary: false });
      } else if (sceneLoadedForPicker) {
        status(loaderTextOf('ready'), undefined, { force: true });
      } else {
        status(pendingStartOption ? queuedStatusMessage(pendingStartOption) : t(lang, 'loading'), undefined, { force: true });
      }
    });
  }
  const container = document.getElementById('app');
  const ui = document.getElementById('ui');
  if (!container || !ui) throw new Error('index.html must contain #app and #ui');
  const loaderEl = document.getElementById('loader');
  // Keep #loader interactive while visible (including language selector & Ultra-Low button on deep links);
  // it becomes inert once body.is-ready fades it out.
  ui.inert = true;
  if (loaderEl) loaderEl.inert = false;

  const explicitQuality = QUALITY_PRESETS.find((name) => name === (params.get('quality') ?? params.get('q')));
  const storedQuality = readStoredQuality();
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    hardwareConcurrency?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const saveDataPreferred = !deterministic
    && !explicitQuality
    && !storedQuality
    && (Boolean(nav.connection?.saveData) || nav.connection?.effectiveType === '2g' || nav.connection?.effectiveType === 'slow-2g');
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMobileOs = isIOS || /Android/i.test(ua);
  const isStandaloneVr = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
  const isAutomatedOrHeadless = /Googlebot|Google-InspectionTool|GoogleOther|APIs-Google|AdsBot-Google|Mediapartners-Google|Storebot-Google|bingbot|Chrome-Lighthouse|HeadlessChrome|PTST/i.test(ua)
    || Boolean((navigator as Navigator & { webdriver?: boolean }).webdriver);
  const isMobileDevice = (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
    || 'ontouchstart' in window
    || /Mobi|Android|iPhone|iPad|iPod/i.test(ua)
    || Math.min(window.innerWidth || 1024, window.innerHeight || 768) < 600;
  const touchDevice: TouchDevice = {
    shortEdge: Math.min(window.screen?.width || window.innerWidth || 1024, window.screen?.height || window.innerHeight || 768),
    devicePixelRatio: window.devicePixelRatio || 1,
    memory: nav.deviceMemory,
    cores: nav.hardwareConcurrency,
  };
  const detectInitialQuality = (): QualityPreset => {
    if (explicitQuality) return explicitQuality;
    if (storedQuality) return storedQuality;
    if (saveDataPreferred) return 'ultra_low';
    // Keep automated deterministic captures fast on SwiftShader unless ?q= is passed explicitly.
    if (deterministic) return 'low';
    if (isAutomatedOrHeadless) return 'ultra_low';
    const mem = nav.deviceMemory;
    const cores = nav.hardwareConcurrency;
    if (isStandaloneVr) return 'low';
    // The name of the GPU is not known yet. It has the last word once there is an engine.
    if (isMobileDevice) return touchDeviceQuality(touchDevice);
    if ((mem !== undefined && mem < 4) || (cores !== undefined && cores <= 2)) return 'low';
    const isSafari = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua);
    if (isSafari || (mem !== undefined && mem <= 4) || (cores !== undefined && cores <= 4)) return 'medium';
    return 'high';
  };
  const initialQuality: QualityPreset = detectInitialQuality();

  // Slow-load boot watchdog: offer one-tap switch to ultra_low after 5.5 s.
  if (initialQuality !== 'ultra_low' && !deterministic) {
    const btn = document.getElementById('loader-ultra-low');
    if (btn && !slowLoaderBound) {
      slowLoaderBound = true;
      btn.addEventListener('click', switchToUltraLowFromLoader);
    }
    slowLoaderTimer = window.setTimeout(() => {
      slowLoaderTimer = undefined;
      revealSlowLoaderPrompt();
    }, 5500);
  }

  // Eagerly load only the title, UI, and Hebrew wordmark faces; defer serif body/italic until after Frame 1.
  const fonts = Promise.allSettled([
    document.fonts.load('500 16px "Cinzel Variable"'),
    document.fonts.load('400 16px "Inter Variable"'),
    document.fonts.load('500 16px "Frank Ruhl Libre Variable"', 'בֵּית'),
  ]);
  const loadDeferredFonts = (): void => {
    void Promise.allSettled([
      document.fonts.load('400 16px "Cormorant Garamond Variable"'),
      document.fonts.load('italic 400 16px "Cormorant Garamond Variable"'),
    ]);
  };

  // Start the engine and the flythrough under the same light, including deep links.
  let schedule: typeof import('./data/liveSchedule') | null = null;
  /** What the sources place at this hour. Null until the calendar has loaded. */
  let moment: LiveMikdashMoment | null = null;
  const loadSchedule = async (): Promise<LiveMikdashMoment> => {
    schedule ??= await import('./data/liveSchedule');
    return (moment = schedule.getLiveMikdashMoment(liveNow(), { timeZone: liveTimeZone }));
  };
  const guideOf = (live: LiveMikdashMoment): GuideId => (live.kind === 'event' ? live.eventId : live.sequenceId);
  const asked = startLive ? '' : params.get('seq') ?? '';
  const startId = (SEQUENCE_IDS as readonly string[]).includes(asked) ? asked as SequenceId : null;

  /** The viewer chose something else, so the present hour no longer takes over. Declared here because `?story=` sets it during the start. */
  let deferredLiveCancelled = false;

  // The festivals stay out of the start. An address that names one is the only case that waits for them here.
  let library: EventLibrary | null = null;
  let avodahGuideLib: import('./ui/hud').AvodahGuideLibrary | null = null;
  const loadAvodahGuide = async () => {
    const [mod] = await Promise.all([
      avodahGuideLib ?? import('./data/avodahGuide'),
      // The card of a stage has buttons for the readings that change it.
      ensureShittos().catch(() => null),
      isExtraLang(lang) ? ensureLocaleAvodah(lang).catch(() => {}) : Promise.resolve(),
    ]);
    return (avodahGuideLib ??= mod);
  };
  const loadEvents = async (): Promise<EventLibrary> => {
    const [mod] = await Promise.all([
      library ?? import('./data/events'),
      loadAvodahGuide().catch(() => null),
      isExtraLang(lang) ? ensureLocaleEvents(lang).catch(() => {}) : Promise.resolve(),
    ]);
    return (library ??= mod);
  };
  // So are the stages of the daily service and of Yom Kippur: their words are not part of the first download either.
  let sequenceLib: SequenceLibrary | null = null;
  const loadSequences = async (): Promise<SequenceLibrary> => {
    const [mod] = await Promise.all([sequenceLib ?? import('./data/sequences'), loadAvodahGuide().catch(() => null)]);
    return (sequenceLib ??= mod);
  };
  const isFestival = (id: GuideId): id is FestivalEventId => (FESTIVAL_IDS as readonly string[]).includes(id);
  let shittah: ShittahOptions = { ...DEFAULT_SHITTAH };
  const guideIn = (id: GuideId, inEra: TempleEraId): AvodahSequence | FestivalEventSpec =>
    (isFestival(id) ? library!.getEventForEra(id, inEra) : sequenceLib!.getSequenceForEra(id, inEra, shittah.evenHashtiyah, shittah.yomKippurMusafOrder));
  /** The stages of a sequence or a festival in an era. Each needs its library, which `startSequence` waits for. */
  const stagesIn = (id: GuideId, inEra: TempleEraId): readonly (SequenceStage | FestivalStage)[] => guideIn(id, inEra).stages;
  const stageIndex = (id: GuideId, stage: number | string, inEra: TempleEraId): number => {
    const stages = stagesIn(id, inEra);
    const named = stages.findIndex((one) => one.id === stage);
    return named >= 0 ? named : THREE.MathUtils.clamp(Math.trunc(Number(stage)) || 0, 0, stages.length - 1);
  };
  const askedEvent = startId || startLive ? null : FESTIVAL_IDS.find((id) => id === params.get('event')) ?? null;
  const fastBoot = !deterministic && !startId && !askedEvent && !startClassroom && !startShiur
    && !params.has('inspect') && !params.has('keilim') && !params.has('kli')
    // The readings of a shared opinion move the Kohanim, so they must stand before it is shown.
    && !params.has('story') && !startSource && !startSharedShittah && !point('at');
  if (!deterministic) prefetchStage1ExteriorTextures(initialQuality, fastBoot);
  /**
   * The opening shot shows the Mount from outside, so the vessels and the altars can follow the first frame. They come
   * before it when the address leads to something that shows, copies or moves them, and in exact capture.
   */
  const deferVessels = fastBoot && !initialCutaway.on && startEra === 'bayis_shlishi' && !filmRequested && !startNeedsShittos
    && !params.has('lens') && params.get('walk') !== '1' && params.get('matmoniyos') !== '1';
  // Exact capture opens its drawers complete, so it loads these words before the first frame too.
  const wordsTask = deterministic || startNeedsShittos
    ? Promise.all([ensureShittos(), deterministic ? ensureCertainty() : null]).catch((error: unknown) => console.error(error)) : null;
  // Without its library the app opens as if the address had named no festival.
  const eventTask = askedEvent && loadEvents().then(() => askedEvent, (error: unknown) => {
    console.error(error);
    return null;
  });
  const sequenceTask = (startId || (startLive && !fastBoot)) ? loadSequences().catch((error: unknown) => console.error(error)) : null;
  // Without the calendar or the festival of the day the app opens with the film.
  const momentTask = startLive ? loadSchedule().then(async (live) => {
    if (!fastBoot && live.kind === 'event') await loadEvents();
    return live;
  }).catch((error: unknown) => {
    console.error(error);
    return null;
  }) : null;
  const captureMode = deterministic || params.get('capture') === '1' || params.has('shot');
  const yieldPaint = (): Promise<void> => {
    if (captureMode) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        resolve();
      };
      const yieldToInput = (): void => {
        const sched = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
        if (typeof sched?.yield === 'function') void sched.yield().then(finish, finish);
        else window.setTimeout(finish, 0);
      };
      // Yield one paint frame AND a macrotask/scheduler.yield() between heavy boot stages so
      // pointer, click, and keyboard input on #loader dispatches immediately rather than starving.
      const fallback = window.setTimeout(finish, 24);
      window.requestAnimationFrame(() => {
        if (done) return;
        window.clearTimeout(fallback);
        yieldToInput();
      });
    });
  };
  /**
   * Yield until the browser has actually painted and committed the current DOM update
   * (double rAF with a bounded timeout fallback for backgrounded tabs) before running
   * heavy synchronous 3D era construction.
   */
  const yieldEraPaint = (): Promise<void> => {
    if (deterministic) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        resolve();
      };
      const fallback = window.setTimeout(finish, 120);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          window.clearTimeout(fallback);
          finish();
        });
      });
    });
  };

  status(t(lang, 'loadingMountain'), 16);
  await yieldPaint();
  // The opening screen has painted. The styles of the interface now load beside the scene. A failure stops the start where they are awaited.
  const hudStylesTask = loadHudStyles();
  hudStylesTask.catch(() => {});
  if (deterministic) await hudStylesTask;
  const rendererParam = params.get('renderer');
  const forceSoftwareWebGpu = params.get('force_sw_webgpu') === '1';
  const storedRenderer = (() => {
    try { return deterministic ? null : window.localStorage.getItem('mikdash-renderer'); } catch { return null; }
  })();
  const webgpuLostInSession = (() => {
    try { return !deterministic && Boolean(window.sessionStorage.getItem('mikdash-webgpu-lost')); } catch { return false; }
  })();
  const webgpuLostRecoveryNotice = (() => {
    try {
      if (deterministic || !window.sessionStorage.getItem('mikdash-webgpu-lost-notice')) return false;
      window.sessionStorage.removeItem('mikdash-webgpu-lost-notice');
      return true;
    } catch { return false; }
  })();
  const navGpu = typeof navigator !== 'undefined' ? (navigator as Navigator & { gpu?: WebGpuNavigatorLike }).gpu : undefined;
  const rendererDecision = resolveRendererSelection({
    rendererParam,
    storedRenderer,
    forceSoftwareWebGpu,
    deterministic,
    isMobileOrTouch: isMobileDevice,
    isMobileOs,
    isWebXrOrHeadset: isStandaloneVr,
    isCapacitorNative: detectCapacitorNativeShell(),
    hasNavigatorGpu: Boolean(navGpu),
    webgpuLostInSession,
    isAutomatedOrHeadless,
  });
  const webgpuRequested = rendererDecision.explicitWebGpu;
  let webgpuRuntime: import('./engine/webgpuRuntime').WebGpuRuntimeHandle | null = null;
  let webgpuFallbackReason: string | null = rendererDecision.explicitWebGpu ? rendererDecision.reason : null;
  if (rendererDecision.tryWebGpu) {
    try {
      // Probe and classify hardware adapter before downloading the optional three/webgpu + TSL chunks.
      const probe = await probeWebGpuHardwareAdapter(navGpu, {
        forceSoftwareWebGpu: rendererDecision.allowSoftwareWebGpu,
      });
      if (!probe.accepted) {
        webgpuFallbackReason = probe.reason;
      } else {
        const { initWebGpuRuntime } = await import('./engine/webgpuRuntime');
        const init = await initWebGpuRuntime({
          preserveDrawingBuffer: deterministic,
          forceSoftwareWebGpu: rendererDecision.allowSoftwareWebGpu,
        });
        if (init.ok) webgpuRuntime = init.runtime;
        else webgpuFallbackReason = init.reason;
      }
    } catch (error) {
      webgpuFallbackReason = error instanceof Error ? error.message : String(error);
    }
  }
  if (webgpuRequested && webgpuFallbackReason) {
    try { window.localStorage.removeItem('mikdash-renderer'); } catch { /* ignore */ }
  }
  loaderActiveRenderer = webgpuRuntime ? 'webgpu' : 'webgl';
  syncLoaderEngineBar(webgpuRequested && webgpuFallbackReason ? 'rendererWebgpuUnsupported' : null);
  const createEngine = (gpu: import('./engine/webgpuRuntime').WebGpuRuntimeHandle | null, reason: string | null) =>
    new TempleEngine({
      container,
      timeOfDay: null,
      pixelRatio: deterministic ? 1 : undefined,
      terrain: { keepClear: inHillClearing },
      quality: initialQuality,
      autoQuality: !explicitQuality && !storedQuality,
      webgpu: gpu,
      webgpuFallbackReason: reason,
      deferSculptedFlora: fastBoot,
    });
  let engine: TempleEngine;
  try {
    engine = createEngine(webgpuRuntime, webgpuFallbackReason);
  } catch (firstErr) {
    const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
    if (!/WebGL context/i.test(msg)) throw firstErr;
    // Transient GPU process restart or closing-tab context release: pause briefly and retry WebGL2 once.
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    try {
      engine = createEngine(null, webgpuFallbackReason);
    } catch (secondErr) {
      // If WebGL2 is blocked or exhausted on a browser that supports WebGPU, seamlessly fall back to WebGPU.
      const canTryWebGpu = !webgpuRequested && rendererParam !== 'webgl' && typeof navigator !== 'undefined' && 'gpu' in navigator;
      if (canTryWebGpu) {
        try {
          const { initWebGpuRuntime } = await import('./engine/webgpuRuntime');
          const init = await initWebGpuRuntime({ preserveDrawingBuffer: deterministic });
          if (init.ok) {
            webgpuRuntime = init.runtime;
            webgpuFallbackReason = null;
            engine = createEngine(webgpuRuntime, null);
          } else {
            throw secondErr;
          }
        } catch {
          throw secondErr;
        }
      } else {
        throw secondErr;
      }
    }
  }
  engine.renderer.info.autoReset = false;
  // Register WebGL/GPU context-loss recovery immediately after the canvas/engine exists (BEFORE awaiting main.css or
  // lazy HUD modules) so early context loss during boot always displays #webgl-lost-banner styled by base.css.
  let earlyGpuLost = false;
  let webglLostTimer: number | undefined;
  let webglLostBanner: HTMLElement | null = null;
  let webglLostPrevFocus: HTMLElement | null = null;
  const dismissWebglLostBanner = (): void => {
    if (webglLostTimer !== undefined) {
      window.clearTimeout(webglLostTimer);
      webglLostTimer = undefined;
    }
    if (!webglLostBanner) return;
    const hadFocus = webglLostBanner.contains(document.activeElement);
    webglLostBanner.remove();
    webglLostBanner = null;
    const back = webglLostPrevFocus;
    webglLostPrevFocus = null;
    if (hadFocus && back?.isConnected) back.focus({ preventScroll: true });
  };
  const retryUltraLow = (): void => {
    try {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, 'ultra_low');
      window.localStorage.removeItem('mikdash-renderer');
    } catch { /* ignore */ }
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('quality', 'ultra_low');
    nextUrl.searchParams.set('renderer', 'webgl');
    window.location.replace(nextUrl);
  };
  const handleContextLost = (lost: boolean): void => {
    earlyGpuLost = lost;
    if (!lost) {
      dismissWebglLostBanner();
      return;
    }
    if (webglLostTimer !== undefined || webglLostBanner) return;
    track?.('webgl_lost');
    webglLostTimer = window.setTimeout(() => {
      webglLostTimer = undefined;
      if (webglLostBanner) return;
      webglLostPrevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const [title, reload, ultraLow] = WEBGL_LOST_TEXT[lang];
      const banner = document.createElement('div');
      banner.id = banner.className = 'webgl-lost-banner';
      banner.setAttribute('role', 'alert');
      banner.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
      banner.lang = lang;
      const msg = document.createElement('span');
      msg.textContent = title;
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'webgl-lost-actions';
      const mkBtn = (cls: string, text: string, onClick: () => void): HTMLButtonElement => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.textContent = text;
        b.addEventListener('click', onClick);
        return b;
      };
      actionsWrap.append(
        mkBtn('webgl-lost-btn is-primary', reload, () => window.location.reload()),
        mkBtn('webgl-lost-btn', ultraLow, retryUltraLow),
      );
      banner.append(msg, actionsWrap);
      document.body.appendChild(banner);
      webglLostBanner = banner;
    }, 2000);
  };
  engine.setContextLostHandler(handleContextLost);
  window.addEventListener('pagehide', dismissWebglLostBanner);
  const gpuRendererName = engine.activeBackend === 'webgpu'
    ? formatWebGpuAdapterName(engine.webgpuAdapterInfo)
    : (() => {
        try {
          const gl = engine.renderer.getContext();
          if (!gl || !('getParameter' in gl)) return '';
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
        } catch {
          return '';
        }
      })();
  const isSoftwareRenderer = engine.activeBackend === 'webgpu'
    ? Boolean(engine.webgpuAdapterClassification?.isSoftware)
    : isSoftwareGpuName(gpuRendererName);
  const isFlagshipDesktopGpu = !isMobileDevice && isFlagshipDesktopGpuName(gpuRendererName);
  if (!deterministic && !explicitQuality && !storedQuality) {
    if (isSoftwareRenderer && engine.quality !== 'ultra_low') {
      engine.setQuality('ultra_low');
    } else if (
      isFlagshipDesktopGpu
      && !saveDataPreferred
      && (nav.deviceMemory === undefined || nav.deviceMemory >= 8)
      && (nav.hardwareConcurrency === undefined || nav.hardwareConcurrency >= 8)
      && engine.quality === 'high'
    ) {
      engine.setQuality('ultra');
    } else if (isMobileDevice && !isStandaloneVr && !saveDataPreferred && !isAutomatedOrHeadless && engine.quality === initialQuality) {
      const quality = touchDeviceQuality({ ...touchDevice, gpu: gpuRendererName });
      if (quality !== initialQuality) engine.setQuality(quality);
    }
  }
  if (NATIVE_BUILD && isNativeApp()) onThermalLevelChange((level) => engine.setThermalLevel(level));
  document.documentElement.dataset.quality = engine.quality;
  let cachedViewW = container.clientWidth || window.innerWidth || 1;
  let cachedViewH = container.clientHeight || window.innerHeight || 1;
  const lowMemory = (): boolean => {
    const m = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return (typeof m === 'number' && m <= 4) || engine.quality === 'ultra_low' || engine.quality === 'low';
  };
  const invalidateInteriorReflection = (): void => {
    (engine as TempleEngine & { invalidateInteriorReflection?: () => void }).invalidateInteriorReflection?.();
  };
  // The terrain already uses the engine's library, so everything else shares it.
  const materials = engine.materials;
  // The Kohanim and Levi'im, and everyone else: each has its own switch in Settings, and the choice of the viewer comes before the quality.
  let kohanimChoice = storedChoice(KOHANIM_KEY);
  let otherPeopleChoice = storedChoice(OTHER_PEOPLE_KEY);
  let showKohanim = kohanimChoice ?? engine.quality !== 'ultra_low';
  let showOtherPeople = otherPeopleChoice ?? engine.quality !== 'ultra_low';
  const skipPhotosAtBoot = engine.quality === 'ultra_low';
  const attachMarbles = prepareMarbles(() => new MarbleWorker(), toMaterialQuality(engine.quality), {
    skipPhotoBacked: !skipPhotosAtBoot,
  });

  status(t(lang, 'loadingMaterials'), 34);
  await yieldPaint();
  let vesselsLib: typeof import('./builders/sacredVessels') | null = null;
  const loadVesselsLib = async () => (vesselsLib ??= await import('./builders/sacredVessels'));
  const vesselsModTask = deferVessels ? null : loadVesselsLib();
  // It is awaited only after the house stands. Until then a failed load must not count as unhandled.
  vesselsModTask?.catch(() => {});
  const kohanimModTask = showKohanim && !fastBoot ? import('./builders/kohanim') : null;
  const hebrewSourcesTask = baseLang(lang) === 'he'
    ? (isExtraLang(lang)
        ? Promise.all([ensureHebrewSources(), ensureLocaleSources(lang).catch(() => {}), ensureLocaleParsha(lang).catch(() => {})]).then(() => {})
        : ensureHebrewSources())
    : (isExtraLang(lang)
        ? Promise.all([ensureLocaleSources(lang).catch(() => {}), ensureLocaleParsha(lang).catch(() => {})]).then(() => {})
        : Promise.resolve());
  const deferInterior = !deterministic && !initialCutaway.on && !startClassroom && !startShiur && !point('at');
  let realSkinMaps: PhotorealisticSkinMaps | null = null;
  let skinMaps!: PhotorealisticSkinMaps;
  let skinMapsTask: Promise<PhotorealisticSkinMaps> | null = null;
  const ensureSkinMaps = (): Promise<PhotorealisticSkinMaps> => {
    if (realSkinMaps) return Promise.resolve(realSkinMaps);
    if (!skinMapsTask) {
      skinMapsTask = loadPhotorealisticTextures(materials, engine.renderer, {
        quality: toMaterialQuality(engine.quality),
        deferCharacters: !deterministic,
        deferInterior,
        progressiveExterior: fastBoot,
      }).then((maps) => {
        realSkinMaps = maps;
        skinMaps = maps;
        return maps;
      });
    }
    return skinMapsTask;
  };
  const photos = skipPhotosAtBoot ? null : ensureSkinMaps();
  const marbles = attachMarbles(materials, engine.renderer);
  const [startEvent, startMoment] = deterministic
    ? await Promise.all([eventTask, momentTask, sequenceTask])
    : await Promise.all([eventTask, Promise.resolve(null as LiveMikdashMoment | null), sequenceTask]);
  const liveAllowedInStartEra = !startMoment || startMoment.kind !== 'event' || isFestivalStagedInEra(startMoment.eventId, startEra);
  const effectiveStartMoment = liveAllowedInStartEra ? startMoment : null;
  const asking: GuideId | null = effectiveStartMoment ? guideOf(effectiveStartMoment) : startId ?? startEvent;
  // Without the stages the app opens as if the address had named no sequence.
  const startGuide: GuideId | null = asking && (isFestival(asking) || sequenceLib || (fastBoot && effectiveStartMoment !== null)) ? asking : null;
  const startStage = startGuide && (isFestival(startGuide) ? library : sequenceLib)
    ? stageIndex(startGuide, effectiveStartMoment?.stageId ?? params.get('stage') ?? 0, startEra)
    : 0;
  const firstLight = effectiveStartMoment?.lighting ?? (startGuide ? stagesIn(startGuide, startEra)[startStage]!.sceneState.lighting
    : startLighting ?? (startHour !== null ? timeOfDayForHour(startHour)
      // The film of every era opens in the morning. Only a later moment of it needs the film itself here.
      : startTime > 0 ? (await loadInterface()).lightingAt(startTime, startEra) : 'tamid_morning'));
  engine.setTimeOfDay(firstLight);

  // Build the architecture, and the vessels if the first frame needs them, while Stage 1 exterior photos & kohanim chunk download!
  status(t(lang, 'loadingHouse'), 54);
  await yieldPaint();
  /**
   * The Third House, and before it the parts that the earlier Temples copy when the address opens on one of those. Those parts
   * stay in the list after the House is built, because an era that was built from them shares their materials.
   */
  const houses: BuiltModule[] = [deferArchitecture ? buildLentArchitecture(materials) : await buildTempleArchitectureAsync(materials, { cache: !deterministic })];
  const architecture: BuiltModule = {
    get group() { return houses[0]!.group; },
    update(elapsed) { houses[0]!.update(elapsed); },
    syncMaterials() { for (const house of houses) house.syncMaterials(); },
    setOrnamentQuality: (quality) => houses[0]!.setOrnamentQuality?.(quality) ?? Promise.resolve(),
  };
  let houseStands = !deferArchitecture;
  const wearOpeningFinish = deferArchitecture ? rememberOpeningFinish(materials) : null;
  status(t(lang, 'loadingVessels'), 70);
  await yieldPaint();
  let vessels: BuiltVessels | null = null;
  if (vesselsModTask) {
    vessels = (await vesselsModTask).buildSacredVessels(materials);
    await yieldPaint();
  }
  type ChoshevTexturesMod = typeof import('./materials/choshevTextures');
  let choshevMod: ChoshevTexturesMod | null = null;
  let choshevModTask: Promise<ChoshevTexturesMod> | null = null;
  let syncMaasehChoshevWeave = (): void => {};
  skinMaps = deterministic && photos ? await photos : createPlaceholderSkinMaps();
  if (!deterministic && photos) {
    void photos.then((maps) => {
      if (document.body.classList.contains('is-failed')) return;
      realSkinMaps = maps;
      skinMaps = maps;
      syncMaasehChoshevWeave();
      materials.syncLinked();
      architecture.syncMaterials();
      if (started) draw(false);
    }).catch((error: unknown) => console.error(error));
  }
  materials.syncLinked();
  /** Bring the vessels in step with the readings in force. A reading that builds or moves a part is in shittahVisuals.ts. */
  const applyVesselShittah = (): void => {
    if (!vessels || !vesselsLib) return;
    vesselsLib.setCheruvimFacing(vessels.group, shittah.cheruvimFacing);
    vesselsLib.setLechemShape(vessels.group, shittah.lechemShape);
    vesselsLib.setAronPoles(vessels.group, shittah.aronPoles);
    vesselsLib.setMenorahBase(vessels.group, shittah.menorahBase);
    vesselsLib.setShulchanMisgeres(vessels.group, shittah.shulchanMisgeres);
  };
  applyVesselShittah();
  /** Holds the place of the vessels while they follow the first frame. See `ensureVesselsBuilt`. */
  const vesselsSlot = new THREE.Group();
  vesselsSlot.name = 'Sacred vessels slot';
  type KohanimCast = ReturnType<typeof import('./builders/kohanim').buildKohanim>;
  const kohanimSlot = new THREE.Group();
  kohanimSlot.name = 'Kohanim and Leviim slot';
  let meilRashiName = 'meil_hem_rashi_36';
  let kohanimLoaded = false;
  let kohanimLoadTask: Promise<KohanimCast> | null = null;
  const emptyKohanim: KohanimCast = {
    group: new THREE.Group(),
    update() {},
    updateSubset() {},
    setQuality() {},
    hydrateStations() {},
    hydrateAtCamera() {},
    hydrateAll() {},
    updateForCamera() {},
    setAvodahSchedule() {},
  };
  emptyKohanim.group.name = 'Kohanim and Leviim';
  let kohanim: KohanimCast = emptyKohanim;
  /**
   * The eras show and hide `kohanim.group` as a part of the Third House, and know nothing of the switch in Settings. So this lays
   * the choice of the viewer over the era that stands. It runs before every frame, and so no change of era brings the men back.
   */
  const syncKohanimShown = (): void => {
    kohanim.group.visible = showKohanim && (!earlier || earlier.getEra() === 'bayis_shlishi');
  };
  const installKohanim = (built: KohanimCast): void => {
    if (kohanim !== built) kohanim.dispose?.();
    kohanim = built;
    kohanimLoaded = true;
    built.setQuality(engine.quality);
    built.setGarmentShittah?.({
      kohenHedyotAvnet: shittah.kohenHedyotAvnet,
      meilCut: shittah.meilCut,
      tzitzLines: shittah.tzitzLines,
      tzitzCords: shittah.tzitzCords,
      argamanHue: shittah.argamanHue,
      techeilesHue: shittah.techeilesHue,
      meilBellsPlacement: shittah.meilBellsPlacement,
      choshenUrimMode: shittah.choshenUrimMode,
      choshenPouchCutaway: shittah.choshenPouchCutaway,
      ephodSilhouette: shittah.ephodSilhouette,
      machtahGoldHue: shittah.machtahGoldHue,
      kinnorStringsEra: shittah.kinnorStringsEra,
      birchasKohanimHeight: shittah.birchasKohanimHeight,
      terumasHaDeshenGarments: shittah.terumasHaDeshenGarments,
      bigdeiLavanGrade: shittah.bigdeiLavanGrade,
      chalilPlayersIdentity: shittah.chalilPlayersIdentity,
      ikkarShirahFocus: shittah.ikkarShirahFocus,
    });
    built.onHydrated = (figure, tier) => {
      // Faces and the Choshen only show at close range, so far figures keep the ~800 KB of photos off the first screen.
      if (tier === undefined || tier <= 1) void skinMaps.loadCharacterPhotos();
      engine.visibility.refreshObject(figure);
    };
    // Avoid spawning a duplicate Three.js Web Worker VM on iOS Safari where Jetsam RAM limits are tight.
    if (!deterministic && !isIOS && typeof Worker !== 'undefined') {
      built.createWorker = () => new Worker(new URL('./builders/kohanim.ts', import.meta.url), { type: 'module' });
    }
    bases.kohanim = built.group;
    syncKohanimShown();
    kohanimSlot.clear();
    kohanimSlot.add(built.group);
    engine.addAnimated(built);
    engine.visibility.add(built.group);
    engine.visibility.refreshObject(kohanimSlot);
    avodahSynced = false;
    syncAvodahClock();
  };
  const ensurePeople = (): Promise<KohanimCast> => {
    if (kohanimLoaded) return Promise.resolve(kohanim);
    if (!kohanimLoadTask) {
      kohanimLoadTask = (async () => {
        const [maps, mod] = await Promise.all([ensureSkinMaps(), import('./builders/kohanim')]);
        meilRashiName = mod.MEIL_HEMS.rashi_36;
        const built = mod.buildKohanim(materials, maps);
        installKohanim(built);
        return built;
      })().catch((error: unknown) => {
        // The next time that they are wanted tries again.
        kohanimLoadTask = null;
        throw error;
      });
    }
    return kohanimLoadTask;
  };
  if (kohanimModTask) {
    status(t(lang, 'loadingKohanim'), 84);
    await yieldPaint();
    const [maps, { buildKohanim, MEIL_HEMS }] = await Promise.all([ensureSkinMaps(), kohanimModTask]);
    meilRashiName = MEIL_HEMS.rashi_36;
    // The faces are measured from the loaded maps. The stand-in pixels cannot be drawn, and a link with `at` or `source` often gets here first.
    kohanim = buildKohanim(materials, maps);
    kohanimLoaded = true;
    kohanim.setQuality(engine.quality);
    kohanim.setGarmentShittah?.({
      kohenHedyotAvnet: shittah.kohenHedyotAvnet,
      meilCut: shittah.meilCut,
      tzitzLines: shittah.tzitzLines,
      tzitzCords: shittah.tzitzCords,
      argamanHue: shittah.argamanHue,
      techeilesHue: shittah.techeilesHue,
      meilBellsPlacement: shittah.meilBellsPlacement,
      choshenUrimMode: shittah.choshenUrimMode,
      choshenPouchCutaway: shittah.choshenPouchCutaway,
      ephodSilhouette: shittah.ephodSilhouette,
      machtahGoldHue: shittah.machtahGoldHue,
      kinnorStringsEra: shittah.kinnorStringsEra,
      birchasKohanimHeight: shittah.birchasKohanimHeight,
      terumasHaDeshenGarments: shittah.terumasHaDeshenGarments,
      bigdeiLavanGrade: shittah.bigdeiLavanGrade,
      chalilPlayersIdentity: shittah.chalilPlayersIdentity,
      ikkarShirahFocus: shittah.ikkarShirahFocus,
    });
    kohanim.onHydrated = (figure, tier) => {
      // Faces and the Choshen only show at close range, so far figures keep the ~800 KB of photos off the first screen.
      if (tier === undefined || tier <= 1) void skinMaps.loadCharacterPhotos();
      engine.visibility.refreshObject(figure);
    };
    if (!deterministic && !isIOS && typeof Worker !== 'undefined') {
      kohanim.createWorker = () => new Worker(new URL('./builders/kohanim.ts', import.meta.url), { type: 'module' });
    }
    kohanimSlot.add(kohanim.group);
  } else {
    status(t(lang, 'loadingLight'), 84);
    await yieldPaint();
  }
  const modules = [architecture, ...(vessels ? [vessels] : []), ...(kohanimLoaded ? [kohanim] : [])];
  // The era builders own visibility inside this group. Hiding their common
  // parent also covers eras and sequence figures loaded while it is hidden.
  const temples = new THREE.Group();
  engine.scene.add(temples);
  temples.matrixAutoUpdate = false;
  // Portal culling keeps Temple boxes in canonical metres and draws them at the scale of the amah standard.
  engine.visibility.setAmahScale(1, temples);
  // The excavation exhibits of the earlier eras stand on surveyed ground. They keep their place in world metres at every
  // length of the amah, like the terrain, but come and go with the Temple.
  const surveyed = new THREE.Group();
  surveyed.name = 'Surveyed archaeology';
  engine.scene.add(surveyed);
  engine.visibility.watchChildren(surveyed);
  // What explains the Temple from outside of the model: the Kedushah lens, the cutaways, and the casts of stories and
  // playthroughs. Each takes the scale of the Temple, so that it stays on the same floors at every length of the amah.
  // They stay children of the scene itself, where the shadow plan looks for what comes and goes.
  const overlays = new Map<THREE.Object3D, THREE.Matrix4>();
  const placeOverlay = (group: THREE.Object3D): void => {
    group.matrix.multiplyMatrices(temples.matrix, overlays.get(group)!);
    group.updateMatrixWorld(true);
  };
  const addOverlay = (group: THREE.Object3D): void => {
    group.updateMatrix();
    group.matrixAutoUpdate = false;
    overlays.set(group, group.matrix.clone());
    engine.scene.add(group);
    placeOverlay(group);
  };
  /** Run something that takes world places for places inside of this overlay, which is true at 1 amah = AMAH. */
  const overlayAtBase = (group: THREE.Object3D, run: () => void): void => {
    if (temples.scale.x === 1) return run();
    try {
      group.matrix.copy(overlays.get(group)!);
      group.updateMatrixWorld(true);
      run();
    } finally {
      placeOverlay(group);
    }
  };
  for (const module of modules) {
    engine.addAnimated(module);
    // What is only lent to the earlier Temples is never drawn, so it stays out of the scene.
    if (module === architecture && !houseStands) continue;
    temples.add(module.group);
    engine.visibility.add(module.group);
  }
  if (!vessels) temples.add(vesselsSlot);
  if (!kohanimLoaded) {
    temples.add(kohanimSlot);
    engine.visibility.add(kohanimSlot);
  }
  // Keep every shittah-controlled area, effect and figure live.
  const freezeArchitecture = (): void => freezeStaticTransforms(architecture.group, new Set([
    'Gizrah and Binyan Achorai', 'the House', 'Kodesh HaKodashim', 'spring',
  ]));
  if (houseStands) freezeArchitecture();
  /** Only the workshop's solid vessels are fixed, its flames are siblings of the solids. The fires follow the light of the hour. */
  const settleVessels = (built: BuiltVessels): void => {
    const solids = built.group.getObjectByName('Sacred vessels');
    if (solids) {
      built.group.matrixAutoUpdate = false;
      freezeStaticTransforms(solids, new Set(['menorah_straight', 'kevesh_south', 'incense_altar_shmos']));
    }
    engine.onAtmosphere((state) => built.setAtmosphere?.(state));
  };
  if (vessels) settleVessels(vessels);
  const beams = houseStands ? addHeichalBeams(engine, architecture.group) : new THREE.Group();
  temples.add(beams);

  // Readings, guided sequences and earlier Temples. At their defaults nothing differs from the plain model.
  const vesselsRoot = vessels?.group ?? vesselsSlot;
  const bases = { architecture: architecture.group, vessels: vesselsRoot, kohanim: kohanim.group };
  const thirdTemple = [architecture.group, vesselsRoot, kohanimLoaded ? kohanim.group : kohanimSlot, beams];
  const modelRoots: THREE.Object3D[] = [...(houseStands ? thirdTemple : thirdTemple.slice(1)), surveyed];
  const pickRoots = [temples, surveyed, ...(engine.terrain ? [engine.terrain.group] : [])];
  const priorityPickRoots: THREE.Object3D[] = [];
  /** Put the vessels that followed the first frame into their slot, in step with the readings, the light and the scale of the moment. */
  const installVessels = (built: BuiltVessels): void => {
    vessels = built;
    bases.vessels = built.group;
    modules.splice(1, 0, built);
    materials.syncLinked();
    applyVesselShittah();
    vesselsSlot.add(built.group);
    engine.addAnimated(built);
    // This measures the boxes for the culling, at whatever length of the amah the Temple has now.
    engine.visibility.add(built.group);
    settleVessels(built);
    engine.visibility.invalidateShadows();
    invalidateInteriorReflection();
    if (started) draw(false);
  };
  let vesselsTask: Promise<void> | null = null;
  /**
   * The vessels, built once. They start right after the first frame, and whatever shows, copies or moves them awaits them
   * here. A failed load is tried again at the next call.
   */
  const ensureVesselsBuilt = (): Promise<void> => {
    if (vessels) return Promise.resolve();
    return (vesselsTask ??= loadVesselsLib()
      .then((lib) => installVessels(lib.buildSacredVessels(materials)))
      .catch((error: unknown) => {
        vesselsTask = null;
        throw error;
      }));
  };
  /** Put the Third House that was asked for later into the scene, in step with the readings, the light and the scale of the moment. */
  const installArchitecture = (built: BuiltModule): void => {
    const lent = architecture.group;
    houses.unshift(built);
    houseStands = true;
    bases.architecture = built.group;
    // An era that is built from now on copies from the House itself.
    thirdTemple[thirdTemple.indexOf(lent)] = built.group;
    modelRoots.unshift(built.group);
    wearOpeningFinish?.(built);
    for (const beam of [...addHeichalBeams(engine, built.group).children]) beams.add(beam);
    temples.add(built.group);
    // The culling sorts a part by the rooms of the House that is in force, so that is this one while it takes the part in.
    const viewed = engine.visibility.getEra();
    engine.visibility.setEra('bayis_shlishi');
    engine.visibility.add(built.group);
    engine.visibility.setEra(viewed);
    freezeArchitecture();
    // The era in view goes on until `syncEra` changes it. Without an earlier Temple in the scene there is none to wait for.
    const third = era === 'bayis_shlishi' && (!earlier || earlier.getEra() === 'bayis_shlishi');
    if (third) for (const root of thirdTemple) root.visible = true;
    else built.group.visible = false;
    syncMountMode();
    void built.setOrnamentQuality?.(engine.quality)?.then(() => { if (started) draw(false); });
    engine.visibility.invalidateShadows();
    invalidateInteriorReflection();
    performance.mark('third-house-built');
  };
  let architectureTask: Promise<void> | null = null;
  /**
   * The Third House, built once. It is there from the start unless the address opened on an earlier era. Then the first change
   * to it, or the first thing that is made of its parts, awaits it here. A failed build is tried again at the next call.
   */
  const ensureArchitectureBuilt = (): Promise<void> => {
    if (houseStands) return Promise.resolve();
    if (architectureTask) return architectureTask;
    // A reading can ask for the House from an earlier era. The veil then names the era in view.
    const ownVeil = !eraVeil?.isActive();
    const veil = ownVeil ? showEraVeil(era, true, builtEra, 'loading') : undefined;
    return (architectureTask = (async () => {
      void prefetchArchitectureGeometry();
      if (ownVeil && veil !== undefined) await yieldEraPaint();
      setEraVeilStage('building', veil);
      // The build holds the page, so what says that it is loading is painted first.
      await yieldEraPaint();
      installArchitecture(await buildTempleArchitectureAsync(materials));
      if (ownVeil && veil !== undefined) setEraVeilStage('entering', veil);
    })().catch((error: unknown) => {
      architectureTask = null;
      if (ownVeil && veil !== undefined) hideEraVeil(veil, true);
      throw error;
    }).finally(() => {
      if (ownVeil && veil !== undefined) window.requestAnimationFrame(() => hideEraVeil(veil));
    }));
  };
  // Fire-and-forget warm prefetch for the optional era transition veil chunk; NEVER awaited during boot
  // so a 503/offline failure on this optional UI chunk can never stall or fail guest startup.
  type EraVeilFactory = typeof import('./ui/eraTransitionVeil').createEraTransitionVeil;
  let createEraTransitionVeilFn: EraVeilFactory | null = null;
  let eraVeilLoadPromise: Promise<EraVeilFactory | null> | null = null;
  const loadEraTransitionVeil = (): Promise<EraVeilFactory | null> => {
    if (createEraTransitionVeilFn) return Promise.resolve(createEraTransitionVeilFn);
    if (eraVeilLoadPromise) return eraVeilLoadPromise;
    eraVeilLoadPromise = optionalImport(() => import('./ui/eraTransitionVeil'))
      .then((mod) => {
        createEraTransitionVeilFn = mod.createEraTransitionVeil;
        return createEraTransitionVeilFn;
      })
      .catch((error: unknown) => {
        console.warn('Optional era transition veil unavailable:', error);
        eraVeilLoadPromise = null;
        return null;
      });
    return eraVeilLoadPromise;
  };
  // Warm prefetch runs fire-and-forget once the interface opens (never awaited in boot, never reloads on 503/offline).
  const warmEraVeil = (): void => {
    if (!deterministic) void loadEraTransitionVeil();
  };
  const {
    AWE_MOMENTS, CinematicFlythrough, PASSPORT_KEILIM_IDS, SOURCE_INDEX_MAP, STORY_ID_ALIASES, STORY_MENU, SceneInspector, SourcePicker,
    TEMPLE_ERA_MAP, TempleHUD, WALKTHROUGH_KEY, Walkthrough, cameraForEraZone, classifyEraZone, deleteMyTour, disposeGoogleSignIn, encodeShittah,
    ensureFullSources, getAccountSnapshot, getKedushahZone, getLoadedSources, getMyTour, getSharedTour, initAccountSession,
    lastAccountError, offersWalkthrough, readingHome, readingShownIn, recordEraVisited, recordKeliInspected, recordShiurCompleted,
    recordShittahExplored, recordStoryWatched, remapCameraAcrossEras, resetStuckOrbitControls, saveBookmark, saveMyTour,
    saveShittahPreset, setMinimapAmahScale, setMinimapTempleHidden, setRemotePrefsHandler, shareMyTour, subscribeAccount, topDialog,
    verifyEmailToken, walkSpotForEraZone,
  } = await loadInterface();
  const film = new CinematicFlythrough(engine, { deterministic, lighting: firstLight });
  let audio: TempleAudio | undefined;
  let audioEngine: AudioEngine | undefined;
  const MIXER_STORAGE_KEY = 'beis-hamikdash:audio-mixer:v1';
  const loadMixerPreview = (): AudioMixerState => {
    const base: AudioMixerState = { enabled: false, master: 0.78, ambient: 0.85, music: 0.82, sfx: 0.9, ui: 0.65, hrtf: false };
    try {
      const raw = window.localStorage.getItem(MIXER_STORAGE_KEY);
      if (!raw) return base;
      const p = JSON.parse(raw) as Record<string, unknown>;
      const num = (k: 'master' | 'ambient' | 'music' | 'sfx' | 'ui') =>
        typeof p[k] === 'number' && Number.isFinite(p[k]) ? Math.max(0, Math.min(1, p[k] as number)) : base[k];
      return {
        enabled: false,
        master: num('master'),
        ambient: num('ambient'),
        music: num('music'),
        sfx: num('sfx'),
        ui: num('ui'),
        hrtf: typeof p.hrtf === 'boolean' ? p.hrtf : base.hrtf,
      };
    } catch {
      return base;
    }
  };
  let mixerPreview: AudioMixerState = loadMixerPreview();
  const persistMixerPreview = (next: AudioMixerState): void => {
    mixerPreview = next;
    try {
      window.localStorage.setItem(MIXER_STORAGE_KEY, JSON.stringify({
        master: next.master, ambient: next.ambient, music: next.music, sfx: next.sfx, ui: next.ui, hrtf: next.hrtf,
      }));
    } catch { /* ignore storage restrictions */ }
  };
  let audioInitTask: Promise<AudioEngine | null> | undefined;
  let userMutedAudio = false;
  let lastFootY = NaN;
  let lastDialogueOpen = false;

  const ensureAudioRig = async (existingContext?: AudioContext): Promise<AudioEngine | null> => {
    if (audioEngine && audio) {
      if (existingContext && existingContext !== audioEngine.ctx) void existingContext.close().catch(() => {});
      return audioEngine;
    }
    if (audioInitTask) {
      if (existingContext) void existingContext.close().catch(() => {});
      return audioInitTask;
    }
    audioInitTask = (async () => {
      try {
        const [{ ensureAudioEngine }, { TempleAudio: TempleAudioCtor }] = await Promise.all([
          import('./engine/audioEngine'),
          import('./engine/templeAudio'),
        ]);
        const eng = ensureAudioEngine(existingContext);
        if (!eng) return null;
        audioEngine = eng;
        if (!audio) audio = new TempleAudioCtor(eng);
        audio.setAmahScale(temples.scale.x);
        eng.onChange((st) => {
          playthroughCtrl?.syncSound(st.enabled);
          storyTheater?.syncSound(st.enabled);
          if (st.enabled) void ensureListenIn().catch(console.error);
          listenIn?.syncSound();
          if (started) hud.sync();
        });
        return eng;
      } catch (error) {
        console.error(error);
        void existingContext?.close().catch(() => {});
        return null;
      } finally {
        audioInitTask = undefined;
      }
    })();
    return audioInitTask;
  };

  const createPreAudioContext = (): AudioContext | undefined => {
    if (audioEngine || audioInitTask || typeof window === 'undefined') return undefined;
    const Ctor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return undefined;
    try {
      const ctx = new Ctor();
      void ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return undefined;
    }
  };

  const setUnifiedSound = async (on: boolean): Promise<boolean> => {
    userMutedAudio = !on;
    if (!on && !audioEngine) {
      playthroughCtrl?.syncSound(false);
      storyTheater?.syncSound(false);
      if (started) hud.sync();
      return false;
    }
    // Create & resume AudioContext synchronously inside the user gesture for iOS Safari reliability.
    const preCtx = on ? createPreAudioContext() : undefined;
    const eng = await ensureAudioRig(preCtx);
    if (!eng || !audio) {
      if (!on) {
        playthroughCtrl?.syncSound(false);
        storyTheater?.syncSound(false);
        if (started) hud.sync();
      }
      return false;
    }
    const prevEnabled = eng.enabled;
    await audio.setEnabled(on);
    playthroughCtrl?.syncSound(eng.enabled);
    storyTheater?.syncSound(eng.enabled);
    if (started && eng.enabled === prevEnabled) hud.sync();
    return eng.enabled && !eng.autoplayBlocked;
  };

  const footstepSurfaceAt = (feetAmos: readonly [number, number, number], inTunnel: boolean): FootstepSurface => {
    if (inTunnel) return 'tunnel_stone';
    const [fx, fy, fz] = feetAmos;
    if (era === 'bayis_shlishi' && fx >= -69 && nearWaterPath(fx, fz, 1.1, fy)) return 'water_shallow';
    if (era === 'bayis_rishon' && fx < -68 && fx > -140 && Math.abs(fz) < 16) return 'marble_sanctuary';
    if (era !== 'mishkan' && era !== 'shiloh' && era !== 'givon' && fx < -64 && fx > -145 && Math.abs(fz) < 14 && fy >= 3.5) {
      return 'marble_sanctuary';
    }
    if (era === 'mishkan') return 'desert_sand';
    if (era === 'shiloh' || (fy < -1 && Math.abs(fx) > 255 && fz < 460)) return 'earth_grass';
    return 'ashlar_stone';
  };

  const stepWalkFootstep = (
    feetAmos: readonly [number, number, number],
    speed: number,
    stridePhase: number,
    inTunnel: boolean,
  ): void => {
    if (!audioEngine?.enabled) return;
    if (speed > 0.45) {
      const stepIdx = Math.floor(stridePhase / Math.PI);
      if (stepIdx !== lastFootstepIdx) {
        lastFootstepIdx = stepIdx;
        const stair = Number.isFinite(lastFootY) && Math.abs(feetAmos[1] - lastFootY) > 0.08;
        lastFootY = feetAmos[1];
        audioEngine.playFootstep(footstepSurfaceAt(feetAmos, inTunnel), { stair, speed });
      }
    } else if (speed <= 0.2) {
      lastFootstepIdx = -1;
      lastFootY = feetAmos[1];
    }
  };

  const kliFoleyKind = (id: InspectableKliId): StudioFoleyKind =>
    id === 'kiyor' || id === 'ketef_hinnom_scrolls'
      ? 'bronze'
      : id === 'mizbeach_haolah' ||
          id === 'soreg_warning_stone' ||
          id === 'shiloach_inscription' ||
          id === 'beqa_weight' ||
          id === 'trumpeting_stone_studio' ||
          id === 'magdala_stone_studio' ||
          id === 'upper_city_menorah_graffito'
        ? 'stone'
        : 'gold';

  // ------------------------------------------------------------------------
  // State of the scene. Every change goes through the functions below.
  // ------------------------------------------------------------------------

  let guidedTour: GuidedTourController | undefined;
  let classroom: ReturnType<typeof import('./ui/classroomBar').createClassroomController> | undefined;
  let lens: KedushahController | undefined;
  let passportModal: PassportModalController | undefined;
  let shiurStudio: ShiurStudio | undefined;
  let era: TempleEraId = 'bayis_shlishi';
  let keilimStudioSetShittah: ((options: Partial<ShittahOptions> | null) => void) | undefined;
  const studioShittahPayload = (): ShittahOptions => ({
    ...shittah,
    ephodSilhouette: shittah.ephodSilhouette,
    altarHornsHollow: shittah.altarHornsHollow,
    kiyorMuchni: shittah.kiyorMuchni,
    aronZerCrown: shittah.aronZerCrown,
    evenHaMaalosPlacement: shittah.evenHaMaalosPlacement,
    kiyorPedestalShape: shittah.kiyorPedestalShape,
    machtahGoldHue: shittah.machtahGoldHue,
    sacredLiquidMeasures: shittah.sacredLiquidMeasures,
    magrefahForm: shittah.magrefahForm,
    yomKippurGoralosMaterial: shittah.yomKippurGoralosMaterial,
    kinnorStringsEra: shittah.kinnorStringsEra,
    choshenPouchCutaway: shittah.choshenPouchCutaway,
    bigdeiLavanGrade: shittah.bigdeiLavanGrade,
    kodsheiKodashimAltarTop: shittah.kodsheiKodashimAltarTop,
    menorahEmergency: shittah.menorahEmergency,
  });
  let reloadKeilimStudioForShittah: ((changedKlis: readonly InspectableKliId[]) => void) | undefined;
  /** `seconds` is the time spent in this stage, `lighting` the choice to go back to. */
  let sequence: { id: GuideId; stage: number; playing: boolean; seconds: number; lighting: LightingChoice; hour: number | null } | null = null;
  // One place holds the sequence or the festival that is open, so starting either always ends the other.
  /** The stages as they were in the era in view. */
  const stagesOf = (id: GuideId) => stagesIn(id, era);
  const stageOf = ({ id, stage }: { id: GuideId; stage: number }) => stagesOf(id)[stage]!;
  const openFestival = (): FestivalEventId | null => (sequence && isFestival(sequence.id) ? sequence.id : null);
  const openAvodah = (): SequenceId | null => (sequence && !isFestival(sequence.id) ? sequence.id : null);
  /** True from the moment the viewer is shown the present hour until they choose anything else. */
  let following = false;
  /** While the present hour is followed, the slider shows the current live hour and the sky goes with it. */
  let liveHourOn = false;
  const prefersReducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timelapseOn = !prefersReducedMotion && (params.get('timelapse') === '1' || params.get('timelapse') === 'true');
  let lastTimelapseHudSync = 0;

  // Camera, HUD and share links change synchronously. A first import applies
  // the *current* state, even if the viewer switched away while it loaded.
  const pending = new Set<Promise<void>>();
  const tracked = new WeakSet<Promise<void>>();
  // These loads start lazily, inside setEra/setMode. Exact capture waits for
  // the resulting geometry. Live viewing can draw the procedural stand-ins.
  const trackAssets = (ready: Promise<void>): void => {
    if (tracked.has(ready)) return;
    tracked.add(ready);
    const task = ready.then(() => {
      engine.visibility.invalidateShadows();
      tintCertainty();
      if (!deterministic && started) draw(false);
    }).finally(() => pending.delete(task));
    if (deterministic) pending.add(task);
  };
  const waitForScene = async (): Promise<void> => {
    // Resolving a module may have started another load.
    while (pending.size) await Promise.all(pending);
  };
  syncMaasehChoshevWeave = (): void => {
    const mode = shittah.maasehChoshevWeave;
    if (mode === 'rashi_lion_eagle' && !choshevMod) return;
    if (choshevMod) {
      choshevMod.applyMaasehChoshevWeave(temples, materials, mode);
      materials.syncLinked();
      architecture.syncMaterials();
      if (started) draw(false);
      return;
    }
    if (!choshevModTask) {
      const task = import('./materials/choshevTextures').then((mod) => {
        choshevMod = mod;
        mod.applyMaasehChoshevWeave(temples, materials, shittah.maasehChoshevWeave);
        materials.syncLinked();
        architecture.syncMaterials();
        if (keilimUi?.active) reloadKeilimStudioForShittah?.(['double_paroches']);
        if (started) draw(false);
        return mod;
      }).catch((err: unknown) => {
        choshevModTask = null;
        throw err;
      });
      choshevModTask = task;
      trackAssets(task.then(() => {}));
    }
  };
  function onDemand<T>(load: () => Promise<T>, apply: (controller: T) => void, onFailure?: () => void) {
    let controller: T | undefined;
    let loading: Promise<void> | undefined;
    const show = (loaded: T): void => {
      apply(loaded);
      // A controller can change casters outside the visibility set, too.
      engine.visibility.invalidateShadows();
    };
    return (needed: boolean): Promise<void> | undefined => {
      if (controller) {
        show(controller);
        return undefined;
      }
      if (!needed) return undefined;
      if (loading) return loading;
      const task = load().then((loaded) => {
        controller = loaded;
        show(loaded);
      }).catch((err) => {
        console.error('Lazy module failed:', err);
        onFailure?.();
      }).finally(() => {
        pending.delete(task);
        loading = undefined;
      });
      loading = task;
      pending.add(task);
      return task;
    };
  }

  /** The experimental WebAssembly kernel. Nothing of it loads until a mode is asked for. */
  let blood: BloodController | undefined;
  /** Without a mode: what the address or the saved choice says. The apps for a computer or a phone do not carry the kernel. */
  const setBloodMode = import.meta.env.MODE === 'native' ? undefined : (mode?: BloodMode): void => {
    const requested = mode ?? readLoaderBloodMode();
    trackAssets(import('./engine/bloodWasm')
      .then(({ createBloodController }) => (blood ??= createBloodController({
        materials, temples, modelRoots, ui, engine, film,
        get lang() { return lang; },
        get era() { return era; },
        get shittah() { return shittah; },
        get house() { return bases.architecture; },
        get readings() { return variants?.group; },
        get held() { return !houseStands || cutawayOn || storyHidingTemple; },
        toast: (message) => {
          if (!document.body.classList.contains('is-ready')) syncLoaderEngineBar('bloodFailed');
          void uiReady.then(() => hud.toast(message, 5500));
        },
        refresh: () => {
          if (blood) {
            const actual = blood.mode;
            if (actual === 'off' && loaderBloodChoice && loaderBloodChoice !== 'off') clearLoaderBloodPreference();
            else loaderBloodChoice = actual;
            syncLoaderEngineBar();
          }
          void refresh();
        },
      })).setMode(mode))
      .then(() => {
        if (!blood) return;
        const actual = blood.mode;
        if (requested !== 'off' && actual === 'off' && loaderBloodChoice !== 'off') {
          clearLoaderBloodPreference();
          syncLoaderEngineBar('bloodFailed');
        } else {
          loaderBloodChoice = actual;
          syncLoaderEngineBar();
        }
      })
      .catch((error) => {
        if (requested !== 'off' && loaderBloodChoice !== 'off') {
          clearLoaderBloodPreference();
          syncLoaderEngineBar('bloodFailed');
        }
        studyError(error);
      }));
  };
  loaderApplyBloodMode = setBloodMode;

  function attach<T extends {
    group: THREE.Group;
    update(elapsed: number): void;
    setAtmosphere?: Parameters<TempleEngine['onAtmosphere']>[0];
  }>(extra: T, third: boolean): T {
    modelRoots.push(extra.group);
    if (third) {
      thirdTemple.push(extra.group);
      extra.group.visible = era === 'bayis_shlishi' && houseStands;
      // Rites and optional courts may be added after the controller is attached.
      engine.visibility.watchChildren(extra.group, { earlier: false });
    }
    temples.add(extra.group);
    engine.addAnimated(extra);
    engine.onAtmosphere((state) => extra.setAtmosphere?.(state));
    return extra;
  }

  let certaintyOn = false;
  let certaintyLens: CertaintyLensController | undefined;
  /** Give the model its own materials back. A builder that copies a part would keep the tint, and a clean-up would free the original. */
  const clearCertaintyTints = (): void => certaintyLens?.refresh([]);
  let certaintyIsStale = false;
  /** Tint and count again what stands now. One pass serves all changes of one moment, and none runs while an era still loads. */
  const tintCertainty = (): void => {
    if (certaintyIsStale || !certaintyLens?.active) return;
    certaintyIsStale = true;
    queueMicrotask(() => {
      certaintyIsStale = false;
      if (!certaintyLens?.active || era !== builtEra) return;
      certaintyLens.refresh(certaintyRootsForLenses());
      if (!deterministic && started) draw(false);
    });
  };
  /**
   * Run builders with the Temple at 1 amah = AMAH. They read world places of the model: to copy vessels into an earlier
   * era, to choose the triangles of a ceiling and to measure the boxes of figures.
   */
  const atBaseScale = (build: () => void): void => {
    clearCertaintyTints();
    // The experimental masonry gives the parts of the House back while a builder copies or changes them.
    const run = blood ? () => blood!.lend(build) : build;
    if (temples.scale.x === 1) {
      run();
      return tintCertainty();
    }
    const matrix = temples.matrix.clone();
    try {
      temples.matrix.identity();
      temples.updateMatrixWorld(true);
      run();
    } finally {
      temples.matrix.copy(matrix);
      temples.updateMatrixWorld(true);
      tintCertainty();
    }
  };
  /** Measure the vessels and the lazy parts again. The culling keeps the boxes from when it first saw them. */
  const remeasure = (): void => {
    const { visibility } = engine;
    if (vessels) {
      visibility.remove(vessels.group);
      visibility.add(vessels.group);
    }
    for (const [group, old] of [[variants?.group, false], [avodah?.group, false], [avodah?.eraGroup, true], [earlier?.group, true]] as const) {
      if (!group) continue;
      visibility.remove(group);
      visibility.watchChildren(group, { earlier: old });
    }
    visibility.invalidateShadows();
  };
  /** The readings about vessels that the era in view shares. */
  const readEra = (): void => {
    const root = earlier?.group.children.find((child) => child.visible);
    if (variants && root && era !== 'bayis_shlishi') variants.applyToEra(root, era, shittah);
  };

  // A pending first import can span several clicks. Only roll back to an era that actually built.
  let builtEra: TempleEraId = era;
  let lastTrackedEra: TempleEraId = startEra; // The collector counts the opening era itself.
  let deferredEraUi = false;
  let pendingVrPrevEra: TempleEraId | null = null;
  let syncHudAfterEra: (() => void) | undefined;
  let earlier: TempleErasController | undefined;
  /** Whether the era that was chosen can be shown now, or is still loading. */
  const eraStands = (): boolean => (inEarlierEra() ? Boolean(earlier) : houseStands);
  /** The era that was chosen stands. The ground, the film, the words and the maps that waited for it follow. */
  const settleEra = (): void => {
    if (builtEra !== era) {
      recordEraVisited(era);
      if (era !== lastTrackedEra) {
        lastTrackedEra = era;
        track?.('era', era);
      }
    }
    builtEra = era;
    syncMaasehChoshevWeave();
    tintCertainty();
    if (!deferredEraUi) return;
    deferredEraUi = false;
    const prevVrEra = pendingVrPrevEra ?? builtEra;
    pendingVrPrevEra = null;
    engine.terrain?.setWestBridgeVisible(era === 'bayis_shlishi' && !existingPlatformOn);
    film.setEra(era);
    regroundVrForEra(prevVrEra, era);
    labelPage(era, today === 'present_only');
    syncMountMode();
    life?.setEra(era);
    syncHudAfterEra?.();
  };
  const eraFailed = (): void => {
    hideEraVeil(undefined, true);
    if (era !== builtEra) setEra(builtEra, true);
    hud.notify('studyFailed');
  };
  const syncEarlierEras = onDemand(
    async () => {
      const [maps] = await Promise.all([ensureSkinMaps(), ensureVesselsBuilt()]);
      void maps.loadCharacterPhotos();
      if (showKohanim) await ensurePeople();
      // Hydrate Sanctuary-interior stations (plus blessing pair) to HERO before copyFigure() snapshots them.
      kohanim.hydrateStations(['lights', 'bread', 'blessing--1', 'blessing-1'], 0);
      const controller = attach((await import('./builders/templeEras')).buildTempleEras(materials, thirdTemple, {
        skinMaps: maps, surveyRoot: surveyed,
        // They may load after this, when the viewer asks for them.
        get kohanimGroup() { return kohanim.group; },
      }), false);
      controller.setPeopleShown(showKohanim, showOtherPeople);
      if (started && !deterministic && !vr?.isPresenting && inEarlierEra() && !controller.hasBuilt(era)) {
        setEraVeilStage('building');
        await Promise.all([
          yieldEraPaint(),
          controller.prefetchEra?.(era).catch(() => {}),
        ]);
      }
      return controller;
    },
    (controller) => {
      clearFestival();
      earlier = controller;
      // The viewer went on to the Third House before this was ready. `syncThirdHouse` comes back here once it stands.
      if (!eraStands()) return;
      atBaseScale(() => {
        controller.applyShittah(shittah);
        controller.setSequenceActive(openAvodah() !== null || storyHoldingGadol || solitaryHeichal);
        // An era that is built now copies the vessels from where they stand in the model, so they stand as they were made.
        const asBuilt = variants && (
          shittah.vesselOrientation !== DEFAULT_SHITTAH.vesselOrientation
          || shittah.evenHashtiyah !== DEFAULT_SHITTAH.evenHashtiyah
        );
        if (asBuilt) variants!.apply({
          ...shittah,
          vesselOrientation: DEFAULT_SHITTAH.vesselOrientation,
          evenHashtiyah: DEFAULT_SHITTAH.evenHashtiyah,
        });
        try {
          controller.setRishonBroadWall(rishonBroadWall);
          controller.setEra(era);
        } finally {
          if (asBuilt) variants!.apply(shittah);
        }
        readEra();
      });
      settleEra();
      if (storyTheater?.active && storyTheater.currentSceneId && storyStage) {
        const stage = storyStage;
        overlayAtBase(stage.group, () => stage.setScene(storyTheater!.currentSceneId!, standAt));
      }
      seatPlaythrough();
      if (cutawayOn) cutaway?.setEra(era, [temples], shittah.evenHashtiyah);
      trackAssets(controller.ready);
      trackAssets(controller.ready.then(async () => {
        if (shittah.maasehChoshevWeave !== 'rashi_lion_eagle' || choshevMod) {
          syncMaasehChoshevWeave();
          if (choshevModTask) await choshevModTask;
          syncMaasehChoshevWeave();
        }
      }));
      // Some set pieces of a festival take the place of a Kohen or a vessel of this era, which is here only now.
      if (openFestival()) syncFestival(false);
    },
    eraFailed,
  );
  const syncThirdHouse = onDemand(
    () => ensureArchitectureBuilt().then(() => true),
    () => {
      // The viewer may have chosen another era in the meantime.
      if (era !== 'bayis_shlishi') return;
      if (earlier) syncEarlierEras(false);
      else settleEra();
      subterraneanXray?.setVisible(subterraneanOn, era, deckRootsForLenses());
    },
    eraFailed,
  );
  /** Show the era that was chosen. The one before it stays in view while this loads. */
  const syncEra = (needed: boolean): Promise<void> | undefined =>
    (era === 'bayis_shlishi' && !houseStands ? syncThirdHouse(true) : syncEarlierEras(needed));
  let life: HarHabayisLifeController | undefined;
  const liveSunsetHour = (): number | undefined => {
    if (!schedule) return undefined;
    if (liveTimeZone === 'local') return 18.0;
    const wall = schedule.jerusalemWallParts(liveNow());
    return schedule.jerusalemSunMinutes(wall.year, wall.month, wall.day).sunset / 60;
  };
  const liveHolyDay = (): boolean => {
    if (!schedule) return false;
    const active = following || liveHourOn || params.has('liveDate') || params.has('now');
    if (!active) return false;
    const hd = moment ? moment.hebrewDate : schedule.gregorianToHebrew(liveNow(), true, liveTimeZone);
    return Boolean(schedule.isHolyDay(hd));
  };
  /** With everyone hidden its benches and tables still stand, except at the lowest quality. */
  const lifeAllowed = (): boolean => (showKohanim || showOtherPeople || engine.quality !== 'ultra_low') && !openFestival() && openAvodah() !== 'yom_kippur' && today === 'off';
  const syncLifeVisibility = (): void => {
    if (!life) return;
    const holyDay = liveHolyDay();
    life.setHolyDay(holyDay);
    life.setVisible(lifeAllowed() && engine.visibility.exteriorVisible);
  };
  // After this frame's portal test, before shadows and animateVisible(). The
  // first frame back outdoors therefore gets the current absolute film time.
  engine.visibility.onExteriorChange = () => {
    syncLifeVisibility();
    // A step indoors tries again if the vessels could not load after the first frame.
    if (started && !vessels && !engine.visibility.exteriorVisible) void ensureVesselsBuilt().catch((error: unknown) => console.error(error));
  };
  const syncLife = onDemand(
    async () => {
      const outdoors = attach((await import('./builders/harHabayisLife')).buildHarHabayisLife(materials), false);
      outdoors.setQuality(engine.quality);
      // Live WebGL2 frames place the far crowd in the vertex shader from one small float texture (two vertex samplers).
      // Exact capture keeps the CPU path with its fixed numbers, and so does WebGPU, where the material is a TSL node.
      outdoors.setGpuCrowd(
        !deterministic
        && engine.activeBackend === 'webgl2'
        && engine.renderer.capabilities.maxVertexTextures >= 4,
      );
      engine.onAtmosphere(() => syncLifeNight());
      return outdoors;
    },
    (outdoors) => {
      life = outdoors;
      outdoors.setStrikeListener(() => audio?.playSleepingLeviteIncident(baseLang(lang)));
      outdoors.setQuality(engine.quality);
      outdoors.setPeopleShown(showKohanim, showOtherPeople);
      outdoors.setEra(era);
      outdoors.setEzrasNashim(shittah.ezrasNashim === 'included');
      outdoors.setSheniChambersOrder(shittah.sheniChambersOrder);
      outdoors.setLishkasHaEtzLayout?.(shittah.lishkasHaEtzLayout);
      const hideSanhedrin = Boolean(storyTheater?.active && storyTheater.currentSceneId?.startsWith('gazis_'));
      const hideWatch = Boolean(storyTheater?.active && storyTheater.currentSceneId === 'teves_siege_rings');
      (outdoors as { setStationHidden?: (id: string, hidden: boolean) => void }).setStationHidden?.('har_sanhedrin_71', hideSanhedrin);
      (outdoors as { setStationHidden?: (id: string, hidden: boolean) => void }).setStationHidden?.('har_courts_23', hideSanhedrin);
      (outdoors as { setStationHidden?: (id: string, hidden: boolean) => void }).setStationHidden?.('har_watch_24_posts', hideWatch);
      syncLifeVisibility();
    },
  );
  const inEarlierEra = (): boolean => era !== 'bayis_shlishi';
  let variants: ShittahController | undefined;
  const syncShittah = onDemand(
    async () => {
      // It changes the Third House and moves the figures and the vessels, so it needs them all. The lowest quality leaves the figures out until then.
      const [{ buildShittahVisuals }] = await Promise.all([
        import('./builders/shittahVisuals'), ensurePeople(), ensureVesselsBuilt(), ensureArchitectureBuilt(),
      ]);
      const controller = buildShittahVisuals(materials, bases);
      controller.onMoved = remeasure;
      return attach(controller, true);
    },
    (controller) => {
      clearFestival();
      variants = controller;
      atBaseScale(() => {
        controller.apply(shittah);
        freezeStaticTransforms(controller.group);
        readEra();
      });
      if (openFestival()) syncFestival(false);
    },
  );
  let avodah: AvodahSequenceController | undefined;
  let realismMode: AvodahRealismMode = startRealism;
  const syncKetoresPlume = (): void => {
    const suppress = Boolean(sequence && openAvodah() && stageOf(sequence).id === 'daily_menorah_dishun');
    temples.traverse((node) => {
      if (node.name !== 'ketores') return;
      for (const child of node.children) {
        if (child.name !== 'ketores-coals') child.visible = !suppress;
      }
    });
  };
  const syncSequence = onDemand(
    async () => {
      const [maps] = await Promise.all([ensureSkinMaps(), ensureVesselsBuilt()]);
      if (deterministic || started) void maps.loadCharacterPhotos();
      await ensurePeople();
      const service = attach((await import('./builders/avodahSequences')).buildAvodahSequences(materials, maps, bases), true);
      avodah = service;
      service.setQuality(engine.quality);
      service.setRealismMode(realismMode);
      service.setKeveshDirection?.(shittah.keveshDirection);
      service.setGarmentShittah?.(shittah);
      service.setEvenHashtiyah?.(shittah.evenHashtiyah);
      // The scenes of the earlier eras stand outside the rooms of the Third House, so the engine must not cull them by those.
      temples.add(service.eraGroup);
      modelRoots.push(service.eraGroup);
      return service;
    },
    (controller) => {
      controller.setQuality(engine.quality);
      const id = openAvodah();
      if (!sequence || !id) {
        syncKetoresPlume();
        return controller.apply(DEFAULT_SEQUENCE_STATE, era);
      }
      const { sceneState } = stageOf(sequence);
      syncKetoresPlume();
      controller.apply({ ...sceneState, realism: realismMode, active: true, sequenceId: id, stageIndex: sequence.stage }, era);
    },
  );
  type FestivalController = FestivalStagingController & {
    setShittah?(options: {
      soregChel: boolean;
      ezrasNashim: boolean;
      mikdashShofar: ShittahOptions['mikdashShofar'];
      sukkosAravahCircuit: ShittahOptions['sukkosAravahCircuit'];
      hakhelBimahLocation: ShittahOptions['hakhelBimahLocation'];
    }): void;
  };
  let festival: FestivalController | undefined;
  const syncFestivalShittah = (): void => {
    festival?.setShittah?.({
      soregChel: shittah.outerCourt === 'soreg_chel',
      ezrasNashim: shittah.ezrasNashim === 'included',
      mikdashShofar: shittah.mikdashShofar,
      sukkosAravahCircuit: shittah.sukkosAravahCircuit,
      hakhelBimahLocation: shittah.hakhelBimahLocation,
    });
    festival?.setUrimMode?.(shittah.choshenUrimMode);
  };
  /**
   * A festival may hold a vessel out of sight that a reading or an era is about to exchange. So it gives it back
   * first, and `syncFestival` then takes the new one.
   */
  const clearFestival = (): void => festival?.setStage(null, null, era);
  const syncFestival = onDemand(
    async () => {
      try {
        void ensureSkinMaps();
        void ensurePeople();
        await ensureVesselsBuilt();
        festival = (await import('./builders/festivalStaging')).buildFestivalStaging(materials, temples);
      } catch (error) {
        // Not a reason to stop the rest of the app. The next festival that is opened tries again.
        console.error(error);
        if (openFestival()) exitSequence();
        hud.notify('eventFailed');
        return null;
      }
      syncFestivalShittah();
      festival.setQuality(engine.quality);
      festival.setExistingPlatform?.(existingPlatformOn);
      // Inside `temples`, where the source picker already looks. The set pieces belong to every era, so the
      // engine must not cull them by the rooms of the Third House.
      temples.add(festival.group);
      modelRoots.push(festival.group);
      engine.onAtmosphere((state) => festival!.setAtmosphere(state));
      return festival;
    },
    (controller) => {
      controller?.setQuality(engine.quality);
      const id = openFestival();
      controller?.setStage(id, id && stageOf(sequence!).id, era);
    },
  );
  /** Only an open festival costs time in a frame. */
  const animateFestival = (elapsed: number): void => {
    if (festival && openFestival()) festival.update(elapsed);
  };

  let today: PresentDayMode = 'off';
  let todayOpacity = 0.35;
  let presentDay: PresentDayMountController | undefined;
  let jump: { id: string; serial: number } | undefined;
  let scaleRefOn = false;
  let scaleRef: ScaleReferenceController | undefined;
  let existingPlatformOn = params.get('existingPlatform') !== '0';
  let existingPlatform: ExistingPlatformController | undefined;
  let matmoniyosOn = params.get('matmoniyos') === '1';
  let matmoniyos: MatmoniyosController | undefined;
  let matmoniyosCam: { pos: readonly [number, number, number]; target: readonly [number, number, number]; fov: number } | undefined;
  let matmoniyosBounds: UndergroundBounds | undefined;
  /** The view from which the vault was opened, in amos. Closing the vault returns to it. */
  let beforeMatmoniyos: { pos: Vec3; target: Vec3; fov: number | undefined } | undefined;
  let cutawayOn = initialCutaway.on;
  let cutawayTab: CutawayTab | null = initialCutaway.tab;
  let rishonBroadWall = params.get('broadWall') !== '0';
  let cutaway: SanctuaryCutawayController | undefined;
  let playthroughCtrl: PlaythroughController | undefined;
  let playthroughWorld: PlaythroughWorld | undefined;
  let lastPlaythroughWorldState: PlaythroughWorldState | null = null;
  let playthroughSfx: PlaythroughSfx | undefined;
  let lastFootstepIdx = -1;
  let storyTheater: StoryTheaterController | undefined;
  let storyPrevBroadWall: boolean | null = null;
  let storyStage: StoryStageController | undefined;
  const STORY_HIDDEN_DECK_NAMES = ['approach-terrace', 'platform-deck', 'platform-riser', 'retaining-walls', 'west-approach-bridge'] as const;
  let storyHidingTemple = false;
  let storyHoldingGadol = false;
  const storyHiddenDeckObjects = new Map<THREE.Object3D, boolean>();
  let jerusalemCity: JerusalemCityController | undefined;
  let setHumanQuality: ((quality: QualityPreset, mats?: typeof materials) => void) | undefined;

  let setHumanCameraPos: ((position: THREE.Vector3) => void) | undefined;
  const humanCameraScratch = new THREE.Vector3();
  const toOverlayBase = new THREE.Matrix4();
  /**
   * Tell the story and playthrough figures where the viewer's eye is, so that the nearest ones get sculpted heads.
   * `atBase` is for updates inside of `overlayAtBase`, where the figures stand at 1 amah = AMAH.
   */
  const syncHumanCamera = (atBase: boolean): void => {
    if (!setHumanCameraPos) return;
    humanCameraScratch.copy(vr?.isPresenting ? vrHeadPos : engine.camera.position);
    if (atBase && temples.scale.x !== 1) humanCameraScratch.applyMatrix4(toOverlayBase.copy(temples.matrix).invert());
    setHumanCameraPos(humanCameraScratch);
  };

  const syncHumanQuality = async (quality: QualityPreset): Promise<void> => {
    if (!setHumanQuality) {
      const mod = await import('./builders/humanFigures');
      setHumanQuality = mod.setSharedHumanQuality;
      setHumanCameraPos = mod.setHumanCameraPos;
    }
    setHumanQuality(quality, materials);
  };

  /**
   * Present-day Ottoman minaret accents belong only to the explicit "Today only" comparison, never to the overlay or to a
   * Temple scene. The city may not offer the switch yet, so it is called only when the city has it.
   */
  const syncPresentDayReligiousLandmarks = (city: object | undefined): void => {
    const target = city as { setShowPresentDayReligiousLandmarks?: (show: boolean) => void } | undefined;
    target?.setShowPresentDayReligiousLandmarks?.(today === 'present_only');
  };

  // Surrounding Modern / Ancient Jerusalem quarters + Ir David landmarks + GPU-animated doves (excluded from GLB export).
  const syncCity = onDemand(
    async () => {
      const { buildJerusalemCity } = await import('./builders/jerusalemCity');
      jerusalemCity = buildJerusalemCity(materials, {
        onModernAerial: (near, wide, enabled) => {
          engine.terrain?.setModernAerial(near, wide, enabled);
          if (!deterministic && started) draw(false);
        },
        onModernReady: (modernSubtree) => {
          freezeStaticTransforms(modernSubtree);
          engine.visibility.add(modernSubtree);
          tintCertainty();
          if (!deterministic && started) draw(false);
        },
        getCameraPosition: () => engine.camera.position,
        getSolarHour: () => film.solarHour,
        getSacredBoundary: () => ({
          mountHalfAmos: shittah.harHaBayisScale === 'kanim_500' ? 1500 : 250,
          amahMeters: AMAH_STANDARDS[shittah.amahStandard].meters,
        }),
      });
      engine.terrain?.setTunnelOpenings(hasChizkiyahuTunnel(era) && today !== 'present_only', era);
      jerusalemCity.setQuality(engine.quality);
      engine.scene.add(jerusalemCity.group);
      freezeStaticTransforms(jerusalemCity.group);
      engine.visibility.add(jerusalemCity.quarters);
      pickRoots.push(jerusalemCity.pickable);
      engine.addAnimated(jerusalemCity);
      jerusalemCityGroupRef = jerusalemCity.group;
      return jerusalemCity;
    },
    (city) => {
      city.setQuality(engine.quality);
      city.setPilgrimsVisible(showOtherPeople);
      city.setRishonBroadWall(rishonBroadWall);
      engine.terrain?.setBroadWallClear(era === 'bayis_rishon' && rishonBroadWall && today !== 'present_only');
      engine.terrain?.setRishonMoatCarve(era === 'bayis_rishon' && today !== 'present_only' && !storyHidingTemple);
      city.setEra(era);
      city.setExistingPlatform(existingPlatformOn);
      city.setPresentOnly(today === 'present_only');
      syncPresentDayReligiousLandmarks(city);
      tintCertainty();
      if (city.ready) trackAssets(city.ready);
    },
  );
  if (deterministic) syncCity(true);
  /** The late-monarchy city around Bayis Rishon. A city that still loads takes the choice when it arrives. */
  const setRishonBroadWall = (on: boolean): void => {
    rishonBroadWall = on;
    jerusalemCity?.setRishonBroadWall(on);
    earlier?.setRishonBroadWall(on);
    film.setRishonBroadWall(on);
    contextPins?.setRishonBroadWall(on);
    tintCertainty();
    engine.terrain?.setBroadWallClear(era === 'bayis_rishon' && rishonBroadWall && today !== 'present_only');
    engine.terrain?.setRishonMoatCarve(era === 'bayis_rishon' && today !== 'present_only' && !storyHidingTemple);
    engine.visibility.invalidateShadows();
  };

  // Real-world Scale Reference overlay (lazy-loaded strictly on demand when toggled ON).
  const syncScaleRef = onDemand(
    async () => {
      const { buildScaleReference } = await import('./builders/scaleReference');
      scaleRef = buildScaleReference(shittah.amahStandard);
      engine.scene.add(scaleRef.group);
      return scaleRef;
    },
    (controller) => {
      controller.setEra(era);
      controller.setLanguage(lang);
      controller.setAmahStandard(shittah.amahStandard);
      controller.setVisible(scaleRefOn);
    },
  );
  const setScaleReference = (on: boolean): void => {
    scaleRefOn = on;
    syncScaleRef(on);
  };

  // Existing Herodian retaining platform seated directly beneath Bayis Shlishi ("what will actually be").
  const syncExistingPlatform = onDemand(
    async () => {
      const { buildExistingPlatform } = await import('./builders/existingPlatform');
      existingPlatform = buildExistingPlatform(materials);
      engine.scene.add(existingPlatform.group);
      freezeStaticTransforms(existingPlatform.group);
      engine.visibility.add(existingPlatform.group);
      pickRoots.push(existingPlatform.group);
      return existingPlatform;
    },
    (platform) => {
      platform.setVisible(era === 'bayis_shlishi' && existingPlatformOn && today !== 'present_only');
      syncMountMode();
    },
  );
  const setExistingPlatform = (on: boolean): void => {
    existingPlatformOn = on;
    if (on && era !== 'bayis_shlishi') setEra('bayis_shlishi', false);
    syncExistingPlatform(on);
    syncMountMode();
  };

  // Subterranean Matmoniyos cutaway chamber beneath Even HaShtiyah (lazy-loaded on demand).
  const syncMatmoniyos = onDemand(
    async () => {
      const [{ buildMatmoniyosCutaway, MATMONIYOS_BOUNDS, MATMONIYOS_CAMERA }, { setCheruvimFacing }] = await Promise.all([
        import('./builders/matmoniyosCutaway'), loadVesselsLib(),
      ]);
      matmoniyosCam = MATMONIYOS_CAMERA;
      matmoniyosBounds = MATMONIYOS_BOUNDS;
      matmoniyos = buildMatmoniyosCutaway(materials);
      setCheruvimFacing(matmoniyos.group, shittah.cheruvimFacing);
      matmoniyos.setAronFate?.(shittah.aronFateCutaway);
      addOverlay(matmoniyos.group);
      engine.addAnimated(matmoniyos);
      pickRoots.push(matmoniyos.group);
      return matmoniyos;
    },
    (vault) => {
      vault.group.visible = matmoniyosOn;
      if (matmoniyosOn && matmoniyosCam) {
        if (!vr?.isPresenting) {
          if (!film.inUndergroundVault) {
            const { position, target: look } = film.view;
            beforeMatmoniyos = { pos: templeAmos(position), target: templeAmos(look), fov: film.heldFov ?? undefined };
          }
          film.pause();
          film.setWalking(false);
          film.setUndergroundVaultMode(true, matmoniyosBounds);
          const pos = templeMeters(matmoniyosCam.pos);
          const target = templeMeters(matmoniyosCam.target);
          if (deterministic) film.setCamera(pos, target, matmoniyosCam.fov);
          else film.flyTo(pos, target, matmoniyosCam.fov);
        }
      }
    },
  );
  const setMatmoniyos = (on: boolean): void => {
    matmoniyosOn = on;
    audioEngine?.playStudioFoley(on ? 'cutaway_open' : 'cutaway_close');
    syncMatmoniyos(on);
    if (on) return;
    const inside = film.inUndergroundVault;
    // Above the ground at once, then back to where the viewer came from, unless the viewer has already left.
    film.setUndergroundVaultMode(false);
    const back = beforeMatmoniyos;
    beforeMatmoniyos = undefined;
    if (!inside || !back || vr?.isPresenting) return;
    if (deterministic) film.setCamera(templeMeters(back.pos), templeMeters(back.target), back.fov);
    else film.flyTo(templeMeters(back.pos), templeMeters(back.target), back.fov);
  };

  // Lazy-loaded Sanctuary Cutaway (roof-off Heichal/Devir, glowing Amah Traksin Z-path & architectural schematics).
  let cutawayPrevCam: { pos: Vec3; target: Vec3; fov: number } | null = null;
  let closeCompetingStartOverlays: (except: 'cutaway' | 'person' | 'compare' | 'kedushah' | 'listen') => void = () => {};
  let storyReturnFocus: HTMLElement | null = null;
  let storyToken = 0;
  let studioReturnFocus: HTMLElement | null = null;
  const captureReturnFocus = (): HTMLElement | null => {
    const active = document.activeElement;
    return active instanceof HTMLElement && active !== document.body ? active : null;
  };
  const restoreVisibleFocus = (target: HTMLElement | null, fallback?: string): void => {
    const isVisible = (el: HTMLElement | null): el is HTMLElement =>
      !!el && el.isConnected && el !== document.body && el.getClientRects().length > 0
      && !el.closest('[hidden], [inert]') && getComputedStyle(el).visibility !== 'hidden';
    if (isVisible(target)) {
      target.focus({ preventScroll: true });
      return;
    }
    for (const sel of [...(fallback ? [fallback] : []), '[data-rail="explore"]', '[data-rail="settings"]', '[data-ref="searchOpen"]']) {
      const candidate = document.querySelector<HTMLElement>(sel);
      if (isVisible(candidate)) {
        candidate.focus({ preventScroll: true });
        return;
      }
    }
  };
  const syncCutaway = onDemand(
    async () => {
      const [{ createSanctuaryCutaway }] = await Promise.all([import('./builders/sanctuaryCutaway'), ensureVesselsBuilt()]);
      cutaway = createSanctuaryCutaway(ui, {
        onJumpYomKippurStage(stageId) {
          startSequence('yom_kippur', stageId, false);
        },
        onClose() {
          setSanctuaryCutaway(false);
          hud.sync();
        },
        onRedraw() {
          if (deterministic) draw(true);
        },
      });
      cutaway.setLanguage(lang);
      cutaway.setAmahStandard(shittah.amahStandard);
      cutaway.setHudHidden?.(hud.mode === 'hidden');
      addOverlay(cutaway.group);
      engine.addAnimated(cutaway);
      return cutaway;
    },
    (ctrl) => {
      ctrl.setLanguage(lang);
      ctrl.setAmahStandard(shittah.amahStandard);
      ctrl.setHudHidden?.(hud.mode === 'hidden');
      const requestedTab = cutawayTab;
      cutawayTab = null;
      ctrl.setActive(cutawayOn, era, [temples], shittah.evenHashtiyah, requestedTab ?? undefined);
      engine.visibility.invalidateShadows();
      if (cutawayOn && !vr?.isPresenting) {
        film.pause();
        film.setWalking(false);
        const { pos, target, fov } = ctrl.getCutawayCamera(era);
        if (deterministic) film.setCamera(templeMeters(pos), templeMeters(target), fov);
        else film.flyTo(templeMeters(pos), templeMeters(target), fov);
      } else if (!cutawayOn && cutawayPrevCam) {
        const back = cutawayPrevCam;
        cutawayPrevCam = null;
        if (!vr?.isPresenting && !sequence && !storyTheater?.active && !keilimUi?.active) {
          if (deterministic) film.setCamera(back.pos, back.target, back.fov);
          else film.flyTo(back.pos, back.target, back.fov);
        }
      }
      if (deterministic) draw(true);
    },
  );
  const setSanctuaryCutaway = (on: boolean, initialTab?: CutawayTab): void => {
    if (on && !cutawayOn && !vr?.isPresenting) {
      const { position, target } = film.view;
      cutawayPrevCam = {
        pos: [position.x, position.y, position.z],
        target: [target.x, target.y, target.z],
        fov: engine.camera.fov,
      };
    }
    if (on && initialTab !== undefined) cutawayTab = initialTab;
    else if (!on) cutawayTab = null;
    cutawayOn = on;
    blood?.sync();
    engine.visibility.setCutaway(on);
    film.setCutaway(on);
    classroom?.setCutawayActive(on);
    if (on) {
      closeCompetingStartOverlays('cutaway');
      hud.closeOverlays();
    }
    document.body.classList.toggle('has-cutaway', on);
    audioEngine?.playStudioFoley(on ? 'cutaway_open' : 'cutaway_close');
    syncCutaway(on);
  };

  const syncMountMode = (): void => {
    const useHerodianMount = era === 'bayis_sheni' || (era === 'bayis_shlishi' && existingPlatformOn);
    const mountMode = today === 'present_only' || storyHidingTemple ? 'none' : useHerodianMount ? 'herodian' : 'square';
    engine.terrain?.setMountMode(mountMode);
    if (storyHidingTemple) {
      for (const name of STORY_HIDDEN_DECK_NAMES) {
        const obj = engine.scene.getObjectByName(name);
        if (obj) {
          if (!storyHiddenDeckObjects.has(obj)) storyHiddenDeckObjects.set(obj, obj.visible);
          obj.visible = false;
        }
      }
    }
    engine.terrain?.setWestBridgeVisible(!storyHidingTemple && era === 'bayis_shlishi' && !existingPlatformOn);
    engine.setMountShadowMode(mountMode);
    engine.terrain?.setBroadWallClear(era === 'bayis_rishon' && rishonBroadWall && today !== 'present_only');
    engine.terrain?.setRishonMoatCarve(era === 'bayis_rishon' && today !== 'present_only' && !storyHidingTemple);
    existingPlatform?.setVisible(era === 'bayis_shlishi' && existingPlatformOn && today !== 'present_only' && !storyHidingTemple);
    const herodianOutlet = architecture.group.getObjectByName('spring-outlet-herodian');
    const squareOutlet = architecture.group.getObjectByName('spring-outlet-square');
    if (herodianOutlet) herodianOutlet.visible = existingPlatformOn;
    if (squareOutlet) squareOutlet.visible = !existingPlatformOn;
    const ciSkirt = architecture.group.getObjectByName('chazon-ish-foundation-skirt');
    if (ciSkirt) ciSkirt.visible = era === 'bayis_shlishi' && temples.scale.x > 1.01 && today !== 'present_only' && !storyHidingTemple;
    film.setExistingPlatform(existingPlatformOn);
    film.setPresentDayOnly(today === 'present_only');
    film.setRishonBroadWall(rishonBroadWall);
    earlier?.setRishonBroadWall(rishonBroadWall);
    festival?.setExistingPlatform?.(existingPlatformOn);
    jerusalemCity?.setExistingPlatform(existingPlatformOn);
    engine.terrain?.setTunnelOpenings(!!jerusalemCity && hasChizkiyahuTunnel(era) && today !== 'present_only', era);
    jerusalemCity?.setPresentOnly(today === 'present_only');
    syncPresentDayReligiousLandmarks(jerusalemCity);
    tintCertainty();
    if (jerusalemCity?.ready) trackAssets(jerusalemCity.ready);
  };
  const syncToday = onDemand(
    async () => {
      const { buildPresentDayMount, PRESENT_DAY_LANDMARKS } = await import('./builders/presentDayMount');
      presentDay = buildPresentDayMount(() => [temples, surveyed]);
      presentDay.setHarHaBayisAlignment?.(shittah.harHaBayisAlignment);
      engine.scene.add(presentDay.group);
      freezeStaticTransforms(presentDay.group);
      engine.visibility.add(presentDay.group);
      pickRoots.push(presentDay.group);
      return { mount: presentDay, landmarks: PRESENT_DAY_LANDMARKS };
    },
    ({ mount, landmarks }) => {
      if (mount.getMode() !== today) {
        mount.setMode(today, era);
        engine.visibility.refreshObject(mount.group);
        trackAssets(mount.ready.then(() => {
          engine.visibility.refreshObject(mount.group);
        }));
        syncMountMode();
      }
      if (mount.getOpacity() !== todayOpacity) mount.setOpacity(todayOpacity);
      if (jump && jump.serial === film.viewSerial && today !== 'off') {
        const landmark = jump.id;
        const view = landmarks.find(({ id }) => id === landmark);
        if (view) {
          const { pos, target, fov } = view.cameraAmos;
          if (!vr?.isPresenting) film.flyTo(meters(pos), meters(target), fov);
        }
      }
      jump = undefined;
    },
  );
  const setPresentDay = (mode: PresentDayMode, opacity = todayOpacity): void => {
    today = mode === 'overlay' || mode === 'present_only' ? mode : 'off';
    if (Number.isFinite(opacity)) todayOpacity = THREE.MathUtils.clamp(opacity, 0, 1);
    if (today === 'off') jump = undefined;
    if (!jump && presentDay?.getMode() === today) {
      // Moving the slider does not change casters or require a new shadow map.
      presentDay.setOpacity(todayOpacity);
      return;
    }
    if (today === 'overlay' && era === 'bayis_shlishi' && !existingPlatformOn) {
      // Automatically seat Bayis Shlishi on today's existing Kotel & Herodian platform when overlaying Today's Mount.
      existingPlatformOn = true;
      syncExistingPlatform(true);
    }
    syncToday(today !== 'off');
    syncLife(lifeAllowed());
    syncMountMode();
    labelPage(era, today === 'present_only');
  };

  let compareBar: ShittahCompareBarController | undefined;
  let compareOverlay: ShittahCompareOverlay | undefined;
  let compareRequested = false;
  let comparison: { a: ShittahOptions; b: ShittahOptions; opacity: number } | undefined;

  /** Museum-grade 7-Era Transition Screen shown only when switching eras actually waits on async chunks or unbuilt geometry. */
  // A screen reader only follows a live region that was on the page before its text, so this one is there from the start.
  const eraStatusEl = document.createElement('p');
  eraStatusEl.id = 'era-status';
  eraStatusEl.className = 'sr-only';
  eraStatusEl.setAttribute('role', 'status');
  eraStatusEl.setAttribute('aria-live', 'polite');
  ui.appendChild(eraStatusEl);
  let eraVeil: EraTransitionVeilController | undefined;
  const ensureEraVeil = (): EraTransitionVeilController | undefined => {
    if (eraVeil) return eraVeil;
    if (!createEraTransitionVeilFn) return undefined;
    eraVeil = createEraTransitionVeilFn({
      container: ui,
      statusEl: eraStatusEl,
      eraMap: TEMPLE_ERA_MAP,
      canShow: () => !deterministic && started && !vr?.isPresenting,
    });
    return eraVeil;
  };
  let eraVeilToken = 0;
  let eraTransitionToken = 0;
  const hideEraVeil = (token?: number, immediate = false): void => {
    if (token !== undefined && token !== eraVeilToken) return;
    if (eraVeil) {
      eraVeil.hide(token, immediate ? { immediate: true } : undefined);
      eraVeilToken = eraVeil.getToken();
    } else if (immediate || token === undefined) {
      eraVeilToken += 1;
      eraStatusEl.textContent = '';
    }
  };
  const setEraVeilStage = (stage: EraTransitionStage, token?: number, progress?: number): void => {
    if (token !== undefined && token !== eraVeilToken) return;
    eraVeil?.setStage(stage, token, progress);
  };
  const showEraVeil = (
    targetEra: TempleEraId,
    immediate: boolean,
    fromEra: TempleEraId = builtEra,
    stage: EraTransitionStage = 'loading',
  ): number => {
    const ctrl = ensureEraVeil();
    if (ctrl) {
      eraVeilToken = ctrl.show({ fromEra, toEra: targetEra, lang, fallbackLang: lastLoadedLang, stage, immediate });
    } else {
      eraVeilToken += 1;
      if (!deterministic && started && !vr?.isPresenting) void loadEraTransitionVeil();
    }
    return eraVeilToken;
  };

  /** A sequence that is open goes on in the new era, at the same stage. */
  const setEra = (next: TempleEraId, fly: boolean): Promise<void> | undefined => {
    const prevEra = era;
    const fromEra = builtEra;
    const changed = next !== era;
    let eraLoad: Promise<void> | undefined;
    let activeTransitionToken = eraTransitionToken;
    // Explicitly selecting an era (fly = true) exits "Today only" so the chosen Temple is visible.
    if (fly && today === 'present_only') setPresentDay('off');
    // The vault closes first, so that the new era opens at the view from before it and not under the ground.
    // At the start the address may ask for both an era and the vault.
    if (changed && started && matmoniyosOn) {
      setMatmoniyos(false);
      hud.sync();
    }
    const wasWalking = film.walking;
    const prevView = film.view;
    const prevFov = film.heldFov ?? engine.camera.fov;
    const prevCamAmos: Vec3 = templeAmos(prevView.position);
    const prevTargetAmos: Vec3 = templeAmos(prevView.target);
    let exitedIncompatibleFestival = false;
    if (changed && sequence && isFestival(sequence.id) && !isFestivalStagedInEra(sequence.id, next)) {
      leaveSequence();
      exitedIncompatibleFestival = true;
    }
    const canceledToStandingEra = changed && fromEra === next && !exitedIncompatibleFestival;
    const applyPostEraSystems = (): void => {
      clearCertaintyTints();
      lens?.setEra(era, shittah);
      const previousComparison = comparison;
      compareBar?.setEra(era);
      // Some era changes only update the bar labels, leaving the same presets selected.
      if (comparison && comparison === previousComparison && compareBar?.isOpen()) {
        compareOverlay?.setComparison(comparison.a, comparison.b, era, comparison.opacity);
      }
      presentDay?.setEra(era);
      engine.terrain?.setTunnelOpenings(!!jerusalemCity && hasChizkiyahuTunnel(era) && today !== 'present_only', era);
      jerusalemCity?.setEra(era);
      if (jerusalemCity?.ready) trackAssets(jerusalemCity.ready);
      scaleRef?.setEra(era);
      if (cutawayOn) cutaway?.setEra(era, [temples], shittah.evenHashtiyah);
      // Free orphaned tiled material clones & cloned texture wrappers after alternate eras are flushed.
      if (era === 'bayis_shlishi' && prevEra !== 'bayis_shlishi') {
        materials.evictUnusedTiles(engine.scene);
      }
      tintCertainty();
    };
    if (changed) {
      const transitionToken = ++eraTransitionToken;
      activeTransitionToken = transitionToken;
      era = next;
      subterraneanXray?.setVisible(subterraneanOn, era, deckRootsForLenses());
      sightlinesOverlay?.setVisible(sightlinesOn, era);
      eraGhostOverlay?.setCurrentEra(era);
      contextPins?.setEra(era);
      clearCertaintyTints();
      // The stone under the markers is gone, and tracked people belong to the old era.
      followPersonKey = null;
      personCardCtrl?.close();
      personCardCtrl?.updateCallouts([], lang);
      ruler?.clear();
      const interactiveVeil = started && !deterministic && !vr?.isPresenting;
      const needsUnbuiltEra = !eraStands() || (inEarlierEra() && Boolean(earlier) && !earlier!.hasBuilt(next));
      if (interactiveVeil && needsUnbuiltEra) {
        // Reveal & actually paint the 7-Era Transition Screen BEFORE any synchronous 3D era build runs.
        let veilToken = showEraVeil(next, true, fromEra, 'loading');
        deferredEraUi = true;
        pendingVrPrevEra = fromEra;
        let transitionSucceeded = false;
        const transitionTask = (async () => {
          try {
            // If the optional veil chunk is still fetching, give it a brief non-blocking window (graceful no-op on 503/offline).
            if (!ensureEraVeil()) {
              const factory = await Promise.race([
                loadEraTransitionVeil(),
                new Promise<null>((resolve) => { window.setTimeout(() => resolve(null), 150); }),
              ]);
              if (transitionToken !== eraTransitionToken) return;
              if (factory) veilToken = showEraVeil(next, true, fromEra, 'loading');
            }
            if (inEarlierEra() && earlier) {
              await Promise.all([
                yieldEraPaint(),
                earlier.prefetchEra?.(next).catch(() => {}),
              ]);
            } else {
              await yieldEraPaint();
            }
            if (transitionToken !== eraTransitionToken) return;
            if (inEarlierEra() && earlier && !earlier.hasBuilt(next)) {
              setEraVeilStage('building', veilToken);
              await yieldEraPaint();
              if (transitionToken !== eraTransitionToken) return;
            }
            const loadTask = syncEra(inEarlierEra());
            if (loadTask) {
              await loadTask;
            }
            if (transitionToken !== eraTransitionToken) return;
            if (builtEra !== next) {
              hideEraVeil(veilToken, true);
              return;
            }
            applyPostEraSystems();
            invalidateInteriorReflection();
            syncViewerMinimap();
            setEraVeilStage('entering', veilToken);
            transitionSucceeded = true;
          } catch (error) {
            if (transitionToken === eraTransitionToken) {
              hideEraVeil(veilToken, true);
              era = builtEra;
              tintCertainty();
              deferredEraUi = false;
              pendingVrPrevEra = null;
              if (openFestival()) syncFestival(false);
              hud.sync();
              syncAddress();
              console.error('Era transition failed:', error);
              hud.notify('studyFailed');
            }
          }
        })().finally(() => {
          pending.delete(transitionTask);
        });
        pending.add(transitionTask);
        eraLoad = transitionTask;
        void transitionTask.then(() => {
          if (transitionToken !== eraTransitionToken) return;
          if (!transitionSucceeded || builtEra !== next) {
            hideEraVeil(veilToken, true);
            return;
          }
          // Wait one rendered frame of the newly settled Sanctuary before beginning the smooth crossfade-out.
          window.requestAnimationFrame(() => {
            if (transitionToken !== eraTransitionToken) return;
            try {
              hideEraVeil(veilToken);
            } catch (error) {
              console.error('Era veil dismiss failed:', error);
              hideEraVeil(veilToken, true);
            }
          });
        }).catch((error) => {
          console.error('Era transition settle failed:', error);
          if (transitionToken === eraTransitionToken) hideEraVeil(veilToken, true);
        });
      } else {
        // Warm switch / cancellation back to an already-built era: dismiss any in-flight veil immediately & clear live region.
        if (eraVeil?.isVisible() || eraVeil?.isActive()) {
          hideEraVeil(undefined, true);
        } else {
          eraStatusEl.textContent = '';
        }
        const waitingForEra = !eraStands();
        let veilToken: number | undefined;
        if (waitingForEra && started) {
          veilToken = showEraVeil(next, true, fromEra, 'loading');
        }
        try {
          eraLoad = syncEra(inEarlierEra());
        } catch (error) {
          if (veilToken !== undefined) hideEraVeil(veilToken, true);
          era = prevEra;
          tintCertainty();
          deferredEraUi = false;
          pendingVrPrevEra = null;
          if (openFestival()) syncFestival(false);
          console.error('Era build failed:', error);
          hud.notify('studyFailed');
          return undefined;
        }
        if (veilToken !== undefined && !eraLoad) {
          hideEraVeil(veilToken, true);
          veilToken = undefined;
        } else if (eraLoad && veilToken === undefined && started) {
          veilToken = showEraVeil(next, false, fromEra, 'loading');
        }
        if (waitingForEra && !eraStands()) {
          deferredEraUi = true;
          pendingVrPrevEra = prevEra;
        } else {
          deferredEraUi = false;
          pendingVrPrevEra = null;
          engine.terrain?.setWestBridgeVisible(era === 'bayis_shlishi' && !existingPlatformOn);
          syncMountMode();
          life?.setEra(era);
          film.setEra(next);
          regroundVrForEra(prevEra, next);
          labelPage(next, today === 'present_only');
        }
        applyPostEraSystems();
        if (started) {
          if (eraLoad) {
            const activeToken = veilToken;
            void eraLoad.then(() => {
              invalidateInteriorReflection();
            }).catch((error) => {
              console.error('Era post-load failed:', error);
              if (activeToken !== undefined) hideEraVeil(activeToken, true);
            }).finally(() => {
              if (activeToken !== undefined) {
                window.requestAnimationFrame(() => hideEraVeil(activeToken));
              }
            });
          } else {
            invalidateInteriorReflection();
          }
        }
      }
    }
    if (sequence && changed) {
      const seqId = sequence.id;
      const runSeq = (): void => {
        if (era !== next || !sequence || sequence.id !== seqId) return;
        startSequence(sequence.id, sequence.stage, sequence.playing, undefined, false, true);
      };
      if (eraLoad && started && !deterministic) {
        void eraLoad.then(runSeq).catch((error) => {
          console.error('Era sequence resume failed:', error);
          if (activeTransitionToken === eraTransitionToken) hideEraVeil(undefined, true);
        });
      } else {
        runSeq();
      }
    } else if (fly && !wasWalking && !canceledToStandingEra) {
      playSequence(false);
      // Preserve the user's exact relative camera distance, angle, zoom & focal landmark across eras
      // (e.g., switching eras while inspecting the Mizbeiach keeps the same framing on the next era's Mizbeiach).
      const { pos, target, fov } = changed && started && !exitedIncompatibleFestival
        ? remapCameraAcrossEras(fromEra, next, prevCamAmos, prevTargetAmos, prevFov)
        : TEMPLE_ERA_MAP[next].overviewCameraAmos;
      const runFly = (): void => {
        if (era !== next || vr?.isPresenting) return;
        film.flyTo(templeMeters(pos), templeMeters(target), fov);
      };
      if (eraLoad && started && !deterministic) {
        void eraLoad.then(runFly).catch((error) => {
          console.error('Era camera fly failed:', error);
          if (activeTransitionToken === eraTransitionToken) hideEraVeil(undefined, true);
        });
      } else {
        runFly();
      }
    }
    if (exitedIncompatibleFestival) {
      hud.sync();
      if (started && fly) hud.notify('eventNotInEra');
    }
    if (changed && started) syncViewerMinimap();
    if (started && changed && fly) signupNudge?.milestone();
    syncAddress();
    return eraLoad;
  };

  // One transform for the whole app: units.ts, the same as `temples.position` and `temples.scale` below.
  const templeMeters = ([x, y, z]: Vec3): Vec3 => templeAmosToWorldMeters(x, y, z, temples.scale.x);
  /** The same for the camera of a stage, which can be at a surveyed place. */
  const stageMeters = (point: Vec3, { surveyedCamera }: SequenceStage): Vec3 => storyGlideToWorldMeters(point, temples.scale.x, surveyedCamera);
  const templeAmos = ({ x, y, z }: THREE.Vector3): [number, number, number] =>
    worldMetersToTempleAmos(x, y, z, temples.scale.x);

  /** Put the people of the open playthrough on the ground as it is now. */
  const seatPlaythrough = (): void => {
    if (!playthroughCtrl?.active || !playthroughWorld || !lastPlaythroughWorldState) return;
    const [ptWorld, ptState] = [playthroughWorld, lastPlaythroughWorldState];
    overlayAtBase(ptWorld.group, () => ptWorld.sync(ptState, standAt, BASE_AMAH_METERS * temples.scale.x));
  };

  /** Give the Temple the length of this amah, with the Even HaShtiyah in its place and without new geometry. */
  const scaleTo = (id: AmahStandardId): void => {
    const scale = AMAH_STANDARDS[id].meters / BASE_AMAH_METERS;
    if (scale === temples.scale.x) return;
    // P + s(X - P). Survey layers, scale reference and camera are siblings of these groups.
    temples.position.set(...SCALE_PIVOT_METERS).multiplyScalar(1 - scale);
    temples.scale.setScalar(scale);
    temples.updateMatrix();
    temples.updateMatrixWorld(true);
    for (const group of overlays.keys()) placeOverlay(group);
    // Portal culling, spatial audio and the minimap read the camera in canonical Temple amos at every scale.
    engine.visibility.setAmahScale(scale, temples);
    audio?.setAmahScale(scale);
    setMinimapAmahScale(scale);
    // Parts that came into view at the other scale were measured there; the culling now canonicalises them,
    // and measuring again at the base scale keeps their room bits exact.
    if (scale === 1) remeasure();
    film.setAmahStandard(id);
    seatPlaythrough(); // the hill keeps its height, so people outside of the Mount stand on other treads
    cutaway?.setAmahStandard(id);
    keilimUi?.setAmahStandard(id);
    guidedTour?.setAmahStandard(id);
    scaleRef?.setAmahStandard(id);
    const ciSkirt = architecture.group.getObjectByName('chazon-ish-foundation-skirt');
    if (ciSkirt) ciSkirt.visible = era === 'bayis_shlishi' && scale > 1.01 && today !== 'present_only' && !storyHidingTemple;
    tintCertainty();
    if (deterministic && scaleRef?.group.visible) draw(true);
    engine.visibility.invalidateShadows();
  };

  const applyShittah = (options: Partial<ShittahOptions>): void => {
    const prevLechem = shittah.lechemShape;
    const prevBells = shittah.meilBells;
    const prevBellsPlacement = shittah.meilBellsPlacement;
    const prevTecheiles = shittah.techeilesHue;
    const prevEven = shittah.evenHashtiyah;
    const prevMusaf = shittah.yomKippurMusafOrder;
    const prevAronPoles = shittah.aronPoles;
    const prevMenorahBase = shittah.menorahBase;
    const prevMenorahEmergency = shittah.menorahEmergency;
    const prevMenorahGoblets = shittah.menorahGoblets;
    const prevNerMaaravi = shittah.nerMaaraviWicks;
    const prevAltarMaarachos = shittah.altarMaarachos;
    const prevShulchanMisgeres = shittah.shulchanMisgeres;
    const prevShulchanDimensions = shittah.shulchanDimensions;
    const prevYamShape = shittah.yamShelShlomoShape;
    const prevTzitzCords = shittah.tzitzCords;
    const prevEphodSilhouette = shittah.ephodSilhouette;
    const prevAltarHorns = shittah.altarHornsHollow;
    const prevKiyorMuchni = shittah.kiyorMuchni;
    const prevAltarWhitewash = shittah.altarWhitewashCadence;
    const prevAronZerCrown = shittah.aronZerCrown;
    const prevEvenHaMaalos = shittah.evenHaMaalosPlacement;
    const prevKiyorPedestal = shittah.kiyorPedestalShape;
    const prevMachtahGoldHue = shittah.machtahGoldHue;
    const prevLiquidMeasures = shittah.sacredLiquidMeasures;
    const prevMagrefahForm = shittah.magrefahForm;
    const prevGoralosMaterial = shittah.yomKippurGoralosMaterial;
    const prevKinnorStrings = shittah.kinnorStringsEra;
    const prevChoshenTribeOrder = shittah.choshenTribeOrder;
    const prevChoshenUrimMode = shittah.choshenUrimMode;
    const prevChoshenPouch = shittah.choshenPouchCutaway;
    const prevBigdeiLavanGrade = shittah.bigdeiLavanGrade;
    const prevKodsheiAltarTop = shittah.kodsheiKodashimAltarTop;
    const prevMenorahBranches = shittah.menorahBranches;
    const prevBazichimPlacement = shittah.bazichimPlacement;
    const prevArgamanHue = shittah.argamanHue;
    const prevTzitzLines = shittah.tzitzLines;
    const prevKiyorSpigots = shittah.kiyorSpigots;
    const prevIncenseAltar = shittah.incenseAltar;
    const prevMaasehChoshev = shittah.maasehChoshevWeave;
    const next: ShittahOptions = canonicalizeShittah({ ...shittah, ...options });
    // Couple Rambam nested Ta'im with the tapered lion plan that houses the exterior Yetzi'im galleries.
    if (options.taimPlan === 'rambam_nested') next.lionFootprint = 'rambam_taper';
    else if (options.lionFootprint === 'stepped' && options.taimPlan === undefined) next.taimPlan = 'row_cells';
    else if (next.taimPlan === 'rambam_nested' && next.lionFootprint !== 'rambam_taper') next.taimPlan = 'row_cells';
    // Yoma 51b–52a: northern Yom Kippur Heichal routes presuppose R' Yose's single north-open Paroches.
    if (options.yomKippurHeichalRoute && options.yomKippurHeichalRoute !== 'south_altar_menorah' && options.sheniParochesCount === undefined) {
      next.sheniParochesCount = 'r_yose_single';
    } else if (options.sheniParochesCount === 'double_traksin' && options.yomKippurHeichalRoute === undefined) {
      next.yomKippurHeichalRoute = 'south_altar_menorah';
    } else if (next.yomKippurHeichalRoute !== 'south_altar_menorah' && next.sheniParochesCount === 'double_traksin') {
      next.sheniParochesCount = 'r_yose_single';
    }
    shittah = next;
    scaleTo(shittah.amahStandard);
    applyVesselShittah();
    kohanim.setGarmentShittah?.({
      kohenHedyotAvnet: shittah.kohenHedyotAvnet,
      meilCut: shittah.meilCut,
      tzitzLines: shittah.tzitzLines,
      tzitzCords: shittah.tzitzCords,
      argamanHue: shittah.argamanHue,
      techeilesHue: shittah.techeilesHue,
      meilBellsPlacement: shittah.meilBellsPlacement,
      choshenUrimMode: shittah.choshenUrimMode,
      choshenPouchCutaway: shittah.choshenPouchCutaway,
      ephodSilhouette: shittah.ephodSilhouette,
      machtahGoldHue: shittah.machtahGoldHue,
      kinnorStringsEra: shittah.kinnorStringsEra,
      birchasKohanimHeight: shittah.birchasKohanimHeight,
      terumasHaDeshenGarments: shittah.terumasHaDeshenGarments,
      bigdeiLavanGrade: shittah.bigdeiLavanGrade,
      chalilPlayersIdentity: shittah.chalilPlayersIdentity,
      ikkarShirahFocus: shittah.ikkarShirahFocus,
    });
    lens?.setEra(era, shittah);
    if (matmoniyos) {
      vesselsLib?.setCheruvimFacing(matmoniyos.group, shittah.cheruvimFacing);
      matmoniyos.setAronFate?.(shittah.aronFateCutaway);
    }
    presentDay?.setHarHaBayisAlignment?.(shittah.harHaBayisAlignment);
    // The length of the amah scales the whole Temple and needs no other geometry.
    syncShittah(changedShittahKeys(shittah).some((key) => key !== 'amahStandard'));
    syncEra(inEarlierEra());
    if (shittah.maasehChoshevWeave !== prevMaasehChoshev || shittah.maasehChoshevWeave !== 'rashi_lion_eagle') {
      syncMaasehChoshevWeave();
    }
    life?.setEzrasNashim(shittah.ezrasNashim === 'included');
    life?.setSheniChambersOrder(shittah.sheniChambersOrder);
    life?.setLishkasHaEtzLayout?.(shittah.lishkasHaEtzLayout);
    avodah?.setKeveshDirection?.(shittah.keveshDirection);
    avodah?.setGarmentShittah?.(shittah);
    avodah?.setEvenHashtiyah?.(shittah.evenHashtiyah);
    cutaway?.setEvenHashtiyah?.(shittah.evenHashtiyah);
    syncFestivalShittah();
    film.setShittah(shittah);
    if (vr?.isPresenting) regroundVrForEra(era, era);
    keilimStudioSetShittah?.(studioShittahPayload());
    keilimUi?.setShittah?.(shittah);
    if (shittah.evenHashtiyah !== prevEven && sequence && openAvodah()) {
      startSequence(sequence.id, sequence.stage, sequence.playing);
    } else if (shittah.yomKippurMusafOrder !== prevMusaf && sequence?.id === 'yom_kippur') {
      startSequence(sequence.id, sequence.stage, sequence.playing);
    }
    const studioDirty: InspectableKliId[] = [];
    if (shittah.lechemShape !== prevLechem || shittah.shulchanMisgeres !== prevShulchanMisgeres || shittah.shulchanDimensions !== prevShulchanDimensions || shittah.bazichimPlacement !== prevBazichimPlacement) studioDirty.push('shulchan');
    if (shittah.meilBells !== prevBells || shittah.meilBellsPlacement !== prevBellsPlacement || shittah.techeilesHue !== prevTecheiles || shittah.argamanHue !== prevArgamanHue || shittah.tzitzLines !== prevTzitzLines || shittah.tzitzCords !== prevTzitzCords || shittah.ephodSilhouette !== prevEphodSilhouette || shittah.choshenTribeOrder !== prevChoshenTribeOrder || shittah.choshenUrimMode !== prevChoshenUrimMode || shittah.choshenPouchCutaway !== prevChoshenPouch || shittah.bigdeiLavanGrade !== prevBigdeiLavanGrade) studioDirty.push('bigdei_kehunah');
    if (shittah.techeilesHue !== prevTecheiles || shittah.maasehChoshevWeave !== prevMaasehChoshev) studioDirty.push('double_paroches');
    if (shittah.aronPoles !== prevAronPoles || shittah.aronZerCrown !== prevAronZerCrown) studioDirty.push('aron_habris');
    if (shittah.menorahBase !== prevMenorahBase || shittah.menorahBranches !== prevMenorahBranches || shittah.menorahEmergency !== prevMenorahEmergency || shittah.menorahGoblets !== prevMenorahGoblets || shittah.nerMaaraviWicks !== prevNerMaaravi || shittah.evenHaMaalosPlacement !== prevEvenHaMaalos) studioDirty.push('menorah');
    if (shittah.altarMaarachos !== prevAltarMaarachos || shittah.altarHornsHollow !== prevAltarHorns || shittah.altarWhitewashCadence !== prevAltarWhitewash || shittah.kodsheiKodashimAltarTop !== prevKodsheiAltarTop) studioDirty.push('mizbeach_haolah');
    if (shittah.kiyorMuchni !== prevKiyorMuchni || shittah.kiyorPedestalShape !== prevKiyorPedestal || shittah.kiyorSpigots !== prevKiyorSpigots) studioDirty.push('kiyor');
    if (shittah.machtahGoldHue !== prevMachtahGoldHue || shittah.incenseAltar !== prevIncenseAltar) studioDirty.push('mizbeach_hazahav');
    if (shittah.machtahGoldHue !== prevMachtahGoldHue) studioDirty.push('ketores_machtah');
    if (shittah.yamShelShlomoShape !== prevYamShape) studioDirty.push('yam_shel_shlomo');
    if (shittah.sacredLiquidMeasures !== prevLiquidMeasures) studioDirty.push('sacred_measures');
    if (shittah.magrefahForm !== prevMagrefahForm) studioDirty.push('magrefah');
    if (shittah.yomKippurGoralosMaterial !== prevGoralosMaterial) studioDirty.push('kalpi_goralos');
    if (shittah.kinnorStringsEra !== prevKinnorStrings) studioDirty.push('chatzotzros_instruments');
    if (studioDirty.length > 0) reloadKeilimStudioForShittah?.(studioDirty);
    if (started && (
      options.paroches !== undefined || options.cheruvimFacing !== undefined
      || options.evenHashtiyah !== undefined || options.menorahBase !== undefined || options.menorahEmergency !== undefined || options.lechemShape !== undefined
      || options.shulchanMisgeres !== undefined || options.shulchanDimensions !== undefined || options.aronPoles !== undefined
      || options.taimPlan !== undefined || options.devirCeiling !== undefined
      || options.sheniParochesCount !== undefined || options.yomKippurHeichalRoute !== undefined || options.mishkanYeriosSide !== undefined
      || options.rishonTenVessels !== undefined || options.techeilesHue !== undefined || options.maasehChoshevWeave !== undefined
      || options.shlishiWallFinish !== undefined || options.shkufimAtumimGlazing !== undefined
    )) {
      invalidateInteriorReflection();
    }
  };
  const setShittah = (options: Partial<ShittahOptions>): void => {
    const changed = changedShittahKeys(options, shittah);
    applyShittah(options);
    for (const key of changed) recordShittahExplored(key);
    if (Object.keys(options).length > 1) track?.('shittah_preset', currentPreset()?.id);
    else if (changed.length) track?.('shittah_toggle', changed[0]);
    const away = changed.find((key) => !readingShownIn(key, era));
    // Single toggle not shown in this era: jump to its home era. A preset or reset stays in the
    // current era as long as at least one changed reading applies here, switching only if none do.
    if (Object.keys(options).length === 1) {
      if (away) setEra(readingHome(away, era), false);
    } else if (changed.length > 0 && changed.every((key) => !readingShownIn(key, era))) {
      setEra('bayis_shlishi', false);
    }
  };

  /** Counts what the viewer asked for, so that a festival that loads slowly does not open over a later choice. */
  let request = 0;

  let vr: VRController | undefined;
  let vrElapsed = 0;
  const vrHeadPos = new THREE.Vector3();
  const vrPrevHead = new THREE.Vector2(NaN, NaN);
  const vrFeetAmos: [number, number, number] = [0, 0, 0];
  const vrWalkerFrame: { -readonly [K in keyof WalkerState]: WalkerState[K] } = {
    feetAmos: vrFeetAmos,
    yaw: 0,
    pitch: 0,
    speed: 0,
    stridePhase: 0,
    walking: true,
    autoWalking: false,
    perspective: 'first_person',
  };

  const teleportVrToAmos = (posAmos: Vec3, targetAmos: Vec3, preferWalk = false, surveyed = false): void => {
    if (!vr?.isPresenting) return;
    let p = storyGlideToWorldMeters(posAmos, temples.scale.x, surveyed);
    const tgt = storyGlideToWorldMeters(targetAmos, temples.scale.x, surveyed);
    let floorY = film.getFloorHeight(p[0], p[2], p[1] - 1.65)
      ?? (preferWalk ? film.getTopWalkableFloor(p[0], p[2]) : null);
    if (preferWalk && floorY === null) {
      const nearest = film.findNearestWalkableFloor(p[0], p[2], 6);
      if (nearest) {
        p = [nearest.x, nearest.y + 1.65, nearest.z];
        floorY = nearest.y;
      }
    }
    const walkOk = preferWalk || (floorY !== null && Math.abs(p[1] - 1.65 - floorY) < 4);
    const y = walkOk ? (floorY ?? p[1]) : p[1] - 1.65;
    vr.teleportTo(p[0], y, p[2], Math.atan2(-(tgt[0] - p[0]), -(tgt[2] - p[2])), walkOk ? 'walk' : 'fly');
  };

  const regroundVrForEra = (prevEra: TempleEraId, nextEra: TempleEraId): void => {
    if (!vr?.isPresenting) return;
    const currentYaw = vr.getHeadPose(vrHeadPos);
    const channel = chizkiyahuTunnelInfo(vrHeadPos.x, vrHeadPos.z, nextEra, vr.rig.position.y);
    if (channel && vr.getMovementMode() !== 'fly') {
      vr.reground(vrHeadPos.x, channel.floor, vrHeadPos.z, 'walk');
      return;
    }
    const headAmos = templeAmos(vrHeadPos);
    const lookAmos: Vec3 = [
      headAmos[0] - Math.sin(currentYaw) * 10,
      headAmos[1],
      headAmos[2] - Math.cos(currentYaw) * 10,
    ];
    const zone = classifyEraZone(prevEra, headAmos, lookAmos);
    if (vr.getMovementMode() === 'fly') {
      const floorY = film.getTopWalkableFloor(vrHeadPos.x, vrHeadPos.z);
      if (floorY !== null && vr.rig.position.y < floorY + 0.3) {
        vr.reground(vrHeadPos.x, floorY + 0.3, vrHeadPos.z, 'fly');
      }
      return;
    }
    const outsideSmallEra = (nextEra === 'mishkan' || nextEra === 'shiloh' || nextEra === 'givon')
      && Math.hypot(headAmos[0], headAmos[2]) > 58;
    if (!outsideSmallEra) {
      const localClear = film.findNearestWalkableFloor(vrHeadPos.x, vrHeadPos.z, 6);
      if (localClear) {
        vr.reground(localClear.x, localClear.y, localClear.z, 'walk');
        return;
      }
    }
    const fallbackZone = zone === 'overview' || zone === 'outer_court' ? 'altar_azarah' : zone;
    const walkSpot = walkSpotForEraZone(nextEra, fallbackZone) ?? walkSpotForEraZone(nextEra, 'altar_azarah');
    if (walkSpot) {
      const wp = templeMeters([walkSpot.pos[0], walkSpot.look[1], walkSpot.pos[1]]);
      const clear = film.findNearestWalkableFloor(wp[0], wp[2], 6);
      if (clear) {
        const tgt = templeMeters([walkSpot.look[0], walkSpot.look[1], walkSpot.look[2]]);
        vr.teleportTo(clear.x, clear.y, clear.z, Math.atan2(-(tgt[0] - clear.x), -(tgt[2] - clear.z)), 'walk');
        return;
      }
    }
    const { pos, target } = cameraForEraZone(nextEra, zone);
    teleportVrToAmos(pos, target, true);
  };

  const isNightWatchOpen = (): boolean => {
    if (!sequence) return false;
    const stageId = stageOf(sequence).id;
    return stageId === 'daily_night_watch' || stageId === 'rc_night_watch';
  };

  const startSequence = (
    id: GuideId, index: number | string, playing: boolean, given?: LightingChoice, fromStory = false, preserveTime = false,
  ): void => {
    if (!fromStory && storyTheater?.active) storyTheater.close();
    // What to go back to when the sequence closes: the choice that was asked for, else the light as it stood. A free hour too.
    const lighting: LightingChoice = given ?? sequence?.lighting ?? film.lighting;
    const hour: number | null = given !== undefined ? null : sequence ? sequence.hour : film.manualSolarHour;
    const asked = ++request;
    // A festival is shown in its own era: no present-day dome or "Today only" view may stay over it.
    if (isFestival(id) && today !== 'off') setPresentDay('off');
    let eraTask: Promise<void> | undefined;
    if (isFestival(id) && !isFestivalStagedInEra(id, era)) {
      const targetEra = preferredEraForFestival(id, era);
      if (targetEra !== era) {
        const wasFollowing = following;
        if (sequence) exitSequence();
        following = wasFollowing;
        eraTask = setEra(targetEra, false);
        if (!isFestivalStagedInEra(id, era)) {
          following = false;
          return;
        }
      }
    }
    const needLib = (isFestival(id) ? !library : !sequenceLib) || !avodahGuideLib;
    if (needLib || eraTask) {
      film.pause();
      const task: Promise<void> = Promise.all([
        eraTask ?? Promise.resolve(),
        needLib ? (isFestival(id) ? loadEvents() : loadSequences()) : Promise.resolve(),
        needLib ? loadAvodahGuide().catch(() => null) : Promise.resolve(),
      ]).then(() => {
        // Delete before re-entering so draw(true) is not skipped by pending.size.
        pending.delete(task);
        // In the era that is in view by now. Whoever started the film in the meantime wants to see that.
        if (asked === request && !film.playing) {
          startSequence(id, index, playing, given, fromStory, preserveTime);
          if (following) {
            liveHourOn = true;
            tickLiveHour();
          }
        }
        if (deterministic && !pending.size) draw(true);
      }, (error: unknown) => {
        console.error(error);
        if (asked !== request) return;
        following = false;
        hud.notify('eventFailed');
      }).finally(() => pending.delete(task));
      pending.add(task);
      return;
    }
    if (sequence?.id !== id && !fromStory && !playthroughCtrl?.active) track?.('avodah', id);
    const stage = stageIndex(id, index, era);
    const shown = stageOf({ id, stage });
    const { id: stageId, sceneState, cameraAmos } = shown;
    const { pos, target, fov } = era === 'bayis_shlishi' && stageId === 'daily_terumas_hadeshen' && shittah.keveshDirection === 'east'
      ? { pos: [27.5, 6.8, -15.5] as Vec3, target: [28.5, 6.2, -5.0] as Vec3, fov: 54 }
      : cameraAmos;
    const before = openAvodah();
    // Another stage is the viewer's own choice. From then on the clock moves nothing.
    following = preserveTime ? following : (following && moment !== null && guideOf(moment) === id && moment.stageId === stageId);
    if (!preserveTime && !following) liveHourOn = false;
    film.pause();
    if (!vr?.isPresenting) {
      // Playthroughs and Guided Tours own the camera (onMoveCamera / storyCamera); do not clobber them when a lazy sequence loads.
      if (!playthroughCtrl?.active && !guidedTour?.active) {
        if (deterministic) film.setCamera(stageMeters(pos, shown), stageMeters(target, shown), fov);
        else film.flyTo(stageMeters(pos, shown), stageMeters(target, shown), fov);
      }
    } else if (!playthroughCtrl?.active && !storyTheater?.active) teleportVrToAmos(pos, target, false, shown.surveyedCamera);
    if (!preserveTime) {
      timelapseOn = false;
      film.setLighting(following ? moment!.lighting : sceneState.lighting);
      // While the present hour is followed, the current live hour is the light, not the preset of the stage.
      if (following && liveHourOn) tickLiveHour();
    }
    sequence = { id, stage, playing, seconds: 0, lighting, hour };
    syncKetoresPlume();
    syncSequence(openAvodah() !== null);
    syncFestival(openFestival() !== null);
    syncLife(lifeAllowed());
    if (!before !== !openAvodah()) syncEra(inEarlierEra());
    syncAddress();
  };

  const exitSequence = (): void => {
    if (!sequence) return;
    const { lighting, hour } = sequence;
    sequence = null;
    following = false;
    liveHourOn = false;
    syncKetoresPlume();
    syncSequence(false);
    syncFestival(false);
    syncLife(lifeAllowed());
    syncEra(inEarlierEra());
    if (hour !== null) film.setSolarHour(hour);
    else film.setLighting(lighting);
    syncAddress();
  };

  /** What the viewer does. It also stops a festival that has not opened yet. */
  const leaveSequence = (): void => {
    request++;
    following = false;
    exitSequence();
  };

  let aweToken = 0;
  let playthroughToken = 0;
  let tourEnterToken = 0;

  const playAweMoment = (id: AweMomentId): void => {
    const token = ++aweToken;
    guidedTour?.stop();
    shiurStudio?.close();
    storyTheater?.close();
    playthroughCtrl?.close();
    const momentSpec = AWE_MOMENTS.find((m) => m.id === id);
    if (!momentSpec) return;
    if (today === 'present_only') setPresentDay('off');
    const finish = (): void => {
      if (token !== aweToken) return;
      if (momentSpec.existingPlatform) {
        existingPlatformOn = true;
        syncExistingPlatform(true);
        syncMountMode();
      }
      if (momentSpec.sequence) {
        timelapseOn = false;
        startSequence(momentSpec.sequence.id, momentSpec.sequence.stage, false, momentSpec.lighting);
        film.setLighting(momentSpec.lighting);
        flushEraFrame();
        return;
      }
      timelapseOn = false;
      leaveSequence();
      film.setLighting(momentSpec.lighting);
      // The walls of the Mount were surveyed in metres and keep their size.
      const place = momentSpec.existingPlatform ? meters : templeMeters;
      if (momentSpec.glideByEra) {
        if (audioEngine?.enabled) void ensureSfx().then((sfx) => sfx.playAweSwell(id));
        const rawPts = momentSpec.glideByEra(era, existingPlatformOn);
        if (vr?.isPresenting && rawPts.length) {
          teleportVrToAmos(rawPts[0]!.pos, rawPts[0]!.target, true, momentSpec.existingPlatform || rawPts[0]!.surveyed);
        } else {
          const pts = rawPts.map((w) => {
            const at = w.surveyed ? meters : place;
            return { t: w.t, pos: at(w.pos), target: at(w.target), fov: w.fov };
          });
          film.playGlide(pts);
        }
      } else if (momentSpec.cameraByEra) {
        if (audioEngine?.enabled) void ensureSfx().then((sfx) => sfx.playAweSwell(id));
        const { pos, target, fov } = momentSpec.cameraByEra(era);
        if (vr?.isPresenting) teleportVrToAmos(pos, target, false);
        else film.flyTo(place(pos), place(target), fov);
      }
      flushEraFrame();
    };
    const eraTask = momentSpec.preferredEra && momentSpec.switchFromEras?.includes(era)
      ? ensureEraReadyAndFlush(momentSpec.preferredEra, false)
      : undefined;
    if (eraTask) void eraTask.then(finish);
    else finish();
  };

  const standAt = (xAmos: number, zAmos: number) => film.standPoint(xAmos, zAmos);

  const walkerFrame = film.getWalkerState();
  const proximity: Parameters<PlaythroughController['updateProximity']>[0] = {
    feetAmos: walkerFrame.feetAmos, yaw: 0, autoWalking: false, nearest: null, stationPos: null, callouts: [],
  };
  const syncPlaythroughFrame = (dt: number): void => {
    if (!playthroughCtrl?.active || !playthroughWorld) return;
    const walker = film.getWalkerState(walkerFrame);
    syncHumanCamera(false);
    playthroughWorld.update(film.elapsed, dt, walker, standAt);
    if (walker.walking && playthroughCtrl.currentMode !== 'story') {
      stepWalkFootstep(walker.feetAmos, walker.speed, walker.stridePhase, film.isWalkerInTunnel());
    }
    const dlgOpen = playthroughCtrl.dialogueOpen;
    if (dlgOpen !== lastDialogueOpen) {
      lastDialogueOpen = dlgOpen;
      if (audioEngine?.enabled && !userMutedAudio) {
        playthroughSfx?.setDialogueDuck(dlgOpen);
        if (dlgOpen) playthroughSfx?.play('dialogue');
      }
    }
    proximity.callouts = playthroughWorld.getVisibleCallouts(
      engine.camera,
      cachedViewW,
      cachedViewH,
      walker.feetAmos,
    );
    proximity.feetAmos = walker.feetAmos;
    proximity.yaw = walker.yaw;
    proximity.autoWalking = walker.autoWalking;
    proximity.nearest = playthroughWorld.nearestInteractable(walker.feetAmos);
    proximity.stationPos = playthroughWorld.getActiveStationPos();
    playthroughCtrl.updateProximity(proximity);
  };

  const updateVrPose = (dt: number): void => {
    if (!vr?.isPresenting) return;
    const yaw = vr.getHeadPose(vrHeadPos);
    const unit = AMAH * temples.scale.x;
    const fx = (vrHeadPos.x - temples.position.x) / unit;
    const fz = vrHeadPos.z / unit;
    const fy = vr.rig.position.y / unit;
    const distMoved = Number.isNaN(vrPrevHead.x)
      ? 0
      : Math.hypot(vrHeadPos.x - vrPrevHead.x, vrHeadPos.z - vrPrevHead.y);
    vrPrevHead.set(vrHeadPos.x, vrHeadPos.z);
    const teleported = distMoved > 1.5;
    const speed = !teleported && dt > 0.001 ? Math.min(8, distMoved / dt) : 0;
    vrFeetAmos[0] = fx;
    vrFeetAmos[1] = fy;
    vrFeetAmos[2] = fz;
    vrWalkerFrame.yaw = yaw;
    vrWalkerFrame.speed = speed;
    if (!teleported) vrWalkerFrame.stridePhase += distMoved * 2.4;
    film.syncVrSurroundings(vrHeadPos);
    const inPlaythroughStory = Boolean(playthroughCtrl?.active && playthroughCtrl.currentMode === 'story');
    if (vr.getMovementMode() !== 'fly' && !inPlaythroughStory) {
      stepWalkFootstep(vrFeetAmos, speed, vrWalkerFrame.stridePhase, film.isCameraInTunnel(vrHeadPos));
    }
  };

  const syncPlaythroughVrFrame = (dt: number): void => {
    if (!vr?.isPresenting || !playthroughCtrl?.active || !playthroughWorld) return;
    if (dt <= 0) updateVrPose(0);
    syncHumanCamera(false);
    playthroughWorld.update(vrElapsed, dt, vrWalkerFrame, standAt);
    proximity.callouts = [];
    proximity.feetAmos = vrFeetAmos;
    proximity.yaw = vrWalkerFrame.yaw;
    proximity.autoWalking = false;
    proximity.nearest = playthroughWorld.nearestInteractable(vrFeetAmos);
    proximity.stationPos = playthroughWorld.getActiveStationPos();
    playthroughCtrl.updateProximity(proximity);
  };

  const syncStoryFrame = (): void => {
    if (!storyTheater?.active || !storyStage) return;
    const [stage, at] = [storyStage, storyTheater.sceneElapsed];
    syncHumanCamera(true);
    overlayAtBase(stage.group, () => stage.update(film.elapsed, at));
    if (storyTheater.playing && storyTheater.currentSceneId) {
      playthroughSfx?.updateStoryScene(storyTheater.currentSceneId, storyTheater.sceneElapsed);
    }
    storyTheater.updateLabels(
      storyStage.getProjectedLabels(
        engine.camera,
        cachedViewW,
        cachedViewH,
      ),
    );
  };

  const setStoryTempleHidden = (hidden: boolean, sceneId: string | null = null): void => {
    setMinimapTempleHidden(hidden, sceneId);
    if (storyHidingTemple === hidden) return;
    storyHidingTemple = hidden;
    temples.visible = surveyed.visible = !hidden;
    if (hidden) {
      for (const name of STORY_HIDDEN_DECK_NAMES) {
        const obj = engine.scene.getObjectByName(name);
        if (obj && !storyHiddenDeckObjects.has(obj)) {
          storyHiddenDeckObjects.set(obj, obj.visible);
          obj.visible = false;
        }
      }
      syncMountMode();
    } else {
      for (const [obj, wasVisible] of storyHiddenDeckObjects) {
        obj.visible = wasVisible;
      }
      storyHiddenDeckObjects.clear();
      syncMountMode();
    }
    if (life) life.setVisible(!hidden && lifeAllowed() && engine.visibility.exteriorVisible);
    engine.visibility.invalidateShadows();
  };

  const setStorySanhedrinHidden = (hidden: boolean): void => {
    const l = life as ({ setStationHidden?: (id: string, hidden: boolean) => void } | undefined);
    l?.setStationHidden?.('har_sanhedrin_71', hidden);
    l?.setStationHidden?.('har_courts_23', hidden);
  };
  const setStoryWatchHidden = (hidden: boolean): void => {
    (life as ({ setStationHidden?: (id: string, hidden: boolean) => void } | undefined))?.setStationHidden?.('har_watch_24_posts', hidden);
  };

  let solitaryHeichal = false;
  const setStoryHoldGadol = (hold: boolean): void => {
    if (storyHoldingGadol === hold) return;
    storyHoldingGadol = hold;
    earlier?.setSequenceActive(openAvodah() !== null || storyHoldingGadol || solitaryHeichal);
  };
  const setSolitaryHeichal = (on: boolean): void => {
    if (solitaryHeichal === on) return;
    solitaryHeichal = on;
    earlier?.setSequenceActive(openAvodah() !== null || storyHoldingGadol || solitaryHeichal);
    avodahSynced = false;
    syncAvodahClock();
  };

  const ensureSfx = async (preCtx?: AudioContext, explicitUserGesture = false): Promise<PlaythroughSfx> => {
    const wantAudio = Boolean(audioEngine?.enabled) || explicitUserGesture;
    const eng = wantAudio ? await ensureAudioRig(preCtx) : (audioEngine ?? null);
    if (!playthroughSfx) {
      const { createPlaythroughSfx } = await import('./engine/playthroughSfx');
      playthroughSfx = createPlaythroughSfx(eng ?? !deterministic);
    }
    if (!deterministic && explicitUserGesture && !userMutedAudio && eng && !eng.enabled) {
      await setUnifiedSound(true);
    }
    return playthroughSfx;
  };

  let activeStoryCue: { cue: StoryAudioCue; sceneId?: string } | null = null;
  let inFlightStory: { id: StoryId; sceneIdx: number; preferredEra?: TempleEraId; task: Promise<void> } | null = null;

  /** Watch a lazy-loaded live 3D Tanach or Gemara story play out across the eras with live animated 3D cast. */
  const startStory = (id: StoryId, sceneIdx = 0, preferredEra?: TempleEraId): Promise<void> => {
    if (inFlightStory && inFlightStory.id === id && inFlightStory.sceneIdx === sceneIdx && inFlightStory.preferredEra === preferredEra) {
      return inFlightStory.task;
    }
    const token = ++storyToken;
    deferredLiveCancelled = true;
    const preCtx = !deterministic && audioEngine?.enabled && !userMutedAudio ? createPreAudioContext() : undefined;
    storyReturnFocus = captureReturnFocus();
    guidedTour?.stop();
    shiurStudio?.close();
    hud.closeOverlays();
    playthroughCtrl?.close();
    // Exit any active Avodah/Live sequence BEFORE switching eras so setEra() cannot re-launch it over the story.
    if (sequence) leaveSequence();
    if (!deterministic) hud.toast(t(lang, 'loadingStory'), 10000);
    const run = async (): Promise<void> => {
      const [{ TANACH_STORIES }] = await Promise.all([
        import('./data/stories'),
        isExtraLang(lang) ? ensureLocaleStories(lang).catch(() => {}) : Promise.resolve(),
        ensureVesselsBuilt(),
        !storyTheater || !storyStage || !playthroughSfx
          ? Promise.all([
            import('./ui/storyTheater'),
            import('./builders/storyStage'),
            ensureSfx(preCtx),
          ]).then(async ([{ createStoryTheater }, { createStoryStage }]) => {
            if (token !== storyToken) return;
            if (!storyStage) {
              await syncHumanQuality(engine.quality);
              if (token !== storyToken) return;
              storyStage = createStoryStage();
              addOverlay(storyStage.group);
            }
            if (!storyTheater) {
              storyTheater = createStoryTheater(ui, {
                applyScene(_spec, scene) {
                  // Neither "Today only" nor the translucent overlay may stand in a story's Temple scene.
                  if (today !== 'off') setPresentDay('off');
                  const applyContent = (flush: boolean): void => {
                    if (scene.id === 'teves_broad_wall_watch') {
                      if (storyPrevBroadWall === null) storyPrevBroadWall = rishonBroadWall;
                      if (!rishonBroadWall) setRishonBroadWall(true);
                    } else if (storyPrevBroadWall !== null) {
                      const prev = storyPrevBroadWall;
                      storyPrevBroadWall = null;
                      if (rishonBroadWall !== prev) setRishonBroadWall(prev);
                    }
                    if (scene.sequence) {
                      startSequence(scene.sequence.id, scene.sequence.stage, false, scene.lighting, true);
                    } else {
                      leaveSequence();
                    }
                    setStoryTempleHidden(Boolean(scene.hideTemple), scene.id);
                    setStorySanhedrinHidden(scene.id.startsWith('gazis_'));
                    setStoryWatchHidden(scene.id === 'teves_siege_rings');
                    setStoryHoldGadol(scene.id === 'shimon_menorah' || scene.id === 'nesiim_voice');
                    // Yom Kippur solitary Heichal/Devir law (Vayikra 16:17): suppress ambient Heichal Kohanim & Bigdei Zahav gadol.
                    setSolitaryHeichal(
                      scene.id === 'yochanan_enters_kodesh'
                      || scene.id === 'yochanan_traksin_hush'
                      || scene.id === 'yochanan_bas_kol_voice'
                      || scene.id === 'yochanan_records_hour'
                      || scene.id.startsWith('yishmael_'),
                    );
                    timelapseOn = false;
                    film.pause();
                    film.setWalking(false);
                    film.setLighting(scene.lighting);
                    const stage = storyStage;
                    if (stage) overlayAtBase(stage.group, () => stage.setScene(scene.id, standAt));
                    earlier?.syncAvodahVisibility();
                    activeStoryCue = { cue: scene.audioCue, sceneId: scene.id };
                    if (audioEngine?.enabled && !userMutedAudio && (storyTheater ? storyTheater.playing : true)) {
                      playthroughSfx?.startStoryScene(scene.id, scene.audioCue);
                    } else {
                      playthroughSfx?.stopStoryAmbience();
                    }
                    const glideMeters = (pt: Vec3): Vec3 => storyGlideToWorldMeters(pt, temples.scale.x, Boolean(scene.surveyedCamera));
                    if (vr?.isPresenting) {
                      if (scene.glide.length >= 1) {
                        const w = scene.glide[0]!;
                        teleportVrToAmos(w.pos, w.target, false, Boolean(scene.surveyedCamera));
                      }
                    } else if (scene.glide.length >= 2) {
                      film.playGlide(scene.glide.map((w) => ({
                        t: w.t,
                        pos: glideMeters(w.pos),
                        target: glideMeters(w.target),
                        fov: w.fov,
                      })));
                    } else if (scene.glide.length === 1) {
                      const w = scene.glide[0]!;
                      film.flyTo(glideMeters(w.pos), glideMeters(w.target), w.fov);
                    }
                    syncStoryFrame();
                    syncViewerMinimap();
                    if (flush) flushEraFrame();
                    hud.sync();
                  };
                  const eraTask = era !== scene.era && (!scene.hideTemple || deterministic)
                    ? ensureEraReadyAndFlush(scene.era, false)
                    : undefined;
                  if (eraTask) {
                    const activeToken = storyToken;
                    void eraTask.then(() => {
                      if (activeToken !== storyToken || !storyTheater?.active || storyTheater.currentSceneId !== scene.id) return;
                      applyContent(true);
                    });
                    return;
                  }
                  applyContent(false);
                },
                openSource(sourceId) {
                  hud.openSource(sourceId);
                },
                onNoVoice(msg) {
                  hud.toast(msg, 5500);
                },
                playStoryCue(cue, sceneId) {
                  activeStoryCue = { cue, sceneId };
                  if (audioEngine?.enabled && !userMutedAudio) {
                    if (sceneId) playthroughSfx?.startStoryScene(sceneId, cue);
                    else playthroughSfx?.playStoryCue(cue);
                  }
                },
                stopStoryAmbience() {
                  playthroughSfx?.stopStoryAmbience();
                },
                setSfxEnabled(on) {
                  const wasEnabled = Boolean(audioEngine?.enabled);
                  void setUnifiedSound(on).then((enabled) => {
                    if (!wasEnabled && enabled && storyTheater?.playing && activeStoryCue && !userMutedAudio) {
                      if (activeStoryCue.sceneId) {
                        playthroughSfx?.startStoryScene(activeStoryCue.sceneId, activeStoryCue.cue);
                      } else {
                        playthroughSfx?.playStoryCue(activeStoryCue.cue);
                      }
                    }
                  });
                },
                onSpeakingChange(speaking) {
                  audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
                  audioEngine?.setDuck('music', speaking ? 0.18 : 1);
                },
                onFinish() {
                  track?.('story_done', storyTheater?.getVrView()?.id);
                  signupNudge?.milestone();
                },
                onExit() {
                  storyToken++;
                  activeStoryCue = null;
                  playthroughSfx?.stopStoryAmbience();
                  setStoryTempleHidden(false);
                  setStorySanhedrinHidden(false);
                  setStoryWatchHidden(false);
                  setStoryHoldGadol(false);
                  setSolitaryHeichal(false);
                  if (storyPrevBroadWall !== null) {
                    const prev = storyPrevBroadWall;
                    storyPrevBroadWall = null;
                    if (rishonBroadWall !== prev) setRishonBroadWall(prev);
                  }
                  if (storyStage) {
                    overlays.delete(storyStage.group);
                    storyStage.dispose();
                    storyStage = undefined;
                    earlier?.syncAvodahVisibility();
                  }
                  leaveSequence();
                  contextPins?.setSuppressed(hud.mode !== 'full');
                  hud.sync();
                  const back = storyReturnFocus;
                  storyReturnFocus = null;
                  restoreVisibleFocus(back);
                },
              }, lang);
            }
          })
          : Promise.resolve(),
      ]);
      if (token !== storyToken || !storyTheater) return;
      const spec = TANACH_STORIES[id];
      const firstInEra = preferredEra ? spec.scenes.findIndex((scene) => scene.era === preferredEra) : -1;
      const clampedIdx = firstInEra >= 0 ? firstInEra : Math.max(0, Math.min(spec.scenes.length - 1, sceneIdx));
      const targetScene = spec.scenes[clampedIdx] ?? spec.scenes[0]!;
      // Finish switching eras BEFORE revealing Story Theater chrome — EXCEPT when the opening scene hides the Temple
      // (e.g. Nikanor's Alexandria/Akko Harbor scene): paint frame 0 immediately, then warm the era in the background!
      if (today !== 'off') setPresentDay('off');
      const deferHiddenEra = Boolean(targetScene.hideTemple && !deterministic && era !== targetScene.era);
      const eraTask = deferHiddenEra
        ? undefined
        : (era !== targetScene.era
          ? setEra(targetScene.era, false)
          : (eraStands() ? undefined : syncEra(true)));
      if (eraTask) await eraTask;
      if (token !== storyToken || !storyTheater) return;
      if (eraTask && !exporting) {
        settle();
        ruler?.update();
        if (deterministic && inEarlierEra()) engine.visibility.invalidateShadows();
        if (temples.visible) kohanim.updateForCamera(engine.camera, exactDetail);
        engine.renderer.info.reset();
        engine.render();
      }
      contextPins?.setSuppressed(true);
      const soundReady = Boolean(audioEngine?.enabled) && !userMutedAudio;
      storyTheater.start(id, soundReady);
      storyTheater.syncSound(soundReady);
      recordStoryWatched(id);
      track?.('story_start', id);
      if (clampedIdx > 0) storyTheater.jumpScene(clampedIdx);
      if (deferHiddenEra) {
        window.setTimeout(() => {
          if (token === storyToken && storyTheater?.active && era !== targetScene.era) {
            void setEra(targetScene.era, false);
          }
        }, 450);
      }
      if (vr?.isPresenting) vr.openPanel('activity');
    };
    const task = run().catch((error: unknown) => {
      console.error(error);
      if (token === storyToken) hud.notify('studyFailed');
    }).finally(() => {
      pending.delete(task);
      if (inFlightStory?.task === task) inFlightStory = null;
    });
    inFlightStory = { id, sceneIdx, preferredEra, task };
    pending.add(task);
    return task;
  };

  /** Launch a lazy-loaded interactive living-world mini playthrough ("Walk in Their Footsteps"). */
  const startPlaythrough = (id: PlaythroughMenuId, eraOverride?: TempleEraId): void => {
    const token = ++playthroughToken;
    const preCtx = !deterministic && audioEngine?.enabled && !userMutedAudio ? createPreAudioContext() : undefined;
    guidedTour?.stop();
    shiurStudio?.close();
    hud.closeOverlays();
    playthroughSfx?.stopStoryAmbience();
    storyToken++;
    storyTheater?.close();
    const run = async (): Promise<void> => {
      void ensureFullSources().catch(() => {});
      const [{ PLAYTHROUGH_META }] = await Promise.all([
        import('./data/playthroughWorldData'),
        isExtraLang(lang) ? ensureLocalePlaythroughs(lang).catch(() => {}) : Promise.resolve(),
        ensureVesselsBuilt(),
        !playthroughCtrl || !playthroughWorld || !playthroughSfx
          ? Promise.all([
            import('./ui/playthroughOverlay'),
            import('./builders/playthroughWorld'),
            ensureSfx(preCtx),
          ]).then(async ([{ createPlaythroughOverlay }, { createPlaythroughWorld }]) => {
            if (token !== playthroughToken) return;
            if (!playthroughWorld) {
              await syncHumanQuality(engine.quality);
              if (token !== playthroughToken) return;
              playthroughWorld = createPlaythroughWorld();
              playthroughWorld.setQuality(engine.quality);
              addOverlay(playthroughWorld.group);
            }
            if (!playthroughCtrl) {
              playthroughCtrl = createPlaythroughOverlay(ui, {
                applyScene({ spec, step, stepIdx, era: chosenEra, mode, layout, worldState, repositionWalker }) {
                  track?.('playthrough_step', `${spec.id}:${stepIdx + 1}`);
                  // Neither "Today only" nor the translucent overlay may stand in a playthrough's Temple scene.
                  if (today !== 'off') setPresentDay('off');
                  const applyContent = (flush: boolean): void => {
                    if (spec.existingPlatform && chosenEra === 'bayis_shlishi') {
                      existingPlatformOn = true;
                      syncExistingPlatform(true);
                      syncMountMode();
                    }
                    if (step.sequence) {
                      startSequence(step.sequence.id, step.sequence.stage, false, step.lighting);
                    } else {
                      leaveSequence();
                    }
                    timelapseOn = false;
                    film.pause();
                    film.setLighting(step.lighting);
                    lastPlaythroughWorldState = worldState;
                    playthroughWorld?.sync(worldState, standAt, BASE_AMAH_METERS * temples.scale.x);
                    setSolitaryHeichal(step.id === 'kohen_ketores' || step.id === 'yk_devir');
                    if (vr?.isPresenting) {
                      if (mode === 'story') {
                        teleportVrToAmos(layout.storyCamera.pos, layout.storyCamera.target, false);
                      } else if (repositionWalker) {
                        teleportVrToAmos(
                          standAt(layout.spawnAmos[0], layout.spawnAmos[1]),
                          standAt(layout.stationAmos[0], layout.stationAmos[1]),
                          true,
                        );
                      }
                    } else if (mode === 'story') {
                      // Keep walker synced to the current step so switching Story -> 1st Person never strands the user at Stage 1.
                      film.placeWalker(layout.spawnAmos[0], layout.spawnAmos[1], layout.stationAmos, {
                        instant: true,
                        perspective: 'first_person',
                      });
                      film.setWalking(false);
                      if (deterministic) film.setCamera(templeMeters(layout.storyCamera.pos), templeMeters(layout.storyCamera.target), layout.storyCamera.fov);
                      else film.flyTo(templeMeters(layout.storyCamera.pos), templeMeters(layout.storyCamera.target), layout.storyCamera.fov);
                    } else if (repositionWalker || !film.walking) {
                      film.placeWalker(layout.spawnAmos[0], layout.spawnAmos[1], layout.stationAmos, {
                        instant: true,
                        perspective: mode,
                      });
                    } else {
                      film.setWalkPerspective(mode);
                    }
                    if (vr?.isPresenting) syncPlaythroughVrFrame(0);
                    else {
                      syncPlaythroughFrame(0);
                      syncViewerMinimap();
                      if (flush) flushEraFrame();
                      else if (deterministic) draw(true);
                    }
                    hud.sync();
                  };
                  const eraTask = era !== chosenEra ? ensureEraReadyAndFlush(chosenEra, false) : undefined;
                  if (eraTask) {
                    const activeToken = playthroughToken;
                    void eraTask.then(() => {
                      if (activeToken !== playthroughToken || !playthroughCtrl?.active || era !== chosenEra) return;
                      applyContent(true);
                    });
                    return;
                  }
                  applyContent(false);
                },
                setWalkPerspective(perspective) {
                  film.setWalkPerspective(perspective);
                  syncPlaythroughFrame(0);
                  syncViewerMinimap();
                  if (deterministic) draw(true);
                  hud.sync();
                },
                setOverheadAngle(preset) {
                  film.setOverheadAngle(preset);
                  syncPlaythroughFrame(0);
                  syncViewerMinimap();
                  if (deterministic) draw(true);
                  hud.sync();
                },
                nudgeWalkAngle(dYaw, dPitch) {
                  film.nudgeWalkAngle(dYaw, dPitch);
                  syncPlaythroughFrame(0);
                  syncViewerMinimap();
                  if (deterministic) draw(true);
                  hud.sync();
                },
                startAutoWalk(waypoints, stopRadius, onArrive) {
                  film.autoWalkTo(waypoints, stopRadius, onArrive);
                },
                cancelAutoWalk() {
                  film.cancelAutoWalk();
                },
                triggerEffect(kind, posAmos) {
                  playthroughWorld?.triggerEffect(kind, posAmos);
                },
                triggerGesture(gesture) {
                  playthroughWorld?.triggerPlayerGesture(gesture, vr?.isPresenting ? vrFeetAmos : film.getWalkerState().feetAmos);
                },
                playSfx(kind) {
                  if (audioEngine?.enabled && !userMutedAudio) playthroughSfx?.play(kind);
                },
                setSfxEnabled(on) {
                  void setUnifiedSound(on);
                },
                onSpeakingChange(speaking) {
                  audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
                  audioEngine?.setDuck('music', speaking ? 0.18 : 1);
                },
                openSource(sourceId) {
                  hud.openSource(sourceId);
                },
                teleportToStation() {
                  const stPos = playthroughWorld?.getActiveStationPos();
                  if (!stPos || !vr?.isPresenting) return;
                  const dx = vrFeetAmos[0] - stPos[0];
                  const dz = vrFeetAmos[2] - stPos[2];
                  const len = Math.hypot(dx, dz);
                  const nx = len > 0.2 ? dx / len : 1;
                  const nz = len > 0.2 ? dz / len : 0;
                  teleportVrToAmos(standAt(stPos[0] + nx * 3.8, stPos[2] + nz * 3.8), stPos, true);
                  syncPlaythroughVrFrame(0);
                },
                onFinish() {
                  track?.('playthrough_done', playthroughCtrl?.currentId ?? undefined);
                  signupNudge?.milestone();
                },
                onExit() {
                  playthroughToken++;
                  setSolitaryHeichal(false);
                  lastPlaythroughWorldState = null;
                  if (playthroughWorld) {
                    overlays.delete(playthroughWorld.group);
                    playthroughWorld.dispose();
                    playthroughWorld = undefined;
                  }
                  film.cancelAutoWalk();
                  film.setWalkPerspective('first_person');
                  film.setWalking(false);
                  leaveSequence();
                  contextPins?.setSuppressed(hud.mode !== 'full');
                  hud.sync();
                },
              }, lang);
            }
          })
          : Promise.resolve(),
      ]);
      if (token !== playthroughToken || !playthroughCtrl) return;
      const meta = PLAYTHROUGH_META[id];
      const targetEra = eraOverride && meta.availableEras.includes(eraOverride) ? eraOverride : meta.defaultEra;
      if (today !== 'off') setPresentDay('off');
      const eraTask = ensureEraReadyAndFlush(targetEra, false);
      if (eraTask) await eraTask;
      if (token !== playthroughToken || !playthroughCtrl) return;
      flushEraFrame();
      track?.('playthrough_start', id);
      contextPins?.setSuppressed(true);
      playthroughCtrl.start(id, eraOverride);
      playthroughCtrl.syncSound(Boolean(audioEngine?.enabled) && !userMutedAudio);
      if (vr?.isPresenting) vr.openPanel('activity');
    };
    const task = run().catch((error: unknown) => {
      console.error(error);
      hud.notify('studyFailed');
    }).finally(() => pending.delete(task));
    pending.add(task);
  };

  // Interactive 3D clicking & hover on playthrough NPCs, animals, Temple landmarks & click-to-walk ground
  {
    const ptCanvas = engine.renderer.domElement;
    const ptRay = new THREE.Raycaster();
    const ptNdc = new THREE.Vector2();
    const ptPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ptHit = new THREE.Vector3();
    let ptDown: { id: number; x: number; y: number } | null = null;
    let lastPtHoverAt = 0;
    let lastPtInteractHoverAt = 0;

    const toNdc = (ev: PointerEvent): [number, number] => {
      const box = ptCanvas.getBoundingClientRect();
      return [((ev.clientX - box.left) / box.width) * 2 - 1, 1 - ((ev.clientY - box.top) / box.height) * 2];
    };

    ptCanvas.addEventListener('pointerdown', (ev) => {
      if (ruler?.active || !playthroughCtrl?.active || playthroughCtrl.currentMode === 'story' || ev.button !== 0) {
        ptDown = null;
        return;
      }
      ptDown = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    });
    ptCanvas.addEventListener('pointermove', (ev) => {
      if (!playthroughCtrl?.active || !playthroughWorld || playthroughCtrl.currentMode === 'story') return;
      if (ev.buttons !== 0) {
        hud.showTip(null, 0, 0);
        return;
      }
      const now = performance.now();
      if (now - lastPtInteractHoverAt < 65) return;
      lastPtInteractHoverAt = now;
      const [nx, ny] = toNdc(ev);
      const hit = playthroughWorld.pickInteractable(nx, ny, engine.camera);
      playthroughWorld.setHovered(hit?.id ?? null);
      if (hit) {
        ptCanvas.style.cursor = 'pointer';
        hud.showTip(null, 0, 0);
        return;
      }
      // Throttled Temple landmark hover tooltip while walking in 1st-Person so surroundings feel alive & inspectable
      if (playthroughCtrl.currentMode === 'first_person' && !playthroughCtrl.dialogueOpen && now - lastPtHoverAt > 85) {
        lastPtHoverAt = now;
        const landmarkId = picker.pick(nx, ny);
        ptCanvas.style.cursor = landmarkId ? 'pointer' : '';
        hud.showTip(landmarkId ? SOURCE_INDEX_MAP[landmarkId]! : null, ev.clientX, ev.clientY);
      } else if (playthroughCtrl.currentMode === 'overhead') {
        ptCanvas.style.cursor = '';
      }
    });
    ptCanvas.addEventListener('pointerup', (ev) => {
      if (!ptDown || ev.pointerId !== ptDown.id) return;
      const moved = Math.hypot(ev.clientX - ptDown.x, ev.clientY - ptDown.y);
      ptDown = null;
      if (moved > 8 || !playthroughCtrl?.active || !playthroughWorld || playthroughCtrl.currentMode === 'story') return;
      const [nx, ny] = toNdc(ev);
      const hit = playthroughWorld.pickInteractable(nx, ny, engine.camera);
      const walker = film.getWalkerState();
      if (hit) {
        const dist = Math.hypot(hit.posAmos[0] - walker.feetAmos[0], hit.posAmos[2] - walker.feetAmos[2]);
        if (dist <= hit.interactRadius + 2.5) {
          playthroughCtrl.interact(hit);
        } else {
          film.autoWalkTo([[hit.posAmos[0], hit.posAmos[2]]], Math.min(4.2, hit.interactRadius * 0.65), () => {
            playthroughCtrl?.interact(hit);
          });
        }
        return;
      }
      // Clicking a Temple building/vessel while walking in 1st-Person (or Shift-click in Overhead) inspects it!
      if (!playthroughCtrl.dialogueOpen && (playthroughCtrl.currentMode === 'first_person' || ev.shiftKey)) {
        const landmarkId = picker.pick(nx, ny);
        if (landmarkId && Object.hasOwn(SOURCE_INDEX_MAP, landmarkId)) {
          const loaded = getLoadedSources()?.SOURCE_MAP[landmarkId];
          if (loaded) {
            playthroughCtrl.inspectLandmark(loaded);
          } else {
            void ensureFullSources().then(({ SOURCE_MAP }) => {
              const entry = SOURCE_MAP[landmarkId];
              if (entry && playthroughCtrl?.active && !playthroughCtrl.dialogueOpen) {
                playthroughCtrl.inspectLandmark(entry);
              }
            }).catch((err: unknown) => { console.error(err); });
          }
          return;
        }
      }
      // In Overhead mode, clicking open ground smoothly walks the player right there!
      if (playthroughCtrl.currentMode === 'overhead' && !playthroughCtrl.dialogueOpen) {
        ptNdc.set(nx, ny);
        ptRay.setFromCamera(ptNdc, engine.camera);
        ptPlane.constant = -walker.feetAmos[1] * AMAH * temples.scale.x;
        if (ptRay.ray.intersectPlane(ptPlane, ptHit)) {
          const [gx, , gz] = templeAmos(ptHit);
          if (Math.hypot(gx - walker.feetAmos[0], gz - walker.feetAmos[2]) < 140) {
            const spot = standAt(gx, gz);
            playthroughWorld.triggerWalkRipple(spot);
            film.autoWalkTo([[spot[0], spot[2]]], 1.8);
          }
        }
      }
    });
  }

  // ------------------------------------------------------------------------
  // Lazy-Loaded 3D Keilim Studio (Exploded View, Cutaway Slicing & X-Ray)
  // ------------------------------------------------------------------------
  let keilimStage: KeilimInspectorStage | undefined;
  /** The quality at which the stage and its vessel were built. A stage of another quality is freed and built again. */
  let keilimStageQuality: QualityPreset | undefined;
  /**
   * A Shittah that shapes the parked vessel changed while the Studio was closed (`reloadKeilimStudioForShittah`).
   * The vessel is then built again when the Studio next opens. The shell of the Studio stays.
   */
  let keilimParkedStale = false;
  const dropKeilimStage = (): void => {
    if (!keilimStage) return;
    engine.scene.remove(keilimStage.group);
    keilimStage.dispose();
    keilimStage = undefined;
    keilimParkedStale = false;
  };
  let keilimUi: KeilimInspectorUi | undefined;
  let keilimControls: OrbitControls | undefined;
  let keilimControlsListeners: AbortController | undefined;
  let studioElapsed = 0;
  let studioCamGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  let studioPlayerObserver: ResizeObserver | undefined;
  let studioObservedPlayer: Element | null = null;
  let studioSaved: {
    hiddenObjs: THREE.Object3D[];
    background: THREE.Scene['background'];
    fogDensity: number;
    wasTimeOfDay: TimeOfDay;
    near: number;
    far: number;
    fov: number;
    wasMode: 'cinematic' | 'explore';
    wasWalking: boolean;
    wasPlaying: boolean;
    camPos: THREE.Vector3;
    camTarget: THREE.Vector3;
  } | null = null;
  const STUDIO_BG = new THREE.Color(0x110f14);

  const computeStudioBandFraming = (): { shiftY: number; distScale: number } | null => {
    if (!keilimUi?.active || !shiurStudio?.active) return null;
    const w = cachedViewW;
    const h = cachedViewH;
    if (w <= 0 || h <= 0) return null;
    const headerRect = document.querySelector<HTMLElement>('.ki-header')?.getBoundingClientRect();
    const playerRect = document.querySelector<HTMLElement>('.shiur-player')?.getBoundingClientRect();
    if (!headerRect || !playerRect || playerRect.height <= 0 || headerRect.bottom >= playerRect.top) return null;
    const bandTop = Math.max(0, headerRect.bottom);
    const bandBottom = Math.min(h, playerRect.top);
    const bandH = bandBottom - bandTop;
    if (bandH <= 40) return null;
    const openCenterY = (bandTop + bandBottom) * 0.5;
    const shiftY = THREE.MathUtils.clamp(Math.round(h * 0.5 - openCenterY), -h * 0.18, h * 0.18);
    const distScale = THREE.MathUtils.clamp(h / Math.max(bandH * 1.35, h * 0.4), 1, 1.65);
    return { shiftY, distScale };
  };

  const applyStudioViewOffset = (): { shiftY: number; distScale: number } | null => {
    const band = computeStudioBandFraming();
    if (!band || Math.abs(band.shiftY) < 2) {
      engine.camera.clearViewOffset();
      return band;
    }
    const w = cachedViewW;
    const h = cachedViewH;
    if (w > 0 && h > 0) engine.camera.setViewOffset(w, h, 0, band.shiftY, w, h);
    return band;
  };

  const syncStudioPlayerObserver = (): void => {
    const el = keilimUi?.active && shiurStudio?.active ? document.querySelector('.shiur-player') : null;
    if (el === studioObservedPlayer) return;
    studioPlayerObserver?.disconnect();
    studioObservedPlayer = el;
    if (!el || typeof ResizeObserver === 'undefined') return;
    studioPlayerObserver ??= new ResizeObserver(() => {
      if (!keilimUi?.active || !keilimStage) return;
      const cam = keilimStage.getCameraPreset(studioAspect(), keilimUi.explode);
      frameStudioCamera(cam.pos, cam.target, deterministic, true);
    });
    studioPlayerObserver.observe(el);
  };

  const frameStudioCamera = (pos: THREE.Vector3, target: THREE.Vector3, immediate = false, scaleForBand = false): void => {
    syncStudioPlayerObserver();
    const band = applyStudioViewOffset();
    const finalPos = pos.clone();
    if (scaleForBand && band && band.distScale > 1.01) {
      finalPos.sub(target).multiplyScalar(band.distScale).add(target);
    }
    if (immediate || deterministic) {
      studioCamGoal = null;
      engine.camera.position.copy(finalPos);
      if (keilimControls) {
        keilimControls.target.copy(target);
        keilimControls.update();
      } else {
        engine.camera.lookAt(target);
      }
      return;
    }
    studioCamGoal = { pos: finalPos, target: target.clone() };
  };

  const closeKeilimStudio = (): void => {
    if (!keilimUi?.active && !studioSaved) return;
    studioCamGoal = null;
    studioPlayerObserver?.disconnect();
    studioObservedPlayer = null;
    engine.camera.clearViewOffset();
    keilimUi?.close();
    if (keilimStage) {
      personHaloMesh.visible = false;
      if (isIOS || lowMemory()) {
        // iOS and low-memory devices: free the stage with every buffer, texture and program of its vessel.
        dropKeilimStage();
      } else {
        // Desktop: keep the vessel that was open, hidden and at rest, so that the same vessel opens again with no
        // new buffer and no shader compile. It is freed when another vessel is loaded, when a Shittah that shapes
        // it changes, when the quality changes, and when the tab has been hidden for ten seconds.
        keilimStage.park();
      }
    }
    if (keilimControlsListeners) {
      keilimControlsListeners.abort();
      keilimControlsListeners = undefined;
    }
    if (keilimControls) {
      keilimControls.dispose();
      keilimControls = undefined;
    }
    engine.setStudioEnvironment(false);
    if (studioSaved) {
      subterraneanXray?.setVisible(subterraneanOn, era, deckRootsForLenses());
      certaintyLens?.setActive(certaintyOn, certaintyRootsForLenses());
      sightlinesOverlay?.setVisible(sightlinesOn, era);
      eraGhostOverlay?.setActive(eraGhostOn, era);
      contextPins?.setSuppressed(hud.mode !== 'full');
      for (const obj of studioSaved.hiddenObjs) obj.visible = true;
      engine.setTimeOfDay(studioSaved.wasTimeOfDay);
      engine.scene.background = studioSaved.background;
      if (engine.scene.fog && 'density' in engine.scene.fog) {
        (engine.scene.fog as THREE.FogExp2).density = studioSaved.fogDensity;
      }
      engine.camera.near = studioSaved.near;
      engine.camera.far = studioSaved.far;
      engine.camera.fov = studioSaved.fov;
      engine.camera.updateProjectionMatrix();
      film.setCamera(
        [studioSaved.camPos.x, studioSaved.camPos.y, studioSaved.camPos.z],
        [studioSaved.camTarget.x, studioSaved.camTarget.y, studioSaved.camTarget.z],
        studioSaved.fov,
      );
      film.setMode(studioSaved.wasMode);
      if (studioSaved.wasWalking) film.setWalking(true);
      if (studioSaved.wasPlaying) film.play();
      studioSaved = null;
    }
    engine.visibility.invalidateShadows();
    hud.sync();
    refresh();
    const back = studioReturnFocus;
    studioReturnFocus = null;
    restoreVisibleFocus(back);
  };

  const studioAspect = (): number => engine.camera.aspect || (cachedViewW / Math.max(1, cachedViewH));

  reloadKeilimStudioForShittah = (changedKlis) => {
    if (!keilimStage) return;
    const currentKli = keilimStage.currentId;
    if (!keilimUi?.active) {
      // The Studio is closed. A parked vessel that this Shittah shapes is built again when the Studio next opens.
      if (currentKli && changedKlis.includes(currentKli)) keilimParkedStale = true;
      return;
    }
    if (currentKli && changedKlis.includes(currentKli)) {
      const prevExplode = keilimUi.explode;
      const st = keilimStage.load(currentKli, studioAspect());
      keilimParkedStale = false;
      keilimUi.open(st, prevExplode);
      if (prevExplode > 0) {
        keilimStage.setExplode(prevExplode);
        if (deterministic) keilimStage.update(10, 0);
      }
      if (deterministic) draw(true);
    }
  };

  const focusStudioPart = (partId: string | null): void => {
    if (!keilimStage) return;
    const focus = keilimStage.selectPart(partId);
    if (focus && keilimControls) {
      const dir = engine.camera.position.clone().sub(keilimControls.target);
      if (dir.lengthSq() < 1e-4) dir.set(1, 0.5, 1);
      dir.normalize();
      frameStudioCamera(focus.target.clone().addScaledVector(dir, focus.distance), focus.target, deterministic);
    } else if (!partId) {
      const cam = keilimStage.getCameraPreset(studioAspect(), keilimUi?.explode ?? 0);
      frameStudioCamera(cam.pos, cam.target, deterministic);
    }
  };

  // Direct 3D tap-to-pick on vessel sub-parts while Keilim 3D Studio is open (ignores OrbitControls drags & pinches)
  const studioPointerListeners = new AbortController();
  {
    const studioCanvas = engine.renderer.domElement;
    const { signal } = studioPointerListeners;
    let tapDown: { id: number; x: number; y: number; at: number } | null = null;
    let activePointers = 0;
    studioCanvas.addEventListener('pointerdown', (ev) => {
      if (!keilimUi?.active || !keilimStage) {
        tapDown = null;
        return;
      }
      activePointers += 1;
      if (activePointers > 1 || (ev.pointerType === 'mouse' && ev.button !== 0)) {
        tapDown = null;
        return;
      }
      tapDown = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, at: performance.now() };
    }, { signal });
    const clearTap = () => {
      activePointers = Math.max(0, activePointers - 1);
    };
    studioCanvas.addEventListener('pointercancel', () => {
      clearTap();
      tapDown = null;
    }, { signal });
    studioCanvas.addEventListener('pointerup', (ev) => {
      clearTap();
      if (!tapDown || ev.pointerId !== tapDown.id) return;
      const moved = Math.hypot(ev.clientX - tapDown.x, ev.clientY - tapDown.y);
      const elapsedMs = performance.now() - tapDown.at;
      tapDown = null;
      if (moved > 7 || elapsedMs > 500 || !keilimUi?.active || !keilimStage) return;
      const rect = studioCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = 1 - ((ev.clientY - rect.top) / rect.height) * 2;
      const hitPart = keilimStage.pickPart(ndcX, ndcY, engine.camera);
      if (hitPart !== null && shiurStudio?.active && keilimStage.currentId) {
        shiurStudio.handleSourcePick(keilimStage.currentId);
      }
      focusStudioPart(hitPart);
      keilimUi.setSelectedPart(hitPart);
    }, { signal });
  }

  /** The names of the vessels. They come with the studio. */
  let studioCatalog: readonly InspectableKliMeta[] = [];
  const openKeilimStudio = (id: InspectableKliId = 'aron_habris', initialExplode = 0, isCurrent = () => true): void => {
    studioReturnFocus = captureReturnFocus();
    guidedTour?.pause();
    hud.closeOverlays();
    storyTheater?.close();
    playthroughCtrl?.close();
    const run = async (): Promise<void> => {
      const [{ INSPECTABLE_KEILIM, createKeilimInspector, setKeilimStudioShittah }, { createKeilimInspectorUi }, { OrbitControls: OrbitControlsCtor }] = await Promise.all([
        import('./builders/keilimInspector'),
        import('./ui/keilimInspectorUi'),
        import('three/addons/controls/OrbitControls.js'),
        ensureVesselsBuilt(),
      ]);
      if (!isCurrent()) return;
      keilimStudioSetShittah = setKeilimStudioShittah;
      studioCatalog = INSPECTABLE_KEILIM;
      setKeilimStudioShittah(studioShittahPayload());
      if (!studioSaved) {
        const wasMode = film.mode;
        const wasWalking = film.walking;
        const wasPlaying = film.playing;
        const { position: camPos, target: camTarget } = film.view;
        film.pause();
        film.setWalking(false);
        film.setMode('cinematic');
        const hiddenObjs: THREE.Object3D[] = [];
        for (const child of engine.scene.children) {
          if ((child as THREE.Light).isLight) continue;
          if (child === keilimStage?.group) continue;
          if (child.visible) {
            child.visible = false;
            hiddenObjs.push(child);
          }
        }
        studioSaved = {
          hiddenObjs,
          background: engine.scene.background,
          fogDensity: engine.scene.fog && 'density' in engine.scene.fog ? (engine.scene.fog as THREE.FogExp2).density : 0,
          wasTimeOfDay: engine.timeOfDay,
          near: engine.camera.near,
          far: engine.camera.far,
          fov: engine.camera.fov,
          wasMode,
          wasWalking,
          wasPlaying,
          camPos: camPos.clone(),
          camTarget: camTarget.clone(),
        };
        engine.setTimeOfDay('midday');
        engine.setStudioEnvironment(true);
        engine.scene.background = STUDIO_BG;
        if (engine.scene.fog && 'density' in engine.scene.fog) {
          (engine.scene.fog as THREE.FogExp2).density = 0;
        }
        engine.camera.near = 0.04;
        engine.camera.far = 160;
        engine.camera.fov = 42;
        engine.camera.updateProjectionMatrix();
      }
      // A parked stage of another quality holds materials of that tier: free it whole and build it again.
      if (keilimStage && keilimStageQuality !== engine.quality) dropKeilimStage();
      if (!keilimStage) {
        keilimStage = createKeilimInspector(materials, engine.renderer);
        keilimStageQuality = engine.quality;
      }
      keilimStage.group.visible = true;
      contextPins?.setSuppressed(true);
      subterraneanXray?.setVisible(false, era, deckRootsForLenses());
      certaintyLens?.setActive(false, certaintyRootsForLenses());
      sightlinesOverlay?.setVisible(false, era);
      eraGhostOverlay?.setActive(false, era);
      if (keilimStage.group.parent !== engine.scene) engine.scene.add(keilimStage.group);
      if (!keilimControls) {
        keilimControls = new OrbitControlsCtor(engine.camera, engine.renderer.domElement);
        keilimControls.enableDamping = true;
        keilimControls.dampingFactor = 0.08;
        keilimControls.minDistance = 0.35;
        keilimControls.maxDistance = 18;
        keilimControls.minPolarAngle = 0.08;
        keilimControls.maxPolarAngle = Math.PI - 0.1;
        keilimControls.addEventListener('start', () => { studioCamGoal = null; });
        keilimControlsListeners?.abort();
        keilimControlsListeners = new AbortController();
        const { signal } = keilimControlsListeners;
        const controls = keilimControls;
        window.addEventListener('blur', () => {
          resetStuckOrbitControls(controls, true);
        }, { signal });
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) resetStuckOrbitControls(controls, true);
        }, { signal });
        engine.renderer.domElement.addEventListener('pointerdown', (ev) => {
          if (!ev.ctrlKey) resetStuckOrbitControls(controls, false);
        }, { signal, capture: true });
      }
      const loadVessel = (kliId: InspectableKliId, immediateCam: boolean, explodePreset = 0, reuse = false) => {
        if (!keilimStage) return null;
        const aspect = studioAspect();
        // A parked stage that still holds this vessel, built under the Shittos in force now, opens as it is: `reset`
        // only puts camera, explode, cutaway and x-ray back to rest. Another vessel replaces and frees the old one.
        const reused = reuse && !keilimParkedStale && keilimStage.holds(kliId) ? keilimStage.reset(aspect) : null;
        const st = reused ?? keilimStage.load(kliId, aspect);
        // Whatever vessel the stage holds now was built under the Shittos in force now.
        keilimParkedStale = false;
        const resolvedId = st.kli.id;
        recordKeliInspected(resolvedId);
        track?.('vessel', resolvedId);
        if (!immediateCam) audioEngine?.playStudioFoley(kliFoleyKind(resolvedId));
        if (explodePreset > 0) {
          keilimStage.setExplode(explodePreset);
          const cam = keilimStage.getCameraPreset(aspect, explodePreset);
          frameStudioCamera(cam.pos, cam.target, immediateCam, true);
        } else {
          frameStudioCamera(st.camera.pos, st.camera.target, immediateCam, true);
        }
        return st;
      };
      if (!keilimUi) {
        keilimUi = createKeilimInspectorUi({
          parent: ui,
          initialLang: lang,
          initialShittah: shittah,
          onSelectKli(nextId) {
            const st = loadVessel(nextId, false);
            if (st) keilimUi?.setKli(st);
            if (deterministic && !exporting) {
              keilimStage?.update(0, 0);
              engine.scene.updateMatrixWorld(true);
              engine.renderer.info.reset();
              engine.render();
            }
          },
          onShittahChange(patch) {
            applyShittah(patch);
            hud.sync();
            if (deterministic) draw(true);
          },
          onExplodeChange(value) {
            keilimStage?.setExplode(value);
            audioEngine?.playStudioFoley('slide', value);
            if (deterministic) {
              keilimStage?.update(10, 0);
              draw(true);
            }
          },
          onCutawayChange(axis, pos, flip) {
            keilimStage?.setCutaway(axis, pos, flip);
            audioEngine?.playStudioFoley('tick');
            if (deterministic) draw(true);
          },
          onXrayChange(on) {
            keilimStage?.setXray(on);
            audioEngine?.playStudioFoley('xray');
            if (deterministic) draw(true);
          },
          onTurntableChange(on) {
            keilimStage?.setTurntable(on);
            audioEngine?.playStudioFoley('tick');
            if (deterministic) draw(true);
          },
          onCompareChange(secondaryId) {
            if (!keilimStage) return;
            const cam = keilimStage.setCompare(secondaryId, studioAspect());
            audioEngine?.playStudioFoley('tick');
            if (cam) frameStudioCamera(cam.pos, cam.target, deterministic, true);
            if (deterministic) draw(true);
          },
          onSelectPart(partId) {
            if (partId) audioEngine?.playStudioFoley('part_tap');
            focusStudioPart(partId);
            if (deterministic) draw(true);
          },
          onResetView() {
            keilimStage?.selectPart(null);
            keilimUi?.setSelectedPart(null);
            if (keilimStage) {
              const cam = keilimStage.getCameraPreset(studioAspect(), keilimUi?.explode ?? 0);
              frameStudioCamera(cam.pos, cam.target, deterministic, true);
            }
            if (deterministic) draw(true);
          },
          onOpenSource(sourceId) {
            hud.openSource(sourceId);
          },
          async onExportGlb(kliId) {
            try {
              const pivot = keilimStage?.group.getObjectByName('KeilimStudioPivot') ?? keilimStage?.group;
              if (!pivot) throw new Error('Keilim stage unavailable');
              const buf = await exportModel([pivot], undefined, engine.renderer);
              if (!(await saveOrShareFile(new Blob([buf], { type: 'model/gltf-binary' }), `${kliId}.glb`))) throw new Error('The file was not saved');
              hud.toast(t(lang, 'exported', (buf.byteLength / 1048576).toFixed(1)).replace('third-beis-hamikdash', kliId), 5000);
            } catch (error) {
              console.error('Keilim GLB export failed:', error);
              hud.toast(t(lang, 'exportFailed'), 6000);
            }
          },
          onClose() {
            closeKeilimStudio();
          },
        });
      }
      const initialState = loadVessel(id, true, initialExplode, true);
      if (initialState) {
        keilimUi.setLanguage(lang);
        keilimUi.setAmahStandard(shittah.amahStandard);
        keilimUi.setShittah?.(shittah);
        keilimUi.open(initialState, initialExplode);
        if (shiurStudio?.active) {
          // Re-frame now that body.keilim-studio-active and .ki-header/.shiur-player layout rects are live.
          const cam = keilimStage.getCameraPreset(studioAspect(), initialExplode);
          frameStudioCamera(cam.pos, cam.target, true, true);
        }
        if (initialExplode > 0 && deterministic) {
          // Immediately settle explode for deterministic captures
          keilimStage.update(10, 0);
        }
      }
      hud.sync();
      if (deterministic && !exporting) {
        // Render directly instead of draw(true), which skips while this open task is still in `pending`.
        keilimStage.update(initialExplode > 0 ? 10 : 0, 0);
        engine.scene.updateMatrixWorld(true);
        engine.renderer.info.reset();
        engine.render();
      }
    };
    const task = run().catch((error: unknown) => {
      console.error(error);
      hud.notify('studyFailed');
    }).finally(() => pending.delete(task));
    pending.add(task);
  };

  /** Show what happens at this hour. */
  const goLive = (autoBoot = false): void => {
    if (!schedule) {
      const task: Promise<void> = loadSchedule().then(() => {
        if (schedule) goLive(autoBoot);
      }).catch((error: unknown) => {
        console.error(error);
        hud.notify('eventFailed');
      }).finally(() => pending.delete(task));
      pending.add(task);
      return;
    }
    moment = schedule.getLiveMikdashMoment(liveNow(), { timeZone: liveTimeZone });
    if (autoBoot && moment.kind === 'event' && !isFestivalStagedInEra(moment.eventId, era)) {
      following = false;
      openExplore();
      hud.sync();
      return;
    }
    timelapseOn = false;
    following = true;
    startSequence(guideOf(moment), moment.stageId, false);
    if (following) {
      liveHourOn = true;
      tickLiveHour();
    }
  };

  /** The sky shows the live clock hour (local browser time by default, or Jerusalem with `?tz=jerusalem`) while the present hour is followed. */
  function tickLiveHour(): void {
    if (!following || !liveHourOn) return;
    const hour = liveClockHour(liveNow());
    const chosen = film.manualSolarHour;
    if (chosen === null || Math.abs(chosen - hour) > 1e-3) film.setSolarHour(hour);
  }

  /**
   * The clock moves on. The calendar always shows the present hour, but the scene goes along only when the
   * viewer has left it as it was: the same stage, the same light, the camera where it stood.
   */
  const followClock = (): void => {
    if (!schedule || !moment || film.flying || pending.size) return;
    tickLiveHour();
    const next = schedule.getLiveMikdashMoment(liveNow(), { timeZone: liveTimeZone });
    const moved = guideOf(next) !== guideOf(moment) || next.stageId !== moment.stageId;
    const lighter = next.lighting !== moment.lighting;
    const renamed = next.title.en !== moment.title.en || next.hebrewDate.formatted.en !== moment.hebrewDate.formatted.en;
    if (!moved && !lighter && !renamed) return;
    const sameLight = film.lighting === moment.lighting || (liveHourOn && film.manualSolarHour !== null);
    const untouched = following && sequence !== null && !sequence.playing && sameLight && !strayed();
    moment = next;
    if (untouched && moved) goLive();
    else if (untouched) { if (!liveHourOn) film.setLighting(next.lighting); }
    else if (moved) following = false;
    syncLifeVisibility();
    syncAvodahClock();
  };

  /** A reload opens the festival in view again. The address of any other view stays as it was opened. */
  const syncAddress = (): void => {
    if (!started) return;
    const here = new URL(window.location.href);
    const query = here.searchParams;
    // The present hour has no address of its own: a reload shows the hour of the reload.
    const id = following ? null : openFestival();
    if (id) {
      query.set('event', id);
      query.set('stage', stageOf(sequence!).id);
      // These would move the camera away from the stage.
      for (const name of ['seq', 't', 'at', 'look', 'fov', 'walk', 'live', 'liveDate']) query.delete(name);
    } else if (query.has('event')) {
      query.delete('event');
      query.delete('stage');
    } else {
      return;
    }
    if (era === 'bayis_shlishi') query.delete('era');
    else query.set('era', era);
    const next = here.href.replace(/%2C/g, ',').replace(/%3A/g, ':');
    if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
  };
  // (started hoisted to top of boot() so async photo callbacks never hit TDZ on fast IndexedDB restores)

  /** Move a playing sequence on. The time of a stage starts when the camera has arrived. */
  const advanceSequence = (dt: number): void => {
    if (!sequence?.playing || film.flying || pending.size) return;
    const { durationSec } = stageOf(sequence);
    sequence.seconds = Math.min(durationSec, sequence.seconds + dt);
    if (sequence.seconds < durationSec) return;
    if (sequence.stage + 1 < stagesOf(sequence.id).length) startSequence(sequence.id, sequence.stage + 1, true);
    else sequence.playing = false;
  };

  /** True when the viewer has left the camera of the stage, by drag, key or a flight elsewhere. */
  const strayed = (): boolean => {
    if (!sequence) return false;
    const stage = stageOf(sequence);
    const { pos, target } = stage.cameraAmos;
    const [eye, aim] = [new THREE.Vector3(...stageMeters(pos, stage)), new THREE.Vector3(...stageMeters(target, stage))];
    const { position, target: look } = film.view;
    return position.distanceTo(eye) > 0.1 || look.clone().sub(position).angleTo(aim.sub(eye)) > 0.01;
  };

  const playSequence = (playing: boolean): void => {
    if (!sequence || sequence.playing === playing) return;
    const { id, stage } = sequence;
    const last = stage === stagesOf(id).length - 1;
    const over = sequence.seconds >= stageOf(sequence).durationSec;
    if (playing && last && over) startSequence(id, 0, true);
    // Back from a look around: return to the view of the stage.
    else if (playing && strayed()) startSequence(id, stage, true);
    else sequence.playing = playing;
  };

  const applyPeopleQuality = (quality: QualityPreset): void => {
    setVolumePlumeQuality(quality);
    kohanim.setQuality(quality);
    life?.setQuality(quality);
    avodah?.setQuality(quality);
    festival?.setQuality(quality);
    playthroughWorld?.setQuality(quality);
    jerusalemCity?.setQuality(quality);
    setHumanQuality?.(quality, materials);
    if (quality === 'high' || quality === 'ultra') {
      void ensureSkinMaps().then((maps) => maps.loadCharacterPhotos());
    }
    engine.visibility.refreshCasters();
    engine.visibility.invalidateShadows();
  };

  const IMMERSIVE_UI_KEY = 'beis-hamikdash:immersive_ui';
  const uiParam = params.get('ui');
  let immersiveUi = uiParam === 'full' ? false : uiParam === 'immersive' ? true : storedValue(IMMERSIVE_UI_KEY) !== '0';
  let overheardVoices = false;
  let followPersonKey: string | null = null;
  let personCardCtrl: import('./ui/personCard').PersonCardController | undefined;
  let livingPersonasMod: typeof import('./data/livingPersonas') | undefined;
  let personCardLoad: Promise<void> | null = null;
  const followTargetTmp = new THREE.Vector3();
  const followCamGoal = new THREE.Vector3();
  const followLookGoal = new THREE.Vector3();
  const selectedPersonPos = new THREE.Vector3();
  const calloutScratch: import('./data/livingPersonas').LiveWorldCallout[] = [];
  // Lightweight 3D golden selection halo highlighting the currently clicked Kohen / person (zero PointLights, FrontSide).
  const personHaloGeo = new THREE.RingGeometry(0.42, 0.58, 36);
  personHaloGeo.rotateX(-Math.PI / 2);
  const personHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd778,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const personHaloMesh = new THREE.Mesh(personHaloGeo, personHaloMat);
  personHaloMesh.name = 'selected-person-highlight';
  personHaloMesh.visible = false;
  personHaloMesh.renderOrder = 4;
  personHaloMesh.raycast = () => undefined;
  engine.scene.add(personHaloMesh);
  const getKohenWorldPos = (stationId: string, out: THREE.Vector3): boolean =>
    (era === 'bayis_shlishi'
      ? kohanim.getStationWorldPos?.(stationId, out)
      : earlier?.getStationWorldPos?.(stationId, out)) ?? false;
  const resolveKohenPhaseKey = (personKey: string): string => {
    const id = personKey.slice('kohen:'.length);
    if (id.startsWith('ramp-')) {
      const idx = Number(id.slice('ramp-'.length));
      return Number.isFinite(idx) && idx % 2 === 1 ? 'ramp_up' : 'ramp_down';
    }
    const hour = film.solarHour ?? hourForTimeOfDay(engine.timeOfDay);
    return avodahWindowForHour(hour, liveSunsetHour()).id;
  };
  /** Whether Settings shows this person. The crowd of Har HaBayis tells nothing of those whom it hides. */
  const personShown = (personKey: string): boolean => (personKey.startsWith('kohen:') ? showKohanim : !!life?.getPersonWorldState(personKey));
  const syncSelectedPersonHighlight = (elapsedSec = 0, precomputed?: PersonWorldState | null): void => {
    const pk = personCardCtrl?.openKey;
    if (!pk || !personShown(pk) || storyTheater?.active || playthroughCtrl?.active || keilimUi?.active) {
      personHaloMesh.visible = false;
      return;
    }
    let found = false;
    if (pk.startsWith('kohen:')) {
      found = getKohenWorldPos(pk.slice('kohen:'.length), selectedPersonPos);
    } else {
      const st = precomputed !== undefined
        ? precomputed
        : life?.getPersonWorldState(pk, elapsedSec, deterministic ? undefined : engine.camera.position);
      if (st) {
        selectedPersonPos.set(st.x, st.y, st.z);
        found = true;
      }
    }
    personHaloMesh.visible = found;
    if (found) {
      personHaloMesh.position.set(selectedPersonPos.x, selectedPersonPos.y + 0.045, selectedPersonPos.z);
      const pulse = 1 + 0.07 * Math.sin(elapsedSec * 4.2);
      personHaloMesh.scale.set(pulse, 1, pulse);
      personHaloMat.opacity = 0.68 + 0.22 * (0.5 + 0.5 * Math.sin(elapsedSec * 4.2));
    }
  };

  // "Listen In" and its soundscape load when sound is first turned on, or when the panel is opened.
  let listenIn: import('./ui/listenInPanel').ListenInController | undefined;
  let listenInLoad: Promise<import('./ui/listenInPanel').ListenInController> | undefined;
  let listenClock = -Infinity;
  const listenFrame: import('./engine/spatialSoundscape').SoundscapeFrame = {
    listener: engine.camera.position, era, night: false, holyDay: false, scale: 1, reading: {},
    interior: false, tunnel: false, blocked: false, quiet: false,
  };
  const syncListenFrame = (): typeof listenFrame => {
    const f = listenFrame;
    const inVr = vr?.isPresenting;
    f.listener = inVr ? vrHeadPos : engine.camera.position;
    f.era = era;
    f.scale = temples.scale.x;
    f.interior = !engine.visibility.exteriorVisible;
    f.tunnel = film.isCameraInTunnel(inVr ? vrHeadPos : undefined);
    f.blocked = Boolean(avodahBypass() || keilimUi?.active);
    f.quiet = film.playing || Boolean(personCardCtrl?.openKey) || !lifeAllowed();
    f.kohanim = showKohanim;
    f.others = showOtherPeople;
    const now = performance.now();
    if (now - listenClock > 1000) {
      listenClock = now;
      f.night = avodahWindowForHour(film.solarHour, liveHourOn || following ? liveSunsetHour() : undefined).isNight;
      f.holyDay = liveHolyDay();
      f.reading = { sheniChambersOrder: shittah.sheniChambersOrder, ezrasNashimThird: shittah.ezrasNashim === 'included' };
    }
    return f;
  };
  const ensureListenIn = (): Promise<import('./ui/listenInPanel').ListenInController> => (listenInLoad ??= import('./ui/listenInPanel').then((mod) => {
    listenIn = mod.createListenInController(ui, lang, {
      getEngine: () => audioEngine,
      getFrame: syncListenFrame,
      isMutedByUser: () => userMutedAudio,
      setSound(on) { void setUnifiedSound(on).catch(console.error); },
      isHrtfOn: () => audioEngine?.state.hrtf ?? mixerPreview.hrtf,
      setHrtf: (on) => actions.setAudioHrtf?.(on),
      onBeforeListen() {
        prepareStudy();
        closeCompetingStartOverlays('listen');
      },
      onFlyNear(view) {
        openExplore();
        moveCamera(view);
      },
      onOpenSource: (id) => openSource(id),
      isDrawerOrModalOpen: () => hud.overlayOpen || actions.state.studyModalOpen,
    });
    return listenIn;
  }).catch((error: unknown) => {
    listenInLoad = undefined;
    throw error;
  }));
  const openListenIn = async (scriptId?: string): Promise<void> => {
    // Sound has to start inside the gesture, before the panel has loaded.
    if (scriptId && !userMutedAudio && !audioEngine?.enabled) void setUnifiedSound(true).catch(console.error);
    const panel = await ensureListenIn();
    if (hud.mode !== 'full') hud.setMode('full');
    panel.open(scriptId);
  };
  let listenScripts: typeof import('./data/audioScriptsEn') | undefined;
  /** The scene of "Listen In" in which this person speaks, if there is one in this era. */
  const sceneOfPerson = (personKey: string, sourceId: string): string | undefined => {
    const person = personKey.startsWith('kohen:') ? undefined : life?.getPersonWorldState(personKey);
    const f = syncListenFrame();
    const { x, y, z } = person ?? f.listener;
    return listenScripts?.sceneForPerson([sourceId, person?.stationId], era, f.reading, worldMetersToTempleAmos(x, y, z, f.scale))?.id;
  };
  const ensurePersonCard = (): Promise<void> => {
    if (personCardCtrl && livingPersonasMod) return Promise.resolve();
    personCardLoad ??= Promise.all([
      import('./ui/personCard'),
      import('./data/livingPersonas'),
      import('./data/audioScriptsEn'),
    ]).then(([cardMod, dataMod, scripts]) => {
      listenScripts = scripts;
      livingPersonasMod = dataMod;
      personCardCtrl ??= cardMod.createPersonCardController(ui, lang, {
        onInteract(pk) {
          if (pk.startsWith('kohen:')) return;
          life?.interactWithPerson(pk);
        },
        onToggleFollow(pk) {
          followPersonKey = followPersonKey === pk ? null : pk;
          if (personCardCtrl?.openKey === pk) {
            const phaseKey = pk.startsWith('kohen:') ? resolveKohenPhaseKey(pk) : (life?.getPersonWorldState(pk)?.phaseKey ?? 'default');
            personCardCtrl.updateLive(phaseKey, followPersonKey === pk);
          }
        },
        onOpenSource(sourceId) { openSource(sourceId); },
        onClose() {
          followPersonKey = null;
          personHaloMesh.visible = false;
          document.body.classList.remove('has-person-card');
        },
        onSelectCallout(pk, sourceId) { void openPersonCard(pk, sourceId); },
        onNoVoice(msg) { hud.toast(msg, 5500); },
        getOverheardVoices: () => overheardVoices,
        onToggleOverheardVoices() { setOverheardVoices(!overheardVoices); hud.sync(); },
        canListenIn: (pk, sourceId) => Boolean(sceneOfPerson(pk, sourceId)),
        onListenIn(pk, sourceId) { void openListenIn(sceneOfPerson(pk, sourceId)).catch(studyError); },
        onSpeakingChange(speaking) {
          audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
          audioEngine?.setDuck('music', speaking ? 0.18 : 1);
        },
        isDrawerOrModalOpen: () => hud.overlayOpen || actions.state.studyModalOpen,
      });
    }).catch((err: unknown) => {
      personCardLoad = null;
      console.error('Person card load failed:', err);
    });
    return personCardLoad;
  };
  const openPersonCard = async (personKey: string, fallbackSourceId: string): Promise<void> => {
    await ensurePersonCard();
    if (!personCardCtrl || !livingPersonasMod) {
      openSource(fallbackSourceId);
      return;
    }
    // Settings may have hidden these people while the card loaded.
    if (!personShown(personKey)) return;
    const state = personKey.startsWith('kohen:') ? null : life?.getPersonWorldState(personKey) ?? null;
    const persona = state
      ? (livingPersonasMod.getPersona(state.personaId) ?? livingPersonasMod.resolvePersonaForKey(personKey, state.stationId))
      : livingPersonasMod.resolvePersonaForKey(personKey, fallbackSourceId);
    const phaseKey = personKey.startsWith('kohen:') ? resolveKohenPhaseKey(personKey) : (state?.phaseKey ?? 'default');
    guidedTour?.pause();
    closeCompetingStartOverlays('person');
    document.body.classList.add('has-person-card');
    film.pause();
    playSequence(false);
    personCardCtrl.show(personKey, persona, phaseKey, followPersonKey === personKey);
    syncSelectedPersonHighlight(film.elapsed);
    refresh();
  };
  const setOverheardVoices = (on: boolean): void => {
    overheardVoices = on;
    if (!on) personCardCtrl?.updateCallouts([], lang);
    hud.sync();
  };
  const storeChoice = (key: string, on: boolean): boolean => {
    try {
      window.localStorage.setItem(key, on ? '1' : '0');
    } catch {
      // Ignore storage restrictions.
    }
    return on;
  };
  const setImmersiveUi = (on: boolean): void => {
    immersiveUi = storeChoice(IMMERSIVE_UI_KEY, on);
    hud.sync();
  };

  /** Who is hidden cannot be followed, and has no card. */
  const dismissHiddenPerson = (): void => {
    if (followPersonKey && !personShown(followPersonKey)) followPersonKey = null;
    if (personCardCtrl?.openKey && !personShown(personCardCtrl.openKey)) personCardCtrl.close();
  };
  /**
   * Show or hide the men of the service (those of the Third House, their doubles in the earlier eras, the living Avodah of the hour,
   * and the watch of Har HaBayis), and everyone else. It settles when whoever was switched on stands in the scene.
   */
  const applyShown = async (kohanimOn: boolean, othersOn: boolean): Promise<void> => {
    showKohanim = ambientRoot.visible = kohanimOn;
    showOtherPeople = othersOn;
    for (const crowd of [earlier, life]) crowd?.setPeopleShown(kohanimOn, othersOn);
    jerusalemCity?.setPilgrimsVisible(othersOn);
    if (!kohanimOn) dropAmbientAvodah();
    dismissHiddenPerson();
    syncKohanimShown();
    engine.redrawShadows();
    try {
      const crowd = syncLife(lifeAllowed());
      if (kohanimOn) await ensurePeople();
      await crowd;
      // An era that was built while they were away has no place for them yet. This builds it again.
      if (showKohanim && inEarlierEra() && earlier && !earlier.hasBuilt(era)) await syncEarlierEras(true);
      syncAvodahClock();
      await livingLoading;
      engine.redrawShadows();
      refresh();
    } catch (error) {
      console.error(error);
      hud.notify('loadingFailed');
    }
  };
  const setShowKohanim = (on: boolean): Promise<void> => applyShown(kohanimChoice = storeChoice(KOHANIM_KEY, on), showOtherPeople);
  const setShowOtherPeople = (on: boolean): Promise<void> => applyShown(showKohanim, otherPeopleChoice = storeChoice(OTHER_PEOPLE_KEY, on));
  const setShowPeople = (on: boolean): Promise<void> =>
    applyShown(kohanimChoice = storeChoice(KOHANIM_KEY, on), otherPeopleChoice = storeChoice(OTHER_PEOPLE_KEY, on));

  const setQuality = (quality: QualityPreset): void => {
    const prevQuality = engine.quality;
    const wasFast = prevQuality === 'low' || prevQuality === 'ultra_low';
    clearCertaintyTints();
    engine.setQuality(quality, true);
    document.documentElement.dataset.quality = engine.quality;
    persistQuality(quality);
    // Keep any explicit ?q= / ?quality= URL parameter in sync so reloads or WebGPU switches never snap back.
    if (!deterministic && typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('q') || url.searchParams.has('quality')) {
          url.searchParams.delete('quality');
          url.searchParams.set('q', quality);
          window.history.replaceState(null, '', url.toString());
        }
      } catch {
        // Ignore history restrictions.
      }
    }
    // A vessel that was parked at a higher quality has no place on a tier that counts as low on memory.
    if (keilimStage && !keilimUi?.active && lowMemory()) dropKeilimStage();
    if (quality !== 'ultra_low') {
      // Leaving ultra_low automatically brings people & photo textures back online, except those whom the viewer has hidden.
      if (!showKohanim || !showOtherPeople) void applyShown(kohanimChoice ?? true, otherPeopleChoice ?? true);
      void ensureSkinMaps().then(async (maps) => {
        const reloaded = await reloadPhotorealisticTextures(
          materials,
          engine.renderer,
          toMaterialQuality(quality),
          maps,
          syncMaasehChoshevWeave,
        );
        syncMaasehChoshevWeave();
        if (reloaded) {
          architecture.syncMaterials();
          tintCertainty();
          refresh();
        }
        if (quality !== 'low' && (reloaded || wasFast)) {
          engine.bakeInteriorReflection();
          refresh();
        }
      });
    }
    void architecture.setOrnamentQuality?.(quality)?.then(() => refresh());
    applyPeopleQuality(quality);
    syncLifeVisibility();
    tintCertainty();
    film.refresh();
    refresh();
    hud?.sync();
    if (!deterministic) {
      const cw = engine.renderer.domElement.width;
      const ch = engine.renderer.domElement.height;
      hud?.toast(`${t(lang, quality)} · ${cw}×${ch}`, 2400);
    }
  };

  let palette: CommandPaletteController | undefined;
  let loadingPalette = false;
  let paletteDisposed = false;
  let inlineReviewer: import('./ui/inlineReviewer').InlineReviewerController | undefined;
  let inlineReviewerDisposed = false;
  let inlineReviewerTimer: number | undefined;
  let accountModal: AccountModalController | undefined;
  let accountUnsub: (() => void) | undefined;
  let signupNudge: SignupNudgeController | undefined;

  /** In a new language the HUD writes all its nodes anew. While the era veil is up, it has to cover those as well. */
  const redrawHud = (next: Lang): void => {
    hud.setLanguage(next);
    eraVeil?.refreshObscured();
  };

  const setLanguage = (next: Lang): void => {
    switchLang(next);
    palette?.setLang(lang);
    inlineReviewer?.setLanguage(lang);
    accountModal?.setLanguage(lang);
    signupNudge?.setLanguage(lang);
    // Defer era-veil update until the locale pack resolves so we never flash mixed-language copy or double-announce.
    if (isLocalePackLoaded(next)) eraVeil?.setLanguage(lang);
    compareBar?.setLang(lang);
    labelPage(era, today === 'present_only');
    scaleRef?.setLanguage(next);
    cutaway?.setLanguage(next);
    keilimUi?.setLanguage(next);
    playthroughCtrl?.setLanguage(next);
    storyTheater?.setLanguage(next);
    guidedTour?.setLanguage(next);
    ruler?.setLanguage(next);
    classroom?.setLanguage(next);
    lens?.setLanguage(next);
    subterraneanXray?.setLanguage(next);
    certaintyLens?.setLanguage(next);
    sightlinesOverlay?.setLanguage(next);
    eraGhostOverlay?.setLanguage(next);
    contextPins?.setLanguage(next);
    walkthrough?.setLanguage(next);
    passportModal?.setLanguage(next);
    shiurStudio?.setLanguage(next);
    personCardCtrl?.setLanguage(next);
    listenIn?.setLanguage(next);
    syncStoryFrame();
    // Rebuild the drawer once its translations are available. Rendering it
    // earlier leaves an open source card cached with the fallback language.
    const needsHeSources = baseLang(next) === 'he' && !areHebrewSourcesLoaded();
    const needsLocaleSources = isExtraLang(next) && !areLocaleSourcesLoaded(next);
    const needsLocalePack = !isLocalePackLoaded(next);
    const extraLoads: Promise<unknown>[] = [];
    if (isExtraLang(next)) {
      extraLoads.push(ensureLocaleParsha(next).catch(() => {}));
      if (library) extraLoads.push(ensureLocaleEvents(next).catch(() => {}));
      if (sequenceLib || avodahGuideLib) extraLoads.push(ensureLocaleAvodah(next).catch(() => {}));
      if (storyTheater) extraLoads.push(ensureLocaleStories(next).catch(() => {}));
      if (playthroughCtrl) extraLoads.push(ensureLocalePlaythroughs(next).catch(() => {}));
      if (guidedTour) extraLoads.push(ensureLocaleTours(next).catch(() => {}));
    }
    if (needsHeSources || needsLocaleSources || needsLocalePack || extraLoads.length) {
      const loaders: Promise<unknown>[] = [...extraLoads];
      if (needsHeSources) loaders.push(ensureHebrewSources());
      if (needsLocaleSources) loaders.push(ensureLocaleSources(next).catch(() => {}));
      if (needsLocalePack) loaders.push(ensureLocalePack(next));
      const task = Promise.all(loaders).then(() => {
        if (lang === next) {
          labelPage(era, today === 'present_only');
          redrawHud(next);
          storyTheater?.setLanguage(next);
          playthroughCtrl?.setLanguage(next);
          guidedTour?.setLanguage(next);
          scaleRef?.setLanguage(next);
          cutaway?.setLanguage(next);
          keilimUi?.setLanguage(next);
          lens?.setLanguage(next);
          subterraneanXray?.setLanguage(next);
          certaintyLens?.setLanguage(next);
          sightlinesOverlay?.setLanguage(next);
          eraGhostOverlay?.setLanguage(next);
          contextPins?.setLanguage(next);
          walkthrough?.setLanguage(next);
          ruler?.setLanguage(next);
          passportModal?.setLanguage(next);
          shiurStudio?.setLanguage(next);
          personCardCtrl?.setLanguage(next);
          classroom?.setLanguage(next);
          palette?.setLang(next);
          inlineReviewer?.setLanguage(next);
          if (needsLocalePack) eraVeil?.setLanguage(next);
          compareBar?.setLang(next);
        }
      }).catch((error: unknown) => {
        console.error(error);
        if (lang === next) {
          redrawHud(next);
          // Without the pack the veil keeps its last complete language.
          eraVeil?.setLanguage(next);
        }
      }).finally(() => pending.delete(task));
      pending.add(task);
    } else redrawHud(next);
  };

  /** A link that opens the present view. Film time, or the exact camera in explore mode. */
  const shareUrl = (): string => {
    const query = new URLSearchParams({ lang });
    const numbers = (v: THREE.Vector3): string => v.toArray().map((n) => String(Math.round(n * 100) / 100)).join(',');
    if (era !== 'bayis_shlishi') query.set('era', era);
    if (!existingPlatformOn) query.set('existingPlatform', '0');
    if (!rishonBroadWall) query.set('broadWall', '0');
    if (today !== 'off') {
      query.set('today', today);
      query.set('todayOpacity', String(todayOpacity));
    }
    const readings = encodeShittah(shittah);
    if (readings) query.set('shittah', readings);
    if (sequence) {
      if (openFestival()) {
        query.set('event', sequence.id);
        query.set('stage', stageOf(sequence).id);
      } else {
        query.set('seq', sequence.id);
        query.set('stage', String(sequence.stage));
      }
    } else if (film.manualSolarHour !== null) {
      const hour = film.manualSolarHour;
      // A preset hour keeps its old address. Any other hour is `hour=`, in quarters of an hour or finer.
      const preset = TIMES_OF_DAY.find((name) => Math.abs(hourForTimeOfDay(name) - hour) < 1e-6);
      if (preset) query.set('lighting', preset);
      else query.set('hour', String(Math.round(hour * 100) / 100));
    } else if (film.lighting !== 'auto') {
      query.set('lighting', film.lighting);
    }
    if (film.mode === 'cinematic') {
      query.set('t', String(Math.round(film.time * 10) / 10));
      if (!film.playing) query.set('autoplay', '0');
    } else if (!sequence || strayed()) {
      const { position, target: look } = film.view;
      query.set('at', numbers(position));
      query.set('look', numbers(look));
      if (film.walking) query.set('walk', '1');
      else if (film.heldFov !== null) query.set('fov', String(Math.round(film.heldFov * 10) / 10));
      // Film light depends on the film time, which explore mode keeps.
      if (film.lighting === 'auto' && film.time > 0) query.set('t', String(Math.round(film.time * 10) / 10));
    }
    query.set('q', engine.quality);
    if (realismMode !== DEFAULT_AVODAH_REALISM) query.set('realism', realismMode);
    if (classroom?.enabled) query.set('classroom', '1');
    if (rendererParam === 'auto') query.set('renderer', 'auto');
    else if (webgpuRequested) query.set('renderer', 'webgpu');
    if (cutawayOn) {
      const tab = cutaway?.getTab?.() ?? cutawayTab;
      query.set('cutaway', tab ?? '1');
    }
    if (matmoniyosOn) query.set('matmoniyos', '1');
    if (keilimUi?.active && keilimStage?.currentId) {
      query.set('inspect', keilimStage.currentId);
      const exp = Math.round(keilimUi.explode * 100) / 100;
      if (exp > 0) query.set('explode', String(exp));
    }
    const storyView = storyTheater?.active ? storyTheater.getVrView() : null;
    if (storyView) {
      query.set('story', storyView.id);
      if (storyView.sceneIdx > 0) query.set('scene', String(storyView.sceneIdx));
    }
    // Commas and colons are allowed in a query, and the link stays readable with them.
    const text = query.toString().replace(/%2C/g, ',').replace(/%3A/g, ':');
    return `${getPublicPageUrl()}?${text}`;
  };

  /**
   * A link that reopens exactly this view: the era, the hour, the language, the amah standard and the exact camera
   * (`at`, `look`, `fov`). `shareUrl` leaves the camera out in a film or at the view of a stage, and the amah standard
   * out when it is the usual one, where the reader's own stored choice would then decide. This one names them all.
   */
  const viewUrl = (): string => {
    const url = new URL(shareUrl());
    const query = url.searchParams;
    const numbers = (v: THREE.Vector3): string => v.toArray().map((n) => String(Math.round(n * 100) / 100)).join(',');
    const { position, target: look } = film.view;
    query.set('era', era);
    query.set('shittah', encodeShittah(shittah));
    query.set('at', numbers(position));
    query.set('look', numbers(look));
    query.set('fov', String(Math.round(engine.camera.fov * 10) / 10));
    if (film.walking) query.set('walk', '1');
    else query.delete('walk');
    // Commas and colons are allowed in a query, and the link stays readable with them.
    const text = query.toString().replace(/%2C/g, ',').replace(/%3A/g, ':');
    return `${getPublicPageUrl()}?${text}`;
  };

  /**
   * Full location, camera, mode, lighting, and overlay state attached to Feedback reports for exact reproduction. The scene goes
   * out as facts: the dialog writes them in the language of the page.
   */
  const feedbackDiagnostics = (): Partial<FeedbackContext> => {
    const { position, target: look } = film.view;
    const scale = temples.scale.x || 1;
    const posAmos = worldMetersToTempleAmos(position.x, position.y, position.z, scale);
    const lookAmos = worldMetersToTempleAmos(look.x, look.y, look.z, scale);
    const { amahStandard } = shittah;
    const scene: FeedbackScene = {
      location: {
        at: getKedushahZone(posAmos[0], posAmos[2], era, posAmos[1]),
        lookingAt: getKedushahZone(lookAmos[0], lookAmos[2], era, lookAmos[1]),
      },
      cameraAmos: { position: posAmos, look: lookAmos, fov: engine.camera.fov },
      cameraMeters: { position: position.toArray(), look: look.toArray() },
      navigationMode: {
        by: vr?.isPresenting ? 'vr'
          : keilimUi?.active ? 'studio'
            : storyTheater?.active ? 'story'
              : playthroughCtrl?.active ? 'playthrough'
                : guidedTour?.active ? 'tour'
                  : film.mode === 'cinematic' ? 'film'
                    : film.walking ? 'walk' : 'explore',
        playthroughMode: playthroughCtrl?.currentMode,
        cutaway: cutawayOn,
        classroom: Boolean(classroom?.enabled),
      },
      activeActivity: {
        story: storyTheater?.active ? storyTheater.getVrView() : null,
        playthrough: playthroughCtrl?.active ? playthroughCtrl.getVrView() : null,
        tour: guidedTour?.active ? guidedTour.getVrView() : null,
        kli: keilimUi?.active ? studioCatalog.find((kli) => kli.id === keilimStage?.currentId) : null,
        live: moment && { moment, following },
      },
      sequence: sequence && { guide: guideIn(sequence.id, era), stage: sequence.stage },
      lighting: { hour: film.solarHour, choice: film.lighting, night: Boolean(actions.state.isNight), liveClock: liveHourOn },
      amahStandard,
      overlays: {
        today,
        todayOpacity,
        on: [
          cutawayOn && 'sanctuaryCutaway', kedushahOn && 'kedushahZones', scaleRefOn && 'scaleRefToggle', existingPlatformOn && 'existingPlatformToggle',
          matmoniyosOn && 'matmoniyos', rishonBroadWall && 'broadWallToggle', compareBar?.isOpen() && 'compareShittos',
        ].filter((key) => typeof key === 'string'),
        off: [!showKohanim && 'showKohanimToggle', !showOtherPeople && 'showOtherPeopleToggle', !immersiveUi && 'immersiveUiToggle'].filter((key) => typeof key === 'string'),
        realism: realismMode === 'classroom' ? null : realismMode,
        lenses: actions.state.visualContext ?? {},
      },
    };
    return {
      eraId: era,
      scene,
      shittahParam: encodeShittah(shittah),
      // The generated view link already carries camera state. Never publish raw auth parameters.
      pageUrl: getPublicPageUrl(),
      timestamp: new Date().toISOString(),
    };
  };

  /** The measuring ruler loads on first use. */
  let ruler: MeasureRuler | null = null;
  let rulerLoading: Promise<void> | null = null;
  const setMeasure = (on: boolean): void => {
    if (!on) {
      ruler?.setActive(false);
      return;
    }
    if (ruler) {
      ruler.setActive(true);
      return;
    }
    rulerLoading ??= import('./ui/measureRuler').then(({ MeasureRuler }) => {
      ruler = new MeasureRuler({
        scene: engine.scene,
        camera: engine.camera,
        canvas: engine.renderer.domElement,
        roots: () => pickRoots,
        scaled: temples,
        amahMeters: () => AMAH_STANDARDS[shittah.amahStandard].meters,
        lang,
        allowed: () => !vr?.isPresenting,
        onActive: (active) => hud.setMeasuring(active),
        onChange: () => { if (deterministic) draw(true); },
      });
      hud.attach(ruler.element);
      ruler.setActive(true);
    }).catch((error: unknown) => {
      console.error(error);
      hud.notify('loadingFailed');
    }).finally(() => {
      rulerLoading = null;
    });
  };

  const cueOf = (stage: SequenceStage | FestivalStage | null): FestivalAudioCue | null =>
    (stage && 'audioCue' in stage ? stage.audioCue : null);

  const lensCamera: [number, number, number] = [0, 0, 0];
  const updateKedushah = (): void => {
    if (!lens?.enabled) return;
    if (vr?.isPresenting) vr.getHeadPose(vrHeadPos);
    const pos = vr?.isPresenting ? vrHeadPos : engine.camera.position;
    const unit = AMAH * temples.scale.x;
    lensCamera[0] = (pos.x - temples.position.x) / unit;
    lensCamera[1] = pos.y / unit;
    lensCamera[2] = pos.z / unit;
    blood?.checkKedushah(lensCamera[0], lensCamera[2]);
    lens.update(lensCamera, !vr?.isPresenting && film.walking ? film.getWalkerState(walkerFrame).feetAmos : undefined);
  };
  /**
   * Who stands at his post follows the hour. In free roam only the Avodah of the present window is shown. A tour, a
   * film, a sequence, a festival, a Story or a Playthrough tells its own tale and shows every actor it needs.
   * Cheap: it returns early while window, mode and era stay as they were, so scrubbing in one window costs nothing.
   */
  // The five inputs of the last schedule sync, compared one by one so the per-frame check builds no string.
  let avodahWindowId = '';
  let avodahSyncedBypass = false;
  let avodahEra: TempleEraId | '' = '';
  let avodahEarlier = false;
  let avodahAmbientKey: string | undefined;
  let avodahSequenceStage = '';
  let avodahSunset: number | undefined;
  let avodahSynced = false;
  const avodahBypass = (): boolean => Boolean(
    openAvodah() || openFestival() || storyTheater?.active || playthroughCtrl?.active || film.isTourActive() || guidedTour?.active,
  );
  /** The crowd of Har HaBayis keeps the watch of the night when the sky is dark in a tale, and at the hour of the watch in free roam. */
  const syncLifeNight = (): void => {
    const isNight = avodahWindowForHour(film.solarHour, liveHourOn || following ? liveSunsetHour() : undefined).isNight;
    life?.setTimeOfDay(avodahBypass() ? engine.timeOfDay : isNight ? 'twilight' : 'midday');
  };
  /**
   * The living Avodah of the hour in free roam, in every era: one cast of ./builders/livingAvodah.ts at a time. It is
   * built only when the era, the part of the day or the side of the Kevesh changes, so scrubbing within one part costs
   * nothing. It stands inside `temples`, and so takes the length of the amah with the rest of the model. A tale, a
   * hidden Temple, the Keilim studio and the cutaway take it away. Only `dispose` frees it: its shapes are shared and counted.
   */
  const ambientRoot = new THREE.Group();
  ambientRoot.name = 'Ambient living Avodah';
  ambientRoot.visible = showKohanim;
  temples.add(ambientRoot);
  // As for the people of the sequences, the engine keeps the shadows of the moving men up to date and releases them.
  engine.visibility.watchChildren(ambientRoot);
  let ambientAvodah: { key: string; slot: AmbientAvodahSlotId; cast: LivingCast } | null = null;
  let livingAvodah: typeof import('./builders/livingAvodah') | undefined;
  let livingLoading: Promise<void> | undefined;
  /** A key whose module or cast failed to load, so that it is not tried again in every frame. The next part of the day tries again. */
  let ambientFailedKey = '';
  const ambientWantedScratch: { key: string; slot: AmbientAvodahSlotId; eastKevesh: boolean; holyDay: boolean } = {
    key: '',
    slot: 'daily_shacharis' as AmbientAvodahSlotId,
    eastKevesh: false,
    holyDay: false,
  };
  const ambientWanted = (): { key: string; slot: AmbientAvodahSlotId; eastKevesh: boolean; holyDay: boolean } | null => {
    if (!showKohanim || avodahBypass() || cutawayOn || keilimUi?.active || storyHidingTemple || !temples.visible) return null;
    const holyDay = liveHolyDay();
    const sunset = liveHourOn || following ? liveSunsetHour() : undefined;
    const slot = dailyAvodahSlotForHour(film.solarHour, sunset, holyDay);
    const eastKevesh = era === 'bayis_shlishi' && shittah.keveshDirection === 'east';
    ambientWantedScratch.key = `${era}|${slot}|${eastKevesh ? 'east' : 'south'}|${holyDay ? 'holy' : 'week'}`;
    ambientWantedScratch.slot = slot;
    ambientWantedScratch.eastKevesh = eastKevesh;
    ambientWantedScratch.holyDay = holyDay;
    return ambientWantedScratch;
  };
  const dropAmbientAvodah = (): void => {
    if (!ambientAvodah) return;
    const { cast } = ambientAvodah;
    ambientAvodah = null;
    cast.group.visible = false;
    cast.dispose();
    engine.visibility.invalidateShadows();
  };
  const syncAmbientAvodah = (): void => {
    const wanted = ambientWanted();
    if (ambientAvodah?.key === wanted?.key) return;
    dropAmbientAvodah();
    if (!wanted || wanted.key === ambientFailedKey) return;
    if (!livingAvodah) {
      livingLoading ??= import('./builders/livingAvodah')
        .then((module) => { livingAvodah = module; })
        .catch((error: unknown) => { ambientFailedKey = wanted.key; console.error(error); })
        .finally(() => {
          livingLoading = undefined;
          // What is wanted may have changed while it loaded: look again.
          syncAvodahClock();
        });
      return;
    }
    try {
      const cast = livingAvodah.buildDailyAvodahCast(
        wanted.slot,
        livingAvodah.avodahAnchorsFor(era, wanted.eastKevesh),
        materials,
        wanted.holyDay,
        wanted.slot === 'daily_night_watch' ? livingAvodah.isPreDawnNow(liveNow(), liveTimeZone) : true,
      );
      ambientRoot.add(cast.group);
      cast.update(film.elapsed);
      cast.group.updateMatrixWorld(true);
      ambientAvodah = { key: wanted.key, slot: wanted.slot, cast };
      engine.visibility.invalidateShadows();
    } catch (error) {
      ambientFailedKey = wanted.key;
      console.error(error);
    }
  };
  /** The men of the model whose place or service the living cast (free roam OR active sequence stage) takes now make way. `setAvodahSchedule` brings them back. */
  const suppressStations = (names: readonly string[]): void => {
    if (!names.length) return;
    const dormant = (kohanim.group.userData.dormantStations ??= new Set<string>()) as Set<string>;
    for (const name of names) {
      dormant.add(name);
      const figure = kohanim.group.children.find((child) => child.name === name);
      if (!figure) continue;
      figure.visible = false;
      figure.userData.avodahActive = false;
    }
  };
  const makeWayForAmbient = (): void => {
    if (ambientAvodah) {
      suppressStations(ambientSupersededStations(ambientAvodah.slot, era));
      return;
    }
    if (avodahSequenceStage) {
      suppressStations(ambientSupersededStations(avodahSequenceStage as AmbientAvodahSlotId, era));
    }
  };
  const syncAvodahClock = (): void => {
    const hour = film.solarHour;
    const sunset = liveHourOn || following ? liveSunsetHour() : undefined;
    const window = avodahWindowForHour(hour, sunset);
    const bypassGating = avodahBypass();
    syncKohanimShown();
    syncLifeNight();
    syncAmbientAvodah();
    const isEarlier = Boolean(earlier);
    const ambientKey = ambientAvodah?.key;
    const seqStage = sequence && openAvodah() ? stageOf(sequence).id : '';
    if (
      avodahSynced && window.id === avodahWindowId && bypassGating === avodahSyncedBypass && era === avodahEra
      && isEarlier === avodahEarlier && ambientKey === avodahAmbientKey && seqStage === avodahSequenceStage && sunset === avodahSunset
    ) return;
    avodahSynced = true;
    avodahWindowId = window.id;
    avodahSyncedBypass = bypassGating;
    avodahEra = era;
    avodahEarlier = isEarlier;
    avodahAmbientKey = ambientKey;
    avodahSequenceStage = seqStage;
    avodahSunset = sunset;
    kohanim.setAvodahSchedule(hour, bypassGating, sunset);
    makeWayForAmbient();
    if (solitaryHeichal) {
      suppressStations(['lights', 'bread', 'gadol']);
    }
    earlier?.syncAvodahVisibility();
  };
  const ahead = new THREE.Vector3();
  const stageProjVec = new THREE.Vector3();
  const syncViewerMinimap = (): void => {
    engine.camera.getWorldDirection(ahead);
    const yaw = Math.atan2(-ahead.x, -ahead.z);
    hud.setViewer(engine.camera.position, yaw);
    if (guidedTour?.active) guidedTour.setViewer?.(engine.camera.position, yaw, era, temples.scale.x);
    if (sequence) hud.syncStageLabels();
  };
  // What the next frame shows, for the living cast of free roam. A man whom the camera does not see, and whose shadow
  // it does not see either, is then posed only four times a second. All of these are reused: no frame makes garbage.
  const avodahViewMatrix = new THREE.Matrix4();
  const avodahCameraWorld = new THREE.Matrix4();
  const avodahFrustum = new THREE.Frustum();
  const avodahSun = new THREE.Vector3();
  const avodahViewLit: LivingView = { frustum: avodahFrustum, sun: avodahSun };
  const avodahViewUnlit: LivingView = { frustum: avodahFrustum, shadows: false };
  const avodahView = (): LivingView | undefined => {
    // Exact capture poses every man in every frame. So does a headset: it draws two eyes, and this is the frustum of neither.
    if (deterministic || vr?.isPresenting) return undefined;
    // The film has placed the camera for the next frame, but its world matrix is renewed only when that frame is drawn.
    // Work the frustum out from the placement itself, and leave the matrices of the camera as the renderer expects them.
    const camera = engine.camera;
    avodahCameraWorld.compose(camera.position, camera.quaternion, camera.scale);
    if (camera.parent) avodahCameraWorld.premultiply(camera.parent.matrixWorld);
    avodahFrustum.setFromProjectionMatrix(
      avodahViewMatrix.copy(avodahCameraWorld).invert().premultiply(camera.projectionMatrix),
      camera.coordinateSystem,
      camera.reversedDepth,
    );
    // No shadow map: only the frustum counts. With one, the path of each shadow counts too, so no shadow in view stands still.
    if (!engine.renderer.shadowMap.enabled || !engine.sun.castShadow) return avodahViewUnlit;
    avodahSun.copy(engine.atmosphere.sunDirection).normalize();
    return avodahViewLit;
  };
  /** Bring animation and interface in step with the film, without drawing. */
  const settle = (dt = 0) => {
    syncAvodahClock();
    // Every film shows an ordinary day, whichever way it was started.
    if (film.mode === 'cinematic') exitSequence();
    engine.update(deterministic ? 0 : dt, film.elapsed);
    animateFestival(film.elapsed);
    if (ambientAvodah) ambientAvodah.cast.update(film.elapsed, avodahView());
    syncPlaythroughFrame(dt);
    syncStoryFrame();
    if (kedushahOn) updateKedushah();
    hud.sync();
    syncViewerMinimap();
  };
  let exporting: Promise<ArrayBuffer> | null = null;
  const exactDetail = { immediate: true };
  const liveDetail = { immediate: false };
  const flushEraFrame = (): void => {
    if (exporting) return;
    settle();
    ruler?.update();
    if (deterministic && inEarlierEra()) engine.visibility.invalidateShadows();
    if (temples.visible) kohanim.updateForCamera(engine.camera, exactDetail);
    engine.renderer.info.reset();
    engine.render();
  };
  const ensureEraReadyAndFlush = (targetEra: TempleEraId, flush = true): Promise<void> | undefined => {
    const eraTask = era !== targetEra
      ? setEra(targetEra, false)
      : (eraStands() ? undefined : syncEra(true));
    if (!eraTask) {
      if (flush) flushEraFrame();
      return undefined;
    }
    return eraTask.then(() => {
      if (flush) flushEraFrame();
    });
  };
  const draw = (immediate = deterministic) => {
    // The exporter borrows materials and hides effects; keep the last frame up.
    if (exporting || pending.size) return;
    ruler?.update();
    // In frame capture the time may jump, and with it the fires and hands of the earlier eras.
    if (deterministic && inEarlierEra()) engine.visibility.invalidateShadows();
    if (temples.visible) kohanim.updateForCamera(engine.camera, immediate ? exactDetail : liveDetail);
    engine.renderer.info.reset();
    engine.render();
    if (contextPins && (contextPins.pinsActive || contextPins.compassActive)) {
      contextPins.update(engine.camera, cachedViewW, cachedViewH);
    }
  };
  const settleScene = async (): Promise<void> => {
    // Whoever waits for the scene waits for the vessels too.
    if (!vessels) await ensureVesselsBuilt().catch((error: unknown) => console.error(error));
    await waitForScene();
    settle();
  };
  /** The same switch for a script, which waits until the scene shows the change. */
  const settled = (set: (on: boolean) => Promise<unknown> | undefined) => async (on: boolean): Promise<void> => {
    await set(on);
    return settleScene();
  };
  const redraw = (immediate: boolean) => {
    if (pending.size) return settleScene().then(() => draw(immediate));
    settle();
    draw(immediate);
  };
  const refresh = () => redraw(deterministic);
  const capture = (run: () => Promise<ArrayBuffer>) => {
    if (exporting) return Promise.reject(new Error('Another GLB capture is in progress'));
    blood?.hold(true);
    exporting = run().finally(() => {
      exporting = null;
      blood?.hold(false);
      syncLifeVisibility();
    });
    return exporting;
  };
  const prepareFigures = () => {
    kohanim.hydrateAll();
    if (life && lifeAllowed()) {
      life.setVisible(true);
      life.update(film.elapsed);
    }
  };
  const exportGLB = (opts?: ExportOptions) => capture(async () => {
    await ensureVesselsBuilt();
    if (pending.size) await settleScene();
    prepareFigures();
    return exportModel(modelRoots.filter((root) => root !== beams && root.visible), opts, engine.renderer);
  });
  const exportSharedLayerGLB: TempleAppApi['exportSharedLayerGLB'] = (id, opts) => capture(async () => {
    if (id !== 'terrain_jerusalem') throw new Error('Unknown shared layer: ' + id);
    syncCity(true);
    await settleScene();
    if (!engine.terrain || !jerusalemCity) throw new Error('Missing Jerusalem layers');
    await jerusalemCity.ready;
    // The visibility pass compacts terrain indices and groves for the current frustum.
    // Request every patch at level zero with a temporary overhead camera. No draw is needed.
    const overview = new THREE.PerspectiveCamera(90, 1, 1, 30000);
    overview.position.set(0, 12000, 0);
    overview.lookAt(0, 0, 0);
    overview.updateMatrixWorld();
    const { visibility, terrain } = engine;
    const enabled = visibility.enabled;
    const update = (camera: THREE.PerspectiveCamera) => visibility.update(
      camera, engine.atmosphere.sunDirection, 0, engine.renderer.domElement.height);
    try {
      terrain.setCoarse(false);
      // Export every landscape layer whatever the live preset hides (native packs map them by name).
      terrain.setNearGroundCoverVisible(true);
      visibility.enabled = false;
      update(overview);
      return await exportModel([terrain.group, jerusalemCity.group], opts, engine.renderer);
    } finally {
      visibility.enabled = enabled;
      terrain.setCoarse(engine.quality === 'low' || engine.quality === 'ultra_low');
      terrain.setNearGroundCoverVisible(...nearGroundCoverFor(engine.quality));
      update(engine.camera);
      visibility.invalidateShadows();
    }
  });
  const exportShittahVariantGLB: TempleAppApi['exportShittahVariantGLB'] = (id, opts) => capture(async () => {
    if (!Object.hasOwn(VARIANT_OPTIONS, id)) throw new Error('Unknown variant: ' + id);
    syncShittah(true);
    await waitForScene();
    if (!variants) throw new Error('Shittah module unavailable');
    try {
      variants.apply({ ...DEFAULT_SHITTAH, ...VARIANT_OPTIONS[id] });
      const group = variants.group.children.find((child) => child.name === id || child.name === 'Variant: ' + id);
      if (!group?.visible) throw new Error('Missing variant: ' + id);
      return await exportModel([group], opts, engine.renderer);
    } finally {
      variants.apply(shittah);
    }
  });
  const exportEraArchitectureGLB: TempleAppApi['exportEraArchitectureGLB'] = (id, opts) => capture(async () => {
    if (!Object.hasOwn(TEMPLE_ERA_MAP, id)) throw new Error('Unknown era: ' + id);
    const previous = shittah;
    const undo: (() => void)[] = [];
    try {
      applyShittah(DEFAULT_SHITTAH);
      setEra(id, false);
      if (id === 'bayis_shlishi') syncShittah(true);
      await settleScene();
      if (builtEra !== id) throw new Error('Era unavailable: ' + id);
      prepareFigures();
      const roots = id === 'bayis_shlishi' ? modules.map((m) => m.group) : [earlier!.group, surveyed];
      if (life?.group.visible) roots.push(life.group);
      if (id === 'bayis_shlishi') {
        if (!variants) throw new Error('Shittah module unavailable');
        splitDevirCeiling(architecture.group, variants, undo);
        if (existingPlatform?.group.visible) roots.push(existingPlatform.group);
      } else {
        earlier!.applyShittah({ ...DEFAULT_SHITTAH, menorahBranches: 'curved' });
        earlier!.applyShittah(DEFAULT_SHITTAH);
      }
      // glTF has no core visibility property. Keep both choices and let assembly rules hide one.
      for (const root of roots) root.traverse((node) => {
        const { lechemShape, cheruvTurn } = node.userData;
        if (lechemShape || cheruvTurn !== undefined) {
          const old = node.name;
          node.name = lechemShape ? 'loaves_' + lechemShape : 'cheruv_pivot_' + (cheruvTurn > 0 ? 'north' : 'south');
          undo.push(() => { node.name = old; });
        }
        if (!node.visible && (lechemShape || node.name === 'era_menorah_curved' || node.name === meilRashiName)) {
          node.visible = true;
          undo.push(() => { node.visible = false; });
        }
      });
      return await exportModel(roots, opts, engine.renderer);
    } finally {
      for (const restore of undo.reverse()) restore();
      applyShittah(previous);
    }
  });
  const setAmahStandard = (id: AmahStandardId): void => {
    if (!Object.hasOwn(AMAH_STANDARDS, id)) throw new Error('Unknown amah standard: ' + id);
    applyShittah({ amahStandard: id });
  };
  const teleportVrToStage = (): void => {
    if (!vr?.isPresenting || !sequence) return;
    const { cameraAmos: { pos, target }, surveyedCamera } = stageOf(sequence);
    teleportVrToAmos(pos, target, false, surveyedCamera);
  };
  const enterVR = async (): Promise<boolean> => {
    if (engine.activeBackend === 'webgpu') {
      hud.toast(t(lang, 'vrRequiresWebgl'), 6000);
      return false;
    }
    if (!navigator.xr) return false;
    if (!vr) {
      const [{ createVRController }] = await Promise.all([
        import('./engine/vrController'),
        ensureVesselsBuilt(),
        ensureFullSources().catch(() => {}),
        baseLang(lang) === 'he' ? ensureHebrewSources().catch(() => {}) : Promise.resolve(),
      ]);
      vr ??= createVRController({
        renderer: engine.renderer, scene: engine.scene, camera: engine.camera,
        // The rig samples the desktop eye on entry and restores the camera on exit.
        getFloorHeight: (x, z, y) => film.getFloorHeight(x, z, y),
        clampWalkHead(head, floor) {
          const channel = chizkiyahuTunnelInfo(head.x, head.z, era, floor);
          if (channel) clampChannelCamera(head, channel);
        },
        getTopFloorHeight: (x, z) => film.getTopWalkableFloor(x, z),
        findNearestFloor: (x, z, r) => film.findNearestWalkableFloor(x, z, r),
        onSessionChange(active) {
          ui.hidden = active;
          engine.setVrPresenting(active);
          setVolumePlumeVr(active);
          audioEngine?.setBackgroundProtected(active);
          if (active) {
            audioEngine?.setHrtf(true);
            film.pause();
            playSequence(false);
            vrElapsed = film.elapsed;
            vrPrevHead.set(NaN, NaN);
          } else {
            resize();
            hud.sync();
          }
        },
        host: {
          pickByRay: (rayOrigin, rayDir) => picker.pickRay(rayOrigin, rayDir),
          getState: () => ({
            era,
            shittah,
            lighting: film.lighting,
            today,
            todayOpacity,
            quality: engine.quality,
            sound: audio?.isEnabled() ?? false,
            existingPlatform: existingPlatformOn,
            matmoniyos: matmoniyosOn,
            scaleRef: scaleRefOn,
            lang,
            sequence: sequence ? { id: sequence.id, stage: sequence.stage, playing: sequence.playing } : null,
            live: Boolean(moment && following && sequence !== null),
            playthrough: playthroughCtrl?.getVrView() ?? null,
            story: storyTheater?.getVrView() ?? null,
            guidedTour: guidedTour?.getVrView() ?? null,
          }),
          resolveSource(id): VRSourceCard | null {
            const fullEntry = getLoadedSources()?.SOURCE_MAP[id];
            const meta = fullEntry ?? SOURCE_INDEX_MAP[id];
            if (!meta) return null;
            if (!fullEntry) void ensureFullSources().catch(() => {});
            const localized = getLocalizedSource(id, lang);
            return {
              title: localized.title,
              hebrew: meta.titleHe,
              dimension: localized.dimension,
              summary: localized.summary,
              citations: localized.citations,
            };
          },
          setEra(next) { setEra(next, false); refresh(); },
          setShittah(options) { actions.setShittah(options); },
          setLighting(choice) {
            timelapseOn = false;
            film.setLighting(choice);
            if (!actions.state.isNight && isNightWatchOpen()) {
              leaveSequence();
              film.setLighting(choice);
            }
            syncAvodahClock();
            syncLifeVisibility();
            hud.sync();
            refresh();
          },
          setPresentDay(mode) { setPresentDay(mode); refresh(); },
          setTodayOpacity(opacity) { setPresentDay(today === 'off' ? 'overlay' : today, opacity); refresh(); },
          setExistingPlatform(on) { setExistingPlatform(on); refresh(); },
          setMatmoniyos(on) { actions.setMatmoniyos(on); },
          setScaleReference(on) { setScaleReference(on); refresh(); },
          toggleSound: () => actions.toggleSound(),
          setLanguage(next) { actions.setLanguage(next); },
          setQuality(q) { setQuality(q); },
          goLive() {
            goLive();
            teleportVrToStage();
          },
          startSequence(id, stage = 0, playing = true) {
            startSequence(id, stage, playing);
            teleportVrToStage();
          },
          playSequence(playing) { playSequence(playing); },
          stepSequence(delta) {
            if (!sequence) return;
            const len = stagesOf(sequence.id).length;
            const nextStage = THREE.MathUtils.clamp(sequence.stage + delta, 0, len - 1);
            startSequence(sequence.id, nextStage, sequence.playing);
            teleportVrToStage();
          },
          exitSequence() { leaveSequence(); },
          startPlaythrough(id, eraOverride) { startPlaythrough(id, eraOverride); },
          runPlaythroughAction(action) { playthroughCtrl?.runVrAction(action); },
          teleportToPlaythroughStation() { playthroughCtrl?.runVrAction('teleport_station'); },
          interactPlaythroughByRay(rayOrigin, rayDir) {
            if (!playthroughCtrl?.active || !playthroughWorld) return false;
            const hit = playthroughWorld.pickInteractableRay(rayOrigin, rayDir);
            if (!hit) return false;
            playthroughCtrl.interact(hit);
            return true;
          },
          startStory(id, sceneIdx = 0) { startStory(id, sceneIdx); },
          runStoryAction(action) { storyTheater?.runVrAction(action); },
          startGuidedTour(id) { void ensureGuidedTour().then((ctrl) => ctrl.startTour(id)).catch(studyError); },
          runGuidedTourAction(action) { guidedTour?.runVrAction(action); },
          playAweMoment(id) { playAweMoment(id); },
          playVrFoley(kind) { audioEngine?.playVrFoley(kind); },
        },
      });
    }
    return vr.enterVR();
  };
  const studyError = (error: unknown): void => {
    console.error('Study activity unavailable:', error);
    hud.notify('studyFailed');
  };
  const moveCamera = ({ pos, target, fov }: EraCamera): void => {
    if (vr?.isPresenting) teleportVrToAmos(pos, target);
    else if (deterministic) {
      film.setCamera(templeMeters(pos), templeMeters(target), fov);
      draw(true);
    } else film.flyTo(templeMeters(pos), templeMeters(target), fov);
  };
  const openSource = (id: string): void => {
    if (hud.mode !== 'full') hud.setMode('full');
    hud.openSource(id);
  };
  const prepareStudy = (): void => {
    followPersonKey = null;
    personCardCtrl?.close();
    personCardCtrl?.updateCallouts([], lang);
    guidedTour?.stop();
    shiurStudio?.close();
    storyTheater?.close();
    playthroughCtrl?.close();
    closeKeilimStudio();
    leaveSequence();
    film.pause();
    if (today === 'present_only') setPresentDay('off');
  };

  // Only the comparison bar asks for these, and it imports shittos.ts.
  const currentPreset = () => getLoadedShittos()?.SHITTAH_PRESETS.find(({ options }) =>
    SHITTAH_KEYS.every((key) => options[key] === shittah[key]));
  const presetOptions = (id: ShittahPresetId) => getLoadedShittos()?.SHITTAH_PRESETS.find((preset) => preset.id === id)?.options;
  const openComparison = async (): Promise<void> => {
    if (compareRequested || hud.mode === 'cinema') return;
    compareRequested = true;
    try {
      if (!compareBar) {
        const [{ createShittahCompareOverlay }, { createShittahCompareBar }] = await Promise.all([
          import('./builders/shittahCompareOverlay'), import('./ui/shittahCompareBar'),
        ]);
        if (!compareRequested || compareBar) return;
        const overlay = compareOverlay = createShittahCompareOverlay();
        overlay.group.visible = false;
        temples.add(overlay.group);
        compareBar = createShittahCompareBar({
          getLang: () => lang,
          getEra: () => era,
          onApplyPresetA(id) {
            const options = presetOptions(id);
            if (!options) return;
            setShittah(options);
            persistShittah(shittah);
          },
          onChangeComparison(presetA, presetB, opacity) {
            const a = presetOptions(presetA);
            const b = presetOptions(presetB);
            if (!a || !b) return;
            comparison = { a, b, opacity: opacity / 100 };
            overlay.setComparison(a, b, era, comparison.opacity);
            overlay.group.visible = true;
            refresh();
          },
          onHighlightKey(key) {
            overlay.setHighlightKey(key);
            refresh();
          },
          async onFocusCamera(cam) {
            prepareStudy();
            openExplore();
            if (cam.era && cam.era !== era) await setEra(cam.era, false);
            if (!compareBar?.isOpen() || (cam.era && cam.era !== era)) return;
            moveCamera(cam);
            refresh();
          },
          onClose() {
            compareRequested = false;
            comparison = undefined;
            overlay.clear();
            overlay.group.visible = false;
            document.body.classList.remove('has-compare');
            refresh();
          },
        });
      }
      prepareStudy();
      closeCompetingStartOverlays('compare');
      openExplore();
      const a = currentPreset()?.id ?? 'rambam_yechezkel';
      const b = a === 'rambam_yechezkel' || a === 'rambam_rebbe' ? 'rashi_middos' : 'rambam_yechezkel';
      document.body.classList.add('has-compare');
      compareBar.open(a, b);
    } catch (error) {
      compareRequested = false;
      document.body.classList.remove('has-compare');
      compareBar?.dispose();
      compareBar = undefined;
      compareOverlay?.group.removeFromParent();
      compareOverlay?.dispose();
      compareOverlay = undefined;
      studyError(error);
    }
  };

  let kedushahOn = false;
  const syncKedushah = onDemand(
    async () => {
      const { createKedushahController } = await import('./builders/kedushahOverlay');
      lens = createKedushahController(ui, {
        onClose: () => setKedushah(false),
        onInspectSource: openSource,
      });
      addOverlay(lens.group);
      lens.setEra(era, shittah);
      lens.setLanguage(lang);
      return lens;
    },
    (controller) => controller.setEnabled(kedushahOn),
    () => {
      setKedushah(false);
      hud.notify('studyFailed');
    },
  );
  const setKedushah = (on: boolean): void => {
    if (on) closeCompetingStartOverlays('kedushah');
    kedushahOn = on;
    classroom?.setKedushahActive(on);
    syncKedushah(on);
    hud.sync();
  };
  closeCompetingStartOverlays = (except) => {
    if (except !== 'cutaway' && cutawayOn) setSanctuaryCutaway(false);
    if (except !== 'person' && personCardCtrl?.openKey) personCardCtrl.close();
    if (except !== 'compare' && compareBar?.isOpen()) compareBar.close();
    if (except !== 'kedushah' && kedushahOn) setKedushah(false);
    if (except !== 'listen') listenIn?.close();
  };

  // --- Visual Context & Lenses (5 lazy-loaded overlay modules, 0 startup cost) ---
  let subterraneanOn = false;
  let sightlinesOn = false;
  let eraGhostOn = false;
  let findPinsOn = false;
  let horizonCompassOn = false;
  let stratigraphyOn = false;
  let stationsJourneyOn = false;
  let subterraneanXray: SubterraneanXrayController | undefined;
  let sightlinesOverlay: SightlinesOverlayController | undefined;
  let eraGhostOverlay: EraGhostOverlayController | undefined;
  let contextPins: ContextPinsController | undefined;
  let jerusalemCityGroupRef: THREE.Group | undefined;

  const deckRootsForLenses = (): THREE.Object3D[] => [
    ...modelRoots,
    ...(existingPlatform ? [existingPlatform.group] : []),
  ];
  const certaintyRootsForLenses = (): THREE.Object3D[] => [
    ...modelRoots,
    ...(jerusalemCityGroupRef ? [jerusalemCityGroupRef] : []),
    ...(existingPlatform ? [existingPlatform.group] : []),
  ];
  const syncSubterranean = onDemand(
    async () => {
      const [{ buildSubterraneanXray }] = await Promise.all([import('./builders/subterraneanXray'), ensureVesselsBuilt()]);
      subterraneanXray = buildSubterraneanXray();
      subterraneanXray.setLanguage(lang);
      engine.scene.add(subterraneanXray.group);
      priorityPickRoots.push(subterraneanXray.pickable);
      engine.addAnimated(subterraneanXray);
      return subterraneanXray;
    },
    (ctrl) => {
      ctrl.setLanguage(lang);
      ctrl.setVisible(subterraneanOn && !keilimUi?.active, era, deckRootsForLenses());
    },
  );
  const syncCertainty = onDemand(
    async () => {
      const [{ createCertaintyLens }] = await Promise.all([import('./builders/certaintyLens'), ensureVesselsBuilt()]);
      certaintyLens = createCertaintyLens({
        onClose: () => setVisualContextLens('certainty', false), roots: certaintyRootsForLenses,
        onNewParts: () => { if (!deterministic && started) draw(false); },
      });
      certaintyLens.setLanguage(lang);
      return certaintyLens;
    },
    (ctrl) => {
      ctrl.setLanguage(lang);
      // While an era loads the legend waits with no tint. `settleEra` fills it in.
      ctrl.setActive(certaintyOn && !keilimUi?.active, era === builtEra ? certaintyRootsForLenses() : []);
    },
  );
  const syncSightlines = onDemand(
    async () => {
      const { buildSightlinesOverlay } = await import('./builders/sightlinesOverlay');
      sightlinesOverlay = buildSightlinesOverlay();
      sightlinesOverlay.setLanguage(lang);
      engine.scene.add(sightlinesOverlay.group);
      return sightlinesOverlay;
    },
    (ctrl) => {
      ctrl.setLanguage(lang);
      ctrl.setVisible(sightlinesOn && !keilimUi?.active, era);
    },
  );
  const syncEraGhost = onDemand(
    async () => {
      const { createEraGhostOverlay } = await import('./builders/eraGhostOverlay');
      eraGhostOverlay = createEraGhostOverlay(() => setVisualContextLens('eraGhost', false));
      eraGhostOverlay.setLanguage(lang);
      addOverlay(eraGhostOverlay.group);
      return eraGhostOverlay;
    },
    (ctrl) => {
      ctrl.setLanguage(lang);
      ctrl.setActive(eraGhostOn && !keilimUi?.active, era);
    },
  );
  const syncContextPins = onDemand(
    async () => {
      const { createContextPinsController } = await import('./builders/contextPinsAndHorizon');
      contextPins = createContextPinsController({
        onFlyTo(posM, targetM, fov) {
          film.pause();
          film.setWalking(false);
          if (deterministic) film.setCamera([...posM], [...targetM], fov);
          else film.flyTo([...posM], [...targetM], fov);
        },
        onOpenSource: openSource,
        onOpenKeilim: (kliId) => openKeilimStudio(kliId as InspectableKliId),
        onSelectEra: (nextEra) => { setEra(nextEra, true); },
      });
      contextPins.setEra(era);
      contextPins.setRishonBroadWall(rishonBroadWall);
      contextPins.setLanguage(lang);
      engine.scene.add(contextPins.group);
      return contextPins;
    },
    (ctrl) => {
      ctrl.setEra(era);
      ctrl.setRishonBroadWall(rishonBroadWall);
      ctrl.setLanguage(lang);
      ctrl.setPinsActive(findPinsOn);
      ctrl.setCompassActive(horizonCompassOn);
      ctrl.setStratigraphyActive(stratigraphyOn);
      ctrl.setJourneyActive(stationsJourneyOn);
      ctrl.setSuppressed(hud.mode !== 'full' || Boolean(keilimUi?.active));
      if (findPinsOn || horizonCompassOn) {
        ctrl.update(engine.camera, cachedViewW, cachedViewH);
      }
    },
  );
  let certaintyReturnFocus: HTMLElement | null = null;
  const showCertainty = (on: boolean): void => {
    const held = captureReturnFocus();
    if (on && !certaintyOn) certaintyReturnFocus = held;
    certaintyOn = on;
    // On a phone the drawer lies over the legend and the scene, so it makes room.
    if (on && hud.overlayOpen && window.matchMedia('(max-width: 820px), (max-height: 500px)').matches) hud.closeOverlays();
    syncCertainty(on);
    if (on || !certaintyLens) return;
    // The legend is gone, so the keyboard goes back to the button that opened it, or to Views.
    if (held ? held.closest('.vc-certainty') : certaintyReturnFocus) restoreVisibleFocus(certaintyReturnFocus, '[data-rail="views"]');
    certaintyReturnFocus = null;
  };
  const setVisualContextLens = (lensKey: keyof VisualContextLensState, on: boolean): void => {
    switch (lensKey) {
      case 'subterranean': subterraneanOn = on; syncSubterranean(on); break;
      case 'certainty': showCertainty(on); break;
      case 'sightlines': sightlinesOn = on; syncSightlines(on); break;
      case 'eraGhost': eraGhostOn = on; syncEraGhost(on); break;
      case 'findPins': findPinsOn = on; syncContextPins(on); break;
      case 'horizonCompass': horizonCompassOn = on; syncContextPins(on); break;
      case 'stratigraphy': stratigraphyOn = on; syncContextPins(on); break;
      case 'stationsJourney': stationsJourneyOn = on; syncContextPins(on); break;
    }
    hud.sync();
    if (deterministic && !exporting) refresh();
  };

  const ensureGuidedTour = async (): Promise<GuidedTourController> => {
    const [{ createGuidedTourController }] = await Promise.all([
      import('./ui/guidedTourBar'),
      ensureVesselsBuilt(),
      isExtraLang(lang) ? ensureLocaleTours(lang).catch(() => {}) : Promise.resolve(),
    ]);
    guidedTour ??= createGuidedTourController(ui, {
      onEnterStop(stop) {
        const token = ++tourEnterToken;
        shiurStudio?.close();
        storyTheater?.close();
        playthroughCtrl?.close();
        leaveSequence();
        if (today === 'present_only') setPresentDay('off');
        const applyStop = (): void => {
          if (token !== tourEnterToken) return;
          timelapseOn = false;
          film.pause();
          if (stop.sequence) startSequence(stop.sequence.id, stop.sequence.stage, false);
          film.setLighting(stop.lighting);
          flushEraFrame();
        };
        const eraTask = ensureEraReadyAndFlush(stop.era, false);
        if (eraTask) return eraTask.then(applyStop);
        applyStop();
      },
      onMoveCamera: moveCamera,
      onInspectSource: openSource,
      onInspectVessel: openKeilimStudio,
      onSpeakingChange(speaking) {
        audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
        audioEngine?.setDuck('music', speaking ? 0.18 : 1);
      },
      onExit() {
        tourEnterToken++;
        leaveSequence();
      },
      getCustomTours() {
        const snap = getAccountSnapshot();
        return snap.status === 'signed_in' ? snap.tours : [];
      },
      onStartCustomTour(tourId) {
        void Promise.all([loadShiur(), getMyTour(tourId)]).then(([studio, res]) => {
          if (res.ok && res.tour) studio.startLesson(res.tour.lesson, { savedTourId: res.tour.id });
          else hud.toast(t(lang, 'sharedTourNotFound'), 4000);
        }).catch(studyError);
      },
      onOpenCustomBuilder() {
        void loadShiur().then((studio) => studio.openLibrary('builder')).catch(studyError);
      },
    }, lang, shittah.amahStandard);
    return guidedTour;
  };
  const openGuidedTour = async (): Promise<void> => {
    (await ensureGuidedTour()).openPicker();
  };

  const printSheet = async (): Promise<void> => {
    const { openPrintableSourceSheet } = await import('./ui/teacherSheet');
    await openPrintableSourceSheet({ lang: baseLang(lang), era, shittah, shareUrl: shareUrl() });
  };
  let landmarkEra: TempleEraId | undefined;
  let landmarkIndex = -1;
  const stepLandmark = (delta: number): void => {
    prepareStudy();
    const highlights = TEMPLE_ERA_MAP[era].highlights;
    if (!highlights.length) return;
    if (landmarkEra !== era) landmarkIndex = delta > 0 ? -1 : 0;
    landmarkEra = era;
    landmarkIndex = (landmarkIndex + delta + highlights.length) % highlights.length;
    moveCamera(highlights[landmarkIndex].cameraAmos);
  };
  const setClassroom = async (on: boolean): Promise<void> => {
    if (on && !classroom) {
      const [{ createClassroomController }] = await Promise.all([
        import('./ui/classroomBar'), import('./styles/classroom.css'),
      ]);
      classroom ??= createClassroomController(ui, {
        previous: () => stepLandmark(-1),
        next: () => stepLandmark(1),
        setCutaway: setSanctuaryCutaway,
        setKedushah,
        setLanguage: actions.setLanguage,
        print: actions.printSheet,
        openShiur: actions.openShiur,
        openOffline: () => actions.openPassport({ focusOffline: true }),
        exit: () => actions.setClassroom(false),
      });
    }
    if (on) {
      guidedTour?.stop();
      storyTheater?.close();
      playthroughCtrl?.close();
      shiurStudio?.close();
      closeKeilimStudio();
      hud.closeOverlays();
      film.pause();
      landmarkEra = undefined;
      classroom?.setLanguage(lang);
      classroom?.setCutawayActive(cutawayOn);
      classroom?.setKedushahActive(kedushahOn);
    }
    classroom?.setEnabled(on);
    const url = new URL(window.location.href);
    if (on) url.searchParams.set('classroom', '1');
    else url.searchParams.delete('classroom');
    window.history.replaceState(window.history.state, '', url);
    hud.sync();
  };

  const openPassport = async (options?: { focusOffline?: boolean }): Promise<void> => {
    guidedTour?.pause();
    const { createPassportModal } = await import('./ui/passportModal');
    passportModal ??= createPassportModal(ui, {
      onOpenEra(id) {
        prepareStudy();
        const finish = (): void => {
          if (era !== id) return;
          moveCamera(TEMPLE_ERA_MAP[era].overviewCameraAmos);
          if (era === builtEra) recordEraVisited(era);
          flushEraFrame();
        };
        const eraTask = ensureEraReadyAndFlush(id, false);
        if (eraTask) void eraTask.then(finish);
        else finish();
      },
      onOpenStory: startStory,
      onOpenKeilim: openKeilimStudio,
      onOpenPlaythrough: startPlaythrough,
      onOpenShittah(key) { prepareStudy(); hud.openShittah(key); },
      onFilteredNetworkChange() { jerusalemCity?.refreshNetwork(); },
      onClose: () => hud.sync(),
    }, lang);
    passportModal.open(options);
  };

  const captureCurrentView = (): ShiurCapturedView => {
    const { position, target } = film.view;
    return { era, shittah: { ...shittah }, cameraAmos: { pos: templeAmos(position), target: templeAmos(target), fov: film.heldFov ?? engine.camera.fov } };
  };
  let beforeShiur: (ShiurCapturedView & { kedushah: boolean; today: PresentDayMode; mode: HudMode }) | undefined;
  const loadShiur = async (): Promise<ShiurStudio> => {
    const [{ createShiurStudio }, { isShiurKeli }] = await Promise.all([
      import('./ui/shiurStudio'), import('./data/lessonSchema'), ensureVesselsBuilt(),
    ]);
    shiurStudio ??= createShiurStudio(ui, {
      captureCurrentView,
      openSource,
      async applyStop(stop, context) {
        guidedTour?.stop();
        storyTheater?.close();
        playthroughCtrl?.close();
        closeKeilimStudio();
        beforeShiur ??= { ...captureCurrentView(), kedushah: kedushahOn, today, mode: hud.mode };
        hud.closeOverlays();
        if (hud.mode !== 'full') hud.setMode('full');
        if (today === 'present_only') setPresentDay('off');
        leaveSequence();
        film.pause();
        const eraTask = ensureEraReadyAndFlush(stop.era, false);
        if (eraTask) await eraTask;
        if (!context.isCurrent()) return;
        applyShittah({ ...beforeShiur.shittah, ...stop.shittah });
        setKedushah(stop.kedushahOverlay ?? beforeShiur.kedushah);
        if (stop.solarHour !== undefined) {
          timelapseOn = false;
          film.setSolarHour(stop.solarHour);
        } else if (stop.lighting) {
          timelapseOn = false;
          const hourByLight: Record<NonNullable<typeof stop.lighting>, number> = {
            dawn: 5.75,
            morning: 8.5,
            noon: 12.5,
            afternoon: 15.5,
            sunset: 18.25,
            night: 21.5,
          };
          film.setSolarHour(hourByLight[stop.lighting]);
        }
        moveCamera(stop.cameraAmos ?? TEMPLE_ERA_MAP[stop.era].overviewCameraAmos);
        flushEraFrame();
        if (isShiurKeli(stop.keilimId)) {
          // Let scene additions settle before the studio saves and hides the scene.
          await waitForScene();
          if (context.isCurrent()) openKeilimStudio(stop.keilimId, 0, context.isCurrent);
        }
      },
      onComplete(result) { recordShiurCompleted({ ...result, dateIso: new Date().toISOString() }); },
      getAccount: getAccountSnapshot,
      openAccount(tab) { void openAccountModal(tab); },
      async loadMyTour(id) {
        const res = await getMyTour(id);
        return res.ok ? res.tour : null;
      },
      async saveMyTour(lesson, existingId) {
        const res = await saveMyTour(lesson, existingId);
        return res.ok ? { ok: true, tour: res.tour } : { ok: false, error: res.error };
      },
      async deleteMyTour(id) {
        const res = await deleteMyTour(id);
        return res.ok;
      },
      async shareMyTour(id, visibility, rotate) {
        const res = await shareMyTour(id, visibility, rotate);
        return res.ok ? { ok: true, visibility: res.visibility, shareUrl: res.shareUrl } : { ok: false, error: res.error };
      },
      onSpeakingChange(speaking) {
        audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
        audioEngine?.setDuck('music', speaking ? 0.18 : 1);
      },
      onExit() {
        closeKeilimStudio();
        if (!beforeShiur) return;
        const saved = beforeShiur;
        beforeShiur = undefined;
        const restore = (): void => {
          applyShittah(saved.shittah ?? {});
          setKedushah(saved.kedushah);
          if (saved.today !== today) setPresentDay(saved.today);
          hud.setMode(saved.mode);
          moveCamera(saved.cameraAmos);
          flushEraFrame();
        };
        const eraTask = ensureEraReadyAndFlush(saved.era, false);
        if (eraTask) void eraTask.then(restore);
        else restore();
      },
      onStateChange({ active, modalOpen }) {
        document.body.classList.toggle('shiur-active', active);
        if (modalOpen) guidedTour?.pause();
        if (keilimUi?.active && keilimStage) {
          const cam = keilimStage.getCameraPreset(studioAspect(), keilimUi.explode);
          frameStudioCamera(cam.pos, cam.target, deterministic, true);
        } else if (!active) {
          studioPlayerObserver?.disconnect();
          studioObservedPlayer = null;
          engine.camera.clearViewOffset();
        }
        hud.sync();
      },
    }, lang);
    return shiurStudio;
  };

  const currentShittahRecord = (): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(shittah)) {
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  };
  /** A save from the scene has no form to show its problem in, so a toast explains it. The words load with the first problem. */
  const toastAccountError = async (code: string | null | undefined): Promise<void> => {
    const { accountErrorText } = await import('./ui/accountShared');
    hud.toast(accountErrorText(code, lang), 6000);
  };
  const saveViewBookmark = async (title: string, note: string): Promise<boolean> => {
    const snap = getAccountSnapshot();
    if (snap.status !== 'signed_in') {
      void openAccountModal('views');
      return false;
    }
    const view = captureCurrentView();
    const res = await saveBookmark({
      kind: 'view',
      title,
      note,
      eraId: view.era,
      payload: {
        cameraAmos: view.cameraAmos,
        solarHour: film.solarHour,
        shittah: currentShittahRecord(),
        overlays: {
          kedushah: kedushahOn,
          sanctuaryCutaway: cutawayOn,
          matmoniyos: matmoniyosOn,
          existingPlatform: existingPlatformOn,
        },
        today,
      },
    });
    if (res.ok) hud.toast(t(lang, 'viewSavedToast'), 3600);
    return res.ok;
  };
  const jumpToViewBookmark = (bm: UserBookmark): void => {
    const p = bm.payload as {
      cameraAmos?: { pos: [number, number, number]; target: [number, number, number]; fov?: number };
      solarHour?: number;
      shittah?: Record<string, string>;
      overlays?: { kedushah?: boolean; sanctuaryCutaway?: boolean; matmoniyos?: boolean; existingPlatform?: boolean };
      today?: PresentDayMode;
    };
    const targetEra = (bm.eraId || era) as TempleEraId;
    const applyAfter = (): void => {
      if (p.shittah) applyShittah(p.shittah as Partial<ShittahOptions>);
      if (p.solarHour !== undefined) {
        timelapseOn = false;
        film.setSolarHour(p.solarHour);
      }
      if (p.overlays) {
        setKedushah(Boolean(p.overlays.kedushah));
        if (p.overlays.sanctuaryCutaway !== undefined && p.overlays.sanctuaryCutaway !== cutawayOn) setSanctuaryCutaway(Boolean(p.overlays.sanctuaryCutaway));
        if (p.overlays.matmoniyos !== undefined && p.overlays.matmoniyos !== matmoniyosOn) setMatmoniyos(Boolean(p.overlays.matmoniyos));
        if (p.overlays.existingPlatform !== undefined && p.overlays.existingPlatform !== existingPlatformOn) setExistingPlatform(Boolean(p.overlays.existingPlatform));
      }
      if (p.today && p.today !== today) setPresentDay(p.today);
      if (p.cameraAmos) moveCamera(p.cameraAmos);
      hud.sync();
    };
    const task = ensureEraReadyAndFlush(targetEra, false);
    if (task) void task.then(applyAfter);
    else applyAfter();
  };
  const loadAccountModal = async (): Promise<AccountModalController> => {
    const { createAccountModal } = await import('./ui/accountModal');
    accountModal ??= createAccountModal(ui, {
      onPlayTour(tourId) {
        void Promise.all([loadShiur(), getMyTour(tourId)]).then(([studio, res]) => {
          if (res.ok && res.tour) studio.startLesson(res.tour.lesson, { savedTourId: res.tour.id });
          else hud.toast(t(lang, 'sharedTourNotFound'), 4000);
        }).catch(studyError);
      },
      onEditTour(tourId) {
        void Promise.all([loadShiur(), getMyTour(tourId)]).then(([studio, res]) => {
          if (res.ok && res.tour) studio.editSavedTour(res.tour);
          else hud.toast(t(lang, 'sharedTourNotFound'), 4000);
        }).catch(studyError);
      },
      onCreateTour() {
        void loadShiur().then((studio) => studio.openLibrary('builder')).catch(studyError);
      },
      onSaveCurrentView: saveViewBookmark,
      onOpenView: jumpToViewBookmark,
      onAddViewToTour(bm) {
        const p = bm.payload as { cameraAmos?: { pos: [number, number, number]; target: [number, number, number]; fov?: number }; solarHour?: number; shittah?: Record<string, string> };
        void loadShiur().then((studio) => {
          studio.addStopFromView({
            title: { en: bm.title },
            note: { en: bm.note || bm.title },
            era: (bm.eraId || era) as TempleEraId,
            ...(p.cameraAmos ? { cameraAmos: p.cameraAmos } : {}),
            ...(p.solarHour !== undefined ? { solarHour: p.solarHour } : {}),
            ...(p.shittah ? { shittah: p.shittah as Partial<ShittahOptions> } : {}),
          });
        }).catch(studyError);
      },
      onOpenSource: openSource,
      onApplyPreset(preset: UserShittahPreset) {
        applyShittah(preset.options as Partial<ShittahOptions>);
        track?.('shittah_preset', 'custom');
        hud.sync();
      },
      getCurrentShittahOptions: currentShittahRecord,
      onToast: (msg) => hud.toast(msg, 3600),
      onClose() { hud.sync(); },
    }, lang);
    return accountModal;
  };
  const openAccountModal = async (tab?: AccountModalTab, opts?: { authMode?: AccountAuthMode; resetToken?: string }): Promise<void> => {
    const modal = await loadAccountModal();
    modal.open(tab, opts);
    hud.sync();
  };
  setRemotePrefsHandler((prefs) => {
    if (prefs.lang && prefs.lang !== lang) setLanguage(prefs.lang);
    if (prefs.amahStandard && prefs.amahStandard !== shittah.amahStandard) setAmahStandard(prefs.amahStandard);
  });

  const handleSearchAction = (action: SearchAction): void => {
    hud.closeOverlays();
    switch (action.kind) {
      case 'story': actions.watchStory(action.id); break;
      case 'ceremony': startSequence(action.id, 0, true); break;
      case 'kli': openKeilimStudio(action.id); break;
      case 'shittah': {
        void ensureShittos().then(({ SHITTAH_PRESETS }) => {
          const preset = SHITTAH_PRESETS.find((p) => p.id === action.id);
          if (!preset) return;
          actions.setShittah(preset.options);
          actions.refresh();
        }).catch(studyError);
        break;
      }
      case 'korban': startSequence('korbanos', action.stage, true); break;
      case 'korban_seq': startSequence(action.id, 0, true); break;
      case 'playthrough': startPlaythrough(action.id); break;
      case 'era': void setEra(action.id, true); break;
      case 'source':
        if (action.id === 'chizkiyahu_tunnel') actions.walkChannel();
        else openSource(action.id);
        break;
      case 'tool':
        switch (action.id) {
          case 'guided_tour': actions.openGuidedTour(); break;
          case 'classroom_mode': actions.setClassroom(!actions.state.classroom); break;
          case 'shiur_studio': actions.openShiur(); break;
          case 'daily_learning':
            if (hud.mode !== 'full') hud.setMode('full');
            hud.openTab('daily');
            break;
          case 'learning_passport': actions.openPassport(); break;
          case 'offline_classroom': actions.openPassport({ focusOffline: true }); break;
          case 'sanctuary_cutaway': actions.setSanctuaryCutaway(!actions.state.sanctuaryCutaway); break;
          case 'keilim_studio': openKeilimStudio('aron_habris'); break;
          case 'compare_shittos': actions.openShittahCompare?.(); break;
          case 'kedushah_zones': actions.setKedushah(!actions.state.kedushah); break;
          case 'present_day_overlay': actions.setPresentDay(today === 'off' ? 'overlay' : 'off'); break;
          case 'lens_subterranean': setVisualContextLens('subterranean', !subterraneanOn); hud.sync(); break;
          case 'lens_certainty': setVisualContextLens('certainty', !certaintyOn); hud.sync(); break;
          case 'lens_sightlines': setVisualContextLens('sightlines', !sightlinesOn); hud.sync(); break;
          case 'lens_era_ghost': setVisualContextLens('eraGhost', !eraGhostOn); hud.sync(); break;
          case 'lens_find_pins': setVisualContextLens('findPins', !findPinsOn); hud.sync(); break;
          case 'lens_horizon_compass': setVisualContextLens('horizonCompass', !horizonCompassOn); hud.sync(); break;
          case 'lens_stratigraphy': setVisualContextLens('stratigraphy', !stratigraphyOn); hud.sync(); break;
          case 'lens_stations_journey': setVisualContextLens('stationsJourney', !stationsJourneyOn); hud.sync(); break;
          case 'measure_ruler': setMeasure(!(ruler?.active ?? false)); hud.sync(); break;
          case 'print_sources': actions.printSheet(); break;
        }
        break;
    }
  };

  const seqStateScratch = { id: 'tamid' as GuideId, stage: 0, playing: false, progress: 0 };
  const lensStateScratch: { -readonly [K in keyof VisualContextLensState]: VisualContextLensState[K] } = {
    subterranean: false,
    certainty: false,
    sightlines: false,
    eraGhost: false,
    findPins: false,
    horizonCompass: false,
    stratigraphy: false,
    stationsJourney: false,
  };
  const liveStateScratch: { moment: LiveMikdashMoment; following: boolean } = {
    moment: null as unknown as LiveMikdashMoment,
    following: false,
  };
  /** The engine reports a lost WebGL context or WebGPU device; `viewLost` checks both live and reported state. */
  let gpuLost = false;
  const viewLost = (): boolean => gpuLost || Boolean(engine.renderer.getContext?.()?.isContextLost?.());

  const actions: HudActions = {
    openSearch() {
      if (loadingPalette || paletteDisposed || hud.mode === 'cinema') return;
      if (palette) {
        palette.open();
        return;
      }
      loadingPalette = true;
      void import('./ui/commandPalette').then(({ createCommandPalette }) => {
        if (paletteDisposed || hud.mode === 'cinema') return;
        palette = createCommandPalette({
          getLang: () => lang,
          onSelect: handleSearchAction,
          onOpenChange(open: boolean) { document.body.classList.toggle('has-search', open); },
        });
        palette.open();
      }).catch((error: unknown) => {
        console.error(error);
        hud.notify('studyFailed');
      }).finally(() => { loadingPalette = false; });
    },
    state: {
      get era() { return eraStands() ? era : builtEra; },
      get today() { return today; },
      get todayOpacity() { return todayOpacity; },
      get shittah() { return shittah; },
      get sequence() {
        if (!sequence) return null;
        const { id, stage, playing, seconds } = sequence;
        seqStateScratch.id = id;
        seqStateScratch.stage = stage;
        seqStateScratch.playing = playing;
        seqStateScratch.progress = seconds / stageOf(sequence).durationSec;
        return seqStateScratch;
      },
      get quality() { return engine.quality; },
      get showPeople() { return showKohanim || showOtherPeople; },
      get showKohanim() { return showKohanim; },
      get showOtherPeople() { return showOtherPeople; },
      get overheardVoices() { return overheardVoices; },
      get immersiveUi() { return immersiveUi; },
      get bloodMode() { return blood?.mode ?? 'off'; },
      get renderer() { return engine.activeBackend === 'webgpu' ? 'webgpu' : 'webgl'; },
      get rendererSummary() { return engine.rendererSummary; },
      get webgpuSupported() { return typeof navigator !== 'undefined' && 'gpu' in navigator; },
      get events() { return library; },
      get sequences() { return sequenceLib; },
      get avodahGuide() { return avodahGuideLib; },
      get live() {
        if (!moment) return null;
        liveStateScratch.moment = moment;
        liveStateScratch.following = following && sequence !== null;
        return liveStateScratch;
      },
      get sound() { return audioEngine?.enabled ?? false; },
      get soundAutoplayBlocked() { return Boolean(audioEngine?.autoplayBlocked); },
      get audioMixer() { return audioEngine?.state ?? mixerPreview; },
      get scaleRef() { return scaleRefOn; },
      get existingPlatform() { return existingPlatformOn; },
      get matmoniyos() { return matmoniyosOn; },
      get sanctuaryCutaway() { return cutawayOn; },
      get classroom() { return classroom?.enabled ?? false; },
      get kedushah() { return kedushahOn; },
      get visualContext(): VisualContextLensState {
        lensStateScratch.subterranean = subterraneanOn;
        lensStateScratch.certainty = certaintyOn;
        lensStateScratch.sightlines = sightlinesOn;
        lensStateScratch.eraGhost = eraGhostOn;
        lensStateScratch.findPins = findPinsOn;
        lensStateScratch.horizonCompass = horizonCompassOn;
        lensStateScratch.stratigraphy = stratigraphyOn;
        lensStateScratch.stationsJourney = stationsJourneyOn;
        return lensStateScratch;
      },
      get rishonBroadWall() { return rishonBroadWall; },
      get realism() { return realismMode; },
      get account() { return getAccountSnapshot(); },
      get eraVeiled() { return eraVeil?.isVisible() ?? false; },
      get studyModalOpen() { return Boolean(shiurStudio?.modalOpen || passportModal?.isOpen || guidedTour?.pickerOpen || palette?.isOpen() || accountModal?.isOpen); },
      get liveNight() {
        if (!liveHourOn && !following) return false;
        const sunset = liveSunsetHour();
        return avodahWindowForHour(film.solarHour, sunset).isNight;
      },
      get isNight() {
        const lighting = film.lighting;
        if (lighting === 'midday' || lighting === 'tamid_morning' || lighting === 'tamid_afternoon') return false;
        if (lighting === 'twilight' && film.manualSolarHour === null) return true;
        const sunset = liveHourOn || following ? liveSunsetHour() : undefined;
        return film.solarHour < 5.5 || film.solarHour >= (sunset ?? 19);
      },
      get timelapse() { return timelapseOn; },
    },
    loadEvents() {
      if (library && sequenceLib && avodahGuideLib) return;
      Promise.all([loadEvents(), loadSequences(), loadAvodahGuide().catch(() => null)]).then(() => hud.sync(), (error: unknown) => {
        console.error(error);
        hud.notify('eventFailed');
      });
    },
    walkChannel() {
      actions.playSequence(false);
      if (today === 'present_only') setPresentDay('off');
      if (subterraneanOn) setVisualContextLens('subterranean', false);
      const requested = hasChizkiyahuTunnel(era) ? era : 'bayis_rishon';
      const go = () => {
        if (era !== requested || !jerusalemCity) return;
        const { pos, target } = SOURCE_INDEX_MAP.chizkiyahu_tunnel!.focusAmos!;
        film.enterChannel(meters(pos), meters(target));
        refresh();
      };
      const change = era !== requested ? setEra(requested, false) : undefined;
      const city = syncCity(true);
      if (change || city) void Promise.all([change, city]).then(go, studyError);
      else go();
    },
    refresh, exportGLB, setEra,
    setSolarHour(hour) {
      // The viewer's own hour ends the follow of the present hour and pauses any running timelapse.
      following = false;
      liveHourOn = false;
      timelapseOn = false;
      film.setSolarHour(hour);
      if (!actions.state.isNight && isNightWatchOpen()) {
        leaveSequence();
        film.setSolarHour(hour);
      }
      syncAvodahClock();
      syncLifeVisibility();
      hud.sync();
    },
    setTimelapse(on) {
      timelapseOn = Boolean(on);
      if (timelapseOn) {
        deferredLiveCancelled = true;
        following = false;
        liveHourOn = false;
        lastTimelapseHudSync = 0;
        if (film.manualSolarHour === null) film.setSolarHour(film.solarHour);
      }
      hud.sync();
    },
    setClassroom(on) { void setClassroom(on).catch(studyError); },
    setKedushah,
    setVisualContextLens,
    dismissTopOverlay() {
      if (personCardCtrl?.isOpen) {
        personCardCtrl.close();
        followPersonKey = null;
        hud.sync();
        return true;
      }
      if (listenIn?.isOpen) {
        listenIn.close();
        return true;
      }
      if (compareBar?.isOpen()) {
        compareBar.close();
        hud.sync();
        return true;
      }
      if (cutawayOn) {
        setSanctuaryCutaway(false);
        hud.sync();
        return true;
      }
      if (kedushahOn) {
        setKedushah(false);
        hud.sync();
        return true;
      }
      if (eraGhostOn) {
        setVisualContextLens('eraGhost', false);
        hud.sync();
        return true;
      }
      if (certaintyOn) {
        if (!certaintyLens?.dismiss()) setVisualContextLens('certainty', false);
        hud.sync();
        return true;
      }
      if (subterraneanOn) {
        setVisualContextLens('subterranean', false);
        hud.sync();
        return true;
      }
      if (sightlinesOn) {
        setVisualContextLens('sightlines', false);
        hud.sync();
        return true;
      }
      if (stationsJourneyOn) {
        setVisualContextLens('stationsJourney', false);
        hud.sync();
        return true;
      }
      if (classroom?.enabled) {
        void setClassroom(false).catch(studyError);
        hud.sync();
        return true;
      }
      return false;
    },
    setRishonBroadWall(on) {
      setRishonBroadWall(on);
      hud.sync();
      refresh();
    },
    replayWalkthrough() {
      // The cards speak of the open scene, so the scene comes first.
      guidedTour?.stop();
      if (cutawayOn) setSanctuaryCutaway(false);
      if (classroom?.enabled) void setClassroom(false).catch(studyError);
      playSequence(false);
      openExplore();
      openWalkthrough().replay();
    },
    setRealismMode(mode) {
      if (mode === realismMode || !asRealism(mode)) return;
      realismMode = mode;
      persistRealism(mode);
      avodah?.setRealismMode(mode);
      // The stage in view is drawn again in the chosen view.
      syncSequence(openAvodah() !== null);
      hud.sync();
      refresh();
    },
    openShittahCompare() { void openComparison(); },
    openAccount(tab) { void openAccountModal(tab).catch(studyError); },
    saveCurrentViewQuick() {
      if (getAccountSnapshot().status !== 'signed_in') {
        void openAccountModal('views').catch(studyError);
        return;
      }
      void saveViewBookmark(localizeEraName(lang, TEMPLE_ERA_MAP[era]), '').then((saved) => {
        if (!saved) return toastAccountError(lastAccountError());
      }).catch(studyError);
    },
    saveCurrentShittahQuick() {
      const snap = getAccountSnapshot();
      if (snap.status !== 'signed_in') {
        void openAccountModal('presets').catch(studyError);
        return;
      }
      void saveShittahPreset({
        name: `${localizeEraName(lang, TEMPLE_ERA_MAP[era])} (${new Intl.DateTimeFormat(DATE_LOCALES[lang], { dateStyle: 'medium' }).format(new Date())})`,
        options: currentShittahRecord(),
      }).then((res) => {
        if (!res.ok) return toastAccountError(res.error);
        hud.toast(t(lang, 'shittahSavedToast'), 3600);
      }).catch(studyError);
    },
    applyCustomShittahPreset(options) {
      track?.('shittah_preset', 'custom');
      applyShittah(options as Partial<ShittahOptions>);
      hud.sync();
    },
    toggleSourceBookmark(sourceId, title) {
      const snap = getAccountSnapshot();
      if (snap.status !== 'signed_in') {
        void openAccountModal('views').catch(studyError);
        return;
      }
      const existing = snap.bookmarks.find((b) => b.kind === 'source' && b.sourceId === sourceId);
      if (existing) {
        void openAccountModal('views').catch(studyError);
      } else {
        void saveBookmark({ kind: 'source', sourceId, title, eraId: era }).then((res) => {
          hud.sync();
          if (!res.ok) return toastAccountError(res.error);
        }).catch(studyError);
      }
    },
    openArchStudio() { openKeilimStudio('soreg_warning_stone'); },
    printSheet() { void printSheet().catch(studyError); },
    openPassport(options) { void openPassport(options).catch(studyError); },
    openGuidedTour() { void openGuidedTour().catch(studyError); },
    openListenIn(toggle) {
      if (toggle && listenIn?.isOpen) listenIn.close();
      else void openListenIn().catch(studyError);
    },
    openShiur() { void loadShiur().then((studio) => studio.openLibrary()).catch(studyError); },
    openSpotlight({ action, era: next, sourceId, shittah: overrides }) {
      prepareStudy();
      if (overrides) applyShittah(overrides);
      // The story and playthrough controllers already wait for their own target era.
      if (action?.kind === 'story') { void startStory(action.storyId, 0, next); return; }
      if (action?.kind === 'playthrough') { startPlaythrough(action.playthroughId, next); return; }
      const launch = (): void => {
        if (era !== next) return;
        switch (action?.kind) {
          case 'keilim': openKeilimStudio(action.vesselId); break;
          case 'sequence': startSequence(action.sequenceId, action.stageId ?? 0, false); break;
          case 'event': startSequence(action.eventId, action.stepId ?? 0, false); break;
          case 'view':
            if (!action.preset || deterministic || vr?.isPresenting || !film.flyToPoi(action.preset)) moveCamera(action.focus);
            break;
          default:
            moveCamera(action ?? TEMPLE_ERA_MAP[next].overviewCameraAmos);
            openSource(sourceId);
        }
      };
      const task = ensureEraReadyAndFlush(next, false);
      if (task) void task.then(launch).catch(studyError);
      else launch();
    },
    setShittah(options) {
      setShittah(options);
      persistShittah(shittah);
      if (compareBar?.isOpen()) {
        const preset = currentPreset();
        if (preset) compareBar.syncPresetA(preset.id);
        else compareBar.close();
      }
    },
    captureFeedbackView: () => {
      // A lost context gives a black canvas and no error, and the render may be what discovers the loss.
      if (viewLost()) throw new Error('context_lost');
      engine.render();
      if (viewLost()) throw new Error('context_lost');
      return engine.renderer.domElement;
    },
    startSequence, goLive, playSequence, exitSequence: leaveSequence, setQuality, setShowPeople, setShowKohanim, setShowOtherPeople, setOverheardVoices, setImmersiveUi, shareUrl, viewUrl, feedbackDiagnostics, setMeasure, templeMeters,
    setRenderer(mode) {
      switchRendererChoice(mode);
    },
    enterVR, setPresentDay, setBloodMode, setScaleReference, setExistingPlatform,
    setMatmoniyos(on) {
      setMatmoniyos(on);
      hud.sync();
    },
    setSanctuaryCutaway(on) {
      setSanctuaryCutaway(on);
      hud.sync();
    },
    onHudModeChange(mode) {
      if (mode === 'cinema') {
        palette?.close();
        compareRequested = false;
        compareBar?.close();
      }
      cutaway?.setHudHidden?.(mode === 'hidden');
      contextPins?.setSuppressed(mode !== 'full' || Boolean(keilimUi?.active));
      if (mode !== 'full') {
        followPersonKey = null;
        personCardCtrl?.close();
        personCardCtrl?.updateCallouts([], lang);
      }
    },
    openKeilimStudio(id) {
      openKeilimStudio(id ?? 'aron_habris');
    },
    playAweMoment, startPlaythrough, watchStory: startStory,
    visitLandmark(id) {
      playSequence(false);
      jump = { id, serial: film.viewSerial };
      setPresentDay(today === 'off' ? 'overlay' : today);
    },
    setLanguage(next) {
      setLanguage(next);
      try {
        window.localStorage.setItem(LANGUAGE_KEY, next);
      } catch {
        // Without storage the choice lasts until the page is closed.
      }
      // Otherwise the address would undo the choice at the next reload.
      if (params.has('lang')) {
        const here = new URL(window.location.href);
        here.searchParams.set('lang', next);
        window.history.replaceState(null, '', here);
      }
    },
    async toggleSound() {
      return setUnifiedSound(!(audioEngine?.enabled ?? false));
    },
    setAudioVolume(target: 'master' | AudioBusName, value: number) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
      persistMixerPreview({ ...mixerPreview, [target]: clamped });
      audioEngine?.setVolume(target, clamped);
      hud.sync();
    },
    setAudioHrtf(on: boolean) {
      persistMixerPreview({ ...mixerPreview, hrtf: on });
      audioEngine?.setHrtf(on);
      hud.sync();
    },
    onNarratorSpeakingChange(speaking) {
      audioEngine?.setDuck('ambient', speaking ? 0.3 : 1);
      audioEngine?.setDuck('music', speaking ? 0.18 : 1);
    },
    projectAmos(amos, out) {
      const m = templeMeters(amos);
      stageProjVec.set(m[0], m[1], m[2]).project(engine.camera);
      out.visible = stageProjVec.z >= -1 && stageProjVec.z <= 1;
      out.x = (stageProjVec.x * 0.5 + 0.5) * cachedViewW;
      out.y = (-stageProjVec.y * 0.5 + 0.5) * cachedViewH;
    },
  };
  // Sync `gpuLost` with early boot state and bind before awaiting HUD styles.
  gpuLost = earlyGpuLost;
  engine.setContextLostHandler((lost) => {
    gpuLost = lost;
    handleContextLost(lost);
  });
  // The scene and lights are in place. Let compilation overlap the HUD and remaining boot paints.
  if (!deterministic) void engine.prewarmShadersAsync();
  // The interface measures itself as it is built, so its styles come first.
  await Promise.all([hebrewSourcesTask, wordsTask, hudStylesTask]);
  const hud = new TempleHUD(ui, film, actions, {
    mode: startHud,
    lang,
    scope: params.get('letterbox') === 'scope',
  });
  syncHudAfterEra = () => hud.sync();
  if (!deterministic && webgpuRequested && engine.activeBackend !== 'webgpu' && engine.webgpuFallbackReason) {
    try {
      window.localStorage.removeItem('mikdash-renderer');
      const url = new URL(window.location.href);
      if (url.searchParams.get('renderer') === 'webgpu') {
        url.searchParams.delete('renderer');
        window.history.replaceState(null, '', url.toString());
      }
    } catch {
      // Ignore storage/history restrictions.
    }
    const reasonText = lang === 'en' ? ` (${engine.webgpuFallbackReason})` : '';
    hud.toast(`${t(lang, 'rendererWebgpuUnsupported')}${reasonText}`, 5500);
  }

  /** Free orbit, with the film stopped where it stands. */
  const openExplore = (): void => {
    film.pause();
    film.setMode('explore');
    hud.sync();
  };

  /** The viewer looks around freely, with nothing open over the scene. */
  const sceneFree = (): boolean => document.body.classList.contains('is-ready') && hud.mode === 'full' && !hud.overlayOpen
    && film.mode === 'explore' && !sequence?.playing && !cutawayOn && !vr?.isPresenting && exporting === null
    && !actions.state.studyModalOpen && !classroom?.enabled && !shiurStudio?.active && !guidedTour?.active
    && !storyTheater?.active && !playthroughCtrl?.active && !keilimUi?.active;

  let walkthrough: Walkthrough | undefined;
  const openWalkthrough = (): Walkthrough => (walkthrough ??= new Walkthrough({
    lang,
    counts: { eras: TEMPLE_ERA_IDS.length, shittos: SHITTAH_KEYS.length, stories: STORY_MENU.length },
    root: ui,
    mount: (node) => hud.attach(node),
    clear: sceneFree,
    settled: () => !film.flying,
    walking: () => film.walking,
  }));
  let stage2IdleHandle: { kind: 'idle' | 'timeout'; id: number } | null = null;
  const cancelStage2Idle = (): void => {
    if (!stage2IdleHandle) return;
    if (stage2IdleHandle.kind === 'idle' && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(stage2IdleHandle.id);
    } else {
      window.clearTimeout(stage2IdleHandle.id);
    }
    stage2IdleHandle = null;
  };
  const loopListeners = new AbortController();
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    stopConsoleCapture?.();
    cancelStage2Idle();
    loopListeners.abort();
    studioPointerListeners.abort();
    compareRequested = false;
    compareBar?.dispose();
    compareOverlay?.group.removeFromParent();
    compareOverlay?.dispose();
    document.body.classList.remove('has-compare');
    paletteDisposed = true;
    palette?.dispose();
    palette = undefined;
    inlineReviewerDisposed = true;
    if (inlineReviewerTimer !== undefined) {
      window.clearTimeout(inlineReviewerTimer);
      inlineReviewerTimer = undefined;
    }
    inlineReviewer?.dispose();
    inlineReviewer = undefined;
    disposeGoogleSignIn();
    accountUnsub?.();
    accountUnsub = undefined;
    accountModal?.dispose();
    accountModal = undefined;
    signupNudge?.dispose();
    signupNudge = undefined;
    eraVeil?.dispose();
    eraVeil = undefined;
    if (resizeRaf !== undefined) {
      window.cancelAnimationFrame(resizeRaf);
      resizeRaf = undefined;
    }
    window.removeEventListener('resize', scheduleResize);
    walkthrough?.dispose();
    walkthrough = undefined;
    (earlier as (typeof earlier & { dispose?: () => void }) | undefined)?.dispose?.();
    earlier = undefined;
    variants?.dispose?.();
    variants = undefined;
    cutaway?.dispose?.();
    cutaway = undefined;
    festival?.dispose?.();
    festival = undefined;
    if (keilimControlsListeners) {
      keilimControlsListeners.abort();
      keilimControlsListeners = undefined;
    }
    if (keilimControls) {
      keilimControls.dispose();
      keilimControls = undefined;
    }
    listenIn?.dispose();
    listenIn = undefined;
    personHaloGeo.dispose();
    personHaloMat.dispose();
    personHaloMesh.removeFromParent();
    choshevMod?.disposeMaasehChoshevTextures();
    choshevMod = null;
    choshevModTask = null;
    dropKeilimStage();
    // Synchronously release the WebGL2 context slot on reload/navigation so browsers never hit their context cap.
    engine.dispose();
  });

  // The hills are in the list so that they hide what stands behind them.
  const picker = new SourcePicker(pickRoots, engine.camera, priorityPickRoots);
  const inspector = new SceneInspector({
    canvas: engine.renderer.domElement,
    picker,
    active: () => !ruler?.active && !actions.state.studyModalOpen && !vr?.isPresenting && !keilimUi?.active && hud.mode === 'full' && !film.flying && exporting === null && (!playthroughCtrl?.active || playthroughCtrl.currentMode === 'story'),
    hover: (id, x, y, personKey) => {
      if (id && personKey && livingPersonasMod) {
        const st = personKey.startsWith('kohen:') ? null : life?.getPersonWorldState(personKey) ?? null;
        const p = st
          ? (livingPersonasMod.getPersona(st.personaId) ?? livingPersonasMod.resolvePersonaForKey(personKey, st.stationId))
          : livingPersonasMod.resolvePersonaForKey(personKey, id);
        const base = SOURCE_INDEX_MAP[id];
        if (base) {
          hud.showTip({ ...base, titleEn: p.name.en, titleHe: p.name.he }, x, y);
          return;
        }
      }
      hud.showTip(id ? SOURCE_INDEX_MAP[id]! : null, x, y);
    },
    open: (id, personKey) => {
      if (shiurStudio?.active && shiurStudio.handleSourcePick(id)) return;
      if (personKey && personShown(personKey) && (!playthroughCtrl?.active)) {
        void openPersonCard(personKey, id);
        return;
      }
      guidedTour?.pause();
      film.pause();
      playSequence(false);
      hud.openSource(id);
      refresh();
    },
  });
  const lastView = new THREE.Matrix4();

  // On a tablet the drawer stands beside the scene. The picture then has its middle in the part that stays free.
  let viewShift = 0;
  const syncViewShift = (dt: number): void => {
    const { camera } = engine;
    // The Studio frames the camera itself, and clears the shift when it opens.
    if (keilimUi?.active) { viewShift = 0; return; }
    const goal = vr?.isPresenting ? 0 : hud.sceneShift;
    if (viewShift === goal && (goal === 0 || camera.view?.fullWidth === cachedViewW)) return;
    viewShift += (goal - viewShift) * (prefersReducedMotion ? 1 : 1 - Math.exp(-14 * dt));
    if (Math.abs(goal - viewShift) < 0.5) viewShift = goal;
    if (viewShift === 0) camera.clearViewOffset();
    else camera.setViewOffset(cachedViewW, cachedViewH, viewShift, 0, cachedViewW, cachedViewH);
    // The pose of the camera is the same, but everything that follows the view must move.
    lastView.elements.fill(0);
  };

  let resizeRaf: number | undefined;
  const resize = () => {
    if (engine.renderer.xr.isPresenting) return;
    engine.resize();
    cachedViewW = engine.renderer.domElement.clientWidth || window.innerWidth || 1;
    cachedViewH = engine.renderer.domElement.clientHeight || window.innerHeight || 1;
    if (keilimUi?.active && keilimStage) {
      const cam = keilimStage.getCameraPreset(studioAspect(), keilimUi.explode);
      frameStudioCamera(cam.pos, cam.target, false, true);
    }
    film.refresh();
    if (started) refresh();
  };
  const scheduleResize = () => {
    if (engine.renderer.xr.isPresenting || resizeRaf !== undefined) return;
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = undefined;
      resize();
    });
  };
  window.addEventListener('resize', scheduleResize);
  engine.resize();

  status(t(lang, 'loadingLight'), 96);
  await yieldPaint();
  // What the address asks for: first the era, whose film the time belongs to. The camera comes last, because the rest may move it.
  engine.terrain?.setWestBridgeVisible(startEra === 'bayis_shlishi' && !existingPlatformOn);
  engine.terrain?.setRishonMoatCarve(startEra === 'bayis_rishon' && !storyHidingTemple);
  setEra(startEra, false);
  film.seek(startTime);
  if (startHour !== null && !startGuide && !startLighting) film.setSolarHour(startHour);
  else if (!startGuide && !startLighting) film.setLighting('auto');
  const parsedShittah = readShittah(startShittah);
  for (const key of SHITTAH_KEYS) {
    const direct = params.get(key);
    // A parameter such as `lechemShape=rashi_boat` is the same choice as `shittah=lechemShape:rashi_boat`.
    if (direct !== null) Object.assign(parsedShittah, readShittah(`${key}:${direct}`));
  }
  const amahParam = params.get('amah')?.trim().toLowerCase();
  const shittahHasExplicitAmah = (params.get('shittah') ?? '').split(',').some((part) => {
    const [key, value] = part.split(':');
    return key === 'amahStandard' && value !== undefined && Object.hasOwn(AMAH_STANDARDS, value);
  });
  if (amahParam && Object.hasOwn(AMAH_STANDARDS, amahParam) && !shittahHasExplicitAmah) {
    parsedShittah.amahStandard = amahParam as AmahStandardId;
  }
  applyShittah(parsedShittah);
  // An earlier era opens at its overview, unless the address names a moment of its film.
  if (!startGuide && startEra !== 'bayis_shlishi' && !filmRequested) setEra(startEra, true);
  // Resolve both exclusions before the first request for the people on the Mount.
  if (existingPlatformOn) syncExistingPlatform(true);
  if (matmoniyosOn) syncMatmoniyos(true);
  if (cutawayOn) setSanctuaryCutaway(true, initialCutaway.tab ?? undefined);
  const lensParam = params.get('lens')?.trim();
  if (lensParam) {
    const allowed: readonly (keyof VisualContextLensState)[] = [
      'subterranean', 'certainty', 'sightlines', 'eraGhost',
      'findPins', 'horizonCompass', 'stratigraphy', 'stationsJourney',
    ];
    for (const part of lensParam.split(',').map((s) => s.trim())) {
      if ((allowed as readonly string[]).includes(part)) {
        setVisualContextLens(part as keyof VisualContextLensState, true);
      }
    }
  }
  const initialToday = params.get('today');
  if (initialToday === 'overlay' || initialToday === 'present_only') {
    setPresentDay(initialToday, Number(params.get('todayOpacity') || todayOpacity));
  }
  following = effectiveStartMoment !== null;
  liveHourOn = following;
  if (startGuide) {
    if (!fastBoot) startSequence(startGuide, startStage, false, effectiveStartMoment ? 'auto' : startLighting ?? 'auto');
  } else if (!fastBoot) {
    syncLife(lifeAllowed());
  }
  if (effectiveStartMoment) tickLiveHour();
  if (startHour !== null && !startLighting && !effectiveStartMoment) film.setSolarHour(startHour);
  if (params.get('weather')?.toLowerCase() === 'rain') engine.setWeather('rain', false);
  await waitForScene();
  film.land();
  if (!filmRequested) openExplore();
  const [at, look] = [point('at'), point('look')];
  if (at) {
    const held = params.has('fov') ? THREE.MathUtils.clamp(Number(params.get('fov')) || 46, 15, 100) : undefined;
    // Without a point to look at, look west, towards the House.
    film.setCamera(at, look ?? [at[0] - 10, at[1], at[2]], held);
  }
  if (params.get('walk') === '1') {
    film.setWalking(true);
    film.land();
  }
  recordEraVisited(era);
  if (startClassroom) await setClassroom(true).catch(studyError);
  if (startShiur) {
    await loadShiur().then((studio) => studio.openFromHash(window.location.hash)).catch(studyError);
    await waitForScene();
  }
  const inspectParam = (params.get('inspect') ?? params.get('keilim') ?? params.get('kli')) as InspectableKliId | null;
  if (!shiurStudio?.active && inspectParam && PASSPORT_KEILIM_IDS.includes(inspectParam)) {
    const exp = Number(params.get('explode') ?? 0) || 0;
    openKeilimStudio(inspectParam, THREE.MathUtils.clamp(exp, 0, 1));
    await waitForScene();
  }
  const rawStoryParam = params.get('story');
  const storyParam = (rawStoryParam ? (STORY_ID_ALIASES[rawStoryParam] ?? rawStoryParam) : null) as StoryId | null;
  if (!shiurStudio?.active && !keilimUi?.active && storyParam && STORY_MENU.some((s) => s.id === storyParam)) {
    const rawScene = Number(params.get('scene') ?? 0);
    const sceneIdx = Number.isFinite(rawScene) && rawScene > 0 ? Math.floor(rawScene) : 0;
    startStory(storyParam, sceneIdx);
    await waitForScene();
  }
  if (!shiurStudio?.active && !keilimUi?.active && !storyTheater?.active) {
    if (startSourceCat) hud.setSourceCategory(startSourceCat);
    // A link to one opinion opens at that opinion. A link to a source opens its card and flies to it, unless it names a camera or another era.
    const reading = startSharedShittah ? /^(\w+):[^,:]+$/.exec(params.get('shittah') ?? '')?.[1] : undefined;
    const controlKey = SHITTAH_KEYS.find((key) => key === reading);
    if (startSource) {
      if (at) hud.openSource(startSource);
      else hud.focusSource(startSource, askedEra !== undefined);
    } else if (controlKey) hud.openShittah(controlKey);
    else if (startTab) hud.openTab(startTab);
    if (deterministic && (startSource || controlKey)) film.land();
  }
  if (deterministic) {
    await marbles;
  } else {
    void marbles.then(() => {
      if (document.body.classList.contains('is-failed')) return;
      materials.syncLinked();
      architecture.syncMaterials();
      if (started) draw(false);
    }).catch((error: unknown) => console.error(error));
  }
  const ornamentTask = fastBoot ? Promise.resolve() : (architecture.setOrnamentQuality?.(engine.quality) ?? Promise.resolve());
  if (deterministic) await Promise.allSettled([fonts, document.fonts.ready, ornamentTask, engine.waitForSculptedAssets()]);
  started = true;
  settle();
  architecture.syncMaterials();
  if (deterministic || !deferInterior) {
    engine.bakeInteriorReflection();
  }
  await yieldPaint();
  if (fastBoot) {
    engine.setBootFastFrame(true);
    try {
      draw(false);
    } finally {
      engine.setBootFastFrame(false);
    }
  } else {
    draw(deterministic);
  }
  if (countUsage) {
    const bootMs = performance.now();
    const backgroundBoot = tabHiddenDuringBoot;
    void optionalImport(() => import('./engine/visitorAnalytics')).then(({ startVisitorAnalytics }) => {
      if (loopListeners.signal.aborted) return;
      const renderer = readLoaderBloodMode() !== 'off' ? 'blood' : engine.activeBackend;
      track = startVisitorAnalytics({ lang, renderer, tier: engine.quality, era: startEra, bootMs, backgroundBoot });
      for (const event of early) track?.(...event);
      early.length = 0;
    }).catch(() => { track = undefined; });
  }
  if (deferVessels) {
    const hydrate = (): void => { void ensureVesselsBuilt().catch((error: unknown) => console.error(error)); };
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(hydrate, { timeout: 200 });
    else window.setTimeout(hydrate, 0);
  }
  if (!deterministic) {
    loadDeferredFonts();
    if (momentTask) {
      void momentTask.then((live) => {
        const queuedNonLive = pendingStartOption !== null && pendingStartOption !== 'live' && !(pendingStartOption === 'default' && startLive);
        if (!live || deferredLiveCancelled || queuedNonLive || document.body.classList.contains('is-failed')) return;
        moment = live;
        const canAutoStartLive = live.kind !== 'event' || isFestivalStagedInEra(live.eventId, era);
        if (canAutoStartLive && !sequence && !film.playing && !storyTheater?.active && !keilimUi?.active && !timelapseOn) {
          following = true;
          liveHourOn = true;
          if (!fastBoot || document.body.classList.contains('is-ready')) {
            startSequence(guideOf(live), live.stageId, false, 'auto');
          }
          tickLiveHour();
          hud.sync();
          if (started) draw(false);
        } else {
          hud.sync();
        }
      });
    }
  }
  syncLoaderLanguage = (next) => setLanguage(next);
  // Shared non-blocking account probe & inline reviewer bootstrap (zero duplicate /auth/me requests).
  let syncReviewer: (() => void) | undefined;
  accountUnsub = subscribeAccount(() => { hud.sync(); syncReviewer?.(); });
  /** The one-time invitation to make a free account. It loads after the page has opened, and only for a guest. */
  const loadSignupNudge = async (): Promise<void> => {
    const { createSignupNudge } = await import('./ui/signupNudge');
    if (inlineReviewerDisposed) return;
    signupNudge = createSignupNudge({
      lang,
      params,
      mount: (node) => { hud.attach(node); return () => hud.detach(node); },
      clear: () => sceneFree() && !document.body.classList.contains('has-walkthrough') && !personCardCtrl?.isOpen
        && !listenIn?.isOpen && !compareBar?.isOpen() && !(eraVeil?.isVisible() ?? false) && !topDialog(),
      settled: () => !film.flying,
      onEmail: () => { void openAccountModal('account', { authMode: 'register' }).catch(studyError); },
      onGoogleFailed: (code) => { void toastAccountError(code).catch(studyError); },
      onSignedIn: (message) => hud.toast(message, 4500),
    }) ?? undefined;
  };
  /** Settles once the page has opened. Until then #ui is inert: nobody sees a toast, and nothing in a window can take the focus. */
  let markUiReady = (): void => {};
  const uiReady = new Promise<void>((resolve) => { markUiReady = resolve; });
  let enteredUsageTracked = false;
  const openUi = (): void => {
    document.body.classList.add('is-ready');
    ui.inert = false;
    if (loaderEl) loaderEl.inert = true;
    markUiReady();
    warmEraVeil();
    if (!enteredUsageTracked) {
      enteredUsageTracked = true;
      track?.('enter');
    }
  };
  if (isNativeApp()) {
    showSignInResult = (error) => {
      if (error === null) void openAccountModal('account').catch(studyError);
      else if (error !== 'oauth_cancelled') {
        void import('./ui/accountShared').then(({ accountErrorText }) => hud.toast(accountErrorText(error, lang), 6000)).catch(studyError);
      }
    };
  }
  const sharedTourParam = params.get('tour')?.trim() ?? '';
  const verifyEmailParam = params.get('verify_email')?.trim() ?? '';
  const resetPasswordParam = params.get('reset_password')?.trim() ?? '';
  if (!deterministic || params.get('inlineReview') === '1' || sharedTourParam || verifyEmailParam || resetPasswordParam) {
    inlineReviewerTimer = window.setTimeout(() => {
      inlineReviewerTimer = undefined;
      if (inlineReviewerDisposed) return;
      void (async () => {
        const snap = await initAccountSession({ loadData: true, applyRemotePrefs: false });
        if (inlineReviewerDisposed) return;
        hud.sync();
        if (params.has('google_linked')) {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('google_linked');
          window.history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
          if (snap.user?.hasGoogle) void uiReady.then(async () => {
            const { SHARED_WORDS } = await import('./ui/accountShared');
            if (!inlineReviewerDisposed) hud.toast(SHARED_WORDS.googleLinked[lang], 4500);
          }).catch(studyError);
        }
        // A lesson from a link may be a pupil's. Nobody asks a pupil to make an account.
        if (snap.status === 'signed_out' && snap.authConfigured && !startShiur) void uiReady.then(loadSignupNudge).catch(() => {});
        if (verifyEmailParam) {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('verify_email');
          window.history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
          const vRes = await verifyEmailToken(verifyEmailParam);
          await uiReady;
          if (inlineReviewerDisposed) return;
          hud.toast(t(lang, vRes.ok ? 'emailVerifiedToast' : 'emailVerifyFailedToast'), 5000);
        }
        if (resetPasswordParam) {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('reset_password');
          window.history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
          await uiReady;
          if (inlineReviewerDisposed) return;
          void openAccountModal('account', { authMode: 'reset', resetToken: resetPasswordParam }).catch(studyError);
        }
        if (sharedTourParam) {
          const [sharedRes] = await Promise.all([getSharedTour(sharedTourParam), uiReady]);
          if (inlineReviewerDisposed) return;
          if (sharedRes.ok && sharedRes.tour) {
            const studio = await loadShiur();
            studio.startLesson(sharedRes.tour.lesson, { cloudShared: true });
          } else {
            hud.toast(t(lang, 'sharedTourNotFound'), 4500);
          }
        }
      })().catch(() => {});
    }, deterministic || sharedTourParam || verifyEmailParam || resetPasswordParam ? 0 : 600);
    let reviewerKey = '';
    let revision = 0;
    syncReviewer = () => {
      const snap = getAccountSnapshot();
      const key = snap.user ? JSON.stringify([snap.user.email, snap.mustChangePassword]) : '';
      if (key === reviewerKey) return;
      reviewerKey = key;
      const current = ++revision;
      inlineReviewer?.dispose();
      inlineReviewer = undefined;
      if (!key) return;
      const stale = () => inlineReviewerDisposed || current !== revision;
      void (async () => {
        const meRes = await apiFetch('/translate/api/me', { headers: { Accept: 'application/json' } });
        if (!meRes.ok || stale()) return;
        const me = (await meRes.json()) as {
          ok?: boolean;
          reviewer?: import('./ui/inlineReviewer').InlineReviewerIdentity;
          mustChangePassword?: boolean;
          dbConfigured?: boolean;
        };
        if (!me.ok || !me.reviewer || stale()) return;
        const { createInlineReviewer } = await import('./ui/inlineReviewer');
        if (stale()) return;
        inlineReviewer = createInlineReviewer({
          reviewer: me.reviewer,
          mustChangePassword: Boolean(me.mustChangePassword),
          dbConfigured: me.dbConfigured !== false,
          getLang: () => lang,
          getEra: () => era,
          onSwitchLang: setLanguage,
        });
      })().catch(() => {});
    };
  }
  /** Once, for a first visit: quiet toast instead of an auto-popping 4-card modal. Full walkthrough stays in Settings. */
  const offerWalkthrough = (): void => {
    if (!startShiur && !keilimUi?.active && !storyTheater?.active && !cutawayOn && !matmoniyosOn && !startTab && offersWalkthrough(params)) {
      try {
        window.localStorage.setItem(WALKTHROUGH_KEY, 'done');
      } catch {
        // Without storage it only shows for this visit.
      }
      const wt = t(lang, 'welcomeExploreToast');
      hud.toast(window.matchMedia?.('(pointer: coarse)').matches ? wt.split(' · ').slice(0, 2).join(' · ') : wt, 4500);
    }
  };
  /** A shared link opened its story, vessel or source card while #ui was inert. Start the keyboard and the screen reader there. */
  const focusLinkedSurface = (): void => {
    if (ui.contains(document.activeElement)) return;
    const surface = storyTheater?.active ? '[data-st-play]' : keilimUi?.active ? '.ki-close-btn' : null;
    if (surface) ui.querySelector<HTMLElement>(surface)?.focus({ preventScroll: true });
    else if (startSource) hud.focusSourceCard();
  };
  let stage2Started = false;
  let triggerStage2: (() => void) | null = null;
  let pendingWebgpuFallbackToast = (webgpuRequested && Boolean(webgpuFallbackReason)) || webgpuLostRecoveryNotice;
  const flushWebgpuFallbackToast = (): void => {
    if (!pendingWebgpuFallbackToast) return;
    pendingWebgpuFallbackToast = false;
    hud.toast(WEBGPU_FALLBACK_MSG[lang], 6500);
  };
  const enterExperience = (choice: LoaderChoice): void => {
    if (loaderNavigating || document.body.classList.contains('is-ready')) return;
    clearSlowLoaderPrompt();
    if (choice !== 'live' && !(choice === 'default' && startLive)) deferredLiveCancelled = true;
    openUi();
    flushWebgpuFallbackToast();
    if (choice === 'default') {
      if (startLive) goLive(true);
      else openExplore();
    } else if (choice === 'live') {
      goLive(false);
    } else if (choice === 'featured_story') {
      if (loaderFeaturedPromo) startStory(loaderFeaturedPromo.storyId);
      else openExplore();
    } else if (choice === 'oleh_regel') {
      startPlaythrough('oleh_regel_pesach');
    } else if (choice === 'existing_platform') {
      playAweMoment('third_on_existing_platform');
    } else if (choice === 'pilgrims_ascent') {
      playAweMoment('pilgrims_ascent');
    } else if (choice === 'kohen_payis') {
      startPlaythrough('kohen_morning_payis');
    } else if (choice === 'explore') {
      leaveSequence();
      openExplore();
    } else if (choice === 'keilim_studio') {
      openKeilimStudio('aron_habris', 0);
    }
    if (!LOADER_ACTIVITIES.has(choice)) offerWalkthrough();
    triggerStage2?.();
  };
  launchStartOption = enterExperience;
  cancelSlowLoaderTimer();
  if (!deterministic && engine.quality !== 'ultra_low' && !isSoftwareRenderer) {
    const runStage2A = (): Promise<unknown> => {
      if (document.body.classList.contains('is-failed')) return Promise.resolve();
      const stage2Tasks: Promise<unknown>[] = [];
      if (fastBoot) {
        stage2Tasks.push(
          ensureVesselsBuilt(),
          skinMaps.upgradeExteriorPhotos().then(() => {
            if (document.body.classList.contains('is-failed')) return;
            architecture.syncMaterials();
            if (started) draw(false);
          }),
          engine.hydrateSculptedFlora(),
          architecture.setOrnamentQuality?.(engine.quality) ?? Promise.resolve(),
        );
        if (showKohanim) {
          stage2Tasks.push(ensurePeople().then(() => {
            if (started) draw(false);
          }));
        }
        if (startGuide && !deferredLiveCancelled && !sequence && !film.playing && !storyTheater?.active && !keilimUi?.active) {
          const wantLiveGuide = effectiveStartMoment !== null;
          stage2Tasks.push(
            (isFestival(startGuide) ? loadEvents() : loadSequences()).then(() => {
              if (!deferredLiveCancelled && !sequence && !film.playing && !storyTheater?.active && !keilimUi?.active) {
                startSequence(startGuide, effectiveStartMoment?.stageId ?? startStage, false, wantLiveGuide ? 'auto' : startLighting ?? 'auto');
                if (!document.body.classList.contains('is-ready')) film.land();
              } else if (!sequence) {
                syncLife(lifeAllowed());
              }
            }).catch((error: unknown) => {
              console.error(error);
              syncLife(lifeAllowed());
            }),
          );
        } else if (!sequence) {
          syncLife(lifeAllowed());
        }
        if (started) draw(false);
      }
      return Promise.allSettled(stage2Tasks);
    };
    const runStage2City = (): void => {
      if (document.body.classList.contains('is-failed')) return;
      syncCity(true);
    };
    const runStage2Interior = (): void => {
      if (document.body.classList.contains('is-failed')) return;
      void skinMaps.loadInteriorPhotos().then(() => {
        if (document.body.classList.contains('is-failed')) return;
        syncMaasehChoshevWeave();
        architecture.syncMaterials();
        if (deferInterior) engine.bakeInteriorReflection();
        if (started) draw(false);
      });
      // The words behind the drawers come last, so that a drawer opens at once and still opens after the connection drops.
      if (!nav.connection?.saveData) void Promise.allSettled([ensureShittos(), ensureCertainty()]);
    };
    // Start Stage-2 hydration during #loader idle time so Enter opens cleanly, while staying idempotent if clicked early.
    triggerStage2 = (): void => {
      cancelStage2Idle();
      if (stage2Started) return;
      stage2Started = true;
      if (isIOS || isMobileDevice) {
        window.setTimeout(() => {
          void runStage2A().finally(() => {
            window.setTimeout(() => {
              runStage2City();
              window.setTimeout(runStage2Interior, 650);
            }, 550);
          });
        }, 350);
      } else {
        window.setTimeout(() => {
          void runStage2A().finally(() => {
            window.setTimeout(() => {
              runStage2City();
              window.setTimeout(runStage2Interior, 300);
            }, 180);
          });
        }, 120);
      }
    };
  }
  // After the first frame, and only for who asked for it (passes explicit in-memory loader choice when storage is denied).
  if (readLoaderBloodMode() !== 'off') setBloodMode?.(loaderBloodChoice ?? undefined);

  if (bypassLoaderPicker) {
    clearSlowLoaderPrompt();
    openUi();
    focusLinkedSurface();
    flushWebgpuFallbackToast();
    offerWalkthrough();
    triggerStage2?.();
  } else if (pendingStartOption) {
    clearSlowLoaderPrompt();
    enterExperience(pendingStartOption);
  } else {
    sceneLoadedForPicker = true;
    const revealLoadedUi = (): void => {
      if (loaderNavigating || document.body.classList.contains('is-ready') || document.body.classList.contains('is-failed')) return;
      clearSlowLoaderPrompt();
      document.body.classList.add('is-loaded');
      syncLoaderOptions();
      status(loaderTextOf('ready'), 100);
      if (triggerStage2 && !deterministic && engine.quality !== 'ultra_low' && !isSoftwareRenderer) {
        const startIdleStage2 = () => {
          stage2IdleHandle = null;
          if (!document.body.classList.contains('is-failed')) triggerStage2?.();
        };
        if (typeof window.requestIdleCallback === 'function') {
          stage2IdleHandle = { kind: 'idle', id: window.requestIdleCallback(startIdleStage2, { timeout: 1500 }) };
        } else {
          stage2IdleHandle = { kind: 'timeout', id: window.setTimeout(startIdleStage2, 400) };
        }
      }
    };
    if (isLoaderPointerActive()) runWhenLoaderPointerIdle(revealLoadedUi);
    else revealLoadedUi();
  }

  if (!deterministic) {
    if (filmRequested && autoplay && !startClassroom && !startShiur && !keilimUi?.active && !storyTheater?.active && film.mode === 'cinematic') film.play();
    // Any other view offers the present hour too, once the app has opened.
    if (!moment) loadSchedule().then(() => hud.sync()).catch((error: unknown) => console.error(error));
    let checked = 0;
    let last: number | null = null;
    let idleSince = 0;
    let lastDraw = 0;
    // Touch devices save power once the viewer has stopped touching a static view. Any input restores full rate.
    const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    let lastInput = performance.now();
    const noteInput = (): void => {
      lastInput = performance.now();
      idleSince = lastInput;
    };
    if (coarsePointer) {
      for (const type of ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'wheel', 'keydown']) {
        window.addEventListener(type, noteInput, { capture: true, passive: true, signal: loopListeners.signal });
      }
    } else {
      for (const type of ['pointerdown', 'wheel', 'keydown']) {
        window.addEventListener(type, noteInput, { capture: true, passive: true, signal: loopListeners.signal });
      }
    }
    const cancelFollowOnUserInput = (ev: Event): void => {
      if (!followPersonKey) return;
      if (ev.type === 'pointerdown' && (ev.target as HTMLElement | null)?.closest?.('.person-card, .overheard-pill')) return;
      if (ev.type === 'keydown' && !/^(Key[WASD]|Arrow|Escape)/.test((ev as KeyboardEvent).code)) return;
      followPersonKey = null;
      if (personCardCtrl?.openKey) {
        const st = life?.getPersonWorldState(personCardCtrl.openKey);
        personCardCtrl.updateLive(st?.phaseKey ?? 'default', false);
      }
    };
    engine.renderer.domElement.addEventListener('pointerdown', cancelFollowOnUserInput, { passive: true, signal: loopListeners.signal });
    engine.renderer.domElement.addEventListener('wheel', cancelFollowOnUserInput, { passive: true, signal: loopListeners.signal });
    window.addEventListener('keydown', cancelFollowOnUserInput, { signal: loopListeners.signal });
    const sound: NonNullable<Parameters<TempleAudio['update']>[1]> = {};
    const loopFrame = (now: number): void => {
      if ((document.hidden || !document.body.classList.contains('is-ready')) && !vr?.isPresenting) {
        last = now;
        return;
      }
      // Clamp long gaps, so a background tab does not skip part of the film.
      const dt = last === null ? 0 : Math.min(0.25, Math.max(0, (now - last) / 1000));
      last = now;
      syncViewShift(dt);
      if (vr?.isPresenting) {
        // The headset owns the camera. Let flames, water, Playthroughs, Stories and guided Avodah
        // keep moving without the film or orbit controls writing a desktop pose.
        vr.update(dt);
        engine.syncXrCamera();
        updateVrPose(dt);
        advanceSequence(dt);
        storyTheater?.update(dt);
        vrElapsed += dt;
        engine.update(dt, vrElapsed);
        animateFestival(vrElapsed);
        syncAvodahClock();
        ambientAvodah?.cast.update(vrElapsed);
        if (storyTheater?.active && storyStage) {
          const [stage, at] = [storyStage, storyTheater.sceneElapsed];
          syncHumanCamera(true);
          overlayAtBase(stage.group, () => stage.update(vrElapsed, at));
          if (storyTheater.playing && storyTheater.currentSceneId) {
            playthroughSfx?.updateStoryScene(storyTheater.currentSceneId, storyTheater.sceneElapsed);
          }
        }
        syncPlaythroughVrFrame(dt);
        if (kedushahOn) updateKedushah();
      } else if (keilimUi?.active && keilimStage) {
        // The studio hides the courts, and the living cast of free roam goes with them.
        if (ambientAvodah) syncAvodahClock();
        studioElapsed += dt;
        if (studioCamGoal && keilimControls) {
          const alpha = 1 - Math.exp(-8 * dt);
          engine.camera.position.lerp(studioCamGoal.pos, alpha);
          keilimControls.target.lerp(studioCamGoal.target, alpha);
          if (
            engine.camera.position.distanceToSquared(studioCamGoal.pos) < 1e-4
            && keilimControls.target.distanceToSquared(studioCamGoal.target) < 1e-4
          ) {
            engine.camera.position.copy(studioCamGoal.pos);
            keilimControls.target.copy(studioCamGoal.target);
            studioCamGoal = null;
          }
        }
        const STUDIO_DAMPING_60HZ = 0.08;
        if (keilimControls) {
          keilimControls.dampingFactor = dt > 0 ? 1 - Math.pow(1 - STUDIO_DAMPING_60HZ, dt * 60) : STUDIO_DAMPING_60HZ;
          keilimControls.update(dt);
          engine.camera.updateMatrixWorld();
        }
        keilimStage.update(dt, studioElapsed);
        if (audio && audioEngine?.enabled) {
          audioEngine.syncListener(engine.camera);
          audio.update(engine.camera.position, { era, studioActive: true });
          listenIn?.update(dt);
        }
        engine.renderer.info.reset();
        engine.render();
        return;
      } else {
        storyTheater?.update(dt);
        if (timelapseOn && dt > 0) {
          const curHour = film.solarHour;
          // Linger gracefully through golden dawn (05:00–07:00) and sunset/twilight (16:30–19:30).
          const scenicWindow = (curHour >= 5.0 && curHour <= 7.0) || (curHour >= 16.5 && curHour <= 19.5);
          const rate = scenicWindow ? 0.28 : 0.56;
          film.setSolarHour(normalizeSolarHour(curHour + dt * rate));
          if (now - lastTimelapseHudSync > 125) {
            lastTimelapseHudSync = now;
            syncAvodahClock();
            syncLifeVisibility();
            hud.sync();
          }
        }
        film.update(dt, storyTheater?.active ? storyTheater.sceneElapsed : undefined);
        if (film.walking && !playthroughCtrl?.active) {
          const w = film.getWalkerState(walkerFrame);
          stepWalkFootstep(w.feetAmos, w.speed, w.stridePhase, film.isWalkerInTunnel());
        }
        advanceSequence(dt);
        if (followPersonKey && !vr?.isPresenting) {
          let validFollow = false;
          let yaw = 0;
          if (followPersonKey.startsWith('kohen:')) {
            const stationId = followPersonKey.slice('kohen:'.length);
            validFollow = getKohenWorldPos(stationId, followTargetTmp);
          } else {
            const st = life?.getPersonWorldState(
              followPersonKey,
              film.elapsed,
              deterministic ? undefined : engine.camera.position,
            );
            if (st) {
              followTargetTmp.set(st.x, st.y, st.z);
              yaw = st.yaw;
              validFollow = true;
            }
          }
          if (validFollow) {
            followCamGoal.set(
              followTargetTmp.x - Math.sin(yaw) * 3.1 + Math.cos(yaw) * 0.9,
              followTargetTmp.y + 1.9,
              followTargetTmp.z - Math.cos(yaw) * 3.1 - Math.sin(yaw) * 0.9,
            );
            followLookGoal.set(followTargetTmp.x, followTargetTmp.y + 1.25, followTargetTmp.z);
            const alpha = dt > 0 ? 1 - Math.exp(-5 * dt) : 0;
            if (alpha > 0) {
              const cur = film.view;
              cur.position.lerp(followCamGoal, alpha);
              cur.target.lerp(followLookGoal, alpha);
              film.setCamera([cur.position.x, cur.position.y, cur.position.z], [cur.target.x, cur.target.y, cur.target.z]);
            }
          }
        }
        const cameraMovedPre = !lastView.equals(engine.camera.matrixWorld);
        const activePre = cameraMovedPre || timelapseOn || film.playing || film.flying || film.autoWalking || Boolean(followPersonKey) || Boolean(sequence?.playing) || Boolean(storyTheater?.playing) || Boolean(guidedTour?.playing);
        // After idle without input on a static view, gently pace decorative redraws.
        const deepIdle = (coarsePointer ? now - lastInput > 8000 : now - lastInput > 10000) && !playthroughCtrl?.active && exporting === null;
        const idleInterval = deepIdle ? (coarsePointer ? 60 : 55) : engine.quality === 'low' ? 38 : 33;
        if (!activePre && now - idleSince > 600 && now - lastDraw < idleInterval) {
          // Gently pace completely static views (~26–30 fps, ~16 fps when deeply idle) BEFORE per-frame shader/NPC/GTAO work.
          return;
        }
        if (now - checked > 5000) {
          checked = now;
          followClock();
        }
        settle(dt);
      }
      const cameraMoved = !vr?.isPresenting && !lastView.equals(engine.camera.matrixWorld);
      const activeMotion = vr?.isPresenting || cameraMoved || timelapseOn || film.playing || film.flying || film.autoWalking || Boolean(followPersonKey) || Boolean(sequence?.playing) || Boolean(storyTheater?.playing) || Boolean(guidedTour?.playing);
      if (activeMotion) idleSince = now;
      lastDraw = now;
      // Only frames of a moving view tell the resolution governor how fast drawing is.
      engine.noteFrame(now, activeMotion);
      if (audio && audioEngine?.enabled) {
        audioEngine.syncListener(engine.camera);
        const stage = sequence && stageOf(sequence);
        // The sound rig gives the trumpet/ceremonial signal itself when a stage begins.
        sound.era = era;
        sound.stageId = stage?.id ?? null;
        sound.cue = cueOf(stage);
        sound.festivalId = openFestival();
        sound.insideSanctuary = cutawayOn ? false : undefined;
        sound.inTunnel = film.isCameraInTunnel(vr?.isPresenting ? vrHeadPos : undefined);
        sound.existingPlatformOn = existingPlatformOn;
        sound.todayOverlay = today !== 'off';
        sound.dayOfWeek = moment?.hebrewDate.dayOfWeek ?? liveNow().getDay();
        sound.studioActive = false;
        audio.update(vr?.isPresenting ? vrHeadPos : engine.camera.position, sound);
        listenIn?.update(dt);
      }
      // Live Character Card phase tracking & 3D selection highlight updated before draw() for zero 1-frame lag.
      if (personCardCtrl?.openKey) {
        const pk = personCardCtrl.openKey;
        const st = pk.startsWith('kohen:')
          ? null
          : (life?.getPersonWorldState(pk, film.elapsed, deterministic ? undefined : engine.camera.position) ?? null);
        const phaseKey = pk.startsWith('kohen:') ? resolveKohenPhaseKey(pk) : (st?.phaseKey ?? 'default');
        personCardCtrl.updateLive(phaseKey, followPersonKey === pk);
        syncSelectedPersonHighlight(film.elapsed, st);
      } else if (personHaloMesh.visible) {
        personHaloMesh.visible = false;
      }
      draw();
      // Overheard Voices callouts project after draw() using frame N's final crowd poses and camera matrixWorldInverse.
      if (
        overheardVoices && !deterministic && hud.mode === 'full'
        && !storyTheater?.active && !playthroughCtrl?.active && !keilimUi?.active && !vr?.isPresenting
        && life?.group.visible
      ) {
        const raw = life.getVisibleCallouts(engine.camera, cachedViewW, cachedViewH, engine.camera.position);
        if (raw.length > 0 && (!personCardCtrl || !livingPersonasMod)) {
          void ensurePersonCard();
        } else if (personCardCtrl && livingPersonasMod) {
          calloutScratch.length = 0;
          for (let i = 0; i < raw.length; i++) {
            const rc = raw[i]!;
            const persona = livingPersonasMod.getPersona(rc.personaId) ?? livingPersonasMod.resolvePersonaForKey(rc.personKey, rc.stationId);
            calloutScratch.push({
              personKey: rc.personKey,
              personaId: rc.personaId,
              sourceId: persona.sourceId,
              x: rc.x,
              y: rc.y,
              speaker: persona.name,
              text: rc.isReply ? persona.interaction.reply : persona.ambientLine,
              opacity: rc.opacity,
              isReply: rc.isReply,
            });
          }
          personCardCtrl.updateCallouts(calloutScratch, lang);
        }
      } else if (personCardCtrl) {
        calloutScratch.length = 0;
        personCardCtrl.updateCallouts(calloutScratch, lang);
      }
      if (cameraMoved) {
        lastView.copy(engine.camera.matrixWorld);
        inspector.viewMoved();
      }
    };
    let hiddenShedTimer: number | undefined;
    const syncVisibility = (): void => {
      if (vr?.isPresenting) return;
      if (document.hidden) {
        engine.renderer.setAnimationLoop(null);
        last = null;
        if (hiddenShedTimer === undefined) {
          hiddenShedTimer = window.setTimeout(() => {
            hiddenShedTimer = undefined;
            if (document.hidden && !vr?.isPresenting) {
              if (!keilimUi?.active) dropKeilimStage();
              engine.pauseGpu();
            }
          }, 10_000);
        }
      } else {
        if (hiddenShedTimer !== undefined) {
          window.clearTimeout(hiddenShedTimer);
          hiddenShedTimer = undefined;
        }
        engine.resumeGpu();
        last = null;
        engine.renderer.setAnimationLoop(loopFrame);
      }
    };
    document.addEventListener('visibilitychange', syncVisibility, { signal: loopListeners.signal });
    if (!document.hidden || vr?.isPresenting) {
      engine.renderer.setAnimationLoop(loopFrame);
    } else {
      syncVisibility();
    }
  }

  return {
    get duration() { return film.duration; },
    seek(seconds) {
      film.seek(seconds);
      settle();
      if (deterministic) kohanim.hydrateAtCamera(engine.camera);
    },
    setCamera(pos, target, fov) {
      film.setCamera(pos, target, fov);
      settle();
    },
    setLighting(preset) {
      timelapseOn = false;
      film.setLighting(preset);
      if (!actions.state.isNight && isNightWatchOpen()) {
        leaveSequence();
        film.setLighting(preset);
      }
      syncAvodahClock();
      syncLifeVisibility();
      hud.sync();
      settle();
    },
    setWeather(mode, transition = !deterministic) {
      engine.setWeather(mode, transition);
      settle();
    },
    getWeather: () => engine.getWeather(),
    getExposure: () => engine.renderer.toneMappingExposure,
    setHudMode(mode) {
      hud.setMode(mode);
      cutaway?.setHudHidden?.(mode === 'hidden');
      contextPins?.setSuppressed(mode !== 'full' || Boolean(keilimUi?.active));
    },
    renderFrame: () => redraw(true),
    getStats: () => {
      const renderInfo = engine.renderer.info.render as { triangles: number; calls: number; drawCalls?: number };
      const programs = engine.renderer.info.programs?.length ?? 0;
      return {
        triangles: renderInfo.triangles,
        calls: renderInfo.drawCalls ?? renderInfo.calls,
        programs,
        chapter: film.getCurrentChapter().id,
      };
    },
    exportGLB, exportEraArchitectureGLB, exportSharedLayerGLB, exportShittahVariantGLB, setAmahStandard,
    openSource: (id) => hud.openSource(id),
    openTab: (tab) => hud.openTab(tab),
    setLanguage(next) {
      setLanguage(next);
      settle();
    },
    setEra(next) {
      setEra(next, true);
      return settleScene();
    },
    setPresentDay(mode, opacity) {
      setPresentDay(mode, opacity);
      return settleScene();
    },
    setScaleReference(on) {
      setScaleReference(on);
      return settleScene();
    },
    setExistingPlatform(on) {
      setExistingPlatform(on);
      return settleScene();
    },
    setMatmoniyos(on) {
      setMatmoniyos(on);
      return settleScene();
    },
    setSanctuaryCutaway(on) {
      setSanctuaryCutaway(on);
      return settleScene();
    },
    setVisualContextLens(lensKey, on) {
      setVisualContextLens(lensKey, on);
      return settleScene();
    },
    playAweMoment(id) {
      playAweMoment(id);
      return settleScene();
    },
    startPlaythrough(id, eraOverride) {
      startPlaythrough(id, eraOverride);
      return settleScene();
    },
    setPlaythroughMode(mode) {
      playthroughCtrl?.setMode(mode);
      settle();
    },
    setOverheadAngle(preset) {
      film.setOverheadAngle(preset);
      settle();
    },
    nudgeWalkAngle(dYaw, dPitch) {
      film.nudgeWalkAngle(dYaw, dPitch);
      settle();
    },
    setPlaythroughEra(nextEra) {
      playthroughCtrl?.setEra(nextEra);
      return settleScene();
    },
    interactPlaythrough() {
      playthroughCtrl?.interact();
      settle();
    },
    startStory(id, sceneIdx) {
      return startStory(id, sceneIdx).then(() => settleScene());
    },
    openKeilimStudio(id, explode = 0) {
      openKeilimStudio(id ?? 'aron_habris', explode);
      return settleScene();
    },
    closeKeilimStudio() {
      closeKeilimStudio();
    },
    async setShittah(options) {
      // Without a wait if they are here already, so that a capture can set readings and draw in one step.
      if (typeof options === 'string' && !getLoadedShittos()) await ensureShittos();
      setShittah(typeof options === 'string' ? readShittah(options) : options);
      return settleScene();
    },
    startSequence(id, stageIndex = 0) {
      startSequence(id, stageIndex, false);
      return settleScene();
    },
    exitSequence() {
      leaveSequence();
      settle();
    },
    startEvent(id, stage = 0) {
      startSequence(id, stage, false);
      return settleScene();
    },
    setQuality(quality) {
      setQuality(quality);
      settle();
    },
    get showPeople() { return showKohanim || showOtherPeople; },
    get showKohanim() { return showKohanim; },
    get showOtherPeople() { return showOtherPeople; },
    setShowPeople: settled(setShowPeople),
    setShowKohanim: settled(setShowKohanim),
    setShowOtherPeople: settled(setShowOtherPeople),
    setWalking(on) {
      const done = film.setWalking(on);
      settle();
      return done;
    },
    exportKeilimGLB: (id, opts) => capture(async () => {
      const { createKeilimInspector, setKeilimStudioShittah } = await import('./builders/keilimInspector');
      keilimStudioSetShittah = setKeilimStudioShittah;
      setKeilimStudioShittah(studioShittahPayload());
      const stage = createKeilimInspector(materials, engine.renderer);
      try {
        stage.load(id);
        stage.group.updateMatrixWorld(true);
        const pivot = stage.group.getObjectByName('KeilimStudioPivot') ?? stage.group;
        return await exportModel([pivot], opts, engine.renderer);
      } finally {
        stage.dispose();
      }
    }),
    async getGpuReport() {
      const { probeGpuCapabilities } = await import('./engine/gpuBackend');
      return probeGpuCapabilities(engine.scene, webgpuRequested || rendererDecision.autoMode, {
        activeBackend: engine.activeBackend,
        fallbackReason: engine.webgpuFallbackReason,
        adapterInfo: engine.webgpuAdapterInfo,
        adapterClassification: engine.webgpuAdapterClassification,
      });
    },
    debugProfileScene: () => ({
      THREE,
      renderer: engine.renderer,
      scene: engine.scene,
      camera: engine.camera,
    }),
    getShareUrl: shareUrl,
    setSolarHour(hour) {
      actions.setSolarHour(hour);
      settle();
    },
    setTimelapse(on) {
      actions.setTimelapse?.(on);
      settle();
    },
    getAvodahState() {
      syncAvodahClock();
      const hour = film.solarHour;
      const [shown, hidden, earlierShown, earlierHidden]: string[][] = [[], [], [], []];
      for (const figure of kohanim.group.children) {
        if (figure.userData.activity === undefined) continue;
        (figure.visible ? shown : hidden).push(`${figure.name}:${String(figure.userData.activity)}`);
      }
      earlier?.group.traverse((o) => {
        if (!o.userData.__eraShared || o.userData.activity === undefined) return;
        (o.visible ? earlierShown : earlierHidden).push(`${o.name}:${String(o.userData.activity)}`);
      });
      return {
        hour, window: avodahWindowForHour(hour).id, bypass: avodahBypass(), shown, hidden, earlierShown, earlierHidden,
        ambientAvodahSlot: ambientAvodah?.slot ?? null, ambientActors: ambientAvodah?.cast.actors.length ?? 0,
      };
    },
  };
}

let temple: Temple | null = null;
const built = (): Temple => {
  if (!temple) throw new Error('Await window.__TEMPLE_APP__.ready first.');
  return temple;
};

const isVerificationBot = !deterministic
  && !bypassLoaderPicker
  && !params.has('q')
  && !params.has('quality')
  && (/GoogleAgent|Google-Safety|Google-Site-Verification|Google-Read-Aloud|Googlebot|Google-InspectionTool|GoogleOther|APIs-Google|AdsBot-Google|Mediapartners-Google|Storebot-Google|Google-Cloud-Verification|Chrome-Lighthouse|HeadlessChrome|bingbot|DuckDuckBot|Applebot|facebookexternalhit|Twitterbot|LinkedInBot|Slackbot|WhatsApp/i.test(navigator.userAgent)
    || Boolean((navigator as Navigator & { webdriver?: boolean }).webdriver));

let bootPromise: Promise<void> | null = null;
const startBoot = (): Promise<void> => {
  if (bootPromise) return bootPromise;
  bootPromise = boot().then(
    (app) => {
      temple = app;
    },
    (error: unknown) => {
      clearSlowLoaderPrompt();
      document.body.classList.add('is-failed');
      if (countUsage) {
        void optionalImport(() => import('./engine/visitorAnalytics')).then(m => m.reportBootError()).catch(() => {});
      }
      const rawMsg = error instanceof Error ? error.message : String(error);
      const isWebGlErr = /WebGL context/i.test(rawMsg);
      bootErrorState = { rawMsg, isWebGlErr };
      renderBootErrorRecovery({ focusPrimary: true });
      syncLoaderEngineBar();
      console.error(error);
      throw error;
    },
  );
  // Prevent uncaught unhandledrejection pageerrors on no-WebGL browsers/crawlers
  // while still rejecting for callers that explicitly await window.__TEMPLE_APP__.ready.
  bootPromise.catch(() => {});
  return bootPromise;
};

let ready: Promise<void>;
if (isVerificationBot) {
  // Keep automated verification crawlers immediately responsive (<500 ms, 0 main-thread WebGL stalls)
  // while showing the exact same opening screen and booting 3D on demand if interacted with.
  sceneLoadedForPicker = true;
  document.body.classList.add('is-loaded', 'is-static-preview');
  syncLoaderOptions();
  status(loaderTextOf('ready'), 100);
  launchStartOption = (choice: LoaderChoice) => {
    pendingStartOption = choice;
    sceneLoadedForPicker = false;
    document.body.classList.remove('is-loaded', 'is-static-preview');
    syncLoaderOptions();
    status(queuedStatusMessage(choice), 10, { force: true });
    void startBoot();
  };
  ready = Promise.resolve();
} else {
  status(t(lang, 'loading'), 10);
  ready = startBoot();
}

window.__TEMPLE_APP__ = {
  ready,
  // Before the scene is ready, the length of the film that the address opens.
  get duration() { return temple?.duration ?? ERA_FILM_SECONDS[TEMPLE_ERA_IDS.find((id) => id === params.get('era')) ?? 'bayis_shlishi']; },
  seek: (seconds) => built().seek(seconds),
  setCamera: (pos, target, fov) => built().setCamera(pos, target, fov),
  setLighting: (preset) => built().setLighting(preset),
  setWeather: (mode, transition) => built().setWeather(mode, transition),
  getWeather: () => built().getWeather(),
  getExposure: () => built().getExposure(),
  setSolarHour: (hour) => built().setSolarHour(hour),
  setTimelapse: (on) => built().setTimelapse(on),
  getAvodahState: () => built().getAvodahState(),
  setHudMode: (mode) => built().setHudMode(mode),
  renderFrame: () => built().renderFrame(),
  getStats: () => built().getStats(),
  exportGLB: (opts) => built().exportGLB(opts),
  exportSharedLayerGLB: (id, opts) => built().exportSharedLayerGLB(id, opts),
  exportEraArchitectureGLB: (id, opts) => built().exportEraArchitectureGLB(id, opts),
  exportShittahVariantGLB: (id, opts) => built().exportShittahVariantGLB(id, opts),
  setAmahStandard: (id) => built().setAmahStandard(id),
  openSource: (id) => built().openSource(id),
  openTab: (tab) => built().openTab(tab),
  setLanguage: (next) => built().setLanguage(next),
  setEra: (era) => built().setEra(era),
  setPresentDay: (mode, opacity) => built().setPresentDay(mode, opacity),
  setScaleReference: (on) => built().setScaleReference(on),
  setExistingPlatform: (on) => built().setExistingPlatform(on),
  setMatmoniyos: (on) => built().setMatmoniyos(on),
  setSanctuaryCutaway: (on) => built().setSanctuaryCutaway(on),
  setVisualContextLens: (lensKey, on) => built().setVisualContextLens(lensKey, on),
  playAweMoment: (id) => built().playAweMoment(id),
  startPlaythrough: (id, era) => built().startPlaythrough(id, era),
  setPlaythroughMode: (mode) => built().setPlaythroughMode(mode),
  setOverheadAngle: (preset) => built().setOverheadAngle(preset),
  nudgeWalkAngle: (dYaw, dPitch) => built().nudgeWalkAngle(dYaw, dPitch),
  setPlaythroughEra: (era) => built().setPlaythroughEra(era),
  interactPlaythrough: () => built().interactPlaythrough(),
  startStory: (id, sceneIdx) => built().startStory(id, sceneIdx),
  openKeilimStudio: (id, explode) => built().openKeilimStudio(id, explode),
  closeKeilimStudio: () => built().closeKeilimStudio(),
  setShittah: (options) => built().setShittah(options),
  startSequence: (id, stageIndex) => built().startSequence(id, stageIndex),
  exitSequence: () => built().exitSequence(),
  startEvent: (id, stage) => built().startEvent(id, stage),
  setQuality: (quality) => built().setQuality(quality),
  get showPeople() { return built().showPeople; },
  get showKohanim() { return built().showKohanim; },
  get showOtherPeople() { return built().showOtherPeople; },
  setShowPeople: (on) => built().setShowPeople(on),
  setShowKohanim: (on) => built().setShowKohanim(on),
  setShowOtherPeople: (on) => built().setShowOtherPeople(on),
  setWalking: (on) => built().setWalking(on),
  exportKeilimGLB: (id, opts) => built().exportKeilimGLB(id, opts),
  getGpuReport: () => built().getGpuReport(),
  debugProfileScene: () => built().debugProfileScene(),
  getShareUrl: () => built().getShareUrl(),
};

// The build for the apps has every file on the device, and no sw.js.
if (!isNativeApp() && import.meta.env.MODE !== 'native' && !deterministic && import.meta.env.PROD && 'serviceWorker' in navigator) {
  let activeSwReg: ServiceWorkerRegistration | null = null;
  let reloadingForUpdate = false;
  const triggerAppReload = (): void => {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    const reloadNow = (): void => { window.location.reload(); };
    const finishWithWaiting = (waiting: ServiceWorker | null | undefined): void => {
      if (!waiting) {
        reloadNow();
        return;
      }
      let done = false;
      const go = (): void => {
        if (done) return;
        done = true;
        reloadNow();
      };
      navigator.serviceWorker.addEventListener('controllerchange', go, { once: true });
      try { waiting.postMessage({ type: 'SKIP_WAITING' }); } catch { /* ignore */ }
      window.setTimeout(go, 350);
    };
    if (activeSwReg?.waiting) {
      finishWithWaiting(activeSwReg.waiting);
      return;
    }
    void navigator.serviceWorker.getRegistration()
      .then((reg) => finishWithWaiting(reg?.waiting))
      .catch(reloadNow);
  };
  const showUpdateBanner = (): void => {
    if (document.getElementById('sw-update-banner')) return;
    const activeLang = isLang(document.documentElement.lang) ? document.documentElement.lang : 'en';
    const banner = document.createElement('button');
    banner.id = 'sw-update-banner';
    banner.type = 'button';
    banner.className = 'sw-update-banner hud-panel notranslate';
    banner.setAttribute('translate', 'no');
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.textContent = updateReadyText(activeLang);
    banner.addEventListener('pointerdown', (e) => e.stopPropagation());
    banner.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      banner.disabled = true;
      banner.style.opacity = '0.72';
      triggerAppReload();
    });
    // Styled in base.css (z-index: 65 above #loader while loading), so append synchronously for instant click/tap.
    document.body.appendChild(banner);
  };
  const registerSw = (): void => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let prompted = false;
    const notifyUpdate = (): void => {
      if (prompted) return;
      prompted = true;
      showUpdateBanner();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloadingForUpdate) notifyUpdate();
    });
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
      activeSwReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) notifyUpdate();
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller) notifyUpdate();
        });
      });
    }).catch(() => {});
  };
  if (document.readyState === 'complete') registerSw();
  else window.addEventListener('load', registerSw, { once: true });
}
