/**
 * Keilim Studio · Archaeology pack (Archaeological Context).
 *
 *  - `soreg_warning_stone`     Greek warning stone of the Soreg, with the 1935 fragment
 *  - `shiloach_inscription`    Six-line Ktav Ivri inscription from the Shiloach tunnel
 *  - `beqa_weight`             First Temple domed stone weight inscribed בקע in mirror script
 *  - `tyropoeon_gold_bell`     Small gold bell from the Second Temple drainage channel
 *  - `trumpeting_stone_studio` “To the place of trumpeting” parapet stone from the southwest corner
 *
 * These are replicas of finds, shown beside the Torah sources and never in place of them.
 * Where a size, weight or alloy is not published in the sources we read, the studio says the
 * model is illustrative instead of inventing a number.
 *
 * Inscriptions are cut procedurally into DataTextures from stroke tables (no fonts, so the
 * letters render the same everywhere, including Ktav Ivri, which most system fonts lack).
 * Every part is built in metres and registered at scale 1. No dynamic lights. Every new
 * `MeshStandardMaterial` defines `TB_NO_POINT_LIGHTS` and opaque meshes are `FrontSide`.
 * Every `he` string is pure Hebrew.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Vec3 } from '../data/dimensions';
import type { AnimatedEffect } from '../materials/shaders';
import type { MaterialLibrary } from '../materials/textures';
import type { BilingualText, InspectableKliMeta, KliPartInfo } from './keilimInspector';
import { at, mesh, ring, rod, tube } from './sacredVessels';

// ---------------------------------------------------------------------------
// Public contract
// ---------------------------------------------------------------------------

export const ARCHAEOLOGY_KEILIM_IDS = [
  'soreg_warning_stone',
  'shiloach_inscription',
  'beqa_weight',
  'tyropoeon_gold_bell',
  'trumpeting_stone_studio',
  'magdala_stone_studio',
] as const;

export type ArchaeologyKliId = typeof ARCHAEOLOGY_KEILIM_IDS[number];

export type ArchaeologyKliMeta = Omit<InspectableKliMeta, 'id'> & { readonly id: ArchaeologyKliId };

const label = (en: string, he: string): BilingualText => ({ en, he });

const soregCitation = label('Middos 2:3 · Keilim 1:8 · Josephus, Wars 5.5.2', 'מדות ב׳, ג׳ · כלים א׳, ח׳ · מלחמות היהודים ה׳, ה׳, ב׳');
const shiloachCitation = label('Melachim II 20:20 · Divrei HaYamim II 32:30', 'מלכים ב׳ כ׳, כ׳ · דברי הימים ב׳ ל״ב, ל׳');
const beqaCitation = label('Shemos 38:26 · Shemos 30:13', 'שמות ל״ח, כ״ו · שמות ל׳, י״ג');
const bellCitation = label('Shemos 28:33–35', 'שמות כ״ח, ל״ג–ל״ה');
const trumpetCitation = label('Shabbos 35b · Sukkah 53b', 'שבת ל״ה ע״ב · סוכה נ״ג ע״ב');
const displayAid = label('Display aid', 'עזר תצוגה');

export const ARCHAEOLOGY_KEILIM_META: Record<ArchaeologyKliId, ArchaeologyKliMeta> = {
  soreg_warning_stone: {
    id: 'soreg_warning_stone', sourceId: 'soreg_warning_stone',
    title: label('Soreg Warning Stone · Greek Inscription', 'אבן האזהרה של הסורג · כתובת יוונית'),
    shortTitle: label('Soreg Warning Stone', 'אבן האזהרה'),
    subtitle: label('Archaeological Context · the fence that non-Jews could not pass', 'הקשר ארכאולוגי · הגדר שנכרים לא עברו אותה'),
    measure: label('Seven lines of Greek · proportions illustrative', 'שבע שורות ביוונית · היחסים להמחשה'),
    summary: label(
      'A dressed limestone block carries a Greek warning in seven lines: no foreigner may pass the balustrade and enclosure around the Sanctuary, and whoever is caught bears the blame for the death that follows. One complete stone (found 1871, now in Istanbul) and one fragment (found 1935–36, now in Jerusalem) survive, and both are in Greek. Josephus also mentions stones in Latin letters; none has been found. Proportions and drafting are illustrative.',
      'גוש אבן גיר מסותת נושא אזהרה ביוונית בשבע שורות: לא ייכנס נכרי פנימה מן הגדר והסורג שסביב המקדש, ומי שייתפס — דמו בראשו על המוות שיבוא אחריו. נשתמרו אבן שלמה אחת, שנמצאה בשנת 1871 ונמצאת כיום באיסטנבול, ושבר אחד שנמצא בשנים 1935–1936 ונמצא כיום בירושלים. שתיהן ביוונית. יוסף בן מתתיהו מזכיר גם אבנים בכתב רומי, ואף אחת מהן לא נמצאה. היחסים והסיתות להמחשה.',
    ),
    citation: soregCitation,
  },
  shiloach_inscription: {
    id: 'shiloach_inscription', sourceId: 'shiloach_inscription',
    title: label('Shiloach Tunnel Inscription · Ktav Ivri', 'כתובת נקבת השילוח · כתב עברי קדום'),
    shortTitle: label('Shiloach Inscription', 'כתובת השילוח'),
    subtitle: label('Archaeological Context · the day the two tunnelling teams met', 'הקשר ארכאולוגי · היום שבו נפגשו שתי קבוצות החוצבים'),
    measure: label('Six lines · 1,200 amos of tunnel · 100 amos of rock overhead', 'שש שורות · אלף ומאתיים אמה של נקבה · מאה אמה של סלע מעל'),
    summary: label(
      'Six lines in Ktav Ivri, cut on the lower half of a smoothed panel on the tunnel wall, tell how the hewers dug toward each other, heard a man calling to his fellow through a fissure in the rock, and struck axe against axe. Then the water flowed from the spring to the pool, 1,200 amos. Found in 1880 and cut out in 1890, it is now in Istanbul. The letters follow a published transcription; letters it marks as lost or restored are left as broken stone. The frame, panel size and pickaxes are illustrative.',
      'שש שורות בכתב עברי קדום, חקוקות במחצית התחתונה של משטח מוחלק בדופן הנקבה, מספרות כיצד חצבו החוצבים זה לקראת זה, שמעו קול איש קורא אל רעהו דרך סדק בסלע, והכו גרזן על גרזן. אז הלכו המים מן המוצא אל הברכה, אלף ומאתיים אמה. הכתובת נמצאה בשנת 1880, נעקרה בשנת 1890 ונמצאת כיום באיסטנבול. האותיות לפי העתקה שפורסמה; אותיות שסומנו בה כאבודות או כמשוחזרות נשארו כאבן שבורה. המסגרת, מידות המשטח והמכושים להמחשה.',
    ),
    citation: shiloachCitation,
  },
  beqa_weight: {
    id: 'beqa_weight', sourceId: 'beqa_weight',
    title: label('Beqa Stone Weight · Half a Shekel', 'משקולת בקע · מחצית השקל'),
    shortTitle: label('Beqa Weight', 'משקולת בקע'),
    subtitle: label('Archaeological Context · a First Temple weight from wet-sifted fill', 'הקשר ארכאולוגי · משקולת מימי הבית הראשון מעפר שסונן'),
    measure: label('Shown greatly enlarged · half a shekel is about 5.7 g by arithmetic', 'מוצגת בהגדלה רבה · מחצית השקל כ־5.7 גרם בחשבון'),
    summary: label(
      'A small domed stone weight is incised בקע in mirror-image Ktav Ivri. Announced in 2018, it was found by a volunteer wet-sifting earth from the drainage channel excavated beneath Robinson’s Arch, so it has no layer of its own to date it. The Torah calls the half-shekel that each person gave a beqa. Its measured weight is not given here: 5.7 g is half of a shekel of 11.33 g, arithmetic only. The colour and exact form of the stone are illustrative.',
      'משקולת אבן קטנה בצורת כיפה חרוטה במילה בקע בכתב עברי קדום הפוך כבמראה. על מציאתה הודיעו בשנת 2018: מתנדב מצא אותה בסינון רטוב של עפר מתעלת הניקוז שנחפרה מתחת לקשת רובינסון, ולכן אין לה שכבה משלה לתיארוך. התורה קוראת בקע למחצית השקל שנתן כל איש. משקלה הנמדד אינו מובא כאן: 5.7 גרם הם מחצית שקל של 11.33 גרם, חשבון בלבד. גוון האבן וצורתה המדויקת להמחשה.',
    ),
    citation: beqaCitation,
  },
  tyropoeon_gold_bell: {
    id: 'tyropoeon_gold_bell', sourceId: 'tyropoeon_gold_bell',
    title: label('Gold Bell from the Drainage Channel', 'פעמון הזהב מתעלת הניקוז'),
    shortTitle: label('Gold Bell', 'פעמון הזהב'),
    subtitle: label('Archaeological Context · a Second Temple find near Robinson’s Arch', 'הקשר ארכאולוגי · ממצא מימי הבית השני ליד קשת רובינסון'),
    measure: label('Shown enlarged · size and alloy illustrative', 'מוצג בהגדלה · הגודל וההרכב להמחשה'),
    summary: label(
      'A small gold bell with a loop for sewing, announced in 2011, was found in the drainage channel beneath the main street at the foot of the Temple Mount. The excavators suggest it fell from the garment of a high Jerusalem official. They write that it cannot be known whether it belonged to a Kohen Gadol, though the possibility is not ruled out. It recalls the bells on the hem of the Me’il without being identified with them. The X-Ray view shows the clapper inside.',
      'פעמון זהב קטן ובו לולאה לתפירה, שעל מציאתו הודיעו בשנת 2011, נמצא בתעלת הניקוז שמתחת לרחוב הראשי למרגלות הר הבית. החופרים משערים שנשר מבגדו של אדם רם מעלה בירושלים. לדבריהם אין לדעת אם היה שייך לכהן גדול, אף שאין לשלול זאת. הוא מזכיר את הפעמונים שבשולי המעיל, אך אינו מזוהה עמם. במבט שקוף נראה העינבל שבתוכו.',
    ),
    citation: bellCitation,
  },
  magdala_stone_studio: {
    id: 'magdala_stone_studio', sourceId: 'magdala_stone',
    title: label('Magdala Stone Replica', 'העתק אבן מגדל'),
    shortTitle: label('Magdala Stone', 'אבן מגדל'),
    subtitle: label('Archaeological Context · Migdal, Galilee', 'הקשר ארכאולוגי · מגדל שבגליל'),
    measure: label('About 0.6 × 0.5 × 0.4 m', 'כ־0.6 × 0.5 × 0.4 מטרים'),
    summary: label(
      'Found in 2009, this carved limestone predates 70 CE. The reliefs are illustrative. Whether the artist saw the Temple remains uncertain, and the carving cannot settle the debate over the shape of the Menorah branches.',
      'אבן הגיר המגולפת נמצאה בשנת 2009 וזמנה קודם לשנת 70 לספירה. התבליטים להמחשה. אין ודאות שהאומן ראה את המקדש ואין בתבליט הכרעה במחלוקת על צורת קני המנורה.',
    ),
    citation: label('Shemos 25:31–40 · Menachos 28b', 'שמות כ״ה, ל״א–מ׳ · מנחות כ״ח ע״ב'),
  },
  trumpeting_stone_studio: {
    id: 'trumpeting_stone_studio', sourceId: 'trumpeting_place_stone',
    title: label('“To the Place of Trumpeting” Corner Stone', 'אבן ״לבית התקיעה״ מפינת ההר'),
    shortTitle: label('Place of Trumpeting', 'לבית התקיעה'),
    subtitle: label('Archaeological Context · a parapet stone from the southwest corner', 'הקשר ארכאולוגי · אבן מעקה מהפינה הדרומית־מערבית'),
    measure: label('Inscription לבית התקיעה להכ…\u200F · proportions illustrative', 'הכתובת ״לבית התקיעה להכ…״ · היחסים להמחשה'),
    summary: label(
      'Benjamin Mazar’s excavation found this drafted-margin stone in 1968 on the Herodian street below the southwest corner of the Temple Mount; it is thought to have fallen from the top of the corner. A recess is cut into it, and its face carries the Hebrew words “to the place of trumpeting to …”. The stone breaks after להכ; completing the word, for example as להכריז, “to announce”, is a scholarly proposal and is not carved here. Chazal describe the blasts that announced the coming and going of Shabbos. Size and recess depth are illustrative.',
      'בחפירות בנימין מזר נמצאה בשנת 1968 אבן זו, מסותתת בשוליים ובזיז, על הרחוב ההרודיאני שלמרגלות הפינה הדרומית־מערבית של הר הבית; משערים שנפלה מראש הפינה. בתוכה חצוב שקע, ועל פניה הכתובת ״לבית התקיעה להכ…״. האבן נשברת אחרי האותיות להכ; השלמת המילה, למשל ״להכריז״, היא הצעה של חוקרים ואינה חקוקה כאן. חז״ל מתארים את התקיעות שבישרו את כניסת השבת ואת יציאתה. המידות ועומק השקע להמחשה.',
    ),
    citation: trumpetCitation,
  },
};

type RegisterPart = (info: KliPartInfo, object: THREE.Object3D) => void;

export function buildArchaeologyArtifact(
  id: ArchaeologyKliId,
  materials: MaterialLibrary,
  registerPart: RegisterPart,
  _addEffect: (eff: AnimatedEffect) => void,
): {
  root: THREE.Group;
  radius: number;
  height: number;
  defaultCamera: readonly [number, number, number];
  defaultTarget: readonly [number, number, number];
  disposeExtras?: () => void;
} {
  const build = new ArchaeologyBuild(materials);
  build.root.name = `keilim-archaeology-${id}`;
  let layout: Layout;
  switch (id) {
    case 'soreg_warning_stone': layout = buildSoregStone(build); break;
    case 'shiloach_inscription': layout = buildShiloach(build); break;
    case 'beqa_weight': layout = buildBeqa(build); break;
    case 'tyropoeon_gold_bell': layout = buildGoldBell(build); break;
    case 'magdala_stone_studio': layout = buildMagdalaStone(build); break;
    case 'trumpeting_stone_studio': layout = buildTrumpetingStone(build); break;
  }
  build.register(registerPart);
  return {
    root: build.root,
    radius: layout.radius,
    height: layout.height,
    defaultCamera: layout.camera,
    defaultTarget: layout.target,
    disposeExtras: () => build.dispose(),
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

type Mat = THREE.Material;
type RGB = readonly [number, number, number];

const tau = 2 * Math.PI;
const origin: Vec3 = [0, 0, 0];
const range = (count: number) => Array.from({ length: count }, (_, index) => index);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

function partInfo(
  id: string, name: BilingualText, measure: BilingualText, detail: BilingualText, citation: BilingualText,
  explodeOffset: readonly [number, number, number], xrayShell = false,
): KliPartInfo {
  return { id, name, measure, detail, citation, explodeOffset, xrayShell };
}

/** Repeatable lattice noise in [-1, 1], smooth in all three axes. */
function hash3(x: number, y: number, z: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return 2 * (s - Math.floor(s)) - 1;
}
function noise3(x: number, y: number, z: number, seed: number): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - ix, y - iy, z - iz];
  const [ux, uy, uz] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)];
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const corner = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz, seed);
  return lerp(
    lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), ux), lerp(corner(0, 1, 0), corner(1, 1, 0), ux), uy),
    lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), ux), lerp(corner(0, 1, 1), corner(1, 1, 1), ux), uy),
    uz,
  );
}
function fbm(x: number, y: number, z: number, seed: number): number {
  return 0.6 * noise3(x, y, z, seed) + 0.3 * noise3(x * 2.1, y * 2.1, z * 2.1, seed + 3) + 0.1 * noise3(x * 4.3, y * 4.3, z * 4.3, seed + 7);
}

/** A 256 × 256 table of random values, filled once, for fast 2D noise in texture bakes. */
let lattice: Float32Array | null = null;
function lattice2(): Float32Array {
  if (lattice) return lattice;
  lattice = new Float32Array(256 * 256);
  let seed = 1234567;
  for (let i = 0; i < lattice.length; i++) {
    seed = (seed * 16807) % 2147483647;
    lattice[i] = (2 * seed) / 2147483647 - 1;
  }
  return lattice;
}
/** Smooth value noise in [-1, 1] from the table; `seed` shifts to an unrelated region. */
function noise2(x: number, y: number, seed: number): number {
  const t = lattice2();
  x += seed * 37.1;
  y += seed * 17.3;
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy];
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ix & 255;
  const x1 = (ix + 1) & 255;
  const y0 = (iy & 255) << 8;
  const y1 = ((iy + 1) & 255) << 8;
  const a = t[y0 + x0]! + (t[y0 + x1]! - t[y0 + x0]!) * ux;
  const b = t[y1 + x0]! + (t[y1 + x1]! - t[y1 + x0]!) * ux;
  return a + (b - a) * uy;
}
function fbm2(x: number, y: number, seed: number): number {
  return 0.6 * noise2(x, y, seed) + 0.3 * noise2(x * 2.1, y * 2.1, seed + 3) + 0.1 * noise2(x * 4.3, y * 4.3, seed + 7);
}

/** A slow field sampled on a coarse grid over u, v in 0..1 and read back bilinearly: a texture bake calls it per texel. */
function gridded(n: number, field: (u: number, v: number) => number): (u: number, v: number) => number {
  const grid = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) grid[j * (n + 1) + i] = field(i / n, j / n);
  return (u, v) => {
    const x = clamp01(u) * n;
    const y = clamp01(v) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const j = Math.min(n - 1, Math.floor(y));
    const [fx, fy] = [x - i, y - j];
    const k = j * (n + 1) + i;
    const a = grid[k]! + (grid[k + 1]! - grid[k]!) * fx;
    const b = grid[k + n + 1]! + (grid[k + n + 2]! - grid[k + n + 1]!) * fx;
    return a + (b - a) * fy;
  };
}

/**
 * Move every vertex by a smooth function of its position, so duplicated seam vertices stay joined.
 * `keep` returns 0 where the surface must stay put (for example under an inscription) and 1 elsewhere.
 */
function weather(
  geometry: THREE.BufferGeometry, amplitude: number, frequency: number, seed: number,
  keep: (x: number, y: number, z: number) => number = () => 1,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const a = amplitude * keep(x, y, z);
    position.setXYZ(
      i,
      x + a * fbm(x * frequency, y * frequency, z * frequency, seed),
      y + a * fbm(x * frequency, y * frequency, z * frequency, seed + 11),
      z + a * fbm(x * frequency, y * frequency, z * frequency, seed + 23),
    );
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** A dressed block with softened arrises, chipped only along its edges. */
function ashlar(size: Vec3, bevel: number, chip: number, seed: number, segments = 4): THREE.BufferGeometry {
  const geometry = new RoundedBoxGeometry(size[0], size[1], size[2], segments, bevel);
  if (chip <= 0) return geometry;
  const [hx, hy, hz] = size.map((s) => s / 2) as [number, number, number];
  // Only the vertices near an arris move; flat faces stay flat for the inscription.
  return weather(geometry, chip, 9, seed, (x, y, z) => {
    const near = [hx - Math.abs(x), hy - Math.abs(y), hz - Math.abs(z)].filter((d) => d < bevel * 1.5).length;
    return near >= 2 ? 1 : 0;
  });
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
  const inverse = group.matrixWorld.clone().invert();
  for (const [material, objects] of batches) {
    if (objects.length < 2) continue;
    const indexed = objects.every((object) => object.geometry.index !== null);
    const geometries = objects.map((object) => {
      const { geometry } = object;
      const copy = !indexed && geometry.index ? geometry.toNonIndexed() : geometry.clone();
      return copy.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
    });
    // mergeGeometries needs the same attribute set on every piece.
    const names = geometries.map((g) => Object.keys(g.attributes).sort().join(','));
    if (names.some((n) => n !== names[0])) {
      for (const geometry of geometries) geometry.dispose();
      continue;
    }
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

function place(p: Vec3, rotation: Vec3 = origin, scale: Vec3 = [1, 1, 1]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale),
  );
}

class ArchaeologyBuild {
  readonly root = new THREE.Group();
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly staging: { info: KliPartInfo; shape: THREE.Group }[] = [];

  readonly lib: MaterialLibrary;

  constructor(lib: MaterialLibrary) {
    this.lib = lib;
  }

  std(parameters: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ ...parameters, side: THREE.FrontSide });
    material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    this.ownedMaterials.push(material);
    return material;
  }

  stone(color: number, roughness = 0.88): THREE.MeshStandardMaterial {
    return this.std({ color, roughness, metalness: 0 });
  }

  metal(color: number, roughness: number, metalness = 0.95): THREE.MeshStandardMaterial {
    return this.std({ color, roughness, metalness });
  }

  /** A carved face: the stone colour lives in the map and the cut depth in the bump map. */
  carved(carving: Carving, look: Look, bumpScale = 2.4): THREE.MeshStandardMaterial {
    const { map, bump } = carving.textures(look);
    this.ownedTextures.push(map, bump);
    return this.std({
      map, bumpMap: bump, bumpScale, roughness: look.roughness ?? 0.86, metalness: look.metalness ?? 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
  }

  part(info: KliPartInfo): THREE.Group {
    const shape = new THREE.Group();
    this.staging.push({ info, shape });
    return shape;
  }

  register(registerPart: RegisterPart): void {
    for (const { info, shape } of this.staging) {
      batched(shape);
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
// Procedural inscriptions
// ---------------------------------------------------------------------------

/**
 * Letters as a mason cuts them: strokes on a field 4 wide and 6 high (y up), joined by spaces
 * between points and by `|` between strokes. Tails may run below 0 and heads above 6.
 */
type GlyphTable = Readonly<Record<string, string>>;

/** Greek capitals, copied from the Soreg stone texture in templeEras.ts. */
const GREEK: GlyphTable = {
  Α: '0 0 2 6 4 0|.7 2 3.3 2', Β: '0 0 0 6 2.6 6 3.4 5.2 3.4 3.8 2.6 3 0 3|2.6 3 3.8 2.2 3.8 .8 2.8 0 0 0', Γ: '0 0 0 6 3.6 6', Δ: '0 0 2 6 4 0 0 0', Ε: '3.6 0 0 0 0 6 3.6 6|0 3 3 3',
  Η: '0 0 0 6|4 0 4 6|0 3 4 3', Θ: '1.2 0 0 1.4 0 4.6 1.2 6 2.8 6 4 4.6 4 1.4 2.8 0 1.2 0|1.2 3 2.8 3', Ι: '2 0 2 6', Κ: '0 0 0 6|3.8 6 0 2.6|1.3 3.7 4 0', Λ: '0 0 2 6 4 0', Μ: '0 0 .4 6 2 2.4 3.6 6 4 0',
  Ν: '0 0 0 6 4 0 4 6', Ξ: '0 6 4 6|.6 3 3.4 3|0 0 4 0', Ο: '1.2 0 0 1.4 0 4.6 1.2 6 2.8 6 4 4.6 4 1.4 2.8 0 1.2 0', Π: '0 0 0 6 4 6 4 0', Ρ: '0 0 0 6 2.8 6 3.8 5.2 3.8 3.7 2.8 2.9 0 2.9', Σ: '3.8 6 .2 6 2.2 3 .2 0 3.8 0',
  Τ: '0 6 4 6|2 6 2 0', Υ: '0 6 2 3 4 6|2 3 2 0', Φ: '2 6.4 2 -.4|1.2 1.2 .2 2.2 .2 3.8 1.2 4.8 2.8 4.8 3.8 3.8 3.8 2.2 2.8 1.2 1.2 1.2', Ω: '0 0 1.2 0 0 2.4 0 4.6 1.2 6 2.8 6 4 4.6 4 2.4 2.8 0 4 0',
};

/** The seven lines of the complete warning stone, copied from templeEras.ts. */
const GREEK_WARNING_LINES: readonly string[] = ['ΜΗΘΕΝΑΑΛΛΟΓΕΝΗΕΙΣΠΟ', 'ΡΕΥΕΣΘΑΙΕΝΤΟΣΤΟΥΠΕ', 'ΡΙΤΟΙΕΡΟΝΤΡΥΦΑΚΤΟΥΚΑΙ', 'ΠΕΡΙΒΟΛΟΥΟΣΔΑΝΛΗ', 'ΦΘΗΕΑΥΤΩΙΑΙΤΙΟΣΕΣ', 'ΤΑΙΔΙΑΤΟΕΞΑΚΟΛΟΥ', 'ΘΕΙΝΘΑΝΑΤΟΝ'];

/** Ktav Ivri letters in the forms of the eighth- and seventh-century Judean inscriptions, facing left. */
const KTAV_IVRI: GlyphTable = {
  א: '1.2 -0.4 2.9 6.2|4 5.4 0.3 3.9 4 2.4',
  ב: '3.4 6 0.8 5 3.4 3.8 3.4 6|3.4 3.8 3.2 0.6 1.4 -1',
  ג: '0.4 -0.6 2.6 6 3.6 3.2',
  ד: '3.4 6 0.4 4.2 3.2 2.6 3.4 6|3.2 2.6 3.5 0.4',
  ה: '3.4 -0.8 3.4 6|3.4 6 0.2 6|3.4 4.2 0.4 4.2|3.4 2.4 0.6 2.4',
  ו: '2.2 -1 2.2 3.8|2.2 3.8 0.6 6|2.2 3.8 3.3 4.4 3.6 6',
  ז: '0.4 5.4 3.6 6|3.4 6 0.6 0|0.4 0 3.6 0.6',
  ח: '0.6 -0.4 0.6 6|3.4 -0.4 3.4 6|0.6 4.6 3.4 4.6|0.6 2.6 3.4 2.6|0.6 0.8 3.4 0.8',
  י: '3.4 6.2 0.8 4.8 3.4 3.4 0.8 2.2|3.4 4.8 3.8 3.4',
  כ: '3 -0.8 3 3.6|3 3.6 0.4 6|3 3.6 1.9 6.2|3 3.6 3.8 6',
  ל: '1.2 6.4 1 1.4 1.8 0 3.4 0.6',
  מ: '0.2 4.2 1 6 1.8 4.4 2.6 6 3.4 4.6 3.2 -1',
  נ: '0.6 4.6 1.6 6 2.4 4.4 3.2 -1',
  ס: '2 -0.6 2 6|0.4 5 3.6 5.4|0.4 3.2 3.6 3.6|0.4 1.4 3.6 1.8',
  ע: '2 4.6 3 4.2 3.4 3.2 3 2.2 2 1.8 1 2.2 0.6 3.2 1 4.2 2 4.6',
  פ: '3.4 -0.8 3.4 4.6 2.2 6 0.8 5.2',
  צ: '3.4 -0.8 3.4 4.4 0.8 6|3.4 4.4 1.4 3',
  ק: '2 -1 2 6.2|2 6 0.6 5.2 0.6 3.8 2 3 3.4 3.8 3.4 5.2 2 6',
  ר: '3.2 6 0.6 5 3.2 3.6|3.2 6 3.2 -0.8',
  ש: '0 6 1 2.8 2 4.8 3 2.8 4 6',
  ת: '0.4 5.4 3.6 0.8|0.6 1.2 3.4 5.8',
};

/** Square Hebrew letters as on the Herodian stone, x-height 0 to 5, with the lamed rising higher. */
const SQUARE_HEBREW: GlyphTable = {
  ל: '0.4 7 0.4 5.4|0.4 5.4 3.4 5 3.2 3 1.2 0',
  ב: '0.4 5 3.2 5 3.2 0.6|0.2 0.6 3.8 0.6',
  י: '1.4 5 2.4 5 2.4 3.4',
  ת: '0.2 5 3.4 5 3.4 0|1 5 1 0.2 0.4 0',
  ה: '0.2 5 3.6 5 3.6 0|0.9 3.4 0.9 0',
  ק: '0.2 5 3.6 5 3.6 2.2|0.9 3.6 0.9 -1.6',
  ע: '3.6 5 2.6 0.6 0.4 0.4|0.6 5 2.2 2',
  כ: '0.2 5 3.2 5 3.6 4.2 3.6 1 3.2 0.4 0.2 0.4',
};

/** Paleo-Hebrew has no final forms. */
const FINALS: Readonly<Record<string, string>> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/**
 * The six lines of the Shiloach inscription after the transcription on Hebrew Wikisource
 * (“כתובת השילוח”, section “הכתובת בציטוט מדויק, כצורתו”), with `#` for every letter that page
 * marks as lost or restored, so only letters it prints as preserved are cut. Pass #4 compared every
 * line, word division and lacuna against that page's “exact shape” block (line 2 ends in a qof, line 3
 * opens with an alef, and each `#` run sits where the page prints `[----?]`, `[..?]`, `[מ .ו]`,
 * `[---?]` or `[-?]`), and the reading against its prose editions and the Hebrew Wikipedia
 * article (line 3 divided as “ובים / הנקבה”; line 6 ends `החצב`, the mem lost). No letter changed.
 * The edition itself (KAI 189, Ahituv, Echoes from the Past) was not readable from here, so confirm
 * the lacunae there before treating them as final.
 * Line 3 opens with a lost letter: the page prints only the alef of what is usually read קרא, with
 * the resh restored in brackets, so the resh stays a cell of broken stone (`#`) and is not cut.
 */
const SHILOACH_LINES: readonly string[] = [
  '##הנקבה.וזה.היה.דבר.הנקבה.בעוד##',
  'הגרזנ.אש.אל.רעו.ובעוד.שלש.אמת.להנ####ע.קל.אש.ק',
  '#א.אל.רעו.כי.הית.זדה.בצר.מימנ.ו###.ובימ ה',
  'נקבה.הכו.החצבמ.אש.לקרת.רעו.גרזנ.על #רזנ.וילכו.',
  'המימ.מנ.המוצא.אל.הברכה.במאתי###אלפ.אמה.ומ',
  'ת.אמה.היה.גבה.הצר.על.ראש.החצב',
];

interface Look {
  /** Stone colour at a texel (u, v in 0..1) before shading, written into `out`. */
  readonly tone: (u: number, v: number, out: [number, number, number]) => void;
  /** Colour left in the bottom of the cuts (paint, grime), mixed by depth. */
  readonly groove: RGB;
  /** Colour of spalled, broken surface. */
  readonly loss?: RGB;
  readonly roughness?: number;
  readonly metalness?: number;
}

interface TextOptions {
  readonly glyphs: GlyphTable;
  readonly rtl: boolean;
  /** Draw each letter reversed, as on a seal or a mirror-script weight. */
  readonly mirror?: boolean;
  /** Margin in texels around the text block. */
  readonly margin: number;
  /** Height of one glyph unit over its width. */
  readonly aspect: number;
  /** Half-width of the chisel cut, in glyph units. */
  readonly pen: number;
  /** Space between letters, in glyph units. */
  readonly tracking?: number;
  readonly ascent?: number;
  readonly descent?: number;
  readonly leading?: number;
  readonly seed?: number;
}

/** A field of chisel cuts and spalls that becomes a colour map and a bump map. */
class Carving {
  readonly cut: Float32Array;
  readonly loss: Float32Array;

  constructor(readonly w: number, readonly h: number) {
    this.cut = new Float32Array(w * h);
    this.loss = new Float32Array(w * h);
  }

  /** One V-shaped chisel cut from a to b, in texels (y up). */
  stroke(ax: number, ay: number, bx: number, by: number, radius: number): void {
    const { w, h, cut } = this;
    const [dx, dy] = [bx - ax, by - ay];
    const square = Math.max(1e-6, dx * dx + dy * dy);
    const pad = radius + 2;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - pad)); y <= Math.min(h - 1, Math.ceil(Math.max(ay, by) + pad)); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - pad)); x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx) + pad)); x++) {
        const t = clamp01(((x - ax) * dx + (y - ay) * dy) / square);
        const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
        const depth = clamp01(1 - d / radius);
        if (depth > cut[y * w + x]!) cut[y * w + x] = depth;
      }
    }
  }

  glyph(strokes: string, ox: number, oy: number, sx: number, sy: number, radius: number, mirror: boolean): void {
    for (const stroke of strokes.split('|')) {
      const p = stroke.trim().split(/\s+/).map(Number);
      const point = (k: number): [number, number] => [ox + (mirror ? 4 - p[k]! : p[k]!) * sx, oy + p[k + 1]! * sy];
      if (p.length === 2) {
        const [x, y] = point(0);
        this.stroke(x, y, x, y, radius);
      }
      for (let k = 0; k + 3 < p.length; k += 2) {
        const [[ax, ay], [bx, by]] = [point(k), point(k + 2)];
        this.stroke(ax, ay, bx, by, radius);
      }
    }
  }

  /** A word divider: a small drilled point. */
  dot(x: number, y: number, radius: number): void {
    this.stroke(x, y, x, y, radius * 1.25);
  }

  /** Broken, spalled stone where letters are lost, with a ragged edge. */
  spall(x0: number, y0: number, x1: number, y1: number, seed: number): void {
    const { w, h, loss } = this;
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const [rx, ry] = [Math.max(4, (x1 - x0) / 2), Math.max(4, (y1 - y0) / 2)];
    for (let y = Math.max(0, Math.floor(cy - ry * 1.4)); y <= Math.min(h - 1, Math.ceil(cy + ry * 1.4)); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx * 1.4)); x <= Math.min(w - 1, Math.ceil(cx + rx * 1.4)); x++) {
        const r = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const ragged = 1 + 0.28 * fbm2(x * 0.06, y * 0.06, seed);
        const v = 1 - smooth(0.82, 1.0, r / ragged);
        if (v > loss[y * w + x]!) loss[y * w + x] = v;
      }
    }
  }

  /** Cut lines of text, fitted into the field. `.` is a word divider and `#` a lost letter. */
  text(lines: readonly string[], o: TextOptions): void {
    const tracking = o.tracking ?? 1.3;
    const ascent = o.ascent ?? 6.6;
    const descent = o.descent ?? 1.4;
    const leading = o.leading ?? 1.6;
    const extent = (ch: string): readonly [number, number] => {
      const strokes = o.glyphs[ch];
      if (!strokes) return [0, 4];
      const xs = strokes.split('|').flatMap((stroke) => stroke.trim().split(/\s+/).map(Number).filter((_, k) => k % 2 === 0));
      const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
      return o.mirror ? [4 - hi, 4 - lo] : [lo, hi];
    };
    // Narrow letters such as yod and iota take less room, as a mason would space them.
    const advance = (raw: string) => {
      const ch = FINALS[raw] ?? raw;
      if (ch === '.') return 2.2;
      if (ch === ' ') return 2.6;
      if (ch === '#') return 3.6 + tracking;
      const [lo, hi] = extent(ch);
      return Math.max(1.4, hi - lo) + tracking;
    };
    const widths = lines.map((line) => [...line].reduce((sum, ch) => sum + advance(ch), 0) - tracking);
    const rowUnits = ascent + descent + leading;
    const sx = Math.min(
      (this.w - 2 * o.margin) / Math.max(...widths),
      (this.h - 2 * o.margin) / ((lines.length * rowUnits - leading) * o.aspect),
    );
    const sy = sx * o.aspect;
    const radius = o.pen * sx;
    const blockHeight = (lines.length * rowUnits - leading) * sy;
    const top = (this.h + blockHeight) / 2;
    lines.forEach((line, row) => {
      const baseline = top - (row * rowUnits + ascent) * sy;
      let cursor = o.rtl ? this.w - o.margin : o.margin;
      let lostFrom: number | null = null;
      const flushLoss = (to: number) => {
        if (lostFrom === null) return;
        const [a, b] = [Math.min(lostFrom, to), Math.max(lostFrom, to)];
        this.spall(a, baseline - descent * 0.6 * sy, b, baseline + ascent * 0.95 * sy, (o.seed ?? 1) + row * 3.7 + a * 0.01);
        lostFrom = null;
      };
      for (const raw of line) {
        const ch = FINALS[raw] ?? raw;
        const step = advance(ch) * sx;
        const left = o.rtl ? cursor - step : cursor;
        if (ch === '#') {
          lostFrom ??= o.rtl ? cursor : left;
        } else {
          flushLoss(o.rtl ? cursor : left);
          if (ch === '.') this.dot(left + step / 2 - (o.rtl ? -0.3 : 0.3) * sx, baseline + 2.2 * sy, radius);
          else if (ch !== ' ') {
            const strokes = o.glyphs[ch];
            if (!strokes) throw new Error(`Missing glyph ${ch}`);
            const [lo, hi] = extent(ch);
            const inset = (Math.max(1.4, hi - lo) - (hi - lo)) / 2 - lo;
            this.glyph(strokes, (o.rtl ? left + tracking * sx : left) + inset * sx, baseline, sx, sy, radius, o.mirror ?? false);
          }
        }
        cursor = o.rtl ? cursor - step : cursor + step;
      }
      flushLoss(cursor);
    });
  }

  /** Bake colour and height. Light falls from the upper left, as in a museum case. */
  textures(look: Look): { map: THREE.DataTexture; bump: THREE.DataTexture } {
    const { w, h, cut, loss } = this;
    const height = new Float32Array(w * h);
    const table = lattice2();
    // The broad undulation varies over about ten texels, so a grid every four texels holds it.
    const cells = Math.ceil(Math.max(w, h) / 4);
    const swell = gridded(cells, (u, v) => fbm2(u * cells * 0.36, v * cells * 0.36, 4));
    const side = cells * 4;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        // Broad undulation plus a per-texel speck for the crystalline grain of the stone.
        const grain = 0.05 * swell(x / side, y / side) + 0.018 * table[(x * 31 + y * 1031) & 65535]!;
        const l = loss[i]!;
        const pits = l > 0 ? l * (0.55 + 0.35 * fbm2(x * 0.2, y * 0.2, 6)) : 0;
        height[i] = -cut[i]! * 0.9 - pits + grain;
      }
    }
    const colour = new Uint8Array(w * h * 4);
    const bump = new Uint8Array(w * h * 4);
    const tone: [number, number, number] = [0, 0, 0];
    const len = Math.hypot(-0.55, 0.65, 0.52);
    const [lx, ly, lz] = [-0.55 / len, 0.65 / len, 0.52 / len];
    const [lr, lg, lb] = look.loss ?? [0.62, 0.58, 0.5];
    const [gr, gg, gb] = look.groove;
    for (let y = 0; y < h; y++) {
      const up = y < h - 1 ? w : 0;
      const down = y > 0 ? -w : 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        look.tone(x / (w - 1), y / (h - 1), tone);
        const [r0, g0, b0] = tone;
        const c = cut[i]!;
        const l = loss[i]!;
        const nx = -(height[x < w - 1 ? i + 1 : i]! - height[x > 0 ? i - 1 : i]!) * 2.2;
        const ny = -(height[i + up]! - height[i + down]!) * 2.2;
        const nl = Math.sqrt(nx * nx + ny * ny + 1);
        const lambert = 0.55 + (0.45 * Math.max(0, (nx * lx + ny * ly + lz) / nl)) / lz;
        const inCut = smooth(0.05, 0.6, c);
        const shade = lambert * (1 - 0.35 * inCut - 0.15 * l);
        const keep = (1 - inCut * 0.85) * (1 - l * 0.6);
        const k = i * 4;
        colour[k] = Math.round(255 * clamp01((r0 * keep + gr * inCut * 0.85 * (1 - l * 0.6) + lr * l * 0.6) * shade));
        colour[k + 1] = Math.round(255 * clamp01((g0 * keep + gg * inCut * 0.85 * (1 - l * 0.6) + lg * l * 0.6) * shade));
        colour[k + 2] = Math.round(255 * clamp01((b0 * keep + gb * inCut * 0.85 * (1 - l * 0.6) + lb * l * 0.6) * shade));
        colour[k + 3] = 255;
        const hb = Math.round(255 * clamp01(0.7 + height[i]! * 0.6));
        bump[k] = hb;
        bump[k + 1] = hb;
        bump[k + 2] = hb;
        bump[k + 3] = 255;
      }
    }
    const make = (data: Uint8Array, srgb: boolean) => {
      const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
      texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      return texture;
    };
    return { map: make(colour, true), bump: make(bump, false) };
  }
}

/** Warm Jerusalem limestone with soft clouding and the faint tooling of a claw chisel. */
function limestoneTone(base: RGB, seed: number, claw = 0): Look['tone'] {
  const clouds = gridded(96, (u, v) => fbm2(u * 5, v * 5, seed));
  const wobble = gridded(128, (u, v) => noise2(u * 9, v * 9, seed));
  return (u, v, out) => {
    const cloud = 0.92 + 0.1 * clouds(u, v);
    const tool = claw ? 1 - claw * Math.max(0, Math.sin((u * 0.8 + v) * 260 + 3 * wobble(u, v))) ** 6 : 1;
    const k = cloud * tool;
    out[0] = base[0] * k;
    out[1] = base[1] * k;
    out[2] = base[2] * k;
  };
}

/** A plane facing +z whose UVs map the whole carving. */
function face(width: number, height: number): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(width, height, 1, 1);
}

/** A domed lathe whose UVs project straight down, so a top inscription is not stretched. */
function domeProfileGeometry(profile: readonly (readonly [number, number])[], segments: number, span: number): THREE.LatheGeometry {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / span, 0.5 - position.getZ(i) / span);
  }
  uv.needsUpdate = true;
  return geometry;
}

// ---------------------------------------------------------------------------
// 1 · Soreg warning stone (Greek)
// ---------------------------------------------------------------------------

const SOREG = { w: 0.9, h: 0.6, d: 0.36, plinth: 0.14, draft: 0.045, boss: 0.012 } as const;

function buildSoregStone(b: ArchaeologyBuild): Layout {
  const stoneColour: RGB = [0.86, 0.79, 0.66];
  const limestone = b.stone(0xd9c6a2);
  const plinthStone = b.stone(0x4a4642, 0.7);

  const carving = new Carving(1024, 628);
  carving.text(GREEK_WARNING_LINES, { glyphs: GREEK, rtl: false, margin: 35, aspect: 1.3, pen: 0.36, tracking: 1.0, ascent: 6.2, descent: 0.4, leading: 1.5, seed: 2 });
  const inscribed = b.carved(carving, {
    tone: limestoneTone(stoneColour, 3, 0.05),
    // Traces of red paint survive in the letters.
    groove: [0.55, 0.14, 0.09],
  });

  const y0 = SOREG.plinth;
  const front = SOREG.d / 2;

  const stele = b.part(partInfo('warning_stele',
    label('Dressed Limestone Block', 'גוש אבן גיר מסותת'),
    label('Drafted margins · weathered arrises', 'שוליים מסותתים · פינות בלויות'),
    label('A block of local limestone with a smoothed face for the text. The drafted margin and the chipped edges are illustrative; the published measurements of the stone were not used here.',
      'גוש אבן גיר מקומית ובו משטח מוחלק לכתובת. השוליים המסותתים והפינות השבורות להמחשה; מידות האבן שפורסמו לא שימשו כאן.'),
    soregCitation, [0, 0, -0.32]));
  mesh(stele, limestone, ashlar([SOREG.w, SOREG.h, SOREG.d], 0.03, 0.012, 5), [0, y0 + SOREG.h / 2, 0]);
  mesh(stele, limestone, ashlar([SOREG.w - 2 * SOREG.draft, SOREG.h - 2 * SOREG.draft, SOREG.boss * 2], 0.006, 0, 0, 2), [0, y0 + SOREG.h / 2, front]);

  const text = b.part(partInfo('greek_inscription',
    label('Greek Warning in Seven Lines', 'אזהרה ביוונית בשבע שורות'),
    label('Red paint in the letters', 'צבע אדום באותיות'),
    label('No foreigner may enter within the balustrade and enclosure around the Sanctuary; whoever is caught bears the blame for the death that follows. The Mishnah says the Chel is holier than the Temple Mount, for non-Jews may not enter it. Josephus names stones in Latin letters too; none has been found.',
      'לא ייכנס נכרי פנימה מן הגדר והסורג שסביב המקדש; מי שייתפס — דמו בראשו על המוות שיבוא אחריו. המשנה אומרת שהחיל מקודש מהר הבית, שאין נכרים נכנסים לשם. יוסף בן מתתיהו מזכיר גם אבנים בכתב רומי; אף אחת מהן לא נמצאה.'),
    label('Keilim 1:8 · Middos 2:3 · Josephus, Wars 5.5.2', 'כלים א׳, ח׳ · מדות ב׳, ג׳ · מלחמות היהודים ה׳, ה׳, ב׳'), [0, 0.04, 0.3]));
  const fieldW = SOREG.w - 2 * SOREG.draft - 0.024;
  mesh(text, inscribed, face(fieldW, fieldW * (carving.h / carving.w)), [0, y0 + SOREG.h / 2, front + SOREG.boss + 0.0015]);

  const fragment = b.part(partInfo('iliffe_fragment',
    label('Fragment Found in 1935–36', 'השבר שנמצא בשנים 1935–1936'),
    label('Second copy · Greek', 'עותק שני · ביוונית'),
    label('A broken piece of a second warning stone, found outside the Lions’ Gate and now in the Israel Museum. It is also in Greek. Its outline and the letters shown on it here are illustrative.',
      'שבר של אבן אזהרה שנייה, שנמצא מחוץ לשער האריות ונמצא כיום במוזיאון ישראל. גם הוא ביוונית. קווי המתאר שלו והאותיות המוצגות עליו להמחשה.'),
    soregCitation, [0.3, 0.12, 0.25]));
  {
    const outline = [[-0.16, -0.12], [0.02, -0.15], [0.17, -0.09], [0.19, 0.03], [0.1, 0.13], [-0.05, 0.16], [-0.18, 0.06]] as const;
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const body = new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 8 });
    weather(body, 0.008, 14, 31, (_x, _y, z) => (z > 0.1 ? 0 : 1));
    const holder = at(fragment, [0.68, SOREG.plinth + 0.17, 0.2]);
    holder.rotation.set(-0.12, -0.38, 0.06);
    mesh(holder, limestone, body, [0, 0, -0.11]);
    // The front of the fragment keeps part of the text: the left side of the upper lines.
    const facePiece = new THREE.ShapeGeometry(shape, 8);
    const position = facePiece.getAttribute('position');
    const uv = facePiece.getAttribute('uv');
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, 0.02 + (position.getX(i) + 0.2) * 1.05, 0.52 + (position.getY(i) + 0.16) * 1.4);
    }
    uv.needsUpdate = true;
    mesh(holder, inscribed, facePiece, [0, 0, 0.0115]);
    // A small mount, as in a museum case
    mesh(fragment, plinthStone, new THREE.BoxGeometry(0.34, 0.08, 0.24), [0.68, SOREG.plinth + 0.04, 0.2]);
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'),
    label('Studio mount', 'מעמד הסטודיו'),
    label('A dark plinth for the studio. It is not part of the find.', 'כן כהה לסטודיו. אינו חלק מן הממצא.'),
    displayAid, [0, -0.12, 0]));
  mesh(plinth, plinthStone, ashlar([1.72, SOREG.plinth, 0.7], 0.012, 0, 0, 2), [0.24, SOREG.plinth / 2, 0.04]);

  return { radius: 1.05, height: 0.8, camera: [0.62, 0.95, 2.55], target: [0.2, 0.38, 0] };
}

// ---------------------------------------------------------------------------
// 2 · Shiloach tunnel inscription (Ktav Ivri)
// ---------------------------------------------------------------------------

function buildShiloach(b: ArchaeologyBuild): Layout {
  const rockColour: RGB = [0.8, 0.73, 0.6];
  const bedrock = b.std({ color: 0xa48d6b, roughness: 0.96, metalness: 0, flatShading: true });
  const tablet = b.stone(0xcfbd99, 0.86);
  const frameStone = b.stone(0xe2d6bd, 0.8);
  const iron = b.metal(0x34302c, 0.62, 0.7);
  const haft = b.std({ color: 0x6e4c2c, roughness: 0.8, metalness: 0 });

  const carving = new Carving(1664, 716);
  carving.text(SHILOACH_LINES, { glyphs: KTAV_IVRI, rtl: true, margin: 32, aspect: 1.25, pen: 0.32, tracking: 1.1, ascent: 6.6, descent: 1.2, leading: 1.2, seed: 5 });
  const inscribed = b.carved(carving, {
    tone: limestoneTone(rockColour, 12, 0.04),
    groove: [0.36, 0.3, 0.22],
    loss: [0.66, 0.6, 0.5],
  }, 2.8);

  const WALL = { y: 0.1, h: 1.12, w: 1.52, d: 0.24 } as const;
  const TABLET = { w: 0.92, h: 0.74, y: 0.25 } as const;
  const tabletFront = WALL.d / 2 + 0.016;

  const rock = b.part(partInfo('tunnel_bedrock',
    label('Bedrock of the Tunnel Wall', 'סלע דופן הנקבה'),
    label('Rock-cut limestone', 'אבן גיר חצובה בסלע'),
    label('The hewers cut through the bedrock beneath the City of David from both ends at once. This block of rough rock stands for the tunnel wall; its shape is illustrative.',
      'החוצבים חצבו בסלע שמתחת לעיר דוד משני הקצוות בבת אחת. גוש הסלע המחוספס מייצג את דופן הנקבה; צורתו להמחשה.'),
    shiloachCitation, [0, 0, -0.35], false));
  {
    const block = new THREE.BoxGeometry(WALL.w, WALL.h, WALL.d, 24, 18, 4);
    weather(block, 0.05, 3.4, 17, (_x, y, z) => (z > WALL.d / 2 - 0.01 && Math.abs(y) < TABLET.h / 2 + 0.06 ? 0.25 : 1));
    mesh(rock, bedrock, block, [0, WALL.y + WALL.h / 2, 0]);
  }

  const panel = b.part(partInfo('smoothed_panel',
    label('Smoothed Panel', 'המשטח המוחלק'),
    label('Upper half left blank', 'מחציתו העליונה ריקה'),
    label('The hewers smoothed a panel on the rock and cut the text only in its lower half; the upper half stayed blank. The size of the panel here is illustrative.',
      'החוצבים החליקו משטח בסלע וחקקו את הכתובת רק במחציתו התחתונה; המחצית העליונה נשארה ריקה. מידות המשטח כאן להמחשה.'),
    shiloachCitation, [0, 0.05, 0.14]));
  mesh(panel, tablet, ashlar([TABLET.w, TABLET.h, 0.04], 0.008, 0.004, 21, 2), [0, WALL.y + TABLET.y + TABLET.h / 2, WALL.d / 2 - 0.004]);

  const text = b.part(partInfo('ktav_ivri_text',
    label('Six Lines in Ktav Ivri', 'שש שורות בכתב עברי קדום'),
    label('Words divided by points', 'המילים מופרדות בנקודות'),
    label('“[…] the tunnel. And this was the matter of the tunnel: while [the hewers swung] the axe, each toward his fellow, and while three amos were left to cut, [a voice was hea]rd, a man calling to his fellow… And on the day of the tunnelling the hewers struck, each toward his fellow, axe upon axe. And the water flowed from the spring to the pool, 1,200 amos, and 100 amos was the height of the rock above the head of the hewers.” Square brackets mark words that scholars restore; on the stone those letters are lost, and here they are left as broken stone.',
      '״[…] הנקבה. וזה היה דבר הנקבה: בעוד [החוצבים מניפים] את הגרזן איש אל רעו, ובעוד שלוש אמות להנ[קב נשמ]ע קול איש קורא אל רעו… וביום הנקבה הכו החוצבים איש לקראת רעו, גרזן על גרזן. וילכו המים מן המוצא אל הברכה במאתי[ים ו]אלף אמה, ומאת אמה היה גובה הצור על ראש החוצבים.״ בסוגריים מרובעים מילים שהשלימו חוקרים; על האבן אותיותיהן אבדו, וכאן הן נשארו כאבן שבורה.'),
    shiloachCitation, [0, 0.03, 0.34]));
  const textW = TABLET.w - 0.06;
  const textH = textW * (carving.h / carving.w);
  mesh(text, inscribed, face(textW, textH), [0, WALL.y + TABLET.y + 0.03 + textH / 2, tabletFront + 0.0015]);

  const frame = b.part(partInfo('display_frame',
    label('Dressed Display Frame', 'מסגרת תצוגה מסותתת'),
    label('Museum mount', 'מעמד מוזיאוני'),
    label('A dressed stone frame and base for the studio. They are not part of the find.', 'מסגרת אבן מסותתת ובסיס לסטודיו. אינם חלק מן הממצא.'),
    displayAid, [0, -0.08, 0.06]));
  {
    const fw = WALL.w + 0.16;
    const fh = WALL.h + 0.1;
    const bar = 0.07;
    const fz = WALL.d / 2 + 0.03;
    mesh(frame, frameStone, ashlar([fw, bar, 0.09], 0.01, 0, 0, 2), [0, WALL.y + WALL.h + bar / 2, fz - 0.03]);
    for (const side of [-1, 1] as const) {
      mesh(frame, frameStone, ashlar([bar, fh, 0.09], 0.01, 0, 0, 2), [side * (fw / 2 - bar / 2), WALL.y + fh / 2 - 0.02, fz - 0.03]);
    }
    mesh(frame, frameStone, ashlar([fw + 0.12, 0.1, 0.6], 0.014, 0, 0, 2), [0, 0.05, 0.08]);
  }

  const picks = b.part(partInfo('meeting_picks',
    label('Two Pickaxes Meeting', 'שני מכושים נפגשים'),
    label('“Axe upon axe”', '״גרזן על גרזן״'),
    label('The inscription tells that the two teams struck toward each other, axe upon axe. These two iron picks only illustrate that moment; no tool was found with the inscription.',
      'הכתובת מספרת ששתי הקבוצות הכו זו לקראת זו, גרזן על גרזן. שני מכושי הברזל רק ממחישים את הרגע; שום כלי לא נמצא עם הכתובת.'),
    shiloachCitation, [0, 0.12, 0.3]));
  for (const side of [-1, 1] as const) {
    const pick = at(picks, [side * 0.21, 0.135, 0.26]);
    pick.rotation.set(0, 0, side * 0.08);
    rod(pick, haft, [side * 0.02, 0, 0], [side * 0.3, -0.02, 0.02], 0.012, 0.011, 10);
    const head = at(pick, [side * 0.02, 0, 0]);
    head.rotation.z = side * 0.05;
    rod(head, iron, [0, -0.05, 0], [0, 0.05, 0], 0.014, 0.012, 8);
    rod(head, iron, [0, 0, 0], [-side * 0.11, 0.01, 0], 0.012, 0.003, 8);
  }

  return { radius: 1.0, height: 1.25, camera: [0.45, 0.85, 2.3], target: [0, 0.55, 0] };
}

// ---------------------------------------------------------------------------
// 3 · Beqa weight
// ---------------------------------------------------------------------------

const BEQA_R = 0.15;

function buildBeqa(b: ArchaeologyBuild): Layout {
  const mount = b.stone(0x2f2c2a, 0.6);
  const brass = b.metal(0xc9a65a, 0.35, 0.9);
  const cedar = b.std({ color: 0x7a5636, roughness: 0.78, metalness: 0 });
  const wire = b.metal(0x8a8a86, 0.45, 0.85);
  const mud = b.std({ color: 0x5a4632, roughness: 0.55, metalness: 0 });

  const carving = new Carving(768, 768);
  // Mirror script: the letters are reversed and run left to right.
  carving.text(['בקע'], { glyphs: KTAV_IVRI, rtl: false, mirror: true, margin: 172, aspect: 1.15, pen: 0.5, tracking: 1.2, seed: 7 });
  const veinWarp = gridded(128, (u, v) => fbm2(u * 4, v * 4, 5));
  const mottle = gridded(128, (u, v) => fbm2(u * 6, v * 6, 2));
  const domeStone = b.carved(carving, {
    tone: (u, v, out) => {
      // Polished pinkish-brown limestone with darker veins
      const vein = Math.abs(Math.sin((u * 3 + v * 1.4 + 0.6 * veinWarp(u, v)) * 9));
      const k = 0.9 + 0.1 * mottle(u, v) - 0.08 * (1 - smooth(0, 0.12, vein));
      out[0] = 0.66 * k;
      out[1] = 0.5 * k;
      out[2] = 0.38 * k;
    },
    groove: [0.2, 0.14, 0.1],
    roughness: 0.42,
  }, 2.4);

  const weight = b.part(partInfo('beqa_dome',
    label('Domed Weight Inscribed בקע', 'משקולת כיפה חרוטה בקע'),
    label('Enlarged · about 5.7 g by arithmetic', 'בהגדלה · כ־5.7 גרם בחשבון'),
    label('The letters bet, kuf and ayin are cut in mirror image. The Torah calls the half-shekel a beqa. The weight of the find in grams is not given here; 5.7 g is half of an 11.33 g shekel, arithmetic only. Colour, polish and exact form are illustrative.',
      'האותיות בית, קוף ועין חרותות הפוך כבמראה. התורה קוראת למחצית השקל בקע. משקל הממצא בגרמים אינו מובא כאן; 5.7 גרם הם מחצית שקל של 11.33 גרם, חשבון בלבד. הגוון, הליטוש והצורה המדויקת להמחשה.'),
    beqaCitation, [0, 0.22, 0.05]));
  const profile: (readonly [number, number])[] = [
    [0, 0], [BEQA_R * 0.92, 0], [BEQA_R * 0.99, 0.006], [BEQA_R, 0.016], [BEQA_R * 0.97, 0.036], [BEQA_R * 0.88, 0.06],
    [BEQA_R * 0.72, 0.083], [BEQA_R * 0.52, 0.099], [BEQA_R * 0.3, 0.108], [0, 0.112],
  ];
  const dome = domeProfileGeometry(profile, 96, BEQA_R * 2.1);
  weather(dome, 0.0007, 22, 3);
  const MOUNT_TOP = 0.09;
  mesh(weight, domeStone, dome, [0, MOUNT_TOP, 0]);

  const ringPart = b.part(partInfo('shekel_ring',
    label('Comparison Ring · One Shekel', 'טבעת השוואה · שקל שלם'),
    label('About 1.26 times as wide', 'רחבה פי 1.26 בערך'),
    label('A full shekel of the same stone and shape would weigh twice as much and be about 1.26 times as wide, the cube root of two. This is arithmetic for comparison, not a measured find.',
      'שקל שלם מאותה אבן ובאותה צורה היה שוקל פי שניים ורוחבו היה גדול פי 1.26 בערך, השורש השלישי של שתיים. זהו חשבון להשוואה ולא ממצא שנמדד.'),
    label('Shemos 30:13', 'שמות ל׳, י״ג'), [0, 0.06, 0]));
  ring(ringPart, brass, [0, MOUNT_TOP + 0.003, 0], BEQA_R * Math.cbrt(2), 0.0035, 'y', 8, 128);
  for (const k of range(4)) {
    const angle = (k * tau) / 4 + tau / 8;
    const r = BEQA_R * Math.cbrt(2);
    rod(ringPart, brass, [Math.cos(angle) * r, MOUNT_TOP + 0.003, Math.sin(angle) * r], [Math.cos(angle) * (r + 0.02), MOUNT_TOP + 0.003, Math.sin(angle) * (r + 0.02)], 0.002, 0.002, 6);
  }

  const base = b.part(partInfo('museum_mount',
    label('Museum Mount', 'מעמד תצוגה'),
    label('Studio base', 'בסיס הסטודיו'),
    label('A dark round mount for the studio. It is not part of the find.', 'מעמד עגול כהה לסטודיו. אינו חלק מן הממצא.'),
    displayAid, [0, -0.08, 0]));
  mesh(base, mount, new THREE.CylinderGeometry(0.27, 0.29, MOUNT_TOP, 96), [0, MOUNT_TOP / 2, 0]);

  const sieve = b.part(partInfo('wet_sifting_screen',
    label('Wet-Sifting Screen', 'רשת הסינון הרטוב'),
    label('Fill from beneath Robinson’s Arch', 'עפר מתחת לקשת רובינסון'),
    label('The weight was found by a volunteer washing excavated fill through a screen, so it was not found in a dated layer. The screen and the wet earth illustrate how it was found.',
      'המשקולת נמצאה בידי מתנדב ששטף עפר מן החפירה דרך רשת, ולכן לא נמצאה בשכבה מתוארכת. הרשת והעפר הרטוב ממחישים את דרך הגילוי.'),
    beqaCitation, [0, 0.05, -0.3]));
  {
    const tray = at(sieve, [0, 0.16, -0.5]);
    tray.rotation.x = 0.5;
    const S = 0.6;
    const bar = 0.035;
    for (const side of [-1, 1] as const) {
      mesh(tray, cedar, new THREE.BoxGeometry(S, bar, bar), [0, 0, side * (S / 2 - bar / 2)]);
      mesh(tray, cedar, new THREE.BoxGeometry(bar, bar, S - 2 * bar), [side * (S / 2 - bar / 2), 0, 0]);
    }
    const strands: THREE.BufferGeometry[] = [];
    for (const k of range(23)) {
      const t = -S / 2 + bar + ((S - 2 * bar) * (k + 0.5)) / 23;
      strands.push(new THREE.BoxGeometry(S - 2 * bar, 0.002, 0.002).translate(0, -0.008, t));
      strands.push(new THREE.BoxGeometry(0.002, 0.002, S - 2 * bar).translate(t, -0.008, 0));
    }
    const grid = mergeGeometries(strands);
    for (const g of strands) g.dispose();
    if (grid) mesh(tray, wire, grid);
    const clods: THREE.Matrix4[] = [];
    let seed = 11;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const _ of range(90)) {
      const s = 0.004 + 0.008 * random();
      clods.push(place([(random() - 0.5) * (S - 0.1), -0.004 + s * 0.3, (random() - 0.5) * (S - 0.1)], [random() * tau, random() * tau, 0], [s * 1.3, s * 0.7, s]));
    }
    instanced(tray, mud, new THREE.IcosahedronGeometry(1, 1), clods);
    rod(sieve, cedar, [-0.27, 0, -0.38], [-0.27, 0.16, -0.5], 0.012, 0.012, 8);
    rod(sieve, cedar, [0.27, 0, -0.38], [0.27, 0.16, -0.5], 0.012, 0.012, 8);
  }

  return { radius: 0.5, height: 0.32, camera: [0.22, 0.62, 0.95], target: [0, 0.1, -0.12] };
}

// ---------------------------------------------------------------------------
// 4 · Gold bell
// ---------------------------------------------------------------------------

function buildGoldBell(b: ArchaeologyBuild): Layout {
  const gold = b.metal(0xe3b34c, 0.24, 1);
  const goldDark = b.metal(0xb7862d, 0.34, 1);
  const brass = b.metal(0x6b6258, 0.4, 0.8);
  const base = b.stone(0x8f8270, 0.92);
  const pad = b.stone(0x2d2a28, 0.7);

  const HANG = 0.62;
  const BELL_H = 0.2;
  const mouthY = HANG - 0.05 - BELL_H;

  const shell = b.part(partInfo('bell_shell',
    label('Hollow Gold Bell', 'פעמון זהב חלול'),
    label('Enlarged · size and alloy not given here', 'בהגדלה · הגודל וההרכב אינם מובאים כאן'),
    label('A small hollow bell of gold. The excavators suggest it was sewn on the garment of a high official and fell into the drainage channel. Whether it belonged to a Kohen Gadol cannot be known, though it is not ruled out. Its proportions and wall thickness here are illustrative.',
      'פעמון זהב קטן וחלול. החופרים משערים שהיה תפור לבגדו של אדם רם מעלה ונפל לתעלת הניקוז. אין לדעת אם היה שייך לכהן גדול, אף שאין לשלול זאת. היחסים ועובי הדופן כאן להמחשה.'),
    label('Shemos 28:33–35 · Israel Antiquities Authority, 2011', 'שמות כ״ח, ל״ג–ל״ה · רשות העתיקות, 2011'), [0, 0, 0], true));
  {
    // Inside first, then out round the lip and up the outside, so every face looks outward.
    const profile: (readonly [number, number])[] = [
      [0, 0.186], [0.022, 0.184], [0.04, 0.176], [0.05, 0.158], [0.056, 0.12], [0.06, 0.08], [0.066, 0.045], [0.074, 0.018], [0.082, 0.004],
      [0.088, -0.002], [0.093, 0.002], [0.094, 0.008],
      [0.086, 0.022], [0.077, 0.048], [0.07, 0.082], [0.066, 0.12], [0.06, 0.16], [0.048, 0.184], [0.03, 0.196], [0, 0.2],
    ];
    const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 128);
    weather(geometry, 0.0006, 60, 9);
    mesh(shell, gold, geometry, [0, mouthY, 0]);
    // A rolled bead round the shoulder and a fine one at the lip
    ring(shell, goldDark, [0, mouthY + 0.154, 0], 0.061, 0.0035, 'y', 8, 96);
    ring(shell, goldDark, [0, mouthY + 0.006, 0], 0.091, 0.0028, 'y', 8, 128);
  }

  const loop = b.part(partInfo('suspension_loop',
    label('Rolled Suspension Loop', 'לולאת התלייה'),
    label('For sewing to a garment', 'לתפירה לבגד'),
    label('A loop at the top allowed the bell to be sewn to a garment. Its exact form here is illustrative.',
      'לולאה בראש הפעמון אפשרה לתפור אותו לבגד. צורתה המדויקת כאן להמחשה.'),
    label('Israel Antiquities Authority, 2011', 'רשות העתיקות, 2011'), [0, 0.1, 0]));
  ring(loop, gold, [0, mouthY + BELL_H + 0.026, 0], 0.024, 0.0065, 'z', 10, 40);

  const clapper = b.part(partInfo('clapper',
    label('Clapper Inside', 'העינבל שבפנים'),
    label('Seen in X-Ray or exploded view', 'נראה במבט שקוף או בפירוק'),
    label('A small clapper hangs inside and strikes the wall as the bell moves. Its form here is illustrative.',
      'עינבל קטן תלוי בפנים ומקיש על הדופן כשהפעמון זז. צורתו כאן להמחשה.'),
    label('Israel Antiquities Authority, 2011', 'רשות העתיקות, 2011'), [0, -0.26, 0]));
  ring(clapper, goldDark, [0, mouthY + 0.176, 0], 0.008, 0.002, 'z', 6, 16);
  rod(clapper, goldDark, [0, mouthY + 0.168, 0], [0, mouthY + 0.045, 0], 0.0035, 0.0035, 10);
  mesh(clapper, goldDark, new THREE.SphereGeometry(0.017, 24, 16), [0, mouthY + 0.036, 0]);

  const stand = b.part(partInfo('display_stand',
    label('Display Stand on a Channel Stone', 'מעמד תצוגה על אבן התעלה'),
    label('Studio mount', 'מעמד הסטודיו'),
    label('A thin stand and a block of limestone, like the stones of the drainage channel where the bell was found. They are not part of the find.',
      'מעמד דק וגוש אבן גיר, כמו אבני תעלת הניקוז שבה נמצא הפעמון. אינם חלק מן הממצא.'),
    displayAid, [0, -0.1, 0]));
  {
    const block = ashlar([0.5, 0.12, 0.34], 0.016, 0.006, 41, 3);
    mesh(stand, base, block, [0, 0.06, 0]);
    mesh(stand, pad, new THREE.CylinderGeometry(0.05, 0.055, 0.012, 48), [-0.16, 0.126, 0]);
    rod(stand, brass, [-0.16, 0.12, 0], [-0.16, HANG + 0.06, 0], 0.005, 0.005, 12);
    rod(stand, brass, [-0.16, HANG + 0.06, 0], [0, HANG + 0.06, 0], 0.004, 0.004, 12);
    rod(stand, brass, [0, HANG + 0.06, 0], [0, mouthY + BELL_H + 0.044, 0], 0.0025, 0.0025, 8);
  }

  return { radius: 0.42, height: 0.7, camera: [0.3, 0.6, 1.15], target: [-0.04, 0.4, 0] };
}

// ---------------------------------------------------------------------------
// 5 · “To the place of trumpeting” corner stone
// ---------------------------------------------------------------------------

function buildTrumpetingStone(b: ArchaeologyBuild): Layout {
  const stoneColour: RGB = [0.87, 0.8, 0.66];
  const limestone = b.stone(0xdcc9a4, 0.86);
  const niche = b.stone(0xc9b58e, 0.92);
  const paving = b.stone(0xbfae8f, 0.9);
  const joint = b.stone(0x6b5f50, 1);

  const carving = new Carving(1536, 240);
  carving.text(['לבית התקיעה להכ###'], { glyphs: SQUARE_HEBREW, rtl: true, margin: 20, aspect: 1.05, pen: 0.36, tracking: 1.0, ascent: 7.2, descent: 1.8, leading: 0, seed: 13 });
  const inscribed = b.carved(carving, { tone: limestoneTone(stoneColour, 21, 0.05), groove: [0.4, 0.33, 0.24], loss: [0.7, 0.64, 0.52] }, 2.6);

  const STREET = 0.1;
  const L = 1.9;
  const H = 0.95;
  const D = 0.9;
  const NICHE = { w: 0.86, h: 0.5, back: 0.55 } as const;
  const y0 = STREET;
  const zf = D / 2;

  const stone = b.part(partInfo('corner_ashlar',
    label('Herodian Parapet Stone', 'אבן מעקה הרודיאנית'),
    label('Drafted margins and boss', 'שוליים מסותתים וזיז'),
    label('A large stone dressed with flat margins round a raised boss, like the masonry of the Temple Mount walls. It is thought to have fallen from the top of the southwest corner onto the street below. Its size here is illustrative.',
      'אבן גדולה מסותתת בשוליים חלקים סביב זיז בולט, כבנייה של חומות הר הבית. משערים שנפלה מראש הפינה הדרומית־מערבית אל הרחוב שלמטה. מידותיה כאן להמחשה.'),
    trumpetCitation, [0, 0, -0.3]));
  {
    const pieces: [Vec3, Vec3][] = [
      [[0, y0 + H / 2, zf - (D - NICHE.back) / 2], [L, H, D - NICHE.back]],
      [[0, y0 + (H - NICHE.h) / 2, -zf + NICHE.back / 2], [L, H - NICHE.h, NICHE.back]],
      ...([-1, 1] as const).map((side): [Vec3, Vec3] => [
        [side * (L / 2 - (L - NICHE.w) / 4), y0 + H - NICHE.h / 2, -zf + NICHE.back / 2],
        [(L - NICHE.w) / 2, NICHE.h, NICHE.back],
      ]),
    ];
    pieces.forEach(([p, size], k) => mesh(stone, limestone, ashlar(size, 0.025, 0.01, 50 + k, 3), p));
    // Raised boss inside the drafted margin on the face
    mesh(stone, limestone, ashlar([L - 0.16, H - 0.16, 0.03], 0.008, 0.004, 57, 2), [0, y0 + H / 2, zf]);
  }

  const recess = b.part(partInfo('trumpeter_recess',
    label('Recess Cut into the Stone', 'השקע החצוב באבן'),
    label('Depth illustrative', 'העומק להמחשה'),
    label('A recess is cut into the stone. Scholars suggest it was a place to stand on the top of the wall. Its size and depth here are illustrative.',
      'באבן חצוב שקע. חוקרים מציעים שהיה מקום עמידה בראש החומה. מידותיו ועומקו כאן להמחשה.'),
    trumpetCitation, [0, 0.35, -0.2]));
  {
    const floorY = y0 + H - NICHE.h;
    mesh(recess, niche, new THREE.BoxGeometry(NICHE.w, 0.012, NICHE.back).translate(0, 0.006, 0), [0, floorY, -zf + NICHE.back / 2]);
    mesh(recess, niche, new THREE.BoxGeometry(NICHE.w, NICHE.h, 0.012).translate(0, 0, -0.006), [0, floorY + NICHE.h / 2, zf - (D - NICHE.back)]);
  }

  const text = b.part(partInfo('hebrew_inscription',
    label('Hebrew Inscription · לבית התקיעה להכ…\u200F', 'הכתובת ״לבית התקיעה להכ…״'),
    label('Breaks after להכ', 'נשברת אחרי להכ'),
    label('“To the place of trumpeting to …”. The stone is broken after להכ. Readings such as להכריז, “to announce”, are scholarly proposals and are not carved here. Chazal describe the blasts that announced the coming and going of Shabbos.',
      '״לבית התקיעה להכ…״. האבן שבורה אחרי האותיות להכ. קריאות כמו ״להכריז״ הן הצעות של חוקרים ואינן חקוקות כאן. חז״ל מתארים את התקיעות שבישרו את כניסת השבת ואת יציאתה.'),
    trumpetCitation, [0, 0.06, 0.4]));
  {
    const tw = L - 0.26;
    const th = tw * (carving.h / carving.w);
    mesh(text, inscribed, face(tw, th), [0, y0 + H - 0.1 - th / 2, zf + 0.015 + 0.0015]);
  }

  const street = b.part(partInfo('herodian_street',
    label('Herodian Street Paving', 'ריצוף הרחוב ההרודיאני'),
    label('Where the stone was found', 'מקום מציאת האבן'),
    label('Paving slabs like those of the street along the foot of the Western Wall, where the stone was found. The slabs are illustrative.',
      'אבני ריצוף כמו אלה של הרחוב שלמרגלות הכותל המערבי, שעליו נמצאה האבן. האבנים להמחשה.'),
    trumpetCitation, [0, -0.15, 0]));
  {
    const rows = [[-1.2, -0.4, 0.4, 1.2], [-0.8, 0, 0.8]] as const;
    rows.forEach((row, r) => {
      for (const [k, x] of row.entries()) {
        const z = r === 0 ? -0.42 : 0.42;
        mesh(street, paving, ashlar([0.78, STREET - 0.01, 0.8], 0.02, 0.006, 70 + r * 5 + k, 2), [x, (STREET - 0.01) / 2 + 0.01, z]);
      }
    });
    mesh(street, joint, new THREE.BoxGeometry(3.2, 0.01, 1.7), [0, 0.005, 0]);
  }

  return { radius: 1.6, height: 1.1, camera: [1.2, 1.9, 3.7], target: [0, 0.5, 0] };
}

// Relief depths and the profiles of individual carvings are illustrative.
// Keep each decorated surface together when the visitor separates the parts.
function buildMagdalaStone(b: ArchaeologyBuild): Layout {
  const stone = b.stone(0xc3ad8d);
  const raised = b.stone(0xe5d1ac);
  const field = b.stone(0x9c8569);
  const find = label('Migdal · 2009', 'מגדל · 2009');
  const body = b.part(partInfo('block', label('Limestone block', 'גוש אבן גיר'),
    ARCHAEOLOGY_KEILIM_META.magdala_stone_studio.measure,
    label('The excavators date the carved stone to before 70 CE.', 'החופרים מתארכים את האבן המגולפת לתקופה שלפני שנת 70 לספירה.'),
    find, [0, 0.075, 0], true));
  mesh(body, stone, ashlar([0.574, 0.33, 0.476], 0.014, 0.002, 17, 8), [0, 0.22, 0]);

  const feet = b.part(partInfo('feet', label('Corner feet', 'רגליים פינתיות'),
    label('Four feet', 'ארבע רגליים'),
    label('Short feet lift the block above the floor. Their profiles are illustrative.', 'רגליים קצרות מגביהות את האבן מעל הרצפה. צורתן להמחשה.'),
    find, [0, 0, 0]));
  for (const x of [-0.216, 0.216]) for (const z of [-0.17, 0.17]) {
    mesh(feet, stone, ashlar([0.112, 0.065, 0.105], 0.009, 0.002, 8), [x, 0.0325, z]);
  }

  // Work in the local XY plane of each face, with positive Z towards the viewer.
  const bar = (g: THREE.Group, x: number, y: number, w: number, h: number) =>
    mesh(g, raised, new RoundedBoxGeometry(w, h, 0.014, 2, 0.002), [x, y, 0.006]);
  const arch = (g: THREE.Group, x: number, y: number, r: number, wire: number) =>
    mesh(g, raised, new THREE.TorusGeometry(r, wire, 10, 36, Math.PI), [x, y, 0.006]);
  const column = (g: THREE.Group, x: number, spring: number) => {
    bar(g, x, (spring + 0.105) / 2, 0.017, spring - 0.105);
    for (const y of [0.106, spring]) bar(g, x, y, 0.029, 0.014);
  };
  const front = b.part(partInfo('menorah_relief', label('Menorah and amphorae', 'מנורה וכדים'),
    label('Seven branches · two jars', 'שבעה קנים · שני כדים'),
    label('Two handled jars flank the Menorah. Mordechai Aviam interprets the motif below it as the Golden Altar.',
      'שני כדים בעלי ידיות ניצבים משני צדי המנורה. מרדכי אביעם מפרש את העיטור שתחתיה כמזבח הזהב.'),
    ARCHAEOLOGY_KEILIM_META.magdala_stone_studio.citation, [0, 0.075, 0.16]));
  const panel = at(front, [0, 0, 0.238]);
  mesh(panel, field, ashlar([0.532, 0.283, 0.008], 0.003, 0.0004, 5), [0, 0.22, 0]);
  bar(panel, 0, 0.094, 0.515, 0.014);
  arch(panel, 0, 0.219, 0.126, 0.009);
  bar(panel, 0, 0.207, 0.011, 0.132);
  bar(panel, 0, 0.129, 0.064, 0.024);
  bar(panel, 0, 0.144, 0.079, 0.009);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.03;
    rod(panel, raised, [x, 0.268, 0.007], [x, 0.281, 0.007], 0.005, 0.011);
    if (i) tube(panel, raised, [[0, 0.242 - Math.abs(i) * 0.024, 0.007],
      [x * 0.7, 0.25 - Math.abs(i) * 0.016, 0.007], [x, 0.242, 0.007], [x, 0.27, 0.007]], 0.005);
  }
  for (const sign of [-1, 1]) {
    column(panel, sign * 0.126, 0.219);
    const x = sign * 0.199;
    const profile = [[0, 0.103], [0.021, 0.103], [0.011, 0.117], [0.033, 0.179],
      [0.034, 0.207], [0.016, 0.23], [0.013, 0.269], [0.022, 0.277], [0, 0.277]];
    mesh(panel, raised, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24),
      [x, 0, 0.005]).scale.z = 0.35;
    for (const d of [-1, 1]) tube(panel, raised, [[x + d * 0.012, 0.26, 0.006],
      [x + d * 0.04, 0.254, 0.006], [x + d * 0.043, 0.229, 0.006], [x + d * 0.029, 0.205, 0.006]], 0.004);
  }

  const top = b.part(partInfo('rosette', label('Rosette', 'שושנה'),
    label('Six petals', 'שישה עלי כותרת'),
    label('A ring encloses the flower on the upper surface.', 'טבעת מקיפה את הפרח שעל פני האבן העליונים.'),
    find, [0, 0.22, 0]));
  rod(top, field, [0, 0.382, 0], [0, 0.388, 0], 0.197, 0.197, 80);
  for (const r of [0.175, 0.192]) ring(top, raised, [0, 0.39, 0], r, 0.005);
  for (const i of range(6)) {
    const petal = at(top, [0, 0.388, 0]);
    petal.rotation.y = i * tau / 6;
    mesh(petal, raised, new THREE.SphereGeometry(1, 32, 16), [0, 0, 0.089]).scale.set(0.034, 0.012, 0.077);
  }
  rod(top, raised, [0, 0.388, 0], [0, 0.4, 0], 0.022, 0.017, 24);

  for (const sign of [-1, 1]) {
    const side = b.part(partInfo(sign > 0 ? 'right_arcade' : 'left_arcade',
      sign > 0 ? label('Right arcade', 'קשתות מימין') : label('Left arcade', 'קשתות משמאל'),
      label('Carved colonnade', 'שדרת עמודים מגולפת'),
      label('A row of arches rests on short pillars along the side.', 'שורת קשתות נשענת על עמודים קצרים לאורך הדופן.'),
      find, [sign * 0.14, 0.075, 0]));
    const wall = at(side, [sign * 0.287, 0, 0]);
    wall.rotation.y = sign * Math.PI / 2;
    mesh(wall, field, ashlar([0.438, 0.283, 0.008], 0.003, 0.0004, 6), [0, 0.22, 0]);
    for (const y of [0.094, 0.343]) bar(wall, 0, y, 0.426, 0.014);
    for (let i = -2; i <= 2; i++) {
      column(wall, i * 0.098, 0.272);
      if (i < 2) arch(wall, (i + 0.5) * 0.098, 0.272, 0.049, 0.008);
    }
  }
  return { radius: 0.41, height: 0.4, camera: [0.63, 0.75, 1.18], target: [0, 0.21, 0] };
}
