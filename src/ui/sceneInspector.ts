/**
 * Pointer input on the scene: a hover label, and a click that opens the sources
 * of what it hits. It never stops an event, so orbit and zoom work as before.
 */
import type { SourcePicker } from '../engine/sourcePicker';

/** A press that moves further than this, in CSS pixels, is a drag. Fingers wander more than a mouse. */
const CLICK_SLOP = { mouse: 5, touch: 10 } as const;
/** Shortest time between two hover searches, in milliseconds. */
const HOVER_INTERVAL = 90;

export interface SceneInspectorOptions {
  canvas: HTMLCanvasElement;
  picker: SourcePicker;
  /** False while nothing may be inspected: other HUD modes and camera flights. */
  active(): boolean;
  hover(id: string | null, x: number, y: number): void;
  open(id: string): void;
}

export class SceneInspector {
  private readonly options: SceneInspectorOptions;
  private readonly listeners = new AbortController();
  private press: { id: number; x: number; y: number; moved: boolean } | null = null;
  private pointer: { x: number; y: number } | null = null;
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
      this.pointer = null;
      this.clear();
    }, { signal });
    canvas.addEventListener('wheel', () => this.clear(), { signal, passive: true });
  }

  /** Call when the view has changed under a pointer that stands still. */
  viewMoved(): void {
    if (this.pointer && !this.press) this.schedule();
  }

  dispose(): void {
    this.listeners.abort();
    window.clearTimeout(this.timer);
  }

  private onMove(event: PointerEvent): void {
    const { press } = this;
    if (press && event.pointerId === press.id) {
      const slop = event.pointerType === 'touch' ? CLICK_SLOP.touch : CLICK_SLOP.mouse;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= slop) press.moved = true;
    }
    if (event.pointerType === 'touch') return;
    this.pointer = { x: event.clientX, y: event.clientY };
    if (event.buttons === 0) this.schedule();
  }

  private onUp(event: PointerEvent): void {
    const { press } = this;
    if (!press || event.pointerId !== press.id) return;
    this.press = null;
    if (press.moved || !this.options.active()) return;
    const id = this.search(event.clientX, event.clientY);
    if (id) this.options.open(id);
  }

  private schedule(): void {
    if (this.timer) return;
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      const { pointer } = this;
      if (!pointer || this.press || !this.options.active()) {
        this.clear();
        return;
      }
      const start = performance.now();
      const id = this.search(pointer.x, pointer.y);
      const end = performance.now();
      // On a slow machine, spend no more than a quarter of the time on hover.
      this.nextSearch = end + Math.max(HOVER_INTERVAL, (end - start) * 3);
      this.hovered = id !== null;
      this.options.canvas.style.cursor = id ? 'pointer' : '';
      this.options.hover(id, pointer.x, pointer.y);
    }, Math.max(0, this.nextSearch - performance.now()));
  }

  private search(x: number, y: number): string | null {
    const box = this.options.canvas.getBoundingClientRect();
    return this.options.picker.pick(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2);
  }

  private clear(): void {
    if (!this.hovered) return;
    this.hovered = false;
    this.options.canvas.style.cursor = '';
    this.options.hover(null, 0, 0);
  }
}
