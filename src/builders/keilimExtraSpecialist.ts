/**
 * Keilim Studio · Expansion Pack C (specialist vessels).
 *
 *  - `lechem_defusim`   Three Lechem HaPanim baking molds and the Shtei HaLechem mold
 *  - `avtinas_machtesh` Beis HaAvtinas copper incense mortar, pestle, powder and the eleven spices
 *  - `chavitin_pans`    Machavat and Marcheshet Minchah pans of the Kohen Gadol's Chavitin
 *
 * Every vessel is built in amos (1 amah = 0.48 m) and scaled once at registration.
 * Each exploded part is a separate group registered through `registerPart`; the host
 * clones materials per part and disposes geometries. Only the materials and textures
 * created here are released by `disposeExtras`.
 *
 * No dynamic lights. Every new `MeshStandardMaterial` defines `TB_NO_POINT_LIGHTS`.
 * Every `he` string is pure Hebrew.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, type Vec3 } from '../data/dimensions';
import type { AnimatedEffect } from '../materials/shaders';
import type { MaterialLibrary } from '../materials/textures';
import type { BilingualText, InspectableKliMeta, KliPartInfo } from './keilimInspector';
import { at, box, crustMaterial, loafGeometry, mapped, mesh, oval, ring, rod, softened, tube, turned } from './sacredVessels';

// ---------------------------------------------------------------------------
// Public contract
// ---------------------------------------------------------------------------

export const EXTRA_SPECIALIST_KEILIM_IDS = ['lechem_defusim', 'avtinas_machtesh', 'chavitin_pans'] as const;

export type ExtraSpecialistKliId = typeof EXTRA_SPECIALIST_KEILIM_IDS[number];

export type ExtraSpecialistKliMeta = Omit<InspectableKliMeta, 'id'> & {
  readonly id: ExtraSpecialistKliId;
  readonly category: 'bread' | 'incense' | 'minchah';
};

const label = (en: string, he: string): BilingualText => ({ en, he });

const defusimCitation = label(
  'Menachos 11:1, 4–5 · Menachos 94a–96a · Rambam, Temidin uMusafin 5:8–9',
  'מנחות י״א, א׳ וד׳–ה׳ · מנחות צ״ד ע״א–צ״ו ע״א · רמב״ם, תמידין ומוספין ה׳, ח׳–ט׳',
);
const avtinasCitation = label(
  'Shemos 30:34–38 · Arachin 10b · Yoma 38a · Kerisos 6a–b · Rambam, Klei HaMikdash 2:1–9',
  'שמות ל׳, ל״ד–ל״ח · ערכין י׳ ע״ב · יומא ל״ח ע״א · כריתות ו׳ ע״א–ע״ב · רמב״ם, כלי המקדש ב׳, א׳–ט׳',
);
const chavitinCitation = label(
  'Vayikra 2:5–7 · Menachos 5:8, 11:3, 50b · Tamid 1:3 · Rambam, Ma’aseh HaKorbanos 13:6',
  'ויקרא ב׳, ה׳–ז׳ · מנחות ה׳, ח׳, י״א, ג׳ ונ׳ ע״ב · תמיד א׳, ג׳ · רמב״ם, מעשה הקרבנות י״ג, ו׳',
);
const displayAid = label('Display aid', 'עזר תצוגה');

export const EXTRA_SPECIALIST_KEILIM_META: Record<ExtraSpecialistKliId, ExtraSpecialistKliMeta> = {
  lechem_defusim: {
    id: 'lechem_defusim', sourceId: 'shulchan', category: 'bread',
    title: label('Lechem HaPanim Baking Molds (Defusim) & Shtei HaLechem Mold', 'דפוסי לחם הפנים ושתי הלחם'),
    shortTitle: label('Defusim · Bread Molds', 'דפוסי הלחם'),
    subtitle: label('Shaping, oven and cooling molds · the Shavuos loaves', 'דפוס עיצוב, אפייה והנחה · שתי הלחם'),
    measure: label(
      'Loaf 10 × 5 tefachim · horns 7 etzbaos · Shtei HaLechem 7 × 4 tefachim',
      'הלחם עשרה על חמישה טפחים · קרנותיו שבע אצבעות · שתי הלחם שבעה על ארבעה טפחים',
    ),
    summary: label(
      'Beis Garmu used three molds to keep the Lechem HaPanim from collapsing: a dough-shaping mold, an iron oven baking mold, and a gold cooling mold (Menachos 94a–96a; Rambam Temidin uMusafin 5:8–9). A side-by-side comparison plaque shows the open box (teivah perutzah) vs. horned boat (sefinah rokedet) loaf profiles. The Shtei HaLechem mold stands beside them.',
      'בית גרמו השתמשו בשלושה דפוסים כדי לשמור על צורת לחם הפנים: דפוס עיצוב לבצק, דפוס ברזל לאפייה בתנור ודפוס זהב להנחה עד שיצטנן (מנחות צ״ד ע״א–צ״ו ע״א; רמב״ם תמידין ומוספין ה׳, ח׳–ט׳). בחזית מוצגת השוואה בין צורת תיבה פרוצה לצורת ספינה רוקדת. לצדם עומד דפוס שתי הלחם.',
    ),
    citation: defusimCitation,
  },
  avtinas_machtesh: {
    // `avodah_ketores` is the Ketores entry that exists in SOURCE_ENTRIES.
    id: 'avtinas_machtesh', sourceId: 'avodah_ketores', category: 'incense',
    title: label('Beis HaAvtinas Copper Incense Mortar (HaMachtesh)', 'מכתשת בית אבטינס'),
    shortTitle: label('Avtinas Mortar', 'מכתשת בית אבטינס'),
    subtitle: label('Grinding the eleven spices of the Ketores', 'כתישת אחד עשר סממני הקטורת'),
    measure: label('11 Sammanim (368 maneh) + 4 supporting ingredients', 'אחד עשר סממנים (368 מנה) + ארבעה חומרי עזר'),
    summary: label(
      'A heavy cast-bronze Machteshes (mortar and pestle, Arachin 10b) stands among eleven spice bowls totaling exactly 368 maneh (70, 70, 70, 70, 16, 16, 16, 16, 12, 3, 9), together with all four supporting ingredients: Borit Karshinah (9 kav), Yein Kafrisin (3 se’ah + 3 kav), Melach Sedomis (¼ kav), and Ma’aleh Ashan (kol shehu). Cutaway or X-Ray shows the fine powder inside.',
      'מכתשת נחושת יצוקה ועלי כבד (ערכין י׳ ע״ב) עומדים בין אחת עשרה קערות סממנים שמשקלן המצטבר הוא 368 מנה בדיוק (70, 70, 70, 70, 16, 16, 16, 16, 12, 3, 9), יחד עם ארבעת חומרי העזר: בורית כרשינה (9 קבין), יין קפריסין (3 סאין ו־3 קבין), מלח סדומית (רובע הקב) ומעלה עשן (כל שהוא). בחתך או במבט שקוף נראית האבקה הדקה שבפנים.',
    ),
    citation: avtinasCitation,
  },
  chavitin_pans: {
    id: 'chavitin_pans', sourceId: 'service_vessels_93', category: 'minchah',
    title: label('Machavat & Marcheshet Minchah Pans (Chavitin of the Kohen Gadol)', 'מחבת ומרחשת · חביתי כהן גדול'),
    shortTitle: label('Machavat & Marcheshet', 'מחבת ומרחשת'),
    subtitle: label('A flat griddle beside a deep cauldron', 'מחבת שטוחה לצד מרחשת עמוקה'),
    measure: label('Chavitin · 6 cakes in the morning, 6 in the evening', 'חביתין · שש חלות בבוקר ושש בערב'),
    summary: label(
      'A shallow Machavat and a deep Marcheshet stand side by side on a hearth. Slice across both to compare the rim and the depth of oil. Cross-linked with the Klei Shareis service set (Machtah, Kaf & Mizrak) to complete the daily Minchah and incense utensils.',
      'מחבת שטוחה ומרחשת עמוקה עומדות זו לצד זו על אח. חתך לרוחב שתיהן משווה את תבנית השפה ואת עומק השמן. משלימות את מערכת כלי השרת (מחתה, כף ומזרק) בעבודת המנחה והקטורת היומית.',
    ),
    citation: chavitinCitation,
  },
};

export interface ExtraSpecialistVessel {
  root: THREE.Group;
  radius: number;
  height: number;
  defaultCamera: readonly [number, number, number];
  defaultTarget: readonly [number, number, number];
  disposeExtras?: () => void;
}

type RegisterPart = (info: KliPartInfo, object: THREE.Object3D) => void;

export interface SpecialistVesselOptions {
  readonly lechemShape?: 'rambam_box' | 'rashi_boat';
}

export function buildExtraSpecialistVessel(
  id: ExtraSpecialistKliId,
  materials: MaterialLibrary,
  registerPart: (info: KliPartInfo, object: THREE.Object3D) => void,
  _addEffect: (eff: AnimatedEffect) => void,
  options?: SpecialistVesselOptions,
): {
  root: THREE.Group;
  radius: number;
  height: number;
  defaultCamera: readonly [number, number, number];
  defaultTarget: readonly [number, number, number];
  disposeExtras?: () => void;
} {
  const studio = new SpecialistBuild(materials);
  studio.root.name = `keilim-extra-${id}`;
  let layout: Layout;
  switch (id) {
    case 'lechem_defusim': layout = buildDefusim(studio, options?.lechemShape ?? 'rambam_box'); break;
    case 'avtinas_machtesh': layout = buildAvtinas(studio); break;
    case 'chavitin_pans': layout = buildChavitin(studio); break;
  }
  studio.register(AMAH, registerPart);
  return {
    root: studio.root,
    radius: layout.radius,
    height: layout.height,
    defaultCamera: layout.camera,
    defaultTarget: layout.target,
    disposeExtras: () => studio.dispose(),
  };
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

interface Layout {
  readonly radius: number;
  readonly height: number;
  readonly camera: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

type Profile = readonly (readonly [radius: number, height: number])[];
type Mat = THREE.Material;

const tau = 2 * Math.PI;
const signs = [-1, 1] as const;
const origin: Vec3 = [0, 0, 0];
const range = (count: number) => Array.from({ length: count }, (_, index) => index);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function finish(parameters: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ ...parameters, side: THREE.FrontSide });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  return material;
}

function partInfo(
  id: string, name: BilingualText, measure: BilingualText, detail: BilingualText, citation: BilingualText,
  explodeOffset: readonly [number, number, number], xrayShell = false,
): KliPartInfo {
  return { id, name, measure, detail, citation, explodeOffset, xrayShell };
}

/** A bevel that always fits inside the thinnest side of a box. */
function plank(parent: THREE.Group, material: Mat, p: Vec3, size: Vec3, bevel = 0.012): THREE.Mesh {
  return box(parent, material, p, size, Math.min(bevel, Math.min(...size) * 0.45));
}

/** Continuous pseudo-noise, so duplicated seam vertices always move together. */
function grain(x: number, y: number, z: number, frequency: number, seed: number): number {
  return Math.sin(frequency * x + seed) * Math.sin(frequency * 1.31 * y + seed * 0.7 + 1.3) * Math.sin(frequency * 0.87 * z + 2.1 + seed * 1.9);
}

/** Push every vertex along its normal by a small repeatable amount: hammer dimples, blisters, crumbs. */
function roughen(geometry: THREE.BufferGeometry, amplitude: number, frequency: number, seed: number, recompute = true): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const push = amplitude * grain(x, y, z, frequency, seed);
    position.setXYZ(i, x + normal.getX(i) * push, y + normal.getY(i) * push, z + normal.getZ(i) * push);
  }
  position.needsUpdate = true;
  if (recompute) geometry.computeVertexNormals();
  return geometry;
}

/** Golden tops, toasted undersides and a few blisters, in the colours of the baked-crust material. */
function crustTint(geometry: THREE.BufferGeometry, seed: number, toast: number): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const colors = new Float32Array(position.count * 3);
  const light = new THREE.Color(0xf2cf86);
  const gold = new THREE.Color(0xdca03a);
  const dark = new THREE.Color(0x9a5a1e);
  const tint = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const high = (y - min.y) / Math.max(1e-6, max.y - min.y);
    const t = clamp01(toast + 0.2 * grain(x, y, z, 31, seed) + 0.35 * (1 - high));
    if (t < 0.5) tint.lerpColors(light, gold, t * 2);
    else tint.lerpColors(gold, dark, (t - 0.5) * 2);
    tint.toArray(colors, i * 3);
    if (uv) uv.setXY(i, uv.getX(i) + seed, uv.getY(i) + seed * 0.39);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A folded half-moon cake, flat edge toward +z, centered on its flat edge. */
function halfCakeGeometry(radius: number, thick: number, seed: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI, false);
  shape.closePath();
  const cake = new THREE.ExtrudeGeometry(shape, {
    depth: thick, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 2, curveSegments: 20,
  });
  cake.rotateX(-Math.PI / 2);
  roughen(cake, 0.008, 44, seed, false);
  crustTint(cake, seed, 0.3);
  return softened(cake, 1);
}

/** Merge static meshes that share a material inside one exploded part. */
function batched(group: THREE.Group): void {
  const batches = new Map<THREE.Material, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || Array.isArray(object.material)) return;
    const batch = batches.get(object.material) ?? [];
    batch.push(object);
    batches.set(object.material, batch);
  });
  for (const [material, objects] of batches) {
    if (objects.length < 2) continue;
    const indexed = objects.every((object) => object.geometry.index !== null);
    const geometries = objects.map((object) => {
      const { geometry } = object;
      const copy = !indexed && geometry.index ? geometry.toNonIndexed() : geometry.clone();
      return copy.applyMatrix4(object.matrixWorld);
    });
    const merged = mergeGeometries(geometries);
    for (const geometry of geometries) geometry.dispose();
    if (!merged) continue;
    for (const object of objects) {
      object.removeFromParent();
      object.geometry.dispose();
    }
    mesh(group, material, merged);
  }
}

function instanced(
  group: THREE.Group, material: Mat, geometry: THREE.BufferGeometry, transforms: readonly THREE.Matrix4[],
): THREE.InstancedMesh {
  const batch = new THREE.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((transform, index) => batch.setMatrixAt(index, transform));
  batch.instanceMatrix.needsUpdate = true;
  batch.computeBoundingBox();
  batch.computeBoundingSphere();
  group.add(batch);
  return batch;
}

class SpecialistBuild {
  readonly root = new THREE.Group();
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly staging: { info: KliPartInfo; shape: THREE.Group }[] = [];

  readonly lib: MaterialLibrary;

  constructor(lib: MaterialLibrary) {
    this.lib = lib;
  }

  std(parameters: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const material = finish(parameters);
    this.ownedMaterials.push(material);
    return material;
  }

  metal(color: number, roughness: number, metalness = 0.8): THREE.MeshStandardMaterial {
    return this.std({ color, roughness, metalness });
  }

  /** The baked-crust material with its own texture, ready for vertex-coloured geometry. */
  crust(): THREE.MeshStandardMaterial {
    const material = crustMaterial();
    material.side = THREE.FrontSide;
    material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    this.ownedMaterials.push(material);
    if (material.map) this.ownedTextures.push(material.map);
    return material;
  }

  part(info: KliPartInfo): THREE.Group {
    const shape = new THREE.Group();
    this.staging.push({ info, shape });
    return shape;
  }

  register(scale: number, registerPart: RegisterPart): void {
    for (const { info, shape } of this.staging) {
      batched(shape);
      shape.scale.setScalar(scale);
      const group = at(this.root, origin, `kli-part-${info.id}`);
      group.add(shape);
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.castShadow = false;
      });
      registerPart(info, group);
    }
  }

  dispose(): void {
    for (const material of this.ownedMaterials) material.dispose();
    for (const texture of this.ownedTextures) texture.dispose();
    this.ownedMaterials.length = 0;
    this.ownedTextures.length = 0;
  }
}

// ---------------------------------------------------------------------------
// 1 · Lechem HaPanim molds (Defusim) and the Shtei HaLechem mold
// ---------------------------------------------------------------------------

const TABLE_TOP = 0.52;

interface Channel {
  x: number; y: number; z: number;
  length: number; inner: number; height: number; wall: number; floor: number;
}

/** An open box with open ends, like the folded loaf it holds (teivah perutzah). */
function channel(group: THREE.Group, wallMat: Mat, floorMat: Mat, c: Channel): void {
  plank(group, floorMat, [c.x, c.y + c.floor / 2, c.z], [c.length, c.floor, c.inner + 2 * c.wall]);
  for (const side of signs) {
    plank(group, wallMat, [c.x, c.y + c.floor + c.height / 2, c.z + side * (c.inner / 2 + c.wall / 2)], [c.length, c.height, c.wall]);
  }
}

function buildDefusim(b: SpecialistBuild, lechemShape: 'rambam_box' | 'rashi_boat' = 'rambam_box'): Layout {
  const { lib } = b;
  const marble = lib.avneiShish;
  const cedar = lib.lebanonCedar;
  const gold = lib.pureGold;
  const bronze = lib.corinthianBronze;
  const iron = b.metal(0x565a62, 0.42, 0.78);
  const ironEdge = b.metal(0x707580, 0.36, 0.82);
  const crust = b.crust();
  // Exact folded Lechem HaPanim dimensions (Menachos 94a–96a; Rambam Temidin uMusafin 5:9):
  // 10 × 5 tefachim flat sheet folded to 5 tefachim wide (along X, open mold ends) × 6 tefachim across the folded U-walls (along Z) × 7 etzba'os high.
  const loafW = 5 / 6;
  const loafH = 7 / 24;
  const loafD = 1.0;
  const length = 0.9;

  // Marble baker's table
  const table = b.part(partInfo('baker_table',
    label('Marble Baker’s Table', 'שולחן שיש לאופה'),
    label('Low display table', 'שולחן תצוגה נמוך'),
    label('A low marble table gathers the molds so their proportions can be compared. It is a display aid, not a vessel described in the sources.',
      'שולחן שיש נמוך מרכז את הדפוסים להשוואת יחסיהם. הוא עזר תצוגה ואינו כלי הנזכר במקורות.'),
    displayAid, [0, -0.22, 0]));
  plank(table, marble, [0, TABLE_TOP - 0.07, 0], [4.7, 0.14, 3.3], 0.03);
  for (const sx of signs) for (const sz of signs) {
    const [x, z] = [sx * 2.0, sz * 1.35];
    plank(table, marble, [x, (TABLE_TOP - 0.14) / 2, z], [0.34, TABLE_TOP - 0.14, 0.34], 0.03);
    plank(table, marble, [x, TABLE_TOP - 0.17, z], [0.44, 0.06, 0.44], 0.015);
    plank(table, marble, [x, 0.03, z], [0.44, 0.06, 0.44], 0.015);
  }
  for (const sz of signs) plank(table, marble, [0, 0.16, sz * 1.35], [3.6, 0.06, 0.1]);
  for (const sx of signs) plank(table, marble, [sx * 2.0, 0.16, 0], [0.1, 0.06, 2.6]);
  for (const sz of signs) plank(table, gold, [0, TABLE_TOP + 0.003, sz * 1.5], [4.3, 0.008, 0.03], 0.003);
  for (const sx of signs) plank(table, gold, [sx * 2.2, TABLE_TOP + 0.003, 0], [0.03, 0.008, 3.0], 0.003);

  // 1. Cold shaping mold: carved cedar bound with iron
  const cold = b.part(partInfo('cold_mold',
    label('Cold Shaping Mold', 'דפוס עיצוב הבצק'),
    label('Open box · 5 × 6 tefachim folded (10 × 5 flat)', 'תיבה פרוצה · 5 × 6 טפחים מקופל (10 × 5 לפני הקיפול)'),
    label('The kneaded dough is pressed here, before it meets the heat, into an open box with its ends folded up. The cedar body and iron bands are illustrative.',
      'את הבצק הלש מהדקים כאן, בטרם יגיע לחום, לצורת תיבה פרוצה שקרנותיה מקופלות. גוף הארז ורצועות הברזל להמחשה.'),
    label('Menachos 94a–96a · Rambam, Temidin uMusafin 5:8–9', 'מנחות צ״ד ע״א–צ״ו ע״א · רמב״ם, תמידין ומוספין ה׳, ח׳–ט׳'), [-0.55, 0.6, -0.5]));
  {
    const c: Channel = { x: -1.15, y: TABLE_TOP, z: -0.78, length, inner: 1.02, height: 0.3, wall: 0.075, floor: 0.08 };
    channel(cold, cedar, cedar, c);
    for (const side of signs) {
      rod(cold, cedar, [c.x - length / 2, c.y + c.floor + 0.02, c.z + side * (c.inner / 2 - 0.02)],
        [c.x + length / 2, c.y + c.floor + 0.02, c.z + side * (c.inner / 2 - 0.02)], 0.03, 0.03, 8);
    }
    for (const offset of [-0.32, 0, 0.32]) {
      for (const side of signs) {
        const zFace = c.z + side * (c.inner / 2 + c.wall + 0.013);
        plank(cold, iron, [c.x + offset, c.y + (c.floor + c.height) / 2, zFace], [0.1, c.floor + c.height, 0.026], 0.008);
        for (const rivet of [0.08, 0.22]) {
          oval(cold, ironEdge, [c.x + offset, c.y + rivet, zFace + side * 0.013], [0.024, 0.024, 0.013], 8);
        }
      }
    }
    for (const end of signs) {
      plank(cold, iron, [c.x + end * (length / 2 + 0.08), c.y + 0.04, c.z], [0.16, 0.04, 0.2], 0.01);
      ring(cold, ironEdge, [c.x + end * (length / 2 + 0.13), c.y + 0.062, c.z], 0.05, 0.012, 'y', 6, 18);
    }
  }

  // 2. Iron oven mold with raised wall flanges
  const oven = b.part(partInfo('iron_mold',
    label('Iron Oven Mold', 'דפוס ברזל לאפייה'),
    label('Fire-proof frame · 5 × 6 tefachim inner channel', 'מסגרת עמידה באש · חלל פנימי 5 × 6 טפחים'),
    label('In the oven the iron holds the walls upright while the dough sets, so the open box keeps its shape. Flanges and gussets are illustrative.',
      'בתנור הברזל מחזיק את הדפנות זקופות עד שהבצק מתייצב, וכך התיבה הפרוצה שומרת על צורתה. האוגנים והכתפיים להמחשה.'),
    label('Menachos 94a–96a · Rambam, Temidin uMusafin 5:8–9', 'מנחות צ״ד ע״א–צ״ו ע״א · רמב״ם, תמידין ומוספין ה׳, ח׳–ט׳'), [0.55, 0.6, -0.5]));
  {
    const c: Channel = { x: 1.15, y: TABLE_TOP, z: -0.78, length, inner: 1.0, height: 0.32, wall: 0.03, floor: 0.035 };
    channel(oven, iron, iron, c);
    const topY = c.y + c.floor + c.height;
    for (const side of signs) {
      plank(oven, iron, [c.x, topY - 0.015, c.z + side * (c.inner / 2 + c.wall + 0.085)], [length + 0.1, 0.03, 0.17], 0.008);
      plank(oven, ironEdge, [c.x, topY + 0.02, c.z + side * (c.inner / 2 + c.wall + 0.16)], [length + 0.1, 0.05, 0.03], 0.008);
      for (const offset of [-0.36, -0.18, 0, 0.18, 0.36]) {
        plank(oven, ironEdge, [c.x + offset, topY - 0.11, c.z + side * (c.inner / 2 + c.wall + 0.035)], [0.035, 0.18, 0.07], 0.008);
      }
      for (const offset of [-0.42, 0.42]) {
        oval(oven, ironEdge, [c.x + offset, topY + 0.02, c.z + side * (c.inner / 2 + c.wall + 0.16)], [0.03, 0.03, 0.02], 8);
      }
    }
    for (const end of signs) {
      plank(oven, iron, [c.x + end * (length / 2 + 0.08), c.y + 0.03, c.z], [0.16, 0.035, 0.2], 0.008);
      ring(oven, ironEdge, [c.x + end * (length / 2 + 0.13), c.y + 0.05, c.z], 0.05, 0.012, 'y', 6, 18);
    }
  }

  // 3. Gold cooling mold: an airy cradle that holds the baked loaf
  const cool = b.part(partInfo('gold_mold',
    label('Golden Cooling Mold', 'דפוס זהב להנחה'),
    label('Pure gold · slotted 5 × 6 tefachim cradle', 'זהב טהור · עריסה פרוצה 5 × 6 טפחים'),
    label('After baking, the loaf is set in a gold mold so it keeps its shape while it cools. The slotted walls and beaded rim are illustrative.',
      'לאחר האפייה מניחים את הלחם בדפוס זהב כדי שישמור על צורתו עד שיצטנן. הדפנות הפרוצות והשפה המעוטרת להמחשה.'),
    label('Menachos 94a–96a · Rambam, Temidin uMusafin 5:8–9', 'מנחות צ״ד ע״א–צ״ו ע״א · רמב״ם, תמידין ומוספין ה׳, ח׳–ט׳'), [-0.55, 0.5, 0.5], true));
  const goldMold: Channel = { x: -1.15, y: TABLE_TOP + 0.045, z: 0.78, length, inner: 1.04, height: 0.34, wall: 0.035, floor: 0.04 };
  {
    const c = goldMold;
    plank(cool, gold, [c.x, c.y + c.floor / 2, c.z], [length, c.floor, c.inner + 2 * c.wall], 0.012);
    for (const side of signs) {
      const zWall = c.z + side * (c.inner / 2 + c.wall / 2);
      plank(cool, gold, [c.x, c.y + c.floor + 0.02, zWall], [length, 0.04, c.wall], 0.01);
      rod(cool, gold, [c.x - length / 2, c.y + c.floor + c.height, zWall], [c.x + length / 2, c.y + c.floor + c.height, zWall], 0.03, 0.03, 10);
      rod(cool, gold, [c.x - length / 2, c.y + c.floor, zWall], [c.x + length / 2, c.y + c.floor, zWall], 0.024, 0.024, 8);
      for (const i of range(7)) {
        const bx = c.x - length / 2 + 0.06 + (i * (length - 0.12)) / 6;
        plank(cool, gold, [bx, c.y + c.floor + c.height / 2, zWall], [0.04, c.height - 0.02, c.wall], 0.01);
      }
      for (const end of signs) {
        oval(cool, gold, [c.x + end * length / 2, c.y + c.floor + c.height, zWall], [0.038, 0.038, 0.038], 10);
      }
    }
    for (const end of signs) {
      rod(cool, gold, [c.x + end * length / 2, c.y + c.floor, c.z - c.inner / 2 - c.wall], [c.x + end * length / 2, c.y + c.floor, c.z + c.inner / 2 + c.wall], 0.024, 0.024, 8);
      for (const side of signs) {
        oval(cool, gold, [c.x + end * 0.36, TABLE_TOP + 0.022, c.z + side * 0.48], [0.05, 0.03, 0.05], 10);
      }
    }
  }

  // 4. Baked loaf resting in the gold mold (follows active Shittah: rambam_box vs rashi_boat)
  const isBoat = lechemShape === 'rashi_boat';
  const loaf = b.part(partInfo('baked_loaf',
    label(isBoat ? 'Baked Lechem HaPanim Loaf (Sefinah Rokedet)' : 'Baked Lechem HaPanim Loaf (Teivah Perutzah)',
      isBoat ? 'חלת לחם הפנים האפויה (ספינה רוקדת)' : 'חלת לחם הפנים האפויה (תיבה פרוצה)'),
    label('5 × 6 tefachim folded · ends turned up 7 etzbaos', '5 × 6 טפחים מקופל · קרנותיה שבע אצבעות'),
    label(isBoat
      ? 'Currently showing the horned-boat profile (Sefinah Rokedet, R. Yochanan, Menachos 94b). Switch the Shittah setting to compare the open box, or inspect both side by side on the front comparison plinth.'
      : 'Currently showing the open rectangular box profile (Teivah Perutzah, R. Chanina / Rashi / Rambam). Switch the Shittah setting to compare the horned boat, or inspect both side by side on the front comparison plinth.',
      isBoat
        ? 'כעת מוצגת צורת ספינה רוקדת (ר׳ יוחנן, מנחות צ״ד ע״ב). ניתן להחליף את השיטה לצורת תיבה פרוצה, או להשוות בין שתי הצורות זו לצד זו על כן ההשוואה שבחזית.'
        : 'כעת מוצגת צורת תיבה פרוצה (ר׳ חנינא / רש״י / רמב״ם). ניתן להחליף את השיטה לצורת ספינה רוקדת, או להשוות בין שתי הצורות זו לצד זו על כן ההשוואה שבחזית.'),
    label('Menachos 11:4–5 · Menachos 94a–96a · Rambam, Temidin uMusafin 5:8–9', 'מנחות י״א, ד׳–ה׳ · מנחות צ״ד ע״א–צ״ו ע״א · רמב״ם, תמידין ומוספין ה׳, ח׳–ט׳'), [-0.55, 1.05, 0.5]));
  mesh(loaf, crust, loafGeometry([loafW, loafH, loafD], 3.1, isBoat), [goldMold.x, goldMold.y + goldMold.floor + 0.002, goldMold.z]);

  // 4b. Side-by-side loaf profile comparison (Teivah Perutzah vs. Sefinah Rokedet)
  const cmp = b.part(partInfo('loaf_profile_comparison',
    label('Loaf Profile Comparison · Box vs. Horned Boat', 'השוואת צורות הלחם · תיבה פרוצה מול ספינה רוקדת'),
    label('R. Chanina / Rashi / Rambam vs. R. Yochanan', 'ר׳ חנינא, רש״י ורמב״ם מול ר׳ יוחנן'),
    label('Left: Open Rectangular Box (Teivah Perutzah, R. Chanina / Rashi / Rambam) with 5 × 6 tefachim folded footprint (10 × 5 flat) and 7-etzba upright walls. Right: Horned Boat (Sefinah Rokedet, R. Yochanan) tapering upward to peaked corner horns.',
      'משמאל: תיבה פרוצה (ר׳ חנינא, רש״י ורמב״ם) — בסיס מקופל 5 × 6 טפחים (10 × 5 לפני הקיפול) ודפנות זקופות בגובה 7 אצבעות. מימין: ספינה רוקדת (ר׳ יוחנן) — קצוותיה עולים ומתחדדים לקרנות.'),
    label('Menachos 94a–96a · Rambam, Temidin uMusafin 5:8–9', 'מנחות צ״ד ע״א–צ״ו ע״א · רמב״ם, תמידין ומוספין ה׳, ח׳–ט׳'), [0, 0.35, 1.05]));
  {
    const plinthY = 0.14;
    const plinthZ = 2.48;
    plank(cmp, marble, [0, plinthY / 2, plinthZ], [3.55, plinthY, 1.28], 0.025);
    plank(cmp, gold, [0, plinthY + 0.004, plinthZ], [3.38, 0.008, 1.14], 0.003);
    // Left: Open Rectangular Box (Teivah Perutzah, false) — exact 5 × 6 tefachim folded footprint
    mesh(cmp, crust, loafGeometry([loafW, loafH, loafD], 3.1, false), [-0.82, plinthY + 0.01, plinthZ]);
    // Right: Horned Boat (Sefinah Rokedet, true) — exact 5 × 6 tefachim folded footprint
    mesh(cmp, crust, loafGeometry([loafW, loafH, loafD], 5.7, true), [0.82, plinthY + 0.01, plinthZ]);
  }

  // 5. Shtei HaLechem mold: twin bays with horned corners
  const shtei = b.part(partInfo('shtei_mold',
    label('Shtei HaLechem Mold', 'דפוס שתי הלחם'),
    label('7 × 4 tefachim each · horns 4 etzbaos', 'שבעה על ארבעה טפחים לכל חלה · קרנותיה ארבע אצבעות'),
    label('The Shavuos loaves are leavened. This twin mold lets both stand side by side, and the corner horns mark the raised ends. The horned bronze form is illustrative.',
      'שתי החלות חמץ הן. הדפוס הכפול מאפשר להעמידן זו לצד זו, וקרני הפינות מסמנות את הקצוות המורמים. צורת הארד והקרניים להמחשה.'),
    label('Menachos 11:4 · Vayikra 23:17', 'מנחות י״א, ד׳ · ויקרא כ״ג, י״ז'), [0.55, 0.5, 0.55]));
  {
    const [cx, cz, wallH] = [1.15, 0.8, 1 / 6];
    const top = TABLE_TOP + 0.05 + wallH;
    plank(shtei, bronze, [cx, TABLE_TOP + 0.025, cz], [1.27, 0.05, 1.52], 0.012);
    for (const side of signs) {
      plank(shtei, bronze, [cx, TABLE_TOP + 0.05 + wallH / 2, cz + side * 0.71], [1.27, wallH, 0.05], 0.01);
      plank(shtei, bronze, [cx + side * 0.608, TABLE_TOP + 0.05 + wallH / 2, cz], [0.05, wallH, 1.52], 0.01);
    }
    plank(shtei, bronze, [cx, TABLE_TOP + 0.05 + wallH / 2, cz], [1.17, wallH, 0.05], 0.01);
    for (const bay of signs) {
      for (const sx of signs) for (const sz of signs) {
        const base: Vec3 = [cx + sx * 0.608, top, cz + bay * 0.355 + sz * 0.27];
        const tip: Vec3 = [cx + sx * 0.665, top + 0.16, cz + bay * 0.355 + sz * 0.3];
        rod(shtei, bronze, base, tip, 0.035, 0.01, 10);
        oval(shtei, gold, tip, [0.02, 0.02, 0.02], 8);
      }
    }
    for (const end of signs) {
      rod(shtei, bronze, [cx + end * 0.633, TABLE_TOP + 0.13, cz], [cx + end * 0.68, TABLE_TOP + 0.13, cz], 0.02, 0.02, 8);
      ring(shtei, bronze, [cx + end * 0.7, TABLE_TOP + 0.13, cz], 0.06, 0.014, 'x', 6, 20);
    }
  }

  return { radius: 1.55, height: 0.48, camera: [1.0, 2.25, 3.85], target: [0, 0.26, 0.35] };
}

// ---------------------------------------------------------------------------
// 2 · Beis HaAvtinas copper incense mortar
// ---------------------------------------------------------------------------

const TRAY_TOP = 0.1;

/** Exact 11 Ketores Sammanim weights in maneh (Kerisos 6a; Rambam Klei HaMikdash 2:1–9): total = 368 maneh. */
const KETORES_SPICES: readonly { name: string; weight: number; color: number }[] = [
  { name: 'tzori', weight: 70, color: 0xc4862d },         // צרי — golden amber resin
  { name: 'tziporen', weight: 70, color: 0xc9b89e },      // צפורן — pale ivory-brown shell flakes
  { name: 'chelbenah', weight: 70, color: 0x8f8548 },     // חלבנה — olive-ochre gum nodules
  { name: 'levonah', weight: 70, color: 0xece2c8 },       // לבונה — translucent creamy tears
  { name: 'mor', weight: 16, color: 0x7c3e26 },           // מור — reddish-brown resin pearls
  { name: 'ketziah', weight: 16, color: 0x8f5232 },       // קציעה — warm cinnamon-brown quills
  { name: 'shibboles_nerd', weight: 16, color: 0x5c4738 },// שבולת נרד — earthy dark-umber tufts
  { name: 'karkom', weight: 16, color: 0xb83a1d },        // כרכום — deep crimson-gold threads
  { name: 'kosht', weight: 12, color: 0xb89d76 },         // קושט — pale tan sliced root chips
  { name: 'kilufah', weight: 3, color: 0x6e3a25 },        // קלופה — dark russet bark strips
  { name: 'kinamon', weight: 9, color: 0xa6673d },        // קנמון — light golden-brown bark
];
const KETORES_TOTAL_MANEH = KETORES_SPICES.reduce((sum, s) => sum + s.weight, 0);

function buildAvtinas(b: SpecialistBuild): Layout {
  const { lib } = b;
  const marble = lib.avneiShish;
  const silver = lib.silverVessel;
  const copper = b.metal(0xb8683a, 0.34, 0.88);
  const copperDark = b.metal(0x7a4a2e, 0.5, 0.72);
  const amber = b.std({ color: 0xc98a2b, roughness: 0.92, metalness: 0, emissive: 0x2a1604, emissiveIntensity: 0.35 });
  const spiceMat = b.std({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const green = b.std({ color: 0x5c7a3a, roughness: 0.8, metalness: 0 });
  const cord = b.std({ color: 0x8a6a3a, roughness: 0.9, metalness: 0 });

  // Spice tray: marble dish, copper inlay, eleven silver bowls
  const tray = b.part(partInfo('spice_tray',
    label('Eleven-Spice Presentation Tray (368 Maneh)', 'מגש אחד עשר הסממנים (368 מנה)'),
    label(`11 bowls · ${KETORES_TOTAL_MANEH} maneh total (365 + 3)`, `אחת עשרה קערות · סך הכול ${KETORES_TOTAL_MANEH} מנה`),
    label('Tzori 70, Tziporen 70, Chelbenah 70, Levonah 70 (280); Mor 16, Ketziah 16, Shibboles Nerd 16, Karkom 16 (64); Kosht 12, Kilufah 3, Kinamon 9 (24) — totaling 368 maneh (365 solar days + 3 extra maneh for Yom Kippur Chofnayim). Heap heights reflect weight.',
      'צרי 70, צפורן 70, חלבנה 70 ולבונה 70 (280); מור 16, קציעה 16, שיבולת נרד 16 וכרכום 16 (64); קושט 12, קילופה 3 וקנמון 9 (24) — סך הכול 368 מנה (365 לימות החמה ועוד 3 מנה ליום הכיפורים). גובה כל ערמה לפי משקלה.'),
    label('Shemos 30:34–38 · Kerisos 6a · Yoma 38a · Rambam, Klei HaMikdash 2:1–9', 'שמות ל׳, ל״ד–ל״ח · כריתות ו׳ ע״א · יומא ל״ח ע״א · רמב״ם, כלי המקדש ב׳, א׳–ט׳'), [0, -0.2, 0]));
  {
    const dish: Profile = [[0, 0], [2.1, 0], [2.17, 0.03], [2.17, 0.12], [2.1, 0.15], [2.0, 0.15], [1.96, TRAY_TOP], [0, TRAY_TOP]];
    mesh(tray, marble, mapped(new THREE.LatheGeometry(dish.map(([r, y]) => new THREE.Vector2(r, y)), 96), marble, origin));
    ring(tray, copper, [0, TRAY_TOP + 0.003, 0], 1.08, 0.012, 'y', 6, 96);
    ring(tray, copper, [0, TRAY_TOP + 0.003, 0], 1.86, 0.012, 'y', 6, 96);

    const bowlProfile: Profile = [[0, 0], [0.1, 0], [0.12, 0.02], [0.2, 0.06], [0.25, 0.13], [0.255, 0.15], [0.24, 0.15], [0.19, 0.1], [0.08, 0.06], [0, 0.055]];
    const bowlTransforms: THREE.Matrix4[] = [];
    const moundTransforms: THREE.Matrix4[] = [];
    KETORES_SPICES.forEach(({ weight }, index) => {
      const angle = Math.PI / 2 + Math.PI / 11 + (index * tau) / 11;
      const [x, z] = [1.45 * Math.cos(angle), 1.45 * Math.sin(angle)];
      bowlTransforms.push(new THREE.Matrix4().makeTranslation(x, TRAY_TOP, z));
      const height = 0.07 + 0.11 * Math.sqrt(weight / 70);
      moundTransforms.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, TRAY_TOP + 0.06, z), new THREE.Quaternion(), new THREE.Vector3(0.205, height, 0.205)));
    });
    instanced(tray, silver, new THREE.LatheGeometry(bowlProfile.map(([r, y]) => new THREE.Vector2(r, y)), 28), bowlTransforms);
    const mounds = instanced(tray, spiceMat, new THREE.SphereGeometry(1, 16, 8, 0, tau, 0, Math.PI / 2), moundTransforms);
    KETORES_SPICES.forEach(({ color }, index) => mounds.setColorAt(index, new THREE.Color(color)));
    if (mounds.instanceColor) mounds.instanceColor.needsUpdate = true;
  }

  // 4 Supporting Ingredients (Kerisos 6a; Rambam Klei HaMikdash 2:4–5)
  const support = b.part(partInfo('supporting_ingredients',
    label('Four Supporting Ingredients', 'ארבעת חומרי העזר לקטורת'),
    label('Borit 9 kav · Yein Kafrisin 3 se’ah + 3 kav · Salt ¼ kav · Ma’aleh Ashan', 'בורית 9 קבין · יין קפריסין 3 סאין ו־3 קבין · מלח רובע הקב · מעלה עשן'),
    label('1) Borit Karshinah (9 kav, chalk-white pitcher): cleanses/bleaches the Tziporen. 2) Yein Kafrisin (3 se’ah + 3 kav, terracotta amphora): soaks the Tziporen to sharpen its aroma. 3) Melach Sedomis (¼ kav, stone dish of coarse salt). 4) Ma’aleh Ashan (kol shehu, bound herb sprig raising the smoke column straight upward).',
      '1) בורית כרשינה (9 קבין, קנקן לבן): לשפשף בו את הצפורן כדי שתהא נאה. 2) יין קפריסין (3 סאין ו־3 קבין, קנקן חרס): לשרות בו את הצפורן כדי שתהא עזה. 3) מלח סדומית (רובע הקב, קערת אבן עם גבישי מלח גס). 4) מעלה עשן (כל שהוא, אגודת עשב המעלה את העשן כמקל).'),
    label('Kerisos 6a · Rambam, Klei HaMikdash 2:4–5', 'כריתות ו׳ ע״א · רמב״ם, כלי המקדש ב׳, ד׳–ה׳'), [0, 0.25, 0.72]));
  {
    const shelfY = 0.08;
    const shelfZ = 2.24;
    const lyePitcher = b.std({ color: 0xe6e2d8, roughness: 0.82, metalness: 0 });
    const terracotta = b.std({ color: 0xa85d3c, roughness: 0.84, metalness: 0 });
    const dishStone = b.std({ color: 0xbcb6aa, roughness: 0.88, metalness: 0 });
    const saltCrystal = b.std({ color: 0xf2f0ea, roughness: 0.35, metalness: 0.04 });

    // Low crescent/rectangular marble presentation ledge at front of main tray
    plank(support, marble, [0, shelfY / 2, shelfZ], [2.42, shelfY, 0.68], 0.02);

    // 1. Borit Karshinah (pale chalk-white ceramic pitcher, ~0.29 amos Ø × 0.54 amos H)
    const boritProfile: Profile = [
      [0, 0], [0.1, 0], [0.145, 0.14], [0.14, 0.28], [0.095, 0.38], [0.072, 0.45], [0.095, 0.52], [0.08, 0.54], [0.064, 0.46], [0, 0.04],
    ];
    turned(support, lyePitcher, [-0.84, shelfY, shelfZ], boritProfile, 32);
    tube(support, lyePitcher, [[-0.76, shelfY + 0.46, shelfZ], [-0.63, shelfY + 0.4, shelfZ], [-0.65, shelfY + 0.22, shelfZ], [-0.7, shelfY + 0.18, shelfZ]], 0.018, 12);

    // 2. Yein Kafrisin (twin-handled terracotta amphora, ~0.38 amos Ø × 0.79 amos H)
    const wineProfile: Profile = [
      [0, 0], [0.09, 0], [0.12, 0.05], [0.19, 0.24], [0.19, 0.44], [0.115, 0.58], [0.075, 0.67], [0.105, 0.77], [0.09, 0.79], [0.065, 0.67], [0, 0.06],
    ];
    const ax = -0.28;
    turned(support, terracotta, [ax, shelfY, shelfZ], wineProfile, 36);
    for (const side of signs) {
      tube(support, terracotta, [[ax + side * 0.08, shelfY + 0.7, shelfZ], [ax + side * 0.21, shelfY + 0.62, shelfZ], [ax + side * 0.21, shelfY + 0.45, shelfZ], [ax + side * 0.17, shelfY + 0.4, shelfZ]], 0.02, 12);
    }

    // 3. Melach Sedomis (shallow stone dish heaped with coarse white salt crystals)
    const sx = 0.3;
    const saltDish: Profile = [
      [0, 0], [0.12, 0], [0.18, 0.04], [0.22, 0.095], [0.2, 0.1], [0.16, 0.055], [0, 0.035],
    ];
    turned(support, dishStone, [sx, shelfY, shelfZ], saltDish, 28);
    const saltHeap = new THREE.SphereGeometry(0.155, 16, 10, 0, tau, 0, Math.PI / 2).scale(1, 0.48, 1);
    roughen(saltHeap, 0.012, 55, 9.1);
    mesh(support, saltCrystal, saltHeap, [sx, shelfY + 0.04, shelfZ]);

    // 4. Ma'aleh Ashan: tied botanical sprig resting on the right side of the supporting ledge
    const sprigX = 0.84;
    const sprigY = shelfY + 0.022;
    for (const [index, dz] of [-0.03, -0.01, 0.01, 0.03].entries()) {
      tube(support, green, [[sprigX - 0.26, sprigY, shelfZ + dz], [sprigX - 0.08, sprigY + 0.018 * index, shelfZ + dz * 1.8],
        [sprigX + 0.1, sprigY + 0.01, shelfZ + dz], [sprigX + 0.27, sprigY + 0.022, shelfZ + dz * 2]], 0.011, 10);
    }
    for (const i of range(10)) {
      const t = (i - 4.5) / 4.5;
      oval(support, green, [sprigX + t * 0.24, sprigY + 0.03, shelfZ + (i % 2 ? 0.045 : -0.045)], [0.05, 0.011, 0.024], 8).rotation.y = (i % 2 ? 0.5 : -0.5);
    }
    ring(support, cord, [sprigX, sprigY + 0.012, shelfZ], 0.034, 0.008, 'x', 6, 14);
  }

  // Mortar
  const mortar = b.part(partInfo('machtesh',
    label('Cast-Copper Machtesh Mortar', 'מכתשת נחושת יצוקה'),
    label('Flared bell body · heavy rim · solid foot', 'גוף פעמון מתרחב · שפה כבדה · בסיס מלא'),
    label('The mortar is cast thick so the spices can be ground fine. Its form, handles and casting rings are illustrative; no source gives its size.',
      'המכתשת יצוקה עבה כדי לשחוק בה את הסממנים דק. צורתה, אוזניה וטבעות היציקה להמחשה; אין במקורות מידות לכלי.'),
    label('Middos 1:1 · Arachin 10b · Yoma 38a · Rambam, Klei HaMikdash 2:1–9', 'מידות א׳, א׳ · ערכין י׳ ע״ב · יומא ל״ח ע״א · רמב״ם, כלי המקדש ב׳, א׳–ט׳'), [0, 0.2, 0], true));
  const base = at(mortar, [0, TRAY_TOP, 0]);
  {
    const body: Profile = [
      [0, 0], [0.34, 0], [0.36, 0.03], [0.3, 0.1], [0.25, 0.18], [0.22, 0.24], [0.3, 0.33], [0.42, 0.5], [0.52, 0.7], [0.58, 0.88],
      [0.66, 0.93], [0.68, 0.99], [0.62, 1.03], [0.54, 1.02],
      [0.5, 0.92], [0.42, 0.7], [0.32, 0.5], [0.2, 0.38], [0, 0.34],
    ];
    turned(base, copper, origin, body, 80);
    for (const [r, y, w] of [[0.36, 0.03, 0.026], [0.25, 0.18, 0.022], [0.3, 0.33, 0.02], [0.42, 0.5, 0.022], [0.58, 0.88, 0.028], [0.68, 0.99, 0.03]] as const) {
      ring(base, copperDark, [0, y, 0], r, w, 'y', 8, 80);
    }
    for (const index of range(4)) {
      const ear = at(base, origin);
      ear.rotation.y = (index * Math.PI) / 2 + Math.PI / 4;
      tube(ear, copper, [[0.57, 0.86, 0], [0.74, 0.9, 0], [0.82, 0.78, 0], [0.62, 0.64, 0]], 0.04, 14);
      oval(ear, copperDark, [0.58, 0.86, 0], [0.07, 0.07, 0.07], 10);
      oval(ear, copperDark, [0.6, 0.64, 0], [0.065, 0.065, 0.065], 10);
    }
  }

  // Pestle (Ali)
  const pestle = b.part(partInfo('pestle',
    label('Heavy Copper Pestle (Ali)', 'עלי נחושת כבד'),
    label('Turned shaft · bulb head', 'ציר מחרוט · ראש מנופח'),
    label('The Ali grinds the spices against the walls of the mortar. It rests in the powder so the grinding position can be seen.',
      'העלי שוחק את הסממנים כנגד דפנות המכתשת. כאן הוא נח בתוך האבקה כדי להראות את תנוחת השחיקה.'),
    label('Yoma 38a · Kerisos 6a–b', 'יומא ל״ח ע״א · כריתות ו׳ ע״א–ע״ב'), [-0.4, 1.1, 0.25]));
  {
    const shaft: Profile = [
      [0, 0], [0.1, 0], [0.17, 0.05], [0.19, 0.14], [0.15, 0.24], [0.075, 0.34], [0.06, 0.5], [0.075, 0.7],
      [0.06, 0.95], [0.07, 1.15], [0.1, 1.25], [0.115, 1.32], [0.07, 1.38], [0, 1.4],
    ];
    const lean = at(pestle, [-0.12, TRAY_TOP + 0.6, 0]);
    lean.rotation.z = 0.32;
    turned(lean, copper, origin, shaft, 40);
    ring(lean, copperDark, [0, 0.95, 0], 0.062, 0.014, 'y', 6, 24);
    ring(lean, copperDark, [0, 0.7, 0], 0.077, 0.014, 'y', 6, 24);
  }

  // Ground Ketores filling the bell
  const powder = b.part(partInfo('ketores_powder',
    label('Finely Ground Ketores Powder Core', 'אבקת הקטורת הדקה'),
    label('Eleven spices ground fine', 'אחד עשר סממנים שחוקים דק'),
    label('The Torah says “grind it fine” (Shemos 30:36). The heap stands for the whole blend ground together; its amber colour and grain are illustrative.',
      'נאמר ״ושחקת ממנה הדק״ (שמות ל׳, ל״ו). הערמה מראה את כל התערובת השחוקה יחד; גוון הענבר והגרגר להמחשה.'),
    label('Shemos 30:34–36 · Kerisos 6b', 'שמות ל׳, ל״ד–ל״ו · כריתות ו׳ ע״ב'), [0, 0.8, 0]));
  {
    const fill: Profile = [
      [0, 0.352], [0.15, 0.362], [0.24, 0.43], [0.3, 0.495], [0.4, 0.69], [0.43, 0.76],
      [0.4, 0.8], [0.3, 0.86], [0.18, 0.9], [0.08, 0.92], [0, 0.925],
    ];
    const geometry = new THREE.LatheGeometry(fill.map(([r, y]) => new THREE.Vector2(r, y)), 36);
    roughen(geometry, 0.012, 70, 5.3);
    mesh(at(powder, [0, TRAY_TOP, 0]), amber, geometry);
  }

  return { radius: 1.56, height: 0.98, camera: [1.0, 1.85, 3.65], target: [0, 0.35, 0.25] };
}

// ---------------------------------------------------------------------------
// 3 · Machavat and Marcheshet pans on a stone hearth
// ---------------------------------------------------------------------------

const HEARTH_TOP = 0.3;
const PAN_BASE = 0.42;
const PAN_X = 1.2;

/** Evenly spaced points from `from` to `to` at height `y`. */
function sweep(from: number, to: number, y: number, steps: number): [number, number][] {
  return range(steps + 1).map((i) => [from + ((to - from) * i) / steps, y] as [number, number]);
}

function buildChavitin(b: SpecialistBuild): Layout {
  const { lib } = b;
  const limestone = lib.jerusalemLimestone;
  const bronze = lib.corinthianBronze;
  const copper = b.metal(0xa65e36, 0.4, 0.84);
  const iron = b.metal(0x2c2d31, 0.6, 0.8);
  const ash = b.std({ color: 0x26211d, roughness: 1, metalness: 0 });
  const ember = b.std({ color: 0x1c0e08, roughness: 0.9, metalness: 0, emissive: 0xff5a1a, emissiveIntensity: 1.1 });
  const oil = b.std({ color: 0x9d8d14, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.8, depthWrite: false, emissive: 0x2a2606, emissiveIntensity: 0.4 });
  const crust = b.crust();

  // Stone hearth with two ember pits and iron trivets
  const hearth = b.part(partInfo('hearth_plinth',
    label('Stone Hearth Plinth', 'אח אבן'),
    label('Two ember beds · iron trivets', 'שני מצעי גחלים · כנים מברזל'),
    label('A low limestone hearth with a glowing ember bed under each vessel. It is a display aid; the sources do not describe it.',
      'אח אבן גיר נמוכה ובה מצע גחלים בוערות מתחת לכל כלי. עזר תצוגה; המקורות אינם מתארים אותו.'),
    displayAid, [0, -0.2, 0]));
  {
    const outline = new THREE.Shape([
      new THREE.Vector2(-2.32, -1.16), new THREE.Vector2(2.32, -1.16), new THREE.Vector2(2.32, 1.16), new THREE.Vector2(-2.32, 1.16),
    ]);
    for (const sx of signs) {
      const hole = new THREE.Path();
      hole.absarc(sx * PAN_X, 0, 0.8, 0, tau, true);
      outline.holes.push(hole);
    }
    const slab = new THREE.ExtrudeGeometry(outline, { depth: HEARTH_TOP, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2);
    mesh(hearth, limestone, mapped(slab, limestone, origin));

    const embers: THREE.Matrix4[] = [];
    let seed = 1;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const sx of signs) {
      mesh(hearth, ash, new THREE.CylinderGeometry(0.8, 0.8, 0.07, 48), [sx * PAN_X, 0.035, 0]);
      for (const _ of range(26)) {
        const angle = random() * tau;
        const radius = 0.66 * Math.sqrt(random());
        const size = 0.05 + 0.05 * random();
        embers.push(new THREE.Matrix4().compose(
          new THREE.Vector3(sx * PAN_X + radius * Math.cos(angle), 0.085 + 0.02 * random(), radius * Math.sin(angle)),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * tau, random() * tau, random() * tau)),
          new THREE.Vector3(size * 1.3, size * 0.8, size)));
      }
      for (const index of range(3)) {
        const angle = Math.PI / 2 + (index * tau) / 3;
        const [lx, lz] = [sx * PAN_X + 0.72 * Math.cos(angle), 0.72 * Math.sin(angle)];
        rod(hearth, iron, [lx, 0.07, lz], [lx, PAN_BASE - 0.035, lz], 0.03, 0.03, 8);
      }
      ring(hearth, iron, [sx * PAN_X, PAN_BASE - 0.035, 0], 0.72, 0.035, 'y', 8, 48);
    }
    instanced(hearth, ember, new THREE.IcosahedronGeometry(1, 0), embers);
  }

  // Machavat
  const machavat = b.part(partInfo('machavat',
    label('Flat Machavat Griddle', 'מחבת שטוחה'),
    label('Wide · low rim', 'רחבה · שפה נמוכה'),
    label('The Mishnah teaches that the Machavat is flat and its offering firm. The hammered copper alloy, rim and size are illustrative.',
      'המשנה מלמדת שהמחבת שטוחה ומעשיה קשה. סגסוגת הנחושת, סימני הפטיש, השפה והגודל להמחשה.'),
    label('Vayikra 2:5 · Menachos 5:8', 'ויקרא ב׳, ה׳ · מנחות ה׳, ח׳'), [-0.6, 0.5, 0]));
  {
    const pan: Profile = [
      ...sweep(0, 0.9, 0, 9), [0.97, 0.014], [1.05, 0.07], [1.1, 0.15], [1.12, 0.172], [1.1, 0.185],
      [1.075, 0.172], [1.03, 0.084], [0.96, 0.046], ...sweep(0.93, 0, 0.034, 9),
    ];
    const geometry = new THREE.LatheGeometry(pan.map(([r, y]) => new THREE.Vector2(r, y)), 128);
    roughen(geometry, 0.007, 48, 2.2);
    const group = at(machavat, [-PAN_X, PAN_BASE, 0]);
    mesh(group, bronze, geometry);
    ring(group, copper, [0, 0.178, 0], 1.1, 0.02, 'y', 8, 96);
  }

  // Chavitin cakes
  const cakes = b.part(partInfo('chavitin_cakes',
    label('Crisp Chavitin Cakes', 'חלות החביתין הפריכות'),
    label('Six cakes in the pan', 'שש חלות במחבת'),
    label('The Kohen Gadol brings a tenth of an ephah each day, half in the morning and half in the evening, six cakes each time. The cakes are folded and crisp; their shape is illustrative.',
      'הכהן הגדול מקריב עשירית האיפה בכל יום, מחציתה בבוקר ומחציתה בערב — שש חלות בכל פעם. החלות מקופלות ופריכות; צורתן להמחשה.'),
    label('Vayikra 6:12–14 · Menachos 11:3', 'ויקרא ו׳, י״ב–י״ד · מנחות י״א, ג׳'), [-0.6, 1.0, 0.2]));
  for (const index of range(6)) {
    const angle = (index * tau) / 6;
    const cake = at(cakes, [-PAN_X + 0.6 * Math.cos(angle), PAN_BASE + 0.034, 0.6 * Math.sin(angle)]);
    cake.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    mesh(cake, crust, halfCakeGeometry(0.27, 0.045, 1.3 + index * 2.1), [0, 0, 0.0]);
  }

  // Marcheshet cauldron
  const cauldron = b.part(partInfo('marcheshet',
    label('Deep Marcheshet Cauldron', 'מרחשת עמוקה'),
    label('Tall walls · deep belly', 'דפנות גבוהות · בטן עמוקה'),
    label('The Marcheshet is deep and its offering soft. The X-Ray view shows the oil level inside. Walls, legs and handles are illustrative.',
      'המרחשת עמוקה ומעשיה רפה. במבט שקוף נראה מפלס השמן שבפנים. הדפנות, הכן והאוזניים להמחשה.'),
    label('Vayikra 2:7 · Menachos 5:8', 'ויקרא ב׳, ז׳ · מנחות ה׳, ח׳'), [0.6, 0.45, 0], true));
  {
    const body: Profile = [
      [0, 0], [0.5, 0], [0.74, 0], [0.79, 0.045], [0.835, 0.2], [0.845, 0.4], [0.82, 0.6], [0.77, 0.8], [0.745, 0.92], [0.79, 0.985], [0.8, 1.0],
      [0.765, 1.012], [0.735, 0.985], [0.715, 0.92], [0.74, 0.8], [0.785, 0.6], [0.81, 0.4], [0.8, 0.2], [0.755, 0.05], [0.5, 0.04], [0, 0.04],
    ];
    const geometry = new THREE.LatheGeometry(body.map(([r, y]) => new THREE.Vector2(r, y)), 112);
    roughen(geometry, 0.005, 46, 4.6);
    const group = at(cauldron, [PAN_X, PAN_BASE, 0]);
    mesh(group, copper, geometry);
    for (const [r, y, w] of [[0.8, 1.0, 0.02], [0.845, 0.4, 0.022], [0.77, 0.8, 0.02]] as const) {
      ring(group, iron, [0, y, 0], r, w, 'y', 8, 96);
    }
    for (const side of signs) {
      ring(group, iron, [side * 0.9, 0.78, 0], 0.09, 0.022, 'z', 8, 24);
      oval(group, iron, [side * 0.78, 0.78, 0], [0.05, 0.05, 0.05], 10);
    }
  }

  // Oil and soft Marcheshet cakes
  const OIL_Y = 0.74;
  const soft = b.part(partInfo('oil_cakes',
    label('Olive Oil Reservoir & Soft Marcheshet Cakes', 'מאגר שמן הזית וחלות המרחשת הרכות'),
    label('Oil fills about three quarters of the depth', 'השמן ממלא כשלושה רבעים מעומק הכלי'),
    label('The Marcheshet offering is fine flour made with oil (Vayikra 2:7). The oil level and the number of cakes are illustrative.',
      'מנחת המרחשת סלת בשמן נעשית (ויקרא ב׳, ז׳). מפלס השמן ומספר החלות להמחשה.'),
    label('Vayikra 2:7 · Menachos 5:8', 'ויקרא ב׳, ז׳ · מנחות ה׳, ח׳'), [0.6, 1.0, 0.2]));
  {
    const bath: Profile = [
      [0, 0.043], [0.5, 0.043], [0.745, 0.056], [0.79, 0.2], [0.8, 0.4], [0.775, 0.6], [0.7475, OIL_Y], [0.5, OIL_Y], [0, OIL_Y],
    ];
    const group = at(soft, [PAN_X, PAN_BASE, 0]);
    const reservoir = mesh(group, oil, new THREE.LatheGeometry(bath.map(([r, y]) => new THREE.Vector2(r, y)), 96));
    reservoir.renderOrder = 2;
    reservoir.castShadow = false;
    for (const index of range(4)) {
      const angle = Math.PI / 4 + (index * tau) / 4;
      const pillow = new THREE.SphereGeometry(1, 22, 12).scale(0.27, 0.1, 0.25);
      roughen(pillow, 0.01, 40, 2 + index * 1.7);
      crustTint(pillow, 2 + index * 1.7, 0.1);
      mesh(group, crust, pillow, [0.33 * Math.cos(angle), OIL_Y - 0.015, 0.33 * Math.sin(angle)]);
    }
  }

  return { radius: 1.42, height: 0.7, camera: [0.9, 1.55, 3.5], target: [0, 0.33, 0] };
}
