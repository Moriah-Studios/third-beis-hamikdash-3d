/**
 * Shared warm Sanctuary-rotunda & museum-softbox PMREM environment scene for Keilim 3D Studio.
 *
 * Uses strictly `MeshBasicMaterial` with `toneMapped: false` and linear HDR RGB colors so it bakes
 * identically on both WebGL2 and WebGPU (`PMREMGenerator.fromScene`) with zero `ShaderMaterial`s,
 * zero `tslFallback` paths, and zero dynamic `PointLight`s.
 */
import * as THREE from 'three';

/** Scene-level environment intensity applied while Keilim 3D Studio is active. */
export const STUDIO_ENVIRONMENT_INTENSITY = 0.92;
/** Warm neutral studio hemisphere sky color (linear RGB). */
export const STUDIO_HEMISPHERE_SKY: readonly [number, number, number] = [0.84, 0.78, 0.70];
/** Warm dark-stone studio hemisphere bounce color (linear RGB). */
export const STUDIO_HEMISPHERE_GROUND: readonly [number, number, number] = [0.30, 0.23, 0.15];
/** Subtle hemisphere fill intensity inside Keilim 3D Studio. */
export const STUDIO_HEMISPHERE_INTENSITY = 0.24;

export interface StudioEnvironmentRig {
  readonly scene: THREE.Scene;
  dispose(): void;
}

/**
 * Build a disposable Three.js scene representing the dark candlelit Sanctuary rotunda,
 * warm marble brass-bounce floor, 12 colonnade silhouette pillars, and 3 museum softboxes.
 */
export function createStudioEnvironmentScene(): StudioEnvironmentRig {
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const basic = (r: number, g: number, b: number, side: THREE.Side = THREE.FrontSide): THREE.MeshBasicMaterial =>
    own(new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(r, g, b),
      toneMapped: false,
      side,
    }));

  const scene = new THREE.Scene();

  // 1. Enclosing Sanctuary Rotunda Dome — deep warm slate-espresso contrast for metallic depth.
  const dome = new THREE.Mesh(own(new THREE.SphereGeometry(28, 24, 16)), basic(0.08, 0.068, 0.062, THREE.BackSide));
  dome.name = 'studio-env-dome';
  scene.add(dome);

  // 2. Warm Candlelit Horizon Band matching studioDomeMat in keilimInspector.ts.
  const horizonBand = new THREE.Mesh(
    own(new THREE.CylinderGeometry(24, 24, 11, 24, 1, true)),
    basic(0.42, 0.31, 0.19, THREE.BackSide),
  );
  horizonBand.name = 'studio-env-horizon';
  horizonBand.position.y = 2.0;
  scene.add(horizonBand);

  // 3. Gallery Marble Floor & Warm Brass-Bounce Center Pool.
  const outerFloorGeo = own(new THREE.CircleGeometry(26, 24));
  outerFloorGeo.rotateX(-Math.PI / 2);
  const outerFloor = new THREE.Mesh(outerFloorGeo, basic(0.16, 0.12, 0.085));
  outerFloor.name = 'studio-env-floor';
  outerFloor.position.y = -4.5;
  scene.add(outerFloor);

  const bouncePoolGeo = own(new THREE.CircleGeometry(9, 24));
  bouncePoolGeo.rotateX(-Math.PI / 2);
  const bouncePool = new THREE.Mesh(bouncePoolGeo, basic(0.36, 0.27, 0.16));
  bouncePool.name = 'studio-env-bounce-pool';
  bouncePool.position.y = -4.45;
  scene.add(bouncePool);

  // 4. Twelve Rotunda Colonnade Silhouette Pillars to break up curved metallic reflections naturally.
  const pillarGeo = own(new THREE.BoxGeometry(1.1, 13, 1.1));
  const pillarMat = basic(0.24, 0.19, 0.13);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.name = `studio-env-pillar-${i}`;
    pillar.position.set(Math.cos(a) * 20, 2.0, Math.sin(a) * 20);
    pillar.rotation.y = -a;
    scene.add(pillar);
  }

  // 5. Three Museum Softbox Light Cards (key, warm rim kicker, neutral overhead alabaster fill).
  const cardGeo = own(new THREE.PlaneGeometry(1, 1));
  const softboxes: readonly {
    name: string;
    pos: readonly [number, number, number];
    scale: readonly [number, number];
    rgb: readonly [number, number, number];
  }[] = [
    // Primary Key Softbox (warm museum daylight matching midday key direction)
    { name: 'studio-env-softbox-key', pos: [4.5, 13.5, 11.5], scale: [14, 9], rgb: [3.6, 3.2, 2.55] },
    // Warm Sanctuary Rim Kicker (amber silhouette separation)
    { name: 'studio-env-softbox-rim', pos: [-12.5, 5.5, -10.0], scale: [10, 7], rgb: [2.4, 1.65, 0.85] },
    // Overhead Neutral Alabaster Fill (clean neutral highlights on silver, marble, and linen)
    { name: 'studio-env-softbox-fill', pos: [-4.0, 18.5, 2.0], scale: [12, 8], rgb: [1.45, 1.48, 1.55] },
  ];
  for (const box of softboxes) {
    const card = new THREE.Mesh(cardGeo, basic(box.rgb[0], box.rgb[1], box.rgb[2]));
    card.name = box.name;
    card.position.set(box.pos[0], box.pos[1], box.pos[2]);
    card.scale.set(box.scale[0], box.scale[1], 1);
    card.lookAt(0, 0, 0);
    scene.add(card);
  }

  return {
    scene,
    dispose() {
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
