/**
 * The Yatzi'a, the side chambers round the House of Shlomo.
 *
 * The drawing helpers come from `templeEras.ts`, which imports this file. So use them only within functions, never while the module loads.
 */
import * as THREE from 'three';
import { Workshop, block, mx, repeated, signs } from '../templeEras';

const { lerp } = THREE.MathUtils;

/** The side chambers round the House of Shlomo, with their stair (I Melachim 6:5–10). `hx0` and `hx1` are the ends of the House. */
export function yatzia(w: Workshop, hx0: number, hx1: number, court: number): void {
  const { kit: k, m } = w;
  // --- Yatzi'a: three storeys, 5, 6 and 7 amos wide inside a plumb outer wall (|z| = 23, west = hx0 - 7) as the House wall steps inward by 1 amah per storey (I Melachim 6:5–10; no wood projecting outside per Tamid 28b / Rambam BHB 1:9).
  const slits: THREE.Matrix4[] = [];
  const out = 23;
  const west = hx0 - 7;
  for (let i = 0; i < 3; i++) {
    const y0 = i * 5;
    const y1 = y0 + 5;
    for (const s of signs) {
      const [za, zb] = s < 0 ? [-out, -16] : [16, out];
      k.slab(m.limestone, west, hx1 + 0.02, y0, y1 - 0.55, za, zb);
      // Subtle recessed stone string-course marking each 5-amah storey ledge (flush cedar beams seated inside the wall, zero outward wood projection).
      k.slab(m.ashlar, west + 0.06, hx1 + 0.02, y1 - 0.55, y1, za + (s < 0 ? 0.06 : 0), zb - (s < 0 ? 0 : 0.06));
      for (let x = west + 4; x < hx1 - 4; x += 8) if (!(s > 0 && i === 0 && Math.abs(x + 89) < 4)) slits.push(mx([x, y0 + 2.5, s * out]));
    }
    k.slab(m.limestone, west, hx0, y0, y1 - 0.55, -16, 16);
    k.slab(m.ashlar, west + 0.06, hx0, y1 - 0.55, y1, -16, 16);
    for (const z of [-10, 0, 10]) slits.push(mx([west, y0 + 2.5, z], [0, Math.PI / 2, 0]));
  }
  // Stone roof coping sealing the plumb Yatzi'a terrace at y = 15..15.35.
  for (const s of signs) k.slab(m.ashlar, west - 0.08, hx1 + 0.02, 15.0, 15.32, s < 0 ? -out - 0.08 : 16, s < 0 ? -16 : out + 0.08);
  k.slab(m.ashlar, west - 0.08, hx0, 15.0, 15.32, -16, 16);
  const slitDark = w.noPointLights(m.dark);
  const slitStone = w.noPointLights(m.limestone);
  repeated(w, 'yatzia-window', slits, (add) => {
    add(slitDark, block(0.5, 1.7, 0.06));
    for (const d of signs) add(slitStone, block(0.2, 2.1, 0.24, d * 0.35));
    for (const d of signs) add(slitStone, block(0.9, 0.2, 0.3, 0, d * 0.95));
  }, undefined, { shadow: null });
  // The entrance to the side chambers, flush in the plumb south outer wall (z = 23; I Melachim 6:8).
  k.slab(m.ashlar, -90.4, -87.6, 0.1, 3.9, out, out + 0.10);
  for (const d of signs) k.slab(m.limestone, -89 + d * 1.75 - 0.35, -89 + d * 1.75 + 0.35, 0, 4.1, out, out + 0.35);
  k.slab(m.limestone, -91.3, -86.7, 4.0, 4.3, out, out + 0.4);
  // SE Yatzi'a stairwell bay (x = -78..-70, z = 23..25.35, clear of Mechonot at z >= 25.84 and Yatzi'a slits):
  // Rashi and Radak (I Melachim 6:8): a hollow pillar with steps round its inside. Radak's second explanation: an opening (arubah) in each floor.
  w.variant('rishon-yatzia-spiral', true, () => {
    const sk = w.kit;
    const cx = -74.0;
    const cz = out;
    const rOut = 2.30;
    const rIn = 1.78;
    const stairStone = w.noPointLights(m.limestone);
    const stairTrim = w.noPointLights(m.ashlar);
    const stairCedar = w.noPointLights(m.cedar);
    const stairDark = w.noPointLights(m.dark);
    // Half-round stone turret drum plinth, storey string rings (y = 5, 10, 15), and domed turret cap.
    const semiRing = (r0: number, r1: number, y0: number, y1: number, a0 = 0, a1 = Math.PI): THREE.BufferGeometry => {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, r1, a0, a1, false);
      shape.absarc(0, 0, r0, a1, a0, true);
      shape.closePath();
      return new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 16 })
        .rotateX(Math.PI / 2)
        .translate(cx, y1, cz);
    };
    // Recessed dark cylindrical stairwell cavity inside the south turret drum.
    sk.add(stairDark, new THREE.CylinderGeometry(rIn - 0.04, rIn - 0.04, 15.1, 16, 1, false, -Math.PI / 2, Math.PI).translate(cx, 7.6, cz), false);
    // Base stone threshold plinth & three storey cornice rings.
    sk.add(stairTrim, semiRing(rIn - 0.06, rOut + 0.14, court, 0.45));
    for (const sy of [4.85, 9.85, 14.85]) sk.add(stairTrim, semiRing(rIn - 0.02, rOut + 0.14, sy, sy + 0.48));
    // Four curved stone drum piers framing open vertical arched bays so the spiral lulim steps are clearly visible.
    // The two end piers run a little into the wall behind them, past the ends of the cornice rings.
    for (const [a0, a1] of [[-0.012, 0.36], [0.92, 1.28], [1.86, 2.22], [2.78, Math.PI + 0.012]] as const) {
      sk.add(stairStone, semiRing(rIn, rOut, 0.45, 15.33, a0, a1));
    }
    // Solid parapet drum & shallow conical stone cap crowning the spiral stairwell tower.
    sk.add(stairStone, semiRing(0.01, rOut + 0.06, 15.33, 16.35));
    sk.add(stairTrim, semiRing(0.01, rOut + 0.22, 16.35, 16.65));
    sk.add(stairTrim, new THREE.ConeGeometry(rOut + 0.08, 0.85, 18, 1, false, -Math.PI / 2, Math.PI).translate(cx, 17.08, cz));
    // Central upright cedar newel column + 24 winding cedar spiral lulim treads ascending from court to y = 14.9.
    sk.cyl(stairCedar, cx, court, cz + 0.18, 0.24, 15.2, 10);
    for (let i = 0; i < 24; i++) {
      const ang = 0.22 + ((i % 10) / 9) * (Math.PI - 0.44);
      const stepY = 0.45 + i * 0.60;
      const tread = new THREE.BoxGeometry(1.52, 0.18, 0.46)
        .translate(0.92, 0, 0)
        .rotateY(-ang)
        .translate(cx, stepY, cz + 0.12);
      sk.add(stairCedar, tread);
    }
  });
  w.variant('rishon-yatzia-hatches', false, () => {
    const nk = w.kit;
    const x0 = -78.0;
    const x1 = -70.0;
    const z0 = out;
    const z1 = out + 2.30;
    const stairStone = w.noPointLights(m.limestone);
    const stairTrim = w.noPointLights(m.ashlar);
    const stairCedar = w.noPointLights(m.cedar);
    const stairDark = w.noPointLights(m.dark);
    // A stone bay, open in front, so that the hatches in the floors can be seen.
    nk.slab(stairTrim, x0 - 0.12, x1 + 0.12, court, 0.42, z0, z1 + 0.12);
    nk.slab(stairStone, x0, x0 + 0.92, 0.42, 15.4, z0, z1);
    nk.slab(stairStone, x1 - 0.92, x1, 0.42, 15.4, z0, z1);
    nk.slab(stairDark, x0 + 0.92, x1 - 0.92, 0.42, 15.0, z0 + 0.02, z0 + 0.14, false);
    // Storey fascia lintels & upper roof parapet crowning the bay.
    for (const sy of [4.85, 9.85, 14.85]) nk.slab(stairTrim, x0 - 0.10, x1 + 0.10, sy, sy + 0.45, z1 - 0.34, z1 + 0.12);
    nk.slab(stairStone, x0 - 0.06, x1 + 0.06, 15.30, 16.05, z0, z1 + 0.06);
    nk.slab(stairTrim, x0 - 0.18, x1 + 0.18, 16.05, 16.35, z0 - 0.06, z1 + 0.18);
    // The floors of the middle and the upper storey, each with its hatch and a ladder through it. The ladders are reconstructed.
    const [fx0, fx1, fz0, fz1] = [x0 + 0.92, x1 - 0.92, z0 + 0.14, z1 - 0.34];
    const [hz0, hz1] = [fz0 + 0.3, fz1 - 0.24];
    for (const [hatch, foot, floor, top] of [[-76, -74.4, 0.42, 5], [-72, -73.6, 5, 10]] as const) {
      const [hx0, hx1] = [hatch - 0.8, hatch + 0.8];
      for (const [a, b, c, d] of [[fx0, hx0, fz0, fz1], [hx1, fx1, fz0, fz1], [hx0, hx1, fz0, hz0], [hx0, hx1, hz1, fz1]] as const) nk.slab(stairTrim, a, b, top - 0.3, top, c, d);
      // A rim of cedar round the hatch.
      for (const x of [hx0, hx1]) nk.slab(stairCedar, x - 0.08, x + 0.08, top, top + 0.16, hz0 - 0.08, hz1 + 0.08);
      for (const z of [hz0, hz1]) nk.slab(stairCedar, hx0 + 0.08, hx1 - 0.08, top, top + 0.16, z - 0.08, z + 0.08);
      const head = hatch + Math.sign(hatch - foot) * 0.32;
      const at = (y: number): number => lerp(foot, head, (y - floor) / (top + 1.1 - floor));
      for (const z of [hz0 + 0.2, hz1 - 0.2]) nk.rod(stairCedar, [foot, floor, z], [head, top + 1.1, z], 0.07, 6);
      for (let y = floor + 0.5; y < top + 0.9; y += 0.55) nk.rod(stairCedar, [at(y), y, hz0 + 0.2], [at(y), y, hz1 - 0.2], 0.05, 6);
    }
  });
}
