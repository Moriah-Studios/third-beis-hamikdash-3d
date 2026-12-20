/**
 * Pointer input on the scene: a hover label, and a click that opens the sources
 * of what it hits. It never stops an event, so orbit and zoom work as before.
 */
import type { PickHit, SourcePicker } from '../engine/sourcePicker';

/** A press that moves further than this, in CSS pixels, is a drag. Fingers wander more than a mouse. */
const CLICK_SLOP = { mouse: 5, touch: 10 } as const;
/** Shortest time between two hover searches, in milliseconds. */
const HOVER_INTERVAL = 90;

export interface SceneInspectorOptions {
  canvas: HTMLCanvasElement;
  picker: SourcePicker;
  /** False while nothing may be inspected: other HUD modes and camera flights. */
  active(): boolean;
  hover(id: string | null, x: number, y: number, personKey?: string): void;
  open(id: string, personKey?: string): void;
}

export class SceneInspector {
  private readonly options: SceneInspectorOptions;
  private readonly listeners = new AbortController();
  private press: { id: number; x: number; y: number; moved: boolean } | null = null;
  private readonly pointer = { x: 0, y: 0 };
  private inside = false;
  private timer = 0;
  private nextSearch = 0;
  private hovered = false;

  constructor(options: SceneInspectorOptions) {
    this.options = options;
    const { canvas } = options;
    const { signal } = this.listeners;
    canvas.addEventListener('pointerdown', (e) => {
      this.clear();
      // A second finger means a pinch.
      this.press = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false } : null;
    }, { signal });
    canvas.addEventListener('pointermove', (e) => this.onMove(e), { signal });
    canvas.addEventListener('pointerup', (e) => this.onUp(e), { signal });
    canvas.addEventListener('pointercancel', () => (this.press = null), { signal });
    canvas.addEventListener('pointerleave', () => {
      this.inside = false;
      this.clear();
    }, { signal });
    canvas.addEventListener('wheel', () => this.clear(), { signal, passive: true });
  }

  /** Call when the view has changed under a pointer that stands still. */
  viewMoved(): void {
    if (this.inside && !this.press) this.schedule();
  }

  dispose(): void {
    this.listeners.abort();
    this.inside = false;
    this.clear();
  }

  private onMove(event: PointerEvent): void {
    const { press } = this;
    if (press && event.pointerId === press.id) {
      const slop = event.pointerType === 'touch' ? CLICK_SLOP.touch : CLICK_SLOP.mouse;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= slop) press.moved = true;
    }
    if (event.pointerType === 'touch') return;
    this.inside = true;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    if (event.buttons === 0) this.schedule();
  }

  private onUp(event: PointerEvent): void {
    const { press } = this;
    if (!press || event.pointerId !== press.id) return;
    this.press = null;
    if (press.moved || !this.options.active()) return;
    const hit = this.search(event.clientX, event.clientY);
    if (hit) this.options.open(hit.sourceId, hit.personKey);
  }

  private schedule(): void {
    if (this.timer) return;
    this.timer = window.setTimeout(this.inspect, Math.max(0, this.nextSearch - performance.now()));
  }

  private readonly inspect = (): void => {
    this.timer = 0;
    if (!this.inside || this.press || !this.options.active()) return this.clear();
    const { x, y } = this.pointer;
    const start = performance.now();
    const hit = this.search(x, y);
    const end = performance.now();
    // On a slow machine, spend no more than a quarter of the time on hover.
    this.nextSearch = end + Math.max(HOVER_INTERVAL, (end - start) * 3);
    this.hovered = hit !== null;
    this.options.canvas.style.cursor = hit ? 'pointer' : '';
    this.options.hover(hit?.sourceId ?? null, x, y, hit?.personKey);
  };

  private search(x: number, y: number): PickHit | null {
    const box = this.options.canvas.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    return this.options.picker.pickHit(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2);
  }

  private clear(): void {
    window.clearTimeout(this.timer);
    this.timer = 0;
    if (!this.hovered) return;
    this.hovered = false;
    this.options.canvas.style.cursor = '';
    this.options.hover(null, 0, 0);
  }
}
