/**
 * Subterranean X-Ray overlay mounted directly in real-world metres (`engine.scene`).
 *
 * Ghosts surface platform/deck materials softly (`opacity = 0.28`) while revealing
 * tagged archaeological & prophetic subterranean strata anchored to `HERODIAN_SURVEY`:
 *   1. Mount Moriah bedrock contour rings (`mount_moriah_bedrock_contours`)
 *   2. Cave beneath Even HaShtiyah (`even_hashtiyah_cave`)
 *   3. Wilson/Warren subterranean cistern network (`temple_mount_subterranean_cisterns`,
 *      with Cistern #8 "The Great Sea" tagged `cistern_8_great_sea`)
 *   4. Golden Gate lower buried double arch (`golden_gate_lower_arch`)
 *   5. Ritmeyer's step, a line of large ashlars at the north-west stairs (`ritmeyer_500_amah_step`)
 *   6. Era-specific hydrology flow ribbons (`chizkiyahu_tunnel`,
 *      `eitam_lower_aqueduct` + `pools_of_bethesda_aqueducts`, `prophetic_spring`)
 *
 * The rock keeps its height above sea level (`bedrockY`). Everything that was measured down from the court (the cisterns and
 * the Golden Gate) moves with the court of the era.
 *
 * Every mesh uses `THREE.FrontSide` and `TB_NO_POINT_LIGHTS` on standard materials,
 * with zero dynamic lights, zero custom shaders, and zero per-frame allocations.
 */
import * as THREE from 'three';
import { CHIZKIYAHU_TUNNEL_POINTS } from '../data/chizkiyahuTunnel';
import { AMAH } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import {
  CISTERN_8, HERODIAN_OFFSETS, HERODIAN_SURVEY, MORIAH_SUMMIT_M, MOUNT_DECK, MOUNT_SURVEY_DROP, RITMEYER_STEP, bedrockY, segmentBearing,
} from '../data/herodianMount';
import { baseLang, isRtlLang, type Lang } from '../data/i18n';
import { tagSource } from '../engine/sourceTags';
import { BETHESDA_COORDS } from './jerusalemCity';

export interface SubterraneanXrayController {
  readonly group: THREE.Group;
  /** Invisible raycast-only hit tubes for active era hydrology ribbons (zero GPU draw cost). */
  readonly pickable: THREE.Group;
  readonly active: boolean;
  setVisible(on: boolean, era: TempleEraId, deckRoots?: readonly THREE.Object3D[]): void;
  setLanguage(lang: Lang): void;
  update(elapsed: number): void;
  dispose(): void;
}

interface SavedMaterialState {
  readonly transparent: boolean;
  readonly opacity: number;
  readonly depthWrite: boolean;
}

interface PulseRibbon {
  readonly curve: THREE.Curve<THREE.Vector3>;
  readonly beads: THREE.InstancedMesh;
  readonly beadCount: number;
  readonly speed: number;
  readonly baseEmissive: number;
  readonly baseOpacity: number;
  readonly mat: THREE.MeshStandardMaterial;
  readonly edgeMat: THREE.LineBasicMaterial;
  readonly baseEdgeOpacity: number;
}

const TAU = Math.PI * 2;
const DECK_GHOST_OPACITY = 0.28;
const DECK_NAME_RE =
  /deck|floor|paving|pave|esplanade|terrace|platform|slab|flagstone|courtyard|court|plaza|apron|azara|har_?habayis|ground/i;
const SKIP_NAME_RE =
  /flame|fire|smoke|water|pool|steam|incense|dust|halo|glow|beam|ray|spark|cloud|tree|leaf|foliage|canopy|figure|person|kohen|levi|vessel|aron|menorah|altar|mizbeach/i;

const NOOP_RAYCAST = () => undefined;

const LEGEND_COPY: Readonly<Record<Lang, {
  title: string; bedrock: string; cave: string; cisterns: string; step: string; tzidkiyahuCave: string;
  hydro: { bayis_rishon: string; bayis_sheni: string; bayis_shlishi: string };
}>> = {
  en: {
    title: 'Subterranean Bedrock & Water',
    bedrock: 'Bedrock Contours (743.7 m)',
    cave: 'Cave & Golden Lower Arch',
    cisterns: 'Cisterns (incl. #8 Great Sea)',
    step: 'Ritmeyer NW Bedrock Step',
    tzidkiyahuCave: 'Me’aras Tzidkiyahu (Escape Cave → Jericho)',
    hydro: {
      bayis_rishon: 'Gihon → Chizkiyahu’s Tunnel → Shiloach',
      bayis_sheni: 'Lower Aqueduct & Bethesda',
      bayis_shlishi: 'Threshold Spring (Yechezkel 47)',
    },
  },
  he: {
    title: 'סלע האם ומאגרי המים התת־קרקעיים',
    bedrock: 'קווי סלע האם (743.7 מ׳)',
    cave: 'מערת אבן השתייה והקשת התחתונה',
    cisterns: 'בורות מים (כולל בור 8)',
    step: 'המדרגה הצפון־מערבית',
    tzidkiyahuCave: 'מערת צדקיהו (מעבר המילוט אל ערבות יריחו)',
    hydro: {
      bayis_rishon: 'הגיחון, נקבת חזקיהו ובריכת השילוח',
      bayis_sheni: 'האמה התחתונה ובית חסדא',
      bayis_shlishi: 'מעיין מפתן הבית (יחזקאל מ״ז)',
    },
  },
  yi: {
    title: 'אונטער־ערדישער פעלז און וואַסער',
    bedrock: 'פעלז־ליניעס (743.7 מ׳)',
    cave: 'מערת אבן השתייה און גאָלדענער בויגן',
    cisterns: 'וואַסער־גריבער (כולל בור 8)',
    step: 'צפון־מערב פעלז־טרעפּ',
    tzidkiyahuCave: 'מערת צדקיהו (אַנטלויף־הייל קיין יריחו)',
    hydro: {
      bayis_rishon: 'גיחון, חזקיהו המלך׳ס טונעל און בריכת השילוח',
      bayis_sheni: 'אונטערשטע וואַסער־לייטונג',
      bayis_shlishi: 'קוואַל פון בית המקדש (יחזקאל מ״ז)',
    },
  },
  fr: {
    title: 'Roche-mère et eaux souterraines',
    bedrock: 'Courbes rocheuses (743,7 m)',
    cave: 'Grotte et arche inférieure',
    cisterns: 'Citernes (dont n° 8, Grande Mer)',
    step: 'Marche rocheuse NO (Ritmeyer)',
    tzidkiyahuCave: 'Grotte de Tsidkiyahou (passage vers Jéricho)',
    hydro: {
      bayis_rishon: 'Gui’hon → Tunnel de ‘Hizkiyahou → Siloé',
      bayis_sheni: 'Aqueduc inférieur et Béthesda',
      bayis_shlishi: 'Source du seuil (Yé’hezkel 47)',
    },
  },
  ru: {
    title: 'Подземная скала и воды',
    bedrock: 'Контуры скалы (743,7 м)',
    cave: 'Пещера и нижняя арка',
    cisterns: 'Цистерны (вкл. № 8 Великое море)',
    step: 'СЗ ступень скалы (Ритмайер)',
    tzidkiyahuCave: 'Пещера Цидкиягу (подземный ход к Иерихону)',
    hydro: {
      bayis_rishon: 'Гихон → Тоннель Хизкиягу → Шилоах',
      bayis_sheni: 'Нижний акведук и Бейт-Хасда',
      bayis_shlishi: 'Источник порога (Иехезкель 47)',
    },
  },
  es: {
    title: 'Roca madre y aguas subterráneas',
    bedrock: 'Curvas rocosas (743,7 m)',
    cave: 'Cueva y arco dorado inferior',
    cisterns: 'Cisternas (incl. n.º 8 Gran Mar)',
    step: 'Escalón rocoso NO (Ritmeyer)',
    tzidkiyahuCave: 'Cueva de Tzidkiyahu (pasaje hacia Jericó)',
    hydro: {
      bayis_rishon: 'Guijón → Túnel de Jizkiyahu → Siloé',
      bayis_sheni: 'Acueducto inferior y Betesda',
      bayis_shlishi: 'Manantial del umbral (Yejezkel 47)',
    },
  },
};

const SWATCH_COLORS = {
  bedrock: '#e09a42',
  cave: '#d99b38',
  cisterns: '#29c7f0',
  step: '#f2c94c',
  tzidkiyahuCave: '#f09d38',
  hydroRishon: '#1ec8ff',
  hydroSheni: '#36e0d2',
  hydroShlishi: '#5be8ff',
} as const;

/**
 * Traditional route of Me'aras Tzidkiyahu (Rashi on II Melachim 25:4),
 * originating beneath the Ophel Royal Palace / Sha'ar Bein HaChomosayim axis and running eastward
 * strictly underground beneath Nachal Kidron toward Arvos Yericho — strictly separated from Chizkiyahu's Water Tunnel (z >= 472).
 */
export const TZIDKIYAHU_ESCAPE_CAVE_POINTS: readonly (readonly [number, number, number])[] = [
  [52, -33.5, 236],   // Beneath the Ophel Royal Palace (Beis HaMelech)
  [74, -46.0, 268],   // Below eastern Ophel fortification terrace
  [112, -62.5, 305],  // Deep below Sha'ar Bein HaChomosayim / eastern Kidron slope
  [168, -68.0, 342],  // Deep rock-cut passage passing north of Gihon beneath Kidron edge
  [245, -66.5, 368],  // Crossing beneath Nachal Kidron into the eastern bedrock flank
  [345, -57.0, 378],  // Tunneling eastward beneath the southern Mount of Olives ridge
  [475, -38.0, 372],  // Continuing eastward beneath the Judean Desert crest
  [625, -14.0, 355],  // Deep passage descending eastward toward the Aravah
  [790, 8.0, 332],    // Eastern approach toward Arvos Yericho (Plains of Jericho)
];

function applyNoPointLights(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  return mat;
}

function disableRaycast<T extends THREE.Object3D>(obj: T): T {
  obj.raycast = NOOP_RAYCAST;
  return obj;
}

function eraHydroKey(era: TempleEraId): 'bayis_rishon' | 'bayis_sheni' | 'bayis_shlishi' | null {
  if (era === 'bayis_sheni_ezra') return 'bayis_rishon';
  if (era === 'bayis_rishon' || era === 'bayis_sheni' || era === 'bayis_shlishi') return era;
  return null;
}

export function buildSubterraneanXray(): SubterraneanXrayController {
  const originX = HERODIAN_SURVEY.originX;
  const group = new THREE.Group();
  group.name = 'Subterranean X-Ray';
  group.visible = false;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const savedMaterials = new Map<THREE.Material, SavedMaterialState>();
  const pulseRibbons: PulseRibbon[] = [];

  // Pre-allocated scratch math objects for zero-allocation update()
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpQuat = new THREE.Quaternion();
  const tmpMat = new THREE.Matrix4();
  const upAxis = new THREE.Vector3(0, 1, 0);

  let active = false;
  let disposed = false;
  let currentEra: TempleEraId = 'bayis_shlishi';
  let currentLang: Lang = 'en';

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  const makeStdMat = (
    name: string,
    color: number,
    emissive: number,
    emissiveIntensity: number,
    opacity: number,
    roughness = 0.48,
    metalness = 0.08,
  ): THREE.MeshStandardMaterial =>
    trackMat(
      applyNoPointLights(
        new THREE.MeshStandardMaterial({
          name,
          color,
          emissive,
          emissiveIntensity,
          transparent: true,
          opacity,
          depthWrite: false,
          roughness,
          metalness,
          side: THREE.FrontSide,
        }),
      ),
    );

  const makeLineMat = (name: string, color: number, opacity: number): THREE.LineBasicMaterial =>
    trackMat(
      new THREE.LineBasicMaterial({
        name,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );

  const addEdgeOutline = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.LineBasicMaterial,
    x: number,
    y: number,
    z: number,
    ry = 0,
    order = 3,
  ): THREE.LineSegments => {
    const edges = trackGeo(new THREE.EdgesGeometry(geo));
    const lines = disableRaycast(new THREE.LineSegments(edges, mat));
    lines.position.set(x, y, z);
    lines.rotation.y = ry;
    lines.renderOrder = order;
    parent.add(lines);
    return lines;
  };

  const addBoxChamber = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    bodyMat: THREE.MeshStandardMaterial,
    edgeMat: THREE.LineBasicMaterial,
    name: string,
    ry = 0,
  ): THREE.Mesh => {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const mesh = disableRaycast(new THREE.Mesh(geo, bodyMat));
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.renderOrder = 2;
    parent.add(mesh);
    addEdgeOutline(parent, geo, edgeMat, x, y, z, ry, 3);
    return mesh;
  };

  const addConduit = (
    parent: THREE.Object3D,
    pts: readonly (readonly [number, number, number])[],
    radius: number,
    tubularSegments: number,
    mat: THREE.MeshStandardMaterial,
    name: string,
  ): THREE.CatmullRomCurve3 => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const geo = trackGeo(new THREE.TubeGeometry(curve, tubularSegments, radius, 8, false));
    const mesh = disableRaycast(new THREE.Mesh(geo, mat));
    mesh.name = name;
    mesh.renderOrder = 2;
    parent.add(mesh);
    return curve;
  };

  // =========================================================================
  // 1. Mount Moriah Bedrock Contours (rings from the summit at 743.7 m down to the rock at the south-east corner)
  // =========================================================================
  const contoursGroup = new THREE.Group();
  contoursGroup.name = 'Mount Moriah Bedrock Contours';
  tagSource(contoursGroup, 'mount_moriah_bedrock_contours');

  const summitY = bedrockY(MORIAH_SUMMIT_M);
  const contourElevations = [summitY, -2.2, -5.2, -8.5, -12.2, -16.0, -19.9, -23.9, -28.0, -36.0, -44.0, -48.0] as const;
  const contourColors = [
    0xf4cb6d, 0xebb657, 0xe09a42, 0xd48336, 0xc46e2f, 0xb25c2b, 0x9c4c29, 0x863f26, 0x703424, 0x642e20, 0x58291c, 0x4e2418,
  ] as const;
  const contourSegments = 64;

  for (let i = 0; i < contourElevations.length; i++) {
    // The slope steepens at the foot, so the three lowest rings lie close together.
    const t = i <= 8 ? i / 8 : 1 + (i - 8) * 0.045;
    const y = contourElevations[i]!;
    const hex = contourColors[i]!;

    // Elongated N-S ridge; steeper west into Tyropoeon, wider southeast toward Kidron.
    const rxWest = 12 + t * 88;
    const rxEast = 14 + t * 146;
    const rzNorth = 18 + t * 168;
    const rzSouth = 22 + t * 195;
    const centerX = originX + t * 14;
    const centerZ = t * 18;

    const ringPts: THREE.Vector3[] = [];
    for (let s = 0; s < contourSegments; s++) {
      const a = (s / contourSegments) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const wobble =
        1 +
        0.075 * Math.sin(a * 2 + 0.4 + t * 0.8) +
        0.045 * Math.cos(a * 3 - 0.7) +
        0.032 * Math.sin(a * 5 + 1.1);
      const rx = ca < 0 ? rxWest : rxEast;
      const rz = sa < 0 ? rzNorth : rzSouth;
      ringPts.push(new THREE.Vector3(centerX + ca * rx * wobble, y, centerZ + sa * rz * wobble));
    }

    const curve = new THREE.CatmullRomCurve3(ringPts, true, 'catmullrom', 0.45);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, contourSegments, 0.34 + t * 0.14, 6, true));
    const tubeMat = makeStdMat(
      `BedrockContourBand_${i}`,
      hex,
      hex,
      0.56 - t * 0.18,
      0.66 - t * 0.2,
      0.62,
      0.04,
    );
    const tubeMesh = disableRaycast(new THREE.Mesh(tubeGeo, tubeMat));
    tubeMesh.name = `BedrockContour_${i}`;
    tubeMesh.renderOrder = 1;
    contoursGroup.add(tubeMesh);

    const lineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(ringPts));
    const lineMat = makeLineMat(`BedrockContourLine_${i}`, hex, 0.92 - t * 0.26);
    const loop = disableRaycast(new THREE.LineLoop(lineGeo, lineMat));
    loop.name = `BedrockContourLine_${i}`;
    loop.renderOrder = 2;
    contoursGroup.add(loop);
  }

  // Summit datum cap at 743.7 m beneath Even HaShtiyah
  const summitCapGeo = trackGeo(new THREE.CylinderGeometry(3.2, 5.2, 1.1, 16));
  const summitCapMat = makeStdMat('BedrockSummitCap', 0xf6d57c, 0xdca032, 0.62, 0.56, 0.5, 0.1);
  const summitCap = disableRaycast(new THREE.Mesh(summitCapGeo, summitCapMat));
  summitCap.name = 'MoriahSummit743_7m';
  summitCap.position.set(originX, summitY - 0.55, 0); // its top is the summit
  summitCap.renderOrder = 2;
  contoursGroup.add(summitCap);
  group.add(contoursGroup);

  // =========================================================================
  // 2. Cave beneath Even HaShtiyah (y = -1.2 to -7.5 m)
  // =========================================================================
  const caveGroup = new THREE.Group();
  caveGroup.name = 'Even HaShtiyah Cave';
  tagSource(caveGroup, 'even_hashtiyah_cave');

  const caveMat = makeStdMat('EvenHaShtiyahCaveMat', 0xd99b38, 0xc27b1e, 0.72, 0.52, 0.45, 0.08);
  const caveEdgeMat = makeLineMat('EvenHaShtiyahCaveEdge', 0xffcf70, 0.92);
  const caveSpan = 13.4 * AMAH; // ~6.43 m matching ~6 x 6 m surveyed chamber
  const caveHeight = 5.0; // -7.5 to -2.5 m
  addBoxChamber(
    caveGroup,
    caveSpan,
    caveHeight,
    caveSpan,
    originX,
    -5.0,
    0,
    caveMat,
    caveEdgeMat,
    'EvenHaShtiyahChamber',
  );

  // Upper rock-cut ceiling collar (-2.5 to -2.0 m) and vertical shaft (-2.5 to -1.2 m)
  const collarGeo = trackGeo(new THREE.CylinderGeometry(1.1, 2.1, 0.6, 12));
  const collar = disableRaycast(new THREE.Mesh(collarGeo, caveMat));
  collar.name = 'EvenHaShtiyahCollar';
  collar.position.set(originX, -2.35, 0);
  collar.renderOrder = 2;
  caveGroup.add(collar);

  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.35, 16));
  const shaftMat = makeStdMat('EvenHaShtiyahShaftMat', 0xf2b850, 0xd88e22, 0.85, 0.72, 0.35, 0.12);
  const shaft = disableRaycast(new THREE.Mesh(shaftGeo, shaftMat));
  shaft.name = 'EvenHaShtiyahShaft';
  shaft.position.set(originX, -1.875, 0); // bottom -2.55, top -1.20
  shaft.renderOrder = 2;
  caveGroup.add(shaft);

  const throatRingGeo = trackGeo(new THREE.TorusGeometry(0.62, 0.09, 8, 24));
  const throatRing = disableRaycast(new THREE.Mesh(throatRingGeo, shaftMat));
  throatRing.name = 'EvenHaShtiyahShaftRim';
  throatRing.rotation.x = Math.PI / 2;
  throatRing.position.set(originX, -1.2, 0);
  throatRing.renderOrder = 3;
  caveGroup.add(throatRing);

  const floorRingGeo = trackGeo(new THREE.TorusGeometry(2.6, 0.11, 8, 24));
  const floorRing = disableRaycast(new THREE.Mesh(floorRingGeo, shaftMat));
  floorRing.name = 'EvenHaShtiyahFloorRing';
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.set(originX, -7.45, 0);
  floorRing.renderOrder = 3;
  caveGroup.add(floorRing);
  group.add(caveGroup);

  // =========================================================================
  // 3. Wilson/Warren Subterranean Cisterns (#1, #3, #5, #8, #11, #19, #28, #30, #36)
  // =========================================================================
  const cisternsGroup = new THREE.Group();
  cisternsGroup.name = 'Temple Mount Subterranean Cisterns';
  tagSource(cisternsGroup, 'temple_mount_subterranean_cisterns');

  const cisternMat = makeStdMat('SubterraneanCisternMat', 0x26b7e8, 0x107fb8, 0.62, 0.46, 0.34, 0.12);
  const cisternEdgeMat = makeLineMat('SubterraneanCisternEdge', 0x76e7ff, 0.9);
  const conduitMat = makeStdMat('CisternConduitMat', 0x1da2cf, 0x0d74a8, 0.48, 0.62, 0.35, 0.1);
  const conduitRadius = 1.1 * AMAH; // ~0.53 m

  // Plans follow the survey of Wilson and Warren. Heights here are metres below the court. The group moves with the court.
  /** A chamber with its floor `floor` below the court. */
  const chamber = (w: number, h: number, d: number, x: number, floor: number, z: number, name: string): void => {
    addBoxChamber(cisternsGroup, w, h, d, x, h / 2 - floor, z, cisternMat, cisternEdgeMat, name);
  };

  /** A solid drawn once from its outline, so that no face of it lies inside it. */
  const extruded = (parent: THREE.Object3D, shape: THREE.Shape, depth: number, at: readonly [number, number, number], upright: boolean, body: THREE.MeshStandardMaterial, edge: THREE.LineBasicMaterial, name: string): void => {
    const geo = trackGeo(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }));
    // An outline in plan is drawn in x and -z, and is raised from its floor. A section stays in x and y, and runs along z.
    if (upright) geo.rotateX(-Math.PI / 2);
    else geo.translate(0, 0, -depth / 2);
    const mesh = disableRaycast(new THREE.Mesh(geo, body));
    mesh.name = name;
    mesh.position.set(...at);
    mesh.renderOrder = 2;
    parent.add(mesh);
    addEdgeOutline(parent, geo, edge, ...at);
  };

  // #1: a vaulted passage north of the Rock, 130 × 24 ft (39.6 × 7.3 m), running north to south
  const c1X = originX + 8, c1Z = -65.6;
  const c1Section = new THREE.Shape().moveTo(-3.65, 0).lineTo(3.65, 0).lineTo(3.65, 3.35).absarc(0, 3.35, 3.65, 0, Math.PI, false).lineTo(-3.65, 0);
  extruded(cisternsGroup, c1Section, 39.6, [c1X, -12.2, c1Z], false, cisternMat, cisternEdgeMat, 'Cistern_1');

  // #3: NW zone twin-bay gallery
  chamber(18, 6.2, 6.5, originX - 28, 14, -56, 'Cistern_3');

  // #5: south-east of the Rock (~54 m, Bor HaGolah candidate). The passage runs west to east, with stairs at its east end.
  const c5W = originX + 24, c5E = originX + 72, c5Z = 42;
  chamber(c5E - c5W, 5.6, 6, (c5W + c5E) / 2, 14.8, c5Z, 'Cistern_5');
  // The stairs climb in four stages of 2.6 m. Their roof follows them until it is 1.5 m below the court, and stays there.
  const c5Section: [number, number][] = [];
  for (let i = 0; i < 4; i++) c5Section.push([i * 1.5, i * 2.6], [(i + 1) * 1.5, i * 2.6]);
  c5Section.push([6, 10.7], [3, 10.7], [3, 8.2], [1.5, 8.2], [1.5, 5.6], [0, 5.6]);
  const c5Stairs = new THREE.Shape(c5Section.map(([x, y]) => new THREE.Vector2(x, y)));
  extruded(cisternsGroup, c5Stairs, 3.2, [c5E, -12.2, c5Z], false, cisternMat, cisternEdgeMat, 'Cistern_5_Stairs');

  // #11: beside the old Triple Gate passage. Three tanks of 26 × 40 ft on one spine, ~3,180 m³ in all.
  const c11Z = 163.2;
  chamber(3.2, 8.5, 26.5, 0.4, 16.5, c11Z, 'Cistern_11_Spine');
  for (const [row, name] of [[-1, 'N'], [0, 'M'], [1, 'S']] as const) chamber(12.2, 8.5, 7.9, 8.1, 16.5, c11Z + row * 9.3, `Cistern_11_${name}`);

  // #19: the passage behind Barclay's Gate, which turns to the south
  const barclayFloor = MOUNT_SURVEY_DROP.barclaySill;
  chamber(14.0, 6.4, 9.6, originX - 82, barclayFloor, 168, 'Cistern_19');
  chamber(5.6, 6.4, 18, originX - 77.8, barclayFloor, 181.8, 'Cistern_19_South');

  // #28: a round shaft 10 ft (3 m) wide, outside the raised platform at its north-east. How deep it goes here is illustrative.
  const c28X = originX + 104, c28Z = -112;
  const c28Geo = trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 11, 16));
  const c28 = disableRaycast(new THREE.Mesh(c28Geo, cisternMat));
  c28.name = 'Cistern_28';
  c28.position.set(c28X, -7.5, c28Z);
  c28.renderOrder = 2;
  cisternsGroup.add(c28);
  addEdgeOutline(cisternsGroup, c28Geo, cisternEdgeMat, c28X, -7.5, c28Z);

  // #30: 25.6 x 5.5 m behind Warren's Gate, on the floor of its passage
  chamber(25.6, 6.5, 5.5, originX - 80, MOUNT_SURVEY_DROP.warrenSill, 58, 'Cistern_30');

  // #36: T-shaped basin south of the raised platform, near el-Kas
  const c36X = originX - 22, c36Z = 86;
  chamber(18.0, 6.4, 5.8, c36X, 15, c36Z, 'Cistern_36_Bar');
  chamber(6.0, 6.4, 12.0, c36X, 15, c36Z + 8.9, 'Cistern_36_Stem'); // it starts at the south face of the bar

  // #8: "The Great Sea" — cruciform rock-cut chamber (separately tagged)
  const cistern8Group = new THREE.Group();
  cistern8Group.name = 'Cistern 8 Great Sea';
  tagSource(cistern8Group, 'cistern_8_great_sea');

  const c8Mat = makeStdMat('Cistern8GreatSeaMat', 0x35d6ff, 0x169ce0, 0.82, 0.56, 0.28, 0.14);
  const c8EdgeMat = makeLineMat('Cistern8GreatSeaEdge', 0xa6f3ff, 0.96);
  const c8X = (CISTERN_8.x0 + CISTERN_8.x1) / 2;
  const c8Z = (CISTERN_8.z0 + CISTERN_8.z1) / 2;
  const c8Arm = 9; // half the width of an arm
  // One cross with four piers of the native rock left standing where the arms meet. It holds 900 m² × 10.1 m = 9,090 m³.
  const [c8Wide, c8Long] = [(CISTERN_8.x1 - CISTERN_8.x0) / 2, (CISTERN_8.z1 - CISTERN_8.z0) / 2];
  const c8Plan = new THREE.Shape(([
    [c8Wide, -c8Arm], [c8Wide, c8Arm], [c8Arm, c8Arm], [c8Arm, c8Long], [-c8Arm, c8Long], [-c8Arm, c8Arm],
    [-c8Wide, c8Arm], [-c8Wide, -c8Arm], [-c8Arm, -c8Arm], [-c8Arm, -c8Long], [c8Arm, -c8Long], [c8Arm, -c8Arm],
  ] as const).map(([x, z]) => new THREE.Vector2(x, z)));
  for (const sx of [-5, 5]) for (const sz of [-5, 5]) {
    c8Plan.holes.push(new THREE.Path().moveTo(sx - 1.5, sz - 1.5).lineTo(sx - 1.5, sz + 1.5).lineTo(sx + 1.5, sz + 1.5).lineTo(sx + 1.5, sz - 1.5).closePath());
  }
  extruded(cistern8Group, c8Plan, CISTERN_8.depth - CISTERN_8.roof, [c8X, -CISTERN_8.depth, c8Z], true, c8Mat, c8EdgeMat, 'Cistern_8');
  cisternsGroup.add(cistern8Group);

  // Connecting aqueduct conduits between cisterns
  const [wilsonDx, wilsonDz] = HERODIAN_OFFSETS.wilson;
  const wilsonX = originX + wilsonDx;
  const wilsonZ = wilsonDz;

  const conduits: readonly (readonly [string, number, readonly (readonly [number, number, number])[]])[] = [
    ['Conduit_West_North', 40, [
      [wilsonX + 2, -8.6, wilsonZ],
      [originX - 80, -8.7, 58], // #30
      [originX - 28, -11.0, -56], // #3
      [c1X, -11.4, c1Z], // #1
      [c28X, -11.8, c28Z], // #28
    ]],
    ['Conduit_Central', 28, [
      [originX - 80, -8.7, 58], // #30
      [c36X, -11.4, c36Z], // #36
      [c5W, -12.2, c5Z], // #5
    ]],
    ['Conduit_East_GreatSea', 28, [
      [c5W, -12.2, c5Z], // #5
      [originX + 22, -12.3, 86],
      [c8X, -12.4, c8Z], // #8 Great Sea
    ]],
    ['Conduit_Central_GreatSea', 30, [
      [c36X, -11.4, c36Z], // #36
      [c8X, -12.4, c8Z], // #8 Great Sea
      [CISTERN_8.x1 + 8, -12.6, 154],
      [0.4, -12.8, c11Z], // #11
    ]],
    ['Conduit_Barclay_11', 20, [
      [originX - 82, -12.6, 168], // #19
      [originX - 35, -12.7, 165],
      [0.4, -12.8, c11Z], // #11
    ]],
  ];
  for (const [name, segments, pts] of conduits) addConduit(cisternsGroup, pts, conduitRadius, segments, conduitMat, name);
  group.add(cisternsGroup);

  // =========================================================================
  // 4. Golden Gate Lower Buried Arch (beneath HERODIAN_OFFSETS.goldenGate)
  // =========================================================================
  const goldenArchGroup = new THREE.Group();
  goldenArchGroup.name = 'Golden Gate Lower Arch';
  tagSource(goldenArchGroup, 'golden_gate_lower_arch');

  const [ggDx, ggDz] = HERODIAN_OFFSETS.goldenGate;
  const eastWallDx = HERODIAN_OFFSETS.se[0] - HERODIAN_OFFSETS.ne[0];
  const eastWallDz = HERODIAN_OFFSETS.se[1] - HERODIAN_OFFSETS.ne[1];
  const eastWallYaw = Math.atan2(eastWallDx, eastWallDz); // local +Z along wall N->S, +X east outward
  // The crown of the lower arch lies about half a metre under the sill of the gate above it.
  const goldenArchDrop = MOUNT_SURVEY_DROP.goldenGateSill + 2;
  goldenArchGroup.position.set(originX + ggDx, -goldenArchDrop, ggDz);
  goldenArchGroup.rotation.y = eastWallYaw;

  const archMat = makeStdMat('GoldenGateLowerArchMat', 0xe8a43a, 0xc97b16, 0.78, 0.62, 0.42, 0.14);
  const voussoirMat = makeStdMat('GoldenGateVoussoirMat', 0xf6c563, 0xd48e22, 0.9, 0.76, 0.36, 0.18);
  const archEdgeMat = makeLineMat('GoldenGateArchEdge', 0xffdb8a, 0.95);

  const archOffsetsZ = [-3.1, 3.1] as const;
  const archRadius = 2.35;
  const archSpringY = -1.6; // the crown rises to 0.75, and its voussoirs to 1.4
  const archDepth = 4.6;

  // Recessed flanking piers and center divider
  for (const pierZ of [-6.0, 0.0, 6.0]) {
    addBoxChamber(
      goldenArchGroup,
      archDepth,
      4.6,
      1.2,
      -archDepth * 0.5,
      -3.3,
      pierZ,
      archMat,
      archEdgeMat,
      'GoldenGateLowerPier',
    );
  }
  // Recessed stone lintel/spandrel frame
  addBoxChamber(
    goldenArchGroup,
    0.75,
    6.4,
    13.2,
    -archDepth + 0.38,
    -2.4,
    0,
    archMat,
    archEdgeMat,
    'GoldenGateRecessBack',
  );

  // Double semicircular arch ribs + 5 crown ashlar voussoirs per bay
  for (const cz of archOffsetsZ) {
    const arcPts: THREE.Vector3[] = [];
    const arcSteps = 18;
    for (let k = 0; k <= arcSteps; k++) {
      const a = (k / arcSteps) * Math.PI;
      arcPts.push(new THREE.Vector3(-0.35, archSpringY + Math.sin(a) * archRadius, cz + Math.cos(a) * archRadius));
    }
    const arcCurve = new THREE.CatmullRomCurve3(arcPts);
    const arcTubeGeo = trackGeo(new THREE.TubeGeometry(arcCurve, 22, 0.34, 8, false));
    const arcFront = disableRaycast(new THREE.Mesh(arcTubeGeo, voussoirMat));
    arcFront.name = 'GoldenGateLowerArchRingFront';
    arcFront.renderOrder = 3;
    goldenArchGroup.add(arcFront);

    const arcBack = disableRaycast(new THREE.Mesh(arcTubeGeo, archMat));
    arcBack.name = 'GoldenGateLowerArchRingBack';
    arcBack.position.x = -archDepth + 0.7;
    arcBack.renderOrder = 2;
    goldenArchGroup.add(arcBack);

    const outlineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(arcPts));
    const outline = disableRaycast(new THREE.Line(outlineGeo, archEdgeMat));
    outline.position.x = 0.08;
    outline.renderOrder = 3;
    goldenArchGroup.add(outline);

    // 5 prominent massive ashlar voussoirs echoing Fleming's 1969 crown documentation
    const vGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.92, 0.74));
    for (let v = 0; v < 5; v++) {
      const a = Math.PI * (0.3 + v * 0.1);
      const block = disableRaycast(new THREE.Mesh(vGeo, voussoirMat));
      block.name = `GoldenGateVoussoir_${v}`;
      block.position.set(
        -0.55,
        archSpringY + Math.sin(a) * (archRadius + 0.16),
        cz + Math.cos(a) * (archRadius + 0.16),
      );
      block.rotation.x = -(a - Math.PI * 0.5);
      block.renderOrder = 3;
      goldenArchGroup.add(block);
    }
  }
  group.add(goldenArchGroup);

  // =========================================================================
  // 5. Ritmeyer's step at the north-west stairs, parallel to the Eastern Wall (`RITMEYER_STEP`)
  // =========================================================================
  const ritmeyerGroup = new THREE.Group();
  ritmeyerGroup.name = 'Ritmeyer 500-Amah NW Bedrock Step';
  tagSource(ritmeyerGroup, 'ritmeyer_500_amah_step');

  const { north: stepN, south: stepS, mid: stepMid } = RITMEYER_STEP;
  const stepLen = Math.hypot(stepS[0] - stepN[0], stepS[1] - stepN[1]);
  const stepMat = makeStdMat('RitmeyerStepMat', 0xf2c94c, 0xd9a11e, 0.88, 0.74, 0.34, 0.22);
  const stepEdgeMat = makeLineMat('RitmeyerStepEdge', 0xffe894, 0.98);
  // Local +X runs north to south along the line of stones, and y = 0 is the court.
  ritmeyerGroup.position.set(stepMid[0], 0, stepMid[1]);
  ritmeyerGroup.rotation.y = segmentBearing(stepN, stepS);
  const ashlars = 5;
  for (let i = 0; i < ashlars; i++) {
    addBoxChamber(
      ritmeyerGroup, stepLen / ashlars - 0.08, 0.7, 1.3, ((i + 0.5) / ashlars - 0.5) * stepLen, -0.15, 0,
      stepMat, stepEdgeMat, `RitmeyerStepAshlar_${i}`,
    );
  }
  const stepCreaseGeo = trackGeo(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-stepLen / 2 - 6, 0.25, 0), new THREE.Vector3(stepLen / 2 + 6, 0.25, 0),
  ]));
  const stepCrease = disableRaycast(new THREE.Line(stepCreaseGeo, stepEdgeMat));
  stepCrease.name = 'RitmeyerStepCreaseLine';
  stepCrease.renderOrder = 3;
  ritmeyerGroup.add(stepCrease);
  group.add(ritmeyerGroup);

  // =========================================================================
  // 6. Era Hydrology Flow Ribbons (pulsed gently in update(elapsed))
  // =========================================================================
  const pickable = new THREE.Group();
  pickable.name = 'SubterraneanXrayPickable';
  pickable.visible = false;
  const pickHitMat = trackMat(new THREE.MeshBasicMaterial({ name: 'XrayHydroPickMat', side: THREE.FrontSide }));
  const rishonPickGroup = new THREE.Group();
  rishonPickGroup.name = 'PickHydroBayisRishon';
  const tzidkiyahuPickGroup = new THREE.Group();
  tzidkiyahuPickGroup.name = 'PickTzidkiyahuEscapeCave';
  const sheniPickGroup = new THREE.Group();
  sheniPickGroup.name = 'PickHydroBayisSheni';
  const shlishiPickGroup = new THREE.Group();
  shlishiPickGroup.name = 'PickHydroBayisShlishi';
  pickable.add(rishonPickGroup, tzidkiyahuPickGroup, sheniPickGroup, shlishiPickGroup);

  /**
   * Build an exact masonry polyline `CurvePath` with straight `LineCurve3` runs joined by tight
   * `QuadraticBezierCurve3` elbows (`cornerRadius` in metres, clamped to 45% of each adjacent run)
   * so aqueducts and conduits make crisp 90° bends right at walls without Catmull-Rom overshoot.
   */
  const buildFilletedPath = (
    rawPts: readonly (readonly [number, number, number])[],
    cornerRadius: number,
  ): { path: THREE.CurvePath<THREE.Vector3>; sampled: THREE.Vector3[] } => {
    const pts = rawPts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const path = new THREE.CurvePath<THREE.Vector3>();
    const sampled: THREE.Vector3[] = [];
    const pushUnique = (v: THREE.Vector3): void => {
      if (sampled.length === 0 || sampled[sampled.length - 1]!.distanceToSquared(v) > 1e-6) {
        sampled.push(v.clone());
      }
    };
    if (pts.length <= 2) {
      if (pts.length === 2) {
        path.add(new THREE.LineCurve3(pts[0]!, pts[1]!));
        pushUnique(pts[0]!);
        pushUnique(pts[1]!);
      }
      return { path, sampled };
    }
    let cursor = pts[0]!.clone();
    pushUnique(cursor);
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = pts[i - 1]!;
      const curr = pts[i]!;
      const next = pts[i + 1]!;
      const dIn = prev.distanceTo(curr);
      const dOut = curr.distanceTo(next);
      const r = Math.min(cornerRadius, dIn * 0.45, dOut * 0.45);
      if (r < 0.05) {
        if (cursor.distanceToSquared(curr) > 1e-6) {
          path.add(new THREE.LineCurve3(cursor, curr.clone()));
          pushUnique(curr);
          cursor = curr.clone();
        }
        continue;
      }
      const pBefore = curr.clone().lerp(prev, r / dIn);
      const pAfter = curr.clone().lerp(next, r / dOut);
      if (cursor.distanceToSquared(pBefore) > 1e-6) {
        path.add(new THREE.LineCurve3(cursor, pBefore.clone()));
        pushUnique(pBefore);
      }
      const elbow = new THREE.QuadraticBezierCurve3(pBefore, curr.clone(), pAfter);
      path.add(elbow);
      const elbowPts = elbow.getPoints(6);
      for (let k = 1; k < elbowPts.length; k++) pushUnique(elbowPts[k]!);
      cursor = pAfter;
    }
    const end = pts[pts.length - 1]!;
    if (cursor.distanceToSquared(end) > 1e-6) {
      path.add(new THREE.LineCurve3(cursor, end.clone()));
      pushUnique(end);
    }
    return { path, sampled };
  };

  /**
   * Build an indexed, parallel-transported tube directly along `pts` so straight runs stay razor-straight
   * and tight masonry corners never twist or cut across walls.
   */
  const buildPolylineTube = (
    pts: readonly THREE.Vector3[],
    radius: number,
    radialSegments: number,
  ): THREE.BufferGeometry => {
    const n = pts.length;
    const positions = new Float32Array(n * radialSegments * 3);
    const normals = new Float32Array(n * radialSegments * 3);
    const indices: number[] = [];

    const tangents: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const prev = pts[Math.max(0, i - 1)]!;
      const curr = pts[i]!;
      const next = pts[Math.min(n - 1, i + 1)]!;
      const t = new THREE.Vector3();
      if (i === 0) t.subVectors(next, curr).normalize();
      else if (i === n - 1) t.subVectors(curr, prev).normalize();
      else {
        const d1 = new THREE.Vector3().subVectors(curr, prev).normalize();
        const d2 = new THREE.Vector3().subVectors(next, curr).normalize();
        t.addVectors(d1, d2);
        if (t.lengthSq() < 1e-6) t.copy(d2);
        else t.normalize();
      }
      tangents.push(t);
    }

    const t0 = tangents[0]!;
    const refUp = Math.abs(t0.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const normal = new THREE.Vector3().crossVectors(refUp, t0).normalize();
    const binormal = new THREE.Vector3().crossVectors(t0, normal).normalize();
    const rotQ = new THREE.Quaternion();
    const dir = new THREE.Vector3();

    for (let i = 0; i < n; i++) {
      const ti = tangents[i]!;
      if (i > 0) {
        rotQ.setFromUnitVectors(tangents[i - 1]!, ti);
        normal.applyQuaternion(rotQ).normalize();
        binormal.crossVectors(ti, normal).normalize();
        normal.crossVectors(binormal, ti).normalize();
      }
      const p = pts[i]!;
      for (let j = 0; j < radialSegments; j++) {
        const a = (j / radialSegments) * TAU;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        dir.set(
          ca * normal.x + sa * binormal.x,
          ca * normal.y + sa * binormal.y,
          ca * normal.z + sa * binormal.z,
        ).normalize();
        const idx = (i * radialSegments + j) * 3;
        positions[idx] = p.x + dir.x * radius;
        positions[idx + 1] = p.y + dir.y * radius;
        positions[idx + 2] = p.z + dir.z * radius;
        normals[idx] = dir.x;
        normals[idx + 1] = dir.y;
        normals[idx + 2] = dir.z;
      }
    }

    for (let i = 0; i < n - 1; i++) {
      const r0 = i * radialSegments;
      const r1 = (i + 1) * radialSegments;
      for (let j = 0; j < radialSegments; j++) {
        const jNext = (j + 1) % radialSegments;
        // Outward CCW winding: (v1 - v0) x (v2 - v0) = d(dir)/da x T = +dir
        indices.push(r0 + j, r0 + jNext, r1 + j);
        indices.push(r0 + jNext, r1 + jNext, r1 + j);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
  };

  const createHydroRibbon = (
    parent: THREE.Object3D,
    name: string,
    pts: readonly (readonly [number, number, number])[],
    color: number,
    emissive: number,
    radius: number,
    beadCount: number,
    speed: number,
    baseOpacity = 0.72,
    baseEmissive = 0.85,
    pick?: { parent: THREE.Object3D; sourceId: string },
    cornerRadius?: number,
    coreColor = 0xd8faff,
    beadColor = 0xdcfaff,
  ): PulseRibbon => {
    let curve: THREE.Curve<THREE.Vector3>;
    let tubeGeo: THREE.BufferGeometry;
    let edgePts: THREE.Vector3[];
    let hitGeo: THREE.BufferGeometry | null = null;

    if (cornerRadius === 0) {
      // Already sampled at equal spacing. A second spline would miss the meeting jog.
      edgePts = pts.map(p => new THREE.Vector3(...p));
      curve = new class extends THREE.Curve<THREE.Vector3> {
        constructor() { super(); }
        getPoint(u: number, target = new THREE.Vector3()) {
          const f = u * (edgePts.length - 1);
          const i = Math.min(edgePts.length - 2, Math.floor(f));
          return target.lerpVectors(edgePts[i]!, edgePts[i + 1]!, f - i);
        }
      }();
      tubeGeo = trackGeo(buildPolylineTube(edgePts, radius, 10));
      if (pick) hitGeo = trackGeo(buildPolylineTube(edgePts, Math.max(radius * 2.5, 2.4), 6));
    } else if (cornerRadius !== undefined) {
      const built = buildFilletedPath(pts, cornerRadius);
      curve = built.path;
      edgePts = built.sampled;
      tubeGeo = trackGeo(buildPolylineTube(built.sampled, radius, 10));
      if (pick) hitGeo = trackGeo(buildPolylineTube(built.sampled, Math.max(radius * 2.5, 2.4), 6));
    } else {
      curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 84, radius, 10, false));
      edgePts = curve.getPoints(96);
      if (pick) hitGeo = trackGeo(new THREE.TubeGeometry(curve, 56, Math.max(radius * 2.5, 2.4), 6, false));
    }

    const mat = makeStdMat(`${name}Mat`, color, emissive, baseEmissive, baseOpacity, 0.25, 0.16);
    const tube = disableRaycast(new THREE.Mesh(tubeGeo, mat));
    tube.name = name;
    tube.renderOrder = 3;
    parent.add(tube);

    if (pick && hitGeo) {
      const hitMesh = new THREE.Mesh(hitGeo, pickHitMat);
      hitMesh.name = `${name}PickHitbox`;
      tagSource(hitMesh, pick.sourceId);
      pick.parent.add(hitMesh);
      // Cap both endpoints so downward/oblique rays right on start/end coordinates always register reliably
      const capRadius = Math.max(radius * 2.5, 2.4);
      const capGeo = trackGeo(new THREE.SphereGeometry(capRadius, 8, 6));
      for (const [suffix, pt] of [['Start', pts[0]!], ['End', pts[pts.length - 1]!]] as const) {
        const cap = new THREE.Mesh(capGeo, pickHitMat);
        cap.name = `${name}PickCap${suffix}`;
        cap.position.set(pt[0], pt[1], pt[2]);
        tagSource(cap, pick.sourceId);
        pick.parent.add(cap);
      }
    }

    const edgeGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(edgePts));
    const edgeMat = makeLineMat(`${name}Core`, coreColor, 0.92);
    const edgeLine = disableRaycast(new THREE.Line(edgeGeo, edgeMat));
    edgeLine.name = `${name}CoreLine`;
    edgeLine.renderOrder = 4;
    parent.add(edgeLine);

    const beadGeo = trackGeo(new THREE.ConeGeometry(radius * 1.45, radius * 3.1, 8));
    const beadMat = makeStdMat(`${name}BeadMat`, beadColor, color, 1.15, 0.88, 0.2, 0.1);
    const beads = disableRaycast(new THREE.InstancedMesh(beadGeo, beadMat, beadCount));
    beads.name = `${name}FlowPulses`;
    beads.renderOrder = 4;
    parent.add(beads);

    const ribbon: PulseRibbon = {
      curve,
      beads,
      beadCount,
      speed,
      baseEmissive,
      baseOpacity,
      mat,
      edgeMat,
      baseEdgeOpacity: 0.92,
    };
    pulseRibbons.push(ribbon);
    return ribbon;
  };

  // 6a. The Gihon continued to supply Shiloach during the Second Temple period.
  const rishonHydroGroup = new THREE.Group();
  rishonHydroGroup.name = 'Hydrology Bayis Rishon';
  tagSource(rishonHydroGroup, 'chizkiyahu_tunnel');
  createHydroRibbon(
    rishonHydroGroup,
    'GihonSiloamTunnelRibbon',
    CHIZKIYAHU_TUNNEL_POINTS,
    0x1ec8ff,
    0x0e9be6,
    1.55,
    14,
    0.16,
    0.72,
    0.85,
    { parent: rishonPickGroup, sourceId: 'chizkiyahu_tunnel' }, 0,
  );
  // Spring & Pool marker rings at the two ends of the channel
  const gihonRingGeo = trackGeo(new THREE.TorusGeometry(6.5, 0.7, 8, 28));
  const markerMat = makeStdMat('RishonHydroMarkerMat', 0x3ed8ff, 0x16a2e8, 0.92, 0.78, 0.25, 0.12);
  const gihonRing = disableRaycast(new THREE.Mesh(gihonRingGeo, markerMat));
  gihonRing.name = 'GihonSpringMarker';
  gihonRing.rotation.x = Math.PI / 2;
  gihonRing.position.set(...CHIZKIYAHU_TUNNEL_POINTS[0]!);
  gihonRing.renderOrder = 3;
  rishonHydroGroup.add(gihonRing);

  const siloamRingGeo = trackGeo(new THREE.TorusGeometry(14.0, 0.85, 8, 32));
  const siloamRing = disableRaycast(new THREE.Mesh(siloamRingGeo, markerMat));
  siloamRing.name = 'SiloamPoolMarker';
  siloamRing.rotation.x = Math.PI / 2;
  siloamRing.position.set(...CHIZKIYAHU_TUNNEL_POINTS.at(-1)!);
  siloamRing.renderOrder = 3;
  rishonHydroGroup.add(siloamRing);
  group.add(rishonHydroGroup);

  // 6a-2. Bayis Rishon ONLY: Me'aras Tzidkiyahu (Traditional Escape Passage -> Arvos Yericho)
  // Warm amber/ochre corridor strictly separate from Chizkiyahu's Water Tunnel (cyan) so both read side-by-side.
  const tzidkiyahuCaveGroup = new THREE.Group();
  tzidkiyahuCaveGroup.name = 'Me’aras Tzidkiyahu Escape Cave';
  tagSource(tzidkiyahuCaveGroup, 'tzidkiyahu_escape_cave');
  createHydroRibbon(
    tzidkiyahuCaveGroup,
    'TzidkiyahuEscapeCaveRibbon',
    TZIDKIYAHU_ESCAPE_CAVE_POINTS,
    0xf09d38,
    0xd47614,
    1.85,
    14,
    0.12,
    0.72,
    0.88,
    { parent: tzidkiyahuPickGroup, sourceId: 'tzidkiyahu_escape_cave' },
    undefined,
    0xffe6a8,
    0xffd680,
  );
  const palaceEntryRingGeo = trackGeo(new THREE.TorusGeometry(7.2, 0.72, 8, 28));
  const palaceEntryMat = makeStdMat('TzidkiyahuCaveEntryMat', 0xf6b550, 0xd97d18, 0.92, 0.78, 0.28, 0.12);
  const palaceEntryRing = disableRaycast(new THREE.Mesh(palaceEntryRingGeo, palaceEntryMat));
  palaceEntryRing.name = 'TzidkiyahuCavePalaceMarker';
  palaceEntryRing.rotation.x = Math.PI / 2;
  palaceEntryRing.position.set(...TZIDKIYAHU_ESCAPE_CAVE_POINTS[0]!);
  palaceEntryRing.renderOrder = 3;
  tzidkiyahuCaveGroup.add(palaceEntryRing);
  group.add(tzidkiyahuCaveGroup);

  // 6b. Bayis Sheni: Lower Aqueduct (Ein Eitam approach -> Mt. Zion -> Wilson's Arch -> cisterns),
  //     High-Head Beis HaTevilah Siphon reconstruction, Middos 3:2 Azarah Amah -> Kidron outflow, & Bethesda valley watershed
  const sheniHydroGroup = new THREE.Group();
  sheniHydroGroup.name = 'Hydrology Bayis Sheni';
  tagSource(sheniHydroGroup, 'eitam_lower_aqueduct');
  createHydroRibbon(
    sheniHydroGroup,
    'LowerAqueductWilsonRibbon',
    [
      [-1060, 3.0, 1040], // Outside SW city wall from Ein Eitam / Solomon's Pools direction
      [-820, 2.2, 620], // Crossing Hinnom ridge south of Mount Zion
      [-660, 1.6, 470], // Outside SW First Wall
      [-490, 0.9, 420], // Rounding Mount Zion's southern slope
      [-350, 0.4, 320], // Eastern flank of Mount Zion overlooking Tyropoeon
      [-260, 0.0, 210], // Upper City eastern contour
      [-226, -0.3, 140], // Turning east toward the Great Causeway
      [wilsonX - 22, -1.2, wilsonZ - 5.2], // Inside the bridge, between its roadway and the crown of Wilson's Arch
      [wilsonX + 2, -1.3, wilsonZ - 5.2],
      [originX - 80, -7.5, 58], // #30
      [c36X, -10.5, c36Z], // #36
      [c8X, -11.5, c8Z], // #8 Great Sea
    ],
    0x28b8f5,
    0x168fd6,
    1.15,
    20,
    0.16,
    0.72,
    0.85,
    { parent: sheniPickGroup, sourceId: 'eitam_lower_aqueduct' },
    2.4,
  );
  createHydroRibbon(
    sheniHydroGroup,
    'BeisHaTevilahSiphonRibbon',
    [
      [-1100, 38.0, 560], // Far SW Ein Eitam high-ridge contour outside First Wall
      [-920, 35.8, 410], // High western ridge approach
      [-760, 33.6, 295], // Outside SW First Wall crest
      [-640, 32.0, 215], // Entering Western Hill ridge
      [-556, 30.8, 150], // SW Ein Eitam tunnel portal headwall
      [-510, 27.2, 99.5], // Western Hill Header Castellum
      [-380, 11.5, 99.0], // Buried stone siphon descending hillside
      [-308, 0.8, 98.5], // Entering Wilson's Arch north flank
      [wilsonX - 8, 0.8, wilsonZ - 7.1], // Across Wilson's Arch
      [wilsonX + 4, 0.5, wilsonZ - 6.5], // Sha'ar Kiponus intake chamber
      [-156.5, -2.4, 97.5], // Diving below Har HaBayis esplanade
      [-90.2, -2.4, 97.5], // Subterranean esplanade elbow
      [-90.2, -2.4, 34.13], // Subterranean approach beneath Soreg/Chel
      [-78.43, -2.4, 34.13], // Base of SW Azarah Siphon Riser Tower
      [-78.43, 23.47, 34.13], // Crest headbox at y = 48.90 amos (razor-vertical climb inside stone shaft)
      [-45.0, 23.40, 34.13], // South Azarah wall conduit
      [-12.19, 23.34, 34.13], // Beis HaTevilah marble inlet spout
      [-9.6, 23.20, 33.12], // Beis HaTevilah mikveh pool
    ],
    0x44dcff,
    0x1ea8e8,
    0.85,
    22,
    0.18,
    0.72,
    0.85,
    { parent: sheniPickGroup, sourceId: 'eitam_lower_aqueduct' },
    1.2,
  );
  // Middos 3:2 & Tiferes Yisrael: Shitin SW altar blood-drains -> Azarah Amas HaMayim -> Nachal Kidron outflow
  createHydroRibbon(
    sheniHydroGroup,
    'AzarahAmasHaMayimKidronRibbon',
    [
      [-13.7, 7.4, 7.6], // SW Mizbeach Yesod twin Shitin drains (Middos 3:2)
      [-13.7, 4.6, 7.6], // Descending into subterranean Shitin channel
      [-13.7, 4.4, 24.0], // Merging into east-west Azarah Amas HaMayim
      [12.0, 4.0, 24.0], // Beneath Duchan / Nikanor outlet (p'kak washing plug, Pesachim 64a)
      [84.0, 1.5, 24.0], // Subterranean culvert crossing beneath Ezras Nashim & eastern esplanade
      [146.0, -4.0, 26.0], // Exiting the Eastern Wall toward Nachal Kidron
      [255.0, -58.0, 55.0], // Dropping into the Kidron Valley floor
      [265.0, -60.0, 180.0], // Flowing south along Nachal Kidron
      [225.0, -57.0, 340.0], // Kidron ravine past Kidron monuments
      [170.0, -64.0, 580.0], // Continuing south outside the city wall
      [165.0, -80.0, 860.0], // Lower Kidron gardens (Yoma 58b / Me'ilah 11a)
    ],
    0x46b8e8,
    0x1c7ec4,
    0.95,
    18,
    0.18,
    0.72,
    0.85,
    { parent: sheniPickGroup, sourceId: 'azarah_amah_channel' },
    1.2,
  );

  const bethesdaGroup = new THREE.Group();
  bethesdaGroup.name = 'Bethesda Feed Branch';
  tagSource(bethesdaGroup, 'pools_of_bethesda_aqueducts');
  const bethesdaMat = makeStdMat('BethesdaBasinMat', 0x36e0d2, 0x16a89c, 0.72, 0.45, 0.28, 0.12);
  const bethesdaEdgeMat = makeLineMat('BethesdaBasinEdge', 0x99fff4, 0.9);
  // The two pools as `jerusalemCity.ts` builds them
  const { north: poolN, south: poolS } = BETHESDA_COORDS;
  for (const [pool, name] of [[poolN, 'BethesdaNorthBasin'], [poolS, 'BethesdaSouthBasin']] as const) {
    addBoxChamber(
      bethesdaGroup, pool.width, pool.rimY - pool.floorY, pool.depth, pool.x, (pool.rimY + pool.floorY) / 2, pool.z,
      bethesdaMat, bethesdaEdgeMat, name,
    );
  }
  createHydroRibbon(
    bethesdaGroup,
    'BethesdaAqueductFeedRibbon',
    [
      [42, 14.0, -780], // Northern Bezetha valley watershed, inside the Third Wall
      [58, 10.5, -580], // Descending past the north of the Antonia, east of the Second Wall
      [poolN.x, poolN.waterY, poolN.z], // Bethesda North Basin
      [poolS.x, poolS.waterY, poolS.z], // Bethesda South Basin
      [60, -4.0, -230],
      [c28X, -11.0, c28Z], // #28
    ],
    0x36e0d2,
    0x15a69b,
    0.95,
    14,
    0.18,
    0.72,
    0.85,
    { parent: sheniPickGroup, sourceId: 'pools_of_bethesda_aqueducts' },
    2.4,
  );
  sheniHydroGroup.add(bethesdaGroup);
  group.add(sheniHydroGroup);

  // 6c. Bayis Shlishi: Yechezkel 47 threshold spring flowing east (+X) and down Nachal Kidron toward the Dead Sea
  const shlishiHydroGroup = new THREE.Group();
  shlishiHydroGroup.name = 'Hydrology Bayis Shlishi';
  tagSource(shlishiHydroGroup, 'prophetic_spring');
  createHydroRibbon(
    shlishiHydroGroup,
    'Yechezkel47ThresholdSpringRibbon',
    [
      [originX, -1.6, 0],
      [originX + 36, -1.8, 12],
      [originX + 58, -1.9, 18],
      [115, -2.0, 12],
      [250, -56.0, 20], // Descending into Nachal Kidron east of Har HaBayis
      [270, -58.0, 140], // Flowing south-southeast along the Kidron gorge
      [240, -56.0, 270],
      [175, -60.0, 460],
      [165, -66.0, 680],
      [165, -82.0, 900],
      [210, -88.0, 1140], // Continuing well outside the city toward the Judean Desert & Dead Sea
    ],
    0x5be8ff,
    0x1fb3e8,
    1.35,
    20,
    0.20,
    0.78,
    0.95,
    { parent: shlishiPickGroup, sourceId: 'prophetic_spring' },
  );
  group.add(shlishiHydroGroup);

  // Make every subterranean contour, cistern, cave, arch, step & hydrology ribbon
  // unmistakably legible through the ghosted Temple Mount deck.
  group.traverse((obj) => {
    if (obj instanceof THREE.Line || obj instanceof THREE.LineSegments || obj instanceof THREE.LineLoop) {
      obj.renderOrder = 12;
      const mat = obj.material;
      if (mat instanceof THREE.Material) {
        mat.depthTest = false;
        mat.transparent = true;
        if ('opacity' in mat && typeof mat.opacity === 'number') {
          mat.opacity = Math.max(mat.opacity, 0.72);
        }
      }
    } else if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      obj.renderOrder = 11;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.Material) {
          m.depthTest = false;
          m.transparent = true;
          if ('depthWrite' in m) m.depthWrite = false;
          if ('opacity' in m && typeof m.opacity === 'number') {
            m.opacity = Math.min(0.68, Math.max(m.opacity, 0.42));
          }
        }
      }
    }
  });

  // =========================================================================
  // Floating Legend Pill (`div.vc-legend.vc-subterranean`)
  // =========================================================================
  const legend: HTMLDivElement | null =
    typeof document !== 'undefined' ? document.createElement('div') : null;
  if (legend) {
    legend.className = 'vc-legend vc-subterranean';
    legend.setAttribute('role', 'status');
    legend.setAttribute('aria-live', 'polite');
    legend.hidden = true;
    legend.inert = true;
    legend.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:max(14px,env(safe-area-inset-bottom))',
      'transform:translateX(-50%)',
      'z-index:var(--z-kedushah)',
      'display:none',
      'flex-wrap:wrap',
      'align-items:center',
      'justify-content:center',
      'gap:5px 12px',
      'max-width:min(640px,calc(100vw - 400px))',
      'padding:7px 14px',
      'border-radius:999px',
      'border:1px solid var(--hud-hair,rgba(224,190,90,0.42))',
      'background:var(--hud-glass,rgba(13,11,8,0.88))',
      'backdrop-filter:var(--panel-blur-md)',
      'color:var(--hud-ivory,#f6efe0)',
      'font-size:12px',
      'line-height:1.3',
      'pointer-events:none',
      'box-shadow:0 8px 28px rgba(0,0,0,0.45)',
    ].join(';');
    const host = document.getElementById('ui') ?? document.body;
    host?.appendChild(legend);
  }

  const makeLegendItem = (swatchHex: string, label: string): HTMLSpanElement => {
    const item = document.createElement('span');
    item.style.cssText = 'display:inline-flex;align-items:center;gap:6px;white-space:nowrap;';
    const swatch = document.createElement('span');
    swatch.setAttribute('aria-hidden', 'true');
    swatch.style.cssText = `display:inline-block;width:9px;height:9px;border-radius:50%;background:${swatchHex};box-shadow:0 0 8px ${swatchHex};`;
    const text = document.createElement('span');
    text.textContent = label;
    item.append(swatch, text);
    return item;
  };

  const renderLegend = (): void => {
    if (!legend) return;
    const copy = LEGEND_COPY[currentLang] ?? LEGEND_COPY[baseLang(currentLang)];
    legend.dir = isRtlLang(currentLang) ? 'rtl' : 'ltr';
    legend.lang = currentLang;

    const title = document.createElement('strong');
    title.textContent = copy.title;
    title.style.cssText = 'color:var(--hud-gold,#e0be5a);font-weight:600;white-space:nowrap;';

    const children: HTMLElement[] = [
      title,
      makeLegendItem(SWATCH_COLORS.bedrock, copy.bedrock),
      makeLegendItem(SWATCH_COLORS.cave, copy.cave),
      makeLegendItem(SWATCH_COLORS.cisterns, copy.cisterns),
      makeLegendItem(SWATCH_COLORS.step, copy.step),
    ];

    const hKey = eraHydroKey(currentEra);
    if (hKey) {
      const hSwatch =
        hKey === 'bayis_rishon'
          ? SWATCH_COLORS.hydroRishon
          : hKey === 'bayis_sheni'
            ? SWATCH_COLORS.hydroSheni
            : SWATCH_COLORS.hydroShlishi;
      if (hKey === 'bayis_sheni') children.push(makeLegendItem(SWATCH_COLORS.hydroRishon, copy.hydro.bayis_rishon));
      children.push(makeLegendItem(hSwatch, copy.hydro[hKey]));
      if (currentEra === 'bayis_rishon') {
        children.push(makeLegendItem(SWATCH_COLORS.tzidkiyahuCave, copy.tzidkiyahuCave));
      }
    }
    legend.replaceChildren(...children);
  };

  const syncEraRibbons = (): void => {
    const hKey = eraHydroKey(currentEra);
    rishonHydroGroup.visible = hKey === 'bayis_rishon' || hKey === 'bayis_sheni';
    tzidkiyahuCaveGroup.visible = currentEra === 'bayis_rishon';
    sheniHydroGroup.visible = hKey === 'bayis_sheni';
    shlishiHydroGroup.visible = hKey === 'bayis_shlishi';
    rishonPickGroup.visible = rishonHydroGroup.visible;
    tzidkiyahuPickGroup.visible = tzidkiyahuCaveGroup.visible;
    sheniPickGroup.visible = sheniHydroGroup.visible;
    shlishiPickGroup.visible = shlishiHydroGroup.visible;
  };

  // =========================================================================
  // Deck / Platform Ghosting & Exact Restoration
  // =========================================================================
  const restoreGhostedMaterials = (): void => {
    savedMaterials.forEach((saved, mat) => {
      mat.transparent = saved.transparent;
      mat.opacity = saved.opacity;
      mat.depthWrite = saved.depthWrite;
      mat.needsUpdate = true;
    });
    savedMaterials.clear();
  };

  const ghostSingleMaterial = (mat: THREE.Material, meshName: string, inDeckBranch: boolean): void => {
    if (savedMaterials.has(mat)) return;
    if (
      mat instanceof THREE.LineBasicMaterial ||
      mat instanceof THREE.LineDashedMaterial ||
      mat instanceof THREE.PointsMaterial ||
      mat instanceof THREE.SpriteMaterial
    ) {
      return;
    }
    if (SKIP_NAME_RE.test(mat.name) || SKIP_NAME_RE.test(meshName)) return;
    if (mat.transparent && mat.opacity < 0.99) return;
    if (mat.alphaTest > 0) return;
    if (!inDeckBranch && !DECK_NAME_RE.test(mat.name) && !DECK_NAME_RE.test(meshName)) return;

    savedMaterials.set(mat, {
      transparent: mat.transparent,
      opacity: mat.opacity,
      depthWrite: mat.depthWrite,
    });
    mat.transparent = true;
    mat.opacity = DECK_GHOST_OPACITY;
    mat.depthWrite = false;
    mat.needsUpdate = true;
  };

  const visitDeckNode = (node: THREE.Object3D, inheritedDeckBranch: boolean): void => {
    if (node === group) return;
    const isDeckBranch = inheritedDeckBranch || DECK_NAME_RE.test(node.name);
    if (node instanceof THREE.Mesh) {
      const mat = node.material;
      if (Array.isArray(mat)) {
        for (let i = 0; i < mat.length; i++) {
          const entry = mat[i];
          if (entry) ghostSingleMaterial(entry, node.name, isDeckBranch);
        }
      } else if (mat) {
        ghostSingleMaterial(mat, node.name, isDeckBranch);
      }
    }
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (child) visitDeckNode(child, isDeckBranch);
    }
  };

  const updateLegendVisibility = (): void => {
    if (!legend) return;
    legend.hidden = !active;
    legend.inert = !active;
    legend.style.display = active ? 'flex' : 'none';
  };

  syncEraRibbons();
  renderLegend();

  const update = (elapsed: number): void => {
    if (disposed || !active) return;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2);
    const hKey = eraHydroKey(currentEra);

    // Subtle breathing glow on Even HaShtiyah cave & Golden Gate lower arch
    caveMat.emissiveIntensity = 0.68 + 0.16 * Math.sin(elapsed * 1.4);
    archMat.emissiveIntensity = 0.72 + 0.14 * Math.sin(elapsed * 1.6 + 1.1);
    c8Mat.emissiveIntensity = 0.76 + 0.18 * Math.sin(elapsed * 1.8 + 0.5);

    if (!hKey) return;
    for (let r = 0; r < pulseRibbons.length; r++) {
      const ribbon = pulseRibbons[r]!;
      if (!ribbon.beads.parent?.visible) continue;

      ribbon.mat.emissiveIntensity = ribbon.baseEmissive + 0.38 * pulse;
      ribbon.mat.opacity = ribbon.baseOpacity + 0.16 * pulse;
      ribbon.edgeMat.opacity = ribbon.baseEdgeOpacity - 0.18 * (1 - pulse);

      for (let i = 0; i < ribbon.beadCount; i++) {
        const u = (((i / ribbon.beadCount) + elapsed * ribbon.speed) % 1 + 1) % 1;
        ribbon.curve.getPointAt(u, tmpPos);
        ribbon.curve.getTangentAt(u, tmpTan);
        tmpQuat.setFromUnitVectors(upAxis, tmpTan.normalize());
        const s = 0.85 + 0.32 * Math.sin(u * Math.PI);
        tmpScale.setScalar(s);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        ribbon.beads.setMatrixAt(i, tmpMat);
      }
      ribbon.beads.instanceMatrix.needsUpdate = true;
    }
  };

  // Run one initial pulse placement so instanced flow markers start aligned along curves
  const initBeads = (): void => {
    for (let r = 0; r < pulseRibbons.length; r++) {
      const ribbon = pulseRibbons[r]!;
      for (let i = 0; i < ribbon.beadCount; i++) {
        const u = i / ribbon.beadCount;
        ribbon.curve.getPointAt(u, tmpPos);
        ribbon.curve.getTangentAt(u, tmpTan);
        tmpQuat.setFromUnitVectors(upAxis, tmpTan.normalize());
        tmpScale.setScalar(0.95);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        ribbon.beads.setMatrixAt(i, tmpMat);
      }
      ribbon.beads.instanceMatrix.needsUpdate = true;
    }
  };
  initBeads();

  return {
    group,
    pickable,
    get active(): boolean {
      return active;
    },
    setVisible(on: boolean, era: TempleEraId, deckRoots?: readonly THREE.Object3D[]): void {
      if (disposed) return;
      restoreGhostedMaterials();
      currentEra = era;
      active = on;
      // Bayis Shlishi stands on today's platform, whose court lies lower than that of the other eras.
      const court = era === 'bayis_shlishi' ? MOUNT_DECK.existing : MOUNT_DECK.sheni;
      cisternsGroup.position.y = court;
      ritmeyerGroup.position.y = court;
      goldenArchGroup.position.y = court - goldenArchDrop;
      group.visible = on;
      pickable.visible = on;
      syncEraRibbons();
      if (on) pickable.updateMatrixWorld(true);
      renderLegend();
      updateLegendVisibility();

      if (on && deckRoots) {
        for (let i = 0; i < deckRoots.length; i++) {
          const root = deckRoots[i];
          if (root) visitDeckNode(root, false);
        }
      }
    },
    setLanguage(lang: Lang): void {
      if (disposed) return;
      currentLang = lang;
      renderLegend();
    },
    update,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      active = false;
      group.visible = false;
      pickable.visible = false;
      restoreGhostedMaterials();
      group.removeFromParent();
      legend?.remove();
      for (let i = 0; i < pulseRibbons.length; i++) {
        pulseRibbons[i]?.beads.dispose();
      }
      pulseRibbons.length = 0;
      for (let i = 0; i < geometries.length; i++) {
        geometries[i]?.dispose();
      }
      for (let i = 0; i < materials.length; i++) {
        materials[i]?.dispose();
      }
      geometries.length = 0;
      materials.length = 0;
    },
  };
}
