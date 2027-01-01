/**
 * Live variants for the disputes in ../data/shittos.ts.
 *
 * Each variant is built once and stays hidden until it is chosen. `apply` shows it and hides the
 * default that it replaces. The defaults are the named groups of sacredVessels.ts,
 * templeArchitecture.ts and kohanim.ts. With DEFAULT_SHITTAH nothing differs from the plain model.
 *
 * The earlier eras are built by templeEras.ts. `applyToEra` gives them the readings about vessels that they share.
 *
 * Lights: a variant has as many lamps as the default that it replaces, so the number of lights in
 * the scene never changes. A change would make three compile every material again.
 *
 * Dimensions are in amos: +X east, -Z north, +Y up.
 */
import { ironPlates } from './kolehOrev';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, ARON, CHEL, EVEN_HASHTIYAH_WEST_DX, GIZRAH, HAR_HABAYIS, HEICHAL, KEVESH, KODESH_HAKODASHIM, LEVELS, LISHKOS_HAKODESH, MENORAH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, OUTER_GATES, PARTITION, RITZPAH, ROOF, SHULCHAN, SOREG_LINE, TEFACH, ULAM, WATER_PATH, amah, chelStrips, meters, rampY, soregRuns } from '../data/dimensions';
import type { Bounds, SoregKind, SoregRun, Vec3 } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { DEFAULT_SHITTAH, aliyahStandsAlone } from '../data/shittahDefaults';
import type { ShittahOptions } from '../data/shittahDefaults';
import { AMAH_STANDARDS } from '../data/units';
import { COURT_PLANS, courtPlan } from '../cinematic/chamberGround/sheniCourt';
import { CEDAR_ALTAR as CEDAR_ALTAR_SIZE, EZRAS_NASHIM_THIRD, NASHIM_STEPS, STEP_EILIM, STEP_WINGS, vesselTurns } from '../specs/shittos';
import { buildStepWings } from './stepWings';
import { setShownMountHalf, terrainHeightAt } from '../engine/scene';
import { setChalifosMode } from './chalifos';
import { tagSource } from '../engine/sourceTags';
import { detailLevels, markShadowOnly } from '../engine/visibility';
import type { AtmosphereState } from '../materials/shaders';
import { TILE_METERS, applyBoxUV } from '../materials/textures';
import type { MaterialLibrary, MaterialName } from '../materials/textures';
import { RAMCHAL_MASTER_DIMS } from '../specs/ramchalMasterPlan';
import { buildRamchalMasterLayout } from './ramchalMasterBuilder';
import { MEIL_HEMS, updateFigureBounds } from './kohanim';
import { beatenGold, box, buildIncenseHearth, buildLampstand, buildRamp, createWorkshop, crown, frame, oval, rod, setAltarFirewoodSpecies, setAltarHorns, setAltarMaarachos, setAltarWhitewashCadence, setAronPoles, setAronZerCrown, setBazichimPlacement, setBeisHaMitbachayimGrid, setCheruvimFacing, setEvenHaMaalos, setGoldenAltarSprinkling, setGoralosMaterial, setKinnorStrings, setKiyorMuchni, setKiyorPedestalShape, setKiyorSpigots, setKodsheiAltarTop, setLechemShape, setMagrefahForm, setMenorahBase, setMenorahEmergencyWood, setMenorahGoblets, setMenorahHeight, setNerMaaraviWicks, setNisuchSefalimMaterial, setParochesThickness, setSacredLiquidMeasures, setShulchanDimensions, setShulchanMisgeres, setShulchanTubes, setTamidMenorahInterleave, setVesselTecheilesHue, setYomKippurMatzlifArc, tone } from './sacredVessels';
import type { BranchPath, BuiltVessels, Workshop } from './sacredVessels';
import { HEICHAL_DOOR_ANCHOR, HEICHAL_DOOR_GROUPS, LISHKOS_AREAS, MAAKEH_HEIGHT, buildArea, buildArtzmitaDoors, buildGateEilim, buildLishkosRamchal, buildUlamPortal, goldenRoom, palmFit, ULAM_NICHE_PALMS } from './templeArchitecture';
import type { Kit } from './templeArchitecture';

export interface ShittahController {
  group: THREE.Group;
  /** Show one reading of each dispute. */
  apply: (options: ShittahOptions) => void;
  /**
   * The same for the vessels of an earlier era. `root` is the group of that era. Call it each time that the era is shown
   * or a reading changes, after `apply` with the same options and with the Temple at its own scale (1 amah = AMAH).
   */
  applyToEra: (root: THREE.Object3D, era: TempleEraId, options: ShittahOptions) => void;
  /** Called after vessels came to stand in another place, since the culling keeps their boxes. */
  onMoved?: () => void;
  update: (elapsed: number) => void;
  /** Light of the hour for the flames and the smoke. Call it when the light preset changes. */
  setAtmosphere?: (state: AtmosphereState) => void;
  /** Dispose auxiliary variant resources (e.g. Devir contact AO texture/geometry/material). */
  dispose?: () => void;
}

const signs = [-1, 1] as const;
const series = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));

// ---------------------------------------------------------------------------
// Vessels
// ---------------------------------------------------------------------------

/**
 * One quarter of an ellipse. It leaves the shaft level and reaches the lamp upright, so each pair of
 * branches makes a half round and all six end on the line of the middle lamp.
 */
class QuarterEllipse extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly start: Vec3, private readonly end: Vec3) { super(); }
  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [x, y, z] = this.start;
    const angle = (t * Math.PI) / 2;
    return target.set(x, y + (this.end[1] - y) * (1 - Math.cos(angle)), z + (this.end[2] - z) * Math.sin(angle));
  }
}
const curvedBranch: BranchPath = ({ start, end }) => new QuarterEllipse(start, end);

/**
 * Yechezkel 43:17: "its steps face east". The ramp is 11.6 amos wide instead of 16, so that its foot
 * lies between the two wings of the Duchan. The stream passes under it through an arch.
 */
const EAST_RAMP_WIDTH = 11.6;
function eastRamp(w: Workshop): void {
  // In the frame of the southern ramp: +x becomes north. The Yesod has no east side, so only the Sovev has a branch.
  buildRamp(w, {
    width: EAST_RAMP_WIDTH,
    turn: Math.PI / 2,
    opening: 'culvert',
    sideRamps: [{ foot: [6.25, rampY(30), 30], head: [9.2, 4 + 35 / 6, MIZBEACH_HAOLAH.sovev.x[1] + KEVESH.gap], width: 0.9 }],
  });
}

/** Yechezkel 41:22: 2 × 2 × 3 amos wooden-core incense altar wholly overlaid with pure gold (Chagigah 27a; Radak & Malbim), so no bare wood shows in the Heichal. Its size is shared with the walkers' ground. */
const CEDAR_ALTAR = { ...CEDAR_ALTAR_SIZE, horn: [0.27, 0.42, 0.27] as Vec3 };
function cedarAltar(w: Workshop): void {
  const { m } = w;
  const { size, height, horn } = CEDAR_ALTAR;
  const [x, floor, z] = MIZBEACH_HAZAHAV.position;
  // Chagigah 27a ("וכי של עץ היה והלא מצופה זהב היה?"): wooden core wholly overlaid with pure gold.
  const bodyGold = m.pureGold;
  const gold = m.pureGold;
  const g = w.section('Yechezkel gold-overlaid incense altar', 'mizbeach_hazahav', [x, floor, z]);
  const body = size - 0.18;
  // Plinth in two stages, then the gold-overlaid body with its corner posts.
  box(g, bodyGold, [0, 0.11, 0], [size, 0.22, size], 0.02);
  box(g, bodyGold, [0, 0.29, 0], [size - 0.07, 0.14, size - 0.07], 0.03);
  box(g, bodyGold, [0, height / 2, 0], [body - 0.1, height - 0.08, body - 0.1], 0.012);
  for (const i of signs) {
    for (const j of signs) {
      const at: Vec3 = [(i * (body - 0.17)) / 2, 0, (j * (body - 0.17)) / 2];
      box(g, bodyGold, [at[0], height / 2, at[2]], [0.23, height - 0.16, 0.23], 0.024);
      for (const y of [0.5, 1.46, height - 0.34]) box(g, gold, [at[0], y, at[2]], [0.262, 0.07, 0.262], 0.012);
    }
  }
  // Two tiers of raised gold-overlaid panels, each in a gilded frame.
  for (const [y, h] of [[0.6, 0.78], [1.56, 1.0]] as const) {
    for (const turn of [0, 1, 2, 3]) {
      const face = new THREE.Group();
      face.rotation.y = (turn * Math.PI) / 2;
      g.add(face);
      const out = (body - 0.1) / 2;
      const wide = body - 0.56;
      box(face, bodyGold, [0, y + h / 2, out + 0.012], [wide, h, 0.05], 0.02);
      box(face, bodyGold, [0, y + h / 2, out + 0.036], [wide - 0.26, h - 0.26, 0.05], 0.022);
      for (const s of signs) {
        box(face, gold, [(s * (wide - 0.09)) / 2, y + h / 2, out + 0.038], [0.034, h - 0.056, 0.036], 0.01);
        box(face, gold, [0, y + h / 2 + (s * (h - 0.09)) / 2, out + 0.038], [wide - 0.056, 0.034, 0.036], 0.01);
      }
    }
  }
  frame(g, gold, 0.235, size + 0.012, size + 0.012, 0.045, 0.06);
  frame(g, gold, 0.385, size - 0.05, size - 0.05, 0.04, 0.06);
  // Gilded cornice under the golden crown (zer zahav).
  frame(g, bodyGold, height - 0.2, size - 0.06, size - 0.06, 0.12, 0.16);
  frame(g, bodyGold, height - 0.1, size + 0.03, size + 0.03, 0.1, 0.2);
  crown(g, gold, height - 0.075, size + 0.05, size + 0.05, 0.1);
  const top = floor + height;
  const corner = size / 2 - horn[0] / 2 - 0.03;
  buildIncenseHearth(w, {
    horns: signs.flatMap((i) => signs.map((j): Vec3 => [x + i * corner, top, z + j * corner])),
    hornSize: horn,
    coals: [x, top, z],
    smoke: [x, top + 0.15, z],
    spread: 1.9,
  });
}

/**
 * The Yesod on the two sides where Middos 3:1 leaves it out: "an amah around it" (Yechezkel 43:17).
 * The ramps and their branches are solid, so the stone runs through them unseen.
 */
function yesodAllRound(w: Workshop): void {
  const g = w.section('Yesod all round', 'mizbeach_haolah');
  const [bottom, top] = MIZBEACH_HAOLAH.yesod[0]!.y;
  const inner = MIZBEACH_HAOLAH.sovev.x[1];
  const outer = MIZBEACH_HAOLAH.yesod[MIZBEACH_HAOLAH.yesod.length - 1]!.z[1];
  // Its foot stands a little way into the floor, below the foot of the Kevesh.
  const foot = bottom - 0.02;
  const y = (foot + top) / 2;
  const h = top - foot;
  const returnEnd = -inner + 1;
  box(g, w.m.altarWhitewash, [(inner + outer) / 2, y, (returnEnd + outer) / 2], [outer - inner, h, outer - returnEnd]);
  box(g, w.m.altarWhitewash, [(returnEnd + inner) / 2, y, (inner + outer) / 2], [inner - returnEnd, h, outer - inner]);
}

/** What projects from the middle of the Aron: its long face to the east, clear of the poles on the two short sides. */
const LEDGE = { x: ARON.size[0] / 2 + 0.03, deep: 0.5, long: 1.5, top: 0.92, thick: 0.06 } as const;

/**
 * "A ledge projected from it, and on it the Sefer Torah lay." Bava Basra 14a–b, for Rabbi Yehudah. Beaten gold on two
 * brackets, with a low rim that keeps the scroll from rolling off.
 */
function scrollLedge(w: Workshop): void {
  const { m } = w;
  const gold = beatenGold(m.pureGold, 0.05);
  const plain = (name: string, color: number, roughness: number): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({ name, color, roughness });
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    return mat;
  };
  const vellum = plain('Vellum of the scroll', 0xffe9bf, 0.7);
  const wood = plain('Rollers of the scroll', 0x7a4a24, 0.6);
  const g = w.section('Sefer Torah on its ledge', 'aron_habris', ARON.position);
  const { x, deep, long, top, thick } = LEDGE;
  const middle = x + deep / 2;
  // The hollows of the beaten work are darker, as on the vessels beside it.
  const beaten = (at: Vec3, size: Vec3, bevel: number, light = 1): void => { tone(box(g, gold, at, size, bevel).geometry, () => light); };
  beaten([middle, top - thick / 2, 0], [deep, thick, long], 0.018);
  beaten([middle, top - thick - 0.018, 0], [deep - 0.08, 0.036, long - 0.08], 0.01, 0.6);
  beaten([x + deep - 0.022, top + 0.035, 0], [0.044, 0.07, long], 0.012);
  for (const s of signs) {
    beaten([middle, top + 0.035, s * (long / 2 - 0.022)], [deep - 0.044, 0.07, 0.044], 0.012);
    // A bracket: a plate on the face of the Aron and a quarter round under the ledge.
    const z = s * (long / 2 - 0.3);
    beaten([x + 0.014, top - 0.29, z], [0.028, 0.4, 0.13], 0.01, 0.8);
    const arm = new THREE.Shape();
    arm.moveTo(0, 0).lineTo(deep - 0.09, 0).quadraticCurveTo(0.06, -0.04, 0, -0.38).closePath();
    const bracket = new THREE.ExtrudeGeometry(arm, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }).translate(x + 0.02, top - thick, z - 0.035);
    g.add(new THREE.Mesh(tone(bracket, () => 0.85), gold));
  }
  // The scroll, rolled from both ends to its middle: six handbreadths long and as many round. Bava Basra 14a.
  const [roll, half] = [0.083, 0.5];
  const y = top + roll + 0.002;
  box(g, vellum, [middle, y + roll * 0.9, 0], [roll * 2, 0.008, half * 1.96]);
  for (const s of signs) {
    const at = middle + s * (roll + 0.003);
    rod(g, vellum, [at, y, -half], [at, y, half], roll, roll, 32);
    rod(g, wood, [at, y, -0.66], [at, y, 0.66], 0.019);
    for (const e of signs) {
      rod(g, wood, [at, y, e * half], [at, y, e * (half + 0.022)], roll + 0.006, roll + 0.006, 28);
      oval(g, wood, [at, y, e * 0.67], [0.03, 0.03, 0.026]);
    }
  }
}

// ---------------------------------------------------------------------------
// Vessels that turn in their place. Menachos 98b–99a.
// ---------------------------------------------------------------------------

const homesOf = new WeakMap<THREE.Object3D, { readonly position: THREE.Vector3; readonly turn: number; readonly scaleX: number }>();
/** The places and the leans of a batch of Menorah flames as they were built. Meshes may share these buffers, so each buffer has one home. */
const flameHomes = new WeakMap<THREE.BufferAttribute, Float32Array>();
/** How far the middle flames of a batch have turned back by now. */
const flameTurns = new WeakMap<THREE.InstancedMesh, number>();

/** Where it was built, in the units of its parent. */
const homeOf = (object: THREE.Object3D): THREE.Vector3 => homesOf.get(object)?.position ?? object.position;

function getHome(object: THREE.Object3D) {
  let home = homesOf.get(object);
  if (!home) homesOf.set(object, home = { position: object.position.clone(), turn: object.rotation.y, scaleX: object.scale.x });
  return home;
}

/** Shift `object` along X from its built position, keeping Y/Z and rotation unchanged. */
function shiftX(object: THREE.Object3D, dx: number, scaleXFactor = 1): void {
  const home = getHome(object);
  object.position.x = home.position.x + dx;
  object.scale.x = home.scaleX * scaleXFactor;
  object.updateMatrix();
  object.updateWorldMatrix(true, true);
}

/** Turn `object` by `angle` about the upright line through `pivot`, counted from where it was built. The pivot is in the units of its parent. */
function turnAbout(object: THREE.Object3D, pivot: THREE.Vector3, angle: number, shiftZ = 0): void {
  const home = getHome(object);
  const keepY = object.position.y;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [x, z] = [home.position.x - pivot.x, home.position.z - pivot.z];
  if (angle) object.position.set(pivot.x + x * cos + z * sin, keepY, pivot.z - x * sin + z * cos + shiftZ);
  else {
    object.position.set(home.position.x, keepY, home.position.z + shiftZ);
  }
  object.rotation.y = home.turn + angle;
  // Fixed vessels do not renew their own matrices.
  object.updateMatrix();
  object.updateWorldMatrix(true, true);
}

/** Turn the bowl of a middle lamp back about its own middle, against a stand that has turned by `angle`. Returns whether it moved. */
function turnBowlBack(bowl: THREE.Object3D, angle: number): boolean {
  const home = getHome(bowl);
  if (bowl.rotation.y === home.turn - angle) return false;
  bowl.rotation.y = home.turn - angle;
  bowl.updateMatrix();
  bowl.updateWorldMatrix(true, true);
  return true;
}

/**
 * The same for the middle flames of a batch (or for their halos), about the middle of the bowl. `bowl` is in the units of the
 * batch, from where it was built. Everything is counted from the flames as they were built, so calls never add up. Returns whether they moved.
 */
function turnFlamesBack(o: THREE.Object3D, middles: readonly number[], bowl: { readonly x: number; readonly z: number }, angle: number): boolean {
  const flames = o as THREE.InstancedMesh;
  if (!flames.isInstancedMesh || (flameTurns.get(flames) ?? 0) === angle) return false;
  const tilt = flames.geometry.getAttribute('aTilt') as THREE.InstancedBufferAttribute;
  const homeOfBuffer = (buffer: THREE.BufferAttribute, known?: Float32Array): Float32Array => {
    let home = known ?? flameHomes.get(buffer);
    if (!home) flameHomes.set(buffer, home = Float32Array.from(buffer.array));
    return home;
  };
  const places = homeOfBuffer(flames.instanceMatrix, flames.userData.homeMatrices as Float32Array | undefined);
  const leans = homeOfBuffer(tilt, flames.userData.homeTilts as Float32Array | undefined);
  // What lies (x, z) from the bowl now lies there turned by -angle, and the stand turns it round again.
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const place = new THREE.Matrix4();
  for (const i of middles) {
    place.fromArray(places, i * 16);
    const [x, y, z] = [place.elements[12]! - bowl.x, place.elements[13]!, place.elements[14]! - bowl.z];
    flames.setMatrixAt(i, place.setPosition(bowl.x + x * cos - z * sin, y, bowl.z + x * sin + z * cos));
    const [lx, lz] = [leans[i * 2]!, leans[i * 2 + 1]!];
    tilt.setXY(i, lx * cos - lz * sin, lx * sin + lz * cos);
  }
  flames.instanceMatrix.needsUpdate = true;
  tilt.needsUpdate = true;
  if (flames.boundingBox) flames.computeBoundingBox();
  flames.computeBoundingSphere();
  flameTurns.set(flames, angle);
  return true;
}

const SHULCHAN_SECTIONS = ['Shulchan', 'Senifim', 'Kanim', 'Lechem HaPanim', 'Bazichei Levonah'] as const;

/**
 * A quarter turn that takes the Kohen who stands at the vessel with it, to the side of the room and away from the wall.
 * He stands at the end of a vessel once it has turned, and would be in its way. `from` is his place from the middle of
 * the vessel, before the turn.
 */
function quarterTurn(from: THREE.Vector3, wallSide: number): number {
  // A quarter turn puts (x, z) at (z, -x), and the opposite turn at (-z, x).
  if (Math.abs(from.x) >= Math.abs(from.z)) return Math.sign(from.x) === Math.sign(wallSide) ? Math.PI / 2 : -Math.PI / 2;
  return from.z > 0 ? Math.PI / 2 : -Math.PI / 2;
}

/** Meshes that are smaller than this on every side, in metres, throw no shadow: half an amah, as in specCompiler.ts. */
const TINY_CASTER = amah(0.5);

/**
 * The finest version of every mesh in `source`, in metres. The culling tests a vessel with versions by the rooms of the
 * Third House, so an earlier era takes plain meshes. It also switches layers off, which a copy must not inherit.
 */
function finestCopy(source: THREE.Object3D): THREE.Group {
  const copy = new THREE.Group();
  source.updateWorldMatrix(true, true);
  const inverse = source.matrixWorld.clone().invert();
  const take = (o: THREE.Object3D): void => {
    if (o instanceof THREE.Mesh) {
      let mesh = new THREE.Mesh(o.geometry, o.material);
      if (o instanceof THREE.InstancedMesh) {
        const many = new THREE.InstancedMesh(o.geometry, o.material, 0);
        many.instanceMatrix = o.instanceMatrix;
        many.count = o.instanceMatrix.count;
        mesh = many;
      }
      mesh.name = o.name;
      mesh.receiveShadow = true;
      mesh.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
      // Small details stay out of the shadow pass.
      const { min, max } = new THREE.Box3().setFromObject(mesh);
      mesh.castShadow = Math.max(max.x - min.x, max.y - min.y, max.z - min.z) >= TINY_CASTER;
      copy.add(mesh);
    } else for (const child of o.userData.detailErrors ? o.children.slice(0, 1) : o.children) take(child);
  };
  take(source);
  return copy;
}

/** In the chest of the Aron the Luchos alone are of stone, so all else in that section is the scroll and its tray. */
function showInnerScroll(root: THREE.Object3D, materials: MaterialLibrary, visible: boolean): void {
  root.traverse((o) => {
    if (o.name !== 'Luchos and Sefer Torah') return;
    o.traverse((part) => {
      if (!(part instanceof THREE.Mesh) || part.material === materials.jerusalemLimestone) return;
      // An LOD of an earlier era chooses which of its meshes are visible in each frame, so switch the whole of it.
      (part.parent instanceof THREE.LOD ? part.parent : part).visible = visible;
    });
  });
}

// ---------------------------------------------------------------------------
// The outer Ritzpah on columns. Yechezkel 40:17 with Rashi and Radak; 42:6: "columns like the columns of the courts".
// ---------------------------------------------------------------------------

/** Underside, deck and rail, level with the roofs of the thirty chambers. `front` is the edge of the paving. */
const GALLERY = { front: 200.6, back: 217.7, soffit: 11.3, deck: 14, spacing: 8.2 } as const;

/** One straight length, from `a0` to `a1` along the wall, with the court on the side that `s` points away from. */
function galleryRun(kit: Kit, axis: 'x' | 'z', s: number, a0: number, a1: number, rail: readonly [number, number]): void {
  const { front, back, soffit, deck, spacing } = GALLERY;
  const floor = RITZPAH[0]!.y[1];
  const through = (t0: number, t1: number): [number, number] => (s < 0 ? [-t1, -t0] : [t0, t1]);
  const at = (a: number, y: number, t: number): Vec3 => (axis === 'x' ? [a, y, s * t] : [s * t, y, a]);
  const count = Math.max(2, Math.round((a1 - a0) / spacing));
  const step = (a1 - a0 - 2.4) / count;
  const rows = [front + 1.1, (front + back) / 2 + 0.4];
  for (const t of rows) {
    // Architrave in two fasciae, with a fillet of blue marble under it on the side of the court.
    kit.slab('limestone', axis, [a0, a1], [soffit, soffit + 0.75], through(t - 0.62, t + 0.62));
    kit.slab('shish', axis, [a0, a1], [soffit + 0.75, soffit + 1.35], through(t - 0.74, t + 0.74));
    for (let i = 0; i <= count; i++) {
      const a = a0 + 1.2 + i * step;
      kit.slab('kachal', axis, [a - 1, a + 1], [floor - 0.02, floor + 0.22], through(t - 1, t + 1));
      kit.put('column', at(a, floor + 0.22, t), { s: [0.82, (soffit - floor - 0.22) / 10, 0.82] });
    }
  }
  // Cedar joists from the court to the chambers, under cedar boards.
  const joists = Math.round((a1 - a0) / 2.05);
  for (let i = 0; i <= joists; i++) {
    const a = a0 + 0.3 + (i * (a1 - a0 - 0.6)) / joists;
    kit.slab('cedar', axis, [a - 0.24, a + 0.24], [soffit + 1.35, soffit + 2], through(front + 0.5, back));
  }
  kit.slab('cedar', axis, [a0, a1], [soffit + 2, soffit + 2.2], through(front + 0.5, back));
  kit.slab('pave', axis, [a0 + 0.02, a1 - 0.02], [soffit + 2.2, deck], through(front + 0.2, back));
  // Cornice and rail along the court.
  kit.slab('shish', axis, [a0, a1], [soffit + 1.35, soffit + 2.2], through(front + 0.02, front + 0.5));
  kit.slab('shish', axis, [a0, a1], [soffit + 2.2, deck - 0.12], through(front - 0.35, front + 0.2));
  kit.slab('shish', axis, [a0, a1], [deck - 0.12, deck + 0.04], through(front - 0.55, front + 0.6));
  kit.balustrade('shish', axis, rail, s * (front + 0.15), deck + 0.04, 2.1, spacing);
}

function ritzpahOnColumns(kit: Kit): void {
  const { front, back, soffit, deck } = GALLERY;
  // Clear of the gatehouses in the middle of each side, and of the kitchens in the corners.
  const [gate, kitchen] = [13.6, 213.4];
  for (const s of signs) {
    kit.wing(`east ${s}`, () => galleryRun(kit, 'z', 1, s < 0 ? -front : gate, s < 0 ? -gate : front, s < 0 ? [-front, -gate] : [gate, front]));
    for (const e of signs) {
      const [a0, a1] = e < 0 ? [-kitchen, -gate] : [gate, kitchen];
      kit.wing(`${s} ${e}`, () => galleryRun(kit, 'x', s, a0, a1, e < 0 ? [a0, a1] : [gate, front]));
    }
    // Ends of the deck beside the gatehouses.
    for (const [axis, side] of [['x', 1], ['z', -1], ['z', 1]] as const) {
      const a: [number, number] = axis === 'x' ? [front, back] : side < 0 ? [-back, -front] : [front, back];
      kit.slab('shish', axis, a, [soffit + 1.3, deck + 0.04], s < 0 ? [-gate, -gate + 0.3] : [gate - 0.3, gate]);
      kit.balustrade('shish', axis, a, s * (gate + 0.5), deck + 0.04, 2.1, 9);
    }
  }
}

// ---------------------------------------------------------------------------
// Two curtains, each open at another end. Yoma 5:1.
// ---------------------------------------------------------------------------

/**
 * Closed elliptical spun-gold cuff band with top/bottom rolled bead lips and a gently domed outer belly.
 * Uses analytic welded normals across `a = 0 / 2π` so there are zero flat vertical stripes or seam creases.
 */
function rolledEllipticalCuff(xHalf: number, zHalf: number, halfH: number, thick: number, beadR: number, radialSegments = 48): THREE.BufferGeometry {
  const midR = -thick * 0.5;
  const rIn = midR - beadR;
  const belly = thick * 0.25;
  const joinAngle = 0.42;
  const joinY = halfH - beadR * Math.sin(joinAngle);
  const prof: [number, number][] = [];
  for (let s = 0; s <= 7; s++) {
    const t = Math.PI + (Math.PI + joinAngle) * (s / 7);
    prof.push([midR + Math.cos(t) * beadR, -halfH + Math.sin(t) * beadR]);
  }
  for (let s = 1; s < 8; s++) {
    const u = s / 8;
    prof.push([Math.sin(u * Math.PI) * belly, -joinY + u * 2 * joinY]);
  }
  for (let s = 0; s <= 7; s++) {
    const t = -joinAngle + (Math.PI + joinAngle) * (s / 7);
    prof.push([midR + Math.cos(t) * beadR, halfH + Math.sin(t) * beadR]);
  }
  for (let s = 1; s < 4; s++) prof.push([rIn, halfH - (s / 4) * 2 * halfH]);

  const profCount = prof.length;
  const profNorm: [number, number][] = prof.map((_, j) => {
    const prev = prof[(j - 1 + profCount) % profCount]!;
    const next = prof[(j + 1) % profCount]!;
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dy, -dr) || 1;
    return [dy / len, -dr / len];
  });

  const stride = radialSegments + 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= profCount; j++) {
    const pj = j === profCount ? 0 : j;
    const [rOff, py] = prof[pj]!;
    const [nr, ny] = profNorm[pj]!;
    const rx = xHalf + rOff;
    const rz = zHalf + rOff;
    const v = j / profCount;
    for (let i = 0; i <= radialSegments; i++) {
      const a = i === radialSegments ? 0 : (i / radialSegments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(ca * rx, py, sa * rz);
      const hx = ca / rx;
      const hz = sa / rz;
      const hlen = Math.hypot(hx, hz) || 1;
      const nx = nr * (hx / hlen);
      const nz = nr * (hz / hlen);
      const nlen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nlen, ny / nlen, nz / nlen);
      uvs.push(i / radialSegments, v);
    }
  }
  for (let j = 0; j < profCount; j++) {
    for (let i = 0; i < radialSegments; i++) {
      const p00 = j * stride + i;
      const p10 = p00 + 1;
      const p01 = p00 + stride;
      const p11 = p01 + 1;
      indices.push(p00, p01, p10, p10, p01, p11);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * The curtain hangs on the full width of its rod. At its free end, on the side `open` (+1 = south), it is
 * folded back and held by a golden clasp, so that half of the doorway stays clear. It faces `out` (+1 = east).
 */
function foldedCurtain(kit: Kit, x: number, out: 1 | -1, open: 1 | -1): void {
  const floor = LEVELS.sanctuary;
  const [bottom, clasp, top] = [floor + 0.06, floor + 6.2, floor + 19.75];
  const { smoothstep, lerp } = THREE.MathUtils;
  const edge = (y: number): number => (y < clasp ? lerp(1.15, 0.55, smoothstep(y, bottom, clasp)) : lerp(0.55, 9.85, smoothstep(y, clasp, top) ** 1.25));
  const cloth = (nu: number, nv: number, face: number): THREE.BufferGeometry => {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const y = lerp(bottom, top, v);
      const end = edge(y);
      const gather = (9.85 - end) / 9.85;
      // Naturally cinch pleats inside the spun-gold tie-back cuff so no fold ridge pokes through the band.
      const claspDy = (y - clasp) / 1.05;
      const pinch = 1 - 0.62 * Math.exp(-(claspDy * claspDy));
      for (let i = 0; i <= nu; i++) {
        const u = i / nu; // 0 at the fixed end, 1 at the free end
        const depth = 0.1 + gather * 0.26 * (0.25 + 0.75 * u);
        // The folds lean towards the clasp.
        const turn = u * Math.PI * 2 * 15 + Math.sin(v * 2.7) * 0.4;
        const fold = Math.sin(turn) + 0.22 * Math.sin(u * Math.PI * 2 * 33 + v * 5);
        const roll = gather * 0.2 * smoothstep(u, 0.93, 1);
        position.push(x + out * ((fold * depth * 0.6 + roll) * pinch), y, open * lerp(-9.85, end, u ** (1 - 0.12 * gather)));
        uv.push(0.5 - (face * open * (u * 20 - 10)) / 20, v);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const p = j * (nu + 1) + i;
        index.push(...(open * face > 0 ? [p, p + nu + 2, p + 1, p, p + nu + 1, p + nu + 2] : [p, p + 1, p + nu + 2, p, p + nu + 2, p + nu + 1]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  for (const face of signs) kit.add(face > 0 ? 'paroches' : 'parochesBack', cloth(240, 34, face), {
    ownUV: true, coarse: ([[120, 17, 0.045], [60, 9, 0.12]] as const).map(([nu, nv, error]) => ({ geometry: cloth(nu, nv, face), error })),
  });
  const gold = (g: THREE.BufferGeometry, px: number, py: number, pz: number) => kit.add('inGold', g.translate(px, py, pz));
  // Clasp: a single smooth closed elliptical spun-gold cuff hugging the gathered free edge, with rolled bead rims and a front boss.
  const zInner = edge(clasp) - 0.56;
  const zOuter = edge(clasp) + 0.08;
  const at = open * ((zInner + zOuter) / 2);
  const zHalf = (zOuter - zInner) / 2;
  const xMin = -0.23;
  const xMax = 0.34;
  const cx = x + out * ((xMin + xMax) / 2);
  const xHalf = (xMax - xMin) / 2;
  gold(rolledEllipticalCuff(xHalf, zHalf, 0.17, 0.065, 0.036), cx, clasp, at);
  gold(new THREE.SphereGeometry(0.14, 16, 10).scale(0.5, 1, 1), x + out * (xMax + 0.02), clasp, at);
  // The rod with its rings, and the pillars of cedar cased in gold (Shmos 26:32).
  gold(new THREE.CylinderGeometry(0.16, 0.16, 19.9, 14).rotateX(Math.PI / 2), x, top + 0.32, 0);
  for (let i = 0; i < 24; i++) kit.put('curtainRing', [x, top + 0.2, -9.6 + (i * 19.2) / 23], { s: [0.3, 0.34, 0.3] });
  for (const s of signs) {
    const [px, pz] = [x + out * 0.16, s * 9.62];
    kit.add('inGold', new THREE.CylinderGeometry(0.25, 0.27, 18.6, 16).translate(px, floor + 9.5, pz));
    for (const [h, r] of [[floor, 0.36], [floor + 6.5, 0.31], [floor + 13, 0.31], [floor + 19, 0.36]] as const) gold(new THREE.CylinderGeometry(r, r, 0.6, 16), px, h + 0.3, pz);
  }
}

// ---------------------------------------------------------------------------
// The Devir under the ceiling of the Heichal. Middos 4:6.
// ---------------------------------------------------------------------------

const DEVIR = {
  x: KODESH_HAKODASHIM.interior.x, half: KODESH_HAKODASHIM.interior.z[1], floor: KODESH_HAKODASHIM.interior.y[0],
  lowCeiling: KODESH_HAKODASHIM.interior.y[1], cornice: KODESH_HAKODASHIM.interior.y[0] + 17.55, top: KODESH_HAKODASHIM.interior.y[0] + 40.55,
} as const;

/** The walls above twenty amos, with the registers and the ceiling of the Heichal. */
function upperDevir(kit: Kit): void {
  const { x: [x0, x1], half, floor, lowCeiling, top } = DEVIR;
  const room = [x0, x1, -half, half] as const;
  const walls = [['x', -half, 1, [x0 - 0.3, x1]], ['x', half, -1, [x0 - 0.3, x1]], ['z', x0, 1, [-half, half]], ['z', x1, -1, [-half, half]]] as const;
  const inward = (profile: readonly (readonly [number, number])[]) => profile.map(([d, h]): [number, number] => [-d, h]);
  for (const [axis, face, out, span] of walls) {
    const through: [number, number] = [face, face - out * 0.3];
    kit.slab('inRelief', axis, [...span], [lowCeiling, top], through, { from: axis === 'x' ? [x1, floor, 0] : [0, floor, 0] });
    const middle = axis === 'x' ? (x0 + x1) / 2 : 0;
    // The piers of the lower walls go on up to the new cornice.
    for (const a of [-9.2, -3.27, 3.27, 9.2]) kit.pilaster('inGold', axis, middle + a, 1, [floor + 20.4, floor + 37.2], face, out, KODESH_HAKODASHIM.trim.post);
  }
  const band = [[-0.05, 0], [0.24, 0.1], [0.36, 0.5], [0.36, 1.5], [0.2, 1.8], [-0.05, 1.9]] as const;
  kit.ring('inGold', room, floor + 18.2, inward(band));
  kit.ring('inGold', room, floor + 37.2, inward([[-0.05, 0], [0.22, 0], [0.3, 0.45], [0.62, 0.8], [0.7, 1.25], [1.02, 1.5], [1.1, 2.1], [-0.05, 2.1]]));
  kit.coffers('inGold', 'inGold', room, floor + 39.2, top, 8, 8, 0.7);
}

/**
 * Takes the low ceiling, its cornice and the underside of the masonry above it out of the batches of the
 * architecture, and puts them back. The full shape keeps its buffers: only the list of triangles changes.
 */
function lowCeiling(architecture: THREE.Group): (shown: boolean) => void {
  const { x: [x0, x1], half, lowCeiling: y, cornice } = DEVIR;
  const inRoom = new THREE.Box3(new THREE.Vector3(...meters([x0 - 0.2, cornice, -half - 0.2])), new THREE.Vector3(...meters([x1 + 0.1, y + 0.1, half + 0.2])));
  const underside = new THREE.Box3(new THREE.Vector3(...meters([x0 - 13, y - 0.1, -half - 0.5])), new THREE.Vector3(...meters([x1 + 0.5, y + 0.1, half + 0.5])));
  const switches: ((shown: boolean) => void)[] = [];
  const corner = new THREE.Vector3();
  const take = (mesh: THREE.Mesh, region: THREE.Box3): void => {
    mesh.updateWorldMatrix(true, false);
    if (mesh instanceof THREE.InstancedMesh) {
      const full = mesh.instanceMatrix.array.slice();
      const open = full.slice();
      for (let i = 0; i < mesh.count; i++) {
        if (region.containsPoint(corner.fromArray(full, i * 16 + 12))) for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) open[i * 16 + k] = 0;
      }
      if (open.every((v, i) => v === full[i])) return;
      switches.push((shown) => { mesh.instanceMatrix.array.set(shown ? full : open); mesh.instanceMatrix.needsUpdate = true; });
      return;
    }
    const full = mesh.geometry;
    const position = full.getAttribute('position');
    const inside = new Uint8Array(position.count);
    for (let i = 0; i < position.count; i++) if (region.containsPoint(corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))) inside[i] = 1;
    const count = full.index?.count ?? position.count;
    const at = (i: number): number => (full.index ? full.index.getX(i) : i);
    const kept: number[] = [];
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
      if (!(inside[a] && inside[b] && inside[c])) kept.push(a, b, c);
    }
    if (kept.length === count) return;
    const open = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(full.attributes)) open.setAttribute(name, attribute);
    open.setIndex(kept);
    open.boundingBox = full.boundingBox;
    open.boundingSphere = full.boundingSphere;
    switches.push((shown) => { mesh.geometry = shown ? full : open; });
  };
  for (const [name, region] of [['Kodesh HaKodashim', inRoom], ['the House', underside]] as const) {
    const area = architecture.children.find((o) => o.name === name);
    if (!area) throw new Error(`No area is named "${name}"`);
    area.traverse((o) => { if (o instanceof THREE.Mesh && !/paroches/.test(o.parent?.name ?? '')) take(o, region); });
  }
  return (shown) => { for (const turn of switches) turn(shown); };
}

/** The Gizrah without the building beyond it: the court runs on to the outer wall. */
function openYard(kit: Kit): void {
  const { x, y, z } = GIZRAH;
  kit.about('gizrah', () => {
    kit.bounds('pave', GIZRAH);
    for (const at of [x[1] - 1, x[0] + 0.3]) kit.box('kachal', at, at + 0.7, 0, y[1] + 0.06, z[0] + 0.05, z[1] - 0.05);
  });
  // Bands in the paving, as in the rest of the court.
  kit.about('outer_court_ritzpah', () => {
    for (const s of signs) {
      const side = (a: number, b: number): [number, number] => (s < 0 ? [-b, -a] : [a, b]);
      kit.box('marmora', -243, x[0], -0.05, 0.05, ...side(49, 50));
      kit.box('kachal', -243, x[0], -0.05, 0.05, ...side(5.6, 6.4));
    }
    kit.box('marmora', -244, -243, -0.05, 0.05, -50, 50);
    for (let i = 0; i < 7; i++) kit.box('kachal', -236 + i * 9.6, -235 + i * 9.6, -0.05, 0.05, -5.6, 5.6);
  });
}

// ---------------------------------------------------------------------------
// Soreg and Chel. Middos 2:3.
// ---------------------------------------------------------------------------

/** The Soreg surrounds the Inner Court. Behind the House it ends against the Binyan Achorai. */
const SOREG = {
  ...SOREG_LINE,
  /** Ten tefachim. */
  height: (10 * TEFACH) / AMAH,
  bay: 4.1,
} as const;

/** One bay of the fence: crossed diagonal laths around open diamonds, cut from one slab of stone. */
function trellis(width: number, height: number, fine: boolean): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0).lineTo(width / 2, 0).lineTo(width / 2, height).lineTo(-width / 2, height).closePath();
  const columns = Math.round(width / 0.56);
  const rows = 2;
  const [w, h] = [(width - 0.06) / columns, (height - 0.06) / rows];
  const lath = 0.062;
  const edge = { x: width / 2 - 0.05, low: 0.05, high: height - 0.05 };
  // Full diamonds in the crossings, half ones along the rails.
  for (let j = 0; j <= rows * 2; j++) {
    for (let i = 0; i <= columns * 2; i++) {
      if ((i + j) % 2 === 0) continue;
      const cx = -width / 2 + 0.03 + (i * w) / 2;
      const cy = 0.03 + (j * h) / 2;
      const [dx, dy] = [w / 2 - lath, h / 2 - lath * (h / w)];
      const clip = ([x, y]: readonly [number, number]) =>
        [THREE.MathUtils.clamp(x, -edge.x, edge.x), THREE.MathUtils.clamp(y, edge.low, edge.high)] as const;
      const onRail = j === 0 || j === rows * 2;
      const onPost = i === 0 || i === columns * 2;
      const up = j === 0 ? 1 : -1;
      const side = i === 0 ? 1 : -1;
      const points = onRail && onPost ? []
        : onRail ? [[cx - dx * 0.9, cy + up * 0.02], [cx + dx * 0.9, cy + up * 0.02], [cx, cy + up * dy]] as const
          : onPost ? [[cx + side * 0.02, cy - dy * 0.9], [cx + side * 0.02, cy + dy * 0.9], [cx + side * dx, cy]] as const
            : [[cx - dx, cy], [cx, cy - dy], [cx + dx, cy], [cx, cy + dy]] as const;
      if (!points.length) continue;
      const path = new THREE.Path();
      points.map(clip).forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
      shape.holes.push(path);
    }
  }
  const depth = 0.15;
  const geometry = new THREE.ExtrudeGeometry(shape, fine
    ? { depth: depth - 0.05, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.025, bevelOffset: -0.022, bevelSegments: 1 }
    : { depth, bevelEnabled: false });
  return geometry.translate(0, 0, fine ? -(depth - 0.05) / 2 : -depth / 2);
}

/** Throws a shadow for the pierced Soreg trellis without sending 250k beveled tris to the shadow map. */
const SOREG_CASTER = new THREE.MeshBasicMaterial({ name: 'soreg shadow', colorWrite: false, depthWrite: false });

/** A library material on geometry in amos. */
function stone(geometry: THREE.BufferGeometry, material: MaterialName): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.scale(AMAH, AMAH, AMAH);
  return applyBoxUV(g, TILE_METERS[material]);
}

/** Instances of `versions`, finest first, in cells of 72 m, with a lightweight box shadow proxy per cell. */
function inCells(
  name: string,
  source: string,
  material: THREE.Material,
  versions: readonly THREE.BufferGeometry[],
  errors: readonly number[],
  places: readonly THREE.Matrix4[],
  shadowProxy?: THREE.BufferGeometry,
): THREE.Group {
  const group = tagSource(new THREE.Group(), source);
  group.name = name;
  const cells = new Map<string, THREE.Matrix4[]>();
  for (const m of places) {
    const key = `${Math.floor(m.elements[12]! / 72)},${Math.floor(m.elements[14]! / 72)}`;
    const list = cells.get(key);
    if (list) list.push(m);
    else cells.set(key, [m]);
  }
  for (const cell of cells.values()) {
    const meshes = versions.map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, cell.length);
      cell.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      mesh.name = name;
      mesh.castShadow = !shadowProxy;
      mesh.receiveShadow = true;
      return mesh;
    });
    group.add(meshes.length > 1 ? detailLevels(meshes, errors) : meshes[0]!);
    if (shadowProxy) {
      const caster = new THREE.InstancedMesh(shadowProxy, SOREG_CASTER, cell.length);
      cell.forEach((m, i) => caster.setMatrixAt(i, m));
      caster.computeBoundingSphere();
      caster.name = `${name}: shadow`;
      caster.castShadow = true;
      caster.receiveShadow = false;
      markShadowOnly(caster);
      group.add(caster);
    }
  }
  return group;
}

/** Plinth, posts and rail of the Soreg, with the level promenade of the Chel inside it. Returns the places of the pierced bays. `rear` is the length behind the House, for the reading without a building there. */
function soregAndChel(kit: Kit, bays: THREE.Matrix4[], kind: SoregKind = 'ring'): void {
  const runs = (inset: number): SoregRun[] => soregRuns(kind, inset);
  const { height, opening, bay, thickness } = SOREG;
  const foot = 0.3;
  const rail = height - 0.2;
  const half = thickness / 2;
  for (const { axis, from, to, at } of runs(0)) {
    const count = Math.round((to - from) / bay);
    const pitch = (to - from) / count;
    kit.slab('limestone', axis, [from, to], [-0.02, foot - 0.07], [at - half - 0.07, at + half + 0.07]);
    kit.slab('shish', axis, [from, to], [foot - 0.07, foot], [at - half + 0.04, at + half - 0.04]);
    kit.slab('shish', axis, [from, to], [rail, rail + 0.07], [at - half + 0.1, at + half - 0.1]);
    kit.slab('shish', axis, [from, to], [rail + 0.07, height], [at - half + 0.02, at + half - 0.02]);
    for (let i = 0; i <= count; i++) {
      const u = from + i * pitch;
      // The end posts of the length behind the House belong to its neighbours.
      const shared = kind === 'rear' && (i === 0 || i === count);
      const gate = Math.abs(Math.abs(u) - opening) < 0.01;
      const w = gate ? 0.48 : 0.24;
      const top = gate ? height + 0.42 : height + 0.05;
      // Carved pilaster: base, shaft with a sunk field on both faces, capital.
      if (!shared) {
        kit.slab('limestone', axis, [u - w - 0.07, u + w + 0.07], [-0.02, foot + 0.04], [at - half - 0.11, at + half + 0.11]);
        kit.slab('shish', axis, [u - w, u + w], [foot, top - 0.16], [at - half, at + half]);
        kit.slab('shish', axis, [u - w - 0.05, u + w + 0.05], [top - 0.16, top - 0.08], [at - half - 0.05, at + half + 0.05]);
        kit.slab('limestone', axis, [u - w - 0.1, u + w + 0.1], [top - 0.08, top], [at - half - 0.1, at + half + 0.1]);
        for (const s of signs) {
          const face = at + s * (half + 0.012);
          for (const e of signs) kit.slab('limestone', axis, [u + e * (w - 0.05) - 0.025, u + e * (w - 0.05) + 0.025], [foot + 0.12, top - 0.24], [face - 0.025, face + 0.025]);
          const mid = (foot + top) / 2;
          kit.put('rosette', axis === 'x' ? [u, mid, face] : [face, mid, u], {
            ry: axis === 'x' ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2, s: gate ? 0.26 : 0.13,
          });
        }
      }
      if (gate) {
        kit.slab('kachal', axis, [u - w - 0.02, u + w + 0.02], [top, top + 0.1], [at - half - 0.02, at + half + 0.02]);
        kit.slab('shish', axis, [u - w + 0.14, u + w - 0.14], [top + 0.1, top + 0.26], [at - half + 0.14, at + half - 0.14]);
      }
      if (i === count) continue;
      const m = new THREE.Matrix4().makeRotationY(axis === 'x' ? 0 : Math.PI / 2);
      const mid = u + pitch / 2;
      // Its last openings end 0.02 clear of the posts, and 0.01 clear of the wider side of a corner post.
      m.scale(new THREE.Vector3((pitch - 0.42) / (bay - 0.4), 1, 1)).setPosition(...meters(axis === 'x' ? [mid, foot, at] : [at, foot, mid]));
      bays.push(m);
    }
  }
  // The Chel: a level promenade ten amos wide, one low kerb above the Outer Court (see CHEL). A field of pale marble in a
  // frame of blue, with a coping on all its free sides that stands a little over a body of limestone. The bands lie side
  // by side and touch only at their edges, so no two surfaces share a plane. Everything is part of the limestone and marble batches.
  kit.about('outer_court_ritzpah', () => {
    const { width, height: top, margin } = CHEL;
    const [coping, line, cap, nosing] = [0.9, 0.18, 0.08, 0.05];
    /** A band from `from` to `to` amos inside the outer edge, stopping `short` amos before the openings in the Soreg. */
    const band = (mat: 'shish' | 'kachal' | 'limestone', from: number, to: number, short: number, y: readonly [number, number]): void => {
      for (const { axis, a, b, inner, out } of chelStrips(kind, margin + from, to - from)) {
        const stop = (v: number, inward: 1 | -1): number => (Math.abs(Math.abs(v) - opening) < 0.01 ? v + inward * short : v);
        kit.slab(mat, axis, [stop(a, 1), stop(b, -1)], y, [inner, inner + out * (to - from)]);
      }
    };
    /** The same frame across the ends at the openings, between the two long sides of it. */
    const end = (mat: 'shish' | 'kachal', side: number, from: number, to: number): void => {
      for (const { axis, a, b, inner, out } of chelStrips(kind, margin + side, width - 2 * side)) {
        for (const [v, inward] of [[a, 1], [b, -1]] as const) {
          if (Math.abs(Math.abs(v) - opening) > 0.01) continue;
          const [u0, u1] = [v + inward * from, v + inward * to];
          kit.slab(mat, axis, [Math.min(u0, u1), Math.max(u0, u1)], [top - cap, top], [inner, inner + out * (width - 2 * side)]);
        }
      }
    };
    const paving = [top - cap, top] as const;
    const frame = coping + line;
    band('limestone', nosing, width - nosing, nosing, [-0.02, top - cap]);
    band('shish', 0, coping, 0, paving);
    band('kachal', coping, frame, coping, paving);
    band('shish', frame, width - frame, frame, paving);
    band('kachal', width - frame, width - coping, coping, paving);
    band('shish', width - coping, width, 0, paving);
    end('shish', coping, 0, coping);
    end('kachal', frame, coping, frame);
  });
}

// ---------------------------------------------------------------------------
// The mount in kanim: 500 reeds of six amos are 3,000 amos on each side. Yechezkel 42:16–20.
// ---------------------------------------------------------------------------

const KANIM_HALF = (500 * 6) / 2;

function reedBoundary(materials: MaterialLibrary): THREE.Group {
  const group = tagSource(new THREE.Group(), 'har_habayis');
  const half = amah(KANIM_HALF);
  // Lowest and highest ground under a square footprint.
  const ground = (x: number, z: number, r: number) => {
    const at = [[0, 0], [-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => terrainHeightAt(x + a!, z + b!));
    return { low: Math.min(...at), high: Math.max(...at) };
  };
  const side = (k: number, u: number): readonly [number, number] => (k === 0 ? [u, -half] : k === 1 ? [half, u] : k === 2 ? [-u, half] : [-half, -u]);

  const limestone = materials.jerusalemLimestone.clone();
  limestone.name = 'boundary limestone';
  limestone.onBeforeCompile = materials.jerusalemLimestone.onBeforeCompile;
  limestone.customProgramCacheKey = materials.jerusalemLimestone.customProgramCacheKey;
  limestone.defines = { ...limestone.defines, TB_NO_POINT_LIGHTS: '' };
  limestone.color.multiply(new THREE.Color(1.06, 0.96, 0.78));
  limestone.emissive.set(0xffc566);
  limestone.emissiveIntensity = 0.16;
  materials.linkClone('jerusalemLimestone', limestone, { preserveColor: true });
  const gold = materials.pureGold.clone();
  gold.name = 'boundary gold';
  gold.onBeforeCompile = materials.pureGold.onBeforeCompile;
  gold.customProgramCacheKey = materials.pureGold.customProgramCacheKey;
  gold.defines = { ...gold.defines, TB_NO_POINT_LIGHTS: '' };
  materials.linkClone('pureGold', gold);
  // A soft warm line, so that the square can be read from high above the hills.
  const glow = new THREE.MeshStandardMaterial({ name: 'boundary glow', color: 0xe9c681, roughness: 0.6, emissive: 0xffb84a, emissiveIntensity: 0.5 });
  glow.defines = { ...glow.defines, TB_NO_POINT_LIGHTS: '' };

  // A low wall follows the ground between the pillars, with a luminous course on top.
  const points: number[] = [];
  const crest: number[] = [];
  const steps = 240;
  const [w, h] = [1.6, 2.6];
  for (let k = 0; k < 4; k++) {
    const line = series(steps + 1, (i) => {
      const u = -half + (2 * half * i) / steps;
      const [x, z] = side(k, u);
      const { low, high } = ground(x, z, w);
      const out = side(k, 0).map((v) => Math.sign(Math.round(v)));
      return { x, z, low: low - 3, top: high + h, out };
    });
    const strip = (list: number[], width: number, from: (p: (typeof line)[number]) => number, to: (p: (typeof line)[number]) => number) => {
      for (let i = 0; i < steps; i++) {
        const ring = [line[i]!, line[i + 1]!].map((p) => [[1, from(p)], [1, to(p)], [-1, to(p)], [-1, from(p)]]
          .map(([s, y]) => [p.x + p.out[0]! * s! * width, y!, p.z + p.out[1]! * s! * width]));
        const [a, b] = ring as [number[][], number[][]];
        for (let e = 0; e < 3; e++) list.push(...a[e]!, ...b[e]!, ...b[e + 1]!, ...a[e]!, ...b[e + 1]!, ...a[e + 1]!);
      }
    };
    strip(points, w, (p) => p.low, (p) => p.top);
    strip(crest, w * 1.35, (p) => p.top, (p) => p.top + 0.9);
  }
  for (const [name, list, material] of [['wall', points, limestone], ['crest', crest, glow]] as const) {
    let g: THREE.BufferGeometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    g = applyBoxUV(g, TILE_METERS.jerusalemLimestone);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `500 kanim: ${name}`;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // A pillar every fifty reeds, and greater ones at the corners. Merge pillar parts by material (8 InstancedMeshes -> 3).
  const block = (m: THREE.Material, size: Vec3, y: number, top = 1): { m: THREE.Material; g: THREE.BufferGeometry } => {
    const raw = new THREE.BoxGeometry(...size);
    const g = raw.toNonIndexed();
    raw.dispose();
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * top, p.getY(i), p.getZ(i) * top);
    g.computeVertexNormals();
    return { m, g: applyBoxUV(g.translate(0, y + size[1] / 2, 0), TILE_METERS.jerusalemLimestone) };
  };
  const capRaw = new THREE.ConeGeometry(2.5, 2.6, 4, 1).rotateY(Math.PI / 4);
  const cap = capRaw.toNonIndexed().translate(0, 23.9, 0);
  capRaw.dispose();
  cap.computeVertexNormals();
  const parts = [
    block(limestone, [6.4, 8, 6.4], -6.6),
    block(limestone, [5.4, 1, 5.4], 1.4),
    block(limestone, [4.3, 17.2, 4.3], 2.4, 0.84),
    block(gold, [4.5, 0.5, 4.5], 14.2, 0.99),
    block(limestone, [4.6, 0.7, 4.6], 19.6),
    block(limestone, [5.4, 0.8, 5.4], 20.3),
    block(glow, [4.4, 1.6, 4.4], 21.1),
    { m: gold, g: applyBoxUV(cap, TILE_METERS.pureGold) },
  ];
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const { m, g } of parts) {
    const list = byMat.get(m);
    if (list) list.push(g);
    else byMat.set(m, [g]);
  }
  const spots = series(4, (k) => series(10, (i) => {
    const [x, z] = side(k, -half + (2 * half * i) / 10);
    const size = i ? 1 : 1.7;
    return new THREE.Matrix4().makeScale(size, size, size).setPosition(x, ground(x, z, 3.2 * size).high, z);
  })).flat();
  for (const [m, geos] of byMat) {
    const merged = geos.length === 1 ? geos[0]! : mergeGeometries(geos, false)!;
    if (geos.length > 1) for (const g of geos) g.dispose();
    const pillars = new THREE.InstancedMesh(merged, m, spots.length);
    spots.forEach((spot, i) => pillars.setMatrixAt(i, spot));
    pillars.computeBoundingSphere();
    pillars.name = '500 kanim: pillars';
    pillars.castShadow = false;
    pillars.receiveShadow = true;
    group.add(pillars);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

/** Show or hide every group of that name. A vessel has one for its solids and one for its flames. */
function show(roots: readonly THREE.Object3D[], name: string, visible: boolean): void {
  let found = false;
  for (const root of roots) {
    root.traverse((o) => {
      if (o.name !== name) return;
      o.visible = visible;
      found = true;
    });
  }
  if (!found) throw new Error(`No group is named "${name}"`);
}

/** What templeEras.ts names its copy of the doors of the Heichal of the Third House. */
const DOOR_STAND = 'copy: Ulam: heichal_doors';

/**
 * Named variant groups that an earlier era may hold for each reading, and when each is shown.
 * An era that has none of a name is left as it is.
 */
const VARIANT_VISIBILITY: Readonly<Record<string, (options: ShittahOptions) => boolean>> = {
  [HEICHAL_DOOR_GROUPS.tanna_kamma]: ({ heichalDoors }) => heichalDoors === 'tanna_kamma',
  // R' Yehudah walked within the wall until he stood between the two gates. Middos 4:2.
  'sheni-pishpesh-wall-walk': ({ heichalDoors }) => heichalDoors === 'rabbi_yehudah',
  'sheni-lion-stepped': ({ lionFootprint }) => lionFootprint === 'stepped',
  // The upper half of the House: one block with the Ta'im, or an Aliyah that stands alone above their roofs.
  'sheni-lion-stepped-high': (options) => options.lionFootprint === 'stepped' && !aliyahStandsAlone(options),
  'sheni-aliyah-unified': (options) => !aliyahStandsAlone(options),
  'sheni-aliyah-stepped': aliyahStandsAlone,
  'sheni-lion-rambam-taper': ({ lionFootprint }) => lionFootprint === 'rambam_taper',
  'sheni-chambers-middos': ({ sheniChambersOrder }) => sheniChambersOrder === 'middos',
  'sheni-chambers-rambam': ({ sheniChambersOrder }) => sheniChambersOrder === 'rambam',
  // The stairs beside the chambers of the Azarah, and the rampart before them, in each plan of these chambers.
  ...Object.fromEntries(COURT_PLANS.flatMap((plan) => ['court', 'rampart'].map((part) => [`sheni-${part}-${plan}`, (options: ShittahOptions) => courtPlan(options) === plan]))),
  'sheni-ulam-landings': ({ ulamRovadin }) => ulamRovadin !== 'rambam_wall_bands',
  'sheni-ulam-wall-bands': ({ ulamRovadin }) => ulamRovadin === 'rambam_wall_bands',
  'sheni-ulam-steps-landings': ({ ulamRovadin }) => ulamRovadin === 'stair_landings',
  'sheni-ulam-steps-rambam': ({ ulamRovadin }) => ulamRovadin === 'rambam_wall_bands',
  'sheni-ulam-steps-tyt': ({ ulamRovadin }) => ulamRovadin === 'tyt_four_flights',
  'sheni-ulam-steps-ryehudah': ({ ulamRovadin }) => ulamRovadin === 'r_yehudah_five',
  'sheni-taim-row': ({ taimPlan, lionFootprint }) => !(taimPlan === 'rambam_nested' && lionFootprint === 'rambam_taper'),
  'sheni-taim-nested': ({ taimPlan, lionFootprint }) => taimPlan === 'rambam_nested' && lionFootprint === 'rambam_taper',
  'sheni-azarah-13-gates': (opts) => ((opts as ShittahOptions & { sheniAzarahGates?: 'middos_7' | 'abba_yosi_13' }).sheniAzarahGates ?? 'middos_7') === 'abba_yosi_13',
  'mishkan-linen-rashi': ({ mishkanYeriosSide }) => mishkanYeriosSide === 'rashi_outside',
  'mishkan-linen-r-yehudah': ({ mishkanYeriosSide }) => mishkanYeriosSide === 'r_yehudah_to_sockets',
  'mishkan-hair-rashi': ({ mishkanYeriosSide }) => mishkanYeriosSide === 'rashi_outside',
  'mishkan-hair-rashi-raised': ({ mishkanYeriosSide }) => mishkanYeriosSide === 'rashi_outside',
  'mishkan-hair-r-yehudah': ({ mishkanYeriosSide }) => mishkanYeriosSide === 'r_yehudah_to_sockets',
  'mishkan-hair-r-yehudah-raised': ({ mishkanYeriosSide }) => mishkanYeriosSide === 'r_yehudah_to_sockets',
  'mishkan-roof-flat': ({ mishkanRoof }) => mishkanRoof === 'rashi_flat',
  'mishkan-roof-raised': ({ mishkanRoof }) => mishkanRoof === 'netziv_raised_ohel',
  // The way up to the south gate of the mount, for each length of the amah.
  ...Object.fromEntries(Object.keys(AMAH_STANDARDS).map((id) => [`rishon-south-way-${id}`, ({ amahStandard }: ShittahOptions) => amahStandard === id])),
  'rishon-ten-active': ({ rishonTenVessels }) => rishonTenVessels === 'all_ten_active',
  'rishon-ten-moshe-only': ({ rishonTenVessels }) => rishonTenVessels === 'moshe_only',
  'sheni-soreg-limestone': ({ soregMaterial }) => soregMaterial === 'limestone_lattice',
  'sheni-soreg-wood': ({ soregMaterial }) => soregMaterial === 'wooden_slats',
  'sheni-paroches-double': ({ sheniParochesCount }) => sheniParochesCount === 'double_traksin',
  'sheni-paroches-single': ({ sheniParochesCount }) => sheniParochesCount === 'r_yose_single',
  'mishkan-cover-two': ({ mishkanRamTachash }) => mishkanRamTachash === 'two_coverings',
  'mishkan-cover-composite': ({ mishkanRamTachash }) => mishkanRamTachash === 'single_composite',
  'mishkan-cover-two-raised': ({ mishkanRamTachash }) => mishkanRamTachash === 'two_coverings',
  'mishkan-cover-composite-raised': ({ mishkanRamTachash }) => mishkanRamTachash === 'single_composite',
  'mishkan-klaim-woven': ({ mishkanKlaimWeave }) => mishkanKlaimWeave === 'woven_linen',
  'mishkan-klaim-mesh': ({ mishkanKlaimWeave }) => mishkanKlaimWeave === 'netted_mesh',
  'rishon-yam-square-cyl': ({ yamShelShlomoShape }) => yamShelShlomoShape === 'square_cylinder',
  'rishon-yam-full-cyl': ({ yamShelShlomoShape }) => yamShelShlomoShape === 'full_cylinder',
  'rishon-yb-before': ({ yachinBoazPlacement }) => yachinBoazPlacement === 'before_ulam',
  'rishon-yb-inside': ({ yachinBoazPlacement }) => yachinBoazPlacement === 'inside_ulam',
  'sheni-maakeh-four': ({ roofMaakehHeight }) => roofMaakehHeight === 'four_excluded',
  'sheni-maakeh-four-taper': ({ roofMaakehHeight }) => roofMaakehHeight === 'four_excluded',
  'sheni-maakeh-four-gag-hataim': ({ roofMaakehHeight }) => roofMaakehHeight === 'four_excluded',
  'sheni-nikanor-full-width': ({ nikanorStepsCurve }) => nikanorStepsCurve === 'tiferes_full_width',
  'sheni-singers-round': ({ nikanorStepsCurve }) => nikanorStepsCurve === 'convex_drum',
  'sheni-singers-wide': ({ nikanorStepsCurve }) => nikanorStepsCurve === 'tiferes_full_width',
  'mishkan-second-aron': ({ mishkanTwoAronos }) => mishkanTwoAronos === 'two_aronos',
  'mishkan-michbar-exterior': ({ mishkanMichbar }) => mishkanMichbar === 'rashi_exterior_net',
  'mishkan-michbar-exterior-10': ({ mishkanMichbar }) => mishkanMichbar === 'rashi_exterior_net',
  'mishkan-michbar-interior': ({ mishkanMichbar }) => mishkanMichbar === 'chizkuni_interior_grate',
  'mishkan-michbar-interior-10': ({ mishkanMichbar }) => mishkanMichbar === 'chizkuni_interior_grate',
  'mishkan-ketzoos-protruding': ({ mishkanCornerKetzoos }) => mishkanCornerKetzoos === 'protruding_elbow',
  'rishon-windows-sealed': ({ shkufimAtumimGlazing }) => shkufimAtumimGlazing === 'ralbag_sealed',
  'sheni-chel-rampart': ({ chelGeometry }) => chelGeometry === 'rambam_rampart',
  'rishon-jambs-chamfered': ({ rishonDevirDoorposts }) => rishonDevirDoorposts === 'rashi_chamfered_five',
  'rishon-jambs-rectangular': ({ rishonDevirDoorposts }) => rishonDevirDoorposts === 'ralbag_rectangular',
  'sheni-chel-steps-free': ({ chelGeometry }) => chelGeometry !== 'rambam_rampart',
  'sheni-chel-steps-rampart': ({ chelGeometry }) => chelGeometry === 'rambam_rampart',
  'sheni-chel-steps-wrap': ({ chelStepsWrap }) => chelStepsWrap === 'three_side_wrap',
  'sheni-amaltraos-projecting': ({ ulamAmaltraos }) => ulamAmaltraos === 'projecting_cedar',
  'sheni-raavad-timber': ({ sheniAzarahTimber }) => sheniAzarahTimber === 'raavad_wood_panel',
  'rishon-mechonot-rashi': ({ rishonMechonotProportions }) => rishonMechonotProportions === 'rashi_stepped_collar',
  'rishon-mechonot-ralbag': ({ rishonMechonotProportions }) => rishonMechonotProportions === 'ralbag_cubic_frame',
  'rishon-yatzia-spiral': ({ rishonYatziaStairs }) => rishonYatziaStairs === 'spiral_lulim',
  'rishon-yatzia-hatches': ({ rishonYatziaStairs }) => rishonYatziaStairs === 'radak_arubah',
  'sheni-haetz-shared-roof': ({ lishkasHaEtzLayout }) => lishkasHaEtzLayout === 'shared_roof_rear',
  'sheni-moked-pishpesh': ({ beisHaMokedPishpesh }) => beisHaMokedPishpesh === 'dawn_wicket_pishpesh',
  'sheni-pinchas-gatehouse-bays': ({ pinchasChavitinPlacement }) => pinchasChavitinPlacement === 'nikanor_gatehouse_bays',
  'sheni-gazis-low-divider': ({ gazisPartitionSeating }) => gazisPartitionSeating === 'low_masonry_divider',
  'sheni-yk-route-center': ({ yomKippurHeichalRoute }) => yomKippurHeichalRoute === 'center_altar_shulchan',
  'sheni-yk-route-north': ({ yomKippurHeichalRoute }) => yomKippurHeichalRoute === 'north_shulchan_wall',
  'sheni-ulam-crimson-strip': ({ yomKippurUlamCrimsonStrip }) => yomKippurUlamCrimsonStrip === 'r_ishmael_ulam_strip',
  'sheni-ulam-relay-flag': ({ yomKippurUlamCrimsonStrip }) => yomKippurUlamCrimsonStrip === 'relay_flags_no_strip',
  // The wooden Hakhel Bimah is erected only during Hakhel (festivalStaging.ts), never on ordinary days.
  'sheni-hakhel-azarah': () => false,
  'sheni-hakhel-nashim': () => false,
  'sheni-hakhel-har': () => false,
  'sheni-moked-lambs-sw': ({ beisHaMokedLambsCorner }) => beisHaMokedLambsCorner === 'middos_sw_corner',
  'sheni-moked-lambs-nw': ({ beisHaMokedLambsCorner }) => beisHaMokedLambsCorner === 'tamid_nw_corner',
  'sheni-wall-thickness-passage': ({ heichalGreatGatePassage }) => heichalGreatGatePassage === 'r_yehudah_wall_thickness',
  'sheni-dir-haetzim-flagstone': ({ thirteenVsFourteenProstrations }) => thirteenVsFourteenProstrations === 'fourteen_dir_haetzim',
  'sheni-nashim-dual-bays': ({ ezrasNashimInterior }) => ezrasNashimInterior === 'ezras_kohanim_dual_bays',
  'rishon-altar-20x20-bronze': ({ outerAltarFootprintStudy }) => outerAltarFootprintStudy === 'rav_yosef_alt_footprint',
  'sheni-kedushah-11-boundary': ({ kedushahGradesUlamAltar }) => kedushahGradesUlamAltar === 'eleven_grades_r_yose',
  'sheni-pesach-staves-rack': ({ pesachShabbosFlaying }) => pesachShabbosFlaying === 'chachamim_staves',
  'sheni-pesach-no-staves': ({ pesachShabbosFlaying }) => pesachShabbosFlaying === 'r_eliezer_shoulders',
  'sheni-shofaros-r-yehudah': ({ shofarosBirdChests }) => shofarosBirdChests === 'r_yehudah_both_voluntary',
  'sheni-metzora-mikveh-active': ({ metzoraExtraImmersion }) => metzoraExtraImmersion === 'tanna_kamma_extra_tevilah',
  'sheni-metzora-mikveh-covered': ({ metzoraExtraImmersion }) => metzoraExtraImmersion === 'r_yehudah_no_extra',
  'sheni-sukkos-ani-vaho-plaque': ({ sukkosChantFormulas }) => sukkosChantFormulas === 'r_yehudah_ani_vaho',
  'sheni-bikkurim-step-plinth': ({ bikkurimBasketTiming }) => bikkurimBasketTiming === 'r_yehudah_lowered_arami',
  'sheni-pesach-door-bolts': ({ pesachDoorsClosing }) => pesachDoorsClosing === 'rava_manual_noalin',
};

/** Where a figure goes in a variant: position in amos, and a turn added to his own. */
interface Move { readonly to: Vec3; readonly turn?: number }

// ---------------------------------------------------------------------------
// Ezras Nashim, 4 Unroofed Corner Lishkos & 15 Semicircular Levitical Steps.
// Mishnah Middos 2:5-6 · Rambam Beis HaBechirah 5:7-9 · Likkutei Sichos Vol. 18.
// ---------------------------------------------------------------------------

/**
 * The vaulted conduit that carries the spring under the fifteen steps (Yechezkel 47:1-2), in amos. The four lowest steps would
 * stand in the water, so they stop against its walls, and a level bridge as high as the eleventh step covers it.
 * It is wide enough for the banks of both readings of the stream.
 */
const SPRING_CONDUIT = {
  z: 3, half: 1.78, wall: 0.45, spring: 0.42, crown: 0.92,
  /** The bridge joins this step. */
  step: 11,
  back: 112.6, mouth: 120.75,
} as const;

/** The part of a flat convex shape on one side of a plane across z: below `limit` for -1, above it for 1. */
function clipAlongZ(shape: readonly Vec3[], limit: number, keep: -1 | 1): Vec3[] {
  return shape.flatMap((p, i): Vec3[] => {
    const q = shape[(i + 1) % shape.length]!;
    const [dp, dq] = [(p[2] - limit) * keep, (q[2] - limit) * keep];
    const kept: Vec3[] = dp >= 0 ? [p] : [];
    if (dp * dq < 0) {
      const t = dp / (dp - dq);
      kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, limit]);
    }
    return kept;
  });
}

function springConduit(kit: Kit): void {
  const { z, half, wall, spring, crown, step, back, mouth } = SPRING_CONDUIT;
  const deck = NASHIM_STEPS.treads[step]!.top + 0.02;
  const vault = (r: number, rise: number): [number, number][] => Array.from({ length: 13 }, (_, k) => {
    const a = (Math.PI * k) / 12;
    return [z - r * Math.cos(a), spring + rise * Math.sin(a)];
  });
  // One body of stone with the vaulted passage through it. It runs back below the higher steps, where nothing shows its end.
  const outer = half + wall;
  kit.plate('limestone', 'z', [
    [z - outer, 0.02], [z - half, 0.02], ...vault(half, crown - spring), [z + half, 0.02], [z + outer, 0.02], [z + outer, deck - 0.16], [z - outer, deck - 0.16],
  ], [back, mouth]);
  kit.quad('dark', [[back + 0.03, 0.02, z - half], [back + 0.03, 0.02, z + half], [back + 0.03, crown, z + half], [back + 0.03, crown, z - half]], [mouth, 0.4, z]);
  // Dressed arch around the mouth with its keystone, and the bridge above it.
  const band = 0.17;
  kit.plate('shish', 'z', [
    [z - half - band, 0.02], [z - half, 0.02], ...vault(half, crown - spring), [z + half, 0.02], [z + half + band, 0.02],
    ...vault(half + band, crown - spring + band).reverse(),
  ], [mouth - 0.04, mouth + 0.08]);
  kit.plate('gold', 'z', [[z - 0.13, crown - 0.03], [z + 0.13, crown - 0.03], [z + 0.19, crown + band + 0.03], [z - 0.19, crown + band + 0.03]], [mouth - 0.02, mouth + 0.13]);
  kit.chamferBox('shish', 116.5, mouth + 0.18, deck - 0.18, deck, z - outer - 0.09, z + outer + 0.09, 0.045);
  // Where the water leaves the floor of the gate, it runs on below the landing.
  kit.quad('dark', [[99.95, 3.52, 2.47], [99.95, 3.52, 3.53], [99.95, 3.97, 3.53], [99.95, 3.97, 2.47]], [99, 3.7, 3]);
}

/** 15 continuous convex semicircular marble steps descending eastward from Nikanor / inner-east gate (Middos 2:5: "כחצי גורן עגולה"). */
function ezrasNashimStepsConvex(kit: Kit): void {
  const x0 = EZRAS_NASHIM_THIRD.x[0];
  const marble: number[] = [], gold: number[] = [], caster: number[] = [];
  const segments = 36;
  const at = (r: number, y: number, i: number): Vec3 => {
    const a = Math.PI * (i / segments - 0.5);
    return [x0 + r * Math.cos(a), y, r * Math.sin(a)];
  };
  const { treads } = NASHIM_STEPS;
  // Below the bridge the steps end within the two walls of the conduit.
  const { z: middle, half, wall, step } = SPRING_CONDUIT;
  const cut = [middle - half - wall / 2, middle + half + wall / 2] as const;
  const band = (parts: number[], r0: number, y0: number, r1: number, y1: number): void => {
    const stride = parts === caster ? 2 : 1;
    const low = y1 < treads[step]!.top - 1e-6;
    for (let i = 0; i < segments; i += stride) {
      const a = at(r0, y0, i), b = at(r0, y0, i + stride);
      const c = at(r1, y1, i + stride), d = at(r1, y1, i);
      const shape = r0 ? [a, b, c, d] : [a, c, d];
      const near = Math.min(a[2], d[2]), far = Math.max(b[2], c[2]);
      const pieces = low && near < cut[1] && far > cut[0] ? [clipAlongZ(shape, cut[0], -1), clipAlongZ(shape, cut[1], 1)] : [shape];
      for (const piece of pieces) {
        for (let k = 2; k < piece.length; k++) parts.push(...piece[0]!, ...piece[k - 1]!, ...piece[k]!);
      }
    }
  };
  const ring = (i: number) => ({ r: treads[i]!.radius, y: treads[i]!.top });
  let inner = 0, previous = ring(0).y;
  for (let i = 0; i <= 15; i++) {
    const { r, y } = ring(i);
    const gilded = i > 0 && i % 5 === 0;
    const top = gilded ? y + 0.01 : y;
    const lip = gilded ? y - 0.08 : y;
    // Keep every level in the shadow, omitting the fine projecting metal lips.
    band(caster, inner, y, r, y);
    band(caster, r, y, r, i === 15 ? 0.02 : ring(i + 1).y);
    if (i) band(marble, inner, previous, inner, top);
    if (gilded) {
      band(gold, inner, top, r + 0.04, top);
      band(gold, r + 0.04, top, r + 0.04, lip);
      band(gold, r + 0.04, lip, r, lip);
    } else band(marble, inner, y, r, y);
    // Close both western ends just within the courtyard wall.
    for (const z of signs) {
      const west = x0 - 0.02;
      const a: Vec3 = [west, 0.02, z * inner], b: Vec3 = [west, 0.02, z * r];
      const c: Vec3 = [west, top, z * r], d: Vec3 = [west, top, z * inner];
      kit.quad('shish', [a, b, c, d], [x0 - 1, 0, 0]);
      if (z > 0) caster.push(...a, ...b, ...c, ...a, ...c, ...d);
      else caster.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    inner = r;
    previous = lip;
    if (i === 15) band(marble, r, lip, r, 0.02);
  }
  for (let i = 0; i < segments; i += 2) caster.push(...at(0, 0.02, i), ...at(inner, 0.02, i), ...at(inner, 0.02, i + 2));
  kit.castOutline(caster);
  for (const [mat, points] of [['shish', marble], ['gold', gold]] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    kit.quiet(() => kit.add(mat, g));
  }
  springConduit(kit);
}

/** The fifteen steps go on along the wall to the corner chambers on both sides of the half round (Tiferes Yisrael on Middos 2:3, 2:5). */
function ezrasNashimStepWings(kit: Kit): void {
  const lip = (index: number): number => (index > 0 && index % 5 === 0 ? 0.08 : 0);
  buildStepWings(STEP_WINGS.bayis_shlishi, (g, _index, isLip) => kit.add(isLip ? 'gold' : 'shish', g), lip);
}

/**
 * Rambam (Beis HaBechirah 5:3): 10-amah-high vertical limestone rampart wall running along the Bayis Shlishi
 * Chel perimeter just inside the Soreg line, leaving the east, north, and south gate axes (|u| < 12.5) wide open.
 */
function chelRampartWall(kit: Kit, kind: SoregKind): void {
  const { opening } = SOREG;
  const wallT = 2.0;
  const wallH = 10.0;
  const copingH = 0.45;
  const inset = CHEL.margin + 0.6;
  const strips = chelStrips(kind, inset, wallT);
  const middle = ({ inner, out }: (typeof strips)[number]) => inner + (out * wallT) / 2;
  // Ma'akeh along the middle of the wall. It turns each corner unbroken and ends in the gate piers; its top is ten tefachim above the wall.
  for (const run of strips.filter(({ axis }) => axis === 'z')) {
    const x = middle(run);
    const [near, far] = Math.abs(run.a) < Math.abs(run.b) ? [run.a, run.b] : [run.b, run.a];
    const meets = strips.find((q) => q.axis === 'x' && q.a < x && q.b > x && Math.sign(middle(q)) === Math.sign(far));
    const from = near + Math.sign(far - near) * 0.6;
    const line: [number, number][] = meets
      ? [[x, from], [x, middle(meets)], [Math.abs(meets.a - x) > Math.abs(meets.b - x) ? meets.a + 0.6 : meets.b - 0.6, middle(meets)]]
      : [[x, run.a + 0.6], [x, run.b - 0.6]];
    kit.maakeh('limestone', line, wallH + copingH, MAAKEH_HEIGHT - copingH, 1.3);
  }
  for (const { axis, a, b, inner, out } of strips) {
    const t0 = Math.min(inner, inner + out * wallT);
    const t1 = Math.max(inner, inner + out * wallT);
    kit.slab('limestone', axis, [a, b], [0, wallH], [t0, t1]);
    kit.slab('shish', axis, [a - 0.12, b + 0.12], [wallH, wallH + copingH], [t0 - 0.14, t1 + 0.14]);
    // Dressed marble gate piers framing each open axial gateway.
    for (const v of [a, b]) {
      if (Math.abs(Math.abs(v) - opening) > 0.01) continue;
      kit.slab('shish', axis, [v - 0.65, v + 0.65], [0, wallH + 1.75], [t0 - 0.22, t1 + 0.22]);
      kit.slab('kachal', axis, [v - 0.78, v + 0.78], [wallH + 1.75, wallH + 2.05], [t0 - 0.30, t1 + 0.30]);
    }
  }
}

/**
 * Yechezkel 47:1–5 (Yoma 77b–78a; Radak & Malbim): sculpted marble-kerbed widened prophetic spring channel + shimmering FrontSide
 * water ribbon emerging from the Devir threshold (`x = -113.8`), flowing through the Heichal and Ulam, across the Azarah,
 * and through the Inner & Outer East Gates (`x = 248`) while keeping outer kerbs strictly clear of the southern gate wall (`|z| < 4.95`).
 */
function buildEzekielStreamWide(
  kit: Kit,
  waterMat: THREE.MeshStandardMaterial,
): void {
  interface Pt { x: number; y: number; z: number; half: number; kerb: number }
  const halfAt = (x: number): number => {
    if (x < -108) return THREE.MathUtils.lerp(0.22, 0.34, THREE.MathUtils.clamp((x + 113.8) / 5.8, 0, 1));
    if (x < -66) return THREE.MathUtils.lerp(0.34, 0.56, THREE.MathUtils.clamp((x + 108) / 42, 0, 1));
    if (x < -50) return THREE.MathUtils.lerp(0.56, 0.90, THREE.MathUtils.clamp((x + 66) / 16, 0, 1));
    if (x < -31) return THREE.MathUtils.lerp(0.90, 1.12, THREE.MathUtils.clamp((x + 50) / 19, 0, 1));
    if (x < 22) return 1.16; // passes cleanly past Kiyor & Kevesh culvert
    if (x < 108) return THREE.MathUtils.lerp(1.16, 1.45, THREE.MathUtils.clamp((x - 22) / 86, 0, 1));
    // Capped at 1.60 (+ 0.28 kerb = 1.88 around z = 3.0 -> max z = 4.88 < 4.95) so kerbs never clip the Outer East Gate wall at z = 5.0.
    return THREE.MathUtils.lerp(1.45, 1.60, THREE.MathUtils.clamp((x - 108) / 140, 0, 1));
  };
  const kerbAt = (x: number): number => {
    if (x < -108) return THREE.MathUtils.lerp(0.14, 0.18, THREE.MathUtils.clamp((x + 113.8) / 5.8, 0, 1));
    if (x < -50) return THREE.MathUtils.lerp(0.18, 0.28, THREE.MathUtils.clamp((x + 108) / 58, 0, 1));
    return 0.28;
  };
  const floorAt = (x: number): number => {
    if (x <= -50) return LEVELS.sanctuary;
    if (x < -31) {
      for (const st of ULAM.stairs) {
        if (x >= st.x[0] && x <= st.x[1]) return st.y[1];
      }
      return THREE.MathUtils.lerp(LEVELS.sanctuary, LEVELS.inner, (x + 50) / 19);
    }
    if (x <= 100) return LEVELS.inner;
    if (x < 108) return THREE.MathUtils.lerp(LEVELS.inner, 0, (x - 100) / 8);
    return 0;
  };
  // Sample centerline from the Devir threshold (x = -113.8, south side of Paroches opening) along WATER_PATH to x = 248.
  const raw: Pt[] = [];
  const pushPt = (x: number, z: number): void => {
    raw.push({ x, y: floorAt(x), z, half: halfAt(x), kerb: kerbAt(x) });
  };
  pushPt(-113.8, 1.1);
  pushPt(-112, 1.2);
  pushPt(-108, 3);
  pushPt(-72, 3);
  pushPt(-66, 3);
  pushPt(-50, 3);
  for (let i = ULAM.stairs.length - 1; i >= 0; i--) {
    const st = ULAM.stairs[i]!;
    raw.push({ x: st.x[0] + 0.04, y: st.y[1], z: 3, half: halfAt(st.x[0]), kerb: kerbAt(st.x[0]) });
    raw.push({ x: st.x[1] - 0.04, y: st.y[1], z: 3, half: halfAt(st.x[1]), kerb: kerbAt(st.x[1]) });
  }
  for (const [wx, , wz] of WATER_PATH) {
    if (wx <= -31 || wx > 248) continue;
    pushPt(wx, wz);
  }
  if (raw.at(-1)!.x < 248) pushPt(248, 3);

  // Compute mitred bank coordinates along the centerline.
  const leftBank: [number, number][] = [];
  const rightBank: [number, number][] = [];
  const leftOuter: [number, number][] = [];
  const rightOuter: [number, number][] = [];
  for (let i = 0; i < raw.length; i++) {
    const prev = raw[Math.max(0, i - 1)]!;
    const curr = raw[i]!;
    const next = raw[Math.min(raw.length - 1, i + 1)]!;
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    // Left (north, -Z when going +X) normal = (tz, -tx)
    const nx = tz;
    const nz = -tx;
    leftBank.push([curr.x + nx * curr.half, curr.z + nz * curr.half]);
    rightBank.push([curr.x - nx * curr.half, curr.z - nz * curr.half]);
    leftOuter.push([curr.x + nx * (curr.half + curr.kerb), curr.z + nz * (curr.half + curr.kerb)]);
    rightOuter.push([curr.x - nx * (curr.half + curr.kerb), curr.z - nz * (curr.half + curr.kerb)]);
  }

  const waterPos: number[] = [];
  const waterUv: number[] = [];
  const waterIdx: number[] = [];
  let accumU = 0;

  for (let i = 0; i + 1 < raw.length; i++) {
    const a = raw[i]!;
    const b = raw[i + 1]!;
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 1e-4) continue;
    const yBedA = a.y + (a.x > 107 ? 0.14 : 0.05);
    const yBedB = b.y + (b.x > 107 ? 0.14 : 0.05);
    const yWaterA = a.y + (a.x > 107 ? 0.28 : 0.15);
    const yWaterB = b.y + (b.x > 107 ? 0.28 : 0.15);
    const kerbY0 = Math.min(a.y, b.y) - 0.04;
    const kerbY1 = Math.max(a.y, b.y) + (a.x > 107 ? 0.38 : 0.30);

    // Sculpted pale marble (shish) flanking kerbs on both banks
    const kerbs = (): void => {
      kit.prism('shish', [leftBank[i]!, leftBank[i + 1]!, leftOuter[i + 1]!, leftOuter[i]!], kerbY0, kerbY1, (x, z, y) => [x, y, z]);
      kit.prism('shish', [rightOuter[i]!, rightOuter[i + 1]!, rightBank[i + 1]!, rightBank[i]!], kerbY0, kerbY1, (x, z, y) => [x, y, z]);
    };
    // The two banks of the fall before the inner east gate would stand up through the landing of the fifteen steps.
    if (a.x >= 100 && b.x <= 108) kit.variant('stream_banks_on_gate_steps', kerbs);
    else kerbs();
    // Shaded blue-marble channel bed beneath the water
    kit.quad('kachal', [
      [leftBank[i]![0], yBedA, leftBank[i]![1]],
      [leftBank[i + 1]![0], yBedB, leftBank[i + 1]![1]],
      [rightBank[i + 1]![0], yBedB, rightBank[i + 1]![1]],
      [rightBank[i]![0], yBedA, rightBank[i]![1]],
    ], [a.x, yBedA + 2, a.z]);

    // Shimmering FrontSide water ribbon quad (CCW upward normal +Y)
    const base = waterPos.length / 3;
    const u0 = accumU * 0.18;
    const u1 = (accumU + segLen) * 0.18;
    accumU += segLen;
    waterPos.push(
      leftBank[i]![0] * AMAH, yWaterA * AMAH, leftBank[i]![1] * AMAH,
      leftBank[i + 1]![0] * AMAH, yWaterB * AMAH, leftBank[i + 1]![1] * AMAH,
      rightBank[i + 1]![0] * AMAH, yWaterB * AMAH, rightBank[i + 1]![1] * AMAH,
      rightBank[i]![0] * AMAH, yWaterA * AMAH, rightBank[i]![1] * AMAH,
    );
    waterUv.push(u0, 0, u1, 0, u1, 1, u0, 1);
    waterIdx.push(base, base + 3, base + 2, base, base + 2, base + 1);
  }

  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
  ribbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUv, 2));
  ribbonGeo.setIndex(waterIdx);
  ribbonGeo.computeVertexNormals();
  const ribbonMesh = new THREE.Mesh(ribbonGeo, waterMat);
  ribbonMesh.name = 'ezekiel_stream_wide_ribbon';
  tagSource(ribbonMesh, 'prophetic_spring');
  ribbonMesh.castShadow = false;
  ribbonMesh.receiveShadow = true;
  ribbonMesh.renderOrder = 6;
  ribbonMesh.raycast = () => undefined;
  kit.group.add(ribbonMesh);

  // With the fifteen steps the raised stream leaves the gate through a low stone hood and runs on below their landing.
  kit.variant('stream_hood_at_landing', () => {
    const [half, y] = [halfAt(100), LEVELS.inner];
    kit.chamferBox('shish', 99.6, 100.5, y - 0.02, y + 0.48, 3 - half - 0.4, 3 + half + 0.4, 0.05);
    kit.quad('dark', [[99.57, y + 0.05, 3 - half], [99.57, y + 0.05, 3 + half], [99.57, y + 0.36, 3 + half], [99.57, y + 0.36, 3 - half]], [99, y + 0.2, 3]);
  });
}

/**
 * Radak (Yechezkel 41:25 — "ve'av etz el pnei ha'ulam meihachutz"): monumental projecting carved Lebanon cedar
 * canopy cornice beam supported by six stepped sculpted corbel brackets crowning the outer Bayis Shlishi Ulam portal.
 * `door` is half the width of the doorway below it.
 */
function avEtzCornice(kit: Kit, door: number): void {
  const face = ULAM.facade.x[1]; // -50
  const head = ULAM.opening.y[1]; // 50 (LEVELS.sanctuary + 40)
  const span = door + 4.6;
  // Main projecting carved Lebanon cedar canopy beam clearing the portal & lower amaltra beams.
  kit.chamferBox('cedar', face + 0.72, face + 3.55, head - 0.55, head + 2.15, -span, span, 0.12);
  // Stepped overhanging carved cedar cornice crown & drip mouldings.
  kit.chamferBox('cedar', face + 0.72, face + 4.10, head + 2.15, head + 3.05, -span - 0.55, span + 0.55, 0.10);
  kit.chamferBox('gold', face + 3.48, face + 3.70, head - 0.52, head - 0.26, -span - 0.08, span + 0.08, 0.04);
  kit.chamferBox('gold', face + 4.02, face + 4.24, head + 2.82, head + 3.10, -span - 0.64, span + 0.64, 0.04);
  // Decorative gilded rosette frieze across the outer carved cedar fascia.
  const rosettes = Math.round((span - 1.4) / 1.02);
  for (let i = 0; i <= rosettes; i++) {
    const rz = (span - 1.4) * ((2 * i) / rosettes - 1);
    kit.put('rosette', [face + 3.56, head + 0.80, rz], { ry: Math.PI / 2, s: 0.42 });
  }
  // Underside coffer ribs along the projecting cedar soffit.
  const ribs = Math.round((span - 1.1) / 1.05);
  for (let i = 0; i <= ribs; i++) {
    const z = (span - 1.1) * ((2 * i) / ribs - 1);
    kit.box('cedar', face + 0.90, face + 3.35, head - 0.85, head - 0.55, z - 0.16, z + 0.16);
  }
  // Six stepped & scroll-curved carved Lebanon cedar corbel brackets beside the doorway.
  for (const s of signs) {
    for (const cz of [door + 1.2, door + 2.8, door + 4.2]) {
      const z0 = s * cz - 0.42;
      const z1 = s * cz + 0.42;
      // Stepped corbel profile descending from y = head - 0.55 down to head - 4.35, anchored flush to the portal face.
      const tiers: readonly (readonly [number, number, number])[] = [
        [head - 1.50, head - 0.55, 3.25],
        [head - 2.45, head - 1.50, 2.50],
        [head - 3.40, head - 2.45, 1.75],
        [head - 4.35, head - 3.40, 1.15],
      ];
      for (const [ty0, ty1, reach] of tiers) {
        kit.chamferBox('cedar', face + 0.45, face + reach, ty0, ty1, z0, z1, 0.06);
      }
      // Subtle gilded cap band beneath each corbel head.
      kit.box('gold', face + 0.55, face + 3.32, head - 0.72, head - 0.55, z0 - 0.04, z1 + 0.04);
    }
  }
}

/**
 * Malbim (Yechezkel 40:22, 26, 31, 49): two pillars of one amah by one amah with palms on them, before the steps, "one on each side".
 * `STEP_EILIM` in specs/shittos.ts has their places. The steps stay as they are. Their height is reconstructed.
 */
function stepEilim(kit: Kit, pillars: readonly Bounds[], source: (pillar: Bounds) => string): void {
  for (const pillar of pillars) kit.about(source(pillar), () => {
    const { x, y: [y0, y1], z } = pillar;
    const foot = [...x, ...z] as const;
    kit.chamferBox('limestone', x[0], x[1], y0, y1 - 0.5, z[0], z[1], 0.05);
    kit.ring('shish', foot, y0, [[0, 0], [0.14, 0], [0.14, 0.5], [0.05, 0.62], [0, 0.62]]);
    kit.ring('shish', foot, y1 - 1.1, [[0, 0], [0.06, 0.1], [0.06, 0.25], [0.2, 0.6], [0, 0.6]]);
    kit.chamferBox('shish', x[0] - 0.22, x[1] + 0.22, y1 - 0.5, y1, z[0] - 0.22, z[1] + 0.22, 0.05);
    const [cx, cz] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2];
    // Three palms above each other. A single one as high as the shaft would be three times too thin.
    const scale = [...palmFit(0.45, 2.22), 0.4] as const;
    for (const s of signs) for (const up of [0.75, 2.97, 5.19]) {
      kit.put('palm', [cx, y0 + up, (s < 0 ? z[0] : z[1]) - s * 0.01], { ry: s < 0 ? Math.PI : 0, s: scale });
      kit.put('palm', [(s < 0 ? x[0] : x[1]) - s * 0.01, y0 + up, cz], { ry: (s * Math.PI) / 2, s: scale });
    }
  });
}

/**
 * Malbim (Yechezkel 41:16–20): Keruvim and palms go from the ground to above the doorway. Higher up the wall carries "measures".
 * These boards of gold cover the reliefs of the upper wall. The squares and lozenges on them are reconstructed.
 */
const PANEL = { from: LEVELS.sanctuary + 24.32, to: LEVELS.sanctuary + 36.92, proud: 0.07 } as const;
type Span = [number, number];
/** One field of the upper wall: a smooth board, and on it a row of equal raised shapes, squares and lozenges by turns. */
function measuredField(kit: Kit, axis: 'x' | 'z', a: Span, y: Span, face: number, out: number): void {
  const through = (t0: number, t1: number): Span => [face + out * t0, face + out * t1];
  const [w, h] = [a[1] - a[0], y[1] - y[0]];
  kit.slab('inSatin', axis, a, y, through(-0.05, PANEL.proud));
  const cell = Math.min(2.2, w, h);
  const [columns, rows] = [Math.max(1, Math.floor(w / cell)), Math.max(1, Math.floor(h / cell))];
  for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) {
    const [u, v] = [a[0] + (w * (c + 0.5)) / columns, y[0] + (h * (r + 0.5)) / rows];
    const reach = Math.min(w / columns, h / rows) / 2 - 0.16;
    if (reach < 0.2) continue;
    const shape = (size: number, turned: boolean): [number, number][] => (turned
      ? [[u - size, v], [u, v - size], [u + size, v], [u, v + size]]
      : [[u - size, v - size], [u + size, v - size], [u + size, v + size], [u - size, v + size]]);
    kit.plate('inGold', axis, shape(reach, false), through(PANEL.proud - 0.01, PANEL.proud + 0.05));
    kit.plate('inGold', axis, shape(reach * ((c + r) % 2 ? 0.62 : 0.92), !((c + r) % 2)), through(PANEL.proud + 0.04, PANEL.proud + 0.12));
  }
}

/** The upper walls of the Heichal, between the pilasters and round the windows. */
function measuredHeichal(kit: Kit): void {
  const { from, to } = PANEL;
  const [x0, x1] = HEICHAL.interior.x;
  const half = HEICHAL.interior.z[1];
  /** The faces of the pilasters of `buildHeichal`, each 1.15 wide with a little room. */
  const posts = [x0 + 0.7, -104.5, -96.5, -88.5, -80.5, x1 - 1.2];
  const reach = 0.72;
  for (const s of signs) {
    const windows = HEICHAL.windows.filter((b) => Math.sign(b.z[0] + b.z[1]) === s);
    posts.slice(1).forEach((post, i) => {
      const bay: Span = [posts[i]! + reach, post - reach];
      const hole = windows.find(({ x }) => x[0] > bay[0] && x[1] < bay[1]);
      if (!hole) throw new Error('Each bay of the Heichal wall has its window');
      // Clear of the golden frame and the sill of the window.
      const [w0, w1, low, high] = [hole.x[0] - 0.64, hole.x[1] + 0.64, hole.y[0] - 0.54, hole.y[1] + 0.44];
      measuredField(kit, 'x', bay, [from, low], s * half, -s);
      measuredField(kit, 'x', [bay[0], w0], [low, high], s * half, -s);
      measuredField(kit, 'x', [w1, bay[1]], [low, high], s * half, -s);
      kit.slab('inSatin', 'x', bay, [high, to], [s * (half + 0.05), s * (half - PANEL.proud)]);
    });
  }
  // The eastern wall, and the western one above the doorway of the Kodesh HaKodashim.
  measuredField(kit, 'z', [-half + 0.1, half - 0.1], [from, to], x1, -1);
  measuredField(kit, 'z', [-half + 0.1, half - 0.1], [from, to], x0, 1);
  kit.mould('inGold', 'z', [-half, half], x0, 1, from - 0.62, [[0, 0], [0.24, 0.15], [0.24, 0.45], [0, 0.6]]);
}

/** The same above twenty amos in the Kodesh HaKodashim, for the reading that has its ceiling at forty. */
function measuredDevir(kit: Kit): void {
  const { x: [x0, x1], half } = DEVIR;
  const posts = [-9.2, -3.27, 3.27, 9.2];
  for (const [axis, middle, face, out] of [['x', (x0 + x1) / 2, -half, 1], ['x', (x0 + x1) / 2, half, -1], ['z', 0, x0, 1], ['z', 0, x1, -1]] as const) {
    posts.slice(1).forEach((post, i) => measuredField(kit, axis, [middle + posts[i]! + 0.62, middle + post - 0.62], [PANEL.from, PANEL.to], face, out));
  }
}

/** R' Yehudah (Middos 4:6): +1-amah raised parapet band (4 amos total) + lifted gold coping & Kaleh Orev over Bayis Shlishi roofs. */
function roofMaakehFour(kit: Kit): void {
  const roofSlab = 1.6;
  const roofStack = roofSlab + ROOF.parapet + ROOF.spikes;
  const frontTop = LEVELS.sanctuary + 100 - roofStack + roofSlab + ROOF.parapet;
  const bodyTop = LEVELS.sanctuary + 90 + roofSlab + ROOF.parapet;
  const halfFront = ULAM.facade.z[1];
  const [middle, half, edge] = [0.05, 0.14, ROOF.spikes];
  const roofs: readonly [readonly [number, number, number, number], number][] = [
    [[-66, -50, -halfFront, halfFront], frontTop],
    [[-147, -66, -20, 20], bodyTop],
  ];
  for (const [rect, yBase] of roofs) {
    // 1-amah raised shish parapet enclosing the default 1-amah blade cleanly, topped by lifted gold coping & Kaleh Orev.
    kit.ring('shish', rect, yBase, [[0.62, 0], [0.62, 0.80], [-0.52, 0.80], [-0.52, 0]]);
    kit.ring('gold', rect, yBase + 0.80, [[0.77, 0], [0.77, 0.20], [-0.67, 0.20], [-0.67, 0]]);
    kit.variant('koleh_orev_blade', () => kit.ring('iron', rect, yBase + 1.0, [[middle + half, -0.02], [middle + half, 0.06], [middle, edge], [middle - half, 0.06], [middle - half, -0.02]]));
  }
}

/** Enclosed eastern court with 4 open-sky corner chambers & elevated gallery (15 semicircular steps live in dedicated convex/concave areas). */
function ezrasNashimThird(kit: Kit, extraMaterials: THREE.Material[] = []): void {
  const { x: [x0, x1], half, wall: wallT, height: wallH, floor, westOpening, eastGate, sidePosts, eastPosts, postHalf, deck: deckY0 } = EZRAS_NASHIM_THIRD;

  // Courtyard flagstone paving inside Ezras Nashim.
  kit.floor('pave', x0 + 0.2, x1 - wallT, -half + wallT, half - wallT, floor);

  // Perimeter limestone enclosure walls. The north and south ones are unbroken from corner to corner: no source tells of
  // gates in them, and the gallery runs round the court along these walls (Middos 2:5).
  for (const s of signs) {
    const [zw0, zw1] = s < 0 ? [-half, -westOpening] : [westOpening, half];
    kit.box('limestone', x0, x0 + wallT, 0, wallH, zw0, zw1);
    const [zs0, zs1] = s < 0 ? [-half, -half + wallT] : [half - wallT, half];
    kit.box('limestone', x0, x1, 0, wallH, zs0, zs1);
    // Broad pilasters give the long outer faces their measure.
    for (const x of [112, 132, 152, 172]) kit.pilaster('shish', 'x', x, 1.6, [0, wallH], s * half, s, 0.35);
  }
  // Eastern wall with central gate portal facing outer-east gate.
  kit.wall('limestone', 'z', [-half, half], [0, wallH], [x1 - wallT, x1], [{ a: [-eastGate.half, eastGate.half], y: [0, eastGate.top + 0.02] }]); // up into the lintel
  kit.box('cedar', x1 - wallT - 0.15, x1 + 0.15, 11, 12.1, -7.2, 7.2);
  kit.box('gold', x1 - 0.18, x1 + 0.24, 11.4, 11.75, -6.5, 6.5);
  for (const s of signs) {
    kit.pilaster('shish', 'z', s * 7.2, 2.2, [0, wallH], x1, 1, 0.45, 'gold');
    for (const pz of [36, 65.5]) kit.pilaster('shish', 'z', s * pz, 2.0, [0, wallH], x1, 1, 0.35);
  }
  // A marble band and a ma'akeh crown all three sides in one line, from the inner gatehouse round to it again.
  // The ma'akeh ends ten tefachim above the wall.
  const mid = wallT / 2;
  const crownLine: [number, number][] = [
    [x0 + mid, -westOpening], [x0 + mid, -half + mid], [x1 - mid, -half + mid], [x1 - mid, half - mid], [x0 + mid, half - mid], [x0 + mid, westOpening]];
  const bandHeight = 0.45;
  kit.course('shish', crownLine, wallH, [[mid + 0.15, 0], [mid + 0.15, bandHeight], [-mid - 0.15, bandHeight], [-mid - 0.15, 0]]);
  kit.maakeh('limestone', crownLine, wallH + bandHeight, MAAKEH_HEIGHT - bandHeight, 1.6);

  // Elevated Women's Balcony (Gzoshtra) along North, South, and East walls between corner chambers.
  const deckY1 = 6.6;
  const railH = 8.4; // 1.8 amos (10.8 tefachim >= halachic 10-tefach Ma'akeh, Devarim 22:8; Rotzeiach 11:3)
  // The marble ends inside the blue cap, which stands out 0.05 on every free side.
  const railTop = railH - 0.02;
  const lap = 0.05;
  for (const s of signs) {
    const [zLo, zHi] = s < 0 ? [-half + wallT, -61] : [61, half - wallT];
    const railZ = s < 0 ? [-61.4, -60.95] : [60.95, 61.4];
    // One unbroken gallery on each side, from the western corner chamber to the eastern one.
    const [bx0, bx1] = [125, 161];
    kit.box('cedar', bx0, bx1, deckY0, deckY1, zLo, zHi);
    kit.box('shish', bx0, bx1, deckY1, railTop, railZ[0]!, railZ[1]!);
    kit.box('kachal', bx0 - lap, bx1 + lap, railH - 0.3, railH, railZ[0]! - lap, railZ[1]! + lap);
    // Return rails close both ends beside the chambers, so that the gallery is guarded on every open side.
    const [retZ0, retZ1] = s < 0 ? [zLo, railZ[0]!] : [railZ[1]!, zHi];
    for (const [rx0, rx1] of [[bx0, bx0 + 0.45], [bx1 - 0.45, bx1]] as const) {
      kit.box('shish', rx0, rx1, deckY1, railTop, retZ0, retZ1);
      kit.box('kachal', rx0 - lap, rx1 + lap, railH - 0.3, railH, retZ0, retZ1);
    }
    for (const x of sidePosts.x) kit.box('shish', x - postHalf, x + postHalf, floor, deckY0, s * sidePosts.z - postHalf, s * sidePosts.z + postHalf);

    // Stop east balcony clear of the flat-lintel east gate opening & flanking marble pilasters (|z| <= 8.3).
    const [ze0, ze1] = s < 0 ? [-42.5, -8.6] : [8.6, 42.5];
    kit.box('cedar', 179.5, x1 - wallT, deckY0, deckY1, ze0, ze1);
    kit.box('shish', 179.5, 179.95, deckY1, railTop, ze0, ze1);
    kit.box('kachal', 179.45, 180.0, railH - 0.3, railH, ze0 - lap, ze1 + lap);
    // Halachic return guard rails closing both exposed side ends of the east balcony (gate-side & chamber-side).
    for (const [rz0, rz1] of [[ze0, ze0 + 0.45], [ze1 - 0.45, ze1]] as const) {
      kit.box('shish', 179.95, x1 - wallT, deckY1, railTop, rz0, rz1);
      kit.box('kachal', 179.95, x1 - wallT, railH - 0.3, railH, rz0 - lap, rz1 + lap);
    }
    for (const z of eastPosts.z) kit.box('shish', eastPosts.x - postHalf, eastPosts.x + postHalf, floor, deckY0, s * z - postHalf, s * z + postHalf);
  }

  // Four unroofed corner Lishkos (22 × 22 amos each, 10 amos high walls, open skyward, Middos 2:5).
  const chamberWalls = (cx0: number, cx1: number, cz0: number, cz1: number, innerX: number, innerZ: number, doorMidZ: number): void => {
    const t = 1.6;
    const h = 10;
    kit.wall('limestone', 'z', [cz0, cz1], [floor, h], innerX < cx1 ? [cx0, cx0 + t] : [cx1 - t, cx1], [{ a: [doorMidZ - 2.2, doorMidZ + 2.2], y: [floor, 7.6] }]);
    kit.box('limestone', cx0, cx1, floor, h, innerZ > cz0 ? cz0 : cz1 - t, innerZ > cz0 ? cz0 + t : cz1);
    kit.box('shish', cx0, cx1, h, h + 0.35, innerZ > cz0 ? cz0 - 0.1 : cz1 - t - 0.1, innerZ > cz0 ? cz0 + t + 0.1 : cz1 + 0.1);
  };

  // 1. SE: Lishkas HaNezirim — stone-ringed hearths, ash discs, embers, firewood & lathed bronze cauldrons (Middos 2:5).
  chamberWalls(161.5, 183.5, 43, 65, 161.5, 43, 54);
  const cauldronProfile = [
    [0, 0.72], [0.68, 0.78], [1.08, 1.12], [1.22, 1.56], [1.04, 2.04],
    [0.98, 2.18], [1.14, 2.28], [1.14, 2.36], [0.92, 2.28], [0.89, 2.02], [0, 1.98],
  ].map(([r, h]) => new THREE.Vector2(r!, h!));
  for (const [ci, x] of [170, 177].entries()) {
    const cz = 59.5;
    const yaw = ci * 1.15;
    kit.quiet(() => kit.add('dark', new THREE.CylinderGeometry(1.22, 1.38, 0.08, 14).translate(x, floor + 0.02, cz)));
    for (let i = 0; i < 3; i++) {
      const a = yaw + (i / 3) * Math.PI * 2;
      kit.add('limestone', new THREE.BoxGeometry(0.86, 0.84, 0.72).translate(0, 0.42, 1.18).rotateY(a).translate(x, floor, cz));
      kit.quiet(() => kit.add('cedar', new THREE.CylinderGeometry(0.11, 0.13, 2.2, 6).rotateX(Math.PI / 2 - 0.14).translate(0, 0.22, 0.42).rotateY(a + 0.55).translate(x, floor, cz)));
    }
    kit.quiet(() => kit.add('ember', new THREE.SphereGeometry(0.76, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1).translate(x, floor + 0.08, cz)));
    kit.add('bronze', new THREE.LatheGeometry(cauldronProfile, 14).translate(x, floor, cz));
    for (const s of signs) {
      kit.quiet(() => kit.add('bronze', new THREE.TorusGeometry(0.24, 0.048, 5, 10).translate(x + s * 1.26, floor + 1.94, cz)));
    }
  }
  // Stacked spare cedar firewood bundle beside the east hearth.
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 3 - row; i++) {
      kit.quiet(() => kit.add('cedar', new THREE.CylinderGeometry(0.17, 0.19, 2.4, 7).rotateX(Math.PI / 2).translate(180.5 + i * 0.40 + row * 0.20, floor + 0.18 + row * 0.31, 59.5)));
    }
  }
  // Stone dining bench with carved end & center legs.
  kit.box('shish', 166, 180, floor + 0.68, floor + 0.96, 47, 49);
  for (const lx of [167.2, 173, 178.8]) kit.box('limestone', lx - 0.45, lx + 0.45, floor, floor + 0.68, 47.25, 48.75);

  // 2. NE: Lishkas HaEtzim — wooden sorting tables for worm-inspection & crib-stacked cylindrical cedar logs (Middos 2:5).
  chamberWalls(161.5, 183.5, -65, -43, 161.5, -43, -54);
  for (const tz of [-56.8, -50.6]) {
    kit.box('cedar', 166.2, 171.8, floor + 1.48, floor + 1.72, tz - 1.1, tz + 1.1);
    for (const sx of [-2.35, 2.35]) {
      for (const sz of [-0.82, 0.82]) {
        kit.box('cedar', 169 + sx - 0.16, 169 + sx + 0.16, floor, floor + 1.48, tz + sz - 0.16, tz + sz + 0.16);
      }
    }
    kit.quiet(() => {
      for (let i = 0; i < 3; i++) {
        kit.add('cedar', new THREE.CylinderGeometry(0.19, 0.22, 3.2, 8).rotateZ(Math.PI / 2).rotateY(i * 0.06 - 0.06).translate(169.0 + (i - 1) * 0.25, floor + 1.93, tz + (i - 1) * 0.56));
      }
    });
  }
  for (let row = 0; row < 4; row++) {
    const ly = floor + 0.28 + row * 0.50;
    for (let i = 0; i < 4; i++) {
      const r = 0.24 + ((row + i) % 2) * 0.03;
      if (row % 2 === 0) {
        kit.add('cedar', new THREE.CylinderGeometry(r, r * 1.06, 6.4, 8).rotateZ(Math.PI / 2).translate(177.5, ly, -61.8 + i * 1.32));
      } else {
        kit.add('cedar', new THREE.CylinderGeometry(r, r * 1.06, 5.4, 8).rotateX(Math.PI / 2).translate(175.0 + i * 1.65, ly, -59.8));
      }
    }
  }

  // 3. NW: Lishkas HaMetzora'im — marble-rimmed sunken Mikveh immersion basin with translucent water & steps.
  chamberWalls(102.5, 124.5, -65, -43, 124.5, -43, -54);
  kit.ring('shish', [109, 118, -59, -50], floor, [[0, 0], [0.85, 0], [0.85, 1.02], [0, 1.02]]);
  kit.box('kachal', 109.0, 118.0, floor + 0.02, floor + 0.14, -59.0, -50.0);
  for (let s = 0; s < 2; s++) {
    const x0 = 118.85 + s * 0.75;
    kit.box('shish', x0, x0 + 0.75, floor, floor + 0.68 - s * 0.34, -56.4, -52.6);
  }
  for (let s = 0; s < 4; s++) {
    const x1 = 118.0 - s * 0.80;
    kit.box('marmora', x1 - 0.80, x1, floor + 0.14, floor + 0.88 - s * 0.20, -59.0, -50.0);
  }
  const mikvehWaterMat = new THREE.MeshStandardMaterial({
    name: 'ezras-nashim-third-mikveh-water',
    color: '#2d7694',
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  mikvehWaterMat.defines = { ...mikvehWaterMat.defines, TB_NO_POINT_LIGHTS: '' };
  extraMaterials.push(mikvehWaterMat);
  const mikvehWater = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0 * AMAH, 9.0 * AMAH).rotateX(-Math.PI / 2).translate(113.5 * AMAH, (floor + 0.80) * AMAH, -54.5 * AMAH),
    mikvehWaterMat,
  );
  mikvehWater.name = 'lishkas-metzoraim-water';
  mikvehWater.receiveShadow = true;
  mikvehWater.raycast = () => undefined;
  kit.group.add(mikvehWater);

  // 4. SW: Lishkas Beit Shemaniah — stepped stone shelves lined with lathed oil & wine amphorae.
  chamberWalls(102.5, 124.5, 43, 65, 124.5, 43, 54);
  kit.box('limestone', 105.5, 121.5, floor, floor + 1.25, 59.1, 62.6);
  kit.box('shish', 105.4, 121.6, floor + 1.25, floor + 1.38, 59.0, 62.65);
  kit.box('limestone', 105.5, 121.5, floor + 1.38, floor + 2.38, 60.95, 62.6);
  kit.box('shish', 105.4, 121.6, floor + 2.38, floor + 2.50, 60.85, 62.65);
  const amphoraProfile = [
    [0, 0], [0.29, 0], [0.31, 0.06], [0.24, 0.10], [0.54, 0.62], [0.56, 1.08], [0.24, 1.48], [0.19, 1.72], [0.30, 1.88], [0.24, 1.88], [0.15, 1.70], [0, 1.62],
  ].map(([r, h]) => new THREE.Vector2(r!, h!));
  const addAmphora = (ax: number, ay: number, az: number, scale: number, mat: 'bronze' | 'gold' | 'limestone'): void => {
    kit.add(mat, new THREE.LatheGeometry(amphoraProfile, 12).scale(scale, scale, scale).translate(ax, ay, az));
    kit.quiet(() => {
      for (const s of signs) {
        kit.add(mat, new THREE.TorusGeometry(0.18 * scale, 0.042 * scale, 5, 8).translate(ax + s * 0.34 * scale, ay + 1.42 * scale, az));
      }
      kit.add('cedar', new THREE.CylinderGeometry(0.16 * scale, 0.14 * scale, 0.22 * scale, 8).translate(ax, ay + 1.92 * scale, az));
    });
  };
  for (let i = 0; i < 6; i++) {
    addAmphora(107.2 + i * 2.5, floor + 1.38, 59.95, 0.94 + (i % 3) * 0.05, i === 0 || i === 5 ? 'gold' : 'bronze');
  }
  for (let i = 0; i < 5; i++) {
    addAmphora(108.4 + i * 2.75, floor + 2.50, 61.75, 0.88 + ((i + 1) % 3) * 0.04, i % 2 === 0 ? 'limestone' : 'bronze');
  }
}

/**
 * Malbim (Yechezkel 42:1–6 — "ki ein lahen amudim"): 3-storey pillarless stepped-terrace limestone chamber block
 * on North and South sides of the Sanctuary (`x ∈ [-150, -50]`, `|z| ∈ [52, 98]` stepping inward 5 amos per floor
 * with open paved setback terraces and marble balustrades, replacing both two-row Lishkos and Ramchal pillars).
 */
function buildLishkosMalbim(kit: Kit): void {
  for (const { side: name, kitchen } of LISHKOS_HAKODESH) {
    const s = name === 'north' ? -1 : 1;
    const zSpan = (d0: number, d1: number): [number, number] => (s < 0 ? [-d1, -d0] : [d0, d1]);
    kit.wing(name, () => {
      const [x0, x1] = [-150, -50];
      // Paved court apron along the full 100 × 50 plot.
      kit.box('pave', x0, x1, -0.05, 0.08, ...zSpan(50, 100));
      const tiers: readonly { readonly y0: number; readonly y1: number; readonly d0: number; readonly d1: number; readonly mat: 'limestone' | 'wave' }[] = [
        { y0: 0, y1: 8, d0: 52, d1: 98, mat: 'limestone' },
        { y0: 8, y1: 16, d0: 57, d1: 93, mat: 'wave' },
        { y0: 16, y1: 24, d0: 62, d1: 88, mat: 'limestone' },
      ];
      for (const [ti, tier] of tiers.entries()) {
        const [za, zb] = zSpan(tier.d0, tier.d1);
        const rect: readonly [number, number, number, number] = [x0, x1, za, zb];
        // Solid stepped-terrace limestone massing with proud marble string courses and recessed cedar-shuttered windows.
        kit.box(tier.mat, x0, x1, tier.y0, tier.y1, za, zb);
        // Moulded marble plinth & cornice bands framing each stepped storey.
        kit.ring('shish', rect, tier.y0, [[0, 0], [0.22, 0], [0.22, 0.45], [0, 0.45]]);
        kit.ring('shish', rect, tier.y1 - 0.65, [[0, 0], [0.42, 0.25], [0.42, 0.65], [0, 0.65]]);
        // Paved terrace deck atop each storey.
        kit.box('pave', x0 + 0.2, x1 - 0.2, tier.y1, tier.y1 + 0.08, za + 0.2, zb - 0.2);
        // Recessed cedar-shuttered window bays & ground-floor arched portals along both long facades.
        for (let b = 0; b < 9; b++) {
          const cx = x0 + 10 + b * 10;
          for (const faceZ of [za, zb]) {
            const out = faceZ === za ? -1 : 1;
            const zf0 = Math.min(faceZ, faceZ + out * 0.26);
            const zf1 = Math.max(faceZ, faceZ + out * 0.26);
            if (ti === 0 && (b === 2 || b === 6)) {
              // Ground-floor arched chamber entry portals.
              kit.box('shish', cx - 1.9, cx + 1.9, tier.y0, tier.y0 + 5.8, zf0, zf1);
              kit.box('cedar', cx - 1.4, cx + 1.4, tier.y0 + 0.08, tier.y0 + 5.4, Math.min(faceZ + out * 0.08, faceZ + out * 0.30), Math.max(faceZ + out * 0.08, faceZ + out * 0.30));
            } else {
              // Dressed marble window frame & cedar shutter panel.
              kit.box('shish', cx - 1.25, cx + 1.25, tier.y0 + 2.1, tier.y0 + 5.6, zf0, zf1);
              kit.box('cedar', cx - 0.92, cx + 0.92, tier.y0 + 2.4, tier.y0 + 5.3, Math.min(faceZ + out * 0.08, faceZ + out * 0.30), Math.max(faceZ + out * 0.08, faceZ + out * 0.30));
            }
          }
        }
        // End-wall dressed marble window bays on East (-50) & West (-150) elevations.
        const midZ = (za + zb) / 2;
        for (const [fx, out] of [[x0, -1], [x1, 1]] as const) {
          const xf0 = Math.min(fx, fx + out * 0.26);
          const xf1 = Math.max(fx, fx + out * 0.26);
          for (const dz of [-7, 0, 7]) {
            if (Math.abs(dz) > (tier.d1 - tier.d0) / 2 - 3.5) continue;
            kit.box('shish', xf0, xf1, tier.y0 + 2.1, tier.y0 + 5.6, midZ + dz - 1.2, midZ + dz + 1.2);
            kit.box('cedar', Math.min(fx + out * 0.08, fx + out * 0.30), Math.max(fx + out * 0.08, fx + out * 0.30), tier.y0 + 2.4, tier.y0 + 5.3, midZ + dz - 0.9, midZ + dz + 0.9);
          }
        }
        // Open setback terrace marble balustrades along the stepped shelves (tiers 0 & 1) and roof parapet (tier 2).
        if (ti < 2) {
          for (const edgeZ of [za + 0.35, zb - 0.35]) {
            kit.balustrade('shish', 'x', [x0 + 0.5, x1 - 0.5], edgeZ, tier.y1 + 0.08, 1.45, 7.5);
          }
        } else {
          kit.parapet('limestone', rect, tier.y1 + 0.08, 1.95);
        }
      }
      // Companion western priestly kitchen chamber (Yechezkel 46:19–20).
      kit.about('priestly_kitchens', () => {
        const [kx0, kx1] = kitchen.x;
        const [kz0, kz1] = kitchen.z;
        kit.box('limestone', kx0, kx1, 0, 14, kz0, kz1);
        kit.ring('shish', [kx0, kx1, kz0, kz1], 13.3, [[0, 0], [0.4, 0.25], [0.4, 0.7], [0, 0.7]]);
        kit.parapet('limestone', [kx0, kx1, kz0, kz1], 14, 1.8);
      });
    });
  }
}

/**
 * Named groups. Defaults: `menorah_straight`, `kevesh_south`, `incense_altar_shmos`,
 * `meil_hem_rambam_72`, `Kodesh HaKodashim: paroches`, `Gizrah and Binyan Achorai`. Variants:
 * `menorah_curved`, `kevesh_east`, `incense_altar_yechezkel`, `soreg_chel`, `soreg_chel_nashim`,
 * `ezras_nashim_third`, `meil_hem_rashi_36`, `har_habayis_kanim_500`, `yesod_all_round`,
 * `ritzpah_on_columns`, `paroches_offset`, `devir_40`, `open_yard`, `soreg_chel_rear`, `sefer_torah_outside` and
 * `heichal-doors-rabbi-yehudah`, which takes the place of the default `heichal-doors-tanna-kamma`.
 */
export function buildShittahVisuals(
  materials: MaterialLibrary,
  refs: { architecture: THREE.Group; vessels: THREE.Group; kohanim: THREE.Group },
): ShittahController {
  const group = new THREE.Group();
  group.name = 'Shittah variants';

  let lastAtmosphere: AtmosphereState | undefined;
  const builtVessels: BuiltVessels[] = [];
  const lazyVessel = (name: string, build: (w: Workshop) => void): ((visible: boolean) => BuiltVessels | undefined) => {
    let built: BuiltVessels | undefined;
    return (visible: boolean) => {
      if (!built && visible) {
        const { workshop, finish } = createWorkshop(materials, `Variant: ${name}`);
        workshop.named(name, () => build(workshop));
        built = finish();
        if (lastAtmosphere) built.setAtmosphere?.(lastAtmosphere);
        builtVessels.push(built);
        group.add(built.group);
      }
      if (built) built.group.visible = visible;
      return built;
    };
  };

  let menorahCurved: BuiltVessels | undefined;
  let menorahEmergencyStraight: BuiltVessels | undefined;
  let menorahEmergencyCurved: BuiltVessels | undefined;
  let emergencyMetalMat: THREE.MeshStandardMaterial | undefined;
  let incenseYechezkel: BuiltVessels | undefined;
  let scrollOutside: BuiltVessels | undefined;
  const getEmergencyMetal = (): THREE.MeshStandardMaterial => {
    if (!emergencyMetalMat) {
      emergencyMetalMat = new THREE.MeshStandardMaterial({
        name: 'Emergency non-gold Menorah',
        color: 0xc2c6cc,
        metalness: 0.88,
        roughness: 0.34,
        envMap: goldenRoom(),
        envMapIntensity: 0.8,
        side: THREE.FrontSide,
      });
      emergencyMetalMat.defines = { ...emergencyMetalMat.defines, TB_NO_POINT_LIGHTS: '' };
      extraMaterials.push(emergencyMetalMat);
    }
    return emergencyMetalMat;
  };
  const showMenorahCurved = lazyVessel('menorah_curved', (w) => buildLampstand(w, curvedBranch));
  const showMenorahEmergencyStraight = lazyVessel('menorah_emergency_straight', (w) =>
    buildLampstand(w, undefined, { emergency: true, metal: getEmergencyMetal() }));
  const showMenorahEmergencyCurved = lazyVessel('menorah_emergency_curved', (w) =>
    buildLampstand(w, curvedBranch, { emergency: true, metal: getEmergencyMetal() }));
  const showKeveshEast = lazyVessel('kevesh_east', eastRamp);
  const showIncenseYechezkel = lazyVessel('incense_altar_yechezkel', cedarAltar);
  const showYesodAllRound = lazyVessel('yesod_all_round', yesodAllRound);
  const showScrollOutside = lazyVessel('sefer_torah_outside', scrollLedge);

  // Lazy elevation comparison for outerAltarHeight === 'rashi_54': the same ten amos, all counted at six tefachim (Middos 3:1), against
  // the altar as built, whose Yesod and Karnos are in five-tefach amos (Menachos 98a; Beis HaBechirah 2:6-8). Each datum stands beside
  // its own counterpart: hearth 54 over 53, and tops of the Karnos 60 over 58. Never the hearth of one against the Karnos of the other.
  // Preserves coalesced altar draw calls, Shitin Vault, Kevesh, colliders, and validateBlueprint(240).
  let altarHeight54: THREE.Group | undefined;
  const showAltarHeight54 = (visible: boolean): void => {
    if (!altarHeight54 && visible) {
      const marker = tagSource(new THREE.Group(), 'mizbeach_haolah');
      marker.name = 'outer_altar_height_54';
      const yBase = MIZBEACH_HAOLAH.position[1];
      const y53 = MIZBEACH_HAOLAH.topY; // The hearth as built
      const y54 = yBase + 54 / 6; // The hearth at 9 six-tefach amos
      const y58 = yBase + 58 / 6; // The Karnos as built
      const y60 = yBase + 60 / 6; // The Karnos at 10 six-tefach amos
      const hearthH = y54 - y53; // 1 tefach
      const keranH = y60 - y58; // 2 tefachim
      const half = MIZBEACH_HAOLAH.widths[2] / 2 + 0.16;
      const barThick = 0.085;
      const barH = 0.095;
      const rimMat = new THREE.MeshStandardMaterial({
        name: 'Altar 54-tefach rim',
        color: 0xd9a441,
        metalness: 0.72,
        roughness: 0.32,
        emissive: 0x8c5c12,
        emissiveIntensity: 0.35,
        side: THREE.FrontSide,
      });
      rimMat.defines = { ...rimMat.defines, TB_NO_POINT_LIGHTS: '' };
      const bandMat = new THREE.MeshStandardMaterial({
        name: 'Altar height delta',
        color: 0xb83728,
        emissive: 0x7c1f16,
        emissiveIntensity: 0.42,
        roughness: 0.65,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      bandMat.defines = { ...bandMat.defines, TB_NO_POINT_LIGHTS: '' };
      extraMaterials.push(rimMat, bandMat);
      const bars: THREE.Matrix4[] = [];
      const faces: THREE.Matrix4[] = [];
      const level = new THREE.Quaternion();
      /** A square frame of four bars about (x, z), `reach` from its middle, with its datum at height `y`. */
      const rim = (x: number, y: number, z: number, reach: number): void => {
        for (const s of signs) {
          bars.push(
            new THREE.Matrix4().compose(new THREE.Vector3(x, y, z + s * reach), level, new THREE.Vector3(reach * 2 + barThick, barH, barThick)),
            new THREE.Matrix4().compose(new THREE.Vector3(x + s * reach, y, z), level, new THREE.Vector3(barThick, barH, reach * 2 - barThick)),
          );
        }
      };
      /** Four upright faces about (x, z) that fill the height from `y0` to `y0 + h`. */
      const gap = (x: number, y0: number, z: number, reach: number, h: number): void => {
        for (let i = 0; i < 4; i++) {
          const turn = (i * Math.PI) / 2;
          faces.push(new THREE.Matrix4().compose(
            new THREE.Vector3(x + Math.sin(turn) * reach, y0 + h / 2, z + Math.cos(turn) * reach),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
            new THREE.Vector3(reach * 2, h, 1),
          ));
        }
      };
      rim(0, y54, 0, half);
      gap(0, y53, 0, half, hearthH);
      for (const { position: [x, , z], size } of MIZBEACH_HAOLAH.karnos) {
        const reach = size[0] / 2 + 0.05;
        rim(x, y60, z, reach);
        gap(x, y58, z, reach, keranH);
      }
      const datum = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), rimMat, bars.length);
      bars.forEach((at, i) => datum.setMatrixAt(i, at));
      datum.name = 'altar height datum 54 and 60';
      datum.castShadow = false;
      const delta = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), bandMat, faces.length);
      faces.forEach((at, i) => delta.setMatrixAt(i, at));
      delta.name = 'altar height delta';
      delta.castShadow = false;
      delta.renderOrder = 2;
      delta.raycast = () => undefined;
      marker.add(datum, delta);
      marker.scale.setScalar(AMAH);
      altarHeight54 = marker;
      group.add(marker);
    }
    if (altarHeight54) altarHeight54.visible = visible;
  };

  // Lazy area builder helper so unused shittah variants cost zero startup CPU / GPU memory.
  const lazyArea = (name: string, source: string, build: (kit: Kit) => void, distant = false): ((visible: boolean) => THREE.Group | undefined) => {
    let area: THREE.Group | undefined;
    return (visible: boolean): THREE.Group | undefined => {
      if (!area && visible) {
        area = buildArea(refs.architecture, name, source, build, distant);
        group.add(area);
      }
      if (area) area.visible = visible;
      return area;
    };
  };

  // The two eastern boundaries are mutually exclusive. Build each only on its first use.
  let lattice: THREE.BufferGeometry[] | undefined;
  let latticeShadow: THREE.BufferGeometry | undefined;
  let soregCedarMat: THREE.MeshStandardMaterial | undefined;
  const getSoregCedarMat = (): THREE.MeshStandardMaterial => {
    if (!soregCedarMat) {
      soregCedarMat = materials.lebanonCedar.clone();
      soregCedarMat.name = 'soreg cedar slats';
      soregCedarMat.onBeforeCompile = materials.lebanonCedar.onBeforeCompile;
      soregCedarMat.customProgramCacheKey = materials.lebanonCedar.customProgramCacheKey;
      soregCedarMat.defines = { ...soregCedarMat.defines, TB_NO_POINT_LIGHTS: '' };
      materials.linkClone('lebanonCedar', soregCedarMat);
      extraMaterials.push(soregCedarMat);
    }
    return soregCedarMat;
  };
  const fence = (name: string, kind: SoregKind) => {
    let court: THREE.Group | undefined;
    let trellisGroup: THREE.Group | undefined;
    let lastWooden = false;
    return (visible: boolean, wooden = false): void => {
      if (!court && visible) {
        const pane = [SOREG.bay - 0.4, SOREG.height - 0.5] as const;
        lattice ??= [stone(trellis(...pane, true), 'avneiShish'), stone(trellis(...pane, false), 'avneiShish')];
        latticeShadow ??= new THREE.BoxGeometry(pane[0] * AMAH, pane[1] * AMAH, 0.15 * AMAH)
          .translate(0, (pane[1] * AMAH) / 2, 0);
        const bays: THREE.Matrix4[] = [];
        court = buildArea(refs.architecture, name, 'outer_court_ritzpah', (kit) => soregAndChel(kit, bays, kind));
        trellisGroup = inCells('Soreg trellis', 'outer_court_ritzpah', wooden ? getSoregCedarMat() : materials.avneiShish, lattice, [0, 0.03], bays, latticeShadow);
        lastWooden = wooden;
        court.add(trellisGroup);
        group.add(court);
      }
      if (court) {
        court.visible = visible;
        if (trellisGroup && wooden !== lastWooden) {
          const mat = wooden ? getSoregCedarMat() : materials.avneiShish;
          trellisGroup.traverse((o) => {
            if (o instanceof THREE.InstancedMesh && o.name === 'Soreg trellis') o.material = mat;
          });
          lastWooden = wooden;
        }
      }
    };
  };
  const showFence = fence('soreg_chel', 'ring');
  const showExtendedFence = fence('soreg_chel_nashim', 'nashim');
  const showRear = fence('soreg_chel_rear', 'rear');

  const extraMaterials: THREE.Material[] = [];

  // Yechezkel 43:13–17 Prophetic Altar Tiers subtle datum markers & raycastable bands:
  // Cheik HaAretz (base furrow), Azarah Ketanah, Azarah Gedolah, Harel, and Ariel (12×12 per quadrant = 24×24 hearth).
  // Hidden by default so the Mizbeach remains clean whitewashed stone; shown only when outerAltarHeight === 'rashi_54'.
  const altarTiersGroup = tagSource(new THREE.Group(), 'yechezkel_altar_tiers');
  altarTiersGroup.name = 'yechezkel_altar_tiers';
  altarTiersGroup.visible = false;
  {
    const tiersGroup = altarTiersGroup;
    const yBase = MIZBEACH_HAOLAH.position[1];
    const datumMat = new THREE.MeshStandardMaterial({
      name: 'Yechezkel altar tier datum',
      color: 0xc29346,
      metalness: 0.55,
      roughness: 0.45,
      emissive: 0x5c3e12,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    datumMat.defines = { ...datumMat.defines, TB_NO_POINT_LIGHTS: '' };
    extraMaterials.push(datumMat);
    const yesodHalf = MIZBEACH_HAOLAH.widths[0] / 2;
    const sovevHalf = MIZBEACH_HAOLAH.widths[1] / 2;
    const topHalf = MIZBEACH_HAOLAH.widths[2] / 2;
    // Aligned to exact MIZBEACH_HAOLAH masonry setbacks (32 / 30⅓ / 28⅔) and Yechezkel 43:13–17 elevations:
    // Yesod (+5/6 = +0.833), Sovev (+35/6 = +5.833), Hearth deck (+53/6 = +8.833), and 24×24 Ariel hearth flush on top (+8.873).
    const tierSpecs: readonly { name: string; half: number; y: number }[] = [
      { name: 'cheik_haaretz', half: yesodHalf + 0.08, y: yBase + 0.04 },
      { name: 'azarah_ketanah', half: yesodHalf + 0.04, y: yBase + 5 / 6 },
      { name: 'azarah_gedolah', half: sovevHalf + 0.04, y: yBase + 35 / 6 },
      { name: 'harel', half: topHalf + 0.04, y: yBase + 53 / 6 },
      { name: 'ariel_24x24', half: 12.0, y: yBase + 53 / 6 + 0.04 },
    ];
    const barT = 0.045;
    const barH = 0.045;
    for (const tier of tierSpecs) {
      const tg = tagSource(new THREE.Group(), 'yechezkel_altar_tiers');
      tg.name = `yechezkel_${tier.name}`;
      // Four subtle corner L-brackets at each prophetic tier elevation (non-shadow-casting, FrontSide).
      for (const sx of signs) {
        for (const sz of signs) {
          const armLen = 1.6;
          const bx = new THREE.Mesh(new THREE.BoxGeometry(armLen, barH, barT), datumMat);
          bx.position.set(sx * (tier.half - armLen / 2), tier.y, sz * tier.half);
          bx.castShadow = false;
          bx.userData.sourceId = 'yechezkel_altar_tiers';
          tg.add(bx);
          const bz = new THREE.Mesh(new THREE.BoxGeometry(barT, barH, armLen), datumMat);
          bz.position.set(sx * tier.half, tier.y, sz * (tier.half - armLen / 2));
          bz.castShadow = false;
          bz.userData.sourceId = 'yechezkel_altar_tiers';
          tg.add(bz);
        }
      }
      tiersGroup.add(tg);
    }
    tiersGroup.scale.setScalar(AMAH);
    group.add(tiersGroup);
  }
  const showNashim = lazyArea('ezras_nashim_third', 'shlishi_ezras_nashim', (kit) => ezrasNashimThird(kit, extraMaterials));
  const showNashimStepsConvex = lazyArea('ezras_nashim_steps_convex', 'shlishi_ezras_nashim', ezrasNashimStepsConvex);
  const showNashimStepWings = lazyArea('ezras_nashim_steps_full_width', 'shlishi_ezras_nashim', ezrasNashimStepWings);
  const showChelRampart = lazyArea('chel_rampart', 'outer_court_ritzpah', (kit) => chelRampartWall(kit, 'ring'), true);
  const showChelRampartNashim = lazyArea('chel_rampart_nashim', 'outer_court_ritzpah', (kit) => chelRampartWall(kit, 'nashim'), true);
  const showChelRampartRear = lazyArea('chel_rampart_rear', 'outer_court_ritzpah', (kit) => chelRampartWall(kit, 'rear'), true);
  const showAvEtzCornice = lazyArea('av_etz_cornice', 'ulam', (kit) => avEtzCornice(kit, ULAM.opening.z[1]), true);
  const showAvEtzCorniceWide = lazyArea('av_etz_cornice_20', 'ulam', (kit) => avEtzCornice(kit, ULAM.interior.z[1]), true);
  // Middos 3:7: the doorway of the Second House, twenty amos wide. It takes the place of the 14-amah doorway of the base model.
  const showUlamPortal20 = lazyArea('ulam_portal_20', 'sanctuary_facade', (kit) => buildUlamPortal(kit, ULAM.interior.z[1]), true);
  let wideStreamTex: THREE.DataTexture | undefined;
  let wideStreamMat: THREE.MeshStandardMaterial | undefined;
  const getWideStreamMat = (): THREE.MeshStandardMaterial => {
    if (!wideStreamMat) {
      const sz = 128;
      const px = new Uint8Array(sz * sz * 4);
      for (let y = 0, o = 0; y < sz; y++) {
        const v = y / sz;
        for (let x = 0; x < sz; x++, o += 4) {
          const u = x / sz;
          const ripple = 0.5 + 0.25 * Math.sin((u * 6 + Math.sin(v * Math.PI * 4) * 0.4) * Math.PI * 2)
            + 0.15 * Math.cos((u * 11 - v * 5) * Math.PI * 2)
            + 0.10 * Math.sin((u * 17 + v * 9) * Math.PI * 2);
          const foam = Math.max(0, Math.abs(v - 0.5) * 2 - 0.72) / 0.28;
          px[o] = Math.round(THREE.MathUtils.clamp((0.14 + ripple * 0.22 + foam * 0.42) * 255, 0, 255));
          px[o + 1] = Math.round(THREE.MathUtils.clamp((0.58 + ripple * 0.26 + foam * 0.28) * 255, 0, 255));
          px[o + 2] = Math.round(THREE.MathUtils.clamp((0.68 + ripple * 0.22 + foam * 0.22) * 255, 0, 255));
          px[o + 3] = 255;
        }
      }
      wideStreamTex = new THREE.DataTexture(px, sz, sz, THREE.RGBAFormat);
      wideStreamTex.wrapS = wideStreamTex.wrapT = THREE.RepeatWrapping;
      wideStreamTex.magFilter = THREE.LinearFilter;
      wideStreamTex.minFilter = THREE.LinearMipmapLinearFilter;
      wideStreamTex.generateMipmaps = true;
      wideStreamTex.colorSpace = THREE.SRGBColorSpace;
      wideStreamTex.needsUpdate = true;
      wideStreamMat = new THREE.MeshStandardMaterial({
        name: 'ezekiel-stream-wide-water',
        map: wideStreamTex,
        color: 0x8ef4f4,
        emissive: 0x0b5260,
        emissiveIntensity: 0.28,
        roughness: 0.14,
        metalness: 0.16,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      wideStreamMat.defines = { ...wideStreamMat.defines, TB_NO_POINT_LIGHTS: '' };
      extraMaterials.push(wideStreamMat);
    }
    return wideStreamMat;
  };
  const showEzekielStreamWide = lazyArea('ezekiel_stream_wide', 'prophetic_spring', (kit) => buildEzekielStreamWide(kit, getWideStreamMat()));
  let roofPlates: THREE.Group | undefined;
  const showRoofMaakehFour = lazyArea('roof_maakeh_four', 'roof_kalai_orev', roofMaakehFour, true);
  const showStepEilim = lazyArea('malbim_step_eilim', 'ulam_steps', (kit) => stepEilim(kit, STEP_EILIM.always,
    ({ x, z }) => (Math.max(...x.map(Math.abs), ...z.map(Math.abs)) > 200 ? 'outer_gates' : x[0] < -20 ? 'ulam_steps' : 'inner_gates')), true);
  const showStepEilimInnerEast = lazyArea('malbim_step_eilim_inner_east', 'inner_gates', (kit) => stepEilim(kit, STEP_EILIM.innerEast, () => 'inner_gates'), true);
  const showRitzpahColumns = lazyArea('ritzpah_on_columns', 'outer_lishkos', ritzpahOnColumns);
  // Far from every lamp, so both use the materials without point lights.
  const showGateEilim = lazyArea('gate_eilim_60', 'ramchal_gate_eilim', buildGateEilim, true);
  const showLishkosRamchal = lazyArea('lishkos_ramchal', 'ramchal_lishkos_hakodesh', buildLishkosRamchal, true);
  const showLishkosMalbim = lazyArea('lishkos_malbim_setbacks', 'lishkos_hakodesh', buildLishkosMalbim, true);
  // In the compact court the conventional kitchen at x=-190…-150 would
  // straddle the rear wall. Reuse its detailing in the free north-west bay.
  const showCompactLishkos = lazyArea('lishkos_ramchal_compact', 'ramchal_lishkos_hakodesh', kit => {
    const about = kit.about.bind(kit);
    kit.about = (source, draw) => about(source, source === 'priestly_kitchens'
      ? () => kit.within([...RAMCHAL_MASTER_DIMS.kitchenOffset], 0, draw) : draw);
    try { buildLishkosRamchal(kit); }
    finally { kit.about = about; }
  }, true);
  const showOpenYard = lazyArea('open_yard', 'gizrah', openYard);
  const showDevir40 = lazyArea('devir_40', 'kodesh_hakodashim', upperDevir);
  const showMeasuredHeichal = lazyArea('malbim_measured_heichal', 'pure_gold_relief', measuredHeichal);
  const showMeasuredDevir = lazyArea('malbim_measured_devir', 'pure_gold_relief', measuredDevir);
  // Not a part of the Ulam that starts hidden: the earlier Temples copy its doors whatever is hidden there, and would get both readings.
  const showArtzmita = lazyArea(HEICHAL_DOOR_GROUPS.rabbi_yehudah, 'heichal_doors', buildArtzmitaDoors);
  const showParochesOffsetBase = lazyArea('paroches_offset', 'paroches', (kit) => {
    const [inner, outer] = PARTITION.bounds.x;
    foldedCurtain(kit, outer + 0.42, 1, 1);
    foldedCurtain(kit, inner - 0.42, -1, -1);
  });
  let parochesOffsetTagged = false;
  const showParochesOffset = (visible: boolean): THREE.Group | undefined => {
    const area = showParochesOffsetBase(visible);
    if (area && !parochesOffsetTagged) {
      parochesOffsetTagged = true;
      const box = new THREE.Box3();
      const center = new THREE.Vector3();
      area.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
        if (o.material !== materials.parochesTapestry && o.material !== materials.parochesBackTapestry) return;
        o.geometry.computeBoundingBox();
        if (o.geometry.boundingBox) {
          box.copy(o.geometry.boundingBox);
          box.getCenter(center);
          if (Math.abs(center.x) > 1e-4) {
            o.geometry.translate(-center.x, 0, 0);
            o.position.x += center.x;
            o.updateMatrix();
          }
        }
        o.userData.parochesCloth = true;
      });
    }
    return area;
  };

  let toggleLowCeiling: ((shown: boolean) => void) | undefined;
  let boundary: THREE.Group | undefined;
  const showBoundary = (visible: boolean): void => {
    if (!boundary && visible) {
      boundary = reedBoundary(materials);
      boundary.name = 'har_habayis_kanim_500';
      group.add(boundary);
    }
    if (boundary) boundary.visible = visible;
  };

  // Figures that stand on or at something that changes.
  const eastward: Record<string, Move> = {};
  for (let i = 0; i < 4; i++) {
    const along = 19 + i * 7;
    // The turn is added to the home facing: those going up on the east face north at home and west here, on the north
    // side (the right hand of one who goes up westward); those coming down face south at home and east here. Zevachim 62b.
    eastward[`ramp-${i}`] = { to: [along, rampY(along), i % 2 ? -3 : 3], turn: Math.PI / 2 };
  }
  // He stands back by as much as the wider altar comes forward, so his fire-pan stays clear of it.
  const back: Record<string, Move> = { gadol: { to: [-92.4, LEVELS.sanctuary, 0] } };
  // Under Tanna Kamma's western Duchan ascent (x = 29..32), step the two silver-trumpet Kohanim west to x = 27.5 so they stay clear of the steps.
  const duchanClear: Record<string, Move> = {
    'silver--1': { to: [27.5, 4, -10] },
    'silver-1': { to: [27.5, 4, 10] },
  };

  const homes = new Map<string, { figure: THREE.Object3D; position: THREE.Vector3; turn: number }>();
  for (const name of [eastward, back, duchanClear].flatMap(Object.keys)) {
    const figure = refs.kohanim.children.find((o) => o.name === name);
    if (!figure) throw new Error(`No figure is named "${name}"`);
    homes.set(name, { figure, position: figure.position.clone(), turn: figure.rotation.y });
  }
  const move = (moves: Record<string, Move>, moved: boolean): void => {
    for (const [name, { to, turn = 0 }] of Object.entries(moves)) {
      const { figure, position, turn: facing } = homes.get(name)!;
      if (moved) figure.position.set(...meters(to));
      else figure.position.copy(position);
      figure.rotation.y = facing + (moved ? turn : 0);
      updateFigureBounds(figure);
    }
  };

  /**
   * The middle lamp, the Ner HaMa'aravi, looks west to the Kodesh HaKodashim (Shabbos 22b, Menachos 98b), and the other six
   * look to it. When the Menorah lies east and west, the whole stand has turned `angle`, and the middle lamp turns back by as
   * much: its bowl about its own middle, its flame (and the halo of it) to the west of the bowl and leaning west again.
   * Called with 0 it puts them as they were built.
   */
  const keepNerMaaravi = (menorah: THREE.Object3D, angle: number): void => {
    menorah.traverse((o) => {
      if (o.userData.nerMaaravi) turnBowlBack(o, angle);
      // The flame of the middle lamp is the origin of its batch, and the fourth of the seven. It stands MENORAH.wickOut west of its bowl.
      if (o.name === 'menorah-flames' || o.name === 'menorah-halos') turnFlamesBack(o, [3], { x: MENORAH.wickOut * AMAH, z: 0 }, angle);
    });
  };

  /**
   * Turn the Menorah of the Third House with its stone, its flames and the Kohen who tends it, and shift east by `dxAmos`
   * for Ra'avad's inner-half placement (`heichalVesselDepth === 'raavad_half'`).
   */
  const HEICHAL_HALF_DX = 7; // -99 (inner ⅓ of [-112, -72]) -> -92 (exact inner ½)
  const MENORAH_GROUP_NAMES = new Set([
    'menorah_straight',
    'menorah_curved',
    'menorah_emergency_straight',
    'menorah_emergency_curved',
    'Even HaMa’alos',
  ]);
  const menorahTransform = (turned: boolean, dxAmos: number): void => {
    const pivot = MENORAH.position;
    const lights = figureNamed('lights');
    const angle = turned ? quarterTurn(homeOf(lights).clone().sub(new THREE.Vector3(...meters(pivot))), pivot[2]) : 0;
    for (const root of [refs.vessels, group]) {
      const found: THREE.Object3D[] = [];
      root.traverse((o) => { if (MENORAH_GROUP_NAMES.has(o.name)) found.push(o); });
      for (const o of found) {
        const inAmos = o.parent!.name === 'Sacred vessels';
        turnAbout(o, new THREE.Vector3(...(inAmos ? pivot : meters(pivot))), angle);
        if (dxAmos) {
          o.position.x += inAmos ? dxAmos : amah(dxAmos);
          o.updateMatrix();
          o.updateWorldMatrix(true, true);
        }
        if (o.name !== 'Even HaMa’alos') keepNerMaaravi(o, angle);
      }
    }
    turnAbout(lights, new THREE.Vector3(...meters(pivot)), angle);
    if (dxAmos) {
      lights.position.x += amah(dxAmos);
      lights.updateMatrix();
      lights.updateWorldMatrix(true, true);
    }
    updateFigureBounds(lights);
  };
  const shulchanTransform = (turned: boolean, dxAmos: number): void => {
    const pivot = SHULCHAN.position;
    const bread = figureNamed('bread');
    const angle = turned ? quarterTurn(homeOf(bread).clone().sub(new THREE.Vector3(...meters(pivot))), pivot[2]) : 0;
    const found: THREE.Object3D[] = [];
    refs.vessels.traverse((o) => { if ((SHULCHAN_SECTIONS as readonly string[]).includes(o.name) && o.parent?.name === 'Sacred vessels') found.push(o); });
    if (found.length < SHULCHAN_SECTIONS.length) throw new Error('A part of the Shulchan is missing');
    for (const o of found) {
      turnAbout(o, new THREE.Vector3(...pivot), angle);
      if (dxAmos) {
        o.position.x += dxAmos;
        o.updateMatrix();
        o.updateWorldMatrix(true, true);
      }
    }
    turnAbout(bread, new THREE.Vector3(...meters(pivot)), angle);
    if (dxAmos) {
      bread.position.x += amah(dxAmos);
      bread.updateMatrix();
      bread.updateWorldMatrix(true, true);
    }
    updateFigureBounds(bread);
  };
  const incenseTransform = (dxAmos: number, yechezkelAltar: boolean): void => {
    for (const root of [refs.vessels, group]) {
      root.traverse((o) => {
        if (o.name !== 'incense_altar_shmos' && o.name !== 'incense_altar_yechezkel') return;
        const inAmos = o.parent?.name === 'Sacred vessels';
        shiftX(o, inAmos ? dxAmos : amah(dxAmos));
      });
    }
    const { figure, position, turn: facing } = homes.get('gadol')!;
    if (yechezkelAltar) figure.position.set(...meters([back.gadol!.to[0] + dxAmos, back.gadol!.to[1], back.gadol!.to[2]]));
    else {
      figure.position.copy(position);
      if (dxAmos) figure.position.x += amah(dxAmos);
    }
    figure.rotation.y = facing;
    updateFigureBounds(figure);
  };
  const figureNamed = (name: string): THREE.Object3D => {
    const figure = refs.kohanim.children.find((o) => o.name === name);
    if (!figure) throw new Error(`No figure is named "${name}"`);
    return figure;
  };

  // Shared soft radial contact AO decal (zero DOM dependency, NormalBlending, depthWrite: false, zero PointLights).
  const aoSize = 64;
  const aoPixels = new Uint8Array(aoSize * aoSize * 4);
  for (let y = 0; y < aoSize; y++) {
    for (let x = 0; x < aoSize; x++) {
      const dx = (x + 0.5) / aoSize * 2 - 1;
      const dy = (y + 0.5) / aoSize * 2 - 1;
      const d = Math.min(1, Math.hypot(dx, dy));
      const falloff = (1 - d * d);
      const alpha = Math.round(falloff * falloff * 0.46 * 255);
      const o = (y * aoSize + x) * 4;
      aoPixels[o] = 36;
      aoPixels[o + 1] = 22;
      aoPixels[o + 2] = 6;
      aoPixels[o + 3] = alpha;
    }
  }
  const aoTex = new THREE.DataTexture(aoPixels, aoSize, aoSize, THREE.RGBAFormat);
  aoTex.colorSpace = THREE.SRGBColorSpace;
  aoTex.needsUpdate = true;
  const aoGeo = new THREE.PlaneGeometry(1, 1);
  aoGeo.rotateX(-Math.PI / 2);
  const aoMat = new THREE.MeshStandardMaterial({
    name: 'devir-contact-ao',
    color: 0xffffff,
    map: aoTex,
    roughness: 1,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  aoMat.defines = { ...aoMat.defines, TB_NO_POINT_LIGHTS: '' };
  const aoMeshes: THREE.Mesh[] = [];
  let disposed = false;
  const attachContactAo = (parent: THREE.Object3D, tag: string, unitScale: number, sx: number, sz: number, ox = 0, oz = 0): void => {
    if (parent.children.some((c) => c.userData.devirContactAo === tag)) return;
    const decal = new THREE.Mesh(aoGeo, aoMat);
    decal.name = `${tag} contact AO`;
    decal.userData.devirContactAo = tag;
    decal.userData.noHit = true;
    // Shared across Bayis Shlishi and Bayis Rishon — prevent BuiltEra.dispose() LRU eviction from double-disposing aoGeo/aoMat/aoTex.
    decal.userData.__eraShared = true;
    decal.userData.__eraSharedGeo = true;
    decal.castShadow = false;
    decal.receiveShadow = false;
    decal.renderOrder = 1;
    decal.position.set(ox * unitScale, 0.012 * unitScale, oz * unitScale);
    decal.scale.set(sx * unitScale, 1, sz * unitScale);
    parent.add(decal);
    aoMeshes.push(decal);
  };
  const syncDevirContactAo = (root: THREE.Object3D, cheruvName: string, aronName: string, unitScale: number): void => {
    root.traverse((o) => {
      if (o.name === cheruvName) attachContactAo(o, 'cheruv-ao', unitScale, 1.85, 2.25, 0.22, 0);
      else if (o.name === aronName) attachContactAo(o, 'aron-ao', unitScale, 2.15, 3.15, 0, 0);
    });
  };
  // Bayis Shlishi vessels live inside refs.vessels in amos; AO decals follow shiftEvenHashtiyah automatically.
  syncDevirContactAo(refs.vessels, 'Olivewood cheruv', 'Aron HaBris', 1);

  const DEV_SHIFT_VESSELS = new Set([
    'Aron HaBris',
    'Kapores',
    'Kapores cheruv',
    'Kapores cheruv facing the House',
    'Luchos and Sefer Torah',
    'Tzintzenes HaMan',
    'Mateh Aharon',
    'Olivewood cheruv',
  ]);
  const shiftEvenHashtiyah = (dx: number): void => {
    // 1. Foundation stone lives inside refs.architecture (in metres).
    refs.architecture.traverse((o) => {
      if (o.name === 'Kodesh HaKodashim: even_hashtiyah') shiftX(o, amah(dx));
    });
    // 2. Ark, Cheruvim, Solomon's Cheruvim, jar & staff live inside 'Sacred vessels' (amos).
    refs.vessels.traverse((o) => {
      if (o.name === 'Aron poles' && o.parent?.name === 'Sacred vessels') {
        if (o.userData.aronPoles === 'ramban_short') {
          shiftX(o, dx);
        } else {
          // West end starts at -125.0 (local x = -1.0 from ARON.position = -124.0); east end stays pinned at -114.5.
          const len = ARON.poles[0].size[0];
          const s = (len - dx) / len;
          shiftX(o, dx + (s - 1), s);
        }
      } else if (DEV_SHIFT_VESSELS.has(o.name) && o.parent?.name === 'Sacred vessels') {
        shiftX(o, dx);
      }
    });
    // 3. Lazy external Sefer Torah ledge (group root is in metres).
    if (scrollOutside) shiftX(scrollOutside.group, amah(dx));
    controller.onMoved?.();
  };

  const defaults = [refs.architecture, refs.vessels, refs.kohanim];
  let master: ReturnType<typeof buildRamchalMasterLayout> | undefined;
  let masterPaving: THREE.Mesh | undefined;
  const restorePerimeter: (() => void)[] = [];
  const setAside = new Set<THREE.Object3D>();
  const hide = (object: THREE.Object3D) => {
    if (setAside.has(object)) return;
    setAside.add(object);
    const was = object.visible;
    object.visible = false;
    restorePerimeter.push(() => { object.visible = was; });
  };
  const FLOOR_ONLY = 'floor';
  /**
   * Kit batches the outer masonry together: the mount plinth, the paving, the perimeter and the Lishkos. This takes some
   * of its sources out until `restoreLayout`. It keeps the original face numbers for Merged.raycast and every LOD.
   */
  const thinOuterPool = (keep: (source: string) => boolean | typeof FLOOR_ONLY) => {
    for (const area of refs.architecture.children) {
      if (area.name !== 'Har HaBayis: outer-coalesced') continue;
      area.traverse(mesh => {
        if (!(mesh instanceof THREE.Mesh)) return;
        const original: THREE.BufferGeometry = mesh.geometry;
        const spans = (mesh as unknown as { spans?: { end: number; source: string }[] }).spans;
        const pos = original.getAttribute('position');
        const count = original.index?.count ?? pos.count;
        const sources = spans ?? [{ end: count / 3, source: mesh.userData.sourceId }];
        if (sources.every(span => keep(span.source) === true)) return;
        // The visibility manager shows and hides the copies in a detail group each frame, so the whole group goes. Only its full detail, which
        // comes first, may decide that: a coarser copy without the stone that stays is thinned like the others.
        const batch = mesh.parent?.userData.detailErrors ? mesh.parent : mesh;
        if (setAside.has(batch)) return;
        if ((batch === mesh || batch.children[0] === mesh) && !sources.some(span => keep(span.source))) {
          hide(batch);
          return;
        }
        const indices = new Uint32Array(count);
        let i = 0;
        for (const { end, source } of sources) {
          const kept = keep(source);
          for (; i < end * 3; i += 3) {
            const a = original.index?.getX(i) ?? i;
            const b = original.index?.getX(i + 1) ?? i + 1;
            const c = original.index?.getX(i + 2) ?? i + 2;
            if (kept === true || (kept === FLOOR_ONLY && Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) <= .001)) {
              indices[i] = a;
              indices[i + 1] = b;
              indices[i + 2] = c;
            }
          }
        }
        const filtered = original.clone();
        filtered.setIndex(new THREE.BufferAttribute(indices, 1));
        mesh.geometry = filtered;
        restorePerimeter.push(() => { mesh.geometry = original; filtered.dispose(); });
      });
    }
  };
  const restoreLayout = () => {
    for (const undo of restorePerimeter.splice(0)) undo();
    setAside.clear();
    if (master) master.group.visible = false;
    if (masterPaving) masterPaving.visible = false;
  };
  const replacePerimeter = (pillars: boolean) => {
    if (!master) {
      master = buildRamchalMasterLayout(materials);
      // buildOuterCourt leaves three rectangular holes under the old gates.
      // Restore just those floors, without duplicating the Har HaBayis deck.
      const patches = OUTER_GATES.map(({ bounds: { x, z } }) =>
        new THREE.BoxGeometry((x[1] - x[0]) * AMAH, .1 * AMAH, (z[1] - z[0]) * AMAH)
          .translate((x[0] + x[1]) * AMAH / 2, -.05 * AMAH, (z[0] + z[1]) * AMAH / 2));
      const floor = mergeGeometries(patches)!;
      for (const patch of patches) patch.dispose();
      const paving = tagSource(new THREE.Mesh(floor, materials.courtyardPavement), 'har_habayis');
      paving.receiveShadow = true;
      // A sibling owns this borrowed material separately from CompiledSpecGroup.
      masterPaving = paving;
      group.add(master.group, paving);
    }
    master.group.visible = true;
    if (masterPaving) masterPaving.visible = true;
    for (const area of refs.architecture.children) {
      if (/^outer-(east|north|south) gate$/.test(area.name) || area.name === 'Ezras HaChitzonah') hide(area);
      if (area.name === 'Har HaBayis') {
        for (const part of area.children) if (part.name === 'Har HaBayis: shadow') hide(part);
      }
    }
    thinOuterPool((source) => source === 'har_habayis' || (!pillars && source === 'lishkos_hakodesh')
      || (source === 'outer_court_ritzpah' && FLOOR_ONLY));
  };

  const showDuchanTannaKamma = lazyArea('duchan_tanna_kamma', 'duchan', (kit) => {
    // Tanna Kamma & Rosh (Middos 2:6): cedar Rashei Pisfasin boundary posts + western inner ascent on the Duchan wings.
    for (const s of signs) {
      const z0 = s < 0 ? -20 : 6;
      const z1 = s < 0 ? -6 : 20;
      for (let z = z0 + 1; z <= z1 - 1; z += 3.2) {
        kit.box('cedar', 38.2, 38.6, 4.0, 5.2, z - 0.2, z + 0.2);
      }
      kit.box('cedar', 38.29, 38.51, 4.94, 5.16, z0, z1);
      for (let i = 0; i < 3; i++) {
        const stepH = 1.5 - i * 0.5;
        kit.box('shish', 31 - i, 32 - i, 4.0, 4.0 + stepH, z0, z1);
      }
    }
  });
  // Wave 6 — Bayis Shlishi Ezras Nashim dual-bay interior carved stone partitions (Ezras Kohanim on Middos 2:5).
  const showNashimDualBaysThird = lazyArea('nashim_dual_bays_third', 'shlishi_ezras_nashim', (kit) => {
    const floor = EZRAS_NASHIM_THIRD.floor;
    const h = 8.6;
    const t = 0.8;
    // 1. SE Lishkas HaNezirim (x: 163.1..181.9, E–W partition at z = 50.8 between bench [47..49] & door [51.8..56.2]).
    kit.wall('limestone', 'x', [163.1, 181.9], [floor, h], [50.4, 51.2], [
      { a: [166.3, 170.7], y: [floor, 6.8], arch: true },
      { a: [174.3, 178.7], y: [floor, 6.8], arch: true },
    ]);
    for (const ax of [168.5, 176.5]) kit.archivolt('shish', 'x', ax, 4.6, 2.2, 0.42, [50.32, 51.28]);
    kit.box('shish', 163.1, 181.9, h, h + 0.32, 50.30, 51.30);

    // 2. NE Lishkas HaEtzim (z: -63.4..-44.6, N–S partition at x = 173.1 between tables [<=171.8] & logs [>=174.3]).
    kit.wall('limestone', 'z', [-63.4, -44.6], [floor, h], [172.7, 173.5], [
      { a: [-60.7, -56.3], y: [floor, 6.8], arch: true },
      { a: [-51.7, -47.3], y: [floor, 6.8], arch: true },
    ]);
    for (const az of [-58.5, -49.5]) kit.archivolt('shish', 'z', az, 4.6, 2.2, 0.42, [172.62, 173.58]);
    kit.box('shish', 172.60, 173.60, h, h + 0.32, -63.4, -44.6);

    // 3. NW Lishkas HaMetzora'im (z: -63.4..-44.6, N–S vestibule partition at x = 121.3 clear of mikveh steps [<=120.35]).
    kit.wall('limestone', 'z', [-63.4, -44.6], [floor, h], [120.9, 121.7], [
      { a: [-60.6, -57.0], y: [floor, 6.4], arch: true },
      { a: [-56.2, -51.8], y: [floor, 7.0], arch: true },
      { a: [-51.0, -47.4], y: [floor, 6.4], arch: true },
    ]);
    kit.archivolt('shish', 'z', -54.0, 4.8, 2.2, 0.42, [120.82, 121.78]);
    kit.box('shish', 120.80, 121.80, h, h + 0.32, -63.4, -44.6);

    // 4. SW Lishkas Beit Shemaniah (x: 104.1..122.9, E–W partition at z = 57.3 between door [<=56.2] & shelves [>=59.0]).
    kit.wall('limestone', 'x', [104.1, 122.9], [floor, h], [57.3 - t / 2, 57.3 + t / 2], [
      { a: [107.3, 111.7], y: [floor, 6.8], arch: true },
      { a: [115.3, 119.7], y: [floor, 6.8], arch: true },
    ]);
    for (const ax of [109.5, 117.5]) kit.archivolt('shish', 'x', ax, 4.6, 2.2, 0.42, [56.82, 57.78]);
    kit.box('shish', 104.1, 122.9, h, h + 0.32, 56.80, 57.80);
  });
  // Wave 6 — Bayis Shlishi Yom Kippur Heichal floor-guide strips (Yoma 52b–53a): lazy FrontSide golden inlay
  // strips for center_altar_shulchan and north_shulchan_wall (default south_altar_menorah keeps floor pristine).
  let ykRouteMat: THREE.MeshStandardMaterial | undefined;
  const getYkRouteMat = (): THREE.MeshStandardMaterial => {
    if (!ykRouteMat) {
      ykRouteMat = new THREE.MeshStandardMaterial({
        name: 'Bayis Shlishi YK Heichal route gold',
        color: 0xf4c85a,
        metalness: 0.86,
        roughness: 0.24,
        emissive: 0x5c3e08,
        emissiveIntensity: 0.30,
        side: THREE.FrontSide,
      });
      ykRouteMat.defines = { ...ykRouteMat.defines, TB_NO_POINT_LIGHTS: '' };
      extraMaterials.push(ykRouteMat);
    }
    return ykRouteMat;
  };
  const buildYkRouteGroup = (name: string, laneZ: number, westTurnX: number): THREE.Group => {
    const g = tagSource(new THREE.Group(), 'heichal');
    g.name = name;
    const mat = getYkRouteMat();
    const yMid = LEVELS.sanctuary + 0.022;
    const h = 0.032;
    const wStrip = 0.40;
    const parts: THREE.BufferGeometry[] = [];
    const addBar = (x0: number, x1: number, z0: number, z1: number, dh = 0): void => {
      parts.push(new THREE.BoxGeometry(x1 - x0, h + dh, z1 - z0).translate((x0 + x1) / 2, yMid + dh / 2, (z0 + z1) / 2));
    };
    const hw = wStrip / 2;
    addBar(-73.0 - hw, -73.0 + hw, laneZ - hw, hw);
    addBar(westTurnX - hw, -73.0 + hw, laneZ - hw, laneZ + hw);
    for (let x = -77; x >= westTurnX + 2; x -= 4.5) {
      addBar(x - 0.14, x + 0.14, laneZ - 0.50, laneZ + 0.50, 0.008);
    }
    addBar(westTurnX - hw, westTurnX + hw, laneZ - hw, hw);
    addBar(-111.6, westTurnX + hw, -hw, hw);
    const merged = mergeGeometries(parts, false)!;
    for (const p of parts) p.dispose();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    tagSource(mesh, 'heichal');
    g.add(mesh);
    g.scale.setScalar(AMAH);
    group.add(g);
    return g;
  };
  let ykRouteCenterGroup: THREE.Group | undefined;
  let ykRouteNorthGroup: THREE.Group | undefined;
  const showYkRouteCenter = (visible: boolean): void => {
    if (!ykRouteCenterGroup && visible) ykRouteCenterGroup = buildYkRouteGroup('yk_route_center', -3.75, -108.8);
    if (ykRouteCenterGroup) ykRouteCenterGroup.visible = visible;
  };
  const showYkRouteNorth = (visible: boolean): void => {
    if (!ykRouteNorthGroup && visible) ykRouteNorthGroup = buildYkRouteGroup('yk_route_north', -8.85, -109.8);
    if (ykRouteNorthGroup) ykRouteNorthGroup.visible = visible;
  };

  // Wave 7 — Bayis Shlishi Keilim 1:9 (R' Yose) crimson-gold inlaid floor boundary strip across Bein HaUlam LaMizbeach (x = -54..-32).
  let shlishiKedushah11Group: THREE.Group | undefined;
  const showShlishiKedushah11 = (visible: boolean): void => {
    if (!shlishiKedushah11Group && visible) {
      const g = tagSource(new THREE.Group(), 'ulam_steps');
      g.name = 'shlishi_kedushah_11_boundary';
      const redMat = new THREE.MeshStandardMaterial({
        name: 'Bayis Shlishi Kedushah 11 crimson',
        color: 0xa82620,
        emissive: 0x3f0c09,
        emissiveIntensity: 0.28,
        roughness: 0.42,
        metalness: 0.12,
        side: THREE.FrontSide,
      });
      redMat.defines = { ...redMat.defines, TB_NO_POINT_LIGHTS: '' };
      extraMaterials.push(redMat);
      const goldMat = getYkRouteMat();
      const redParts: THREE.BufferGeometry[] = [];
      const goldParts: THREE.BufferGeometry[] = [];
      // Every strip is let into the floor, the gold deeper than the crimson, so that no two undersides share a plane.
      const addBox = (list: THREE.BufferGeometry[], x0: number, x1: number, floor: number, y1: number, z0: number, z1: number, sink = list === goldParts ? 0.05 : 0.03): void => {
        const y0 = floor - sink;
        list.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
      };
      // 1. Ulam portal sill threshold strip (x = -54.0..-51.0, z = -9.8..9.8, y = LEVELS.sanctuary).
      const yU = LEVELS.sanctuary;
      addBox(redParts, -53.6, -51.4, yU, yU + 0.045, -9.8, 9.8);
      addBox(goldParts, -53.9, -53.6, yU, yU + 0.058, -9.8, 9.8);
      addBox(goldParts, -51.4, -51.1, yU, yU + 0.058, -9.8, 9.8);
      // 2. Azarah eastern threshold boundary strip across Bein HaUlam LaMizbeach (x = -32.2..-31.0, z = -24..24).
      const yA = LEVELS.inner;
      addBox(redParts, -32.0, -31.2, yA, yA + 0.055, -24.0, 24.0);
      addBox(goldParts, -32.24, -32.0, yA, yA + 0.068, -24.0, 24.0);
      addBox(goldParts, -31.2, -30.96, yA, yA + 0.068, -24.0, 24.0);
      // 3. Flanking longitudinal boundary rails (x = -50.2..-31.0 at z = ±23.6) + corner gilded plinth markers.
      for (const s of signs) {
        const zb = s * 23.6;
        addBox(redParts, -50.2, -31.2, yA, yA + 0.055, zb - 0.34, zb + 0.34);
        addBox(goldParts, -50.2, -31.0, yA, yA + 0.068, zb - 0.50, zb - 0.34);
        addBox(goldParts, -50.2, -31.0, yA, yA + 0.068, zb + 0.34, zb + 0.50);
        for (const px of [-49.8, -31.6]) {
          addBox(redParts, px - 0.34, px + 0.34, yA, yA + 0.58, zb - 0.34, zb + 0.34);
          addBox(goldParts, px - 0.40, px + 0.40, yA + 0.58, yA + 0.72, zb - 0.40, zb + 0.40, 0);
        }
      }
      for (const [parts, mat, suffix] of [[redParts, redMat, 'crimson'], [goldParts, goldMat, 'gold']] as const) {
        const merged = mergeGeometries(parts, false)!;
        for (const p of parts) p.dispose();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = `shlishi_kedushah_11_${suffix}`;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        tagSource(mesh, 'ulam_steps');
        g.add(mesh);
      }
      g.scale.setScalar(AMAH);
      group.add(g);
      shlishiKedushah11Group = g;
    }
    if (shlishiKedushah11Group) shlishiKedushah11Group.visible = visible;
  };

  // Wave 7 — Bayis Shlishi Zevachim 62a (Rav Yosef): crisp brass-inlaid 60×60-amah theoretical perimeter outline around the Outer Altar.
  let shlishiAltar60Group: THREE.Group | undefined;
  const showShlishiAltar60 = (visible: boolean): void => {
    if (!shlishiAltar60Group && visible) {
      const g = tagSource(new THREE.Group(), 'mizbeach_haolah');
      g.name = 'shlishi_altar_60x60_outline';
      const brassMat = new THREE.MeshStandardMaterial({
        name: 'Bayis Shlishi Altar 60x60 brass',
        color: 0xd9a84c,
        metalness: 0.84,
        roughness: 0.28,
        emissive: 0x4d340a,
        emissiveIntensity: 0.26,
        side: THREE.FrontSide,
      });
      brassMat.defines = { ...brassMat.defines, TB_NO_POINT_LIGHTS: '' };
      extraMaterials.push(brassMat);
      const yA = LEVELS.inner;
      const half = 30.0;
      const wOut = 0.42;
      const wIn = 0.14;
      const inset = 0.72;
      const parts: THREE.BufferGeometry[] = [];
      // The bars are let into the floor, so their undersides are not in the plane of the foot of the Kevesh.
      const addBar = (x0: number, x1: number, floor: number, y1: number, z0: number, z1: number): void => {
        const y0 = floor - 0.03;
        parts.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
      };
      // North, West, and East continuous perimeter rules + subtle inner parallel hairline.
      addBar(-half - wOut / 2, half + wOut / 2, yA, yA + 0.06, -half - wOut / 2, -half + wOut / 2);
      addBar(-half + inset, half - inset, yA, yA + 0.045, -half + inset - wIn / 2, -half + inset + wIn / 2);
      for (const sx of signs) {
        const xe = sx * half;
        const xi = sx * (half - inset);
        addBar(xe - wOut / 2, xe + wOut / 2, yA, yA + 0.06, -half + wOut / 2, half + wOut / 2);
        addBar(xi - wIn / 2, xi + wIn / 2, yA, yA + 0.045, -half + inset, half - inset);
      }
      // South perimeter broken cleanly around the Kevesh ramp (|x| <= 8.8) with vertical brass ramp-flank ticks.
      for (const sx of signs) {
        const xa = sx < 0 ? -half + wOut / 2 : 8.8;
        const xb = sx < 0 ? -8.8 : half - wOut / 2;
        addBar(xa, xb, yA, yA + 0.06, half - wOut / 2, half + wOut / 2);
        const xia = sx < 0 ? -half + inset : 8.8;
        const xib = sx < 0 ? -8.8 : half - inset;
        addBar(xia, xib, yA, yA + 0.045, half - inset - wIn / 2, half - inset + wIn / 2);
        // Subtle vertical brass tick post beside each Kevesh flank at z = +30.
        addBar(sx * 8.85 - 0.14, sx * 8.85 + 0.14, yA, yA + 0.42, half - 0.18, half + 0.18);
      }
      // Four raised corner datum L-plinths & cardinal midpoint ticks.
      for (const sx of signs) {
        for (const sz of signs) {
          const cx = sx * half;
          const cz = sz * half;
          addBar(cx - 0.42, cx + 0.42, yA, yA + 0.24, cz - 0.42, cz + 0.42);
          addBar(cx - (sx > 0 ? 1.8 : 0.2), cx + (sx > 0 ? 0.2 : 1.8), yA, yA + 0.14, cz - 0.24, cz + 0.24);
          addBar(cx - 0.24, cx + 0.24, yA, yA + 0.14, cz - (sz > 0 ? 1.8 : 0.2), cz + (sz > 0 ? 0.2 : 1.8));
        }
      }
      addBar(-0.32, 0.32, yA, yA + 0.16, -half - 0.55, -half + 0.55);
      for (const sx of signs) addBar(sx * half - 0.55, sx * half + 0.55, yA, yA + 0.16, -0.32, 0.32);
      const merged = mergeGeometries(parts, false)!;
      for (const p of parts) p.dispose();
      const mesh = new THREE.Mesh(merged, brassMat);
      mesh.name = 'shlishi_altar_60x60_outline';
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      tagSource(mesh, 'mizbeach_haolah');
      g.add(mesh);
      g.scale.setScalar(AMAH);
      group.add(g);
      shlishiAltar60Group = g;
    }
    if (shlishiAltar60Group) shlishiAltar60Group.visible = visible;
  };

  /** One entry for each dispute. Layout-dependent variants are synchronized together in apply. */
  const appliers: { [K in keyof ShittahOptions]: (value: ShittahOptions[K]) => void } = {
    menorahBranches: () => {},
    keveshDirection: (v) => {
      const on = v === 'east';
      show(defaults, 'kevesh_south', !on);
      showKeveshEast(on);
      move(eastward, on);
    },
    incenseAltar: (v) => {
      const on = v === 'yechezkel_2x2x3';
      show(defaults, 'incense_altar_shmos', !on);
      incenseYechezkel = showIncenseYechezkel(on);
    },
    outerCourt: () => {},
    ezrasNashim: (v) => {
      const on = v === 'included';
      showNashim(on);
      show(defaults, 'inner_east_straight_steps', !on);
    },
    altarYesod: (v) => { showYesodAllRound(v === 'all_round'); },
    masterLayout: () => {},
    yomKippurMusafOrder: () => {},
    mikdashShofar: () => {},
    sukkosAravahCircuit: () => {},
    ritzpah: () => {},
    lechemShape: (v) => setLechemShape(refs.vessels, v),
    cheruvimFacing: (v) => setCheruvimFacing(refs.vessels, v),
    paroches: (v) => {
      const on = v === 'offset';
      show(defaults, 'Kodesh HaKodashim: paroches', !on);
      showParochesOffset(on);
    },
    devirCeiling: (v) => {
      const high = v === 'amos_40';
      if (high && !toggleLowCeiling) toggleLowCeiling = lowCeiling(refs.architecture);
      toggleLowCeiling?.(!high);
      showDevir40(high);
    },
    westernBuilding: () => {},
    meilBells: (v) => {
      show([refs.kohanim], MEIL_HEMS.rambam_72, v === 'rambam_72');
      show([refs.kohanim], MEIL_HEMS.rashi_36, v === 'rashi_36');
    },
    harHaBayisScale: (v) => {
      showBoundary(v === 'kanim_500');
      // The trees of the hills and of the river keep off the mount at this size too (Devarim 16:21).
      setShownMountHalf(v === 'kanim_500' ? KANIM_HALF : HAR_HABAYIS.half);
    },
    // The whole Temple is scaled in main.ts, without new geometry.
    amahStandard: () => {},
    vesselOrientation: () => {},
    seferTorahPosition: (v) => {
      const outside = v === 'outside_ryehudah';
      scrollOutside = showScrollOutside(outside);
      if (scrollOutside && current.evenHashtiyah === 'rambam_west') shiftX(scrollOutside.group, amah(EVEN_HASHTIYAH_WEST_DX));
      showInnerScroll(refs.vessels, materials, !outside);
    },
    thirdTempleCheruvim: (v) => show([refs.vessels], 'Olivewood cheruv', v === 'included'),
    heichalDoors: (v) => {
      const on = v === 'rabbi_yehudah';
      show([refs.architecture], HEICHAL_DOOR_GROUPS.tanna_kamma, !on);
      showArtzmita(on);
    },
    // Readings about the plan of the Second House. `applyToEra` shows them. The steps of the Ulam of Bayis Shlishi keep
    // their landings, since the ground that visitors walk on there follows ULAM.stairs.
    lionFootprint: () => {},
    sheniChambersOrder: () => {},
    ulamRovadin: () => {},
    gateEilim: () => {},
    lishkosHakodesh: () => {},
    evenHashtiyah: (v) => {
      shiftEvenHashtiyah(v === 'rambam_west' ? EVEN_HASHTIYAH_WEST_DX : 0);
    },
    // Second House Ta'im plan — toggled inside `applyToEra` via VARIANT_VISIBILITY.
    taimPlan: () => {},
    sheniAliyahProfile: () => {},
    // Sefer HaMafteach Shittah controls (Pass #84):
    kohenHedyotAvnet: () => {},
    meilCut: () => {},
    tzitzLines: () => {},
    outerAltarHeight: (v) => {
      const showDatum = v === 'rashi_54';
      showAltarHeight54(showDatum);
      altarTiersGroup.visible = showDatum;
    },
    bazichimPlacement: (v) => setBazichimPlacement(refs.vessels, v),
    heichalVesselDepth: () => {},
    argamanHue: () => {},
    choshenTribeOrder: () => {},
    choshenUrimMode: () => {},
    menorahEmergency: (v) => {
      setMenorahEmergencyWood(refs.vessels, v);
      setMenorahEmergencyWood(group, v);
    },
    // Pass #85 — Cross-Era Architectural Relics & Shittah Controls:
    mishkanKerashim: () => {},
    mishkanRoof: () => {},
    mishkanCourtyardMasach: () => {},
    mishkanDegalim: () => {},
    aronPoles: (v) => setAronPoles(refs.vessels, v),
    menorahBase: (v) => { setMenorahBase(refs.vessels, v); setMenorahBase(group, v); },
    shulchanMisgeres: (v) => setShulchanMisgeres(refs.vessels, v),
    rishonUlamHeight: () => {},
    sheniAzarahGates: () => {},
    duchanSteps: (v) => {
      const tk = v === 'tanna_kamma';
      show(defaults, 'duchan_east_steps', !tk);
      showDuchanTannaKamma(tk);
      move(duchanClear, tk);
    },
    mishkanAltarHeight: () => {},
    kiyorSpigots: (v) => setKiyorSpigots(refs.vessels, v),
    menorahHeight: (v) => { setMenorahHeight(refs.vessels, v); setMenorahHeight(group, v); },
    ezrasNashimGallery: () => {},
    beisHaMokedRoof: () => {},
    shulchanTubes: (v) => setShulchanTubes(refs.vessels, v),
    // Wave 1 Shittos Expansion:
    harHaBayisAlignment: () => {},
    techeilesHue: (v) => { setVesselTecheilesHue(refs.vessels, v); setVesselTecheilesHue(group, v); },
    mishkanYeriosSide: () => {},
    rishonTenVessels: () => {},
    nerMaaraviWicks: (v) => { setNerMaaraviWicks(refs.vessels, v); setNerMaaraviWicks(group, v); },
    menorahGoblets: (v) => { setMenorahGoblets(refs.vessels, v); setMenorahGoblets(group, v); },
    meilBellsPlacement: () => {},
    soregMaterial: () => {},
    altarMaarachos: (v) => { setAltarMaarachos(refs.vessels, v); setAltarMaarachos(group, v); },
    aronFateCutaway: () => {},
    sheniParochesCount: () => {},
    // Wave 2 Shittos Expansion:
    mishkanRamTachash: () => {},
    mishkanKlaimWeave: () => {},
    yamShelShlomoShape: () => {},
    yachinBoazPlacement: () => {},
    shulchanDimensions: (v) => setShulchanDimensions(refs.vessels, v),
    beisHaChalifosMode: (v) => setChalifosMode(refs.architecture, v),
    beisHaMitbachayimGrid: (v) => setBeisHaMitbachayimGrid(refs.vessels, v),
    roofMaakehHeight: () => {},
    herodianMarbleCourses: () => {},
    herodianMarblePalette: () => {},
    kolehOrev: () => {},
    nikanorStepsCurve: () => {},
    tzitzCords: () => {},
    nisuchSefalimMaterial: (v) => setNisuchSefalimMaterial(refs.vessels, v),
    // Wave 3 Shittos Expansion:
    ephodSilhouette: () => {},
    altarHornsHollow: (v) => { setAltarHorns(refs.vessels, v); setAltarHorns(group, v); },
    chelGeometry: () => {},
    shkufimAtumimGlazing: () => {},
    mishkanTwoAronos: () => {},
    mishkanMichbar: () => {},
    mishkanCornerKetzoos: () => {},
    kiyorMuchni: (v) => setKiyorMuchni(refs.vessels, v),
    // With the doorway below it, in `apply`.
    shlishiAvEtz: () => {},
    // With the ceiling of the Kodesh HaKodashim, in `apply`.
    shlishiWallFinish: () => {},
    altarWhitewashCadence: (v) => { setAltarWhitewashCadence(refs.vessels, v); setAltarWhitewashCadence(group, v); },
    nikanorDoorsAlloy: () => {},
    // Wave 4 Shittos Expansion:
    chelStepsWrap: () => {},
    shlishiUlamPortalWidth: () => {},
    ulamAmaltraos: () => {},
    rishonDevirDoorposts: () => {},
    aronZerCrown: (v) => setAronZerCrown(refs.vessels, v),
    evenHaMaalosPlacement: (v) => { setEvenHaMaalos(refs.vessels, v); setEvenHaMaalos(group, v); },
    kiyorPedestalShape: (v) => setKiyorPedestalShape(refs.vessels, v),
    mishkanMasachPattern: () => {},
    parochesThickness: (v) => {
      setParochesThickness(refs.architecture, v);
      setParochesThickness(refs.vessels, v);
      setParochesThickness(group, v);
    },
    // How it passes the inner east gate depends on Ezras Nashim, in `apply`.
    yechezkel47Stream: () => {},
    machtahGoldHue: () => {},
    sheniAzarahTimber: () => {},
    // Wave 5 Shittos Expansion:
    sacredLiquidMeasures: (v) => { setSacredLiquidMeasures(refs.vessels, v); setSacredLiquidMeasures(group, v); },
    lishkasHaEtzLayout: () => {},
    beisHaMokedPishpesh: () => {},
    pinchasChavitinPlacement: () => {},
    gazisPartitionSeating: () => {},
    rishonMechonotProportions: () => {},
    rishonYatziaStairs: () => {},
    // With the layout and Ezras Nashim, in `apply`.
    shlishiCourtElevations: () => {},
    kinnorStringsEra: (v) => { setKinnorStrings(refs.vessels, v); setKinnorStrings(group, v); },
    magrefahForm: (v) => { setMagrefahForm(refs.vessels, v); setMagrefahForm(group, v); },
    choshenPouchCutaway: () => {},
    yomKippurGoralosMaterial: (v) => { setGoralosMaterial(refs.vessels, v); setGoralosMaterial(group, v); },
    // Wave 6 Shittos Expansion:
    yomKippurHeichalRoute: (v) => {
      showYkRouteCenter(v === 'center_altar_shulchan');
      showYkRouteNorth(v === 'north_shulchan_wall');
    },
    yomKippurGoldenAltarSprinkling: (v) => {
      setGoldenAltarSprinkling(refs.vessels, v);
      setGoldenAltarSprinkling(group, v);
    },
    yomKippurUlamCrimsonStrip: () => {},
    birchasKohanimHeight: () => {},
    terumasHaDeshenGarments: () => {},
    bigdeiLavanGrade: () => {},
    hakhelBimahLocation: () => {},
    beisHaMokedLambsCorner: () => {},
    heichalGreatGatePassage: () => {},
    thirteenVsFourteenProstrations: () => {},
    kodsheiKodashimAltarTop: (v) => {
      setKodsheiAltarTop(refs.vessels, v);
      setKodsheiAltarTop(group, v);
    },
    ezrasNashimInterior: () => {},
    // Wave 7 Shittos Expansion (Final Sweep):
    chalilPlayersIdentity: () => {},
    kedushahGradesUlamAltar: (v) => showShlishiKedushah11(v === 'eleven_grades_r_yose'),
    pesachShabbosFlaying: () => {},
    shofarosBirdChests: () => {},
    sukkosChantFormulas: () => {},
    metzoraExtraImmersion: () => {},
    bikkurimBasketTiming: () => {},
    altarFirewoodSpecies: (v) => {
      setAltarFirewoodSpecies(refs.vessels, v);
      setAltarFirewoodSpecies(group, v);
    },
    ikkarShirahFocus: () => {},
    outerAltarFootprintStudy: (v) => showShlishiAltar60(v === 'rav_yosef_alt_footprint'),
    pesachDoorsClosing: () => {},
    yomKippurMatzlifArc: (v) => {
      setYomKippurMatzlifArc(refs.vessels, v);
      setYomKippurMatzlifArc(group, v);
    },
    tamidMenorahInterleave: (v) => {
      setTamidMenorahInterleave(refs.vessels, v);
      setTamidMenorahInterleave(group, v);
    },
    maasehChoshevWeave: () => {},
  };

  let current: ShittahOptions = { ...DEFAULT_SHITTAH };
  let last = 0;
  const update = (elapsed: number): void => {
    last = elapsed;
    // Hidden flames need no work. `apply` brings them up to date.
    if (current.menorahEmergency === 'gold_mikshah') {
      if (current.menorahBranches === 'curved') menorahCurved?.update(elapsed);
    } else {
      if (current.menorahBranches === 'straight') menorahEmergencyStraight?.update(elapsed);
      else menorahEmergencyCurved?.update(elapsed);
    }
    if (current.incenseAltar === 'yechezkel_2x2x3') incenseYechezkel?.update(elapsed);
    if (wideStreamTex && current.yechezkel47Stream === 'devir_origin_wide') {
      wideStreamTex.offset.x = -(elapsed * 0.28) % 1;
    }
  };
  const apply = (options: ShittahOptions): void => {
    const prev = current;
    const set = <K extends keyof ShittahOptions>(key: K): void => {
      if (options[key] !== prev[key]) appliers[key](options[key]);
    };
    (Object.keys(appliers) as (keyof ShittahOptions)[]).forEach(set);
    // Synchronize the 4 Menorah variants (branches × emergency non-gold / wood_r_yose).
    const menorahChanged = options.menorahBranches !== prev.menorahBranches || options.menorahEmergency !== prev.menorahEmergency;
    if (menorahChanged) {
      const curved = options.menorahBranches === 'curved';
      const emergency = options.menorahEmergency !== 'gold_mikshah';
      show(defaults, 'menorah_straight', !curved && !emergency);
      menorahCurved = showMenorahCurved(curved && !emergency);
      menorahEmergencyStraight = showMenorahEmergencyStraight(!curved && emergency);
      menorahEmergencyCurved = showMenorahEmergencyCurved(curved && emergency);
      if (emergency && emergencyMetalMat) {
        if (options.menorahEmergency === 'wood_r_yose') {
          emergencyMetalMat.color.setHex(0x8a5b32);
          emergencyMetalMat.metalness = 0.04;
          emergencyMetalMat.roughness = 0.78;
        } else {
          emergencyMetalMat.color.setHex(0xc2c6cc);
          emergencyMetalMat.metalness = 0.88;
          emergencyMetalMat.roughness = 0.34;
        }
        emergencyMetalMat.needsUpdate = true;
      }
      const baseMode = (options as ShittahOptions & { menorahBase?: 'rambam_tripod' | 'rashi_box' }).menorahBase ?? 'rambam_tripod';
      setMenorahBase(group, baseMode);
      setMenorahHeight(group, options.menorahHeight);
      setMenorahGoblets(group, options.menorahGoblets);
      setNerMaaraviWicks(group, options.nerMaaraviWicks);
      setMenorahEmergencyWood(refs.vessels, options.menorahEmergency);
      setMenorahEmergencyWood(group, options.menorahEmergency);
      setTamidMenorahInterleave(group, options.tamidMenorahInterleave);
    }
    if (options.paroches !== prev.paroches) {
      setVesselTecheilesHue(group, options.techeilesHue);
      setParochesThickness(group, options.parochesThickness);
    }
    // Synchronize Heichal vessel orientation + depth (inner ⅓ vs inner ½) + altar standback.
    const heichalChanged =
      menorahChanged
      || options.vesselOrientation !== prev.vesselOrientation
      || options.heichalVesselDepth !== prev.heichalVesselDepth
      || options.incenseAltar !== prev.incenseAltar;
    if (heichalChanged) {
      const dx = options.heichalVesselDepth === 'raavad_half' ? HEICHAL_HALF_DX : 0;
      const turns = vesselTurns(options.vesselOrientation);
      menorahTransform(turns.menorah, dx);
      shulchanTransform(turns.shulchan, dx);
      incenseTransform(dx, options.incenseAltar === 'yechezkel_2x2x3');
      controller.onMoved?.();
    }
    // Harmonize Soreg & Chel with both Ezras Nashim (eastern expansion) and open_yard (rear closure).
    const ramchal = options.masterLayout === 'ramchal_334x329';
    const changed = options.masterLayout !== prev.masterLayout;
    if (changed || options.lishkosHakodesh !== prev.lishkosHakodesh) {
      restoreLayout();
      if (ramchal) replacePerimeter(options.lishkosHakodesh !== 'two_rows');
      // The other two readings have their own chambers and kitchen, and the masonry of the default ones is in the pool.
      else if (options.lishkosHakodesh !== 'two_rows') {
        thinOuterPool((source) => source !== 'lishkos_hakodesh' && source !== 'priestly_kitchens');
      }
      const pillars = options.lishkosHakodesh === 'ramchal_pillars';
      const malbim = options.lishkosHakodesh === 'malbim_stepped_setbacks';
      if (options.lishkosHakodesh !== prev.lishkosHakodesh) {
        for (const name of LISHKOS_AREAS) show([refs.architecture], name, !pillars && !malbim);
      }
      showLishkosRamchal(pillars && !ramchal);
      showCompactLishkos(pillars && ramchal);
      showLishkosMalbim(malbim);
    }
    if (changed || options.westernBuilding !== prev.westernBuilding) {
      show(defaults, 'Gizrah and Binyan Achorai', !ramchal && options.westernBuilding === 'binyan');
      showOpenYard(!ramchal && options.westernBuilding === 'open_yard');
    }
    if (changed || options.ritzpah !== prev.ritzpah) showRitzpahColumns(!ramchal && options.ritzpah === 'on_columns');
    if (changed || options.gateEilim !== prev.gateEilim) {
      const sixty = options.gateEilim === 'sixty_amos';
      showGateEilim(!ramchal && sixty);
      // The plan of Ramchal has pillars of its own before the same niches.
      show(defaults, ULAM_NICHE_PALMS, !ramchal && !sixty);
    }
    if (changed) controller.onMoved?.();
    const soregOn = !ramchal && options.outerCourt === 'soreg_chel';
    const soregWood = options.soregMaterial === 'wooden_slats';
    showFence(soregOn && options.ezrasNashim === 'omitted', soregWood);
    showExtendedFence(soregOn && options.ezrasNashim === 'included', soregWood);
    showRear(soregOn && options.westernBuilding === 'open_yard', soregWood);
    const chelRampartOn = !ramchal && options.chelGeometry === 'rambam_rampart';
    showChelRampart(chelRampartOn && options.ezrasNashim === 'omitted');
    showChelRampartNashim(chelRampartOn && options.ezrasNashim === 'included');
    showChelRampartRear(chelRampartOn && options.westernBuilding === 'open_yard');
    const plates = options.kolehOrev === 'rashi_plates';
    const raisedRoof = options.roofMaakehHeight === 'four_excluded';
    const extra = showRoofMaakehFour(raisedRoof);
    if (extra) extra.userData.sanctuaryRoof = true;
    show(defaults, 'koleh_orev_blade', !plates && !raisedRoof);
    if (extra) show([extra], 'koleh_orev_blade', !plates);
    if (plates && !roofPlates) {
      const iron = new THREE.MeshStandardMaterial({ name: 'roof plate iron', color: '#68676b', roughness: 0.54, metalness: 0.55 });
      iron.defines = { ...iron.defines, TB_NO_POINT_LIGHTS: '' };
      extraMaterials.push(iron);
      roofPlates = new THREE.Group();
      roofPlates.userData.sanctuaryRoof = true;
      roofPlates.scale.setScalar(AMAH);
      roofPlates.add(
        ironPlates(iron, LEVELS.sanctuary + 100 - ROOF.parapet - ROOF.spikes, -66, -50, () => ULAM.facade.z[1]),
        ironPlates(iron, LEVELS.sanctuary + 91.7, -147, -66, () => 20),
      );
      group.add(roofPlates);
    }
    if (roofPlates) roofPlates.visible = plates;
    // One doorway of the Ulam stands at a time, with the cornice that fits it.
    const wideDoor = options.shlishiUlamPortalWidth === 'rambam_20_amos';
    show(defaults, 'ulam_portal_14', !wideDoor);
    showUlamPortal20(wideDoor);
    const avEtz = options.shlishiAvEtz === 'radak_exterior_cornice';
    showAvEtzCornice(avEtz && !wideDoor);
    showAvEtzCorniceWide(avEtz && wideDoor);
    const measured = options.shlishiWallFinish === 'malbim_measured_panels';
    showMeasuredHeichal(measured);
    showMeasuredDevir(measured && options.devirCeiling === 'amos_40');
    const eilim = !ramchal && options.shlishiCourtElevations === 'malbim_step_eilim';
    showStepEilim(eilim);
    showStepEilimInnerEast(eilim && options.ezrasNashim === 'omitted');
    if (options.altarYesod !== prev.altarYesod && options.altarYesod === 'all_round') {
      setAltarWhitewashCadence(group, options.altarWhitewashCadence);
    }
    if (options.incenseAltar !== prev.incenseAltar) {
      setGoldenAltarSprinkling(group, options.yomKippurGoldenAltarSprinkling);
      setYomKippurMatzlifArc(group, options.yomKippurMatzlifArc);
    }
    const nashimOn = options.ezrasNashim === 'included';
    showNashimDualBaysThird(nashimOn && options.ezrasNashimInterior === 'ezras_kohanim_dual_bays');
    showNashimStepsConvex(nashimOn);
    showNashimStepWings(nashimOn && options.nikanorStepsCurve === 'tiferes_full_width');
    const wideStream = showEzekielStreamWide(options.yechezkel47Stream === 'devir_origin_wide');
    if (wideStream) {
      show([wideStream], 'stream_banks_on_gate_steps', !nashimOn);
      show([wideStream], 'stream_hood_at_landing', nashimOn);
    }
    current = { ...options };
    update(last);
  };

  /** The doors of the Heichal, and whatever groups the era has for the other readings about the Second House. */
  const structuresOfEra = (root: THREE.Object3D, options: ShittahOptions): void => {
    const folding = options.heichalDoors === 'rabbi_yehudah';
    const stands: THREE.Object3D[] = [];
    let changed = false;
    const turnOn = (o: THREE.Object3D, visible: boolean): void => {
      if (o.visible === visible) return;
      o.visible = visible;
      changed = true;
    };
    root.traverse((o) => {
      if (o.name === DOOR_STAND) stands.push(o);
      const wanted = Object.hasOwn(VARIANT_VISIBILITY, o.name) ? VARIANT_VISIBILITY[o.name] : undefined;
      // What a festival or a story has put away stays away.
      if (wanted) turnOn(o, wanted(options) && !o.userData.festivalHidden && !o.userData.storyHidden);
    });
    for (const stand of stands) {
      const { rabbi_yehudah: name } = HEICHAL_DOOR_GROUPS;
      const doors = stand.children.find((o) => o.name === name);
      if (doors) turnOn(doors, folding);
      else if (folding) {
        // The same shapes as in the Third House. The stand is in metres, from the threshold, and its first part has the source entry.
        const copy = finestCopy(showArtzmita(true)!);
        copy.name = name;
        copy.userData.sourceId = (stand.children[0]?.userData.sourceId as string | undefined) ?? 'heichal_doors';
        copy.position.set(...meters(HEICHAL_DOOR_ANCHOR)).negate();
        stand.add(copy);
        changed = true;
      }
    }
    if (changed) controller.onMoved?.();
  };

  const applyToEra = (root: THREE.Object3D, era: TempleEraId, options: ShittahOptions): void => {
    const { vesselOrientation, seferTorahPosition } = options;
    const all = (name: string): THREE.Object3D[] => {
      const found: THREE.Object3D[] = [];
      root.traverse((o) => { if (o.name === name) found.push(o); });
      return found;
    };
    // Eleven Menoros and eleven tables stand in close rows in Bayis Rishon, and none of them has room to turn.
    if (era !== 'bayis_rishon') {
      const wants = vesselTurns(vesselOrientation);
      let moved = false;
      /** Turn these about the middle of a vessel, with whoever tends it. He stays in his place if the turned vessel leaves him room. */
      const turn = (vessel: string, on: boolean, others: readonly string[], station: string, alongX: boolean, shiftZ = 0): number => {
        const stands = all(vessel);
        const pivot = stands[0]?.position;
        if (!pivot) throw new Error(`No vessel is named "${vessel}" in ${era}`);
        const figures = root.children.filter((o) => o.name === station);
        const home = (o: THREE.Object3D): THREE.Vector3 => homeOf(o).clone().sub(pivot);
        const tender = figures.map(home).sort((a, b) => a.lengthSq() - b.lengthSq())[0] ?? new THREE.Vector3(1, 0, 0);
        const angle = on ? quarterTurn(tender, pivot.z) : 0;
        const objects = [...stands, ...others.flatMap(all).filter((o) => o.name === 'lamps' || home(o).length() < amah(5))];
        for (const figure of figures) {
          const from = home(figure);
          if (from.length() > amah(4)) continue;
          if (alongX === Math.abs(from.x) >= Math.abs(from.z)) objects.push(figure);
        }
        const zShift = on ? shiftZ : 0;
        for (const o of objects) {
          if (!angle && !zShift && !homesOf.has(o)) continue;
          const base = homesOf.get(o);
          if (base && o.rotation.y === base.turn + angle && (!shiftZ || Math.abs(o.position.z - (base.position.z + zShift)) < 1e-6)) continue;
          turnAbout(o, pivot, angle, zShift);
          if (figures.includes(o)) updateFigureBounds(o);
          moved = true;
        }
        return angle;
      };
      // The flames of an earlier era are one batch. The Ner HaMa'aravi still looks west (see `keepNerMaaravi`): its bowl and its
      // flame turn back, and its light ('menorah-flame'), which stands west of the bowl in the middle of the stand, stays where it is.
      const angle = turn('copy: Menorah', wants.menorah, ['copy: Even HaMa’alos', 'lamps'], 'lights', true);
      const stands = all('copy: Menorah');
      const middle = homeOf(stands[0]!).clone();
      for (const stand of stands) {
        stand.traverse((o) => {
          if (!o.userData.nerMaaravi) return;
          if (turnBowlBack(o, angle)) moved = true;
          middle.copy(homeOf(stand)).add(homeOf(o));
        });
      }
      for (const lamps of all('lamps')) {
        lamps.traverse((o) => {
          const middles = o.userData.nerMaaraviInstances as readonly number[] | undefined;
          if (middles && turnFlamesBack(o, middles, middle, angle)) moved = true;
        });
      }
      // In the narrow Mishkan and Shiloh tents, slide the north–south Shulchan 0.75 amos north (matching `vesselsOfMoshe`) to keep the aisle clear.
      const tentShulchanShiftZ = era === 'mishkan' || era === 'shiloh' || era === 'givon' ? -amah(0.75) : 0;
      turn('copy: Shulchan', wants.shulchan, [], 'bread', false, tentShulchanShiftZ);
      if (moved) controller.onMoved?.();
    }
    if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
      structuresOfEra(root, options);
      const dx = options.evenHashtiyah === 'rambam_west' ? EVEN_HASHTIYAH_WEST_DX : 0;
      let stoneMoved = false;
      for (const stone of all('copy: Kodesh HaKodashim: even_hashtiyah')) {
        if (dx || homesOf.has(stone)) { shiftX(stone, amah(dx)); stoneMoved = true; }
      }
      if (stoneMoved) controller.onMoved?.();
    }
    setCheruvimFacing(root, options.cheruvimFacing);
    setAronZerCrown(root, options.aronZerCrown);
    setEvenHaMaalos(root, options.evenHaMaalosPlacement);
    setShulchanDimensions(root, options.shulchanDimensions);
    setBeisHaMitbachayimGrid(root, options.beisHaMitbachayimGrid);
    setChalifosMode(root, options.beisHaChalifosMode);
    setNisuchSefalimMaterial(root, options.nisuchSefalimMaterial);
    setShulchanTubes(root, options.shulchanTubes);
    setKiyorSpigots(root, options.kiyorSpigots);
    setKiyorMuchni(root, options.kiyorMuchni);
    setKiyorPedestalShape(root, options.kiyorPedestalShape);
    setMenorahHeight(root, options.menorahHeight);
    setMenorahGoblets(root, options.menorahGoblets);
    setNerMaaraviWicks(root, options.nerMaaraviWicks);
    setAltarMaarachos(root, options.altarMaarachos);
    setAltarHorns(root, options.altarHornsHollow);
    setAltarWhitewashCadence(root, options.altarWhitewashCadence);
    setVesselTecheilesHue(root, options.techeilesHue);
    setParochesThickness(root, options.parochesThickness);
    setSacredLiquidMeasures(root, options.sacredLiquidMeasures);
    setMagrefahForm(root, options.magrefahForm);
    setGoralosMaterial(root, options.yomKippurGoralosMaterial);
    setKinnorStrings(root, options.kinnorStringsEra);
    setGoldenAltarSprinkling(root, options.yomKippurGoldenAltarSprinkling);
    setKodsheiAltarTop(root, options.kodsheiKodashimAltarTop);
    setMenorahEmergencyWood(root, options.menorahEmergency);
    setAltarFirewoodSpecies(root, options.altarFirewoodSpecies);
    setYomKippurMatzlifArc(root, options.yomKippurMatzlifArc);
    setTamidMenorahInterleave(root, options.tamidMenorahInterleave);
    if (era === 'mishkan' || era === 'shiloh' || era === 'givon') {
      const tallAltar = options.mishkanAltarHeight === 'r_yose_10';
      for (const o of all('mishkan-altar-3')) o.visible = !tallAltar;
      for (const o of all('mishkan-altar-10')) o.visible = tallAltar;
      const extMichbar = VARIANT_VISIBILITY['mishkan-michbar-exterior']!(options);
      const intMichbar = VARIANT_VISIBILITY['mishkan-michbar-interior']!(options);
      for (const o of all('mishkan-michbar-exterior')) o.visible = extMichbar;
      for (const o of all('mishkan-michbar-exterior-10')) o.visible = extMichbar;
      for (const o of all('mishkan-michbar-interior')) o.visible = intMichbar;
      for (const o of all('mishkan-michbar-interior-10')) o.visible = intMichbar;
    }
    if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
      const tk = options.duchanSteps === 'tanna_kamma';
      for (const o of all('duchan-r-eliezer')) o.visible = !tk;
      for (const o of all('duchan-tanna-kamma')) o.visible = tk;
      for (const o of all('sheni-nashim-west-gallery')) o.visible = options.ezrasNashimGallery === 'four_sides';
      const flatMoked = options.beisHaMokedRoof === 'flat_terrace';
      for (const o of all('moked-dome')) o.visible = !flatMoked;
      for (const o of all('moked-flat')) o.visible = flatMoked;
    }
    if (era === 'mishkan' || era === 'givon') {
      const ext = options as ShittahOptions & {
        mishkanKerashim?: 'rashi_uniform' | 'r_yehudah_tapered';
        mishkanRoof?: 'rashi_flat' | 'netziv_raised_ohel';
        mishkanCourtyardMasach?: 'baraisa_offset' | 'inline_rolled';
        mishkanDegalim?: 'bamidbar_rabbah_emblems' | 'rashi_colors';
      };
      const taper = ext.mishkanKerashim === 'r_yehudah_tapered';
      const inlineMasach = ext.mishkanCourtyardMasach === 'inline_rolled';
      const solidDegalim = ext.mishkanDegalim === 'rashi_colors';
      for (const o of all('mishkan-kerashim-uniform')) o.visible = !taper;
      for (const o of all('mishkan-kerashim-tapered')) o.visible = taper;
      for (const name of [
        'mishkan-roof-flat', 'mishkan-roof-raised', 'mishkan-linen-rashi', 'mishkan-linen-r-yehudah', 'mishkan-hair-rashi', 'mishkan-hair-r-yehudah',
        'mishkan-hair-rashi-raised', 'mishkan-hair-r-yehudah-raised', 'mishkan-cover-two', 'mishkan-cover-composite', 'mishkan-cover-two-raised', 'mishkan-cover-composite-raised',
      ]) for (const o of all(name)) o.visible = VARIANT_VISIBILITY[name]!(options);
      for (const o of all('mishkan-masach-baraisa')) o.visible = !inlineMasach;
      for (const o of all('mishkan-masach-inline')) o.visible = inlineMasach;
      for (const o of all('mishkan-degalim-emblems')) o.visible = !solidDegalim;
      for (const o of all('mishkan-degalim-solid')) o.visible = solidDegalim;
      for (const o of all('mishkan-klaim-woven')) o.visible = VARIANT_VISIBILITY['mishkan-klaim-woven']!(options);
      for (const o of all('mishkan-klaim-mesh')) o.visible = VARIANT_VISIBILITY['mishkan-klaim-mesh']!(options);
      for (const o of all('mishkan-second-aron')) o.visible = VARIANT_VISIBILITY['mishkan-second-aron']!(options);
      for (const o of all('mishkan-ketzoos-protruding')) o.visible = VARIANT_VISIBILITY['mishkan-ketzoos-protruding']!(options);
    }
    // Shlomo's House was gold throughout (I Melachim 6:22). The bare stone behind the doors is told of the Second House.
    if (era === 'bayis_rishon') {
      const ext = options as ShittahOptions & { rishonUlamHeight?: 'melachim_30' | 'divrei_hayamim_120' };
      const tallUlam = ext.rishonUlamHeight === 'divrei_hayamim_120';
      for (const o of all('rishon-ulam-120')) o.visible = tallUlam;
      for (const o of all('rishon-ten-active')) o.visible = VARIANT_VISIBILITY['rishon-ten-active']!(options);
      for (const o of all('rishon-ten-moshe-only')) o.visible = VARIANT_VISIBILITY['rishon-ten-moshe-only']!(options);
      for (const o of all('rishon-yam-square-cyl')) o.visible = VARIANT_VISIBILITY['rishon-yam-square-cyl']!(options);
      for (const o of all('rishon-yam-full-cyl')) o.visible = VARIANT_VISIBILITY['rishon-yam-full-cyl']!(options);
      for (const o of all('rishon-yb-before')) o.visible = VARIANT_VISIBILITY['rishon-yb-before']!(options);
      for (const o of all('rishon-yb-inside')) o.visible = VARIANT_VISIBILITY['rishon-yb-inside']!(options);
      for (const o of all('rishon-windows-sealed')) o.visible = VARIANT_VISIBILITY['rishon-windows-sealed']!(options);
      for (const o of all('rishon-jambs-chamfered')) o.visible = VARIANT_VISIBILITY['rishon-jambs-chamfered']!(options);
      for (const o of all('rishon-jambs-rectangular')) o.visible = VARIANT_VISIBILITY['rishon-jambs-rectangular']!(options);
      for (const o of all('rishon-mechonot-rashi')) o.visible = VARIANT_VISIBILITY['rishon-mechonot-rashi']!(options);
      for (const o of all('rishon-mechonot-ralbag')) o.visible = VARIANT_VISIBILITY['rishon-mechonot-ralbag']!(options);
      for (const o of all('rishon-yatzia-spiral')) o.visible = VARIANT_VISIBILITY['rishon-yatzia-spiral']!(options);
      for (const o of all('rishon-yatzia-hatches')) o.visible = VARIANT_VISIBILITY['rishon-yatzia-hatches']!(options);
      for (const o of all('rishon-altar-20x20-bronze')) o.visible = VARIANT_VISIBILITY['rishon-altar-20x20-bronze']!(options);
      for (const wall of all(HEICHAL_DOOR_GROUPS.bareWall)) wall.visible = false;
      const dx = options.evenHashtiyah === 'rambam_west' ? EVEN_HASHTIYAH_WEST_DX : 0;
      let devirMoved = false;
      const rishonShift = [
        'copy: Kodesh HaKodashim: even_hashtiyah',
        'copy: Aron HaBris',
        'copy: Tzintzenes HaMan',
        'copy: Mateh Aharon',
        'copy: Olivewood cheruv',
      ];
      for (const name of rishonShift) {
        for (const o of all(name)) {
          if (dx || homesOf.has(o)) { shiftX(o, amah(dx)); devirMoved = true; }
        }
      }
      // Rishon poles originate at west end (-125) and press the Devir Paroches at x = -113.1 (base reach 11.9).
      const rishonReach0 = -113.1 - (ARON.poles[0].position[0] - ARON.poles[0].size[0] / 2);
      for (const poles of all('copy: Aron poles')) {
        if (dx || homesOf.has(poles)) { shiftX(poles, amah(dx), (rishonReach0 - dx) / rishonReach0); devirMoved = true; }
      }
      if (devirMoved) controller.onMoved?.();
    }
    if (era === 'bayis_rishon') {
      // Bayis Rishon vessel copies live in metres; attach matching contact AO decals synced with rambam_west shift.
      syncDevirContactAo(root, 'copy: Olivewood cheruv', 'copy: Aron HaBris', AMAH);
    }
    const outside = seferTorahPosition === 'outside_ryehudah';
    showInnerScroll(root, materials, !outside);
    for (const stand of all('copy: Aron HaBris')) {
      let ledge = stand.children.find((o) => o.name === 'sefer_torah_outside');
      if (!ledge && outside) {
        // The same shapes as in the Third House. A stand is in metres, from the foot of its Aron.
        ledge = finestCopy(showScrollOutside(true)!.group);
        ledge.name = 'sefer_torah_outside';
        ledge.userData.sourceId = 'aron_habris';
        ledge.position.set(...meters(ARON.position)).negate();
        stand.add(ledge);
        controller.onMoved?.();
      }
      if (ledge) ledge.visible = outside;
    }
  };

  const controller: ShittahController = {
    group,
    apply,
    applyToEra,
    update,
    setAtmosphere: (state) => {
      lastAtmosphere = state;
      for (const v of builtVessels) v.setAtmosphere?.(state);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      restoreLayout();
      master?.group.removeFromParent();
      master?.dispose();
      for (const m of aoMeshes) m.parent?.remove(m);
      aoMeshes.length = 0;
      const geos = new Set<THREE.BufferGeometry>([aoGeo]);
      if (lattice) for (const g of lattice) geos.add(g);
      if (latticeShadow) geos.add(latticeShadow);
      lattice = undefined;
      latticeShadow = undefined;
      const collect = (root: THREE.Object3D): void => {
        root.traverse((o) => {
          if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
          const mesh = o as THREE.Mesh;
          if (mesh.geometry) geos.add(mesh.geometry);
        });
      };
      for (const v of builtVessels) collect(v.group);
      collect(group);
      builtVessels.length = 0;
      for (const g of geos) g.dispose();
      aoMat.dispose();
      aoTex.dispose();
      wideStreamTex?.dispose();
      wideStreamTex = undefined;
      for (const m of extraMaterials) m.dispose();
      extraMaterials.length = 0;
      group.removeFromParent();
      group.clear();
    },
  };
  return controller;
}
