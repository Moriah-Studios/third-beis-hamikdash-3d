import type { Steps } from './steps';

/** A step that yields this has nothing to do until a later frame, such as one that waits for the GPU. */
export const REST = Symbol('rest');

export interface PacerEnv {
  now(): number;
  /** Call back in a new task, once the next frame has been drawn or when it is late. */
  frame(run: () => void): void;
  /** True when the browser holds input that it has not delivered yet. */
  inputPending(): boolean;
}

export interface PacerOptions {
  /** No work for this long after the last input, in ms. */
  quiet?: number;
  /** Input that never stops holds the work back for this long at most, in ms. After that it goes on in its short turns. */
  patience?: number;
}

/**
 * Runs the long builds that follow the first frame, so that the page stays quick to answer. Each frame gives one short turn to
 * one build, and every turn waits while the visitor clicks, types, scrolls or drags.
 */
export function createPacer(env: PacerEnv, { quiet = 200, patience = 3000 }: PacerOptions = {}) {
  let last = -Infinity;
  let since = -Infinity;
  let waited = 0;
  let queue: Promise<void> = Promise.resolve();
  const noteInput = (): void => {
    const now = env.now();
    if (now - last >= quiet) since = now;
    last = now;
  };
  const held = (): boolean => {
    if (env.inputPending()) noteInput();
    const now = env.now();
    return !waited && now - last < quiet && now - since < patience;
  };
  /** Resolves in a frame that no other build uses, when the visitor is at rest. */
  const turn = (): Promise<void> => queue = queue.then(() => new Promise((resolve) => {
    const look = (): void => {
      if (held()) env.frame(look);
      else resolve();
    };
    env.frame(look);
  }));
  return {
    noteInput,
    turn,
    /** Run `steps` to the end, for about `budget` ms in each frame. */
    async run<T>(steps: Steps<T>, budget: () => number = () => 10): Promise<T> {
      for (;;) {
        await turn();
        const end = env.now() + budget();
        do {
          const step = steps.next();
          if (step.done) return step.value;
          if (step.value === REST) break;
        } while (env.now() < end && !env.inputPending());
      }
    },
    /** While someone waits for `task`, no input holds the builds back. */
    hurry<T>(task: Promise<T>): Promise<T> {
      waited++;
      return task.finally(() => { waited--; });
    },
  };
}

export type Pacer = ReturnType<typeof createPacer>;

/** The pacer of this page. It hears each input before the page does. */
export function createPagePacer(): Pacer {
  const { scheduling } = navigator as Navigator & { scheduling?: { isInputPending?: () => boolean } };
  const pacer = createPacer({
    now: () => performance.now(),
    frame(run) {
      let done = false;
      const next = (): void => {
        if (done) return;
        done = true;
        clearTimeout(late);
        setTimeout(run, 0);
      };
      // A page in the background draws no frames, and a slow GPU draws few. Then the turns come by the clock.
      const late = setTimeout(next, 20);
      requestAnimationFrame(next);
    },
    inputPending: () => scheduling?.isInputPending?.() ?? false,
  });
  const { noteInput } = pacer;
  for (const type of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown', 'click']) {
    window.addEventListener(type, noteInput, { capture: true, passive: true });
  }
  window.addEventListener('pointermove', (event) => { if (event.buttons) noteInput(); }, { capture: true, passive: true });
  return pacer;
}
