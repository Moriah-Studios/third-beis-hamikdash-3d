/**
 * The one walk of the scene graph per frame that brings the world matrices up to date.
 *
 * Three walks hidden subtrees too. The page keeps every era, reading and service that was opened attached and hidden,
 * so in the Second Temple 4,600 of 5,900 nodes were worked out in each frame for nothing. This walk leaves out what is
 * hidden, and still never hands out a wrong matrix:
 *
 *  - A hidden child whose parent moved is marked, so the first walk after it is shown works out all of it again.
 *  - A hidden child is walked in full when it is first met, and after that in every `HIDDEN_EVERY`th frame. So code
 *    that reads the matrix of something hidden (a figure that lends its pose, a box measured before a cut) finds one
 *    that is at most a fraction of a second old.
 *  - Captures walk everything, as three does.
 *
 * The rule goes into `Object3D.prototype.updateMatrixWorld`, so the overrides of three and of the builders, which all
 * call `super`, follow it too. It applies only inside `updateFrameMatrices`. Every other call is three's own.
 */
import * as THREE from 'three';

export const HIDDEN_EVERY = 16;

const threeWalk = THREE.Object3D.prototype.updateMatrixWorld;
/** Hidden children that have been walked in full at least once since they were first met. */
let met = new WeakSet<THREE.Object3D>();
/** Counts the walks while one runs, else -1. */
let walk = -1;
let walks = 0;

function frameWalk(this: THREE.Object3D, force?: boolean): void {
  if (walk < 0) { threeWalk.call(this, force); return; }
  // The first half is three r188, unchanged.
  if (this.matrixAutoUpdate) this.updateMatrix();
  let push = force === true;
  if (this.matrixWorldNeedsUpdate || push) {
    if (this.matrixWorldAutoUpdate) {
      if (this.parent === null) this.matrixWorld.copy(this.matrix);
      else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
    }
    this.matrixWorldNeedsUpdate = false;
    push = true;
  }
  const { children } = this;
  for (let i = 0; i < children.length; i++) {
    const child = children[i]!;
    if (child.visible) { child.updateMatrixWorld(push); continue; }
    if (met.has(child) && (child.id + walk) % HIDDEN_EVERY !== 0) {
      if (push) child.matrixWorldNeedsUpdate = true;
      continue;
    }
    met.add(child);
    // Everything below, hidden or not. An override may skip a hidden group unless it is told that its parent moved.
    const current = walk;
    walk = -1;
    try {
      child.updateMatrixWorld(push || child.matrixWorldNeedsUpdate);
    } finally {
      walk = current;
    }
  }
}
THREE.Object3D.prototype.updateMatrixWorld = frameWalk;

/** Bring the world matrices of `root` up to date. `all`: hidden parts too, in every call (a capture). */
export function updateFrameMatrices(root: THREE.Object3D, all = false): void {
  if (all) { root.updateMatrixWorld(); return; }
  walk = walks = (walks + 1) % 0x3fffffff;
  try {
    root.updateMatrixWorld();
  } finally {
    walk = -1;
  }
}

/** For tests: forget which hidden parts were met. */
export function forgetHiddenParts(): void { met = new WeakSet(); }
