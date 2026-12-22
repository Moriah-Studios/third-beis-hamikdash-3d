/**
 * The first visit: four short cards over the scene, each beside the part of the interface that it speaks of.
 *
 * The card never blocks the scene. While it stands, the viewer can drag, zoom and click as usual. It steps aside for
 * as long as a drawer, a window, a story or the film is open, and comes back at the same step. Skip, the last button
 * and Escape end it, and the browser remembers that.
 */
import { isRtlLang } from '../data/i18n';
import type { Lang } from '../data/i18n';
import { t } from './sourcesView';

export const WALKTHROUGH_KEY = 'mikdash_walkthrough_v1';

/** After entry the scene settles for this long before the first card. */
const START_DELAY_MS = 500;
/** How often the card looks whether its place is free. Nothing runs once the walkthrough has ended. */
const WATCH_MS = 250;
const EDGE = 12;
const GAP = 14;
const RING_PAD = 4;
/** These move the camera or the walker in free explore. They reach the scene while the card is up. */
const MOVE_CODES: ReadonlySet<string> = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ShiftLeft', 'ShiftRight']);
/** An address that opens one of these has a purpose of its own. */
const OWN_PURPOSE = ['shiur', 'inspect', 'keilim', 'source', 'guide', 'story', 'playthrough', 'tour', 'verify_email', 'reset_password'] as const;

interface Step {
  readonly title: string;
  readonly body: string;
  /** Parts of the HUD that the step speaks of. The first entry with something in view gets the ring. */
  readonly targets: readonly string[];
}

const MENU = '[data-rail="explore"]';
const STEPS: readonly Step[] = [
  { title: 'walkthroughExploreTitle', body: 'walkthroughExploreBody', targets: ['.hud-modes button', MENU] },
  { title: 'walkthroughErasTitle', body: 'walkthroughErasBody', targets: [MENU, '[data-rail="shittos"]'] },
  { title: 'walkthroughAvodahTitle', body: 'walkthroughAvodahBody', targets: ['[data-rail="avodah"]', MENU] },
  { title: 'walkthroughCutawayTitle', body: 'walkthroughCutawayBody', targets: ['[data-rail="views"]', MENU] },
];

export interface WalkthroughCounts {
  readonly eras: number;
  readonly shittos: number;
  readonly stories: number;
}

export interface WalkthroughOptions {
  readonly lang: Lang;
  /** Read from the data, so that the cards never state an old number. */
  readonly counts: WalkthroughCounts;
  /** Root of the interface, where the parts with a ring are looked up. */
  readonly root: ParentNode;
  /** Put the node over the scene. The HUD keeps it when it writes itself anew. */
  mount(node: HTMLElement): void;
  /** True while the scene is free to explore, with nothing open over it. */
  clear(): boolean;
  /** True once the camera has come to rest. Only the first card waits for it. */
  settled(): boolean;
  /** True on foot, where the arrows move and turn the walker and not the cards. */
  walking(): boolean;
}

/** False for returning visitors, and for an address that captures the scene or opens an activity. */
export function offersWalkthrough(params: URLSearchParams): boolean {
  if (params.get('deterministic') === '1' || params.get('capture') === '1') return false;
  if (params.has('hud') && params.get('hud') !== 'full') return false;
  if (OWN_PURPOSE.some((name) => params.has(name))) return false;
  try {
    return window.localStorage.getItem(WALKTHROUGH_KEY) !== 'done';
  } catch {
    // Without storage the walkthrough would come back at every visit.
    return false;
  }
}

export class Walkthrough {
  readonly element = document.createElement('div');
  private readonly options: WalkthroughOptions;
  private readonly listeners = new AbortController();
  private readonly ring = document.createElement('div');
  private readonly card = document.createElement('section');
  private lang: Lang;
  private step = 0;
  private timer = 0;
  private startAt = 0;
  private started = false;
  private visible = false;
  private placed = '';
  private returnFocus: HTMLElement | null = null;

  constructor(options: WalkthroughOptions) {
    this.options = options;
    this.lang = options.lang;
    this.element.className = 'onb';
    this.element.hidden = true;
    this.element.inert = true;
    this.ring.className = 'onb-ring';
    this.ring.setAttribute('aria-hidden', 'true');
    this.card.className = 'onb-card';
    this.card.tabIndex = -1;
    this.card.setAttribute('role', 'dialog');
    this.card.setAttribute('aria-labelledby', 'onb-title');
    this.card.setAttribute('aria-describedby', 'onb-body');
    this.card.innerHTML = `
<div class="onb-text" aria-live="polite">
  <h2 class="onb-title" id="onb-title"></h2>
  <p class="onb-body" id="onb-body"></p>
</div>
<footer class="onb-foot">
  <button type="button" class="hud-button onb-skip" data-onb="skip"></button>
  <span class="onb-dots" role="img">${STEPS.map(() => '<i></i>').join('')}</span>
  <button type="button" class="hud-button" data-onb="back"></button>
  <button type="button" class="hud-button onb-next" data-onb="next"></button>
</footer>`;
    this.element.append(this.ring, this.card);
    this.render();

    const { signal } = this.listeners;
    this.card.addEventListener('click', (event) => {
      const action = (event.target as Element).closest<HTMLElement>('[data-onb]')?.dataset.onb;
      if (action === 'skip') this.finish();
      else if (action === 'back') this.go(-1);
      else if (action === 'next') this.go(1);
    }, { signal });
    window.addEventListener('keydown', (event) => this.onKey(event), { signal, capture: true });
    window.addEventListener('resize', () => this.watch(), { signal });
    // A press may open a drawer or a window. The card makes room at once, after the press has done its work.
    window.addEventListener('click', () => { if (this.started) window.setTimeout(() => this.watch()); }, { signal });
    options.mount(this.element);
  }

  get running(): boolean { return this.timer !== 0; }

  /** Offer the walkthrough as soon as the scene is free. */
  arm(): void {
    if (!this.running) this.run(START_DELAY_MS);
  }

  /** Show it again from the first step, for a visitor who asked. */
  replay(): void {
    this.run(0);
    this.started = true;
    this.watch();
  }

  setLanguage(lang: Lang): void {
    this.lang = lang;
    this.render();
    this.placed = '';
    this.watch();
  }

  dispose(): void {
    this.listeners.abort();
    this.stop();
    document.body.classList.remove('has-walkthrough');
    this.element.remove();
  }

  private run(delay: number): void {
    this.stop();
    this.step = 0;
    this.startAt = performance.now() + delay;
    this.render();
    this.timer = window.setInterval(() => this.watch(), WATCH_MS);
  }

  private stop(): void {
    window.clearInterval(this.timer);
    this.timer = 0;
    this.started = false;
    this.setVisible(false);
    this.returnFocus = null;
  }

  private finish(): void {
    try {
      window.localStorage.setItem(WALKTHROUGH_KEY, 'done');
    } catch {
      // Without storage it only ends for this visit.
    }
    this.stop();
  }

  private go(delta: number): void {
    const next = this.step + delta;
    if (next >= STEPS.length) {
      this.finish();
      return;
    }
    if (next < 0) return;
    this.step = next;
    this.render();
    this.place();
  }

  /** Bring the card up, take it away or move it, as the interface under it changes. */
  private watch(): void {
    if (!this.running) return;
    const { options } = this;
    if (!this.started) {
      if (performance.now() < this.startAt || !options.clear() || !options.settled()) return;
      this.started = true;
    }
    this.setVisible(options.clear());
    if (this.visible) this.place();
  }

  private setVisible(on: boolean): void {
    if (on === this.visible) return;
    this.visible = on;
    document.body.classList.toggle('has-walkthrough', on);
    if (on) {
      const active = document.activeElement;
      this.returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
      this.element.hidden = false;
      this.element.inert = false;
      this.placed = '';
      this.card.focus({ preventScroll: true });
      return;
    }
    const held = this.element.contains(document.activeElement);
    this.element.hidden = true;
    this.element.inert = true;
    // Focus that has moved on, to the drawer that the viewer opened, stays there.
    if (held && this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
  }

  /** While the card is up, its keys and not the shortcuts of the HUD or the film apply. */
  private onKey(event: KeyboardEvent): void {
    if (!this.visible || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.finish();
      return;
    }
    if (target?.closest('input, select, textarea') || MOVE_CODES.has(event.code)) return;
    if (event.code.startsWith('Arrow') && this.options.walking()) return;
    event.stopPropagation();
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      // The steps run in the direction of writing. The last card ends with its button, not with an arrow.
      const delta = (event.key === 'ArrowRight') === (!isRtlLang(this.lang)) ? 1 : -1;
      if (this.step + delta < STEPS.length) this.go(delta);
    } else if (event.key === 'Enter' && target === this.card) {
      event.preventDefault();
      this.go(1);
    }
  }

  private render(): void {
    const { lang, step, options: { counts } } = this;
    const { title, body } = STEPS[step]!;
    const last = step === STEPS.length - 1;
    this.element.lang = lang;
    this.element.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    const set = (selector: string, text: string): HTMLElement => {
      const node = this.card.querySelector<HTMLElement>(selector)!;
      node.textContent = text;
      return node;
    };
    set('.onb-title', t(lang, title, counts.eras, counts.shittos));
    set('.onb-body', t(lang, body, counts.stories));
    set('[data-onb="skip"]', t(lang, 'walkthroughSkip'));
    const next = set('[data-onb="next"]', t(lang, last ? 'walkthroughFinish' : 'walkthroughNext'));
    const back = set('[data-onb="back"]', t(lang, 'back'));
    if (step === 0 && document.activeElement === back) next.focus({ preventScroll: true });
    back.hidden = step === 0;
    const dots = this.card.querySelector<HTMLElement>('.onb-dots')!;
    dots.setAttribute('aria-label', t(lang, 'walkthroughStep', step + 1, STEPS.length));
    [...dots.children].forEach((dot, i) => dot.classList.toggle('is-current', i === step));
  }

  /** The box around the parts of the step that are in view. Null if none is. */
  private targetBox(): { left: number; top: number; right: number; bottom: number } | null {
    for (const selector of STEPS[this.step]!.targets) {
      const boxes = [...this.options.root.querySelectorAll<HTMLElement>(selector)]
        .filter((node) => !node.closest('[hidden], [inert]') && getComputedStyle(node).visibility !== 'hidden')
        .map((node) => node.getBoundingClientRect())
        .filter((box) => box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0
          && box.left < window.innerWidth && box.top < window.innerHeight);
      if (!boxes.length) continue;
      return {
        left: Math.min(...boxes.map((box) => box.left)),
        top: Math.min(...boxes.map((box) => box.top)),
        right: Math.max(...boxes.map((box) => box.right)),
        bottom: Math.max(...boxes.map((box) => box.bottom)),
      };
    }
    return null;
  }

  private place(): void {
    const { innerWidth: vw, innerHeight: vh } = window;
    const box = this.targetBox();
    const key = [this.step, vw, vh, box?.left, box?.top, box?.right, box?.bottom].join();
    if (key === this.placed) return;
    this.placed = key;
    this.ring.hidden = !box;
    if (box) {
      this.ring.style.left = `${box.left - RING_PAD}px`;
      this.ring.style.top = `${box.top - RING_PAD}px`;
      this.ring.style.width = `${box.right - box.left + 2 * RING_PAD}px`;
      this.ring.style.height = `${box.bottom - box.top + 2 * RING_PAD}px`;
    }
    // On a phone, or with nothing to point at, the style sheet puts the card at the bottom in the middle.
    const docked = !box || vw <= 820 || vh <= 500;
    this.card.classList.toggle('is-docked', docked);
    if (docked) {
      this.card.style.left = this.card.style.top = '';
      return;
    }
    const { width, height } = this.card.getBoundingClientRect();
    const left = (box.left + box.right) / 2 - width / 2;
    const top = box.top + box.bottom < vh ? box.bottom + GAP : box.top - GAP - height;
    this.card.style.left = `${Math.round(Math.max(EDGE, Math.min(vw - EDGE - width, left)))}px`;
    this.card.style.top = `${Math.round(Math.max(EDGE, Math.min(vh - EDGE - height, top)))}px`;
  }
}
