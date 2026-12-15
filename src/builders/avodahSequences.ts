/**
 * Scene rig for the guided sequences in ../data/sequences.ts: the Kohen Gadol at each place of his
 * service, the offerings, the lots, the crimson wool and the cloud of Ketores.
 *
 * `apply` takes a complete snapshot, so any stage can follow any other. While `active` is false the
 * whole rig is hidden and the model is as it was. The rig adds no lights: a change in their number
 * would make three compile every material again. The coals shine by emission.
 *
 * Each of the six eras has its own scene. That of the Third Beis HaMikdash stands in `group`. The
 * others are built when they are first shown, in `eraGroup`, and share figures and offerings with it.
 *
 * Places are in amos: +X east, -Z north, +Y up. Sculpted parts are in metres.
 */
import * as THREE from 'three';
import { AMAH, MIZBEACH_HAOLAH, ULAM, amah, meters } from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { DEFAULT_SEQUENCE_STATE, getEraKohenGadolSpotAmos, getSequenceForEra } from '../data/sequences';
import type { KohenGadolGarmentMode, KohenGadolPoseSpot, SequenceSceneState } from '../data/sequences';
import { tagSource } from '../engine/sourceTags';
import { onlyFullDetail } from '../engine/visibility';
import { GLSL_NOISE, seededRandom } from '../materials/shaders';
import type { AtmosphereState } from '../materials/shaders';
import type { PhotorealisticSkinMaps } from '../materials/photoTextures';
import type { MaterialLibrary } from '../materials/textures';
import { MEIL_HEMS, Sculpt, createKohenGadolFigure, curve, place, spline, updateFigureBounds } from './kohanim';
import type { BuiltKohanim } from './kohanim';
import { box, createWorkshop, crown, frame, oval, ring, turned } from './sacredVessels';

export interface AvodahSequenceController {
  /** The scene in the Third Beis HaMikdash. */
  group: THREE.Group;
  /** The scenes in the five earlier eras. The rooms of the Third House do not apply to them. */
  eraGroup: THREE.Group;
  /** Show the scene of one stage, in the present era or in `era`. */
  apply: (state: SequenceSceneState, era?: TempleEraId) => void;
  /** Move the present stage to another Beis HaMikdash. */
  setEra: (era: TempleEraId) => void;
  update: (elapsed: number) => void;
  /** Light of the hour for the cloud of Ketores. Call it when the light preset changes. */
  setAtmosphere?: (state: AtmosphereState) => void;
}

type RGB = readonly [number, number, number];
type Pose = NonNullable<Parameters<typeof createKohenGadolFigure>[3]>;
const signs = [-1, 1] as const;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];

// ---------------------------------------------------------------------------
// Where he stands
// ---------------------------------------------------------------------------

/** The bull stands between the Ulam and the altar, its head to the south and its face to the west. Yoma 3:8. */
const BULL: Vec3 = [-30.2, 4, -2.4];
/** East of the Azarah, north of the altar. Yoma 3:9. */
const KALPI: Vec3 = [24.3, 4, -26];
const ALTAR_TOP = MIZBEACH_HAOLAH.topY;
const fire = MIZBEACH_HAOLAH.maarachos[0].position;
const TENDING: Vec3 = [3.5, ALTAR_TOP, 4.5];

const SPOTS: Readonly<Record<Exclude<KohenGadolPoseSpot, 'default_heichal'>, { at: Vec3; facing: number; pose: Pose }>> = {
  // "The Kohen stands in the east with his face to the west", both hands on the head of the bull.
  azarah_bull: { at: [BULL[0] + 1.13, 4, BULL[2] + 2.2], facing: WEST, pose: 'viduy' },
  lottery_north: { at: [KALPI[0] + 1.75, 4, KALPI[2]], facing: WEST, pose: 'prayer' },
  // Between the two poles, before the Aron. Yoma 5:1.
  kodesh_hakodashim: { at: [-121.3, 9, 0], facing: WEST, pose: 'ketores_lifnim' },
  paroches_sprinkle: { at: [-108, 9, 0], facing: WEST, pose: 'sprinkling' },
  ulam_steps: { at: [-49.62, 9, 0], facing: EAST, pose: 'prayer' },
  mizbeach_top: { at: TENDING, facing: Math.atan2(fire[0] - TENDING[0], fire[2] - TENDING[2]), pose: 'altar_fire' },
};
/** The figures that the sequences need. Any other pair of garments and place is built when it is first asked for. */
const CAST: readonly (readonly [KohenGadolGarmentMode, KohenGadolPoseSpot])[] = [
  ['bigdei_zahav', 'mizbeach_top'],
  ['bigdei_lavan', 'azarah_bull'],
  ['bigdei_lavan', 'lottery_north'],
  ['bigdei_lavan', 'kodesh_hakodashim'],
  ['bigdei_lavan', 'paroches_sprinkle'],
  ['bigdei_lavan', 'ulam_steps'],
];

// ---------------------------------------------------------------------------
// Offerings
// ---------------------------------------------------------------------------

/** A ring of the trunk: height and length of its centre, half width, and reach above and below. */
type Station = readonly [y: number, z: number, wide: number, up: number, down: number];
interface Beast {
  readonly trunk: readonly Station[];
  /** Crown of the head between the horns. The head hangs from here. */
  readonly poll: Vec3;
  /** Turn of the face to the side and down. */
  readonly yaw: number;
  readonly pitch: number;
  /** Along the face, from the poll (0) to the lips (1). */
  readonly face: { length: number; wide: readonly (readonly [number, number])[]; deep: readonly (readonly [number, number])[] };
  /** Leg as [side, height, length, radius], from the body down to the fetlock. */
  readonly fore: readonly (readonly [number, number, number, number])[];
  readonly hind: readonly (readonly [number, number, number, number])[];
  readonly hoof: number;
  readonly horn: { path: readonly Vec3[]; radius: number };
  readonly ear: { size: Vec3; droop: number };
  readonly tail: readonly Vec3[];
  readonly coat: { base: RGB; dark: RGB; pale: RGB };
  readonly beard: boolean;
}

/** A young bull, about 1.35 m at the withers. */
const YOUNG_BULL: Beast = {
  trunk: [
    [1.1, -1.06, 0.02, 0.02, 0.02], [1.08, -1.02, 0.15, 0.15, 0.2], [1.02, -0.9, 0.255, 0.265, 0.33], [0.98, -0.66, 0.3, 0.33, 0.34],
    [0.94, -0.36, 0.315, 0.335, 0.35], [0.92, -0.04, 0.345, 0.345, 0.385], [0.92, 0.28, 0.335, 0.385, 0.37], [0.94, 0.52, 0.3, 0.435, 0.36],
    [1.01, 0.72, 0.235, 0.36, 0.37], [1.1, 0.88, 0.175, 0.25, 0.33], [1.15, 1.0, 0.14, 0.17, 0.22], [1.15, 1.08, 0.08, 0.1, 0.12], [1.15, 1.11, 0.01, 0.01, 0.01],
  ],
  poll: [0, 1.26, 1.05], yaw: -0.5, pitch: 0.95,
  face: {
    length: 0.5,
    wide: [[0, 0.1], [0.14, 0.122], [0.34, 0.118], [0.6, 0.08], [0.82, 0.076], [0.94, 0.078], [1, 0.05]],
    deep: [[0, 0.08], [0.15, 0.135], [0.35, 0.15], [0.6, 0.105], [0.82, 0.08], [0.94, 0.074], [1, 0.045]],
  },
  fore: [[0.12, 0.98, 0.54, 0.15], [0.175, 0.74, 0.58, 0.12], [0.185, 0.5, 0.6, 0.07], [0.185, 0.4, 0.61, 0.068], [0.182, 0.27, 0.595, 0.045], [0.182, 0.14, 0.59, 0.052], [0.184, 0.07, 0.61, 0.05]],
  hind: [[0.08, 1.02, -0.74, 0.2], [0.165, 0.8, -0.69, 0.165], [0.2, 0.62, -0.76, 0.1], [0.19, 0.47, -0.89, 0.066], [0.185, 0.3, -0.875, 0.048], [0.185, 0.14, -0.84, 0.054], [0.187, 0.07, -0.82, 0.05]],
  hoof: 0.066,
  horn: { path: [[0.07, 0.0, 0.015], [0.15, 0.03, 0.02], [0.215, 0.1, 0.05], [0.225, 0.185, 0.1]], radius: 0.034 },
  ear: { size: [0.2, 0.03, 0.062], droop: 0.3 },
  tail: [[0, 1.2, -1.03], [0, 1.15, -1.1], [0.01, 0.9, -1.12], [0.02, 0.6, -1.09], [0.015, 0.45, -1.08]],
  coat: { base: [0.15, 0.056, 0.025], dark: [0.048, 0.02, 0.012], pale: [0.36, 0.2, 0.115] },
  beard: false,
};

/** A he-goat, about 0.8 m at the withers. The two were alike in looks, height and worth. Yoma 6:1. */
const HE_GOAT: Beast = {
  trunk: [
    [0.68, -0.57, 0.01, 0.01, 0.01], [0.67, -0.54, 0.075, 0.08, 0.09], [0.63, -0.46, 0.125, 0.14, 0.16], [0.61, -0.3, 0.145, 0.165, 0.18],
    [0.6, -0.08, 0.165, 0.17, 0.2], [0.6, 0.14, 0.155, 0.19, 0.19], [0.63, 0.29, 0.125, 0.18, 0.18], [0.71, 0.4, 0.09, 0.13, 0.155],
    [0.81, 0.47, 0.068, 0.085, 0.11], [0.89, 0.52, 0.055, 0.07, 0.08], [0.93, 0.55, 0.01, 0.01, 0.01],
  ],
  poll: [0, 0.965, 0.515], yaw: 0, pitch: 0.62,
  face: {
    length: 0.25,
    wide: [[0, 0.042], [0.15, 0.057], [0.36, 0.055], [0.62, 0.036], [0.85, 0.032], [0.95, 0.029], [1, 0.016]],
    deep: [[0, 0.045], [0.18, 0.068], [0.38, 0.07], [0.62, 0.047], [0.85, 0.036], [0.95, 0.031], [1, 0.018]],
  },
  fore: [[0.055, 0.64, 0.22, 0.075], [0.084, 0.46, 0.24, 0.052], [0.088, 0.33, 0.25, 0.031], [0.088, 0.26, 0.255, 0.031], [0.086, 0.17, 0.25, 0.02], [0.086, 0.085, 0.246, 0.025], [0.087, 0.045, 0.255, 0.024]],
  hind: [[0.035, 0.65, -0.37, 0.1], [0.08, 0.52, -0.335, 0.082], [0.094, 0.41, -0.39, 0.047], [0.09, 0.31, -0.47, 0.031], [0.087, 0.19, -0.46, 0.022], [0.087, 0.085, -0.44, 0.026], [0.088, 0.045, -0.43, 0.024]],
  hoof: 0.031,
  horn: { path: [[0.024, 0.005, 0.0], [0.036, 0.07, -0.02], [0.058, 0.125, -0.07], [0.088, 0.14, -0.14], [0.115, 0.115, -0.195]], radius: 0.021 },
  ear: { size: [0.1, 0.015, 0.03], droop: 0.35 },
  tail: [[0, 0.75, -0.54], [0, 0.8, -0.585], [0, 0.82, -0.63]],
  coat: { base: [0.105, 0.052, 0.027], dark: [0.02, 0.013, 0.01], pale: [0.34, 0.235, 0.15] },
  beard: true,
};

interface BeastMaterials { coat: THREE.Material; horn: THREE.Material; eye: THREE.Material; wool: THREE.Material }

/** Looks towards +Z, with its feet on y = 0. `wool`: the crimson strip on the head of the goat that is sent away. */
function sculptBeast(name: string, spec: Beast, materials: BeastMaterials, seed: number, wool = false): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  const rand = seededRandom(seed);
  const phase = rand() * 40;
  const { base, dark, pale } = spec.coat;
  // Broad patches, with fine streaks for the lie of the hair.
  const coat = (x: number, y: number, z: number, shade: number, light: number): RGB => {
    const patch = 0.5 + 0.25 * Math.sin(z * 6.1 + phase) * Math.cos(y * 7.3 + x * 4) + 0.14 * Math.sin(z * 17 + y * 11 + phase);
    const hair = 0.88 + 0.12 * Math.sin(z * 190 + Math.sin(y * 70 + x * 50) * 2.4) + 0.1 * Math.sin(y * 260 + z * 120);
    return [0, 1, 2].map((k) => lerp(lerp(base[k]!, dark[k]!, clamp(shade + (patch - 0.5) * 0.5, 0, 1)), pale[k]!, clamp(light, 0, 1)) * hair) as unknown as RGB;
  };
  const skin = new Sculpt();
  const horn = new Sculpt();
  const red = new Sculpt();

  // Trunk and neck: one skin over a row of rings. The shoulder, the ribs and the haunch swell out of it.
  const n = spec.trunk.length;
  const follow = (k: number) => curve(spec.trunk.map((s, i) => [i / (n - 1), s[k]!] as const));
  const [cy, cz, wide, up, down] = [0, 1, 2, 3, 4].map(follow) as [ReturnType<typeof follow>, ReturnType<typeof follow>, ReturnType<typeof follow>, ReturnType<typeof follow>, ReturnType<typeof follow>];
  const size = spec.trunk.reduce((m, s) => Math.max(m, s[2]), 0);
  const [rows, cols] = [88, 56];
  skin.grid(rows, cols, (i, j, o) => {
    const t = i / rows;
    const a = (j / cols) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    // Slope of the spine, so that the rings of the neck lie across it.
    const d = 0.02;
    const slope = t > 0.62 ? Math.atan2(cy(Math.min(1, t + d)) - cy(t - d), cz(Math.min(1, t + d)) - cz(t - d)) * smoothstep(t, 0.62, 0.8) * 0.8 : 0;
    const tall = c > 0 ? up(t) : down(t);
    const z = cz(t);
    // The belly is round, the back narrows to the spine.
    const narrow = c > 0 ? 1 - 0.26 * c ** 3 : 1 - 0.1 * c * c;
    const muscle = 1 + 0.07 * Math.exp(-(((t - 0.22) / 0.1) ** 2)) * Math.max(0, 1 - Math.abs(c - 0.1)) + 0.07 * Math.exp(-(((t - 0.58) / 0.08) ** 2)) * Math.max(0, 1 - Math.abs(c + 0.1))
      + 0.008 * Math.sin(z * 70) * Math.exp(-(((t - 0.44) / 0.09) ** 2)) * Math.max(0, 1 - Math.abs(c) * 1.4);
    o.x = s * wide(t) * narrow * muscle;
    o.y = cy(t) + c * tall * Math.cos(slope);
    o.z = z - c * tall * Math.sin(slope);
    const colour = coat(o.x, o.y, o.z, 0.25 * smoothstep(t, 0.6, 0.95) + 0.5 * smoothstep(c, 0.55, 1), 0.3 * smoothstep(-c, 0.5, 1));
    [o.r, o.g, o.b] = colour;
    o.u = j / cols * 3; o.v = t * 4;
  }, { closed: true });

  for (const s of signs) {
    for (const leg of [spec.fore, spec.hind]) {
      const path = spline(leg.map(([x, y, z]) => v3(s * x, y, z)), 40);
      // The thigh grows out of the trunk, so its top is drawn in and hidden there.
      const thick = curve(leg.map(([, , , r], i) => [i / (leg.length - 1), r] as const));
      const radius = (t: number) => thick(t) * lerp(0.45, 1, smoothstep(t, 0, 0.2));
      const top = leg[0]![1];
      skin.tube(path, (t, a) => radius(t) * (1 + 0.22 * Math.sin(a) ** 2 * (1 - t) - 0.1 * Math.cos(a) ** 2 * smoothstep(t, 0.3, 0.7)), 22, {
        domeStart: true,
        color: (t, a) => coat(s * leg[0]![0] + Math.cos(a) * 0.05, top * (1 - t), leg[0]![2] + Math.sin(a) * 0.05, 0.2 + 0.75 * smoothstep(t, 0.45, 0.8), 0),
      });
      // Cloven hoof: two toes side by side, with the dew claws behind.
      const [x, y, z] = leg.at(-1)!;
      const r = spec.hoof;
      for (const e of signs) {
        horn.tube([v3(s * x + e * r * 0.4, y + r * 0.45, z), v3(s * x + e * r * 0.47, y * 0.45, z + r * 0.24), v3(s * x + e * r * 0.5, 0.002, z + r * 0.42)],
          (t, a) => r * (0.5 + 0.1 * t) * (1 + 0.42 * Math.sin(a) ** 2), 14, { color: (t) => [0.034 - 0.012 * t, 0.026 - 0.01 * t, 0.02 - 0.008 * t] });
        horn.blob(place(s * x + e * r * 0.42, y + r * 1.1, z - r * 0.85, r * 0.2, r * 0.3, r * 0.2), 8, [0.03, 0.023, 0.018]);
      }
    }
  }
  const tail = spline(spec.tail.map((p) => v3(...p)), 26);
  const thin = size * 0.085;
  skin.tube(tail, (t) => thin * (1.25 - 0.6 * t) * (spec.beard ? 1.25 : 1), 10, { color: (t) => coat(0, 1 - t, 0, 0.2 + 0.5 * t, 0), domeEnd: true });
  if (!spec.beard) {
    const tip = tail.at(-1)!;
    for (let i = 0; i < 16; i++) {
      const [a, r] = [i * 2.4, 0.03 * Math.sqrt(i / 16)];
      const lock = v3(tip.x + Math.cos(a) * r, tip.y - 0.17 - 0.07 * rand(), tip.z + Math.sin(a) * r);
      skin.tube([v3(tip.x, tip.y + 0.02, tip.z), tip.clone().lerp(lock, 0.5).add(v3(Math.cos(a) * 0.018, 0, Math.sin(a) * 0.018)), lock], (t) => 0.012 * (1 - 0.85 * t), 6, { color: () => [0.018, 0.011, 0.008] });
    }
  }

  // Head, built along +Z from the poll, then turned into place.
  const head = new THREE.Group();
  head.name = `${name}: head`;
  head.position.set(...spec.poll);
  head.rotation.set(spec.pitch, spec.yaw, 0, 'YXZ');
  group.add(head);
  const face = new Sculpt();
  const { length } = spec.face;
  const [faceWide, faceDeep] = [curve(spec.face.wide), curve(spec.face.deep)];
  const w0 = faceWide(0.2);
  face.grid(52, 40, (i, j, o) => {
    const t = i / 52;
    const a = (j / 40) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const closing = t < 0.06 ? Math.sqrt(1 - (1 - t / 0.06) ** 2) : t > 0.95 ? Math.sqrt(Math.max(0, 1 - ((t - 0.95) / 0.05) ** 2)) : 1;
    const jaw = c < 0 ? 1 - 0.3 * (c * c) : 1 - 0.08 * c * c;
    const brow = 1 + 0.16 * Math.exp(-(((t - 0.3) / 0.07) ** 2) - ((c - 0.42) / 0.3) ** 2);
    const hollow = 1 - 0.1 * Math.exp(-(((t - 0.52) / 0.12) ** 2) - ((c - 0.15) / 0.4) ** 2);
    const nostril = 1 - 0.14 * Math.exp(-(((t - 0.93) / 0.03) ** 2) - ((c - 0.45) / 0.16) ** 2);
    const lips = 1 - 0.07 * Math.exp(-(((c + 0.38) / 0.07) ** 2)) * smoothstep(t, 0.68, 0.82);
    const k = closing * brow * hollow * nostril * lips;
    o.x = s * faceWide(t) * jaw * k;
    o.y = -w0 * 0.55 + c * faceDeep(t) * k + (c < 0 ? -0.1 * w0 * Math.sin(Math.PI * clamp(t * 1.6, 0, 1)) : 0);
    o.z = t * length;
    // A pale ring around the muzzle, then the bare dark nose.
    const nose = smoothstep(t, 0.87, 0.91) * smoothstep(c, -0.45, -0.2);
    const ringed = Math.exp(-(((t - 0.8) / 0.06) ** 2));
    const colour = coat(o.x, o.y, o.z, 0.45 - 0.3 * Math.exp(-(((t - 0.32) / 0.12) ** 2)), 0.6 * ringed);
    [o.r, o.g, o.b] = [lerp(colour[0], 0.022, nose), lerp(colour[1], 0.016, nose), lerp(colour[2], 0.015, nose)];
  }, { closed: true });
  const eyes = new Sculpt();
  const horns = new Sculpt();
  for (const s of signs) {
    const t = 0.36;
    const [ex, ey] = [faceWide(t) * 0.93, -w0 * 0.55 + faceDeep(t) * 0.42];
    const r = w0 * 0.17;
    eyes.blob(place(s * ex, ey, t * length, r * 0.72, r, r * 1.15), 18, [0.012, 0.007, 0.004]);
    for (const lid of signs) {
      face.tube(spline([v3(s * ex * 0.97, ey, t * length - r * 1.65), v3(s * (ex + r * 0.5), ey + lid * r * 0.92, t * length - r * 0.2), v3(s * ex * 0.97, ey - r * 0.1, t * length + r * 1.75)], 12),
        () => r * 0.27, 7, { color: () => [dark[0] * 0.8, dark[1] * 0.8, dark[2] * 0.8] });
    }
    eyes.blob(place(s * faceWide(0.95) * 0.5, -w0 * 0.55 + faceDeep(0.95) * 0.5, length * 0.962, w0 * 0.1, w0 * 0.07, w0 * 0.06), 10, [0.004, 0.003, 0.003]);
    const path = spline(spec.horn.path.map(([x, y, z]) => v3(s * x, y, z)), 30);
    const thick = spec.horn.radius;
    horns.tube(path, (u) => thick * (1 - 0.86 * u ** 1.3) * (1 + 0.045 * Math.sin(u * 62) * (1 - u)), 16, {
      domeEnd: true,
      color: (u) => {
        const k = smoothstep(u, 0.45, 0.95);
        return spec.beard ? [0.1 - 0.07 * k, 0.075 - 0.055 * k, 0.05 - 0.037 * k] : [lerp(0.5, 0.03, k), lerp(0.39, 0.022, k), lerp(0.25, 0.018, k)];
      },
    });
    // Ear: a hollow leaf that stands out behind the horn.
    const [el, eh, ew] = spec.ear.size;
    const rest = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.25, s * 0.42, -s * spec.ear.droop))
      .setPosition(s * w0 * 0.7, -w0 * 0.5, length * 0.07);
    const q = new THREE.Vector3();
    face.grid(16, 18, (i, j, o) => {
      const u = i / 16;
      const a = (j / 18) * Math.PI * 2;
      const open = Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88) ** 0.75) ** 0.8;
      const front = Math.sin(a) > 0 ? -0.35 : 1;
      q.set(s * u * el, Math.sin(a) * eh * open * front + eh * 0.5, Math.cos(a) * ew * open).applyMatrix4(rest);
      [o.x, o.y, o.z] = q.toArray();
      const inner = front < 0 ? 0.55 * smoothstep(Math.abs(Math.sin(a)), 0.3, 0.8) : 0;
      [o.r, o.g, o.b] = coat(o.x, o.y, o.z, 0.5 - inner, inner);
    }, { closed: true });
  }
  // Curls of hair on the brow of the bull, and the beard of the goat.
  const locks = spec.beard ? 22 : 44;
  for (let i = 0; i < locks; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(i / locks);
    if (spec.beard) {
      const root = v3(Math.cos(a) * 0.014 * r, -w0 * 0.55 - faceDeep(0.72) * 0.75, length * (0.72 + 0.07 * Math.sin(a) * r));
      // Undo the pitch of the head, so that the beard hangs down.
      const fall = v3(0, -Math.cos(spec.pitch), -Math.sin(spec.pitch)).multiplyScalar(0.1 + 0.05 * rand());
      face.tube([root, root.clone().addScaledVector(fall, 0.5).add(v3(Math.cos(a) * 0.006, 0, 0.006 * Math.sin(a))), root.clone().add(fall)], (t) => 0.0055 * (1 - 0.85 * t), 5, { color: () => [0.03, 0.02, 0.014] });
    } else {
      const [x, z] = [Math.cos(a) * r * w0 * 0.75, length * (0.07 + 0.11 * Math.sin(a) * r)];
      const y = -w0 * 0.55 + faceDeep(clamp(z / length, 0.02, 1)) * Math.sqrt(Math.max(0.1, 1 - (x / w0) ** 2)) * 0.97;
      face.tube([v3(x, y - 0.006, z - 0.01), v3(x + 0.008 * Math.cos(a * 3), y + 0.014, z + 0.006), v3(x * 1.08, y + 0.004, z + 0.028)], (t) => 0.0085 * (1 - 0.7 * t), 6, {
        color: () => [base[0] * (0.7 + 0.5 * rand()), base[1] * (0.7 + 0.5 * rand()), base[2] * 0.9],
      });
    }
  }
  if (wool) {
    // Tied between the horns, with two loose ends.
    const y = 0.026;
    const x = spec.horn.path[1]![0];
    for (let k = 0; k < 3; k++) {
      red.tube(spline([v3(-x, y + k * 0.011, -0.016), v3(-x * 0.4, y + 0.012 + k * 0.009, 0.014), v3(x * 0.4, y + 0.012 + k * 0.009, 0.014), v3(x, y + k * 0.011, -0.016)], 16), () => 0.0078, 8, { color: () => [1, 1, 1] });
    }
    red.blob(place(0, y + 0.024, 0.022, 0.019, 0.016, 0.014), 12);
    for (const s of signs) red.tube(spline([v3(0, y + 0.02, 0.028), v3(s * 0.024, y - 0.004, 0.056), v3(s * 0.032, y - 0.02, 0.1)], 10), () => 0.0065, 7, { domeEnd: true });
  }

  const add = (parent: THREE.Object3D, part: string, sculpt: Sculpt, material: THREE.Material): void => {
    if (sculpt.empty) return;
    const mesh = new THREE.Mesh(sculpt.build(), material);
    mesh.name = `${name}: ${part}`;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  };
  add(group, 'body', skin, materials.coat);
  add(group, 'hooves', horn, materials.horn);
  add(head, 'face', face, materials.coat);
  add(head, 'horns', horns, materials.horn);
  add(head, 'eyes', eyes, materials.eye);
  add(head, 'crimson wool', red, materials.wool);
  return tagSource(group, 'beis_hamitbachayim');
}

// ---------------------------------------------------------------------------
// The lots. Yoma 3:9, 4:1.
// ---------------------------------------------------------------------------

/** Letters cut into burnished gold. */
function engravedGold(text: string): THREE.MeshStandardMaterial {
  const [w, h] = [768, 448];
  const canvas = () => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const [colour, relief] = [canvas(), canvas()];
  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(relief);
  bumpMap.anisotropy = 8;
  const font = '"Frank Ruhl Libre Variable", "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", "Times New Roman", serif';
  const draw = (): void => {
    for (const [target, ground, ink, edge] of [[colour, '#e2ad3f', '#4a2505', '#a36a17'], [relief, '#c0c0c0', '#202020', '#505050']] as const) {
      const c = target.getContext('2d')!;
      c.fillStyle = ground;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = edge;
      c.lineWidth = 10;
      c.strokeRect(30, 30, w - 60, h - 60);
      c.lineWidth = 4;
      c.strokeRect(50, 50, w - 100, h - 100);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.direction = 'rtl';
      c.font = `700 250px ${font}`;
      c.fillStyle = ink;
      c.fillText(text, w / 2, h * 0.54, w * 0.8);
    }
    map.needsUpdate = bumpMap.needsUpdate = true;
  };
  draw();
  // Draw again once the Hebrew font of the page has arrived.
  document.fonts?.load(`700 250px ${font}`, text).then(draw, () => undefined);
  return new THREE.MeshStandardMaterial({ name: `goral ${text}`, map, bumpMap, bumpScale: 2.4, metalness: 0.92, roughness: 0.27 });
}

/** The box for the lots on its stand, with both lots on view at its foot. */
function buildKalpi(materials: MaterialLibrary, wool: THREE.Material): THREE.Group {
  const { workshop: w, finish } = createWorkshop(materials, 'kalpi_lottery');
  const { m } = w;
  const [cedar, gold] = [m.lebanonCedar, m.pureGold];
  const stand = w.section('Kalpi stand', 'azarah', KALPI);
  // Marble stand: two steps, a moulded shaft and a broad table.
  box(stand, m.avneiKachal, [0, 0.07, 0], [1.62, 0.14, 1.95], 0.02);
  box(stand, m.avneiShish, [0, 0.2, 0], [1.42, 0.14, 1.75], 0.03);
  box(stand, m.avneiShish, [0, 0.86, 0], [0.94, 1.2, 1.24], 0.03);
  for (const s of signs) {
    for (const [x, z, turn] of [[s * 0.472, 0, 1], [0, s * 0.622, 0]] as const) {
      const size: Vec3 = turn ? [0.03, 0.8, 0.8] : [0.56, 0.8, 0.03];
      box(stand, m.avneiKachal, [x, 0.86, z], size, 0.01);
      const mark = new THREE.Group();
      mark.position.set(x * 1.03, 0.86, z * 1.03);
      mark.rotation.y = turn ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI;
      stand.add(mark);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        oval(mark, gold, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.012], [0.055, 0.055, 0.02], 10);
      }
      oval(mark, gold, [0, 0, 0.02], [0.05, 0.05, 0.03], 12);
    }
  }
  box(stand, m.avneiShish, [0, 1.51, 0], [1.14, 0.1, 1.44], 0.03);
  box(stand, m.avneiShish, [0, 1.62, 0], [1.42, 0.13, 1.86], 0.035);
  // Cedar box, open above: wide enough for two hands and no more (Yoma 39a).
  const top = 1.685;
  const chest = w.section('Kalpi', 'kohen_gadol', [KALPI[0], KALPI[1] + top, KALPI[2] - 0.12]);
  const [cw, ch, cd, wall] = [0.8, 0.66, 1.0, 0.07];
  box(chest, cedar, [0, 0.04, 0], [cw + 0.08, 0.08, cd + 0.08], 0.018);
  for (const s of signs) {
    box(chest, cedar, [(s * (cw - wall)) / 2, 0.08 + ch / 2, 0], [wall, ch, cd], 0.012);
    box(chest, cedar, [0, 0.08 + ch / 2, (s * (cd - wall)) / 2], [cw - 2 * wall, ch, wall], 0.012);
  }
  box(chest, cedar, [0, 0.09, 0], [cw - wall, 0.05, cd - wall]);
  for (const i of signs) {
    for (const j of signs) {
      turned(chest, gold, [(i * cw) / 2, 0.0, (j * cd) / 2], [[0, 0], [0.056, 0], [0.056, 0.07], [0.034, 0.1], [0.034, 0.62], [0.056, 0.66], [0.056, 0.74], [0.03, 0.77], [0.045, 0.81], [0.03, 0.85], [0, 0.865]], 18);
    }
  }
  frame(chest, gold, 0.1, cw + 0.045, cd + 0.045, 0.045, 0.05);
  crown(chest, gold, 0.69, cw + 0.04, cd + 0.04, 0.085);
  // Rosettes carved in the cedar, in gold frames.
  for (const s of signs) {
    for (const turn of [0, 1]) {
      const face = new THREE.Group();
      face.position.set(turn ? (s * cw) / 2 : 0, 0.4, turn ? 0 : (s * cd) / 2);
      face.rotation.y = turn ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI;
      chest.add(face);
      for (const e of turn ? [-0.21, 0.21] : [0]) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          oval(face, cedar, [e + Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0.006], [0.045, 0.045, 0.02], 10);
        }
        ring(face, gold, [e, 0, 0.004], 0.145, 0.009, 'z');
        oval(face, gold, [e, 0, 0.014], [0.03, 0.03, 0.02], 12);
      }
    }
  }
  const built = finish().group;

  // The lots lean on a rest at the southern end of the table.
  const lots = tagSource(new THREE.Group(), 'kohen_gadol');
  lots.name = 'Goralos';
  lots.position.set(...meters([KALPI[0], KALPI[1] + top, KALPI[2] + 0.66]));
  for (const [text, side] of [['לה׳', 1], ['לעזאזל', -1]] as const) {
    const lot = new THREE.Group();
    lot.name = `Goral ${text}`;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.128, 0.011), materials.pureGold);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.118), engravedGold(text));
    face.position.z = 0.0062;
    lot.add(plate, face);
    lot.position.set(side * 0.125, 0.06, 0.055);
    lot.rotation.x = -0.32;
    for (const mesh of [plate, face]) mesh.receiveShadow = true;
    plate.castShadow = true;
    lots.add(lot);
  }
  const rest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.018, 0.05), materials.lebanonCedar);
  rest.position.set(0, 0.006, 0.088);
  rest.castShadow = rest.receiveShadow = true;
  lots.add(rest);
  built.add(lots);

  // A crimson ribbon around the box, with a bow on the side of the lots.
  const ribbon = new Sculpt();
  const [x, z] = [(cw / 2 + 0.012) * AMAH, (cd / 2 + 0.012) * AMAH];
  const half = 0.016;
  const strip = (points: readonly THREE.Vector3[], across: (t: number) => THREE.Vector3, outward: THREE.Vector3): void => {
    ribbon.grid(points.length - 1, 4, (i, j, o) => {
      const p = points[i]!;
      const a = across(i / (points.length - 1));
      const k = (j / 4) * 2 - 1;
      o.x = p.x + a.x * k; o.y = p.y + a.y * k; o.z = p.z + a.z * k;
      o.u = i / points.length * 4; o.v = j / 4;
    }, { outward });
  };
  const y = 0.56 * AMAH;
  const upright = () => v3(0, half, 0);
  for (const s of signs) {
    strip([v3(-x, y, s * z), v3(x, y, s * z)], upright, v3(0, 0, s));
    strip([v3(s * x, y, -z), v3(s * x, y, z)], upright, v3(s, 0, 0));
    const bow = spline([v3(0, y, z + 0.006), v3(s * 0.05, y + 0.036, z + 0.028), v3(s * 0.094, y + 0.012, z + 0.02), v3(s * 0.05, y - 0.012, z + 0.012), v3(0, y, z + 0.008)], 26);
    strip(bow, () => v3(0, half * 0.75, half * 0.5), v3(0, 0.2, 1));
    const end = spline([v3(0, y, z + 0.01), v3(s * 0.026, y - 0.05, z + 0.022), v3(s * 0.038, y - 0.115, z + 0.012), v3(s * 0.056, y - 0.17, z + 0.018)], 22);
    strip(end, () => v3(half * 0.95, 0, 0), v3(0, 0, 1));
  }
  ribbon.blob(place(0, y, z + 0.012, 0.017, 0.019, 0.013), 14);
  const tied = tagSource(new THREE.Mesh(ribbon.build(), wool), 'four_sacred_dyes');
  tied.name = 'Kalpi ribbon';
  tied.position.set(...meters([KALPI[0], KALPI[1] + top, KALPI[2] - 0.12]));
  tied.castShadow = tied.receiveShadow = true;
  built.add(tied);
  return built;
}

// ---------------------------------------------------------------------------
// Lashon shel Zehoris. Yoma 6:8.
// ---------------------------------------------------------------------------

const CRIMSON = new THREE.Color('#b8141c');
const SNOW = new THREE.Color('#faf8f2');
/** Seconds for the crimson to turn white. */
const WHITENING = 4;

/** Dyed wool with the weave of the Me'il. */
function woolMaterial(materials: MaterialLibrary, name: string, vertexColors: boolean): THREE.MeshPhysicalMaterial {
  const weave = materials.meilTecheiles;
  return new THREE.MeshPhysicalMaterial({
    name, vertexColors, color: CRIMSON, normalMap: weave.normalMap, normalScale: weave.normalScale.clone(),
    roughness: 0.84, metalness: 0, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xff9a8c), side: THREE.DoubleSide,
  });
}

/** Where the wool hangs: half the distance between its hooks, the plane before the wall, and the height of the hooks. */
interface ThreadPlace { jamb: number; front: number; hook: number }

/**
 * A broad strip of wool tied to both jambs of the Ulam. It hangs low in the opening of forty amos,
 * where everyone in the Azarah can see it.
 */
function buildCrimsonThread(materials: MaterialLibrary, { jamb, front, hook }: ThreadPlace): { group: THREE.Group; update: (elapsed: number) => void; whiten: (share: number) => void } {
  const group = tagSource(new THREE.Group(), 'four_sacred_dyes');
  group.name = 'lashon_shel_zehoris';
  const wool = woolMaterial(materials, 'lashon shel zehoris', false);
  const [dip, fall] = [3.1, 7.4];
  interface Strip { mesh: THREE.Mesh; rows: number; cols: number; point: (u: number, v: number, t: number) => Vec3 }
  const strips: Strip[] = [];
  const add = (name: string, rows: number, cols: number, length: number, width: number, point: Strip['point']): void => {
    const geometry = new THREE.PlaneGeometry(1, 1, cols, rows);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * amah(width) * 2, uv.getY(i) * amah(length) * 2);
    const mesh = new THREE.Mesh(geometry, wool);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    // It sways, so its box is given with room to spare.
    group.add(mesh);
    strips.push({ mesh, rows, cols, point });
  };
  // Swag from jamb to jamb. Gathered at the hooks, it opens into soft folds between them.
  add('swag', 120, 20, 2 * jamb + 1.1, 1.5, (u, v, t) => {
    const s = u * 2 - 1;
    const open = Math.sqrt(Math.max(0, 1 - s ** 6));
    const breeze = Math.cos((s * Math.PI) / 2);
    const gust = 0.65 + 0.35 * Math.sin(t * 0.37);
    const sway = breeze * gust * (0.3 * Math.sin(t * 0.83 + s * 1.2) + 0.11 * Math.sin(t * 1.9 - s * 3.4));
    const ripple = breeze * 0.05 * Math.sin(s * 15 - t * 2.1) * (0.4 + v);
    const w = 0.16 + 0.62 * open;
    const fold = 0.12 * open * Math.sin(v * 5.6 + s * 0.8) + 0.03 * Math.sin(v * 17 + s * 5);
    return [front + 0.14 + sway + fold + ripple, hook - dip * (1 - s * s) - v * w * (1 + 0.1 * breeze) + 0.05 * breeze * Math.sin(t * 1.1 + s * 2), s * jamb];
  });
  for (const side of signs) {
    // A loose end down each jamb, cut in a swallowtail.
    add(`tail ${side}`, 60, 14, fall, 1, (u, v, t) => {
      const loose = u * u;
      const w = lerp(0.13, 0.46, Math.sqrt(u));
      const cut = u > 0.9 ? (1 - Math.abs(v)) * 0.7 * ((u - 0.9) / 0.1) : 0;
      const swing = loose * (0.24 * Math.sin(t * 0.95 + side) + 0.09 * Math.sin(t * 2.3 + u * 5 + side));
      const fold = 0.1 * Math.sin(v * 4.6 + u * 2.4) * Math.sqrt(u) + 0.04 * loose * Math.sin(u * 14 - t * 2.4);
      return [front + 0.2 + fold + Math.abs(swing) * 0.6, hook - 0.1 - u * fall + cut, side * jamb + v * w + swing * 0.8];
    });
    // Knot and golden hook.
    const knot = new Sculpt();
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + side;
      const r = amah(0.2);
      const loop = Array.from({ length: 22 }, (_, i) => {
        const b = (i / 21) * Math.PI * 2;
        return v3(amah(0.1) * Math.sin(b * 2 + a), Math.cos(b) * r * (1 + 0.1 * k), Math.sin(b) * r * Math.cos(a * 0.5 + 0.4));
      });
      knot.tube(loop, () => amah(0.085), 10);
    }
    const tied = new THREE.Mesh(knot.build(), wool);
    tied.name = 'knot';
    tied.position.set(...meters([front + 0.2, hook - 0.08, side * jamb]));
    const hookRing = new THREE.Mesh(new THREE.TorusGeometry(amah(0.34), amah(0.05), 14, 40), materials.pureGold);
    hookRing.name = 'hook';
    hookRing.rotation.y = Math.PI / 2;
    hookRing.position.set(...meters([front + 0.04, hook + 0.1, side * jamb]));
    for (const mesh of [tied, hookRing]) mesh.castShadow = mesh.receiveShadow = true;
    group.add(tied, hookRing);
  }
  group.userData.worldBounds = new THREE.Box3(v3(...meters([front - 1, hook - fall - 1, -jamb - 1.5])), v3(...meters([front + 2, hook + 1.5, jamb + 1.5])));
  const update = (elapsed: number): void => {
    for (const { mesh, rows, cols, point } of strips) {
      const position = mesh.geometry.getAttribute('position');
      for (let i = 0, k = 0; i <= rows; i++) {
        for (let j = 0; j <= cols; j++, k++) position.setXYZ(k, ...meters(point(i / rows, (j / cols) * 2 - 1, elapsed)));
      }
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    }
  };
  const whiten = (share: number): void => {
    wool.color.copy(CRIMSON).lerp(SNOW, share);
    wool.sheenColor.set(0xff9a8c).lerp(SNOW, share);
    // As if lit from within once it is white.
    wool.emissive.copy(SNOW);
    wool.emissiveIntensity = 0.42 * share * share;
  };
  update(0);
  whiten(0);
  return { group, update, whiten };
}

// ---------------------------------------------------------------------------
// The cloud over the Kapores. Vayikra 16:13.
// ---------------------------------------------------------------------------

const CLOUD_VERTEX = /* glsl */ `
attribute vec4 aPuff;
attribute vec4 aSeed;
attribute float aKind;
uniform float uTime;
uniform vec3 uSource;
uniform float uFloor;
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
varying float vFade;
varying float vWarm;
void main() {
  vec3 centre = aPuff.xyz;
  float size = aPuff.w;
  vFade = 1.0;
  if (aKind < 0.5) {
    // Straight up from the coals like a staff, then out under the ceiling.
    float life = fract(uTime / 15.0 + aSeed.x);
    float spread = smoothstep(0.45, 1.0, life);
    float turn = aSeed.y * 6.2831853 + life * 1.5;
    centre = uSource + vec3(cos(turn) * spread * 1.5, life * 3.3, sin(turn) * spread * 1.9);
    size = mix(0.16, 1.5, pow(life, 0.75));
    vFade = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.72, 1.0, life));
    vWarm = 1.0 - smoothstep(0.0, 0.4, life);
  } else {
    float t = uTime * mix(0.10, 0.19, aSeed.x) + aSeed.y * 40.0;
    centre += vec3(sin(t), 0.45 * sin(t * 1.31 + 1.7), cos(t * 0.83)) * mix(0.14, 0.34, aSeed.z);
    size *= 1.0 + 0.1 * sin(t * 1.7);
    vWarm = 0.35 * (1.0 - smoothstep(0.28, 2.88, centre.y - uFloor));
  }
  vSeed = aSeed.w * 37.0;
  vec4 world = modelMatrix * vec4(centre, 1.0);
  vec4 mv = viewMatrix * world;
  float spin = aSeed.z * 6.2831853 + uTime * (aSeed.w - 0.5) * 0.07;
  vec2 corner = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy;
  mv.xy += corner * size;
  vUv = position.xy;
  // The place of this corner of the puff, not of its centre, for the soft edges at the floor and the walls.
  vWorld = cameraPosition + transpose(mat3(viewMatrix)) * mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const CLOUD_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
varying float vFade;
varying float vWarm;
uniform float uTime;
uniform vec3 uGlow;
uniform vec3 uLow;
uniform vec3 uHigh;
${GLSL_NOISE}
void main() {
  float r = length(vUv) * 2.0;
  if (r > 1.0) discard;
  vec2 p = vUv * 2.1 + vSeed;
  float t = uTime * 0.085;
  float warp = tbFbm3(vec3(p * 0.9, t + vSeed));
  float n = tbFbm3(vec3(p * 1.5 + warp * 1.4, t * 1.4 + vSeed * 0.7));
  float body = 1.0 - smoothstep(0.1, 1.0, r + (0.5 - n) * 0.85);
  float density = body * body * smoothstep(0.12, 0.7, n + 0.14);
  float near = smoothstep(0.5, 2.1, length(vWorld - cameraPosition));
  vec3 room = smoothstep(vec3(0.0), vec3(0.55), vWorld - uLow) * smoothstep(vec3(0.0), vec3(0.55), uHigh - vWorld);
  float alpha = 0.34 * density * vFade * near * room.x * room.y * room.z;
  if (alpha < 0.002) discard;
  // Rolls of the cloud catch the light on their upper side.
  float light = 0.68 + 0.6 * smoothstep(0.35, 0.8, n) + 0.22 * vUv.y;
  vec3 tint = mix(vec3(1.0, 0.94, 0.82), vec3(1.0, 0.7, 0.38), vWarm);
  gl_FragColor = vec4(uGlow * tint * light * alpha, alpha * 0.82);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** The walls, the floor and the ceiling of the Kodesh HaKodashim, in amos. */
interface HolyRoom { low: Vec3; high: Vec3 }

/** A pillar of smoke from the fire-pan and a slow translucent cloud about the Aron. Every frame depends on `elapsed` alone. */
function buildHolyCloud(source: Vec3, { low, high }: HolyRoom): { group: THREE.Group; update: (elapsed: number) => void; setAtmosphere: (state: AtmosphereState) => void } {
  const group = new THREE.Group();
  group.name = 'holy_of_holies_incense';
  const rand = seededRandom(1613);
  const [rising, resting, veil] = [16, 60, 16];
  const count = rising + resting + veil;
  const puffs: number[] = [];
  const seeds: number[] = [];
  const kinds: number[] = [];
  for (let i = 0; i < count; i++) {
    seeds.push(i < rising ? i / rising : rand(), rand(), rand(), rand());
    kinds.push(i < rising ? 0 : 1);
    if (i < rising) puffs.push(0, 0, 0, 1);
    else if (i < rising + resting) {
      // A bank around the Aron and over the Kapores: thick at the sides, thin in the line of sight to the Cheruvim.
      const a = (i * 2.399963) % (Math.PI * 2);
      const ringed = 0.55 + 0.45 * Math.sqrt(rand());
      puffs.push(...meters([-124.2 + Math.cos(a) * 2.3 * ringed, low[1] + 0.7 + 4.1 * rand() ** 1.2, Math.sin(a) * 4.1 * ringed]), 1.1 + 0.85 * rand());
    } else {
      puffs.push(...meters([-124 + (rand() - 0.5) * 9, low[1] + 5.6 + 2.8 * rand(), (rand() - 0.5) * 12]), 1.9 + 1.1 * rand());
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aPuff', new THREE.InstancedBufferAttribute(new Float32Array(puffs), 4));
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(kinds), 1));
  geometry.instanceCount = count;
  geometry.boundingSphere = new THREE.Sphere(v3(...meters([-124, low[1] + 4.5, 0])), amah(10));
  const uniforms = {
    uLow: { value: v3(...meters(low)) },
    uHigh: { value: v3(...meters(high)) },
    uFloor: { value: amah(low[1]) },
    uTime: { value: 0 },
    uSource: { value: v3(...source) },
    uGlow: { value: new THREE.Color(1.25, 1.08, 0.8) },
  };
  const cloud = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    name: 'ketores cloud', vertexShader: CLOUD_VERTEX, fragmentShader: CLOUD_FRAGMENT, uniforms,
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  cloud.name = 'cloud of Ketores';
  cloud.renderOrder = 24;
  group.add(cloud);
  // It never leaves the room.
  group.userData.worldBounds = new THREE.Box3(v3(...meters([low[0] + 0.1, low[1] + 0.1, low[2] + 0.1])), v3(...meters([high[0] - 0.1, high[1] - 0.1, high[2] - 0.1])));
  return {
    group,
    update(elapsed) { uniforms.uTime.value = elapsed; },
    setAtmosphere({ beamStrength }) { uniforms.uGlow.value.setRGB(0.86, 0.69, 0.45).lerp(new THREE.Color(1.25, 1.08, 0.8), beamStrength); },
  };
}

// ---------------------------------------------------------------------------
// The golden fire-pan on the Even HaShtiyah. Yoma 5:2.
// ---------------------------------------------------------------------------

/** A pan with a long handle towards +X, full of live coals with Ketores on them. Its base is at the origin. */
function buildMachtah(materials: MaterialLibrary): THREE.Group {
  const pan = tagSource(new THREE.Group(), 'avodah_ketores');
  pan.name = 'machtah_even_hashtiyah';
  const gold = new Sculpt();
  gold.turned([[0.001, 0.012], [0.05, 0.012], [0.056, 0], [0.066, 0.002], [0.07, 0.014], [0.1, 0.024], [0.122, 0.05], [0.128, 0.076], [0.136, 0.082], [0.135, 0.09], [0.126, 0.09], [0.119, 0.078], [0.112, 0.052], [0.092, 0.032], [0.001, 0.028]], 48, new THREE.Matrix4());
  gold.tube(spline([v3(0.124, 0.066, 0), v3(0.2, 0.088, 0), v3(0.34, 0.092, 0), v3(0.47, 0.082, 0)], 26), (t, a) => (0.011 + 0.003 * Math.sin(t * Math.PI)) * (1 + 0.25 * Math.cos(a) ** 2), 12, { domeEnd: true });
  for (const x of [0.185, 0.45]) gold.blob(place(x, x < 0.3 ? 0.086 : 0.084, 0, 0.01, 0.019, 0.019), 14);
  // A foot near the end of the handle keeps the pan level.
  gold.tube([v3(0.43, 0.084, 0), v3(0.434, 0.04, 0), v3(0.44, 0.002, 0)], (t) => 0.007 + 0.005 * t, 10);
  const coals = new Sculpt();
  const rand = seededRandom(502);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.399963;
    const r = 0.1 * Math.sqrt((i + 0.5) / 46);
    const size = 0.013 + 0.009 * rand();
    coals.blob(place(Math.cos(a) * r, 0.056 + 0.03 * (1 - r * 9) + 0.008 * rand(), Math.sin(a) * r, size, size * 0.75, size * (0.8 + 0.5 * rand())), 7);
  }
  const incense = new Sculpt();
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4;
    const r = 0.05 * Math.sqrt(i / 60);
    incense.blob(place(Math.cos(a) * r, 0.098 - r * 0.35, Math.sin(a) * r, 0.006, 0.004, 0.006), 6);
  }
  for (const [name, sculpt, material] of [
    ['gold', gold, materials.pureGold],
    ['coals', coals, new THREE.MeshStandardMaterial({ name: 'machtah coals', color: 0x1c0d08, roughness: 0.95, emissive: 0xff4a12, emissiveIntensity: 1.5 })],
    ['ketores', incense, new THREE.MeshStandardMaterial({ name: 'machtah ketores', color: 0x6b4a2c, roughness: 1 })],
  ] as const) {
    const mesh = new THREE.Mesh(sculpt.build(), material);
    mesh.name = `machtah: ${name}`;
    mesh.castShadow = mesh.receiveShadow = true;
    pan.add(mesh);
  }
  return pan;
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>;

/** What differs in the earlier eras. The priest's places come from `getEraKohenGadolSpotAmos`. */
const SITES: Readonly<Record<EarlierEra, { room: HolyRoom; thread: ThreadPlace | null }>> = {
  mishkan: { room: { low: [-129, 0.04, -5], high: [-119, 10.3, 5] }, thread: null },
  // The ceiling of cloth sags to 9½ amos between walls of stone.
  shiloh: { room: { low: [-129, 0.04, -5], high: [-119, 9.6, 5] }, thread: null },
  bayis_rishon: { room: { low: [-133.8, 0.08, -9.8], high: [-114.5, 20, 9.8] }, thread: null },
  bayis_sheni_ezra: { room: { low: [-133.8, 22.08, -9.8], high: [-114, 42, 9.8] }, thread: null },
  // The doorway of this Ulam is 20 wide and 40 high, and its floor is at 22. Middos 3:7.
  bayis_sheni: { room: { low: [-133.8, 22.08, -9.8], high: [-114, 42, 9.8] }, thread: { jamb: 10.75, front: -50.18, hook: 34.6 } },
};
/** In both phases of Bayis Sheni there was no Aron, so the pan stood on the bare stone. Yoma 5:2. */
const WITHOUT_ARON: readonly EarlierEra[] = ['bayis_sheni_ezra', 'bayis_sheni'];
/** Where the pan stands on the Even HaShtiyah of Bayis Sheni, three etzba'os above the floor. */
const PAN_ON_STONE: Vec3 = [-123.5, 22 + 3 / 24, 0];
/** The hand that holds the pan, in metres from the feet of the figure with the pose `ketores_lifnim`. */
const PAN_IN_HAND = v3(-0.115, 1.13, 0.6);

/** Is in the shadow map and nowhere else. The Third model does this through `engine/visibility.ts`. */
const CASTER = new THREE.MeshBasicMaterial({ name: 'sequence-figure-shadow', colorWrite: false, depthWrite: false, side: THREE.DoubleSide });

/** One of the six eras, with everything that a stage can show there. */
interface Scene {
  figureFor: (state: SequenceSceneState) => BuiltKohanim | null;
  bull: THREE.Object3D;
  goats: THREE.Object3D;
  kalpi: THREE.Object3D;
  cloud: ReturnType<typeof buildHolyCloud>;
  thread: ReturnType<typeof buildCrimsonThread> | null;
  /** The fire-pan on the bare stone, and the stages that show it there. */
  pan: THREE.Object3D | null;
}
const PAN_STAGES = ['inner_ketores', 'hazaos'];

/**
 * Named groups: `kohen_gadol_<garments>_<place>`, `par_kohen_gadol`, `seirei_yom_hakippurim`,
 * `kalpi_lottery`, `lashon_shel_zehoris` and `holy_of_holies_incense`. The Kohen Gadol of the Heichal
 * stays in `refs.kohanim`; only his body is hidden while he serves elsewhere. The lamp light on him stays, or goes with him indoors.
 * In the earlier eras the rig shows the Kohen Gadol at every stage, also in the Heichal.
 */
export function buildAvodahSequences(
  materials: MaterialLibrary,
  skinMaps: PhotorealisticSkinMaps,
  refs: { kohanim: THREE.Group },
): AvodahSequenceController {
  const group = new THREE.Group();
  group.name = 'Avodah sequences';
  const eraGroup = new THREE.Group();
  eraGroup.name = 'Avodah sequences of the earlier eras';
  const main = refs.kohanim.children.find((o) => o.name === 'gadol');
  const body = main?.children.find((o) => o.name === 'body');
  if (!main || !body) throw new Error('The Kohen Gadol is missing from the Kohanim');
  // The fill light on his face goes with him inside the House. Outdoors he has the sun.
  const glow = main.children.find((o) => (o as THREE.PointLight).isPointLight);
  const glowHome = glow?.position.clone();
  const indoors: readonly KohenGadolPoseSpot[] = ['kodesh_hakodashim', 'paroches_sprinkle'];

  const figures = new Map<string, BuiltKohanim>();
  const figureAt = (garments: KohenGadolGarmentMode, spot: KohenGadolPoseSpot): BuiltKohanim => {
    const key = `${garments}_${spot}`;
    let figure = figures.get(key);
    if (!figure) {
      const station = spot === 'default_heichal' ? null : SPOTS[spot];
      figure = createKohenGadolFigure(materials, skinMaps, garments, station?.pose ?? 'incense_offering');
      figure.group.name = `kohen_gadol_${key}`;
      figure.group.visible = false;
      // Before the golden altar he takes the place of the main figure, which a shittah can move.
      figure.group.position.set(...(station ? meters(station.at) : main.position.toArray()));
      figure.group.rotation.y = station ? station.facing : main.rotation.y;
      updateFigureBounds(figure.group);
      group.add(figure.group);
      figures.set(key, figure);
    }
    return figure;
  };
  for (const [garments, spot] of CAST) figureAt(garments, spot);

  const wool = woolMaterial(materials, 'crimson wool', true);
  const beastMaterials: BeastMaterials = {
    coat: new THREE.MeshPhysicalMaterial({ name: 'hide', vertexColors: true, roughness: 0.62, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x9a6a48) }),
    horn: new THREE.MeshPhysicalMaterial({ name: 'horn', vertexColors: true, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    eye: new THREE.MeshPhysicalMaterial({ name: 'eye', vertexColors: true, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    wool,
  };
  const bull = sculptBeast('par_kohen_gadol', YOUNG_BULL, beastMaterials, 11);
  bull.position.set(...meters(BULL));
  // Both stand by the Kohen Gadol with their faces to the west: one at his right and one at his left.
  const goats = new THREE.Group();
  goats.name = 'seirei_yom_hakippurim';
  for (const side of signs) {
    const goat = sculptBeast(side < 0 ? 'seir_lashem' : 'seir_laazazel', HE_GOAT, beastMaterials, 23, side > 0);
    goat.position.set(...meters([KALPI[0] + 0.6, 4, KALPI[2] + side * 2.9]));
    goat.rotation.y = WEST;
    goats.add(goat);
  }
  const kalpi = buildKalpi(materials, wool);
  const thread = buildCrimsonThread(materials, { jamb: ULAM.opening.z[1] + 0.75, front: ULAM.opening.x[1] + 0.82, hook: 21.6 });
  // The smoke starts at the fire-pan in his hand.
  const pan = figureAt('bigdei_lavan', 'kodesh_hakodashim').group.localToWorld(PAN_IN_HAND.clone());
  const cloud = buildHolyCloud([pan.x, pan.y, pan.z], { low: [-134, 9, -10], high: [-114, 29, 10] });
  const third: Scene = {
    figureFor: ({ kohenGadolGarments: garments, kohenGadolSpot: spot }) => (garments === 'bigdei_zahav' && spot === 'default_heichal' ? null : figureAt(garments, spot)),
    bull, goats, kalpi, cloud, thread, pan: null,
  };
  const scenery = [bull, goats, kalpi, thread.group, cloud.group];
  for (const part of scenery) part.visible = false;
  group.add(...scenery);

  // --- The earlier eras --------------------------------------------------------------------------
  let atmosphere: AtmosphereState | null = null;

  /** The same object in another place, in full detail. `at` is where its point `from` comes to, in amos. */
  const copyTo = (part: THREE.Object3D, from: Vec3, at: Vec3, into: THREE.Object3D): THREE.Object3D => {
    const copy = part.clone();
    // The rooms of the Third House may have hidden the original just now.
    copy.traverse((o) => { o.layers.set(0); o.visible = true; });
    onlyFullDetail(copy);
    copy.position.add(v3(...meters([at[0] - from[0], at[1] - from[1], at[2] - from[2]])));
    copy.visible = false;
    into.add(copy);
    return copy;
  };

  const buildEra = (era: EarlierEra): Scene => {
    const site = SITES[era];
    const root = new THREE.Group();
    root.name = `Avodah sequences: ${era}`;
    const cast = new Map<string, BuiltKohanim>();
    const stageOf = ({ sequenceId, stageIndex }: SequenceSceneState): string =>
      (sequenceId ? getSequenceForEra(sequenceId, era).stages[stageIndex]?.id ?? '' : '');
    const onStone = (state: SequenceSceneState): boolean => WITHOUT_ARON.includes(era) && PAN_STAGES.includes(stageOf(state));
    const poseOf = (state: SequenceSceneState): Pose => {
      const { kohenGadolSpot: spot } = state;
      if (spot === 'default_heichal') return 'incense_offering';
      // The pan stands on the stone, so his hands are free: first in prayer, then for the blood.
      if (spot === 'kodesh_hakodashim' && onStone(state)) return stageOf(state) === 'hazaos' ? 'sprinkling' : 'prayer';
      return SPOTS[spot].pose;
    };
    const figureFor = (state: SequenceSceneState): BuiltKohanim => {
      const { kohenGadolGarments: garments, kohenGadolSpot: spot } = state;
      const pose = poseOf(state);
      const key = `${garments}_${spot}_${pose}`;
      let figure = cast.get(key);
      if (!figure) {
        figure = createKohenGadolFigure(materials, skinMaps, garments, pose);
        const { pos, yaw } = getEraKohenGadolSpotAmos(spot, era);
        figure.group.name = `kohen_gadol_${key}`;
        figure.group.visible = false;
        figure.group.position.set(...meters(pos));
        figure.group.rotation.y = yaw;
        figure.group.traverse((o) => {
          if (!o.userData.shadowOnly) return;
          (o as THREE.Mesh).material = CASTER;
          o.raycast = () => undefined;
        });
        root.add(figure.group);
        updateFigureBounds(figure.group);
        cast.set(key, figure);
      }
      return figure;
    };
    const [bx, by, bz] = getEraKohenGadolSpotAmos('azarah_bull', era).pos;
    const [lx, ly, lz] = getEraKohenGadolSpotAmos('lottery_north', era).pos;
    const lots: Vec3 = [lx - 1.75, ly, lz];
    let source: Vec3;
    let stonePan: THREE.Object3D | null = null;
    if (WITHOUT_ARON.includes(era)) {
      stonePan = buildMachtah(materials);
      stonePan.position.set(...meters(PAN_ON_STONE));
      stonePan.visible = false;
      root.add(stonePan);
      const [x, y, z] = meters(PAN_ON_STONE);
      source = [x, y + 0.1, z];
    } else {
      const { pos, yaw } = getEraKohenGadolSpotAmos('kodesh_hakodashim', era);
      source = PAN_IN_HAND.clone().applyAxisAngle(v3(0, 1, 0), yaw).add(v3(...meters(pos))).toArray();
    }
    const scene: Scene = {
      figureFor,
      bull: copyTo(bull, BULL, [bx - 1.13, by, bz - 2.2], root),
      goats: copyTo(goats, KALPI, lots, root),
      kalpi: copyTo(kalpi, KALPI, lots, root),
      cloud: buildHolyCloud(source, site.room),
      thread: site.thread && buildCrimsonThread(materials, site.thread),
      pan: stonePan,
    };
    if (atmosphere) scene.cloud.setAtmosphere(atmosphere);
    for (const part of [scene.cloud.group, scene.thread?.group]) {
      if (!part) continue;
      part.visible = false;
      root.add(part);
    }
    eraGroup.add(root);
    root.updateMatrixWorld(true);
    return scene;
  };

  const scenes = new Map<TempleEraId, Scene>([['bayis_shlishi', third]]);
  const sceneOf = (era: TempleEraId): Scene => {
    let scene = scenes.get(era);
    if (!scene) scenes.set(era, scene = buildEra(era as EarlierEra));
    return scene;
  };

  let current: SequenceSceneState = DEFAULT_SEQUENCE_STATE;
  let present: TempleEraId = 'bayis_shlishi';
  let scene = third;
  let shown: BuiltKohanim | null = null;
  let last = 0;
  /** When the wool began to turn. null = it has its final colour. */
  let turning: number | null = null;
  const hems = Object.values(MEIL_HEMS).map((name) => ({ name, model: main.getObjectByName(name)! }));

  const pose = (elapsed: number): void => {
    if (shown) {
      shown.update(elapsed);
      // His Me'il follows the reading that is chosen for the main figure.
      for (const { name, model } of hems) {
        shown.group.traverse((o) => { if (o.name === name) o.visible = model.visible; });
      }
    }
    const { thread, cloud, bull, goats } = scene;
    if (thread?.group.visible) thread.update(elapsed);
    if (cloud.group.visible) cloud.update(elapsed);
    // A calm breath, at most a few millimetres.
    if (bull.visible) bull.scale.x = 1 + 0.008 * Math.sin(elapsed * 1.5);
    if (goats.visible) goats.children.forEach((goat, i) => { goat.scale.x = 1 + 0.01 * Math.sin(elapsed * 2.1 + i * 2); });
  };

  const update = (elapsed: number): void => {
    if (turning !== null) {
      // A clock that stands still or runs back means a still picture, so the wool takes its final colour.
      const share = elapsed > last ? (elapsed - turning) / WHITENING : 1;
      scene.thread?.whiten(smoothstep(share, 0, 1));
      if (share >= 1) turning = null;
    }
    last = elapsed;
    if (current.active) pose(elapsed);
  };

  const apply = (state: SequenceSceneState, era: TempleEraId = present): void => {
    const before = current.active && era === present ? current.crimsonThread : 'none';
    current = { ...state };
    const { active, kohenGadolSpot: spot } = state;
    if (shown) shown.group.visible = false;
    if (era !== present) {
      for (const part of [scene.bull, scene.goats, scene.kalpi, scene.pan, scene.cloud.group, scene.thread?.group]) if (part) part.visible = false;
      present = era;
    }
    if (active || scenes.has(era)) scene = sceneOf(era);
    shown = active ? scene.figureFor(state) : null;
    const inThird = scene === third;
    body.visible = !shown || !inThird;
    if (shown) {
      shown.group.visible = true;
      if (inThird && spot === 'default_heichal' && !shown.group.position.equals(main.position)) {
        shown.group.position.copy(main.position);
        updateFigureBounds(shown.group);
      }
    }
    if (glow && glowHome) {
      glow.position.copy(glowHome);
      if (shown && inThird && indoors.includes(spot)) main.worldToLocal(shown.group.localToWorld(glow.position));
    }
    const { bull, goats, kalpi, cloud, thread, pan } = scene;
    bull.visible = active && state.showBullOfferings;
    kalpi.visible = active && state.kalpiLotteryVisible;
    goats.visible = bull.visible && kalpi.visible;
    cloud.group.visible = active && state.holyOfHoliesIncense;
    if (pan) pan.visible = active && state.sequenceId !== null && PAN_STAGES.includes(getSequenceForEra(state.sequenceId, era).stages[state.stageIndex]?.id ?? '');
    const thread_ = active ? state.crimsonThread : 'none';
    if (thread) {
      thread.group.visible = thread_ !== 'none';
      if (thread_ !== before) {
        // It turns before our eyes only when it was red a moment ago.
        turning = thread_ === 'white' && before === 'red' ? last : null;
        thread.whiten(thread_ === 'white' && turning === null ? 1 : 0);
      }
    }
    if (active) pose(last);
  };
  return {
    group, eraGroup, apply, update,
    setEra: (era) => { if (era !== present) apply(current, era); },
    setAtmosphere(state) {
      atmosphere = state;
      for (const { cloud } of scenes.values()) cloud.setAtmosphere(state);
    },
  };
}
