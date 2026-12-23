/**
 * Zero-Three.js flythrough shim for the UE5 HUD bundle.
 *
 * Replaces `src/cinematic/flythrough.ts` via Vite alias in `vite.ue-hud.config.ts`:
 *  - Provides ancestor-aware `isElementActuallyVisible`, `topDialog`, `sceneKeysBlocked`,
 *    `cameraMoveKeysBlocked`, `filmDuration`, `filmChapters`, `chapterAt`, `lightingAt`,
 *    `nightAmountAt` with zero Three.js imports.
 *  - Provides `UeFilmController` implementing the exact `CinematicFlythrough` interface consumed
 *    by `TempleHUD` and `HudDrawers`, forwarding camera, mode, walk, seek, POI, and minimap
 *    travel actions directly through `UeHudBridge` (with `suppressNextFlyToView` dedup for M3).
 */
import { FLYTHROUGH_CHAPTERS, FLYTHROUGH_SECONDS, POI_LIST, type FlythroughChapter, type Vec3 } from '../../data/dimensions';
import { ERA_FILMS, type EraFilmChapter, type TempleEraId } from '../../data/eras';
import { lightingPresetForHour, type UeCameraMode, type UeHudBridge, type UeLightingPreset } from '../bridge';

export type CameraMode = 'cinematic' | 'explore';
export type WalkPerspective = 'first_person' | 'overhead';
export type LightingChoice = Exclude<UeLightingPreset, 'auto'> | 'auto';
export type FilmChapter = FlythroughChapter | EraFilmChapter;

export const filmDuration = (era: TempleEraId = 'bayis_shlishi'): number =>
  (era === 'bayis_shlishi' ? FLYTHROUGH_SECONDS : ERA_FILMS[era].duration);

export const filmChapters = (era: TempleEraId = 'bayis_shlishi'): readonly FilmChapter[] =>
  (era === 'bayis_shlishi' ? FLYTHROUGH_CHAPTERS : ERA_FILMS[era].chapters);

export function chapterAt(seconds: number, era: TempleEraId = 'bayis_shlishi'): FilmChapter {
  const chapters = filmChapters(era);
  const clamped = Math.max(0, seconds);
  for (let i = chapters.length - 1; i >= 0; i--) {
    const ch = chapters[i]!;
    if (clamped >= ch.start) return ch;
  }
  return chapters[0]!;
}

export function nightAmountAt(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5 || h >= 20) return 1;
  if (h >= 7 && h <= 18) return 0;
  if (h < 7) return Math.max(0, Math.min(1, (7 - h) / 2));
  return Math.max(0, Math.min(1, (h - 18) / 2));
}

export function lightingAt(_seconds: number, _era: TempleEraId = 'bayis_shlishi'): Exclude<UeLightingPreset, 'auto'> {
  return 'midday';
}

/**
 * Strict ancestor-aware visibility check (C1 fix).
 * Returns false whenever `el` or any ancestor up to `document.documentElement` is
 * `hidden`, `inert`, `display: none`, `visibility: hidden/collapse`, `opacity: 0`,
 * or has a zero-area layout box.
 */
export function isElementActuallyVisible(el: Element | null | undefined): boolean {
  if (!el || !el.isConnected || typeof window === 'undefined') return false;
  let cur: Element | null = el;
  while (cur && cur !== document.documentElement) {
    const htmlEl = cur as HTMLElement;
    if (htmlEl.hidden || htmlEl.inert || cur.hasAttribute('hidden') || cur.hasAttribute('inert')) return false;
    const style = window.getComputedStyle(cur);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
    const op = Number(style.opacity);
    if (Number.isFinite(op) && op <= 0.001 && !cur.classList.contains('is-open')) return false;
    cur = cur.parentElement;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0.5 && rect.height > 0.5;
}

export function topDialog(): Element | undefined {
  if (typeof document === 'undefined') return undefined;
  const nativeModal = document.querySelector('dialog:modal');
  if (nativeModal && isElementActuallyVisible(nativeModal)) return nativeModal;
  const modals = [...document.querySelectorAll('[aria-modal="true"]')]
    .filter((el) => isElementActuallyVisible(el));
  return modals.at(-1);
}

function holdsKeys(target: Element, controls: string): boolean {
  const control = target.closest(controls);
  if (!control || !isElementActuallyVisible(control)) return false;
  if (control.closest('.hud-drawer') && !control.closest('.hud.has-drawer')) return false;
  return true;
}

export function sceneKeysBlocked(event?: KeyboardEvent): boolean {
  if (typeof document === 'undefined') return false;
  const target = event?.target ?? document.activeElement;
  return !!(event?.defaultPrevented
    || (target instanceof Element && holdsKeys(target, 'input, textarea, select, [contenteditable]'))
    || document.querySelector('.hud.has-drawer, .hud.has-more')
    || topDialog());
}

export function cameraMoveKeysBlocked(event?: KeyboardEvent): boolean {
  if (event?.defaultPrevented) return true;
  if (typeof document === 'undefined') return false;
  const target = event?.target ?? document.activeElement;
  if (target instanceof Element) {
    if (holdsKeys(target, 'input, textarea, select, [contenteditable], [role="slider"], [role="combobox"], [role="listbox"]')) return true;
    if (event?.code?.startsWith('Arrow') && holdsKeys(target, '[role="tablist"], [role="tab"], [role="radiogroup"], [role="radio"], [role="menu"], [role="menuitemradio"]')) return true;
  }
  if (document.body.classList.contains('has-search') || document.querySelector('.hud.has-more') || topDialog()) return true;
  if (document.querySelector('.hud.has-drawer')) {
    const compactDrawer = window.matchMedia('(max-width: 899px)').matches || window.matchMedia('(max-height: 500px)').matches;
    if (compactDrawer) return true;
  }
  return false;
}

export interface UeFilmControllerOptions {
  readonly bridge: UeHudBridge;
  readonly initialEra?: TempleEraId;
  readonly initialSolarHour?: number;
  readonly onChange?: () => void;
}

/**
 * Lightweight zero-Three.js stand-in for `CinematicFlythrough` that owns HUD film/mode state
 * and forwards every navigation request to UE5 via `UeHudBridge`.
 */
export class UeFilmController {
  private readonly bridge: UeHudBridge;
  private readonly onChange?: () => void;
  private era: TempleEraId;
  private _mode: CameraMode = 'explore';
  private _walking = false;
  private _playing = false;
  private _time = 0;
  private _solarHour: number;
  private _manualSolarHour: number | null = null;
  private _lighting: LightingChoice = 'midday';
  private _activePoi: string | null = null;
  private _viewSerial = 1;
  private lastStickX = 0;
  private lastStickY = 0;
  private suppressFlyToViewUntil = 0;

  constructor(options: UeFilmControllerOptions) {
    this.bridge = options.bridge;
    this.onChange = options.onChange;
    this.era = options.initialEra ?? 'bayis_shlishi';
    this._solarHour = options.initialSolarHour ?? 12;
    this._lighting = lightingPresetForHour(this._solarHour);
  }

  get chapters(): readonly FilmChapter[] { return filmChapters(this.era); }
  get duration(): number { return filmDuration(this.era); }
  get mode(): CameraMode { return this._mode; }
  get walking(): boolean { return this._walking; }
  get playing(): boolean { return this._playing; }
  get time(): number { return this._time; }
  get solarHour(): number { return this._solarHour; }
  get manualSolarHour(): number | null { return this._manualSolarHour; }
  get lighting(): LightingChoice { return this._lighting; }
  get activePoi(): string | null { return this._activePoi; }
  get viewSerial(): number { return this._viewSerial; }

  get ueMode(): UeCameraMode {
    if (this._mode === 'cinematic') return 'film';
    return this._walking ? 'walk' : 'explore';
  }

  /** Suppress generic `flyToView` emission when a semantic `flyToSource` already handles the same click (M3). */
  suppressNextFlyToView(windowMs = 50): void {
    this.suppressFlyToViewUntil = performance.now() + windowMs;
  }

  private consumeFlyToViewSuppression(): boolean {
    if (this.suppressFlyToViewUntil > 0 && performance.now() <= this.suppressFlyToViewUntil) {
      this.suppressFlyToViewUntil = 0;
      return true;
    }
    this.suppressFlyToViewUntil = 0;
    return false;
  }

  getCurrentChapter(): FilmChapter {
    return chapterAt(this._time, this.era);
  }

  setEra(era: TempleEraId): void {
    if (this.era === era) return;
    this.era = era;
    this._time = 0;
    this._activePoi = null;
    this._viewSerial++;
  }

  setMode(mode: CameraMode): void {
    const prevUe = this.ueMode;
    this._mode = mode;
    if (mode === 'cinematic') {
      this._walking = false;
    } else {
      this._playing = false;
    }
    this._viewSerial++;
    const nextUe = this.ueMode;
    if (nextUe !== prevUe) {
      this.bridge.emit({ type: 'setMode', mode: nextUe });
    }
    this.onChange?.();
  }

  setWalking(on: boolean): void {
    const prevUe = this.ueMode;
    this._walking = Boolean(on);
    if (this._walking && this._mode !== 'explore') {
      this._mode = 'explore';
      this._playing = false;
    }
    this._viewSerial++;
    const nextUe = this.ueMode;
    if (nextUe !== prevUe) {
      this.bridge.emit({ type: 'setMode', mode: nextUe });
    }
    this.onChange?.();
  }

  /** Apply an inbound UE5 mode update (`explore` | `walk` | `film`) without echoing. */
  applyRemoteMode(mode: UeCameraMode): void {
    this._mode = mode === 'film' ? 'cinematic' : 'explore';
    this._walking = mode === 'walk';
    if (mode !== 'film') this._playing = false;
  }

  toggle(): void {
    if (this._mode !== 'cinematic') {
      this.setMode('cinematic');
    }
    this._playing = !this._playing;
    this.bridge.emit({ type: 'filmCommand', action: this._playing ? 'play' : 'pause', time: this._time });
    this.onChange?.();
  }

  seek(seconds: number): void {
    const clamped = Math.max(0, Math.min(this.duration, Number.isFinite(seconds) ? seconds : 0));
    this._time = clamped;
    this.bridge.emit({ type: 'filmCommand', action: 'seek', time: clamped });
    this.onChange?.();
  }

  step(dt: number): void {
    if (this._mode === 'cinematic' && this._playing && Number.isFinite(dt) && dt > 0) {
      this._time = (this._time + dt) % Math.max(1, this.duration);
    }
  }

  setStick(x: number, y: number): void {
    const rx = x === 0 ? 0 : Math.round(x * 1000) / 1000;
    const ry = y === 0 ? 0 : Math.round(y * 1000) / 1000;
    if (rx === this.lastStickX && ry === this.lastStickY) return;
    this.lastStickX = rx;
    this.lastStickY = ry;
    this.bridge.emit({ type: 'filmCommand', action: 'stick', x: rx, y: ry });
  }

  setSolarHour(hour: number | null): void {
    if (hour === null) {
      this._manualSolarHour = null;
      return;
    }
    const clamped = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12));
    this._solarHour = clamped;
    this._manualSolarHour = clamped;
    this._lighting = lightingPresetForHour(clamped);
  }

  setLighting(preset: LightingChoice): void {
    this._lighting = preset;
  }

  flyTo(posMeters: Vec3, targetMeters: Vec3, fov?: number): void {
    this._activePoi = null;
    this._mode = 'explore';
    this._playing = false;
    this._viewSerial++;
    if (!this.consumeFlyToViewSuppression()) {
      this.bridge.emit({
        type: 'flyToView',
        viewId: `camera:${this._viewSerial}`,
        kind: 'camera',
        cameraMeters: {
          pos: [posMeters[0], posMeters[1], posMeters[2]],
          target: [targetMeters[0], targetMeters[1], targetMeters[2]],
          ...(fov !== undefined ? { fov } : {}),
        },
      });
    }
    this.onChange?.();
  }

  flyToPoi(id: string): void {
    const poi = POI_LIST.find((p) => p.id === id);
    this._activePoi = poi ? poi.id : null;
    this._mode = 'explore';
    this._playing = false;
    this._viewSerial++;
    if (!this.consumeFlyToViewSuppression()) {
      this.bridge.emit({
        type: 'flyToView',
        viewId: id,
        kind: 'poi',
      });
    }
    this.onChange?.();
  }

  travelTo(xMeters: number, zMeters: number): void {
    this._activePoi = null;
    this._mode = 'explore';
    this._playing = false;
    this._viewSerial++;
    this.bridge.emit({
      type: 'flyToView',
      viewId: `minimap:${Math.round(xMeters)},${Math.round(zMeters)}`,
      kind: 'minimap',
      targetMeters: [xMeters, zMeters],
    });
    this.onChange?.();
  }
}

export { UeFilmController as CinematicFlythrough };
