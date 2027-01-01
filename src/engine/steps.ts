/**
 * A long build that can stop between its parts. `createPacer().run` takes one short turn of it in each frame; `drain` runs it
 * to the end at once, for exact capture, workers and tests. Both give the same result.
 */
export type Steps<T> = Generator<unknown, T, void>;

export function drain<T>(steps: Steps<T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
