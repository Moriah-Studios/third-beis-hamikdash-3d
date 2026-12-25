import * as THREE from 'three';
import type { PresentDayMode } from '../builders/presentDayMount';
import type { LightingChoice } from '../cinematic/flythrough';
import { AMAH_STANDARDS, BASE_AMAH_METERS, templeAmosToWorldMeters } from '../data/units';
import { TEMPLE_ERAS } from '../data/eras';
import type { TempleEraId } from '../data/eras';
import { AWE_MOMENTS, PLAYTHROUGH_MENU, STORY_MENU, type AweMomentId, type PlaythroughMenuId, type StoryId } from '../data/grandeur';
import { GUIDED_TOURS, type GuidedTourId } from '../data/guidedTours';
import { baseLang, type Lang } from '../data/i18n';
import { DEFAULT_SHITTAH, SHITTAH_CONTROLS, SHITTAH_PRESETS, shittahChoices } from '../data/shittos';
import type { ShittahOptions } from '../data/shittos';
import type { VRGuidedTourView } from '../ui/guidedTourBar';
import type { GuideId, Quality } from '../ui/hud';
import type { VRPlaythroughView } from '../ui/playthroughOverlay';
import type { VRStoryView } from '../ui/storyTheater';
import { sourceIdOf } from './sourceTags';

export type VRMovementMode = 'walk' | 'run' | 'fly';
export type VRTurnMode = 'snap' | 'smooth';
export type VRPanelView = 'menu' | 'source' | 'playthrough' | 'story' | 'tour';

export interface VRStateSnapshot {
  readonly era: TempleEraId;
  readonly shittah: Readonly<ShittahOptions>;
  readonly lighting: LightingChoice;
  readonly today: PresentDayMode;
  readonly todayOpacity: number;
  readonly quality: Quality;
  readonly sound: boolean;
  readonly existingPlatform: boolean;
  readonly matmoniyos: boolean;
  readonly scaleRef: boolean;
  readonly lang: Lang;
  readonly sequence: { readonly id: GuideId; readonly stage: number; readonly playing: boolean } | null;
  readonly live: boolean;
  readonly playthrough: VRPlaythroughView | null;
  readonly story: VRStoryView | null;
  readonly guidedTour: VRGuidedTourView | null;
}

export interface VRSourceCard {
  readonly title: string;
  readonly hebrew: string;
  readonly dimension?: string;
  readonly summary: string;
  readonly citations: readonly { readonly work: string; readonly ref: string; readonly note: string }[];
}

export interface VRHostBridge {
  pickByRay(origin: THREE.Vector3, direction: THREE.Vector3): string | null;
  getState(): VRStateSnapshot;
  resolveSource(id: string): VRSourceCard | null;
  setEra(era: TempleEraId): void;
  setShittah(options: Partial<ShittahOptions>): void;
  setLighting(choice: LightingChoice): void;
  setPresentDay(mode: PresentDayMode): void;
  setTodayOpacity(opacity: number): void;
  setExistingPlatform(on: boolean): void;
  setMatmoniyos(on: boolean): void;
  setScaleReference(on: boolean): void;
  toggleSound(): Promise<boolean>;
  setLanguage(lang: Lang): void;
  setQuality(quality: Quality): void;
  goLive(): void;
  startSequence(id: GuideId, stage?: number, playing?: boolean): void;
  playSequence(playing: boolean): void;
  stepSequence(delta: number): void;
  exitSequence(): void;
  startPlaythrough(id: PlaythroughMenuId, era?: TempleEraId): void;
  runPlaythroughAction(action: string): void;
  teleportToPlaythroughStation(): void;
  interactPlaythroughByRay(origin: THREE.Vector3, direction: THREE.Vector3): boolean;
  startStory(id: StoryId, sceneIdx?: number): void;
  runStoryAction(action: 'prev' | 'next' | 'toggle_play' | 'toggle_sound' | 'close'): void;
  startGuidedTour?(id: GuidedTourId): void;
  runGuidedTourAction?(action: 'prev' | 'next' | 'toggle_play' | 'toggle_sound' | 'close'): void;
  playAweMoment(id: AweMomentId): void;
  playVrFoley?(kind: 'hover' | 'select' | 'teleport'): void;
}

export interface VRControllerOptions {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** World metres. Return null for a blocked or unsupported location. */
  getFloorHeight?: (x: number, z: number, currentY: number) => number | null;
  /** Constrain the physical head offset as well as stick movement in a low vault. */
  clampWalkHead?: (head: THREE.Vector3, floor: number) => void;
  /** World metres. Return the highest unblocked walkable floor at (x, z), ignoring stale low Y. */
  getTopFloorHeight?: (x: number, z: number) => number | null;
  /** World metres. Find the closest unblocked walkable floor near (x, z). */
  findNearestFloor?: (x: number, z: number, maxRadiusMeters?: number) => { x: number; y: number; z: number } | null;
  onSelectObject?: (object: THREE.Object3D) => void;
  /** While true, render directly with renderer.render(scene, camera) in setAnimationLoop. */
  onSessionChange?: (inVR: boolean) => void;
  /** Full in-VR controls, locomotion options, viewpoint switcher & source cards. */
  host?: VRHostBridge;
}

export interface VRController {
  readonly rig: THREE.Group;
  readonly isPresenting: boolean;
  isSupported(): Promise<boolean>;
  enterVR(): Promise<boolean>;
  exitVR(): Promise<void>;
  teleportTo(x: number, floorY: number, z: number, yawRadians?: number, mode?: VRMovementMode): void;
  reground(x: number, floorY: number, z: number, mode?: VRMovementMode): void;
  getMovementMode(): VRMovementMode;
  getHeadPose(outPos: THREE.Vector3): number;
  openPanel(view?: 'menu' | 'activity'): void;
  /** Seconds since the previous XR frame, before rendering. */
  update(dt: number): void;
  /** Fixed foveation: 0.5, 0.75 or 1 (the default). Lower values keep the edges of the view sharper and cost more. */
  readonly foveationLevel: VRFoveationLevel;
  setFoveationLevel(level: number): VRFoveationLevel;
  /** The share of the render target in use now, between 0.65 and 1. Falls on a slow headset and recovers. */
  readonly renderScale: number;
  dispose(): void;
}

export type VRFoveationLevel = 0.5 | 0.75 | 1;
const FOVEATION_LEVELS: readonly VRFoveationLevel[] = [0.5, 0.75, 1];
const VR_SCALE_MIN = 0.65;
const VR_SCALE_MAX = 1;
/** Standalone headsets (Quest, Pico) start a little below full size; a PC headset starts at full size. */
const standaloneHeadset = (): boolean =>
  typeof navigator !== 'undefined' && /Android|OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);

/** Hz. Below 72 a headset flickers. Above 120 there is no time left to draw this scene. */
const VR_RATE_MIN = 72;
const VR_RATE_MAX = 120;
/** Hz. A PC headset starts here. A standalone headset has to reach it first. */
const VR_RATE_DESKTOP = 90;
/** Headsets may report 89.99 for 90. */
const VR_RATE_SLACK = 0.5;

/** The rates worth asking a headset for (72, 80, 90 and 120 Hz on a Quest), slowest first. */
export function usableFrameRates(supported: Iterable<number> | null | undefined): number[] {
  return [...new Set(supported ?? [])]
    .filter((rate) => rate >= VR_RATE_MIN - VR_RATE_SLACK && rate <= VR_RATE_MAX + VR_RATE_SLACK)
    .sort((a, b) => a - b);
}

/**
 * Chooses the refresh rate of a headset from its supported rates, the kind of device and the measured frame time.
 * A session starts at a rate that the device should hold: 72 Hz on a standalone headset, up to 90 Hz on a PC headset.
 * The next higher rate is tried when the picture is at full sharpness and the frames have kept pace for 10 s. If frames
 * are then missed, the raised rate is the first thing to go, and each retry waits twice as long as the one before.
 * It holds no XR objects, so that tests can run it.
 */
export class VrFrameRateGovernor {
  readonly rates: readonly number[];
  /** The rate in use, or null while the headset has not granted one. A headset without rate control stays at null. */
  rate: number | null = null;
  /** The rate that the device should hold. Null when the headset offers no usable rate. */
  base: number | null;
  private calmSince: number | null = null;
  private noRaiseUntil = 0;
  private holdMs = 60_000;

  constructor(supported: Iterable<number> | null | undefined, standalone: boolean) {
    this.rates = usableFrameRates(supported);
    this.base = this.below((standalone ? VR_RATE_MIN : VR_RATE_DESKTOP) + 2 * VR_RATE_SLACK) ?? this.rates[0] ?? null;
  }

  private below(rate: number): number | undefined {
    return this.rates.filter((r) => r < rate - VR_RATE_SLACK).pop();
  }

  private waitLonger(now: number): void {
    this.noRaiseUntil = now + this.holdMs;
    this.holdMs *= 2;
  }

  /** The rate that the headset reports. It may refuse a request, or slow itself down when it is hot or low on power. */
  observe(reported: number, now: number): void {
    if (this.rate === null || Math.abs(reported - this.rate) <= VR_RATE_SLACK) return;
    if (reported < this.rate) this.waitLonger(now);
    this.rate = reported;
    this.calmSince = null;
  }

  /** The rate to ask for now, or null to stay. Times are in milliseconds; `scale` is the render scale in use. */
  next(now: number, frameMs: number, periodMs: number, scale: number): number | null {
    const { rate, base } = this;
    if (rate === null || base === null) return null;
    if (frameMs > periodMs * 1.12) {
      this.calmSince = null;
      const lower = this.below(rate);
      // At the base rate, sharpness goes first (`governRenderScale`) and the rate only when no sharpness is left to give.
      if (lower === undefined || (rate <= base + VR_RATE_SLACK && scale > VR_SCALE_MIN + 1e-6)) return null;
      this.base = Math.min(base, lower);
      this.waitLonger(now);
      return lower;
    }
    const higher = this.rates.find((r) => r > rate + VR_RATE_SLACK);
    if (higher === undefined || frameMs > periodMs * 1.04 || scale < VR_SCALE_MAX - 1e-6) {
      this.calmSince = null;
      return null;
    }
    this.calmSince ??= now;
    return now - this.calmSince >= 10_000 && now >= this.noRaiseUntil ? higher : null;
  }
}

type VRTabId = 'move' | 'eras' | 'shittos' | 'play' | 'options';
type VRShittahSubTab = 'presets' | 'all';
type VRPlaySubTab = 'playthroughs' | 'stories' | 'tours' | 'awe';
type VRHeightMode = 'standing' | 'seated' | 'child';

interface VRComfortSettings {
  comfortVignette: boolean;
  heightMode: VRHeightMode;
}

interface HitRect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly active?: boolean;
  readonly label: string;
  readonly accent?: 'gold' | 'green' | 'red';
  readonly disabled?: boolean;
  readonly onClick: () => void;
}

interface ViewpointSpec {
  readonly id: string;
  readonly en: string;
  readonly he: string;
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly fly: boolean;
  readonly era?: TempleEraId;
  readonly matmoniyos?: boolean;
}

const EYE_HEIGHT = 1.65;
const HOLD_SECONDS = 0.28;
const SNAP = Math.PI / 6;
const SMOOTH_TURN_RAD = 1.65;
const ARC_STEPS = 48;
const GAZE_TELEPORT_RANGE = 16;
const GAZE_FLOOR_STEP = 0.12;
const GAZE_PREVIEW_SECONDS = 0.45;
const BLINK_OUT_SECONDS = 0.10;
const BLINK_IN_SECONDS = 0.16;
const PANEL_W = 1024;
const PANEL_H = 752;
const WRIST_W = 280;
const WRIST_H = 96;
const COMFORT_STORAGE_KEY = 'mikdash-vr-comfort-v1';
const PLAY_PAGE_SIZE = 6;
export const VR_PANEL_W = PANEL_W;
export const VR_PANEL_H = PANEL_H;
export const VR_FOOTER_Y = PANEL_H - 34;
export const VR_PRESETS_PAGE_SIZE = 6;
export const VR_DISPUTES_PAGE_SIZE = 12;

export interface VrRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface VrTabLayoutBounds {
  readonly presets: readonly VrRect[];
  readonly presetSummaryBox: VrRect;
  readonly disputes: readonly VrRect[];
  readonly playthroughs: readonly VrRect[];
  readonly stories: readonly VrRect[];
  readonly tours: readonly VrRect[];
  readonly awe: readonly VrRect[];
  readonly pager: readonly VrRect[];
}

/** Pure layout bounds check matching renderPanel() coordinates across all paginated VR tabs. */
export function computeVrTabLayoutBounds(counts?: {
  presets?: number;
  disputes?: number;
  playthroughs?: number;
  stories?: number;
  tours?: number;
  awe?: number;
}): VrTabLayoutBounds {
  const halfW = (PANEL_W - 56 - 14) / 2;
  const fullW = PANEL_W - 56;
  const presetCount = Math.min(VR_PRESETS_PAGE_SIZE, counts?.presets ?? SHITTAH_PRESETS.length);
  const disputeCount = Math.min(VR_DISPUTES_PAGE_SIZE, counts?.disputes ?? SHITTAH_CONTROLS.length);
  const ptCount = Math.min(PLAY_PAGE_SIZE, counts?.playthroughs ?? PLAYTHROUGH_MENU.length);
  const storyCount = Math.min(PLAY_PAGE_SIZE, counts?.stories ?? STORY_MENU.length);
  const tourCount = Math.min(PLAY_PAGE_SIZE, counts?.tours ?? GUIDED_TOURS.length);
  const aweCount = Math.min(PLAY_PAGE_SIZE, counts?.awe ?? AWE_MOMENTS.length);

  return {
    presets: Array.from({ length: presetCount }, (_, idx) => ({
      x: 28 + (idx % 2) * (halfW + 14),
      y: 210 + Math.floor(idx / 2) * 66,
      w: halfW,
      h: 54,
    })),
    presetSummaryBox: { x: 34, y: 416, w: PANEL_W - 68, h: 162 },
    disputes: Array.from({ length: disputeCount }, (_, idx) => ({
      x: 28 + (idx % 2) * (halfW + 14),
      y: 210 + Math.floor(idx / 2) * 70,
      w: halfW,
      h: 58,
    })),
    playthroughs: Array.from({ length: ptCount }, (_, idx) => ({
      x: 28,
      y: 214 + idx * 70,
      w: fullW,
      h: 58,
    })),
    stories: Array.from({ length: storyCount }, (_, idx) => ({
      x: 28,
      y: 214 + idx * 70,
      w: fullW,
      h: 58,
    })),
    tours: Array.from({ length: tourCount }, (_, idx) => ({
      x: 28,
      y: 214 + idx * 70,
      w: fullW,
      h: 58,
    })),
    awe: Array.from({ length: aweCount }, (_, idx) => ({
      x: 28 + (idx % 2) * (halfW + 14),
      y: 214 + Math.floor(idx / 2) * 94,
      w: halfW,
      h: 80,
    })),
    pager: [
      { x: 28, y: 650, w: 172, h: 44 },
      { x: PANEL_W - 200, y: 650, w: 172, h: 44 },
    ],
  };
}
const HEIGHT_OFFSETS: Record<VRHeightMode, number> = { standing: 0, seated: 0.42, child: 0.35 };
const HEIGHT_MODES = [
  { id: 'standing', en: 'Standing', he: 'עמידה' },
  { id: 'seated', en: 'Seated', he: 'ישיבה' },
  { id: 'child', en: 'Child', he: 'ילדים' },
] as const;
const HAPTIC_PULSES = {
  hover: [0.15, 15],
  click: [0.35, 25],
  landing: [0.45, 45],
  inspect: [0.30, 30],
} as const;

function loadComfortSettings(): VRComfortSettings {
  const defaults: VRComfortSettings = { comfortVignette: true, heightMode: 'standing' };
  try {
    const saved = JSON.parse(window.localStorage.getItem(COMFORT_STORAGE_KEY) ?? 'null') as Partial<VRComfortSettings> | null;
    if (typeof saved?.comfortVignette === 'boolean') defaults.comfortVignette = saved.comfortVignette;
    const heightMode = saved?.heightMode;
    if (heightMode === 'standing' || heightMode === 'seated' || heightMode === 'child') defaults.heightMode = heightMode;
  } catch {
    // Storage can be unavailable or contain invalid JSON.
  }
  return defaults;
}

const VR_VIEWPOINTS: readonly ViewpointSpec[] = [
  { id: 'overview', en: 'Aerial Overview', he: 'מבט על כללי', pos: [115, 58, 95], target: [-45, 8, 0], fly: true },
  { id: 'east_gate', en: 'East Gate', he: 'השער המזרחי', pos: [126, 0, 0], target: [80, 1.5, 0], fly: false },
  { id: 'azarah', en: 'Azarah & Altar', he: 'העזרה והמזבח', pos: [20, 4, 14], target: [-10, 4, 0], fly: false },
  { id: 'ulam', en: 'Ulam & Steps', he: 'האולם והמעלות', pos: [-17, 4.3, 0], target: [-35, 6, 0], fly: false },
  { id: 'heichal', en: 'Heichal', he: 'פנים ההיכל', pos: [-41, 4.3, 0], target: [-56, 4.3, 0], fly: false },
  { id: 'devir', en: 'Kodesh HaKodashim', he: 'קודש הקדשים', pos: [-56.5, 4.3, 0], target: [-62, 4.3, 0], fly: false },
  { id: 'ir_david', en: 'Ir David & Ophel', he: 'עיר דוד והעופל', pos: [-138, -92.7, 792], target: [-85, -108.7, 841], fly: true },
  { id: 'gazis', en: 'Lishkas HaGazis', he: 'לשכת הגזית', pos: [13, 20.5, 61], target: [13, 17.8, 70.5], fly: true, era: 'bayis_sheni' },
  { id: 'matmoniyos', en: 'Matmoniyos Vault', he: 'מערת המטמוניות', pos: [-53, -4.5, 5.5], target: [-59.5, -5.2, 0], fly: true, era: 'bayis_shlishi', matmoniyos: true },
];

const SEQUENCE_LABELS: readonly { readonly id: GuideId; readonly en: string; readonly he: string }[] = [
  { id: 'tamid', en: 'Daily Tamid', he: 'תמיד של כל יום' },
  { id: 'yom_kippur', en: 'Yom Kippur', he: 'יום הכיפורים' },
  { id: 'pesach', en: 'Pesach', he: 'קרבן פסח' },
  { id: 'shavuos', en: 'Shavuos', he: 'שבועות' },
  { id: 'sukkos', en: 'Sukkos', he: 'שמחת בית השואבה' },
  { id: 'rosh_hashanah', en: 'Rosh Hashanah', he: 'ראש השנה' },
];

const LIGHTING_LABELS: readonly { readonly id: LightingChoice; readonly en: string; readonly he: string }[] = [
  { id: 'auto', en: 'Auto', he: 'אוטומטי' },
  { id: 'tamid_morning', en: 'Morning', he: 'שחרית' },
  { id: 'midday', en: 'Midday', he: 'צהריים' },
  { id: 'tamid_afternoon', en: 'Afternoon', he: 'בין הערביים' },
  { id: 'twilight', en: 'Twilight', he: 'בין השמשות' },
];

const DEFAULT_SNAPSHOT: VRStateSnapshot = {
  era: 'bayis_shlishi',
  shittah: DEFAULT_SHITTAH,
  lighting: 'auto',
  today: 'off',
  todayOpacity: 0.72,
  quality: 'low',
  sound: false,
  existingPlatform: true,
  matmoniyos: false,
  scaleRef: false,
  lang: 'en',
  sequence: null,
  live: false,
  playthrough: null,
  story: null,
  guidedTour: null,
};

function yawFacing(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(-(toX - fromX), -(toZ - fromZ));
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.trim().split(/\s+/);
  let line = '';
  let lines = 0;
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i]!;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines++;
      if (lines >= maxLines) {
        ctx.fillText(`${line}…`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      line = words[i]!;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/**
 * Full WebXR floor-relative + aerial flight VR rig with spatial floating command menu,
 * sprint/walk/fly locomotion, view switcher, era & Shittos controls, guided Avodah player,
 * wrist summon badge, and trigger-tap Torah source inspector cards.
 */
export function createVRController(options: VRControllerOptions): VRController {
  const { scene, camera, renderer: { xr }, getFloorHeight, getTopFloorHeight, findNearestFloor, onSelectObject, onSessionChange, host } = options;
  const rig = new THREE.Group();
  rig.name = 'XR floor';
  rig.visible = false;
  // Keep the floor origin available for collision, teleport and playthrough proximity.
  const trackingRig = new THREE.Group();
  rig.add(trackingRig);

  const desktop = new THREE.PerspectiveCamera();
  let desktopParent: THREE.Object3D | null = null;
  let enabled = false;
  /** The foveation that was set before the session, put back when it ends. */
  let foveation = 0;
  /** The foveation the viewer chose for headsets. */
  let foveationLevel: VRFoveationLevel = 1;
  // Dynamic render scale: the share of the render target in use, adjusted by `governRenderScale`.
  let renderScale = VR_SCALE_MAX;
  let scaleSent = 0;
  let govEma = 0;
  let govFrames = 0;
  let govCalmSince = 0;
  let govChangedAt = 0;
  let govRaisedAt = -Infinity;
  let govNoRaiseUntil = 0;
  let govHoldMs = 15_000;
  let govMinPeriod = Infinity;
  let govFast = 0;
  let govClock = 0;
  let rateGovernor = new VrFrameRateGovernor(null, false);
  let ratePending = false;
  let session: XRSession | null = null;
  let entering: Promise<boolean> | null = null;
  let exiting: Promise<void> | null = null;
  let cancelled = false;
  let presenting = false;
  let disposed = false;
  let spawnSet = false;
  let cooldown = 0;
  let snapReady = true;

  // Locomotion & Menu state
  let movementMode: VRMovementMode = 'walk';
  let turnMode: VRTurnMode = 'snap';
  const comfort = loadComfortSettings();
  let lastViewId = 'overview';
  let menuOpen = false;
  let panelView: VRPanelView = 'menu';
  let activeTab: VRTabId = 'move';
  let shittahSubTab: VRShittahSubTab = 'presets';
  const shittahPages = { presets: 0, all: 0 };
  let playSubTab: VRPlaySubTab = 'playthroughs';
  const playPages = { playthroughs: 0, stories: 0, tours: 0, awe: 0 };
  let sourceCard: VRSourceCard | null = null;
  let hoveredButtonId: string | null = null;
  let dirty = true;
  let prevMenuPressed = false;
  let prevLeftStickPressed = false;
  let prevRightStickPressed = false;
  let prevRightGripPressed = false;
  // What the panel showed when it was last compared, field by field. The loop runs at 72–120 Hz: comparing
  // scalars against these makes no string, array or closure, where one long signature string was built per frame.
  const panelNow: unknown[] = [];
  const panelSeen: unknown[] = [];
  const panelSeenShittah: unknown[] = [];
  let panelSeenOpacity = NaN;
  let panelSeenOpacityText = '';
  /** True when a value that the panel draws differs from the last call. The same fields as the former signature. */
  const panelStateChanged = (s: VRStateSnapshot): boolean => {
    // The panel shows the opacity to two decimals: make the text only when the number itself has moved.
    if (s.todayOpacity !== panelSeenOpacity) {
      panelSeenOpacity = s.todayOpacity;
      panelSeenOpacityText = s.todayOpacity.toFixed(2);
    }
    const { sequence, story, shittah } = s;
    let n = 0;
    panelNow[n++] = panelView;
    panelNow[n++] = s.era;
    panelNow[n++] = s.lighting;
    panelNow[n++] = s.today;
    panelNow[n++] = panelSeenOpacityText;
    panelNow[n++] = s.quality;
    panelNow[n++] = foveationLevel;
    panelNow[n++] = s.sound;
    panelNow[n++] = s.existingPlatform;
    panelNow[n++] = s.matmoniyos;
    panelNow[n++] = s.scaleRef;
    panelNow[n++] = s.lang;
    panelNow[n++] = sequence?.id ?? '';
    panelNow[n++] = sequence?.stage ?? 0;
    panelNow[n++] = sequence?.playing ?? false;
    panelNow[n++] = s.live;
    panelNow[n++] = s.playthrough?.signature ?? '';
    panelNow[n++] = story ? story.signature : null;
    panelNow[n++] = story ? Math.floor(story.progress * 20) : -1;
    panelNow[n++] = s.guidedTour?.signature ?? '';
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (panelSeen[i] === panelNow[i]) continue;
      panelSeen[i] = panelNow[i];
      changed = true;
    }
    for (let i = 0; i < SHITTAH_CONTROLS.length; i++) {
      const value = shittah[SHITTAH_CONTROLS[i]!.key];
      if (panelSeenShittah[i] === value) continue;
      panelSeenShittah[i] = value;
      changed = true;
    }
    return changed;
  };
  let controllerless = false;
  let sawTransientPointer = false;
  const pinches = new Map<XRInputSource, THREE.Vector3 | null>();
  let previewSource: XRInputSource | null = null;
  let previewTime = 0;
  let blink: { source: XRInputSource; target: THREE.Vector3; elapsed: number } | null = null;

  const head = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const gaze = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const landing = new THREE.Vector3();
  const panelHitPoint = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const hits: THREE.Intersection[] = [];

  const laserGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(),
    new THREE.Vector3(0, 0, -14),
  ]);
  const laserMaterial = new THREE.LineBasicMaterial({
    color: 0x92dcff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const points = new THREE.BufferAttribute(new Float32Array(3 * (ARC_STEPS + 1)), 3).setUsage(THREE.DynamicDrawUsage);
  const arc = new THREE.Line(
    new THREE.BufferGeometry().setAttribute('position', points),
    new THREE.LineBasicMaterial({ color: 0xffce60, toneMapped: false }),
  );
  arc.frustumCulled = false;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.23, 0.29, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffce60, side: THREE.DoubleSide, toneMapped: false }),
  );
  ring.name = 'Teleport landing';
  arc.name = 'Teleport arc';
  ring.visible = arc.visible = false;

  // A spherical band keeps the clear opening at a fixed viewing angle in both eyes.
  const openingAngle = THREE.MathUtils.degToRad(24);
  const bandAngle = THREE.MathUtils.degToRad(81);
  const fadeEndAngle = THREE.MathUtils.degToRad(55);
  const alphaRows = 64;
  const alphaPixels = new Uint8Array(alphaRows * 4);
  for (let i = 0; i < alphaRows; i++) {
    const angle = openingAngle + bandAngle * (1 - i / (alphaRows - 1));
    // Sphere UVs run from the opening at v=1.
    const alpha = Math.round(255 * THREE.MathUtils.smoothstep(angle, openingAngle, fadeEndAngle));
    alphaPixels.fill(alpha, i * 4, i * 4 + 4);
  }
  const vignetteAlpha = new THREE.DataTexture(alphaPixels, 1, alphaRows);
  vignetteAlpha.minFilter = vignetteAlpha.magFilter = THREE.LinearFilter;
  vignetteAlpha.needsUpdate = true;
  const vignette = new THREE.Mesh(
    new THREE.SphereGeometry(4, 48, 10, 0, Math.PI * 2, openingAngle, bandAngle).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x241806,
      alphaMap: vignetteAlpha,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  vignette.name = 'VR comfort vignette';
  vignette.frustumCulled = false;
  vignette.visible = false;
  vignette.renderOrder = 999;
  camera.add(vignette);

  // --- Spatial Floating Command Panel ---
  const panelCanvas = document.createElement('canvas');
  panelCanvas.width = PANEL_W;
  panelCanvas.height = PANEL_H;
  const panelCtx = panelCanvas.getContext('2d')!;
  const panelTex = new THREE.CanvasTexture(panelCanvas);
  panelTex.colorSpace = THREE.SRGBColorSpace;
  panelTex.magFilter = THREE.LinearFilter;
  if (options.renderer.capabilities?.isWebGL2) {
    panelTex.generateMipmaps = true;
    panelTex.minFilter = THREE.LinearMipmapLinearFilter;
    panelTex.anisotropy = Math.min(4, options.renderer.capabilities.getMaxAnisotropy?.() ?? 4);
  } else {
    panelTex.minFilter = THREE.LinearFilter;
  }
  const panelGeo = new THREE.PlaneGeometry(1.28, 0.94);
  const panelMat = new THREE.MeshBasicMaterial({
    map: panelTex,
    transparent: true,
    toneMapped: false,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  const panelMesh = new THREE.Mesh(panelGeo, panelMat);
  panelMesh.name = 'vr-command-panel';
  panelMesh.visible = false;
  panelMesh.renderOrder = 12;

  const cursorMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.011, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd76a, toneMapped: false, depthTest: false }),
  );
  cursorMesh.name = 'vr-laser-dot';
  cursorMesh.visible = false;
  cursorMesh.renderOrder = 14;
  panelMesh.add(cursorMesh);

  // --- Left-Wrist Quick Menu Toggle Pill ---
  const wristCanvas = document.createElement('canvas');
  wristCanvas.width = WRIST_W;
  wristCanvas.height = WRIST_H;
  const wristCtx = wristCanvas.getContext('2d')!;
  const wristTex = new THREE.CanvasTexture(wristCanvas);
  wristTex.colorSpace = THREE.SRGBColorSpace;
  wristTex.minFilter = THREE.LinearFilter;
  const wristGeo = new THREE.PlaneGeometry(0.145, 0.05);
  const wristMat = new THREE.MeshBasicMaterial({
    map: wristTex,
    transparent: true,
    toneMapped: false,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  const wristBadge = new THREE.Mesh(wristGeo, wristMat);
  wristBadge.name = 'vr-wrist-menu-badge';
  wristBadge.position.set(0, 0.055, -0.02);
  wristBadge.rotation.set(-Math.PI * 0.34, 0, 0);
  wristBadge.renderOrder = 12;

  function createGazeControls() {
    const canvas = document.createElement('canvas');
    canvas.width = WRIST_W;
    canvas.height = WRIST_H;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    const anchor = new THREE.Mesh(
      new THREE.PlaneGeometry(0.25, 0.086),
      new THREE.MeshBasicMaterial({
        map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
      }),
    );
    anchor.name = 'vr-gaze-menu-anchor';
    anchor.renderOrder = panelMesh.renderOrder;
    const preview = ring.clone();
    preview.name = 'Gaze teleport landing';
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(4, 16, 8),
      new THREE.MeshBasicMaterial({
        color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0,
        depthTest: false, depthWrite: false, toneMapped: false, fog: false,
      }),
    );
    shade.name = 'VR teleport blink';
    shade.renderOrder = vignette.renderOrder + 1;
    shade.frustumCulled = false;
    anchor.visible = preview.visible = shade.visible = false;
    scene.add(anchor, preview);
    camera.add(shade);
    let lastLang: Lang | undefined;
    return {
      anchor, preview, shade,
      draw(lang: Lang) {
        if (lang === lastLang) return;
        lastLang = lang;
        ctx.clearRect(0, 0, WRIST_W, WRIST_H);
        ctx.direction = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
        ctx.fillStyle = 'rgba(18, 16, 14, 0.85)';
        ctx.strokeStyle = 'rgba(218, 185, 114, 0.72)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(6, 6, WRIST_W - 12, WRIST_H - 12, (WRIST_H - 12) / 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f6eedb';
        ctx.font = 'bold 36px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(baseLang(lang) === 'he' ? 'תפריט' : 'Menu', WRIST_W / 2, WRIST_H / 2);
        texture.needsUpdate = true;
      },
      dispose() {
        scene.remove(anchor, preview);
        shade.removeFromParent();
        anchor.geometry.dispose();
        anchor.material.dispose();
        texture.dispose();
        shade.geometry.dispose();
        shade.material.dispose();
      },
    };
  }
  let gazeControls: ReturnType<typeof createGazeControls> | null = null;

  scene.add(rig, arc, ring, panelMesh);

  let rectList: HitRect[] = [];
  let wristHovered = false;
  let lastWristBadgeKey = '';

  const currentSnapshot = (): VRStateSnapshot => host?.getState() ?? DEFAULT_SNAPSHOT;

  function saveComfortSettings(): void {
    try {
      window.localStorage.setItem(COMFORT_STORAGE_KEY, JSON.stringify(comfort));
    } catch {
      // Apply settings for this session when storage is unavailable.
    }
    dirty = true;
  }

  function drawWristBadge(): void {
    const { lang, playthrough, story, guidedTour } = currentSnapshot();
    const actKey = playthrough ? 'pt' : story ? 'st' : guidedTour ? 'gt' : 'menu';
    const key = `${lang}|${wristHovered}|${menuOpen}|${panelView}|${actKey}`;
    if (lastWristBadgeKey === key) return;
    lastWristBadgeKey = key;

    wristCtx.clearRect(0, 0, WRIST_W, WRIST_H);
    wristCtx.direction = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    wristCtx.fillStyle = wristHovered ? 'rgba(42, 34, 22, 0.96)' : 'rgba(18, 16, 14, 0.9)';
    wristCtx.strokeStyle = wristHovered || menuOpen ? '#ffd166' : 'rgba(218, 185, 114, 0.72)';
    wristCtx.lineWidth = wristHovered ? 5 : 3;
    wristCtx.beginPath();
    wristCtx.roundRect(6, 6, WRIST_W - 12, WRIST_H - 12, 22);
    wristCtx.fill();
    wristCtx.stroke();

    wristCtx.fillStyle = '#f6eedb';
    wristCtx.font = 'bold 32px system-ui, sans-serif';
    wristCtx.textAlign = 'center';
    wristCtx.textBaseline = 'middle';
    const label = menuOpen
      ? (baseLang(lang) === 'he' ? 'הסתר תפריט' : 'Hide Panel')
      : playthrough
        ? (baseLang(lang) === 'he' ? 'חלון מסע' : 'Journey HUD')
        : story
          ? (baseLang(lang) === 'he' ? 'חלון סיפור' : 'Story HUD')
          : guidedTour
            ? (baseLang(lang) === 'he' ? 'חלון סיור' : 'Tour HUD')
            : (baseLang(lang) === 'he' ? 'תפריט ראשי' : 'VR Menu');
    wristCtx.fillText(label, WRIST_W / 2, WRIST_H / 2 + 2);
    wristTex.needsUpdate = true;
  }

  function floor(x: number, z: number, y: number): number | null {
    const result = getFloorHeight ? getFloorHeight(x, z, y) : y;
    return result !== null && Number.isFinite(result) ? result : null;
  }

  function readHead(): void {
    const view = xr.getCamera();
    const eyes = view.cameras;
    if (eyes.length >= 2) head.addVectors(eyes[0]!.position, eyes[1]!.position).multiplyScalar(0.5);
    else head.copy(view.position);
    head.y += trackingRig.position.y;
    head.applyQuaternion(rig.quaternion).add(rig.position);
    gaze.set(0, 0, -1).applyQuaternion(view.quaternion).applyQuaternion(rig.quaternion).normalize();
    forward.set(gaze.x, 0, gaze.z);
    if (forward.lengthSq() > 1e-6) forward.normalize();
    else forward.set(0, 0, -1).applyQuaternion(rig.quaternion);
    rightVec.set(forward.z, 0, -forward.x);
  }

  function teleportTo(x: number, floorY: number, z: number, yawRadians?: number, mode?: VRMovementMode): void {
    if (disposed || !Number.isFinite(x) || !Number.isFinite(floorY) || !Number.isFinite(z)) return;
    if (mode) movementMode = mode;
    cooldown = 0;
    snapReady = true;
    if (yawRadians !== undefined && Number.isFinite(yawRadians)) rig.rotation.y = yawRadians;
    rig.position.set(x, floorY, z);
    if (presenting) {
      readHead();
      rig.position.x += x - head.x;
      rig.position.z += z - head.z;
    } else {
      spawnSet = true;
    }
    rig.updateMatrixWorld(true);
    dirty = true;
  }

  function reground(x: number, floorY: number, z: number, mode?: VRMovementMode): void {
    if (disposed || !Number.isFinite(x) || !Number.isFinite(floorY) || !Number.isFinite(z)) return;
    teleportTo(x, floorY, z, undefined, mode);
  }

  function getHeadPose(outPos: THREE.Vector3): number {
    if (presenting) {
      readHead();
      outPos.copy(head);
      return Math.atan2(-forward.x, -forward.z);
    }
    camera.getWorldPosition(outPos);
    camera.getWorldDirection(forward);
    return Math.atan2(-forward.x, -forward.z);
  }

  function placePanelInFront(): void {
    if (!presenting) return;
    readHead();
    panelMesh.position.set(
      head.x + forward.x * 1.55,
      head.y - 0.06,
      head.z + forward.z * 1.55,
    );
    panelMesh.lookAt(head.x, panelMesh.position.y, head.z);
    panelMesh.updateMatrixWorld(true);
  }

  function turnInPlace(radians: number): void {
    readHead();
    teleportTo(head.x, rig.position.y, head.z, rig.rotation.y + radians);
  }

  function updateGazeAnchor(): void {
    if (!gazeControls) return;
    const { anchor } = gazeControls;
    anchor.visible = presenting && controllerless && !panelMesh.visible;
    if (!anchor.visible) return;
    readHead();
    anchor.position.copy(head).addScaledVector(forward, 1.1);
    anchor.position.y -= 1.1 * Math.tan(THREE.MathUtils.degToRad(28));
    anchor.lookAt(head);
    gazeControls.draw(currentSnapshot().lang);
  }

  function defaultOpenView(): VRPanelView {
    const snap = currentSnapshot();
    if (snap.playthrough) return 'playthrough';
    if (snap.story) return 'story';
    if (snap.guidedTour) return 'tour';
    return 'menu';
  }

  function openPanel(view: 'menu' | 'activity' = 'activity'): void {
    sourceCard = null;
    panelView = view === 'menu' ? 'menu' : defaultOpenView();
    if (presenting) placePanelInFront();
    menuOpen = true;
    panelMesh.visible = presenting;
    updateGazeAnchor();
    dirty = true;
    drawWristBadge();
  }

  function toggleMenu(forceOpen?: boolean): void {
    const next = forceOpen ?? !menuOpen;
    if (next) {
      panelView = sourceCard ? 'source' : defaultOpenView();
      if (!menuOpen) placePanelInFront();
    } else if (forceOpen === false) {
      sourceCard = null;
    }
    menuOpen = next;
    panelMesh.visible = presenting && (menuOpen || sourceCard !== null);
    updateGazeAnchor();
    dirty = true;
    drawWristBadge();
  }

  function setMovementMode(next: VRMovementMode): void {
    if (movementMode === next) return;
    if (movementMode === 'fly' && next !== 'fly' && presenting) {
      readHead();
      const landed = floor(head.x, head.z, rig.position.y);
      if (landed !== null) teleportTo(head.x, landed, head.z);
    }
    movementMode = next;
    dirty = true;
  }

  function applyElevation(height: 'ground' | 'courtyard' | 'overview'): void {
    readHead();
    if (height === 'ground') {
      setMovementMode('walk');
      const landed = floor(head.x, head.z, rig.position.y);
      teleportTo(head.x, landed ?? 0, head.z);
    } else {
      setMovementMode('fly');
      const y = height === 'courtyard' ? 18 : 68;
      teleportTo(head.x, y - EYE_HEIGHT, head.z);
    }
    placePanelInFront();
  }

  function jumpToViewpoint(spec: ViewpointSpec): void {
    if (spec.era && host && currentSnapshot().era !== spec.era) host.setEra(spec.era);
    if (spec.matmoniyos && host) host.setMatmoniyos(true);
    // The chamber coordinates are in Temple amos. The other presets are fixed world views in metres.
    let { pos, target } = spec;
    if (spec.id === 'gazis') {
      const { amahStandard, sheniChambersOrder } = currentSnapshot().shittah;
      const scale = AMAH_STANDARDS[amahStandard].meters / BASE_AMAH_METERS;
      if (sheniChambersOrder === 'rambam') {
        pos = [18, 20.5, -67.5];
        target = [9, 17.8, -67.5];
      }
      pos = templeAmosToWorldMeters(...pos, scale);
      target = templeAmosToWorldMeters(...target, scale);
    }
    const yaw = yawFacing(pos[0], pos[2], target[0], target[2]);
    lastViewId = spec.id;
    movementMode = spec.fly ? 'fly' : 'walk';
    let targetY = pos[1];
    if (!spec.fly) {
      targetY = floor(pos[0], pos[2], pos[1]) ?? pos[1];
    } else {
      targetY = pos[1] - EYE_HEIGHT;
    }
    teleportTo(pos[0], targetY, pos[2], yaw);
    placePanelInFront();
    dirty = true;
  }

  function drawPanel(): void {
    const state = currentSnapshot();
    const isHe = baseLang(state.lang) === 'he';
    panelCtx.direction = isHe ? 'rtl' : 'ltr';
    const ctx = panelCtx;
    rectList = [];

    ctx.clearRect(0, 0, PANEL_W, PANEL_H);
    // Rich dark translucent backing frame
    ctx.fillStyle = 'rgba(16, 14, 12, 0.94)';
    ctx.strokeStyle = 'rgba(218, 185, 114, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, PANEL_W - 12, PANEL_H - 12, 22);
    ctx.fill();
    ctx.stroke();

    const addButton = (r: HitRect): void => {
      rectList.push(r);
      const hovered = !r.disabled && hoveredButtonId === r.id;
      let bg = 'rgba(42, 38, 32, 0.9)';
      let stroke = 'rgba(195, 175, 130, 0.35)';
      if (r.disabled) {
        bg = 'rgba(30, 28, 25, 0.65)';
        stroke = 'rgba(140, 128, 105, 0.22)';
      } else if (r.active) {
        bg = r.accent === 'green' ? 'rgba(34, 84, 52, 0.94)' : 'rgba(148, 108, 38, 0.92)';
        stroke = '#ffd166';
      } else if (r.accent === 'gold') {
        bg = 'rgba(116, 86, 30, 0.92)';
        stroke = '#e5bc5b';
      } else if (r.accent === 'green') {
        bg = 'rgba(30, 72, 46, 0.92)';
        stroke = '#7ed39c';
      }
      if (!r.disabled && r.accent === 'red') {
        bg = hovered ? 'rgba(155, 42, 42, 0.96)' : 'rgba(105, 28, 28, 0.9)';
        stroke = '#f29898';
      } else if (hovered) {
        bg = r.active ? 'rgba(178, 132, 48, 0.98)' : 'rgba(72, 64, 50, 0.96)';
        stroke = '#ffe699';
      }
      ctx.fillStyle = bg;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = hovered ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 11);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = r.disabled ? '#7c7465' : (r.active || hovered ? '#ffffff' : '#ece4d2');
      ctx.font = r.h >= 54 ? 'bold 20px system-ui, sans-serif' : 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.label, r.x + r.w / 2, r.y + r.h / 2 + 1, r.w - 16);
    };

    const drawHeaderTitle = (text: string, maxRightX = PANEL_W - 260): void => {
      ctx.fillStyle = '#f5d98e';
      ctx.font = 'bold 25px system-ui, sans-serif';
      ctx.textAlign = isHe ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      const maxW = Math.max(200, maxRightX - 28);
      ctx.fillText(text, isHe ? maxRightX : 28, 44, maxW);
    };

    // 1. Source inspector card tapped directly in 3D world
    if (sourceCard) {
      drawHeaderTitle(isHe ? sourceCard.hebrew : sourceCard.title, PANEL_W - 140);
      addButton({
        id: 'card_back',
        x: 28,
        y: 112,
        w: 170,
        h: 46,
        label: isHe ? 'חזרה לתפריט' : 'Back to Menu',
        onClick: () => {
          sourceCard = null;
          panelView = 'menu';
          menuOpen = true;
          dirty = true;
        },
      });
      addButton({
        id: 'card_close',
        x: PANEL_W - 126,
        y: 22,
        w: 98,
        h: 44,
        label: isHe ? 'סגור' : 'Close',
        accent: 'red',
        onClick: () => {
          sourceCard = null;
          toggleMenu(false);
        },
      });

      ctx.textAlign = isHe ? 'right' : 'left';
      const tx = isHe ? PANEL_W - 34 : 34;
      let curY = 186;
      if (sourceCard.dimension) {
        ctx.fillStyle = '#a8d6e8';
        ctx.font = 'bold 21px system-ui, sans-serif';
        curY = wrapText(ctx, sourceCard.dimension, tx, curY, PANEL_W - 68, 28, 2) + 8;
      }
      ctx.fillStyle = '#f2ecdc';
      ctx.font = '22px system-ui, sans-serif';
      curY = wrapText(ctx, sourceCard.summary, tx, curY, PANEL_W - 68, 30, 6) + 16;

      for (const cite of sourceCard.citations.slice(0, 3)) {
        if (curY > PANEL_H - 50) break;
        ctx.fillStyle = '#f5d98e';
        ctx.font = 'bold 19px system-ui, sans-serif';
        curY = wrapText(ctx, `${cite.work} ${cite.ref}`, tx, curY, PANEL_W - 68, 25, 1) + 2;
        ctx.fillStyle = '#cfc5b2';
        ctx.font = '18px system-ui, sans-serif';
        curY = wrapText(ctx, cite.note, tx, curY, PANEL_W - 68, 24, 2) + 10;
      }
      panelTex.needsUpdate = true;
      dirty = false;
      return;
    }

    // 2. Active Interactive Playthrough HUD inside VR
    if (panelView === 'playthrough' && state.playthrough) {
      const pt = state.playthrough;
      drawHeaderTitle(`${pt.roleBadge} · ${pt.title}`, PANEL_W - 360);
      addButton({
        id: 'pt_to_menu',
        x: PANEL_W - 344,
        y: 22,
        w: 102,
        h: 44,
        label: isHe ? 'לתפריט' : 'Menu',
        onClick: () => {
          panelView = 'menu';
          dirty = true;
        },
      });
      addButton({
        id: 'hdr_recenter',
        x: PANEL_W - 232,
        y: 22,
        w: 102,
        h: 44,
        label: isHe ? 'מרכז' : 'Center',
        onClick: () => placePanelInFront(),
      });
      addButton({
        id: 'hdr_close',
        x: PANEL_W - 120,
        y: 22,
        w: 92,
        h: 44,
        label: isHe ? 'הסתר' : 'Hide',
        accent: 'red',
        onClick: () => toggleMenu(false),
      });

      // Era pills + Step / distance indicator
      let ex = 28;
      for (const eOpt of pt.availableEras) {
        addButton({
          id: `pt_era_${eOpt.id}`,
          x: ex,
          y: 78,
          w: Math.min(180, Math.floor(620 / Math.max(1, pt.availableEras.length)) - 8),
          h: 40,
          active: pt.era === eOpt.id,
          label: eOpt.label,
          onClick: () => host?.runPlaythroughAction(`era:${eOpt.id}`),
        });
        ex += Math.min(180, Math.floor(620 / Math.max(1, pt.availableEras.length)) - 8) + 8;
      }
      ctx.fillStyle = '#a8d6e8';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${pt.stepLabel} · ${pt.distText}`, PANEL_W - 28, 98);

      const tx = isHe ? PANEL_W - 32 : 32;
      ctx.textAlign = isHe ? 'right' : 'left';
      ctx.textBaseline = 'top';
      let curY = 136;
      ctx.fillStyle = '#f5d98e';
      ctx.font = 'bold 23px system-ui, sans-serif';
      curY = wrapText(ctx, pt.heading, tx, curY, PANEL_W - 64, 28, 2) + 6;
      ctx.fillStyle = '#f2ecdc';
      ctx.font = '19px system-ui, sans-serif';
      curY = wrapText(ctx, pt.body, tx, curY, PANEL_W - 64, 25, 3) + 6;
      if (pt.extraNote) {
        ctx.fillStyle = '#a8d6e8';
        ctx.font = '18px system-ui, sans-serif';
        curY = wrapText(ctx, pt.extraNote, tx, curY, PANEL_W - 64, 24, 2) + 6;
      }
      if (pt.feedback) {
        ctx.fillStyle = pt.feedback.ok ? '#8ee2a8' : '#f5b878';
        ctx.font = 'bold 18px system-ui, sans-serif';
        curY = wrapText(
          ctx,
          pt.feedback.citation ? `${pt.feedback.text} (${pt.feedback.citation})` : pt.feedback.text,
          tx,
          curY,
          PANEL_W - 64,
          23,
          3,
        ) + 6;
      }

      // Dynamic button grid for choices, 4 mini-games, conversations & gestures
      const list = pt.buttons.slice(0, 12);
      const gridTop = Math.max(curY + 8, 344);
      const cols = list.length > 8 ? 3 : list.length <= 2 ? 1 : 2;
      const rows = Math.max(1, Math.ceil(list.length / cols));
      const availH = Math.max(120, PANEL_H - 54 - gridTop);
      const gapX = 12;
      const gapY = 8;
      const btnW = (PANEL_W - 56 - gapX * (cols - 1)) / cols;
      const btnH = Math.min(60, Math.max(40, Math.floor((availH - gapY * (rows - 1)) / rows)));
      list.forEach((btn, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        addButton({
          id: `pt_btn_${idx}`,
          x: 28 + col * (btnW + gapX),
          y: gridTop + row * (btnH + gapY),
          w: btnW,
          h: btnH,
          active: btn.active,
          accent: btn.accent,
          disabled: btn.disabled,
          label: btn.label,
          onClick: () => host?.runPlaythroughAction(btn.action),
        });
      });

      panelTex.needsUpdate = true;
      dirty = false;
      return;
    }

    // 3. Active Live 3D Story Theater HUD inside VR
    if (panelView === 'story' && state.story) {
      const st = state.story;
      drawHeaderTitle(st.storyTitle, PANEL_W - 360);
      addButton({
        id: 'st_to_menu',
        x: PANEL_W - 344,
        y: 22,
        w: 102,
        h: 44,
        label: isHe ? 'לתפריט' : 'Menu',
        onClick: () => {
          panelView = 'menu';
          dirty = true;
        },
      });
      addButton({
        id: 'hdr_recenter',
        x: PANEL_W - 232,
        y: 22,
        w: 102,
        h: 44,
        label: isHe ? 'מרכז' : 'Center',
        onClick: () => placePanelInFront(),
      });
      addButton({
        id: 'hdr_close',
        x: PANEL_W - 120,
        y: 22,
        w: 92,
        h: 44,
        label: isHe ? 'הסתר' : 'Hide',
        accent: 'red',
        onClick: () => toggleMenu(false),
      });

      // Scene progress bar
      ctx.fillStyle = '#a8d6e8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = isHe ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.sceneCountLabel, isHe ? PANEL_W - 28 : 28, 92);

      const barX = isHe ? 28 : 190;
      const barW = PANEL_W - 28 - 190;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(barX, 86, barW, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#f2c75c';
      ctx.beginPath();
      ctx.roundRect(barX, 86, Math.max(12, barW * st.progress), 12, 6);
      ctx.fill();

      const tx = isHe ? PANEL_W - 34 : 34;
      ctx.textAlign = isHe ? 'right' : 'left';
      ctx.textBaseline = 'top';
      let curY = 132;
      ctx.fillStyle = '#f5d98e';
      ctx.font = 'bold 26px system-ui, sans-serif';
      curY = wrapText(ctx, st.sceneTitle, tx, curY, PANEL_W - 68, 34, 2) + 14;
      ctx.fillStyle = '#f2ecdc';
      ctx.font = '23px system-ui, sans-serif';
      curY = wrapText(ctx, st.narration, tx, curY, PANEL_W - 68, 32, 7) + 18;
      ctx.fillStyle = '#a8d6e8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      wrapText(ctx, st.citation, tx, curY, PANEL_W - 68, 28, 2);

      const sw = (PANEL_W - 56 - 40) / 5;
      const storyBtns: readonly { id: string; label: string; action: 'prev' | 'toggle_play' | 'toggle_sound' | 'next' | 'close'; active?: boolean; accent?: 'gold' | 'green' | 'red'; disabled?: boolean }[] = [
        { id: 'st_prev', label: isHe ? 'סצנה קודמת' : 'Prev Scene', action: 'prev', disabled: st.sceneIdx <= 0 },
        { id: 'st_play', label: st.playing ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'נגן' : 'Play'), action: 'toggle_play', active: st.playing, accent: 'green' },
        { id: 'st_sound', label: st.soundOn ? (isHe ? 'צליל: פועל' : 'Sound: ON') : (isHe ? 'מושתק' : 'Muted'), action: 'toggle_sound', active: st.soundOn },
        { id: 'st_next', label: isHe ? 'סצנה הבאה' : 'Next Scene', action: 'next', disabled: st.sceneIdx >= st.totalScenes - 1 },
        { id: 'st_exit', label: isHe ? 'סיום סיפור' : 'Exit Story', action: 'close', accent: 'red' },
      ];
      storyBtns.forEach((b, idx) => {
        addButton({
          id: b.id,
          x: 28 + idx * (sw + 10),
          y: 590,
          w: sw,
          h: 62,
          active: b.active,
          accent: b.accent,
          disabled: b.disabled,
          label: b.label,
          onClick: () => host?.runStoryAction(b.action),
        });
      });

      panelTex.needsUpdate = true;
      dirty = false;
      return;
    }

    // 4. Active Guided Tour HUD inside VR
    if (panelView === 'tour' && state.guidedTour) {
      const gt = state.guidedTour;
      drawHeaderTitle(gt.tourTitle, PANEL_W - 360);
      addButton({
        id: 'gt_to_menu',
        x: PANEL_W - 344,
        y: 22,
        w: 102,
        h: 44,
        label: isHe ? 'לתפריט' : 'Menu',
        onClick: () => {
          panelView = 'menu';
          dirty = true;
        },
      });
      addButton({
        id: 'hdr_recenter',
        x: PANEL_W - 232,
        y: 22,
        w: 102,
        h: 44,
        label: isHe ? 'מרכז' : 'Center',
        onClick: () => placePanelInFront(),
      });
      addButton({
        id: 'hdr_close',
        x: PANEL_W - 120,
        y: 22,
        w: 92,
        h: 44,
        label: isHe ? 'הסתר' : 'Hide',
        accent: 'red',
        onClick: () => toggleMenu(false),
      });

      const countLabel = isHe
        ? `תחנה ${gt.stopIdx + 1}/${gt.totalStops}`
        : `Stop ${gt.stopIdx + 1}/${gt.totalStops}`;
      ctx.fillStyle = '#a8d6e8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = isHe ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(countLabel, isHe ? PANEL_W - 28 : 28, 92);

      const barX = isHe ? 28 : 190;
      const barW = PANEL_W - 28 - 190;
      const tourProg = gt.totalStops > 0 ? Math.min(1, (gt.stopIdx + 1) / gt.totalStops) : 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(barX, 86, barW, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#f2c75c';
      ctx.beginPath();
      ctx.roundRect(barX, 86, Math.max(12, barW * tourProg), 12, 6);
      ctx.fill();

      const tx = isHe ? PANEL_W - 34 : 34;
      ctx.textAlign = isHe ? 'right' : 'left';
      ctx.textBaseline = 'top';
      let curY = 132;
      ctx.fillStyle = '#f5d98e';
      ctx.font = 'bold 26px system-ui, sans-serif';
      curY = wrapText(ctx, gt.stopTitle, tx, curY, PANEL_W - 68, 34, 2) + 14;
      ctx.fillStyle = '#f2ecdc';
      ctx.font = '23px system-ui, sans-serif';
      curY = wrapText(ctx, gt.caption, tx, curY, PANEL_W - 68, 32, 7) + 18;
      ctx.fillStyle = '#a8d6e8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      wrapText(ctx, gt.citation, tx, curY, PANEL_W - 68, 28, 2);

      const sw = (PANEL_W - 56 - 40) / 5;
      const tourBtns: readonly { id: string; label: string; action: 'prev' | 'toggle_play' | 'toggle_sound' | 'next' | 'close'; active?: boolean; accent?: 'gold' | 'green' | 'red'; disabled?: boolean }[] = [
        { id: 'gt_prev', label: isHe ? 'תחנה קודמת' : 'Prev Stop', action: 'prev', disabled: gt.stopIdx <= 0 },
        { id: 'gt_play', label: gt.playing ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'נגן' : 'Play'), action: 'toggle_play', active: gt.playing, accent: 'green' },
        { id: 'gt_sound', label: gt.readAloud ? (isHe ? 'הקראה: פועל' : 'Voice: ON') : (isHe ? 'מושתק' : 'Muted'), action: 'toggle_sound', active: gt.readAloud },
        { id: 'gt_next', label: isHe ? 'תחנה הבאה' : 'Next Stop', action: 'next', disabled: gt.stopIdx >= gt.totalStops - 1 },
        { id: 'gt_exit', label: isHe ? 'סיום סיור' : 'Exit Tour', action: 'close', accent: 'red' },
      ];
      tourBtns.forEach((b, idx) => {
        addButton({
          id: b.id,
          x: 28 + idx * (sw + 10),
          y: 590,
          w: sw,
          h: 62,
          active: b.active,
          accent: b.accent,
          disabled: b.disabled,
          label: b.label,
          onClick: () => host?.runGuidedTourAction?.(b.action),
        });
      });

      panelTex.needsUpdate = true;
      dirty = false;
      return;
    }

    // Main Command Menu (if panelView stayed 'playthrough'/'story'/'tour' after closing, normalize to 'menu')
    panelView = 'menu';
    drawHeaderTitle(isHe ? 'מציאות מדומה · פקדי המקדש' : 'Beis HaMikdash · Command Menu');
    addButton({
      id: 'hdr_recenter',
      x: PANEL_W - 244,
      y: 22,
      w: 112,
      h: 44,
      label: isHe ? 'מרכז' : 'Center',
      onClick: () => placePanelInFront(),
    });
    addButton({
      id: 'hdr_close',
      x: PANEL_W - 122,
      y: 22,
      w: 94,
      h: 44,
      label: isHe ? 'סגור' : 'Close',
      accent: 'red',
      onClick: () => toggleMenu(false),
    });

    const tabs: readonly { readonly id: VRTabId; readonly en: string; readonly he: string }[] = [
      { id: 'move', en: 'Move & Views', he: 'תנועה ותצוגות' },
      { id: 'eras', en: 'Eras & Mount', he: 'תקופות והר' },
      { id: 'shittos', en: 'Shittos', he: 'שיטות הפוסקים' },
      { id: 'play', en: 'Play & Stories', he: 'חוויות וסיפורים' },
      { id: 'options', en: 'Avodah & Opts', he: 'עבודה והגדרות' },
    ];
    const tabW = (PANEL_W - 56 - 32) / 5;
    tabs.forEach((tab, idx) => {
      addButton({
        id: `tab_${tab.id}`,
        x: 28 + idx * (tabW + 8),
        y: 80,
        w: tabW,
        h: 48,
        active: activeTab === tab.id,
        label: isHe ? tab.he : tab.en,
        onClick: () => {
          activeTab = tab.id;
          dirty = true;
        },
      });
    });

    const drawSectionLabel = (text: string, x: number, y: number): void => {
      ctx.fillStyle = '#c8beaa';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = isHe ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, isHe ? PANEL_W - x : x, y);
    };

    const drawPager = (idPrefix: string, page: number, pageCount: number, onPage: (next: number) => void): void => {
      if (pageCount <= 1) return;
      addButton({
        id: `${idPrefix}_prev`,
        x: 28,
        y: 650,
        w: 172,
        h: 44,
        disabled: page === 0,
        label: isHe ? 'הקודם' : '< Prev',
        onClick: () => {
          onPage(Math.max(0, page - 1));
          dirty = true;
        },
      });
      addButton({
        id: `${idPrefix}_next`,
        x: PANEL_W - 200,
        y: 650,
        w: 172,
        h: 44,
        disabled: page === pageCount - 1,
        label: isHe ? 'הבא' : 'Next >',
        onClick: () => {
          onPage(Math.min(pageCount - 1, page + 1));
          dirty = true;
        },
      });
      ctx.save();
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#c8beaa';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(`${page + 1} / ${pageCount}`, PANEL_W / 2, 672);
      ctx.restore();
    };

    if (activeTab === 'move') {
      if (controllerless) {
        drawSectionLabel(isHe ? 'פנייה במקום:' : 'Turn in place:', 28, 158);
        ctx.save();
        ctx.direction = 'ltr';
        ([['left', '↺ 30°', SNAP], ['right', '↻ 30°', -SNAP]] as const).forEach(([id, label, angle], i) => {
          addButton({
            id: `gaze_turn_${id}`,
            x: 28 + i * 212,
            y: 180,
            w: 200,
            h: 48,
            label,
            onClick: () => {
              turnInPlace(angle);
              placePanelInFront();
            },
          });
        });
        ctx.restore();
      } else {
        drawSectionLabel(isHe ? 'סגנון תנועה (יד שמאל):' : 'Locomotion (Left Stick · Grip=Sprint · R-Stick=Fly):', 28, 158);
        const locBtns: readonly { readonly id: VRMovementMode; readonly en: string; readonly he: string }[] = [
          { id: 'walk', en: 'Walk (1.8 m/s)', he: 'הליכה (1.8 מ׳/שנ׳)' },
          { id: 'run', en: 'Run (6.5 m/s)', he: 'ריצה (6.5 מ׳/שנ׳)' },
          { id: 'fly', en: 'Aerial Fly (3D)', he: 'מעוף חופשי (תלת־ממד)' },
        ];
        const bw = 200;
        locBtns.forEach((b, i) => {
          addButton({
            id: `loc_${b.id}`,
            x: 28 + i * (bw + 12),
            y: 180,
            w: bw,
            h: 48,
            active: movementMode === b.id,
            accent: 'green',
            label: isHe ? b.he : b.en,
            onClick: () => setMovementMode(b.id),
          });
        });

        const turnBtns: readonly { readonly id: VRTurnMode; readonly en: string; readonly he: string }[] = [
          { id: 'snap', en: 'Snap Turn', he: 'פנייה בקפיצות' },
          { id: 'smooth', en: 'Smooth Turn', he: 'פנייה חלקה' },
        ];
        turnBtns.forEach((b, i) => {
          addButton({
            id: `turn_${b.id}`,
            x: 682 + i * 162,
            y: 180,
            w: 152,
            h: 48,
            active: turnMode === b.id,
            label: isHe ? b.he : b.en,
            onClick: () => {
              turnMode = b.id;
              dirty = true;
            },
          });
        });
      }

      drawSectionLabel(isHe ? 'החלף גובה צפייה:' : 'Switch Elevation:', 28, 258);
      const elevs: readonly { readonly id: 'ground' | 'courtyard' | 'overview'; readonly en: string; readonly he: string }[] = [
        { id: 'ground', en: 'Eye Level (Ground)', he: 'גובה אדם (קרקע)' },
        { id: 'courtyard', en: 'Upper Terrace (+18 m)', he: 'תצפית בינונית (+18 מ׳)' },
        { id: 'overview', en: 'High Aerial (+68 m)', he: 'מעוף גבוה (+68 מ׳)' },
      ];
      const ew = (PANEL_W - 56 - 24) / 3;
      elevs.forEach((e, i) => {
        addButton({
          id: `elev_${e.id}`,
          x: 28 + i * (ew + 12),
          y: 280,
          w: ew,
          h: 46,
          active: (e.id === 'ground' && movementMode !== 'fly') || (e.id !== 'ground' && movementMode === 'fly'),
          label: isHe ? e.he : e.en,
          onClick: () => applyElevation(e.id),
        });
      });

      drawSectionLabel(isHe ? 'קפיצה ישירה לתצוגה / מקום:' : 'Switch Viewpoint (3×3):', 28, 356);
      const vw = (PANEL_W - 56 - 24) / 3;
      VR_VIEWPOINTS.forEach((vp, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        addButton({
          id: `vp_${vp.id}`,
          x: 28 + col * (vw + 12),
          y: 380 + row * 72,
          w: vw,
          h: 60,
          active: lastViewId === vp.id,
          label: isHe ? vp.he : vp.en,
          onClick: () => jumpToViewpoint(vp),
        });
      });

      const heightX = 342;
      const heightW = 210;
      const heightGap = 12;
      ctx.fillStyle = '#c8beaa';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isHe ? 'גובה' : 'Height', heightX + (3 * heightW + 2 * heightGap) / 2, 612);

      addButton({
        id: 'comfort_vignette',
        x: 28,
        y: 634,
        w: 290,
        h: 48,
        active: comfort.comfortVignette,
        label: isHe
          ? `הצללה היקפית: ${comfort.comfortVignette ? 'פעילה' : 'כבויה'}`
          : `Comfort Vignette: ${comfort.comfortVignette ? 'On' : 'Off'}`,
        onClick: () => {
          comfort.comfortVignette = !comfort.comfortVignette;
          saveComfortSettings();
        },
      });
      HEIGHT_MODES.forEach((mode, i) => {
        addButton({
          id: `height_${mode.id}`,
          x: heightX + i * (heightW + heightGap),
          y: 634,
          w: heightW,
          h: 48,
          active: comfort.heightMode === mode.id,
          label: mode[baseLang(state.lang)],
          onClick: () => {
            comfort.heightMode = mode.id;
            saveComfortSettings();
          },
        });
      });
    } else if (activeTab === 'eras') {
      drawSectionLabel(isHe ? 'שבע תקופות המקדש:' : 'Seven Sacred Sanctuaries:', 28, 158);
      const ew = (PANEL_W - 56 - 14) / 2;
      TEMPLE_ERAS.forEach((eraSpec, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        addButton({
          id: `era_${eraSpec.id}`,
          x: 28 + col * (ew + 14),
          y: 182 + row * 68,
          w: ew,
          h: 56,
          active: state.era === eraSpec.id,
          label: isHe ? eraSpec.he.name : eraSpec.en.name,
          onClick: () => {
            host?.setEra(eraSpec.id);
            dirty = true;
          },
        });
      });

      drawSectionLabel(isHe ? 'הר הבית כיום ושכבות:' : 'Present-Day Mount & Platform:', 28, 412);
      const todayModes: readonly { readonly id: PresentDayMode; readonly en: string; readonly he: string }[] = [
        { id: 'off', en: 'Today: Off', he: 'כיום: כבוי' },
        { id: 'overlay', en: 'Today Overlay', he: 'שכבת ימינו' },
        { id: 'present_only', en: 'Present Only', he: 'מצב קיים בלבד' },
      ];
      const tw = (PANEL_W - 56 - 30) / 4;
      todayModes.forEach((tm, idx) => {
        addButton({
          id: `today_${tm.id}`,
          x: 28 + idx * (tw + 10),
          y: 436,
          w: tw,
          h: 54,
          active: state.today === tm.id,
          label: isHe ? tm.he : tm.en,
          onClick: () => {
            host?.setPresentDay(tm.id);
            dirty = true;
          },
        });
      });
      const pct = Math.round(state.todayOpacity * 100);
      addButton({
        id: 'today_opacity',
        x: 28 + 3 * (tw + 10),
        y: 436,
        w: tw,
        h: 54,
        active: state.today !== 'off',
        label: isHe ? `שקיפות ימינו: ${pct}%` : `Opacity: ${pct}%`,
        onClick: () => {
          const next = state.todayOpacity < 0.55 ? 0.72 : state.todayOpacity < 0.85 ? 1.0 : 0.4;
          host?.setTodayOpacity(next);
          if (state.today === 'off') host?.setPresentDay('overlay');
          dirty = true;
        },
      });

      addButton({
        id: 'existing_platform',
        x: 28,
        y: 512,
        w: 476,
        h: 58,
        active: state.existingPlatform,
        accent: 'green',
        label: isHe
          ? (state.existingPlatform ? 'הר הבית והעיר של היום: פועל' : 'הר הבית והעיר של היום: כבוי')
          : (state.existingPlatform ? 'Today’s Mount & City: ON' : 'Today’s Mount & City: OFF'),
        onClick: () => {
          host?.setExistingPlatform(!state.existingPlatform);
          dirty = true;
        },
      });
      addButton({
        id: 'go_live',
        x: 520,
        y: 512,
        w: 476,
        h: 58,
        active: state.live,
        accent: 'green',
        label: isHe ? 'שידור חי לפי השעה במקדש' : 'Live Temple Hour',
        onClick: () => {
          host?.goLive();
          dirty = true;
        },
      });
    } else if (activeTab === 'shittos') {
      const count = SHITTAH_CONTROLS.length;
      const sw = (PANEL_W - 56 - 24) / 3;
      addButton({
        id: 'sh_sub_presets',
        x: 28,
        y: 148,
        w: sw,
        h: 44,
        active: shittahSubTab === 'presets',
        label: isHe ? `מתכונות הפוסקים (${SHITTAH_PRESETS.length})` : `Commentary Presets (${SHITTAH_PRESETS.length})`,
        onClick: () => {
          shittahSubTab = 'presets';
          dirty = true;
        },
      });
      addButton({
        id: 'sh_sub_all',
        x: 28 + sw + 12,
        y: 148,
        w: sw,
        h: 44,
        active: shittahSubTab === 'all',
        label: isHe ? `כל המחלוקות (${count})` : `All ${count} Disputes`,
        onClick: () => {
          shittahSubTab = 'all';
          dirty = true;
        },
      });
      addButton({
        id: 'shittah_reset',
        x: 28 + 2 * (sw + 12),
        y: 148,
        w: sw,
        h: 44,
        accent: 'red',
        label: isHe ? 'שחזר ברירת מחדל' : 'Restore Defaults',
        onClick: () => {
          host?.setShittah(DEFAULT_SHITTAH);
          dirty = true;
        },
      });

      if (shittahSubTab === 'presets') {
        const pw = (PANEL_W - 56 - 14) / 2;
        const pageCount = Math.max(1, Math.ceil(SHITTAH_PRESETS.length / VR_PRESETS_PAGE_SIZE));
        shittahPages.presets = Math.max(0, Math.min(pageCount - 1, shittahPages.presets));
        const page = shittahPages.presets;
        const first = page * VR_PRESETS_PAGE_SIZE;
        const matchedPreset = SHITTAH_PRESETS.find((preset) =>
          SHITTAH_CONTROLS.every(({ key }) => state.shittah[key] === preset.options[key]),
        );
        SHITTAH_PRESETS.slice(first, first + VR_PRESETS_PAGE_SIZE).forEach((preset, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const matches = matchedPreset?.id === preset.id;
          addButton({
            id: `preset_${preset.id}`,
            x: 28 + col * (pw + 14),
            y: 210 + row * 66,
            w: pw,
            h: 54,
            active: matches,
            label: isHe ? preset.he.name : preset.en.name,
            onClick: () => {
              host?.setShittah(preset.options);
              dirty = true;
            },
          });
        });

        const summaryText = matchedPreset
          ? matchedPreset[baseLang(state.lang)].summary
          : (isHe ? `שילוב מותאם אישית של ${count} המחלוקות (נשמר אוטומטית בדפדפן).` : `Custom combination across all ${count} halachic disputes (saved automatically in browser).`);
        const tx = isHe ? PANEL_W - 34 : 34;
        ctx.textAlign = isHe ? 'right' : 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#d9cfbc';
        ctx.font = '19px system-ui, sans-serif';
        wrapText(ctx, summaryText, tx, 416, PANEL_W - 68, 27, 6);
        drawPager('sh_presets', page, pageCount, (next) => { shittahPages.presets = next; });
      } else {
        const cw = (PANEL_W - 56 - 14) / 2;
        const pageCount = Math.max(1, Math.ceil(count / VR_DISPUTES_PAGE_SIZE));
        shittahPages.all = Math.max(0, Math.min(pageCount - 1, shittahPages.all));
        const page = shittahPages.all;
        const first = page * VR_DISPUTES_PAGE_SIZE;
        SHITTAH_CONTROLS.slice(first, first + VR_DISPUTES_PAGE_SIZE).forEach((ctrl, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const val = state.shittah[ctrl.key];
          const index = ctrl.values.findIndex((value) => value === val);
          const nextVal = ctrl.values[(index + 1) % ctrl.values.length];
          const opt = shittahChoices(ctrl, state.lang)[index] ?? ctrl[baseLang(state.lang)].optionA;
          addButton({
            id: `ctrl_${ctrl.key}`,
            x: 28 + col * (cw + 14),
            y: 210 + row * 70,
            w: cw,
            h: 58,
            active: val !== DEFAULT_SHITTAH[ctrl.key],
            label: `${ctrl[baseLang(state.lang)].title}: ${opt.label}`,
            onClick: () => {
              host?.setShittah({ [ctrl.key]: nextVal });
              dirty = true;
            },
          });
        });
        drawPager('sh_all', page, pageCount, (next) => { shittahPages.all = next; });
      }
    } else if (activeTab === 'play') {
      const hasActive = Boolean(state.playthrough || state.story || state.guidedTour);
      const tabCount = hasActive ? 5 : 4;
      const pw = (PANEL_W - 56 - (tabCount - 1) * 10) / tabCount;
      const playTabs: readonly { id: VRPlaySubTab; en: string; he: string }[] = [
        { id: 'playthroughs', en: `Journeys (${PLAYTHROUGH_MENU.length})`, he: `מסלולים (${PLAYTHROUGH_MENU.length})` },
        { id: 'stories', en: `Stories (${STORY_MENU.length})`, he: `סיפורים (${STORY_MENU.length})` },
        { id: 'tours', en: `Tours (${GUIDED_TOURS.length})`, he: `סיורים (${GUIDED_TOURS.length})` },
        { id: 'awe', en: `Awe (${AWE_MOMENTS.length})`, he: `מראות (${AWE_MOMENTS.length})` },
      ];
      playTabs.forEach((pt, idx) => {
        addButton({
          id: `play_sub_${pt.id}`,
          x: 28 + idx * (pw + 10),
          y: 148,
          w: pw,
          h: 46,
          active: playSubTab === pt.id,
          label: isHe ? pt.he : pt.en,
          onClick: () => {
            playSubTab = pt.id;
            dirty = true;
          },
        });
      });
      if (hasActive) {
        addButton({
          id: 'play_open_active',
          x: 28 + 4 * (pw + 10),
          y: 148,
          w: pw,
          h: 46,
          active: true,
          accent: 'green',
          label: isHe ? 'פתח פעיל' : 'Active HUD',
          onClick: () => {
            panelView = defaultOpenView();
            dirty = true;
          },
        });
      }

      if (playSubTab === 'playthroughs') {
        const pageCount = Math.max(1, Math.ceil(PLAYTHROUGH_MENU.length / PLAY_PAGE_SIZE));
        playPages.playthroughs = Math.max(0, Math.min(pageCount - 1, playPages.playthroughs));
        const page = playPages.playthroughs;
        const first = page * PLAY_PAGE_SIZE;
        PLAYTHROUGH_MENU.slice(first, first + PLAY_PAGE_SIZE).forEach((item, idx) => {
          const isCur = state.playthrough?.id === item.id;
          addButton({
            id: `pt_start_${item.id}`,
            x: 28,
            y: 214 + idx * 70,
            w: PANEL_W - 56,
            h: 58,
            active: isCur,
            accent: isCur ? 'green' : undefined,
            label: `${item[baseLang(state.lang)].title} · ${item[baseLang(state.lang)].badge}`,
            onClick: () => {
              host?.startPlaythrough(item.id);
              panelView = 'playthrough';
              dirty = true;
            },
          });
        });
        drawPager('play_playthroughs', page, pageCount, (next) => { playPages.playthroughs = next; });
      } else {
        const pageTab = playSubTab;
        const itemCount = pageTab === 'stories' ? STORY_MENU.length : pageTab === 'tours' ? GUIDED_TOURS.length : AWE_MOMENTS.length;
        const pageCount = Math.max(1, Math.ceil(itemCount / PLAY_PAGE_SIZE));
        playPages[pageTab] = Math.max(0, Math.min(pageCount - 1, playPages[pageTab]));
        const page = playPages[pageTab];
        const first = page * PLAY_PAGE_SIZE;
        const last = first + PLAY_PAGE_SIZE;
        if (pageTab === 'stories') {
          STORY_MENU.slice(first, last).forEach((item, idx) => {
            const isCur = state.story?.id === item.id;
            addButton({
              id: `st_start_${item.id}`,
              x: 28,
              y: 214 + idx * 70,
              w: PANEL_W - 56,
              h: 58,
              active: isCur,
              accent: isCur ? 'green' : undefined,
              label: `${item[baseLang(state.lang)].title} · ${item[baseLang(state.lang)].badge}`,
              onClick: () => {
                host?.startStory(item.id, 0);
                panelView = 'story';
                dirty = true;
              },
            });
          });
        } else if (pageTab === 'tours') {
          GUIDED_TOURS.slice(first, last).forEach((item, idx) => {
            const isCur = state.guidedTour?.id === item.id;
            addButton({
              id: `gt_start_${item.id}`,
              x: 28,
              y: 214 + idx * 70,
              w: PANEL_W - 56,
              h: 58,
              active: isCur,
              accent: isCur ? 'green' : undefined,
              label: `${item.title[baseLang(state.lang)]} · ${isHe ? `${item.stops.length} תחנות` : `${item.stops.length} stops`}`,
              onClick: () => {
                host?.startGuidedTour?.(item.id);
                panelView = 'tour';
                dirty = true;
              },
            });
          });
        } else {
          const aw = (PANEL_W - 56 - 14) / 2;
          AWE_MOMENTS.slice(first, last).forEach((moment, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            addButton({
              id: `awe_${moment.id}`,
              x: 28 + col * (aw + 14),
              y: 214 + row * 94,
              w: aw,
              h: 80,
              label: `${moment[baseLang(state.lang)].title} · ${moment[baseLang(state.lang)].badge}`,
              onClick: () => {
                host?.playAweMoment(moment.id);
                toggleMenu(false);
              },
            });
          });
        }

        drawPager(`play_${pageTab}`, page, pageCount, (next) => { playPages[pageTab] = next; });
      }
    } else {
      drawSectionLabel(isHe ? 'שעות האור:' : 'Lighting & Time of Day:', 28, 158);
      const lw = (PANEL_W - 56 - 40) / 5;
      LIGHTING_LABELS.forEach((l, i) => {
        addButton({
          id: `light_${l.id}`,
          x: 28 + i * (lw + 10),
          y: 182,
          w: lw,
          h: 48,
          active: state.lighting === l.id,
          label: isHe ? l.he : l.en,
          onClick: () => {
            host?.setLighting(l.id);
            dirty = true;
          },
        });
      });

      drawSectionLabel(isHe ? 'סדרי העבודה והמועדים:' : 'Daily Avodah & Festivals:', 28, 256);
      const sw = (PANEL_W - 56 - 24) / 3;
      SEQUENCE_LABELS.forEach((seq, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        addButton({
          id: `seq_${seq.id}`,
          x: 28 + col * (sw + 12),
          y: 280 + row * 58,
          w: sw,
          h: 48,
          active: state.sequence?.id === seq.id,
          label: isHe ? seq.he : seq.en,
          onClick: () => {
            host?.startSequence(seq.id, 0, true);
            dirty = true;
          },
        });
      });

      const cw = (PANEL_W - 56 - 30) / 4;
      addButton({
        id: 'seq_prev',
        x: 28,
        y: 408,
        w: cw,
        h: 48,
        label: isHe ? 'שלב קודם' : 'Prev Stage',
        onClick: () => {
          host?.stepSequence(-1);
          dirty = true;
        },
      });
      addButton({
        id: 'seq_play',
        x: 28 + cw + 10,
        y: 408,
        w: cw,
        h: 48,
        active: Boolean(state.sequence?.playing),
        accent: 'green',
        label: state.sequence?.playing ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'נגן סדר' : 'Play'),
        onClick: () => {
          host?.playSequence(!state.sequence?.playing);
          dirty = true;
        },
      });
      addButton({
        id: 'seq_next',
        x: 28 + 2 * (cw + 10),
        y: 408,
        w: cw,
        h: 48,
        label: isHe ? 'שלב הבא' : 'Next Stage',
        onClick: () => {
          host?.stepSequence(1);
          dirty = true;
        },
      });
      addButton({
        id: 'seq_exit',
        x: 28 + 3 * (cw + 10),
        y: 408,
        w: cw,
        h: 48,
        label: isHe ? 'יציאה מסדר' : 'Exit Guide',
        onClick: () => {
          host?.exitSequence();
          dirty = true;
        },
      });

      drawSectionLabel(isHe ? 'הגדרות וכלים:' : 'Toggles & Session:', 28, 484);
      const ow = (PANEL_W - 56 - 24) / 3;
      addButton({
        id: 'opt_matmoniyos',
        x: 28,
        y: 510,
        w: ow,
        h: 56,
        active: state.matmoniyos,
        label: isHe ? 'מערת המטמוניות' : 'Matmoniyos Vault',
        onClick: () => {
          host?.setMatmoniyos(!state.matmoniyos);
          dirty = true;
        },
      });
      addButton({
        id: 'opt_scale',
        x: 28 + ow + 12,
        y: 510,
        w: ow,
        h: 56,
        active: state.scaleRef,
        label: isHe ? 'מד קנה מידה' : 'Scale Reference',
        onClick: () => {
          host?.setScaleReference(!state.scaleRef);
          dirty = true;
        },
      });
      addButton({
        id: 'opt_sound',
        x: 28 + 2 * (ow + 12),
        y: 510,
        w: ow,
        h: 56,
        active: state.sound,
        label: isHe ? (state.sound ? 'שמע: פועל' : 'שמע: כבוי') : (state.sound ? 'Sound: ON' : 'Sound: OFF'),
        onClick: () => {
          void host?.toggleSound().then(() => { dirty = true; });
        },
      });

      const ow4 = (PANEL_W - 56 - 36) / 4;
      addButton({
        id: 'opt_quality',
        x: 28,
        y: 580,
        w: ow4,
        h: 56,
        active: state.quality !== 'low',
        label: isHe
          ? (state.quality === 'high' ? 'איכות: גבוהה' : state.quality === 'medium' ? 'איכות: בינונית' : state.quality === 'ultra' ? 'איכות: מירבית' : state.quality === 'ultra_low' ? 'איכות: קל במיוחד' : 'איכות: רגילה')
          : (state.quality === 'ultra_low' ? 'Quality: FAST' : `Quality: ${state.quality.toUpperCase()}`),
        onClick: () => {
          const order: readonly Quality[] = standaloneHeadset()
            ? ['ultra_low', 'low', 'medium']
            : ['ultra_low', 'low', 'medium', 'high'];
          const next = order[(order.indexOf(state.quality) + 1) % order.length] ?? 'low';
          host?.setQuality(next);
          dirty = true;
        },
      });
      addButton({
        id: 'opt_foveation',
        x: 28 + ow4 + 12,
        y: 580,
        w: ow4,
        h: 56,
        active: foveationLevel >= 0.9,
        label: isHe
          ? (foveationLevel >= 0.9 ? 'מיקוד: מרבי' : foveationLevel >= 0.7 ? 'מיקוד: בינוני' : 'מיקוד: חד')
          : (foveationLevel >= 0.9 ? 'Edge Blur: Max' : foveationLevel >= 0.7 ? 'Edge Blur: Med' : 'Edge Blur: Low'),
        onClick: () => {
          const next = FOVEATION_LEVELS[(FOVEATION_LEVELS.indexOf(foveationLevel) + 1) % FOVEATION_LEVELS.length] ?? 1;
          setFoveationLevel(next);
          dirty = true;
        },
      });
      addButton({
        id: 'opt_lang',
        x: 28 + 2 * (ow4 + 12),
        y: 580,
        w: ow4,
        h: 56,
        label: isHe ? 'Language: English' : 'Language: עברית',
        onClick: () => {
          host?.setLanguage(isHe ? 'en' : 'he');
          dirty = true;
        },
      });
      addButton({
        id: 'opt_exit_vr',
        x: 28 + 3 * (ow4 + 12),
        y: 580,
        w: ow4,
        h: 56,
        accent: 'red',
        label: isHe ? 'יציאה ממציאות מדומה' : 'Exit VR',
        onClick: () => {
          void exitVR();
        },
      });
    }

    // Bottom hint footer
    ctx.fillStyle = '#a79e8d';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      controllerless
        ? (isHe ? 'הביטו וצבטו לבחירה · הביטו ברצפה וצבטו למעבר' : 'Look and pinch to select · Pinch at the floor to teleport')
        : isHe
        ? 'לחיצה קצרה על גוף או דמות מציגה מידע · החזק הדק לשיגור · אחיזה שמאלית לריצה'
        : 'Tap any Temple element or person to interact · Hold trigger to teleport · Hold Left Grip to run',
      PANEL_W / 2,
      PANEL_H - 34,
    );

    panelTex.needsUpdate = true;
    dirty = false;
  }

  function aim(controller: THREE.Group): void {
    controller.updateWorldMatrix(true, false);
    origin.setFromMatrixPosition(controller.matrixWorld);
    direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
  }

  function trace(controller: THREE.Group): void {
    aim(controller);
    points.setXYZ(0, origin.x, origin.y, origin.z);
    let count = 1;
    ring.visible = false;
    for (let i = 1; i <= ARC_STEPS; i++) {
      const t = i * 0.04;
      let x = origin.x + direction.x * 9 * t;
      let z = origin.z + direction.z * 9 * t;
      let y = origin.y + direction.y * 9 * t - 4.905 * t * t;
      const surface = floor(x, z, rig.position.y);
      if (surface !== null && y <= surface && points.getY(i - 1) >= surface) {
        const fraction = (points.getY(i - 1) - surface) / (points.getY(i - 1) - y || 1);
        x = THREE.MathUtils.lerp(points.getX(i - 1), x, fraction);
        z = THREE.MathUtils.lerp(points.getZ(i - 1), z, fraction);
        const hit = floor(x, z, rig.position.y);
        if (hit !== null && Math.abs(hit - surface) < 0.25) {
          landing.set(x, hit, z);
          y = hit + 0.025;
          ring.position.set(x, y, z);
          ring.visible = true;
        }
      }
      points.setXYZ(i, x, y, z);
      count++;
      if (ring.visible || (surface !== null && y < surface)) break;
    }
    points.needsUpdate = true;
    arc.geometry.setDrawRange(0, count);
    arc.material.color.setHex(ring.visible ? 0xffce60 : 0x91a2b6);
    arc.visible = true;
  }

  function visibleMeshes(object: THREE.Object3D): void {
    if (!object.visible || object === rig || object === arc || object === ring || object === panelMesh
      || object === gazeControls?.anchor || object === gazeControls?.preview) return;
    if (object instanceof THREE.Mesh && object.material.visible !== false && object.layers.test(raycaster.layers)) {
      object.raycast(raycaster, hits);
    }
    for (let i = 0; i < object.children.length; i++) visibleMeshes(object.children[i]!);
  }

  function raycastUI(controller?: THREE.Group): {
    target: 'panel' | 'wrist' | 'anchor';
    buttonId?: string;
    localPoint?: THREE.Vector3;
  } | null {
    if (controller) aim(controller);
    raycaster.set(origin, direction);
    raycaster.near = 0.03;
    raycaster.far = 8;

    if (panelMesh.visible) {
      hits.length = 0;
      panelMesh.updateWorldMatrix(true, false);
      panelMesh.raycast(raycaster, hits);
      const hit = hits[0];
      hits.length = 0;
      if (hit?.uv) {
        const px = hit.uv.x * PANEL_W;
        const py = (1 - hit.uv.y) * PANEL_H;
        const found = rectList.find((r) => !r.disabled && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
        panelHitPoint.copy(hit.point);
        panelMesh.worldToLocal(panelHitPoint);
        return { target: 'panel', buttonId: found?.id, localPoint: panelHitPoint };
      }
    }

    const badge = controller && wristBadge.visible && wristBadge.parent?.visible && wristBadge.parent !== controller
      ? wristBadge : !controller && gazeControls?.anchor.visible ? gazeControls.anchor : null;
    if (badge) {
      hits.length = 0;
      badge.updateWorldMatrix(true, false);
      badge.raycast(raycaster, hits);
      const hit = hits[0];
      hits.length = 0;
      if (hit) return { target: controller ? 'wrist' : 'anchor' };
    }
    return null;
  }

  function activateUI(hit: NonNullable<ReturnType<typeof raycastUI>>, source: XRInputSource): void {
    const button = rectList.find((r) => r.id === hit.buttonId && !r.disabled);
    if (hit.target === 'panel' && !button) return;
    pulseHaptic(source, 'click');
    host?.playVrFoley?.('select');
    if (button) button.onClick();
    else if (hit.target === 'anchor') openPanel('menu');
    else toggleMenu();
    dirty = true;
  }

  function pulseHaptic(inputSource: XRInputSource | undefined, kind: keyof typeof HAPTIC_PULSES): void {
    const [strength, duration] = HAPTIC_PULSES[kind];
    try {
      const actuator = inputSource?.gamepad?.hapticActuators?.[0];
      const pulse = actuator?.pulse?.(strength, duration);
      void pulse?.catch(() => { /* The controller can disconnect during a pulse. */ });
    } catch {
      // Optional XR haptic capability.
    }
  }

  function selectWorld(inputSource: XRInputSource): boolean {
    if (host?.interactPlaythroughByRay(origin, direction)) {
      pulseHaptic(inputSource, 'inspect');
      sourceCard = null;
      panelView = 'playthrough';
      menuOpen = true;
      placePanelInFront();
      panelMesh.visible = true;
      updateGazeAnchor();
      dirty = true;
      return true;
    }
    const id = host?.pickByRay(origin, direction) ?? null;
    if (id && host) {
      const card = host.resolveSource(id);
      if (card) {
        pulseHaptic(inputSource, 'inspect');
        sourceCard = card;
        panelView = 'source';
        menuOpen = true;
        placePanelInFront();
        panelMesh.visible = true;
        updateGazeAnchor();
        dirty = true;
        return true;
      }
    }
    if (!onSelectObject) return false;
    raycaster.set(origin, direction);
    hits.length = 0;
    visibleMeshes(scene);
    let closest = hits[0];
    for (let i = 1; i < hits.length; i++) {
      if (hits[i]!.distance < closest!.distance) closest = hits[i];
    }
    hits.length = 0;
    if (closest) {
      if (inputSource.targetRayMode === 'transient-pointer' && !sourceIdOf(closest.object)) return false;
      pulseHaptic(inputSource, 'inspect');
      onSelectObject(closest.object);
      const objId = sourceIdOf(closest.object);
      if (objId && host) {
        const card = host.resolveSource(objId);
        if (card) {
          sourceCard = card;
          panelView = 'source';
          menuOpen = true;
          placePanelInFront();
          panelMesh.visible = true;
          updateGazeAnchor();
          dirty = true;
        }
      }
    }
    return Boolean(closest);
  }

  let held: THREE.Group | null = null;
  let elapsed = 0;

  function release(): void {
    held = null;
    elapsed = 0;
    arc.visible = ring.visible = false;
  }

  function syncInputMode(): void {
    if (!session) return;
    const next = sawTransientPointer || !Array.from(session.inputSources).some(
      (source) => source.targetRayMode === 'tracked-pointer' && source.gamepad,
    );
    if (controllerless !== next) dirty = true;
    controllerless = next;
    if (next) gazeControls ??= createGazeControls();
    updateGazeAnchor();
  }

  function clearPreview(source: XRInputSource): void {
    if (previewSource !== source) return;
    previewSource = null;
    if (gazeControls) gazeControls.preview.visible = false;
  }

  function onInputSourcesChange(event: XRInputSourcesChangeEvent): void {
    if (event.added.some((source) => source.targetRayMode === 'transient-pointer')) sawTransientPointer = true;
    for (const source of event.removed) cancelPinch(source);
    syncInputMode();
  }

  function findGazeLanding(): THREE.Vector3 | null {
    if (movementMode === 'fly' || direction.y >= 0) return null;
    let previousFloor = rig.position.y;
    let previousDistance = 0;
    const steps = Math.ceil(GAZE_TELEPORT_RANGE / GAZE_FLOOR_STEP);
    for (let i = 1; i <= steps; i++) {
      const distance = i * GAZE_TELEPORT_RANGE / steps;
      const x = origin.x + distance * direction.x;
      const z = origin.z + distance * direction.z;
      const surface = floor(x, z, previousFloor);
      // Probe the walk corridor in short increments so a clear endpoint cannot skip a wall or ledge.
      if (surface === null || previousFloor - surface > 0.55) return null;
      if (origin.y + distance * direction.y <= surface) {
        const above = origin.y + previousDistance * direction.y - previousFloor;
        const below = surface - origin.y - distance * direction.y;
        if (above <= 0) return null;
        const contact = THREE.MathUtils.lerp(previousDistance, distance, above / (above + below));
        if (contact < 0.05) return null;
        const hitX = origin.x + contact * direction.x;
        const hitZ = origin.z + contact * direction.z;
        const hitY = floor(hitX, hitZ, previousFloor);
        if (hitY === null || Math.abs(hitY - (origin.y + contact * direction.y)) > GAZE_FLOOR_STEP) return null;

        // Visible geometry can also block the gaze ray before it meets the walk surface.
        raycaster.set(origin, direction);
        raycaster.near = 0.03;
        raycaster.far = contact - GAZE_FLOOR_STEP;
        hits.length = 0;
        visibleMeshes(scene);
        const blocked = hits.length > 0;
        hits.length = 0;
        return blocked ? null : new THREE.Vector3(hitX, hitY, hitZ);
      }
      previousDistance = distance;
      previousFloor = surface;
    }
    return null;
  }

  function beginPinch(event: XRInputSourceEvent): void {
    const source = event.inputSource;
    if (!presenting || source.targetRayMode !== 'transient-pointer' || pinches.has(source)) return;
    sawTransientPointer = true;
    syncInputMode();
    const refSpace = xr.getReferenceSpace();
    const pose = refSpace && event.frame.getPose(source.targetRaySpace, refSpace);
    if (!pose) return;

    // The event pose is in reference-space coordinates, just like Three's controller poses.
    trackingRig.updateWorldMatrix(true, false);
    const { position, orientation } = pose.transform;
    origin.set(position.x, position.y, position.z).applyMatrix4(trackingRig.matrixWorld);
    direction.set(0, 0, -1).applyQuaternion(orientation).transformDirection(trackingRig.matrixWorld);
    if (panelMesh.visible && dirty) drawPanel();
    const uiHit = raycastUI();
    pinches.set(source, null);
    if (uiHit) {
      activateUI(uiHit, source);
      return;
    }
    if (selectWorld(source) || blink) return;
    const target = findGazeLanding();
    if (!target || !gazeControls) return;
    pinches.set(source, target);
    previewSource = source;
    previewTime = GAZE_PREVIEW_SECONDS;
    gazeControls.preview.position.copy(target).y += 0.025;
    gazeControls.preview.visible = true;
  }

  function completePinch(event: XRInputSourceEvent): void {
    if (!presenting || event.inputSource.targetRayMode !== 'transient-pointer') return;
    // Safari's gaze intent comes from selectstart. Use select's pose if the start pose was unavailable.
    beginPinch(event);
    const target = pinches.get(event.inputSource);
    if (!target || blink) return;
    pinches.set(event.inputSource, null);
    blink = { source: event.inputSource, target, elapsed: 0 };
  }

  function cancelPinch(source: XRInputSource): void {
    pinches.delete(source);
    if (blink?.source !== source) clearPreview(source);
  }

  function endPinch(event: XRInputSourceEvent): void {
    if (event.inputSource.targetRayMode !== 'transient-pointer') return;
    // A standalone selectend cancels; select confirms the teleport before selectend.
    cancelPinch(event.inputSource);
  }

  function updateBlink(delta: number): void {
    if (previewSource && (previewTime -= delta) <= 0) clearPreview(previewSource);
    if (!blink || !gazeControls) return;
    const { shade } = gazeControls;
    const previous = blink.elapsed;
    blink.elapsed += delta;
    if (previous < BLINK_OUT_SECONDS && blink.elapsed >= BLINK_OUT_SECONDS) {
      const { x, y, z } = blink.target;
      const surface = floor(x, z, y);
      if (surface !== null && Math.abs(surface - y) <= GAZE_FLOOR_STEP) {
        host?.playVrFoley?.('teleport');
        teleportTo(x, surface, z);
        if (panelMesh.visible) placePanelInFront();
      }
      if (previewSource) clearPreview(previewSource);
      // Render a fully dark frame at the jump even if a frame was delayed.
      blink.elapsed = BLINK_OUT_SECONDS;
    }
    const opacity = blink.elapsed <= BLINK_OUT_SECONDS
      ? THREE.MathUtils.smoothstep(blink.elapsed, 0, BLINK_OUT_SECONDS)
      : 1 - THREE.MathUtils.smoothstep(blink.elapsed, BLINK_OUT_SECONDS, BLINK_OUT_SECONDS + BLINK_IN_SECONDS);
    shade.visible = opacity > 0;
    shade.material.opacity = opacity;
    if (blink.elapsed >= BLINK_OUT_SECONDS + BLINK_IN_SECONDS) blink = null;
  }

  function bind(index: number) {
    const controller = xr.getController(index);
    const laser = new THREE.Line(laserGeometry, laserMaterial);
    controller.add(laser);
    trackingRig.add(controller);
    let uiConsumed = false;
    let inputSource: XRInputSource | undefined;

    function connect(event: { data: XRInputSource }): void {
      inputSource = event.data;
    }

    function start(event: { data: XRInputSource }): void {
      if (!presenting || event.data.targetRayMode === 'transient-pointer') return;
      uiConsumed = false;
      const uiHit = raycastUI(controller);
      if (uiHit) {
        uiConsumed = true;
        activateUI(uiHit, event.data);
        return;
      }
      if (held || movementMode === 'fly') return;
      held = controller;
      elapsed = 0;
    }

    function complete(event: { data: XRInputSource }): void {
      if (!presenting || event.data.targetRayMode === 'transient-pointer') return;
      if (uiConsumed) {
        uiConsumed = false;
        laser.visible = true;
        return;
      }
      if (held === controller) {
        if (elapsed >= HOLD_SECONDS) {
          if (ring.visible && controller.visible) {
            pulseHaptic(event.data, 'landing');
            host?.playVrFoley?.('teleport');
            teleportTo(landing.x, landing.y, landing.z);
          }
        } else {
          aim(controller);
          selectWorld(event.data);
        }
        release();
      } else if (!menuOpen) {
        const uiHit = raycastUI(controller);
        if (!uiHit) selectWorld(event.data);
      }
      laser.visible = true;
    }

    function cancel(): void {
      uiConsumed = false;
      if (held === controller) release();
      laser.visible = true;
    }

    function end(event: { data: XRInputSource }): void {
      if (event.data.targetRayMode !== 'transient-pointer') cancel();
    }

    function disconnect(): void {
      inputSource = undefined;
      cancel();
    }

    controller.addEventListener('connected', connect);
    controller.addEventListener('selectstart', start);
    controller.addEventListener('select', complete);
    controller.addEventListener('selectend', end);
    controller.addEventListener('disconnected', disconnect);
    return {
      controller,
      laser,
      get inputSource() { return inputSource; },
      detach() {
        controller.removeEventListener('connected', connect);
        controller.removeEventListener('selectstart', start);
        controller.removeEventListener('select', complete);
        controller.removeEventListener('selectend', end);
        controller.removeEventListener('disconnected', disconnect);
        controller.remove(laser);
        trackingRig.remove(controller);
      },
    };
  }
  const hands = [bind(0), bind(1)];
  hands[0]!.controller.add(wristBadge);

  /** Begin a session at the rate that suits the device. A headset without frame-rate control keeps its own rate. */
  function startFrameRate(target: XRSession): void {
    ratePending = false;
    const adjustable = typeof target.updateTargetFrameRate === 'function';
    rateGovernor = new VrFrameRateGovernor(adjustable ? target.supportedFrameRates : null, standaloneHeadset());
    if (rateGovernor.base !== null) requestFrameRate(target, rateGovernor.base);
  }

  function requestFrameRate(target: XRSession, rate: number): void {
    const governor = rateGovernor;
    // The headset may refuse. Its own rate is fine, so do not ask again in this session.
    const refused = (): void => {
      governor.rate = null;
      if (governor === rateGovernor) ratePending = false;
    };
    ratePending = true;
    try {
      target.updateTargetFrameRate(rate).then(() => {
        governor.rate = rate;
        if (governor !== rateGovernor) return;
        ratePending = false;
        measureAgain();
      }, refused);
    } catch {
      refused();
    }
  }

  /** Forget the measured frame time: it belongs to an earlier refresh rate or session. */
  function measureAgain(): void {
    govEma = govFrames = govCalmSince = govFast = 0;
    govMinPeriod = Infinity;
  }

  function resetRenderScale(): void {
    renderScale = standaloneHeadset() ? 0.85 : VR_SCALE_MAX;
    measureAgain();
    scaleSent = govChangedAt = govNoRaiseUntil = govClock = 0;
    govRaisedAt = -Infinity;
    govHoldMs = 15_000;
  }

  /** Pass the render scale to the headset for the frames to come. Only headsets with viewport scaling honour it. */
  function sendRenderScale(): void {
    if (typeof XRView === 'undefined' || !('requestViewportScale' in XRView.prototype)) return;
    try {
      const frame = xr.getFrame?.();
      const space = xr.getReferenceSpace();
      const pose = frame && space ? frame.getViewerPose(space) : null;
      if (!pose) return;
      for (const view of pose.views) view.requestViewportScale(renderScale);
      scaleSent = renderScale;
    } catch {
      // A headset may refuse a scale it cannot give.
    }
  }

  /**
   * Keep the frame time of the headset in range. A frame time above 15.5 ms lowers the render scale
   * (down to 0.65 at the least), stepping faster on a reprojection cliff; a calm frame time for 3 s raises it again.
   * `VrFrameRateGovernor` moves the refresh rate on the same measurements.
   */
  function governRenderScale(dtSeconds: number): void {
    const ms = dtSeconds * 1000;
    // Long gaps are hitches or a paused session, not a measure of speed. Let a new session settle first.
    if (ms <= 0 || ms > 100) return;
    govClock += ms;
    govFrames++;
    govEma = govFrames === 1 ? ms : govEma + (ms - govEma) * 0.08;
    // Without a reported rate, take the shortest steady frame time as the period.
    govFast = govFast === 0 ? ms : govFast + (ms - govFast) * 0.25;
    if (govFrames > 30 && govFast < govMinPeriod) govMinPeriod = govFast;
    if ((govFrames === 1 || govFrames % 30 === 0) && scaleSent !== renderScale) sendRenderScale();
    if (govFrames < 45) return;
    const reported = session?.frameRate;
    const period = reported && reported > 0 ? 1000 / reported : govMinPeriod;
    // 15.5 ms is reachable at 72 Hz or 90 Hz. A slower display never delivers frames that fast, so allow it 12% over its period.
    const slowAbove = period > 15.5 / 1.08 ? period * 1.12 : 15.5;
    const calmBelow = Math.max(11, period * 1.04);
    const now = govClock;
    if (!ratePending && session) {
      if (reported && reported > 0) rateGovernor.observe(reported, now);
      const rate = rateGovernor.next(now, govEma, period, renderScale);
      if (rate !== null) {
        requestFrameRate(session, rate);
        return;
      }
    }
    if (govEma > slowAbove) {
      const severe = govEma > period * 1.45;
      govCalmSince = 0;
      if (now - govChangedAt < (severe ? 1000 : 1500) || renderScale <= VR_SCALE_MIN + 1e-6) return;
      // A drop soon after a rise means the higher scale is too heavy: wait longer before trying it again.
      if (now - govRaisedAt < 20_000) {
        govNoRaiseUntil = now + govHoldMs;
        govHoldMs = Math.min(govHoldMs * 2, 120_000);
      }
      renderScale = Math.max(VR_SCALE_MIN, Math.round((renderScale - (severe ? 0.1 : 0.05)) * 100) / 100);
      govChangedAt = now;
      sendRenderScale();
    } else if (govEma < calmBelow) {
      if (govCalmSince === 0) govCalmSince = now;
      if (now - govCalmSince < 3000 || now < govNoRaiseUntil || renderScale >= VR_SCALE_MAX - 1e-6) return;
      renderScale = Math.min(VR_SCALE_MAX, Math.round((renderScale + 0.05) * 100) / 100);
      govChangedAt = now;
      govRaisedAt = now;
      govCalmSince = now;
      sendRenderScale();
    } else {
      govCalmSince = 0;
    }
  }

  function update(dt: number): void {
    if (!presenting || !session || disposed) return;
    governRenderScale(dt);
    const delta = THREE.MathUtils.clamp(dt, 0, 0.1);
    cooldown = Math.max(0, cooldown - delta);

    let strafe = 0;
    let walk = 0;
    let turn = 0;
    let vertical = 0;
    let leftGrip = false;
    let rightGripPressed = false;
    let leftStickPressed = false;
    let rightStickPressed = false;
    let anyMenuPressed = false;

    const heightY = trackingRig.position.y;
    const targetHeightY = HEIGHT_OFFSETS[comfort.heightMode];
    const easedHeightY = THREE.MathUtils.damp(heightY, targetHeightY, 9, delta);
    trackingRig.position.y = Math.abs(easedHeightY - targetHeightY) < 0.0005 ? targetHeightY : easedHeightY;
    if (panelMesh.visible) panelMesh.position.y += trackingRig.position.y - heightY;

    for (const source of session.inputSources) {
      const gp = source.gamepad;
      const axes = gp?.axes;
      const btns = gp?.buttons;
      if (btns) {
        // Primary / Secondary / System Menu buttons (X / Y / A / B) on either controller toggle the Menu
        if ((btns[4]?.pressed ?? false) || (btns[5]?.pressed ?? false)) anyMenuPressed = true;
        if (source.handedness === 'left') {
          if (btns[1]?.pressed) leftGrip = true;
          if (btns[3]?.pressed) leftStickPressed = true;
        } else if (source.handedness === 'right') {
          if (btns[1]?.pressed) rightGripPressed = true;
          if (btns[3]?.pressed) rightStickPressed = true;
        }
      }
      if (!axes || axes.length < 2) continue;
      const axis = axes.length >= 4 ? 2 : 0;
      if (source.handedness === 'left') {
        strafe = axes[axis]!;
        walk = -axes[axis + 1]!;
      } else if (source.handedness === 'right') {
        turn = axes[axis]!;
        vertical = -axes[axis + 1]!;
      }
    }

    // Controller slots can outlive individual input sources during a reconnect.
    const leftHand = hands.find((hand) => hand.inputSource?.handedness === 'left'
      && hand.inputSource.targetRayMode !== 'transient-pointer');
    if (leftHand && wristBadge.parent !== leftHand.controller) leftHand.controller.add(wristBadge);
    wristBadge.visible = !controllerless || hands.some(
      (hand) => hand.controller === wristBadge.parent && hand.inputSource?.gamepad,
    );

    // Button edge triggers: menu toggle, sprint toggle, flight toggle
    if ((anyMenuPressed && !prevMenuPressed) || (rightGripPressed && !prevRightGripPressed)) {
      sourceCard = null;
      toggleMenu();
    }
    prevMenuPressed = anyMenuPressed;
    prevRightGripPressed = rightGripPressed;

    if (leftStickPressed && !prevLeftStickPressed && movementMode !== 'fly') {
      setMovementMode(movementMode === 'run' ? 'walk' : 'run');
    }
    prevLeftStickPressed = leftStickPressed;

    if (rightStickPressed && !prevRightStickPressed) {
      setMovementMode(movementMode === 'fly' ? 'walk' : 'fly');
    }
    prevRightStickPressed = rightStickPressed;

    // Turning (Snap or Smooth)
    let smoothTurnStrength = 0;
    if (turnMode === 'smooth') {
      if (Math.abs(turn) > 0.16) {
        turnInPlace(-turn * SMOOTH_TURN_RAD * delta);
        smoothTurnStrength = 0.8 * Math.min(1, (Math.abs(turn) - 0.16) / 0.84);
      }
    } else {
      if (Math.abs(turn) < 0.35) snapReady = true;
      if (snapReady && !cooldown && Math.abs(turn) > 0.7) {
        turnInPlace(-Math.sign(turn) * SNAP);
        cooldown = 0.32;
        snapReady = false;
      }
    }

    // Horizontal & 3D Locomotion (Walk / Run / Aerial Fly)
    const { x: startX, y: startY, z: startZ } = rig.position;
    const magnitude = Math.hypot(walk, strafe);
    const sprinting = leftGrip || movementMode === 'run';
    if (magnitude > 0.16 || (movementMode === 'fly' && Math.abs(vertical) > 0.18)) {
      readHead();
      if (movementMode === 'fly') {
        const flySpeed = sprinting ? 28.0 : 14.0;
        const dx = magnitude > 0.16
          ? ((gaze.x * walk + rightVec.x * strafe) * flySpeed * delta) / Math.max(1, magnitude)
          : 0;
        const dy = (magnitude > 0.16 ? (gaze.y * walk * flySpeed * delta) / Math.max(1, magnitude) : 0)
          + (Math.abs(vertical) > 0.18 ? vertical * 9.5 * delta : 0);
        const dz = magnitude > 0.16
          ? ((gaze.z * walk + rightVec.z * strafe) * flySpeed * delta) / Math.max(1, magnitude)
          : 0;
        rig.position.x += dx;
        rig.position.y = Math.max(-75, rig.position.y + dy);
        rig.position.z += dz;
      } else if (magnitude > 0.16) {
        const baseSpeed = sprinting ? 6.5 : 1.85;
        const speed = baseSpeed * delta * Math.min(1, (magnitude - 0.16) / 0.84) / magnitude;
        const dx = (forward.x * walk - forward.z * strafe) * speed;
        const dz = (forward.z * walk + forward.x * strafe) * speed;
        const y = floor(head.x + dx, head.z + dz, rig.position.y);
        if (y !== null) {
          rig.position.x += dx;
          rig.position.z += dz;
          rig.position.y = y;
        } else {
          // Axis-aligned wall sliding when moving diagonally into a barrier.
          const slideX = Math.abs(dx) > 1e-6 ? floor(head.x + dx, head.z, rig.position.y) : null;
          const slideZ = Math.abs(dz) > 1e-6 ? floor(head.x, head.z + dz, rig.position.y) : null;
          if (slideX !== null && (slideZ === null || Math.abs(dx) >= Math.abs(dz))) {
            rig.position.x += dx;
            rig.position.y = slideX;
          } else if (slideZ !== null) {
            rig.position.z += dz;
            rig.position.y = slideZ;
          } else if (floor(head.x, head.z, rig.position.y) === null) {
            // Current position is stuck (under a raised floor or inside a wall): recover cleanly.
            const topAhead = getTopFloorHeight?.(head.x + dx, head.z + dz);
            if (topAhead !== undefined && topAhead !== null && Number.isFinite(topAhead)) {
              rig.position.x += dx;
              rig.position.z += dz;
              rig.position.y = topAhead;
            } else {
              const nearest = findNearestFloor?.(head.x, head.z, 6);
              if (nearest && Number.isFinite(nearest.x) && Number.isFinite(nearest.y) && Number.isFinite(nearest.z)) {
                rig.position.x += nearest.x - head.x;
                rig.position.z += nearest.z - head.z;
                rig.position.y = nearest.y;
              }
            }
          }
        }
      }
    }
    if (movementMode !== 'fly' && options.clampWalkHead) {
      readHead();
      const x = head.x, y = head.y, z = head.z;
      options.clampWalkHead(head, rig.position.y);
      rig.position.x += head.x - x;
      rig.position.z += head.z - z;
      trackingRig.position.y += head.y - y;
    }
    rig.updateMatrixWorld(true);

    const verticalDistance = movementMode === 'fly' ? rig.position.y - startY : 0;
    const speed = delta > 0
      ? Math.hypot(rig.position.x - startX, verticalDistance, rig.position.z - startZ) / delta
      : 0;
    const motion = Math.max(speed / (speed + 2.5), smoothTurnStrength);
    const targetStrength = comfort.comfortVignette ? 0.9 * motion : 0;
    const opacity = vignette.material.opacity;
    const fadeRate = targetStrength > opacity ? 12 : 7;
    const strength = THREE.MathUtils.damp(opacity, targetStrength, fadeRate, delta);
    vignette.visible = strength >= 0.002;
    vignette.material.opacity = targetStrength === 0 && !vignette.visible ? 0 : strength;
    updateBlink(delta);
    updateGazeAnchor();

    // Update UI pointer hover & canvas redraw when changed
    let nextHovered: string | null = null;
    let panelPointer: XRInputSource | undefined;
    let wristPointer: XRInputSource | undefined;
    cursorMesh.visible = false;
    for (const h of hands) {
      if (!h.controller.visible || h.inputSource?.targetRayMode === 'transient-pointer'
        || (controllerless && !h.inputSource?.gamepad)) continue;
      const hit = raycastUI(h.controller);
      if (hit?.target === 'panel') {
        if (hit.localPoint) {
          cursorMesh.position.set(hit.localPoint.x, hit.localPoint.y, 0.004);
          cursorMesh.visible = true;
        }
        if (hit.buttonId) nextHovered = hit.buttonId;
        panelPointer = h.inputSource;
        break;
      }
      if (hit?.target === 'wrist') wristPointer = h.inputSource;
    }
    if (nextHovered !== hoveredButtonId) {
      if (nextHovered) {
        pulseHaptic(panelPointer, 'hover');
        host?.playVrFoley?.('hover');
      }
      hoveredButtonId = nextHovered;
      dirty = true;
    }
    if (wristPointer && !wristHovered && !nextHovered) {
      pulseHaptic(wristPointer, 'hover');
      host?.playVrFoley?.('hover');
    }
    wristHovered = Boolean(wristPointer);
    drawWristBadge();

    if (panelMesh.visible) {
      if (panelStateChanged(currentSnapshot())) dirty = true;
      if (dirty) drawPanel();
    }

    if (held) {
      elapsed += delta;
      if (!held.visible) release();
      else if (elapsed >= HOLD_SECONDS) trace(held);
    }
    for (let i = 0; i < hands.length; i++) {
      const hand = hands[i]!;
      hand.laser.visible = hand.inputSource?.targetRayMode !== 'transient-pointer'
        && (!controllerless || Boolean(hand.inputSource?.gamepad))
        && (!arc.visible || held !== hand.controller);
    }
  }

  async function isSupported(): Promise<boolean> {
    try {
      return !disposed && typeof navigator !== 'undefined' && !!navigator.xr
        && await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      return false;
    }
  }

  function attach(): void {
    camera.updateWorldMatrix(true, false);
    desktopParent = camera.parent;
    desktop.copy(camera, false);
    if (!spawnSet) {
      camera.getWorldPosition(head);
      camera.getWorldDirection(forward);
      rig.rotation.y = Math.atan2(-forward.x, -forward.z);
      const y = getFloorHeight ? floor(head.x, head.z, head.y - EYE_HEIGHT) : null;
      // Preserve aerial flight if entered from high above the ground!
      if (y === null || head.y - y > 12) {
        movementMode = 'fly';
        rig.position.set(head.x, head.y - EYE_HEIGHT, head.z);
      } else {
        movementMode = 'walk';
        rig.position.set(head.x, y, head.z);
      }
    }
    spawnSet = false;
    trackingRig.position.y = HEIGHT_OFFSETS[comfort.heightMode];
    trackingRig.add(camera);
    camera.position.set(0, 0, 0);
    camera.quaternion.identity();
    camera.scale.setScalar(1);
    camera.updateMatrix();
    rig.visible = true;
    rig.updateMatrixWorld(true);
    presenting = true;
    syncInputMode();
    drawWristBadge();
    dirty = true;
    onSessionChange?.(true);
  }

  function finish(): void {
    if (!session) return;
    session.removeEventListener('end', finish);
    session.removeEventListener('inputsourceschange', onInputSourcesChange);
    session.removeEventListener('selectstart', beginPinch);
    session.removeEventListener('select', completePinch);
    session.removeEventListener('selectend', endPinch);
    session = null;
    release();
    controllerless = sawTransientPointer = false;
    pinches.clear();
    previewSource = null;
    previewTime = 0;
    blink = null;
    gazeControls?.dispose();
    gazeControls = null;
    menuOpen = false;
    panelView = 'menu';
    sourceCard = null;
    panelMesh.visible = false;
    vignette.visible = false;
    vignette.material.opacity = 0;
    cooldown = 0;
    snapReady = true;
    for (const hand of hands) hand.laser.visible = true;
    xr.enabled = enabled;
    xr.setFoveation?.(foveation);
    if (!presenting) return;
    presenting = false;
    rig.visible = false;
    camera.removeFromParent();
    if (desktopParent) desktopParent.add(camera);
    desktopParent = null;
    camera.position.copy(desktop.position);
    camera.quaternion.copy(desktop.quaternion);
    camera.scale.copy(desktop.scale);
    camera.matrix.copy(desktop.matrix);
    camera.fov = desktop.fov;
    camera.zoom = desktop.zoom;
    camera.near = desktop.near;
    camera.far = desktop.far;
    camera.aspect = desktop.aspect;
    camera.projectionMatrix.copy(desktop.projectionMatrix);
    camera.projectionMatrixInverse.copy(desktop.projectionMatrixInverse);
    camera.updateWorldMatrix(true, true);
    onSessionChange?.(false);
  }

  async function startSession(): Promise<boolean> {
    if ((options.renderer as unknown as { isWebGPURenderer?: boolean }).isWebGPURenderer || typeof xr?.setSession !== 'function') {
      return false;
    }
    let requested: XRSession | undefined;
    try {
      requested = await navigator.xr!.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
      });
      let useFloor = true;
      try {
        await requested.requestReferenceSpace('local-floor');
      } catch {
        useFloor = false;
      }
      if (disposed || cancelled) {
        await requested.end();
        return false;
      }
      enabled = xr.enabled;
      foveation = xr.getFoveation?.() ?? 1;
      session = requested;
      xr.enabled = true;
      xr.setReferenceSpaceType(useFloor ? 'local-floor' : 'local');
      const supportsViewportScale = typeof XRView !== 'undefined' && 'requestViewportScale' in XRView.prototype;
      xr.setFramebufferScaleFactor(!supportsViewportScale && standaloneHeadset() ? 0.85 : 1);
      xr.setFoveation?.(foveationLevel);
      resetRenderScale();
      startFrameRate(requested);
      const ready = xr.setSession(requested);
      requested.addEventListener('end', finish);
      requested.addEventListener('inputsourceschange', onInputSourcesChange);
      requested.addEventListener('selectstart', beginPinch);
      requested.addEventListener('select', completePinch);
      requested.addEventListener('selectend', endPinch);
      await ready;
      if (session !== requested) return false;
      if (disposed || cancelled) {
        await requested.end();
        finish();
        return false;
      }
      if (!useFloor) {
        const local = xr.getReferenceSpace();
        if (local) xr.setReferenceSpace(local.getOffsetReferenceSpace(new XRRigidTransform({ y: -EYE_HEIGHT })));
      }
      attach();
      return true;
    } catch {
      if (requested) {
        try { await requested.end(); } catch { /* May already have ended during setup. */ }
      }
      finish();
      return false;
    }
  }

  function enterVR(): Promise<boolean> {
    if (disposed || exiting || typeof navigator === 'undefined' || !navigator.xr) return Promise.resolve(false);
    if (entering) return entering;
    if (presenting || xr.isPresenting) return Promise.resolve(presenting);
    cancelled = false;
    entering = startSession().finally(() => { entering = null; });
    return entering;
  }

  async function endSession(): Promise<void> {
    if (entering) await entering;
    if (session) {
      await session.end();
      finish();
    }
  }

  function exitVR(): Promise<void> {
    cancelled = true;
    exiting ??= endSession().finally(() => { exiting = null; });
    return exiting;
  }

  function setFoveationLevel(level: number): VRFoveationLevel {
    // The nearest of the three levels.
    let best: VRFoveationLevel = 1;
    for (const candidate of FOVEATION_LEVELS) if (Math.abs(candidate - level) < Math.abs(best - level)) best = candidate;
    foveationLevel = best;
    if (presenting) xr.setFoveation?.(best);
    dirty = true;
    return best;
  }

  return {
    rig,
    get isPresenting() { return presenting; },
    get foveationLevel() { return foveationLevel; },
    setFoveationLevel,
    get renderScale() { return renderScale; },
    isSupported,
    enterVR,
    exitVR,
    teleportTo,
    reground,
    getMovementMode: () => movementMode,
    getHeadPose,
    openPanel,
    update,
    dispose() {
      if (disposed) return;
      disposed = true;
      void exitVR().catch(() => finish());
      if (presenting) finish();
      gazeControls?.dispose();
      gazeControls = null;
      for (const hand of hands) hand.detach();
      scene.remove(rig, arc, ring, panelMesh);
      laserGeometry.dispose();
      laserMaterial.dispose();
      arc.geometry.dispose();
      arc.material.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      vignette.removeFromParent();
      vignette.geometry.dispose();
      vignette.material.dispose();
      vignetteAlpha.dispose();
      panelGeo.dispose();
      panelMat.dispose();
      panelTex.dispose();
      cursorMesh.geometry.dispose();
      (cursorMesh.material as THREE.Material).dispose();
      wristGeo.dispose();
      wristMat.dispose();
      wristTex.dispose();
    },
  };
}
