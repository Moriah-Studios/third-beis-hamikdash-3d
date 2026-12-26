import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, COLORS, ETZBA, TEFACH, type Vec3 } from '../data/dimensions';
import { createAltarFireSystem, createPropheticWaterMaterial, seededRandom, type AnimatedEffect } from '../materials/shaders';
import type { MaterialLibrary } from '../materials/textures';
import type { BilingualText, InspectableKliMeta, KliPartInfo } from './keilimInspector';
import { at, box, frame, mapped, mesh, oval, ring, rod, tube, turned } from './sacredVessels';

export const EXTRA_ARCH_KEILIM_IDS = [
  'solomon_mechonah', 'mishkan_bronze_altar', 'yachin_boaz', 'nisuch_sefalim', 'double_paroches',
] as const;

export type ExtraArchKliId = typeof EXTRA_ARCH_KEILIM_IDS[number];

type ExtraArchKliMeta = Omit<InspectableKliMeta, 'id'> & {
  readonly id: ExtraArchKliId;
  readonly category: 'solomon' | 'altars' | 'sanctuary';
};

const label = (en: string, he: string): BilingualText => ({ en, he });
const mechonahText = label('I Melachim 7:27–39', 'מלכים א׳ ז׳, כ״ז–ל״ט');
const altarText = label('Shemos 27:1–8 · Zevachim 59b–60a', 'שמות כ״ז, א׳–ח׳ · זבחים נ״ט ע״ב–ס׳ ע״א');
const pillarText = label('I Melachim 7:15–22, 41–42 · Yirmiyahu 52:21–23', 'מלכים א׳ ז׳, ט״ו–כ״ב ומ״א–מ״ב · ירמיהו נ״ב, כ״א–כ״ג');
const bowlsText = label('Sukkah 4:9 · Middos 3:2–3', 'סוכה ד׳, ט׳ · מידות ג׳, ב׳–ג׳');
const curtainsText = label('Shemos 26:31–33 · Yoma 5:1 · Shekalim 8:5', 'שמות כ״ו, ל״א–ל״ג · יומא ה׳, א׳ · שקלים ח׳, ה׳');

export const EXTRA_ARCH_KEILIM_META: Record<ExtraArchKliId, ExtraArchKliMeta> = {
  solomon_mechonah: {
    id: 'solomon_mechonah', sourceId: 'rishon_ten_mechonot', category: 'solomon',
    title: label('Solomon’s Wheeled Bronze Mechonah & Laver', 'מכונה וכיור של שלמה'),
    shortTitle: label('Wheeled Mechonah', 'המכונה והכיור'),
    subtitle: label('First Temple · one of ten matching stands', 'בית ראשון · אחת מעשר מכונות זהות'),
    measure: label('Stand 4 × 4 × 3 amos · laver 40 bath', 'המכונה ארבע על ארבע ברום שלוש אמות · הכיור ארבעים בת'),
    summary: label('A cast-bronze stand on chariot wheels carries a removable laver. Lions, oxen, Cheruvim and garlands decorate the framed panels.', 'מכונת נחושת יצוקה על אופני מרכבה נושאת כיור. אריות, בקר, כרובים ולויות מעטרים את המסגרות.'),
    citation: mechonahText,
  },
  mishkan_bronze_altar: {
    id: 'mishkan_bronze_altar', sourceId: 'mishkan_bronze_altar', category: 'altars',
    title: label('Mizbeach HaNechoshes · Portable Mishkan Altar', 'מזבח הנחושת של המשכן'),
    shortTitle: label('Mishkan Altar', 'מזבח המשכן'),
    subtitle: label('Copper-clad acacia · earth-filled hearth', 'עצי שיטים מצופים נחושת · מילוי אדמה'),
    measure: label('5 × 5 amos · 3 amos to the hearth rim in this exhibit (10-amah R’ Yose/Rashi reading in Shittos)', 'חמש על חמש אמות · שלוש אמות עד שפת המערכה בתצוגה (שיטת רבי יוסי ורש״י של 10 אמות בשיטות)'),
    summary: label('The Torah gives the altar’s dimensions as five by five by three amos (shown here at 3 amos height; Shittos also offers Rabbi Yose and Rashi’s 10-amah reading, Zevachim 59b–60a). The exhibit shows the packed earth fill described by Rashbam while keeping the copper-plated frame, integral horns (mimenu tihyena karnosav, Shemos 27:2), and Michbar grating united in Exploded View as the hollow bottomless shell lifts cleanly off the earth mound; use Cutaway or X-Ray to inspect the acacia walls.', 'בתורה נמסרו חמש אמות לאורך ולרוחב ושלוש אמות לגובה (כאן מוצג גובה שלוש אמות; בשיטות ניתן לבחור גם בשיטת רבי יוסי ורש״י של עשר אמות, זבחים נ״ט ע״ב–ס׳ ע״א). התצוגה מראה את מילוי העפר לפי הרשב״ם, ומשאירה את הציפוי, הקרנות ״ממנו תהיין קרנתיו״ (שמות כ״ז, ב׳) והמכבר מאוחדים בתצוגה המפורקת כשהמעטפת החלולה מתרוממת נקייה מעל מילוי העפר; להצצה בלוחות עצי השיטים השתמשו בחתך או בשקיפות.'),
    citation: altarText,
  },
  yachin_boaz: {
    id: 'yachin_boaz', sourceId: 'yachin_boaz', category: 'solomon',
    title: label('Yachin & Boaz · Hollow Cast-Bronze Pillars', 'יכין ובועז · עמודי נחושת נבובים'),
    shortTitle: label('Yachin & Boaz', 'יכין ובועז'),
    subtitle: label('First Temple · bronze lattice, chains and lilies', 'בית ראשון · שבכות, גדילים ושושנים מנחושת'),
    measure: label('18-amah shafts · 12 amos around · 5-amah capitals', 'עמודים בגובה שמונה עשרה אמות · היקף שתים עשרה · כותרות חמש'),
    summary: label('Yachin stands to the south and Boaz to the north. The model preserves the four-fingerbreadth casting gauge at studio scale.', 'יכין בדרום ובועז בצפון. עובי היציקה נשמר ביחס של ארבע אצבעות לדגם המוקטן.'),
    citation: pillarText,
  },
  nisuch_sefalim: {
    id: 'nisuch_sefalim', sourceId: 'shitin', category: 'altars',
    title: label('Libation Sefalim & Shitin Drain Assembly', 'ספלי הניסוך והשיתין'),
    shortTitle: label('Sefalim & Shitin', 'הספלים והשיתין'),
    subtitle: label('Southwest altar corner · water and wine', 'קרן דרומית מערבית · מים ויין'),
    measure: label('Two bores · 1 × 1 amah marble hatch', 'שני נקבים · טבלת שיש אמה על אמה'),
    summary: label('This section follows the libations from the silver bowls to the Shitin and shows the marble access tablet. The chamber profile and displayed depth are illustrative.', 'החתך עוקב אחר הנסכים מספלי הכסף אל השיתין ומראה את טבלת הכניסה. צורת החלל ועומקו בתצוגה להמחשה.'),
    citation: bowlsText,
  },
  double_paroches: {
    id: 'double_paroches', sourceId: 'paroches', category: 'sanctuary',
    title: label('Double Paroches & Amah Traksin', 'הפרוכת הכפולה ואמה טרקסין'),
    shortTitle: label('Double Paroches', 'שתי הפרוכות'),
    subtitle: label('Second Temple · Yom Kippur passage to the Devir', 'בית שני · דרך הכניסה לדביר ביום הכיפורים'),
    measure: label('40 × 20 amos each · 1 tefach thick · 1 amah clear', 'ארבעים על עשרים אמות כל אחת · עובי טפח · רווח אמה'),
    summary: label('The eastern curtain opens at the south end. The Kohen Gadol crosses between the curtains to the northern opening of the western curtain.', 'הפרוכת המזרחית פרופה בדרום. הכהן הגדול עובר בין הפרוכות עד הפתח הצפוני של הפרוכת המערבית.'),
    citation: curtainsText,
  },
};

type RegisterPart = (info: KliPartInfo, object: THREE.Object3D) => void;
type AddEffect = (effect: AnimatedEffect) => void;
type Profile = readonly (readonly [radius: number, height: number])[];
type ExtraArchVessel = {
  root: THREE.Group;
  radius: number;
  height: number;
  defaultCamera: Vec3;
  defaultTarget: Vec3;
  disposeExtras?: () => void;
};
type Builder = (studio: ArchitectureBuild) => void;

const signs = [-1, 1] as const;
const tau = 2 * Math.PI;
const origin: Vec3 = [0, 0, 0];
const range = (count: number) => Array.from({ length: count }, (_, index) => index);

function finish(parameters: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ ...parameters, side: THREE.FrontSide });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  return material;
}

function part(
  id: string, name: BilingualText, measure: BilingualText, detail: BilingualText,
  citation: BilingualText, explodeOffset: Vec3, xrayShell = false, focusOffset?: Vec3,
): KliPartInfo {
  return { id, name, measure, detail, citation, explodeOffset, xrayShell, focusOffset };
}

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

function instances(
  group: THREE.Group, material: THREE.Material, geometry: THREE.BufferGeometry, transforms: THREE.Matrix4[],
): void {
  const batch = new THREE.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((transform, index) => batch.setMatrixAt(index, transform));
  batch.instanceMatrix.needsUpdate = true;
  batch.computeBoundingBox();
  batch.computeBoundingSphere();
  group.add(batch);
}

class ArchitectureBuild {
  readonly root = new THREE.Group();
  readonly sourceMaterials: THREE.Material[] = [];
  readonly staging: { info: KliPartInfo; shape: THREE.Group; effects: AnimatedEffect[] }[] = [];

  constructor(readonly materials: MaterialLibrary) {}

  metal(color: number, roughness: number, metalness = 0.76): THREE.MeshStandardMaterial {
    const material = finish({ color, roughness, metalness });
    this.sourceMaterials.push(material);
    return material;
  }

  copy(source: THREE.MeshStandardMaterial, name: string, color?: THREE.ColorRepresentation): THREE.MeshStandardMaterial {
    const material = source.clone();
    material.name = name;
    material.side = THREE.FrontSide;
    material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    material.onBeforeCompile = source.onBeforeCompile;
    material.customProgramCacheKey = source.customProgramCacheKey;
    if (color !== undefined) material.color.set(color);
    this.sourceMaterials.push(material);
    return material;
  }

  part(info: KliPartInfo): THREE.Group {
    const shape = new THREE.Group();
    this.staging.push({ info, shape, effects: [] });
    return shape;
  }

  effect(shape: THREE.Group, effect: AnimatedEffect): void {
    this.staging.find((entry) => entry.shape === shape)!.effects.push(effect);
  }

  register(scale: number, registerPart: RegisterPart, addEffect: AddEffect): void {
    for (const { info, shape, effects } of this.staging) {
      batched(shape);
      shape.scale.setScalar(scale);
      const group = at(this.root, origin, `kli-part-${info.id}`);
      group.add(shape);
      for (const effect of effects) {
        shape.add(effect.object);
        addEffect(effect);
      }
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.castShadow = false;
      });
      registerPart(info, group);
    }
  }
}

function annulus(radius: number, inner: number, bottom: number, top: number, segments = 64, uvTile = 0): THREE.BufferGeometry {
  // Travel up the exterior and down the bore so both faces render with FrontSide.
  const profile: readonly (readonly [number, number])[] = [[radius, bottom], [radius, top], [inner, top], [inner, bottom], [radius, bottom]];
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  if (uvTile > 0) {
    // Replace LatheGeometry's uniform 0..0.25 V stretch with isotropic world-proportional UVs per wall.
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const stride = profile.length;
    for (let s = 0; s <= segments; s++) {
      const frac = s / segments;
      for (let i = 0; i < stride; i++) {
        const idx = s * stride + i;
        const r = Math.hypot(pos.getX(idx), pos.getZ(idx));
        const y = pos.getY(idx);
        const u = frac * ((tau * r) / uvTile);
        const v = (i === 1 || i === 2) ? (y - bottom) / uvTile : (i === 0 || i === 3 || i === 4) ? 0 : (y - bottom) / uvTile;
        uv.setXY(idx, u, v);
      }
    }
    uv.needsUpdate = true;
  }
  return geo;
}

function lathedVolume(profile: Profile): number {
  let volume = 0;
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    volume += Math.PI * (y1 - y0) * (r0 * r0 + r0 * r1 + r1 * r1) / 3;
  }
  return volume;
}

function shellSlab(
  parent: THREE.Group, material: THREE.Material, center: Vec3, width: number, depth: number, height: number,
  bores: readonly (readonly [number, number, number])[],
): void {
  const shape = new THREE.Shape([
    new THREE.Vector2(-width / 2, -depth / 2), new THREE.Vector2(width / 2, -depth / 2),
    new THREE.Vector2(width / 2, depth / 2), new THREE.Vector2(-width / 2, depth / 2),
  ]);
  for (const [x, z, radius] of bores) {
    const hole = new THREE.Path();
    hole.absarc(x - center[0], center[2] - z, radius, 0, tau, true);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 16 })
    .rotateX(-Math.PI / 2);
  mesh(parent, material, mapped(geometry, material, center), center);
}

function palmette(parent: THREE.Group, metal: THREE.Material, x: number, y: number, z: number, scale: number): void {
  for (const index of [-2, -1, 0, 1, 2]) {
    const tip = Math.abs(index) * 0.065;
    oval(parent, metal, [x + index * scale * 0.08, y + (0.18 - tip) * scale, z],
      [0.045 * scale, (0.18 - tip * 0.45) * scale, 0.034 * scale], 8).rotation.z = -index * 0.42;
  }
  oval(parent, metal, [x, y + 0.032 * scale, z], [0.08 * scale, 0.045 * scale, 0.038 * scale], 8);
}

function standRelief(panel: THREE.Group, metal: THREE.Material): void {
  const z = 1.925;
  for (const [x, facing] of [[-1.02, -1], [1.02, 1]]) {
    const lion = facing < 0;
    oval(panel, metal, [x, 2.01, z], [0.3, lion ? 0.115 : 0.15, 0.052], 14);
    oval(panel, metal, [x + facing * 0.26, 2.068, z], [0.12, 0.15, 0.058], 12);
    oval(panel, metal, [x + facing * 0.36, 2.075, z], [0.112, 0.071, 0.047], 10);
    for (const leg of [-0.23, -0.12, 0.14, 0.23]) {
      tube(panel, metal, [[x + leg, 2, z], [x + leg - facing * 0.045, 1.83, z], [x + leg, 1.75, z]], 0.041, 6);
    }
    tube(panel, metal, [[x - facing * 0.23, 2.06, z], [x - facing * 0.44, 2.2, z], [x - facing * 0.44, 2.32, z]], 0.029, 8);
    if (lion) {
      for (const angle of range(11).map((i) => i * tau / 11)) {
        oval(panel, metal, [x + facing * 0.25 + 0.13 * Math.cos(angle), 2.077 + 0.145 * Math.sin(angle), z + 0.02],
          [0.042, 0.057, 0.043], 8).rotation.z = angle + Math.PI / 2;
      }
    } else {
      for (const offset of [0, 0.095]) {
        tube(panel, metal, [[x + 0.28 + offset, 2.15, z], [x + 0.25 + offset, 2.27, z], [x + 0.31 + offset, 2.34, z]], 0.024, 6);
      }
    }
  }
  oval(panel, metal, [0, 2.16, z], [0.078, 0.092, 0.053], 10);
  oval(panel, metal, [0, 1.94, z], [0.096, 0.18, 0.05], 10);
  for (const side of signs) {
    for (const row of range(5)) {
      tube(panel, metal, [[side * 0.052, 2.025 - row * 0.042, z], [side * 0.21, 2.16 - row * 0.071, z],
        [side * (0.28 + row * 0.036), 2.37 - row * 0.097, z]], 0.028, 7);
    }
  }
  for (const x of [-1.05, 0, 1.05]) {
    tube(panel, metal, [[x - 0.35, 1.68, z], [x - 0.18, 1.53, z], [x, 1.49, z], [x + 0.18, 1.53, z], [x + 0.35, 1.68, z]], 0.027, 14);
    for (const i of range(7)) {
      const d = (i - 3) * 0.085;
      oval(panel, metal, [x + d, 1.49 + 1.3 * d * d, z + 0.016], [0.028, 0.06, 0.022], 8).rotation.z = -d * 3.2;
    }
  }
}

function buildMechonah(studio: ArchitectureBuild): void {
  const { materials: m } = studio;
  const bronze = m.corinthianBronze;
  const edge = studio.metal(0xb88042, 0.32);
  const patina = studio.metal(0x66503b, 0.69, 0.57);

  const wheels = studio.part(part('wheels', label('Wheels & Axles', 'אופנים וסרנים'),
    label('Four wheels · 1½ amos each', 'ארבעה אופנים · אמה וחצי כל אחד'),
    label('The cast bronze hubs, spokes and rims follow the form of a chariot wheel.', 'החישוקים, החישורים והחבורים יצוקים מנחושת כתבנית אופן המרכבה.'),
    mechonahText, [0, 0, 1.515]));
  const spokes: THREE.Matrix4[] = [];
  for (const z of [-1.29, 1.29]) {
    rod(wheels, patina, [-2.37, 0.75, z], [2.37, 0.75, z], 0.105, 0.105, 20);
    for (const side of signs) {
      const x = 2.15 * side;
      ring(wheels, bronze, [x, 0.75, z], 0.667, 0.083, 'x', 12, 64);
      ring(wheels, edge, [x + side * 0.066, 0.75, z], 0.669, 0.035, 'x', 8, 56);
      ring(wheels, patina, [x - side * 0.038, 0.75, z], 0.582, 0.037, 'x');
      for (const i of range(10)) {
        const transform = new THREE.Matrix4().makeRotationX(i * tau / 10);
        transform.setPosition(x, 0.75, z);
        spokes.push(transform);
      }
      const hub = turned(wheels, edge, [x, 0.75, z],
        [[0, -0.15], [0.16, -0.15], [0.197, -0.085], [0.197, 0.078], [0.159, 0.115], [0.12, 0.21], [0, 0.23]], 32);
      hub.rotateZ(-side * Math.PI / 2);
    }
  }
  instances(wheels, edge, new THREE.CylinderGeometry(0.038, 0.056, 0.49, 10).translate(0, 0.411, 0), spokes);

  const frameGroup = studio.part(part('frame', label('Corner Struts & Frame', 'כתפות ושלדת המכונה'),
    label('4 × 4 × 3 amos', 'ארבע על ארבע ברום שלוש אמות'),
    label('Four cast shoulders support the laver above the square stand.', 'ארבע כתפות יצוקות תומכות בכיור מעל המכונה המרובעת.'),
    mechonahText, [-1.17, 0, -0.46]));
  frame(frameGroup, bronze, 0.94, 4, 4, 0.21, 0.25);
  frame(frameGroup, edge, 2.47, 4, 4, 0.18, 0.24);
  shellSlab(frameGroup, bronze, [0, 2.50, 0], 3.98, 3.98, 0.07, [[0, 0, 0.78]]);
  for (const x of signs) for (const z of signs) {
    box(frameGroup, bronze, [x * 1.82, 1.66, z * 1.82], [0.36, 1.65, 0.36], 0.043);
    for (const y of [1.09, 2.36]) {
      box(frameGroup, edge, [x * 1.82, y, z * 1.82], [0.405, 0.11, 0.405], 0.02);
    }
    tube(frameGroup, bronze, [[x * 1.8, 2.27, z * 1.8], [x * 1.68, 2.62, z * 1.68], [x * 1.36, 2.92, z * 1.36],
      [x * 1.13, 2.98, z * 1.13]], 0.118, 16);
    tube(frameGroup, edge, [[x * 1.9, 2.31, z * 1.88], [x * 1.76, 2.7, z * 1.76], [x * 1.38, 2.979, z * 1.38]], 0.043, 14);
  }

  const panels = studio.part(part('panels', label('Framed Bronze Panels', 'מסגרות הנחושת'),
    label('Four relief panels', 'ארבע מסגרות מעוטרות'),
    label('The cast reliefs show lions, oxen and Cheruvim above hanging garlands. The relief composition is illustrative.', 'בתבליטים נראים אריות, בקר וכרובים מעל לויות. סידור התבליטים להמחשה.'),
    mechonahText, [1.24, 0.27, -0.48], true));
  for (const i of range(4)) {
    const face = at(panels, origin);
    face.rotation.y = i * Math.PI / 2;
    box(face, patina, [0, 1.775, 1.858], [3.37, 1.42, 0.135], 0.023);
    for (const y of [1.09, 1.405, 2.458]) box(face, edge, [0, y, 1.94], [3.4, 0.072, 0.09], 0.015);
    for (const x of [-1.67, -0.53, 0.53, 1.67]) {
      box(face, bronze, [x, 1.926, 1.941], [0.055, 0.98, 0.08], 0.014);
    }
    for (const n of range(11)) palmette(face, edge, (n - 5) * 0.295, 1.14, 1.941, 0.63);
    standRelief(face, edge);
  }

  const collar = studio.part(part('collar', label('Cylindrical Collar', 'כתרת עגולה'),
    label('Round cast seat', 'בית מושב עגול יצוק'),
    label('The round Koseres seats the laver on top of the stand.', 'הכתרת העגולה מקבלת את הכיור בראש המכונה.'),
    mechonahText, [-0.76, 0.72, 0.36]));
  turned(collar, bronze, origin, [[0.82, 2.57], [1.14, 2.57], [1.11, 2.63], [0.94, 2.69], [0.90, 2.83],
    [1.02, 2.92], [1.01, 3], [0.85, 3], [0.82, 2.57]], 64, 24);
  for (const [r, y] of [[1.105, 2.604], [0.96, 2.88], [0.955, 2.978]]) ring(collar, edge, [0, y, 0], r, 0.024, 'y', 8, 64);

  const basin = studio.part(part('basin', label('Bronze Basin', 'כיור הנחושת'),
    label('4 amos across · holds 40 bath', 'ארבע אמות לרוחב · מכיל ארבעים בת'),
    label('The modeled profile uses a four-amah rim. Lift the casting in Exploded View to examine the collar below.', 'בשחזור שפת הכיור רחבה ארבע אמות. במבט מפורק אפשר להגביה את הכיור ולעיין בכתרת שמתחתיו.'),
    mechonahText, [0.44, 1.04, 0], true, [0, 0.13, 0]));
  const liner: Profile = [[0, 3.06], [0.90, 3.11], [1.34, 3.35], [1.59, 3.64], [1.76, 3.97], [1.88, 4.32], [1.93, 4.54]];
  // Forty bath are 120 seah, or nine cubic amos by the standard mikvah measure.
  const depthScale = 9 / lathedVolume(liner);
  const basinRise = 3 * (1 - depthScale);
  const laver = at(basin, [0, basinRise, 0]);
  laver.scale.y = depthScale;
  turned(laver, bronze, origin, [[0, 2.97], [0.87, 2.97], [1.07, 3.04], [1.43, 3.30], [1.67, 3.59],
    [1.84, 3.94], [1.96, 4.30], [2, 4.54], ...[...liner].reverse()], 96);
  for (const [r, y, w] of [[1.75, 3.747, 0.037], [1.91, 4.134, 0.036], [1.965, 4.54, 0.035]]) {
    ring(laver, edge, [0, y, 0], r, w, 'y', 10, 96);
  }
  for (const i of range(32)) {
    const fluting = at(laver, origin);
    fluting.rotation.y = i * tau / 32;
    tube(fluting, edge, [[0, 3.15, 1.25], [0, 3.39, 1.51], [0, 3.57, 1.66], [0, 3.71, 1.74]], 0.022, 10);
    palmette(fluting, edge, 0, 4.18, 1.95, 0.45);
  }

  const water = studio.part(part('water', label('Water Body', 'מי הכיור'),
    label('40 bath capacity', 'קיבול ארבעים בת'),
    label('The water separates with its surface intact so the interior profile of the laver can be compared with its contents.', 'המים נפרדים עם פני המים השלמים כדי לאפשר השוואה בין פנימיות הכיור לבין תכולתו.'),
    mechonahText, [0, 1.76, -0.2]));
  const waterBody = finish({ color: 0x2d8491, roughness: 0.24, transparent: true, opacity: 0.57, depthWrite: false });
  studio.sourceMaterials.push(waterBody);
  const waterY = 4.35;
  const waterRadius = 1.884;
  const fill = at(water, [0, basinRise, 0]);
  fill.scale.y = depthScale;
  turned(fill, waterBody, origin, [...liner.slice(0, -1).map(([r, y]) => [Math.max(0, r - 0.01), y + 0.008] as const),
    [waterRadius, waterY]], 64);
  const current = createPropheticWaterMaterial({
    scale: [5, 5], flow: [0.025, 0.045], ripple: 0.35, foam: 0, clarity: 0.72,
    deepColor: '#07505b', shallowColor: '#36949e',
  });
  current.defines = { ...current.defines, TB_NO_POINT_LIGHTS: '' };
  current.roughness = 0.27;
  current.envMapIntensity = 0.88;
  const shimmer = new THREE.Group();
  const surface = mesh(shimmer, current, new THREE.CircleGeometry(waterRadius, 64).rotateX(-Math.PI / 2), [0, basinRise + waterY * depthScale, 0]);
  surface.renderOrder = 2;
  studio.effect(water, {
    object: shimmer, light: null,
    update: (time) => current.update(time),
    setIntensity: (intensity) => { shimmer.visible = intensity > 0; },
    setAtmosphere() {},
    dispose: () => { current.dispose(); surface.geometry.dispose(); },
  });
}

function buildMishkanAltar(studio: ArchitectureBuild): void {
  const copper = studio.copy(studio.materials.corinthianBronze, 'Hammered copper', 0xd4956f);
  const burnished = studio.metal(0xb46a3c, 0.36);
  const acacia = studio.copy(studio.materials.lebanonCedar, 'Acacia planks', COLORS.acacia);

  const plating = studio.part(part('copper_plating', label('Outer Copper Plating', 'ציפוי הנחושת החיצוני'),
    label('Five-amah square casing', 'מעטפת מרובעת של חמש אמות'),
    label('Hammered copper sheets cover the acacia walls (staying united with the frame, integral horns, and Michbar in Exploded View as the hollow bottomless shell lifts off the earth fill; use Cutaway/X-Ray for the wood core). The seams and fasteners are illustrative.', 'לוחות נחושת מרוקעת מצפים את עצי השיטים (נשארים מאוחדים עם המסגרת, הקרנות והמכבר בתצוגה המפורקת כשהמעטפת החלולה מתרוממת מעל מילוי העפר; השתמשו בחתך או בשקיפות לעיון בליבת העץ). התפרים והחיבורים להמחשה.'),
    altarText, [0, 1.98, 0], true));
  for (const i of range(4)) {
    const face = at(plating, origin);
    face.rotation.y = i * Math.PI / 2;
    for (const row of range(3)) {
      box(face, copper, [0, 0.5 + row, 2.473], [4.942, 0.987, 0.054], 0.008);
    }
    for (const y of [0.08, 1.01, 1.99, 2.93]) {
      box(face, burnished, [0, y, 2.496], [4.96, 0.049, 0.023], 0.007);
      for (const index of range(11)) {
        oval(face, burnished, [(index - 5) * 0.445, y, 2.511], [0.024, 0.024, 0.014], 7);
      }
    }
    for (const x of signs) box(face, copper, [x * 2.438, 1.5, 2.49], [0.12, 2.98, 0.035], 0.009);
  }

  const planks = studio.part(part('acacia_frame', label('Inner Acacia Plank Frame', 'לוחות עצי השיטים'),
    label('Nevuv luchos · hollow between its walls', 'נבוב לוחות · חלול בין הדפנות'),
    label('The four acacia walls form the hollow bottomless portable frame inside the copper plating (inspect via Cutaway or X-Ray). Their joinery is reconstructed for the exhibit.', 'ארבע דפנות מעצי שיטים יוצרות מסגרת חלולה ופתוחה מתחתיה בתוך ציפוי הנחושת (עיינו בהן בחתך או בשקיפות). פרטי החיבורים משוחזרים להמחשה.'),
    altarText, [0, 1.98, 0], true));
  for (const i of range(4)) {
    const face = at(planks, origin);
    face.rotation.y = i * Math.PI / 2;
    for (const index of range(8)) {
      box(face, acacia, [(index - 3.5) * 0.574, 1.5, 2.367], [0.57, 2.99, 0.152], 0.011);
    }
    for (const y of [0.21, 2.79]) box(face, acacia, [0, y, 2.312], [4.55, 0.146, 0.071], 0.02);
  }

  // Per Shemos 27:8 & Rashi on Shemos 20:21 ("nevuv luchos"), the altar was a hollow bottomless shell set directly over earth;
  // keeping earth_core grounded at [0, 0, 0] while lifting the intact plated shell upward clears the inner acacia rails & hearth with 0 crossings.
  const earth = studio.part(part('earth_core', label('Packed Earth Core', 'מילוי אדמה מהודקת'),
    label('Earth added when encamped', 'עפר שמילאו בשעת החנייה'),
    label('Rashbam and Rashi (Shemos 20:21, 27:8) explain that the hollow bottomless frame stood directly on the ground and was filled with earth when encamped. In Exploded View, the intact altar shell lifts cleanly upward off the grounded earth mound. The layered section and stone inclusions are illustrative.', 'רש״י והרשב״ם (שמות כ׳, כ״א; כ״ז, ח׳) מבארים שהמזבח היה חלול ופתוח מתחתיו ומילאו אותו בעפר בשעת החנייה. בתצוגה המפורקת מתרוממת מעטפת המזבח השלמה כלפי מעלה מעל תל העפר שנותר במקומו. שכבות העפר והאבנים בחתך להמחשה.'),
    label('Shemos 20:21, 27:8 · Rashi & Rashbam', 'שמות כ׳, כ״א וכ״ז, ח׳ · רש״י ורשב״ם'), [0, 0, 0]));
  const earthColors = [0x594033, 0x6d4d37, 0x806044, 0x684932, 0x886950, 0x554437];
  for (const [index, color] of earthColors.entries()) {
    const soil = studio.metal(color, 0.99, 0);
    const base = index * 0.47;
    box(earth, soil, [0, base + 0.24, 0], [4.38, 0.48, 4.38], 0.022);
  }
  const earthPebbles = studio.metal(0x91755a, 0.95, 0);
  const rand = seededRandom(271);
  const rocks: THREE.Matrix4[] = [];
  for (const i of range(230)) {
    const a = (i % 4) * Math.PI / 2;
    const radius = 0.02 + rand() * 0.05;
    const local = new THREE.Vector3((rand() - 0.5) * 4.24, 0.1 + rand() * 2.66, 2.13);
    local.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    const rock = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rand(), rand() * tau, rand()));
    rocks.push(rock.scale(new THREE.Vector3(radius, radius * 0.52, radius * 0.83)).setPosition(local));
  }
  instances(earth, earthPebbles, new THREE.IcosahedronGeometry(1, 0), rocks);

  const net = studio.part(part('michbar', label('Michbar Grating & Carrying Poles', 'מכבר הנחושת ובדי הנשיאה'),
    label('Halfway up · four rings · two poles', 'עד חצי המזבח · ארבע טבעות · שני בדים'),
    label('The copper net rises to the midpoint below the ledge. Two copper-sheathed acacia poles pass through its four rings.', 'רשת הנחושת מגיעה עד חצי המזבח מתחת לכרכוב. שני בדי עצי שיטים מצופים נחושת עוברים בארבע הטבעות.'),
    altarText, [0, 1.98, 0]));
  const wireZ = 2.565;
  const low = 0.31;
  const high = 1.5;
  for (const i of range(4)) {
    const face = at(net, origin);
    face.rotation.y = i * Math.PI / 2;
    for (const y of [low, high]) rod(face, burnished, [-wireZ, y, wireZ], [wireZ, y, wireZ], 0.039);
    for (const side of signs) for (let index = -3; index < 16; index++) {
      const start = -wireZ + index * 0.32;
      const end = start + 0.96;
      const a = Math.max(-wireZ, start);
      const b = Math.min(wireZ, end);
      const y = (x: number) => low + (x - start) / (end - start) * (high - low);
      const z = wireZ + side * 0.013;
      rod(face, copper, [side * a, y(a), z], [side * b, y(b), z], 0.021, 0.021, 6);
    }
  }
  for (const side of signs) {
    const x = side * 2.84;
    rod(net, copper, [x, 1.24, -3.65], [x, 1.24, 3.65], 0.079, 0.079, 20);
    for (const z of signs) {
      box(net, burnished, [side * 2.64, 1.24, z * 2.38], [0.23, 0.195, 0.18], 0.024);
      ring(net, burnished, [x, 1.24, z * 2.38], 0.155, 0.048, 'z', 10, 36);
      ring(net, burnished, [x, 1.24, z * 3.52], 0.083, 0.014, 'z');
      oval(net, copper, [x, 1.24, z * 3.65], [0.082, 0.082, 0.078], 12);
    }
  }

  const hearth = studio.part(part('hearth', label('Corner Horns & Hearth', 'קרנות המזבח והמערכה'),
    label('Four integral horns above the hearth rim (3-amah exhibit; 10-amah R’ Yose/Rashi in Shittos)', 'ארבע קרנות ״ממנו תהיין קרנתיו״ מעל שפת המערכה (תצוגת 3 אמות; 10 אמות לרבי יוסי ורש״י בשיטות)'),
    label('The four corner horns are integral to the altar body (mimenu tihyena karnosav, Shemos 27:2) and remain united with the plated frame in Exploded View. The fire burns over the exposed earthen bed inside the copper rim.', 'ארבע הקרנות הן מגוף המזבח (״ממנו תהיין קרנתיו״, שמות כ״ז, ב׳) ונשארות מאוחדות עם המסגרת המצופה בתצוגה המפורקת. אש המערכה בוערת מעל מצע העפר שבתוך שפת הנחושת.'),
    altarText, [0, 1.98, 0], false, [0, -0.08, 0]));
  frame(hearth, copper, 2.95, 5, 5, 0.1, 0.221);
  for (const x of signs) for (const z of signs) {
    box(hearth, copper, [x * 2.19, 3.23, z * 2.19], [0.62, 0.50, 0.62], 0.042);
  }
  const fire = createAltarFireSystem(1.1, { light: false, smoke: false, logs: true, lean: true, seed: 271 });
  fire.object.position.set(0, 2.967, 0);
  fire.object.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial) {
      object.material.defines = { ...object.material.defines, TB_NO_POINT_LIGHTS: '' };
    }
  });
  studio.effect(hearth, fire);
}

function gridSurface(
  rows: number, columns: number, sample: (u: number, v: number) => Vec3, reverse = false,
): THREE.BufferGeometry {
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const v = row / rows;
      vertices.push(...sample(u, v));
      uvs.push(u, v);
      if (row < rows && col < columns) {
        const a = row * (columns + 1) + col;
        const b = a + 1;
        const c = a + columns + 1;
        const d = c + 1;
        if (reverse) indices.push(a, c, b, b, c, d);
        else indices.push(a, b, c, b, d, c);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function lilyPetal(width: number, y0: number, rise: number, reach: number, curl: number): THREE.BufferGeometry {
  const petal = (u: number, v: number, side: number): Vec3 => {
    const edge = (u * 2 - 1);
    const half = width * (0.05 + 0.95 * Math.sin(Math.PI * (0.12 + 0.88 * v)) ** 0.7);
    const x = 1.52 + reach * v ** 1.6 + 0.25 * (1 - edge * edge) * (1 - v * 0.72) + side * 0.065;
    return [x, y0 + rise * Math.sin(v * Math.PI * curl) + 0.11 * v * edge ** 2, -edge * half];
  };
  const surfaces = [
    gridSurface(14, 8, (u, v) => petal(u, v, 1)),
    gridSurface(14, 8, (u, v) => petal(u, v, 0), true),
    gridSurface(14, 1, (u, v) => petal(0, v, u)),
    gridSurface(14, 1, (u, v) => petal(1, v, u), true),
    gridSurface(1, 8, (u, v) => petal(u, 0, v)),
    gridSurface(1, 8, (u, v) => petal(u, 1, v), true),
  ];
  const solid = mergeGeometries(surfaces)!;
  for (const surface of surfaces) surface.dispose();
  return solid;
}

function buildPillars(studio: ArchitectureBuild): void {
  const bronze = studio.materials.corinthianBronze;
  const bright = studio.metal(0xb67d45, 0.34);
  const dark = studio.metal(0x765333, 0.52);
  const columnRadius = 12 / tau;
  const shaftHeight = 18;
  const thickness = 4 * ETZBA / AMAH;
  const positions = [-3.83, 3.83];
  const roundedProfile: Profile = [[1.77, 0], [2.01, 0.18], [2.29, 0.58], [2.5, 1.16], [2.55, 1.59],
    [2.43, 2.05], [2.13, 2.49], [1.78, 2.85], [1.63, 3.08]];
  const radiusAt = (y: number): number => {
    const index = Math.max(1, roundedProfile.findIndex(([, h]) => h >= y));
    const [[r0, y0], [r1, y1]] = [roundedProfile[index - 1], roundedProfile[index]];
    return THREE.MathUtils.lerp(r0, r1, (y - y0) / (y1 - y0));
  };

  const shafts = studio.part(part('shafts', label('Hollow Bronze Shafts', 'עמודי הנחושת הנבובים'),
    label('18 amos high · 12 amos around · 4 fingerbreadths thick', 'שמונה עשרה אמות גובה · היקף שתים עשרה אמות · עובי ארבע אצבעות'),
    label('From inside the porch facing east, Yachin stands to the right at the south and Boaz stands to the left at the north. A horizontal cut at mid-shaft reveals the true annular casting.', 'במבט מתוך האולם מזרחה יכין עומד מימין בדרום ובועז משמאל בצפון. חתך אופקי באמצע העמוד חושף את עובי טבעת היציקה.'),
    pillarText, [-0.53, 0, 0.63], true, [0, 0.12, 0.32]));
  const lattice = studio.part(part('lattice', label('Woven Lattice & Chains', 'שבכות וגדילים'),
    label('Two nets · seven chain festoons per capital', 'שתי שבכות · שבעה גדילים לכל כותרת'),
    label('Crossed bronze wires cover the rounded capital. Seven hanging chains repeat around each net.', 'חוטי נחושת מצטלבים עוטפים את הכותרת העגולה. שבעה גדילים תלויים סביב כל שבכה.'),
    pillarText, [-0.88, 0.35, -0.64]));
  const pomegranates = studio.part(part('pomegranates', label('Dual Pomegranate Tiers', 'שני טורי רימונים'),
    label('100 per tier · 400 total', 'מאה לכל טור · ארבע מאות בסך הכול'),
    label('Each of the two nets carries two rows of bronze pomegranates. Alternating hang lengths keep the cast fruit distinct in the exhibit.', 'בכל שבכה שני טורים של רימוני נחושת. אורך התלייה מדורג בתצוגה להבחנה בין הרימונים.'),
    pillarText, [1.08, 0.42, 0.14]));
  const crowns = studio.part(part('lilies', label('Lily-Blossom Crown', 'כותרת מעשה שושן'),
    label('5 amos from seat to crown top', 'חמש אמות ממושב הכותרת עד ראשה'),
    label('Flared cast petals finish each five-amah capital. Petal shapes and counts are illustrative.', 'עלי כותרת יצוקים המתפשקים חותמים כל כותרת בת חמש אמות. צורת העלים ומספרם להמחשה.'),
    pillarText, [0, 0.9, 0], false, [0, 0.06, 0.29]));

  const links: THREE.Matrix4[] = [];
  const fruits: THREE.Matrix4[] = [];
  const petals: THREE.Matrix4[] = [];
  const innerPetals: THREE.Matrix4[] = [];
  const circular = (a: number, r: number, y: number, offsetZ = 0): Vec3 => [r * Math.cos(a), y, offsetZ + r * Math.sin(a)];
  for (const z of positions) {
    mesh(shafts, bronze, annulus(columnRadius, columnRadius - thickness, 0, shaftHeight, 72, 3), [0, 0, z]);
    for (const y of [0.14, 0.29, 17.5, 17.68, 17.86]) ring(shafts, bright, [0, y, z], columnRadius, 0.053, 'y', 8, 64);
    turned(lattice, dark, [0, shaftHeight, z],
      [...roundedProfile, [1.53, 3.08], [1.56, 2.85], [1.65, 0.14], [1.65, 0], [1.77, 0]], 56);
    const latticeBase = 0.43;
    const latticeTop = 2.55;
    const latticeWires = 24;
    for (const sign of signs) for (const i of range(latticeWires)) {
      tube(lattice, bright, range(13).map((j) => {
        const t = j / 12;
        const y = THREE.MathUtils.lerp(latticeBase, latticeTop, t);
        const weave = 0.022 * Math.cos(t * 8 * Math.PI) * sign;
        return circular((i / latticeWires + sign * 2 * t / latticeWires) * tau, radiusAt(y) + 0.077 + weave, shaftHeight + y, z);
      }), 0.039, 12);
    }
    for (const y of [latticeBase, latticeTop, 1.06, 2.07]) {
      ring(lattice, bright, [0, shaftHeight + y, z], radiusAt(y) + 0.08, 0.079, 'y', 10, 80);
    }
    for (const i of range(7)) for (const j of range(15)) {
      const fraction = (j + 0.4) / 15;
      const a = (i + fraction) * tau / 7;
      const y = shaftHeight + 0.45 - 0.88 * Math.sin(fraction * Math.PI);
      const dy = -0.88 * Math.PI * Math.cos(fraction * Math.PI);
      const tangent = new THREE.Vector3(-Math.sin(a) * 1.93 * tau / 7, dy, Math.cos(a) * 1.93 * tau / 7).normalize();
      const transform = new THREE.Matrix4().makeRotationFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tangent),
      );
      transform.multiply(new THREE.Matrix4().makeRotationX(a + (j % 2 ? 1.01 : -0.55)));
      links.push(transform.setPosition(new THREE.Vector3(...circular(a, 1.98, y, z))));
    }
    for (const [row, y] of [1.06, 2.07].entries()) for (const i of range(100)) {
      const angle = (i + row * 0.5) * tau / 100;
      const level = shaftHeight + y - (i % 2) * 0.13;
      const radius = radiusAt(y) + 0.17 + (i % 2) * 0.035;
      fruits.push(new THREE.Matrix4().makeRotationY(angle).setPosition(...circular(angle, radius, level, z)));
    }
    ring(crowns, bright, [0, shaftHeight + 2.88, z], 1.78, 0.08, 'y', 10, 72);
    ring(crowns, dark, [0, shaftHeight + 3.04, z], 1.61, 0.077, 'y', 10, 72);
    for (const i of range(12)) petals.push(new THREE.Matrix4().makeRotationY(i * tau / 12).setPosition(0, shaftHeight, z));
    for (const i of range(9)) innerPetals.push(new THREE.Matrix4().makeRotationY((i + 0.5) * tau / 9).setPosition(0, shaftHeight, z));
  }
  instances(lattice, bright, new THREE.TorusGeometry(0.079, 0.018, 6, 12).scale(1.47, 1, 1), links);
  const fruit: Profile = [[0, -0.397], [0.051, -0.39], [0.042, -0.34], [0.092, -0.285], [0.1, -0.225],
    [0.087, -0.173], [0.043, -0.138], [0.026, -0.062], [0.029, 0.075], [0, 0.076]];
  instances(pomegranates, bright, new THREE.LatheGeometry(fruit.map(([r, h]) => new THREE.Vector2(r, h)), 12), fruits);
  instances(crowns, bright, lilyPetal(0.58, 2.82, 1.86, 1.75, 0.69), petals);
  instances(crowns, bronze, lilyPetal(0.46, 3.04, 1.96, 1.03, 0.46), innerPetals);
}

function buildShitin(studio: ArchitectureBuild): void {
  const { materials: m } = studio;
  const lime = m.altarWhitewash;
  const liner = studio.metal(0x988b77, 0.8, 0);
  const rock = m.jerusalemLimestone;
  const silver = m.silverVessel;
  const plaster = studio.metal(0xe6ddcb, 0.58, 0.08);
  const wineStain = studio.metal(0xa49083, 0.61, 0.11);
  const iron = studio.metal(0x5b4938, 0.49, 0.64);
  const floor = 6.85;
  const deck = floor + 9;
  const z = 1.19;
  const channels = [
    { x: -1.37, diameter: 0.155, colour: 0x63acb4, wash: plaster },
    { x: -0.39, diameter: 0.245, colour: 0x8b4655, wash: wineStain },
  ];

  const bowls = studio.part(part('bowls', label('Silver Water & Wine Sefalim', 'ספלי הכסף למים וליין'),
    label('West: narrow water spout · east: wider wine spout', 'במערב פתח צר למים · במזרח פתח רחב ליין'),
    label('The water bowl is west of the wine bowl. The Mishnah records silver vessels and Rabbi Yehudah describes lime. The exhibit suggests both with exposed silver rims and a lime finish.', 'ספל המים מערבי לספל היין. המשנה מזכירה כלי כסף ורבי יהודה מתאר כלי סיד. בתצוגה שפות כסף חשופות וגימור סיד להמחשת שתי הדעות.'),
    bowlsText, [0, 0.58, 0.03], false, [-0.032, 0.04, 0]));
  for (const { x, diameter, colour, wash } of channels) {
    const r = diameter / 2;
    const base = deck + 0.18;
    const bowlPosition: Vec3 = [x, base, z];
    turned(bowls, silver, bowlPosition, [[r + 0.055, 0.035], [r + 0.057, 0.138], [0.228, 0.239],
      [0.309, 0.385], [0.355, 0.527], [0.356, 0.578], [0.315, 0.578], [0.292, 0.49],
      [0.247, 0.381], [0.183, 0.289], [r, 0.218], [r, 0.035], [r + 0.055, 0.035]], 64);
    turned(bowls, wash, bowlPosition, [[0.224, 0.232], [0.237, 0.243], [0.315, 0.385], [0.353, 0.506], [0.354, 0.522]], 64);
    ring(bowls, silver, [x, base + 0.571, z], 0.338, 0.024, 'y', 10, 64);
    mesh(bowls, silver, annulus(r + 0.045, r, deck + 0.029, base + 0.039, 48), [x, 0, z]);
    ring(bowls, studio.metal(colour, 0.35, 0.22), [x, base + 0.228, z], r + 0.013, 0.012, 'y', 6, 48);
  }

  const block = studio.part(part('sw_masonry', label('Southwest Horn Masonry', 'גוש הבנייה של הקרן הדרומית מערבית'),
    label('Corner section · from Yesod to horn', 'חתך הקרן מן היסוד עד ראש הקרן'),
    label('The section includes the whitewashed corner, the midpoint line and the projecting Sovev. The bowls sit beside the horn.', 'בחתך נראים סיד הקרן, חוט הסיקרא והסובב הבולט. הספלים סמוכים לקרן.'),
    bowlsText, [1.09, 0.17, -0.62], true));
  const primaryBores = channels.map(({ x }) => [x, z, 0.206] as const);
  const bloodBores = [[-2.05, 1.92, 0.09], [-2.05, 1.62, 0.09]] as const;
  // The cropped block retains a one-amah base, a ledge at six and a one-amah horn above the deck.
  shellSlab(block, rock, [-0.22, floor, 0.03], 3.99, 4.12, 0.98, [...primaryBores, ...bloodBores]);
  for (const [bottom, top, centerX, centerZ, width, depth] of [
    [1, 4.96, 0.02, -0.07, 3.67, 3.63],
    [4.96, 5.035, 0.02, -0.07, 3.68, 3.65],
    [5.035, 5.89, 0.02, -0.07, 3.67, 3.63],
    [5.89, 6, 0.005, -0.025, 3.76, 3.74],
    [6, 8.9, 0.12, -0.18, 3.46, 3.42],
    [8.9, 9, 0.12, -0.18, 3.46, 3.42],
  ]) {
    const isLine = bottom === 4.96;
    shellSlab(block, isLine ? m.chutHaSikra : lime,
      [centerX, floor + bottom, centerZ], width, depth, top - bottom, primaryBores);
  }
  box(block, lime, [-1.146, deck + 0.50, 0.32], [0.91, 1, 0.91], 0.052);
  for (const [x, bZ, r] of bloodBores) ring(block, liner, [x, floor + 0.990, bZ], r + 0.017, 0.021, 'y', 8, 32);

  const drains = studio.part(part('conduits', label('Internal Drain Conduits', 'תעלות הניקוז הפנימיות'),
    label('Two descending libation channels', 'שתי תעלות נסכים יורדות'),
    label('The modeled relief channels connect the bowls to the Shitin. The paired nostril-like openings on the Yesod served the separate blood drain to the Kidron.', 'תעלות הנסכים המשוחזרות מחברות את הספלים לשיתין. זוג הנקבים הדומים לחוטמים ביסוד שימש לניקוז הדם אל נחל קדרון.'),
    bowlsText, [-1.04, 0.43, 0.24], false, [0, 0.20, 0]));
  for (const { x, diameter, colour } of channels) {
    const inner = diameter / 2 + 0.027;
    mesh(drains, liner, annulus(0.2, inner, floor - 0.82, deck + 0.029, 48), [x, 0, z]);
    for (const y of [floor - 0.83, floor + 5.95, deck - 0.13]) ring(drains, liner, [x, y, z], 0.183, 0.023);
    // Liquid traces mark the independent bores without plugging their hollow section.
    const stain = studio.metal(colour, 0.5, 0.18);
    tube(drains, stain, [[x, deck - 0.08, z + inner - 0.013], [x, floor + 3.15, z + inner - 0.013],
      [x, floor - 0.79, z + inner - 0.014], [x - 0.035, floor - 1.5, z + 0.04]], 0.013, 18);
  }

  const hatch = studio.part(part('marble_tablet', label('Ringed Marble Trapdoor', 'טבלת שיש עם טבעת'),
    label('1 × 1 amah at floor level', 'אמה על אמה במפלס הרצפה'),
    label('The ring lifts a marble tablet at the southwest corner so the Shis can be reached for cleaning.', 'מרימים את טבלת השיש שבקרן הדרומית מערבית בטבעת כדי לרדת לשית ולנקותו.'),
    label('Middos 3:3', 'מידות ג׳, ג׳'), [-0.65, 0.31, 0.88], false, [0, 0.02, 0]));
  const hatchX = -2.73;
  const hatchZ = 1.08;
  box(hatch, m.avneiShish, [hatchX, floor - 0.047, hatchZ], [1, 0.094, 1], 0.023);
  box(hatch, iron, [hatchX - 0.105, floor + 0.018, hatchZ], [0.135, 0.035, 0.145], 0.012);
  ring(hatch, iron, [hatchX + 0.013, floor + 0.060, hatchZ], 0.131, 0.023, 'y', 10, 36).rotateY(0.26);

  const vault = studio.part(part('vault', label('Subterranean Shitin Vault', 'חלל השיתין מתחת לאדמה'),
    label('Section through a deep receiving chamber', 'חתך דרך חלל קליטה עמוק'),
    label('The open section shows the chamber below the two libation conduits and the access from the marble tablet. The vault profile is a reconstruction.', 'החתך הפתוח מראה את החלל שמתחת לשתי תעלות הנסכים ואת הגישה מטבלת השיש. צורת החלל היא שחזור להמחשה.'),
    label('Middos 3:3 · Sukkah 49a', 'מידות ג׳, ג׳ · סוכה מ״ט ע״א'), [0.05, 0, -0.80]));
  const excavationX = -0.93;
  const excavationZ = 0.62;
  const start = 0.14;
  const arc = 4.62;
  const cavern: Profile = [[2.42, 0.08], [2.52, 2.48], [2.46, 4.37], [2.25, 5.49], [1.95, 5.97],
    [1.76, 6.08], [1.57, 5.92], [1.78, 5.48], [1.95, 4.72], [2.05, 3.65],
    [1.97, 0.40], [1.82, 0.095], [2.42, 0.08]];
  const cavernProfile = cavern.map(([r, y]) => new THREE.Vector2(r, y));
  mesh(vault, rock, new THREE.LatheGeometry(cavernProfile, 24, start, arc), [excavationX, 0, excavationZ]);
  shellSlab(vault, rock, [-0.49, 5.96, 0.57], 2.91, 2.52, floor - 5.96,
    channels.map(({ x }) => [x, z, 0.237] as const));
  const startFace = new THREE.ShapeGeometry(new THREE.Shape(cavernProfile)).rotateY(start - Math.PI / 2);
  const endProfile = cavern.map(([r, y]) => new THREE.Vector2(-r, y));
  const endFace = new THREE.ShapeGeometry(new THREE.Shape(endProfile)).rotateY(start + arc + Math.PI / 2);
  mesh(vault, liner, startFace, [excavationX, 0, excavationZ]);
  mesh(vault, liner, endFace, [excavationX, 0, excavationZ]);
  const strata = [0x726756, 0x74604b, 0x87725a].map((color) => studio.metal(color, 0.9, 0));
  for (const [i, y] of [0.61, 1.26, 1.95, 2.73, 3.42, 4.11, 4.82, 5.32, 5.75].entries()) {
    const inside = y < 4.2 ? 1.96 + 0.018 * y : 2.04 - (y - 4.2) * 0.234;
    for (const index of range(15)) {
      const step = arc / 15;
      const segment = new THREE.LatheGeometry([[inside + 0.105, y - 0.28], [inside + 0.105, y + 0.28],
        [inside, y + 0.275], [inside - 0.035, y + 0.18], [inside - 0.035, y - 0.20], [inside, y - 0.275]]
        .map(([r, h]) => new THREE.Vector2(r, h)), 3, start + index * step + 0.011, step - 0.022);
      mesh(vault, strata[(i + index * 2) % strata.length], segment, [excavationX, 0, excavationZ]);
    }
  }
  turned(vault, rock, [excavationX, 0, excavationZ], [[0, 0], [2.43, 0], [2.46, 0.115], [1.69, 0.167], [0, 0.12]], 40);
  // A square access opening remains beneath the removable tablet.
  frame(at(vault, [hatchX, 0, hatchZ]), rock, floor - 0.165, 1.23, 1.23, 0.14, 0.102);
  box(vault, rock, [hatchX, 5.77, hatchZ - 0.55], [1.19, 2.02, 0.13], 0.032);
  box(vault, rock, [hatchX - 0.55, 5.77, hatchZ], [0.13, 2.02, 1.19], 0.032);
  box(vault, rock, [hatchX, 5.77, hatchZ + 0.55], [1.19, 2.02, 0.13], 0.032);
}

const parochesWidth = 20;
const parochesHeight = 40;
const parochesThickness = TEFACH / AMAH;
const parochesFloor = 0.32;

function curtainPoint(side: number, u: number, v: number, depth: number): Vec3 {
  // Positive X is east. Gather each cloth away from the one-amah clear corridor.
  const pulledBack = u ** 3 * (0.18 + 3.45 * (1 - v ** 8));
  const fold = (0.12 + 0.16 * (1 - v) + 0.62 * u ** 10) * (0.5 - 0.5 * Math.cos(tau * (7 * u + 0.1 * v)));
  const z = side * (parochesWidth * (u - 0.5) - pulledBack);
  return [side * (0.5 + parochesThickness / 2 + fold + depth), parochesFloor + v * parochesHeight, z];
}

function curtainShell(group: THREE.Group, lion: THREE.Material, eagle: THREE.Material, trim: THREE.Material, side: number): void {
  const half = parochesThickness / 2;
  const p = (u: number, v: number, depth: number) => curtainPoint(side, u, v, depth);
  // Each curtain has a lion facing east and an eagle facing west, even where the folds reverse.
  mesh(group, lion, gridSurface(32, 112, (u, v) => p(side > 0 ? 1 - u : u, v, side * half)));
  mesh(group, eagle, gridSurface(32, 112, (u, v) => p(side > 0 ? u : 1 - u, v, -side * half)));
  mesh(group, trim, gridSurface(1, 112, (u, v) => p(u, 0, half * (1 - 2 * v))));
  mesh(group, trim, gridSurface(1, 112, (u, v) => p(u, 1, half * (2 * v - 1))));
  mesh(group, trim, gridSurface(32, 1, (u, v) => p(0, v, half * (2 * u - 1)), true));
  mesh(group, trim, gridSurface(32, 1, (u, v) => p(1, v, half * (1 - 2 * u)), true));
  for (const u of [0.012, 0.024, 0.972, 0.986]) {
    tube(group, trim, range(29).map((index) => p(u, index / 28, half + 0.014)), 0.028, 42);
  }
  for (const v of [0.013, 0.026, 0.962, 0.979]) {
    tube(group, trim, range(113).map((index) => p(index / 112, v, half + 0.012)), 0.031, 130);
  }
}

function buildParoches(studio: ArchitectureBuild): void {
  const { materials: m } = studio;
  const lion = studio.copy(m.parochesTapestry, 'Woven Paroches · Lion');
  const eagle = studio.copy(m.parochesBackTapestry, 'Woven Paroches · Eagle');
  const trim = studio.metal(0xbd382d, 0.88, 0);

  const outer = studio.part(part('outer_paroches', label('Outer Paroches · South Opening', 'הפרוכת החיצונה · פתח בדרום'),
    label('East side · 1 tefach thick', 'במזרח · עובי טפח'),
    label('The outer curtain gathers at its southern edge, allowing entry from the Heichal into the corridor.', 'הפרוכת החיצונה פרופה בצדה הדרומי ומאפשרת כניסה מן ההיכל אל המעבר.'),
    curtainsText, [1.05, 0.03, 0.24], true, [0, -0.16, 0.19]));
  curtainShell(outer, lion, eagle, trim, 1);
  const inner = studio.part(part('inner_paroches', label('Inner Paroches · North Opening', 'הפרוכת הפנימית · פתח בצפון'),
    label('West side · 1 tefach thick', 'במערב · עובי טפח'),
    label('The western curtain gathers at its northern edge, where the Kohen Gadol turns into the Kodesh HaKodashim.', 'הפרוכת המערבית פרופה בצדה הצפוני. שם פונה הכהן הגדול ונכנס לקודש הקודשים.'),
    curtainsText, [-1.04, 0, -0.3], false, [0, -0.16, -0.19]));
  curtainShell(inner, lion, eagle, trim, -1);

  const core = studio.part(part('thread_core', label('24-Ply Multi-Thread Core', 'ליבת אריג בת עשרים וארבעה חוטים'),
    label('Four materials · six threads each', 'ארבעה מינים · שישה חוטים מכל מין'),
    label('Representative bundles inside the eastern curtain show six strands each of techeiles, argaman, scarlet and linen. The twist is enlarged in profile for inspection.', 'אגדים לדוגמה בתוך הפרוכת המזרחית מראים שישה חוטים מכל מין: תכלת, ארגמן, תולעת שני ושש. פיתול החוטים מודגש בתצוגה.'),
    label('Shekalim 8:5 · Yoma 71b', 'שקלים ח׳, ה׳ · יומא ע״א ע״ב'), [0.43, 0.12, 1.03], false, [0, 0.07, 0.26]));
  const fibers = [0x497fbb, 0x873a83, 0xbd382d, 0xf7dcb2].map((color) => studio.metal(color, 0.69, 0));
  for (const u of [0.04, 0.2, 0.38, 0.57, 0.75, 0.93, 0.98]) {
    for (const [color, material] of fibers.entries()) {
      for (const strand of range(6)) {
        const phase = tau * strand / 6;
        const samples = range(49).map((i) => {
          const v = 0.013 + 0.972 * i / 48;
          const twist = v * tau * 6 + u * Math.PI;
          const center = twist + color * tau / 4;
          const depth = 0.047 * Math.cos(center) + 0.022 * Math.cos(phase + twist * 2);
          const offset = 0.081 * Math.sin(center) + 0.021 * Math.sin(phase + twist * 2);
          const p = curtainPoint(1, u, v, depth);
          return new THREE.Vector3(p[0], p[1], p[2] + offset);
        });
        const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(samples), 48, 0.009, 4);
        mesh(core, material, geometry);
      }
    }
  }

  const suspension = studio.part(part('suspension', label('Golden Clasps & Lintel Beam', 'קרסי הזהב וקורת המשקוף'),
    label('Two suspension rails', 'שתי קורות תלייה'),
    label('Gold clasps suspend the curtains in this reconstruction. Shemos describes golden hooks for the Mishkan curtain.', 'בשחזור זה קרסי זהב נושאים את הפרוכות. בספר שמות מתוארים ווי זהב לפרוכת המשכן.'),
    label('Shemos 26:31–33', 'שמות כ״ו, ל״א–ל״ג'), [0, 0.62, 0]));
  const gold = m.pureGold;
  const top = parochesFloor + parochesHeight;
  for (const side of signs) {
    const x = side * 0.65;
    box(suspension, gold, [x, top + 0.55, 0], [0.48, 0.54, 20.75], 0.08);
    box(suspension, gold, [x, top + 0.87, 0], [0.65, 0.19, 20.90], 0.04);
    box(suspension, gold, [x, top + 0.32, 0], [0.62, 0.15, 20.84], 0.03);
    for (const index of range(29)) {
      const u = 0.018 + index * 0.965 / 28;
      const [clipX, , clipZ] = curtainPoint(side, u, 1, 0);
      box(suspension, gold, [x, top + 0.53, clipZ], [0.54, 0.20, 0.18], 0.035);
      ring(suspension, gold, [clipX, top + 0.13, clipZ], 0.156, 0.037, 'x', 9, 26);
    }
  }

  const route = studio.part(part('corridor', label('Amah Traksin Corridor Floor', 'רצפת מעבר אמה טרקסין'),
    label('One clear amah between the curtains', 'אמה פנויה בין הפרוכות'),
    label('The inlaid line follows the route west through the south opening, north between the curtains and west again through the north opening.', 'הקו המשובץ מסמן את ההליכה מערבה בפתח הדרומי, צפונה בין הפרוכות ושוב מערבה בפתח הצפוני.'),
    label('Yoma 5:1 · Beis HaBechirah 4:2', 'יומא ה׳, א׳ · הלכות בית הבחירה ד׳, ב׳'), [0.86, 0, -0.27]));
  const floorMaterial = studio.metal(0x8b7050, 0.73, 0.29);
  const pathMaterial = studio.metal(0xd5a54f, 0.43);
  box(route, floorMaterial, [0, parochesFloor / 2, 0], [8.6, parochesFloor, 20.95], 0.025);
  const y = parochesFloor + 0.022;
  const trail = new THREE.CurvePath<THREE.Vector3>();
  const p = (x: number, z: number) => new THREE.Vector3(x, y, z);
  trail.add(new THREE.LineCurve3(p(3.66, 8.42), p(0.34, 8.42)));
  trail.add(new THREE.QuadraticBezierCurve3(p(0.34, 8.42), p(0, 8.42), p(0, 8.08)));
  trail.add(new THREE.LineCurve3(p(0, 8.08), p(0, -8.08)));
  trail.add(new THREE.QuadraticBezierCurve3(p(0, -8.08), p(0, -8.42), p(-0.34, -8.42)));
  trail.add(new THREE.LineCurve3(p(-0.34, -8.42), p(-3.66, -8.42)));
  mesh(route, pathMaterial, new THREE.TubeGeometry(trail, 160, 0.039, 6));
  for (const x of [1.9, -2.75]) {
    for (const a of signs) rod(route, pathMaterial, [x, y, -a * 0.133 + Math.sign(x) * 8.42], [x - 0.2, y, Math.sign(x) * 8.42], 0.031);
  }
  for (const z of [4.2, 0, -4.2]) {
    for (const a of signs) rod(route, pathMaterial, [a * 0.13, y, z + 0.2], [0, y, z], 0.03);
  }
}

const builders: Record<ExtraArchKliId, { build: Builder; scale: number; camera: Vec3; target: Vec3 }> = {
  solomon_mechonah: { build: buildMechonah, scale: AMAH, camera: [3.5, 2.9, 3.75], target: [0, 1.07, 0] },
  mishkan_bronze_altar: { build: buildMishkanAltar, scale: AMAH, camera: [3.75, 2.65, 3.6], target: [0, 0.92, 0] },
  yachin_boaz: { build: buildPillars, scale: AMAH * 0.2, camera: [3.3, 1.79, 2.15], target: [0, 1.12, 0] },
  nisuch_sefalim: { build: buildShitin, scale: AMAH * 0.32, camera: [-3, 2.32, 2.8], target: [-0.12, 1.29, 0.03] },
  double_paroches: { build: buildParoches, scale: AMAH * 0.135, camera: [4.45, 2.65, 3.05], target: [0, 1.3, 0] },
};

/**
 * Register the attached part groups directly: they live in metres, with amos geometry
 * scaled on their children. The consumer owns registered geometries, material clones,
 * instances and effects. disposeExtras releases the original per-vessel finishes only.
 */
export function buildExtraArchVessel(
  id: ExtraArchKliId, materials: MaterialLibrary, registerPart: RegisterPart, addEffect: AddEffect,
): ExtraArchVessel {
  const studio = new ArchitectureBuild(materials);
  const { build, scale, camera, target } = builders[id];
  studio.root.name = id;
  build(studio);
  studio.register(scale, registerPart, addEffect);
  const bounds = new THREE.Box3().setFromObject(studio.root);
  const size = bounds.getSize(new THREE.Vector3());
  return {
    root: studio.root,
    radius: Math.hypot(Math.max(Math.abs(bounds.min.x), bounds.max.x), Math.max(Math.abs(bounds.min.z), bounds.max.z)),
    height: size.y,
    defaultCamera: camera,
    defaultTarget: target,
    disposeExtras() {
      for (const material of studio.sourceMaterials) material.dispose();
      studio.sourceMaterials.length = 0;
    },
  };
}
