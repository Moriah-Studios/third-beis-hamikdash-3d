import * as THREE from 'three';

/** How far one tile of the texture reaches, in metres along U and V. */
export const PACKED_EARTH_TILE_METERS: [number, number] = [2.4, 2.4];

/**
 * Rolled marl, as it lay on flat roofs and packed treads: pale earth with specks of chalk. It is its own texture, so that no
 * photo of dressed stone has to be darkened until it passes for earth. The caller owns the material and must dispose of it.
 */
export function packedEarth(): THREE.MeshStandardMaterial {
  const n = 128;
  // Smooth noise that repeats after `cells` cells.
  const noise = (cells: number, seed: number) => {
    const knot = (i: number, j: number): number => {
      const s = Math.sin(((i % cells) * 127.1) + ((j % cells) * 311.7) + seed * 74.7) * 43758.5453;
      return s - Math.floor(s);
    };
    return (u: number, v: number): number => {
      const [i, j] = [Math.floor(u * cells), Math.floor(v * cells)];
      const [fx, fy] = [u * cells - i, v * cells - j].map((f) => f * f * (3 - 2 * f)) as [number, number];
      const low = knot(i, j) + (knot(i + 1, j) - knot(i, j)) * fx;
      const high = knot(i, j + 1) + (knot(i + 1, j + 1) - knot(i, j + 1)) * fx;
      return low + (high - low) * fy;
    };
  };
  const [patch, clod, grit] = [noise(5, 1), noise(17, 2), noise(64, 3)];
  const data = new Uint8Array(n * n * 4);
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    const [u, v] = [(x + 0.5) / n, (y + 0.5) / n];
    const tone = 0.99 + 0.05 * (patch(u, v) - 0.5) + 0.06 * (clod(u, v) - 0.5) + 0.07 * (grit(u, v) - 0.5);
    const chalk = Math.max(0, grit(v, u) - 0.86) * 4;
    data[k] = Math.min(255, 219 * tone + 20 * chalk);
    data[k + 1] = Math.min(255, 199 * tone + 27 * chalk);
    data[k + 2] = Math.min(255, 166 * tone + 40 * chalk);
    data[k + 3] = 255;
  }
  const map = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const earth = new THREE.MeshStandardMaterial({ map, roughness: 0.96, metalness: 0, side: THREE.FrontSide });
  earth.defines = { ...earth.defines, TB_NO_POINT_LIGHTS: '' };
  earth.addEventListener('dispose', () => map.dispose());
  return earth;
}
