/**
 * Bidirectional versioned JS <-> UE5 C++ bridge for the Third Beis HaMikdash HUD.
 *
 * Outbound (JS -> UE5):
 *   1. `window.ue?.mikdash?.send(json)` (UE5 WebBrowserWidget `BindUObject("mikdash", ...)`)
 *      with fallbacks for `sendmessage` / `postmessage` / `emit` (UE5 lowercases UFUNCTION names).
 *   2. `window.chrome?.webview?.postMessage(json)` (WebView2 / Windows fallback).
 *   3. In-memory outbox (`window.__mikdashUeOutbox`) + `mikdash:ue-emit` CustomEvent for
 *      Playwright / offline inspection.
 *
 * Inbound (UE5 -> JS):
 *   `window.__mikdashUeReceive(event)` strictly validates every field, enum, finite numeric bound,
 *   and string length limit before dispatching to listeners. Malformed payloads return `false`
 *   without mutating HUD state.
 *
 * Coordinate convention (matches UE5 Interchange GLTFCore):
 *   - Web/glTF world meters: +X East, +Y Up, +Z South (`1 amah = 0.48 m` at base scale)
 *   - Unreal centimeters:    +X East, +Y South, +Z Up  (`100 * (x, z, y)`)
 */
import { TEMPLE_ERA_IDS } from '../data/eraLayout';
import { type EraCamera, type TempleEraId } from '../data/eras';
import type { Vec3 } from '../data/dimensions';
import type { PlaythroughMenuId, StoryId } from '../data/grandeur';
import { FESTIVAL_IDS, isLang, type Lang } from '../data/i18n';
import { SEQUENCE_IDS } from '../data/sequencesMeta';
import { SHITTAH_KEYS, type ShittahOptions, type ShittahPresetId } from '../data/shittahDefaults';
import { SHITTAH_CONTROLS } from '../data/shittos';
import type { AmahStandardId } from '../data/units';
import type { InspectableKliId } from '../builders/keilimInspector';
import type { GuideId, HudMode, Quality } from '../ui/hud';
import type { VisualContextLensState } from '../ui/sourcesView';

export const UE_BRIDGE_PROTOCOL_VERSION = 1 as const;

export type UeHudRunMode = 'desktop' | 'vr';
export type UeCameraMode = 'explore' | 'walk' | 'film';
export type UeLightingPreset = 'tamid_morning' | 'midday' | 'tamid_afternoon' | 'twilight' | 'auto';
export type UeVrLocomotion = 'teleport' | 'smooth';
export type UeVrSnapAngle = 0 | 30 | 45;
export type UeVrHeightMode = 'standing' | 'seated';
export type UeVrCommandAction =
  | 'recenter'
  | 'locomotion'
  | 'snapTurn'
  | 'heightMode'
  | 'comfortVignette'
  | 'toggleTablet'
  | 'enterVr';

export interface UeCameraPoseMeters {
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly fov?: number;
}

export interface UeVrState {
  readonly active: boolean;
  readonly locomotion: UeVrLocomotion;
  readonly snapAngle: UeVrSnapAngle;
  readonly heightMode: UeVrHeightMode;
  readonly comfortVignette: boolean;
  readonly headsetName: string;
  readonly tabletVisible: boolean;
}

export const DEFAULT_UE_VR_STATE: UeVrState = {
  active: false,
  locomotion: 'teleport',
  snapAngle: 30,
  heightMode: 'standing',
  comfortVignette: true,
  headsetName: '',
  tabletVisible: true,
};

// ---------------------------------------------------------------------------
// Outbound (JS -> UE5) message union
// ---------------------------------------------------------------------------

export type UeOutboundPayload =
  | { readonly type: 'ready'; readonly mode: UeHudRunMode; readonly lang: Lang; readonly version: string; readonly protocol: typeof UE_BRIDGE_PROTOCOL_VERSION }
  | { readonly type: 'setEra'; readonly eraId: TempleEraId; readonly fly: boolean }
  | { readonly type: 'setMode'; readonly mode: UeCameraMode }
  | { readonly type: 'setShittah'; readonly patch: Partial<ShittahOptions> }
  | { readonly type: 'applyPreset'; readonly presetId: ShittahPresetId; readonly options: Readonly<ShittahOptions> }
  | { readonly type: 'compareShittos'; readonly active: boolean; readonly presetA?: ShittahPresetId; readonly presetB?: ShittahPresetId; readonly opacity?: number }
  | { readonly type: 'setLighting'; readonly preset: UeLightingPreset }
  | { readonly type: 'setSolarHour'; readonly hour: number; readonly timelapse?: boolean }
  | { readonly type: 'setTimeOfDay'; readonly hour: number; readonly preset: UeLightingPreset; readonly isNight: boolean; readonly timelapse: boolean }
  | { readonly type: 'setAmahStandard'; readonly std: AmahStandardId; readonly meters: number }
  | { readonly type: 'flyToSource'; readonly sourceId: string; readonly eraId?: TempleEraId; readonly cameraAmos?: EraCamera; readonly cameraMeters?: UeCameraPoseMeters; readonly ueCm?: readonly [number, number, number] }
  | { readonly type: 'flyToView'; readonly viewId: string; readonly kind?: 'poi' | 'highlight' | 'camera' | 'landmark' | 'minimap' | 'awe' | 'listen_in' | 'channel'; readonly cameraAmos?: EraCamera; readonly cameraMeters?: UeCameraPoseMeters; readonly targetMeters?: readonly [number, number] }
  | { readonly type: 'toggleCutaway'; readonly on: boolean }
  | { readonly type: 'toggleRuler'; readonly on: boolean }
  | { readonly type: 'toggleSubterranean'; readonly on: boolean }
  | { readonly type: 'toggleKedushah'; readonly on: boolean }
  | { readonly type: 'toggleLabels'; readonly on: boolean }
  | { readonly type: 'setVisualLens'; readonly lens: keyof VisualContextLensState; readonly on: boolean }
  | { readonly type: 'setOverlay'; readonly overlay: 'today' | 'scaleRef' | 'existingPlatform' | 'matmoniyos' | 'rishonBroadWall' | 'classroom'; readonly value: string | boolean; readonly opacity?: number }
  | { readonly type: 'setQuality'; readonly preset: Quality }
  | { readonly type: 'setShowPeople'; readonly on: boolean }
  | { readonly type: 'setShowKohanim'; readonly on: boolean }
  | { readonly type: 'setShowOtherPeople'; readonly on: boolean }
  | { readonly type: 'setLanguage'; readonly lang: Lang; readonly rtl: boolean }
  | { readonly type: 'startStory'; readonly storyId: StoryId }
  | { readonly type: 'storyStep'; readonly storyId: StoryId; readonly sceneIdx: number; readonly sceneId?: string; readonly action?: 'jump' | 'play' | 'pause' | 'exit' }
  | { readonly type: 'startSequence'; readonly id: GuideId; readonly stage: number; readonly playing: boolean }
  | { readonly type: 'exitSequence' }
  | { readonly type: 'startPlaythrough'; readonly playthroughId: PlaythroughMenuId }
  | { readonly type: 'inspectKli'; readonly kliId: InspectableKliId }
  | { readonly type: 'vrCommand'; readonly action: UeVrCommandAction; readonly value?: string | number | boolean }
  | { readonly type: 'pointerOverUi'; readonly over: boolean; readonly modalOpen?: boolean }
  | { readonly type: 'filmCommand'; readonly action: 'play' | 'pause' | 'seek' | 'stick'; readonly time?: number; readonly x?: number; readonly y?: number }
  | { readonly type: 'hudMode'; readonly mode: HudMode }
  | { readonly type: 'accountSignOut' };

export type UeOutboundMessage = UeOutboundPayload & {
  readonly v: typeof UE_BRIDGE_PROTOCOL_VERSION;
};

// ---------------------------------------------------------------------------
// Inbound (UE5 -> JS) message union
// ---------------------------------------------------------------------------

export interface UeCameraSyncPayload {
  /** Web/glTF world meters (+X east, +Y up, +Z south). */
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  /** Unreal world centimeters (+X east, +Y south, +Z up). Converted automatically when supplied. */
  readonly ueCm?: readonly [number, number, number];
  /** Heading in radians about +Y (0 = north). */
  readonly yaw?: number;
  /** Heading in degrees (converted to radians if `yaw` is omitted). */
  readonly yawDeg?: number;
  readonly pitch?: number;
}

export interface UeKedushahZoneSync {
  readonly id: string;
  readonly level?: number;
  readonly nameEn?: string;
  readonly nameHe?: string;
}

export interface UeStateSyncEvent {
  readonly type: 'stateSync';
  readonly era?: TempleEraId;
  readonly mode?: UeCameraMode;
  readonly solarHour?: number;
  readonly lighting?: UeLightingPreset;
  readonly timelapse?: boolean;
  readonly shittah?: Partial<ShittahOptions>;
  readonly amahStandard?: AmahStandardId;
  readonly cutaway?: boolean;
  readonly ruler?: boolean;
  readonly subterranean?: boolean;
  readonly kedushah?: boolean;
  readonly labels?: boolean;
  /** Both groups at once. `showKohanim` and `showOtherPeople` in the same event win over it. */
  readonly showPeople?: boolean;
  readonly showKohanim?: boolean;
  readonly showOtherPeople?: boolean;
  readonly quality?: Quality;
  readonly lang?: Lang;
  readonly camera?: UeCameraSyncPayload;
  readonly kedushahZone?: UeKedushahZoneSync | null;
  readonly fps?: number;
  readonly packVersion?: string;
  readonly sequenceId?: GuideId | null;
  readonly stageIndex?: number;
  readonly sequenceTime?: number;
  readonly sequencePlaying?: boolean;
  readonly vr?: Partial<UeVrState>;
}

export interface UePickSourceEvent {
  readonly type: 'pickSource';
  readonly sourceId: string;
}

export interface UeRulerMeasurementEvent {
  readonly type: 'rulerMeasurement';
  readonly meters?: number;
  readonly amos?: number;
  readonly label?: string;
  readonly active?: boolean;
  readonly clear?: boolean;
}

export interface UeVrStateEvent {
  readonly type: 'vrState';
  readonly active?: boolean;
  readonly locomotion?: UeVrLocomotion;
  readonly snapAngle?: UeVrSnapAngle;
  readonly heightMode?: UeVrHeightMode;
  readonly comfortVignette?: boolean;
  readonly headsetName?: string;
  readonly tabletVisible?: boolean;
}

export interface UeAccountTokenEvent {
  readonly type: 'accountToken';
  readonly token: string | null;
  readonly apiBaseUrl?: string;
  readonly user?: { readonly name?: string; readonly email?: string };
}

export interface UeOpenModalEvent {
  readonly type: 'openModal';
  readonly name: string;
  readonly tab?: string;
  readonly sourceId?: string;
}

export interface UeToastEvent {
  readonly type: 'toast';
  readonly message: string;
  readonly durationMs?: number;
}

export type UeInboundEvent =
  | UeStateSyncEvent
  | UePickSourceEvent
  | UeRulerMeasurementEvent
  | UeVrStateEvent
  | UeAccountTokenEvent
  | UeOpenModalEvent
  | UeToastEvent;

export type UeInboundListener = (event: UeInboundEvent) => void;

// ---------------------------------------------------------------------------
// Coordinate helpers (glTF meters <-> Unreal centimeters)
// ---------------------------------------------------------------------------

/** Convert Unreal centimeters (+X east, +Y south, +Z up) to glTF/web world meters (+X east, +Y up, +Z south). */
export function ueCmToWorldMeters(ueCm: readonly [number, number, number]): Vec3 {
  return [ueCm[0] / 100, ueCm[2] / 100, ueCm[1] / 100];
}

/** Convert glTF/web world meters (+X east, +Y up, +Z south) to Unreal centimeters (+X east, +Y south, +Z up). */
export function worldMetersToUeCm(meters: readonly [number, number, number]): [number, number, number] {
  return [meters[0] * 100, meters[2] * 100, meters[1] * 100];
}

/** Map a 24h solar hour to a canonical lighting preset. */
export function lightingPresetForHour(hour: number): Exclude<UeLightingPreset, 'auto'> {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5.5 || h >= 19.25) return 'twilight';
  if (h < 9.5) return 'tamid_morning';
  if (h < 14.5) return 'midday';
  if (h < 18.25) return 'tamid_afternoon';
  return 'twilight';
}

// ---------------------------------------------------------------------------
// Strict Runtime Inbound Schema Validation (H3)
// ---------------------------------------------------------------------------

const ERA_ID_SET: ReadonlySet<string> = new Set(TEMPLE_ERA_IDS);
const MODE_SET: ReadonlySet<string> = new Set(['explore', 'walk', 'film']);
const LIGHTING_SET: ReadonlySet<string> = new Set(['tamid_morning', 'midday', 'tamid_afternoon', 'twilight', 'auto']);
const AMAH_SET: ReadonlySet<string> = new Set(['rav_chaim_naeh', 'rav_moshe_54', 'chazon_ish']);
const OPEN_MODAL_SET: ReadonlySet<string> = new Set([
  'account', 'search', 'listenIn', 'passport', 'source',
  'shittos', 'sources', 'avodah', 'views', 'settings', 'tour', 'eras', 'play',
]);
const QUALITY_SET: ReadonlySet<string> = new Set(['ultra_low', 'low', 'medium', 'high', 'ultra']);
const LOCOMOTION_SET: ReadonlySet<string> = new Set(['teleport', 'smooth']);
const HEIGHT_SET: ReadonlySet<string> = new Set(['standing', 'seated']);
const SNAP_SET: ReadonlySet<number> = new Set([0, 30, 45]);
const SHITTAH_KEY_SET: ReadonlySet<string> = new Set(SHITTAH_KEYS);
const SHITTAH_ALLOWED_VALUES: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  SHITTAH_CONTROLS.map((ctrl) => [ctrl.key, new Set<string>(ctrl.values as readonly string[])]),
);
const GUIDE_ID_SET: ReadonlySet<string> = new Set<string>([
  ...SEQUENCE_IDS,
  ...FESTIVAL_IDS,
]);

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isFiniteInRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

const isBoundedString = (v: unknown, maxLen: number, minLen = 0): v is string =>
  typeof v === 'string' && v.length >= minLen && v.length <= maxLen;

function parseVrPartial(obj: Record<string, unknown>): Partial<UeVrState> | null {
  const out: {
    active?: boolean;
    locomotion?: UeVrLocomotion;
    snapAngle?: UeVrSnapAngle;
    heightMode?: UeVrHeightMode;
    comfortVignette?: boolean;
    headsetName?: string;
    tabletVisible?: boolean;
  } = {};
  if (obj.active !== undefined) {
    if (typeof obj.active !== 'boolean') return null;
    out.active = obj.active;
  }
  if (obj.locomotion !== undefined) {
    if (typeof obj.locomotion !== 'string' || !LOCOMOTION_SET.has(obj.locomotion)) return null;
    out.locomotion = obj.locomotion as UeVrLocomotion;
  }
  if (obj.snapAngle !== undefined) {
    if (typeof obj.snapAngle !== 'number' || !SNAP_SET.has(obj.snapAngle)) return null;
    out.snapAngle = obj.snapAngle as UeVrSnapAngle;
  }
  if (obj.heightMode !== undefined) {
    if (typeof obj.heightMode !== 'string' || !HEIGHT_SET.has(obj.heightMode)) return null;
    out.heightMode = obj.heightMode as UeVrHeightMode;
  }
  if (obj.comfortVignette !== undefined) {
    if (typeof obj.comfortVignette !== 'boolean') return null;
    out.comfortVignette = obj.comfortVignette;
  }
  if (obj.headsetName !== undefined) {
    if (!isBoundedString(obj.headsetName, 128)) return null;
    out.headsetName = obj.headsetName;
  }
  if (obj.tabletVisible !== undefined) {
    if (typeof obj.tabletVisible !== 'boolean') return null;
    out.tabletVisible = obj.tabletVisible;
  }
  return out;
}

function parseCameraSync(raw: unknown): UeCameraSyncPayload | null {
  if (!isPlainObject(raw)) return null;
  const out: {
    x?: number;
    y?: number;
    z?: number;
    ueCm?: readonly [number, number, number];
    yaw?: number;
    yawDeg?: number;
    pitch?: number;
  } = {};
  for (const axis of ['x', 'y', 'z'] as const) {
    if (raw[axis] !== undefined) {
      if (!isFiniteInRange(raw[axis], -1e6, 1e6)) return null;
      out[axis] = raw[axis];
    }
  }
  if (raw.ueCm !== undefined) {
    if (
      !Array.isArray(raw.ueCm)
      || raw.ueCm.length !== 3
      || !raw.ueCm.every((n) => isFiniteInRange(n, -1e8, 1e8))
    ) {
      return null;
    }
    out.ueCm = [raw.ueCm[0] as number, raw.ueCm[1] as number, raw.ueCm[2] as number];
  }
  if (raw.yaw !== undefined) {
    if (!isFiniteInRange(raw.yaw, -1e4, 1e4)) return null;
    out.yaw = raw.yaw;
  }
  if (raw.yawDeg !== undefined) {
    if (!isFiniteInRange(raw.yawDeg, -1e5, 1e5)) return null;
    out.yawDeg = raw.yawDeg;
  }
  if (raw.pitch !== undefined) {
    if (!isFiniteInRange(raw.pitch, -1e4, 1e4)) return null;
    out.pitch = raw.pitch;
  }
  return out;
}

function parseZoneSync(raw: unknown): UeKedushahZoneSync | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (!isPlainObject(raw)) return undefined;
  if (!isBoundedString(raw.id, 128, 1)) return undefined;
  if (raw.level !== undefined && !isFiniteInRange(raw.level, 0, 20)) return undefined;
  if (raw.nameEn !== undefined && !isBoundedString(raw.nameEn, 160)) return undefined;
  if (raw.nameHe !== undefined && !isBoundedString(raw.nameHe, 160)) return undefined;
  return {
    id: raw.id,
    ...(raw.level !== undefined ? { level: raw.level } : {}),
    ...(raw.nameEn !== undefined ? { nameEn: raw.nameEn } : {}),
    ...(raw.nameHe !== undefined ? { nameHe: raw.nameHe } : {}),
  };
}

function parseShittahPatch(raw: unknown): Partial<ShittahOptions> | null {
  if (!isPlainObject(raw)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!SHITTAH_KEY_SET.has(k)) return null;
    if (!isBoundedString(v, 64, 1)) return null;
    const allowed = SHITTAH_ALLOWED_VALUES.get(k);
    if (!allowed || !allowed.has(v)) return null;
    out[k] = v;
  }
  return out as Partial<ShittahOptions>;
}

export function parseUeInboundEvent(raw: unknown): UeInboundEvent | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    if (raw.length === 0 || raw.length > 65536) return null;
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!isPlainObject(obj)) return null;
  const type = obj.type;
  if (typeof type !== 'string') return null;

  switch (type) {
    case 'pickSource': {
      if (!isBoundedString(obj.sourceId, 128, 1)) return null;
      return { type: 'pickSource', sourceId: obj.sourceId };
    }
    case 'toast': {
      if (!isBoundedString(obj.message, 512, 1) || obj.message.trim().length === 0) return null;
      if (obj.durationMs !== undefined && !isFiniteInRange(obj.durationMs, 0, 60000)) return null;
      return {
        type: 'toast',
        message: obj.message,
        ...(obj.durationMs !== undefined ? { durationMs: obj.durationMs } : {}),
      };
    }
    case 'openModal': {
      if (!isBoundedString(obj.name, 64, 1) || !OPEN_MODAL_SET.has(obj.name)) return null;
      if (obj.tab !== undefined && !isBoundedString(obj.tab, 64, 1)) return null;
      if (obj.sourceId !== undefined && !isBoundedString(obj.sourceId, 128, 1)) return null;
      return {
        type: 'openModal',
        name: obj.name,
        ...(obj.tab !== undefined ? { tab: obj.tab } : {}),
        ...(obj.sourceId !== undefined ? { sourceId: obj.sourceId } : {}),
      };
    }
    case 'rulerMeasurement': {
      if (obj.meters !== undefined && !isFiniteInRange(obj.meters, 0, 1e6)) return null;
      if (obj.amos !== undefined && !isFiniteInRange(obj.amos, 0, 1e6)) return null;
      if (obj.label !== undefined && !isBoundedString(obj.label, 256)) return null;
      if (obj.active !== undefined && typeof obj.active !== 'boolean') return null;
      if (obj.clear !== undefined && typeof obj.clear !== 'boolean') return null;
      return {
        type: 'rulerMeasurement',
        ...(obj.meters !== undefined ? { meters: obj.meters } : {}),
        ...(obj.amos !== undefined ? { amos: obj.amos } : {}),
        ...(obj.label !== undefined ? { label: obj.label } : {}),
        ...(obj.active !== undefined ? { active: obj.active } : {}),
        ...(obj.clear !== undefined ? { clear: obj.clear } : {}),
      };
    }
    case 'vrState': {
      const vr = parseVrPartial(obj);
      if (!vr) return null;
      return { type: 'vrState', ...vr };
    }
    case 'accountToken': {
      if (obj.token !== null && !isBoundedString(obj.token, 4096, 1)) return null;
      let apiBaseUrl: string | undefined;
      if (obj.apiBaseUrl !== undefined) {
        if (!isBoundedString(obj.apiBaseUrl, 256, 8) || !/^https?:\/\//i.test(obj.apiBaseUrl)) return null;
        apiBaseUrl = obj.apiBaseUrl;
      }
      let user: { readonly name?: string; readonly email?: string } | undefined;
      if (obj.user !== undefined) {
        if (!isPlainObject(obj.user)) return null;
        if (obj.user.name !== undefined && !isBoundedString(obj.user.name, 160)) return null;
        if (obj.user.email !== undefined && !isBoundedString(obj.user.email, 254)) return null;
        user = {
          ...(obj.user.name !== undefined ? { name: obj.user.name } : {}),
          ...(obj.user.email !== undefined ? { email: obj.user.email } : {}),
        };
      }
      return {
        type: 'accountToken',
        token: obj.token,
        ...(apiBaseUrl !== undefined ? { apiBaseUrl } : {}),
        ...(user !== undefined ? { user } : {}),
      };
    }
    case 'stateSync': {
      const out: Record<string, unknown> = { type: 'stateSync' };
      if (obj.era !== undefined) {
        if (typeof obj.era !== 'string' || !ERA_ID_SET.has(obj.era)) return null;
        out.era = obj.era;
      }
      if (obj.mode !== undefined) {
        if (typeof obj.mode !== 'string' || !MODE_SET.has(obj.mode)) return null;
        out.mode = obj.mode;
      }
      if (obj.solarHour !== undefined) {
        if (!isFiniteInRange(obj.solarHour, 0, 24)) return null;
        out.solarHour = obj.solarHour;
      }
      if (obj.lighting !== undefined) {
        if (typeof obj.lighting !== 'string' || !LIGHTING_SET.has(obj.lighting)) return null;
        out.lighting = obj.lighting;
      }
      if (obj.timelapse !== undefined) {
        if (typeof obj.timelapse !== 'boolean') return null;
        out.timelapse = obj.timelapse;
      }
      if (obj.shittah !== undefined) {
        const patch = parseShittahPatch(obj.shittah);
        if (!patch) return null;
        out.shittah = patch;
      }
      if (obj.amahStandard !== undefined) {
        if (typeof obj.amahStandard !== 'string' || !AMAH_SET.has(obj.amahStandard)) return null;
        out.amahStandard = obj.amahStandard;
      }
      for (const flag of ['cutaway', 'ruler', 'subterranean', 'kedushah', 'labels', 'showPeople', 'showKohanim', 'showOtherPeople', 'sequencePlaying'] as const) {
        if (obj[flag] !== undefined) {
          if (typeof obj[flag] !== 'boolean') return null;
          out[flag] = obj[flag];
        }
      }
      if (obj.quality !== undefined) {
        if (typeof obj.quality !== 'string' || !QUALITY_SET.has(obj.quality)) return null;
        out.quality = obj.quality;
      }
      if (obj.lang !== undefined) {
        if (typeof obj.lang !== 'string' || !isLang(obj.lang)) return null;
        out.lang = obj.lang;
      }
      if (obj.camera !== undefined) {
        const cam = parseCameraSync(obj.camera);
        if (!cam) return null;
        out.camera = cam;
      }
      if (obj.kedushahZone !== undefined) {
        const zone = parseZoneSync(obj.kedushahZone);
        if (zone === undefined) return null;
        out.kedushahZone = zone;
      }
      if (obj.fps !== undefined) {
        if (!isFiniteInRange(obj.fps, 0, 1000)) return null;
        out.fps = obj.fps;
      }
      if (obj.packVersion !== undefined) {
        if (!isBoundedString(obj.packVersion, 64)) return null;
        out.packVersion = obj.packVersion;
      }
      if (obj.sequenceId !== undefined) {
        if (obj.sequenceId !== null && (!isBoundedString(obj.sequenceId, 64, 1) || !GUIDE_ID_SET.has(obj.sequenceId))) {
          return null;
        }
        out.sequenceId = obj.sequenceId;
      }
      if (obj.stageIndex !== undefined) {
        if (!isFiniteInRange(obj.stageIndex, 0, 200) || !Number.isInteger(obj.stageIndex)) return null;
        out.stageIndex = obj.stageIndex;
      }
      if (obj.sequenceTime !== undefined) {
        if (!isFiniteInRange(obj.sequenceTime, 0, 86400)) return null;
        out.sequenceTime = obj.sequenceTime;
      }
      if (obj.vr !== undefined) {
        if (!isPlainObject(obj.vr)) return null;
        const vr = parseVrPartial(obj.vr);
        if (!vr) return null;
        out.vr = vr;
      }
      return out as unknown as UeStateSyncEvent;
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Global window bridge typings
// ---------------------------------------------------------------------------

export interface UeMikdashNativeObject {
  send?: (json: string) => void;
  sendmessage?: (json: string) => void;
  postmessage?: (json: string) => void;
  emit?: (json: string) => void;
}

export interface UeBridgeHostWindow {
  ue?: { mikdash?: UeMikdashNativeObject };
  chrome?: { webview?: { postMessage?: (json: string) => void } };
  mikdashUeEmit?: (payload: UeOutboundPayload) => UeOutboundMessage | null;
  __mikdashUeReceive?: (raw: string | UeInboundEvent) => boolean;
  __mikdashUeOutbox?: UeOutboundMessage[];
  __mikdashUeBridge?: UeHudBridge;
  dispatchEvent?: (event: Event) => boolean;
}

// ---------------------------------------------------------------------------
// UeHudBridge
// ---------------------------------------------------------------------------

export class UeHudBridge {
  private readonly host: UeBridgeHostWindow;
  private readonly listeners = new Set<UeInboundListener>();
  private readonly outbox: UeOutboundMessage[] = [];
  private readonly maxOutbox: number;
  private remoteSyncDepth = 0;
  private lastPointerOver: boolean | null = null;
  private lastModalOpen: boolean | null = null;
  private disposed = false;

  constructor(host: UeBridgeHostWindow = (typeof window !== 'undefined' ? (window as unknown as UeBridgeHostWindow) : {}), maxOutbox = 250) {
    this.host = host;
    this.maxOutbox = maxOutbox;
    this.host.__mikdashUeOutbox = this.outbox;
    this.host.mikdashUeEmit = (payload) => this.emit(payload);
    this.host.__mikdashUeReceive = (raw) => this.receive(raw);
    this.host.__mikdashUeBridge = this;
  }

  /** True while applying a `stateSync` / `vrState` from UE5 so local UI updates never echo back. */
  get isApplyingRemoteSync(): boolean {
    return this.remoteSyncDepth > 0;
  }

  /** Run `fn` while suppressing outbound bridge echoes. */
  withRemoteSync<T>(fn: () => T): T {
    this.remoteSyncDepth++;
    try {
      return fn();
    } finally {
      this.remoteSyncDepth = Math.max(0, this.remoteSyncDepth - 1);
    }
  }

  /** Transport currently bound by the host environment. */
  get transport(): 'ue' | 'webview2' | 'queue' {
    const mikdash = this.host.ue?.mikdash;
    if (mikdash && (typeof mikdash.send === 'function' || typeof mikdash.sendmessage === 'function' || typeof mikdash.postmessage === 'function' || typeof mikdash.emit === 'function')) {
      return 'ue';
    }
    if (typeof this.host.chrome?.webview?.postMessage === 'function') return 'webview2';
    return 'queue';
  }

  /** Subscribe to validated inbound events from UE5 C++. */
  onReceive(listener: UeInboundListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Recent outbound messages emitted during this session (for Playwright & diagnostics). */
  getOutbox(): readonly UeOutboundMessage[] {
    return this.outbox;
  }

  clearOutbox(): void {
    this.outbox.length = 0;
  }

  /** Emit a versioned JSON command to UE5. Returns null when suppressed by remote sync or disposed. */
  emit(payload: UeOutboundPayload, opts?: { force?: boolean }): UeOutboundMessage | null {
    if (this.disposed) return null;
    if (this.remoteSyncDepth > 0 && !opts?.force) return null;

    const envelope: UeOutboundMessage = { v: UE_BRIDGE_PROTOCOL_VERSION, ...payload };
    this.outbox.push(envelope);
    if (this.outbox.length > this.maxOutbox) this.outbox.splice(0, this.outbox.length - this.maxOutbox);

    const json = JSON.stringify(envelope);
    const mikdash = this.host.ue?.mikdash;
    let delivered = false;
    if (mikdash) {
      const fn = mikdash.send ?? mikdash.sendmessage ?? mikdash.postmessage ?? mikdash.emit;
      if (typeof fn === 'function') {
        try {
          fn.call(mikdash, json);
          delivered = true;
        } catch (err) {
          console.error('[ue-hud-bridge] window.ue.mikdash send failed:', err);
        }
      }
    }
    if (!delivered && typeof this.host.chrome?.webview?.postMessage === 'function') {
      try {
        this.host.chrome.webview.postMessage(json);
      } catch (err) {
        console.error('[ue-hud-bridge] chrome.webview.postMessage failed:', err);
      }
    }
    if (typeof CustomEvent === 'function' && typeof this.host.dispatchEvent === 'function') {
      try {
        this.host.dispatchEvent(new CustomEvent('mikdash:ue-emit', { detail: envelope }));
      } catch {
        // Non-browser test hosts may omit CustomEvent dispatch.
      }
    }
    return envelope;
  }

  /**
   * Deduplicated `pointerOverUi` emission so UE5 toggles cursor/camera pass-through cleanly.
   * Tracks transitions on BOTH `over` AND `modalOpen` (M1 fix).
   */
  setPointerOverUi(over: boolean, modalOpen = false): UeOutboundMessage | null {
    const modal = Boolean(modalOpen);
    const effective = Boolean(over || modal);
    if (this.lastPointerOver === effective && this.lastModalOpen === modal) return null;
    this.lastPointerOver = effective;
    this.lastModalOpen = modal;
    return this.emit(
      { type: 'pointerOverUi', over: effective, modalOpen: modal },
      { force: true },
    );
  }

  get pointerOverUi(): boolean {
    return this.lastPointerOver ?? false;
  }

  get pointerModalOpen(): boolean {
    return this.lastModalOpen ?? false;
  }

  /** Deliver a strictly validated inbound message from UE5 C++ (`window.__mikdashUeReceive`). */
  receive(raw: string | UeInboundEvent): boolean {
    if (this.disposed) return false;
    const event = parseUeInboundEvent(raw);
    if (!event) return false;
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (err) {
        console.error('[ue-hud-bridge] inbound handler failed:', err);
      }
    }
    return true;
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    if (this.host.__mikdashUeBridge === this) {
      delete this.host.__mikdashUeBridge;
      delete this.host.mikdashUeEmit;
      delete this.host.__mikdashUeReceive;
    }
  }
}
