/**
 * The wings of the fifteen steps before Nikanor, for the reading that has the steps across the whole width of the court
 * (Tiferes Yisrael on Middos 2:3, 2:5). `STEP_WINGS` in ../specs/shittos.ts holds the plan. The half round in the middle is
 * built by its own era. Amos, +X east, +Z south.
 */
import * as THREE from 'three';
import { wingSpans, type StepWings } from '../specs/shittos';

/** A flat plate between two heights. `outline` is [x, z]. */
function plate(outline: readonly (readonly [number, number])[], y0: number, y1: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
}

/** Every step of both wings. `index` is 0 for the top one. The marble lip, where there is one, is the last `lip` of its height. */
export function buildStepWings(plan: StepWings, put: (geometry: THREE.BufferGeometry, index: number, isLip: boolean) => void, lip: (index: number) => number): void {
  const { gateX, faceX, steps, doors, doorHeight, foot, end } = plan;
  steps.forEach(({ top, radius, front }, index) => {
    const below = steps[index + 1]?.top ?? foot;
    const lipHeight = lip(index);
    /** Where the wing leaves the half round: `x` runs from the wall to the front of the step. */
    const seam = (x: number): number => Math.sqrt(radius * radius - (x - gateX) ** 2);
    const arc = Array.from({ length: 7 }, (_, i) => {
      const x = faceX + ((front - faceX) * i) / 6;
      return [x, seam(x)] as const;
    });
    const spans = wingSpans(plan, 0);
    for (const s of [-1, 1] as const) {
      spans.forEach(([z0, z1], i) => {
        const inner = i ? [[faceX, z0], [front, z0]] as const : arc;
        const outline = [...inner, [front, z1], [faceX, z1]].map(([x, z]) => [x!, s * z!] as const);
        put(plate(outline, below, top - lipHeight), index, false);
        if (lipHeight) put(plate(outline, top - lipHeight, top), index, true);
      });
      // The top landing goes on over the doors of the store rooms.
      if (index === 0) for (const [z0, z1] of doors) {
        put(plate([[faceX, s * z0], [front, s * z0], [front, s * z1], [faceX, s * z1]], foot + doorHeight + 0.5, top), index, false);
      }
    }
  });
  if (steps[0]!.radius >= end) throw new Error('The wings of the steps must be wider than the half round');
}
