/**
 * Era-specific halachic and topographic sightlines overlay (world metres).
 *
 * Mounted directly on `engine.scene` (outside the amah-scaled `temples` group):
 * - `shiloh`: *Bechol HaRo'eh* viewshed (`Zevachim` 14:6) sampled via `shilohElevationAt`
 * - `bayis_sheni_ezra`, `bayis_sheni`, `bayis_shlishi`: *Parah Adumah* (`Middos` 2:4;
 *   `Parah` 3:6) and dawn *Tamid* equinoctial axial sightlines
 * - `mishkan`: Four *Degalim* cardinal orientation rays & *Machaneh Leviyah* ring (`Bamidbar` 2)
 * - `bayis_rishon`: Solomonic East-West sacred axis & Gihon Spring -> Ophel bearing
 *
 * Strictly `THREE.FrontSide`, zero dynamic point lights, `TB_NO_POINT_LIGHTS: ''` on
 * every `MeshStandardMaterial`, non-raycastable overlays, and full GPU/DOM disposal.
 */
import * as THREE from 'three';
import { AMAH } from '../data/dimensions';
import { ERA_LAYOUT, type TempleEraId } from '../data/eras';
import { baseLang, isRtlLang, type Lang } from '../data/i18n';
import { tagSource } from '../engine/sourceTags';
import { shilohElevationAt } from './templeEras';

export interface SightlinesOverlayController {
  readonly group: THREE.Group;
  readonly active: boolean;
  setVisible(on: boolean, era: TempleEraId): void;
  setLanguage(lang: Lang): void;
  dispose(): void;
}

interface CaptionSwatch {
  readonly color: string;
  readonly label: string;
}

interface CaptionCopy {
  readonly title: string;
  readonly body: string;
  readonly swatches: readonly CaptionSwatch[];
}

type SightlineKind = 'givon' | 'shiloh' | 'parah' | 'mishkan' | 'rishon';

const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

const CAPTIONS: Readonly<Record<SightlineKind, Readonly<Record<Lang, CaptionCopy>>>> = {
  givon: {
    en: { title: 'Givon · Jerusalem', body: 'The Aron was in David’s tent to the southeast.', swatches: [] },
    he: { title: 'גבעון · ירושלים', body: 'הארון היה באוהל דוד מדרום מזרח.', swatches: [] },
    yi: { title: 'גבעון · ירושלים', body: 'דער ארון איז געווען אין דודס געצעלט צו דרום־מזרח.', swatches: [] },
    fr: { title: 'Guivon · Jérusalem', body: 'L’Arche était sous la tente de David, au sud-est.', swatches: [] },
    ru: { title: 'Гивон · Иерусалим', body: 'Ковчег был в шатре Давида на юго-востоке.', swatches: [] },
    es: { title: 'Guivón · Jerusalén', body: 'El Arca estaba en la tienda de David, al sureste.', swatches: [] },
  },
  shiloh: {
    en: {
      title: 'Shiloh · Bechol HaRo’eh Viewshed',
      body: 'Kodashim Kalim and Maaser Sheni could be eaten wherever Shiloh remained visible (Zevachim 14:6). Emerald-gold marks unobstructed line of sight from the summit; slate marks ridge-shadowed terrain.',
      swatches: [
        { color: '#6ad99a', label: 'Visible' },
        { color: '#525c6b', label: 'Shadowed' },
        { color: '#e6c15a', label: '600 m ring' },
      ],
    },
    he: {
      title: 'שילה · תצפית ״בכל הרואה״',
      body: 'קודשים קלים ומעשר שני נאכלו בכל מקום שניתן לראות משם את משכן שילה (זבחים י״ד:ו׳). ירוק־זהב מסמן קו ראייה פתוח מבמת השיא; אפור־צפחה מסמן שטחים מוסתרים מאחורי רכס.',
      swatches: [
        { color: '#6ad99a', label: 'גלוי' },
        { color: '#525c6b', label: 'מוסתר' },
        { color: '#e6c15a', label: 'טבעת 600 מ׳' },
      ],
    },
    yi: {
      title: 'שילה · ״בכל הרואה״ אָנבליק',
      body: 'קודשים קלים און מעשר שני האָט מען געמעגט עסן אומעטום וואו מען האָט געקענט זען דעם משכן שילה (זבחים י״ד:ו׳). גרין־גאָלד ווייזט אַן אָפן אָרט צו זען; גרוי ווייזט באַהאַלטענע פלעצער הינטער אַ באַרג.',
      swatches: [
        { color: '#6ad99a', label: 'זעבאַר' },
        { color: '#525c6b', label: 'באַהאַלטן' },
        { color: '#e6c15a', label: '600 מ׳ רינג' },
      ],
    },
    fr: {
      title: 'Chilo · Champ visuel « Békhol HaRoé »',
      body: 'Les Kodachim Kalim et le Maasser Chéni pouvaient être consommés partout où Chilo restait visible (Zéva’him 14:6). Le vert émeraude indique une vue dégagée ; le gris ardoise indique le terrain masqué.',
      swatches: [
        { color: '#6ad99a', label: 'Visible' },
        { color: '#525c6b', label: 'Masqué' },
        { color: '#e6c15a', label: 'Anneau 600 m' },
      ],
    },
    ru: {
      title: 'Шило · Обзор «Бэхоль а-Роэ»',
      body: 'Кодашим Калим и Маасер Шени можно было есть всюду, откуда был виден Шило (Звахим 14:6). Изумрудный отмечает прямую видимость с вершины; серый — скрытые склоны.',
      swatches: [
        { color: '#6ad99a', label: 'Видно' },
        { color: '#525c6b', label: 'Скрыто' },
        { color: '#e6c15a', label: 'Кольцо 600 м' },
      ],
    },
    es: {
      title: 'Shiló · Visibilidad «Bejol HaRoé»',
      body: 'Kodashim Kalim y Maaser Shení podían comerse dondequiera que Shiló fuera visible (Zevajim 14:6). El verde esmeralda marca línea visual despejada; el gris pizarra indica terreno oculto.',
      swatches: [
        { color: '#6ad99a', label: 'Visible' },
        { color: '#525c6b', label: 'Oculto' },
        { color: '#e6c15a', label: 'Anillo 600 m' },
      ],
    },
  },
  parah: {
    en: {
      title: 'Parah Adumah & Tamid Axial Sightline',
      body: 'The eastern wall was lowered so the Kohen sprinkling the Parah Adumah on Har HaMishchah could see straight into the Heichal doorway (Middos 2:4; Parah 3:6). The pale ray shows dawn Tamid gate alignment.',
      swatches: [
        { color: '#f5be41', label: 'Parah Adumah axis' },
        { color: '#ffe6a3', label: 'Tamid dawn ray' },
        { color: '#d89b2b', label: 'Low east wall crest' },
      ],
    },
    he: {
      title: 'ציר פרה אדומה ותמיד של שחר',
      body: 'הכותל המזרחי הונמך כדי שהכהן המזה דם הפרה האדומה בהר המשחה יוכל לראות ישירות לתוך פתח ההיכל (מידות ב׳:ד׳; פרה ג׳:ו׳). הקרן הבהירה מסמנת את יישור השחר בפתיחת השער לתמיד.',
      swatches: [
        { color: '#f5be41', label: 'ציר פרה אדומה' },
        { color: '#ffe6a3', label: 'קרן שחר · תמיד' },
        { color: '#d89b2b', label: 'רום הכותל המזרחי' },
      ],
    },
    yi: {
      title: 'ליניע פון פרה אדומה און תמיד של שחר',
      body: 'דער מזרח־מויער איז געווען נידעריגער כּדי דער כּהן אויפן הר המשחה זאָל קענען אַריינקוקן גלייך אין טיר פון היכל (מידות ב׳:ד׳; פרה ג׳:ו׳). די ליכטיגע שטראַל ווייזט די פאַרטאָגס־ליניע פאַרן תמיד.',
      swatches: [
        { color: '#f5be41', label: 'פרה אדומה ליניע' },
        { color: '#ffe6a3', label: 'פאַרטאָגס־שטראַל' },
        { color: '#d89b2b', label: 'מזרח־מויער שפּיץ' },
      ],
    },
    fr: {
      title: 'Axe de la Para Adouma et du Tamid',
      body: 'Le mur est était abaissé afin que le Cohen sur le mont des Oliviers voie directement l’entrée du Héikhal (Middot 2:4 ; Para 3:6). Le rayon pâle indique l’alignement du Tamid à l’aube.',
      swatches: [
        { color: '#f5be41', label: 'Axe Para Adouma' },
        { color: '#ffe6a3', label: 'Rayon de l’aube' },
        { color: '#d89b2b', label: 'Crête mur est' },
      ],
    },
    ru: {
      title: 'Ось Пара Адума и утреннего Тамида',
      body: 'Восточная стена была ниже, чтобы коэн на Масличной горе видел прямо вход в Эйхал (Мидот 2:4; Пара 3:6). Светлый луч отмечает линию утреннего Тамида.',
      swatches: [
        { color: '#f5be41', label: 'Ось Пара Адума' },
        { color: '#ffe6a3', label: 'Луч рассвета' },
        { color: '#d89b2b', label: 'Край восточной стены' },
      ],
    },
    es: {
      title: 'Eje de la Pará Adumá y del Tamid',
      body: 'El muro oriental era más bajo para que el Cohén en el monte de los Olivos viera directamente la puerta del Heijal (Midot 2:4; Pará 3:6). El rayo pálido muestra la alineación del alba.',
      swatches: [
        { color: '#f5be41', label: 'Eje Pará Adumá' },
        { color: '#ffe6a3', label: 'Rayo del alba' },
        { color: '#d89b2b', label: 'Muro oriental bajo' },
      ],
    },
  },
  mishkan: {
    en: {
      title: 'Mishkan · Four Degalim Cardinal Axis',
      body: 'The tribes encamped in four banners along the cardinal directions around the courtyard and Machaneh Leviyah (Bamidbar 2:1–34): Yehudah (E), Reuven (S), Efrayim (W), and Dan (N).',
      swatches: [
        { color: '#3b6cb0', label: 'Yehudah (E)' },
        { color: '#c85f3e', label: 'Reuven (S)' },
        { color: '#7d9658', label: 'Efrayim (W)' },
        { color: '#4f6d9a', label: 'Dan (N)' },
        { color: '#e5c77a', label: 'Leviyah (46 m)' },
      ],
    },
    he: {
      title: 'המשכן · ארבעת הדגלים וארבע הרוחות',
      body: 'השבטים חנו סביב המשכן בארבעה דגלים לפי ארבע רוחות השמים סביב מחנה לויה (במדבר ב׳:א׳–ל״ד): יהודה במזרח, ראובן בדרום, אפרים במערב ודן בצפון.',
      swatches: [
        { color: '#3b6cb0', label: 'יהודה (מזרח)' },
        { color: '#c85f3e', label: 'ראובן (דרום)' },
        { color: '#7d9658', label: 'אפרים (מערב)' },
        { color: '#4f6d9a', label: 'דן (צפון)' },
        { color: '#e5c77a', label: 'מחנה לויה (46 מ׳)' },
      ],
    },
    yi: {
      title: 'משכן · פיר דגלים און פיר זייטן',
      body: 'די שבטים האָבן גערוט אַרום דעם משכן אין פיר דגלים אַרום מחנה לויה (במדבר ב׳:א׳–ל״ד): יהודה (מזרח), ראובן (דרום), אפרים (מערב) און דן (צפון).',
      swatches: [
        { color: '#3b6cb0', label: 'יהודה (מזרח)' },
        { color: '#c85f3e', label: 'ראובן (דרום)' },
        { color: '#7d9658', label: 'אפרים (מערב)' },
        { color: '#4f6d9a', label: 'דן (צפון)' },
        { color: '#e5c77a', label: 'מחנה לויה (46 מ׳)' },
      ],
    },
    fr: {
      title: 'Michkan · Quatre Dégalim et axes cardinaux',
      body: 'Les tribus campaient sous quatre bannières autour du parvis et de Ma’hané Léviah (Bamidbar 2:1–34) : Yéhouda (E), Réouvène (S), Éphraïm (O) et Dan (N).',
      swatches: [
        { color: '#3b6cb0', label: 'Yéhouda (E)' },
        { color: '#c85f3e', label: 'Réouvène (S)' },
        { color: '#7d9658', label: 'Éphraïm (O)' },
        { color: '#4f6d9a', label: 'Dan (N)' },
        { color: '#e5c77a', label: 'Léviah (46 m)' },
      ],
    },
    ru: {
      title: 'Мишкан · Четыре знамени и стороны света',
      body: 'Колена располагались под четырьмя знамёнами вокруг двора и Махане Левия (Бамидбар 2:1–34): Йегуда (В), Реувен (Ю), Эфраим (З) и Дан (С).',
      swatches: [
        { color: '#3b6cb0', label: 'Йегуда (В)' },
        { color: '#c85f3e', label: 'Реувен (Ю)' },
        { color: '#7d9658', label: 'Эфраим (З)' },
        { color: '#4f6d9a', label: 'Дан (С)' },
        { color: '#e5c77a', label: 'Левия (46 м)' },
      ],
    },
    es: {
      title: 'Mishkán · Cuatro Degalim y ejes cardinales',
      body: 'Las tribus acampaban en cuatro estandartes alrededor del patio y Majané Leviá (Bamidbar 2:1–34): Yehudá (E), Reuvén (S), Efraim (O) y Dan (N).',
      swatches: [
        { color: '#3b6cb0', label: 'Yehudá (E)' },
        { color: '#c85f3e', label: 'Reuvén (S)' },
        { color: '#7d9658', label: 'Efraim (O)' },
        { color: '#4f6d9a', label: 'Dan (N)' },
        { color: '#e5c77a', label: 'Leviá (46 m)' },
      ],
    },
  },
  rishon: {
    en: {
      title: 'Bayis Rishon · Solomonic Axis & Gihon',
      body: 'East–west sacred axis from Har HaZeisim across Kidron through Goren Aravnah into Shlomo’s Devir (Shmuel II 24:18–25; Melachim I 6:19). The cyan-gold line traces the Gihon Spring → Ophel ridge bearing (Melachim I 1:33–38).',
      swatches: [
        { color: '#f2c14e', label: 'Sacred E–W axis' },
        { color: '#58c9d4', label: 'Gihon → Ophel' },
      ],
    },
    he: {
      title: 'בית ראשון · ציר שלמה ומעיין הגיחון',
      body: 'ציר קודש ממזרח למערב, מהר הזיתים מעבר לנחל קדרון דרך גורן ארוונה אל דביר שלמה (שמואל ב׳ כ״ד:י״ח–כ״ה; מלכים א׳ ו׳:י״ט). הקו התכול־זהב מסמן את הכיוון ממעיין הגיחון אל שלוחת העופל (מלכים א׳ א׳:ל״ג–ל״ח).',
      swatches: [
        { color: '#f2c14e', label: 'ציר מזרח–מערב' },
        { color: '#58c9d4', label: 'גיחון ← עופל' },
      ],
    },
    yi: {
      title: 'בית ראשון · שלמה המלכס ליניע און גיחון',
      body: 'די הייליגע מזרח־מערב ליניע פון הר הזיתים איבער נחל קדרון דורך גורן ארוונה אין דביר פון שלמה (שמואל ב׳ כ״ד:י״ח–כ״ה; מלכים א׳ ו׳:י״ט). די בלוי־גאָלדענע ליניע ווייזט דעם וועג פון מעיין הגיחון צום עופל.',
      swatches: [
        { color: '#f2c14e', label: 'מזרח–מערב ליניע' },
        { color: '#58c9d4', label: 'גיחון ← עופל' },
      ],
    },
    fr: {
      title: 'Premier Temple · Axe de Salomon et Gui’hon',
      body: 'Axe sacré est–ouest du mont des Oliviers au Dévir de Salomon par le Cédron et l’aire d’Aravna (Chmouel II 24:18–25 ; Mélakhim I 6:19). La ligne relie la source du Gui’hon à l’Ophel.',
      swatches: [
        { color: '#f2c14e', label: 'Axe sacré E–O' },
        { color: '#58c9d4', label: 'Gui’hon → Ophel' },
      ],
    },
    ru: {
      title: 'Первый Храм · Ось Шломо и Гихон',
      body: 'Священная ось с востока на запад от Масличной горы через Кедрон и гумно Аравны к Двиру Шломо (Шмуэль II 24:18–25; Млахим I 6:19). Линия отмечает направление Гихон → Офель.',
      swatches: [
        { color: '#f2c14e', label: 'Ось В–З' },
        { color: '#58c9d4', label: 'Гихон → Офель' },
      ],
    },
    es: {
      title: 'Primer Templo · Eje de Shlomó y Guijón',
      body: 'Eje sagrado este–oeste desde el monte de los Olivos cruzando Kidrón hasta el Devir de Shlomó (Shmuel II 24:18–25; Melajim I 6:19). La línea traza la fuente de Guijón → Ofel.',
      swatches: [
        { color: '#f2c14e', label: 'Eje sagrado E–O' },
        { color: '#58c9d4', label: 'Guijón → Ofel' },
      ],
    },
  },
};

function kindForEra(era: TempleEraId): SightlineKind {
  if (era === 'givon') return 'givon';
  if (era === 'shiloh') return 'shiloh';
  if (era === 'mishkan') return 'mishkan';
  if (era === 'bayis_rishon') return 'rishon';
  return 'parah';
}

function noRay<T extends THREE.Object3D>(obj: T): T {
  obj.raycast = () => undefined;
  obj.castShadow = false;
  obj.receiveShadow = false;
  return obj;
}

class OverlayBuilder {
  readonly geos: THREE.BufferGeometry[] = [];
  readonly mats: THREE.Material[] = [];

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  stdMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({
      ...params,
      side: THREE.FrontSide,
    });
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return this.mat(m);
  }

  basicMat(params: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial {
    return this.mat(new THREE.MeshBasicMaterial({
      ...params,
      side: THREE.FrontSide,
    }));
  }

  lineMat(color: THREE.ColorRepresentation, opacity = 1): THREE.LineBasicMaterial {
    return this.mat(new THREE.LineBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
    }));
  }

  mesh(name: string, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const m = noRay(new THREE.Mesh(geometry, material));
    m.name = name;
    return m;
  }

  beam(
    name: string,
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    radius: number,
    material: THREE.Material,
    radialSegments = 10,
  ): THREE.Mesh | null {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const delta = vb.clone().sub(va);
    const len = delta.length();
    if (len < 1e-4) return null;
    const g = this.geo(new THREE.CylinderGeometry(radius, radius, len, radialSegments, 1, false));
    const m = this.mesh(name, g, material);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, delta.divideScalar(len));
    return m;
  }

  beaconPost(
    name: string,
    x: number,
    yBase: number,
    yTop: number,
    radius: number,
    color: number,
    emissive: number,
    finialSize = 1.4,
  ): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    const postMat = this.stdMat({
      color,
      emissive,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.34,
    });
    const finialMat = this.stdMat({
      color: emissive,
      emissive,
      emissiveIntensity: 0.85,
      metalness: 0.55,
      roughness: 0.25,
    });
    const shaft = this.beam(`${name}-shaft`, [x, yBase, 0], [x, yTop, 0], radius, postMat, 8);
    if (shaft) g.add(shaft);
    const finial = this.mesh(`${name}-finial`, this.geo(new THREE.OctahedronGeometry(finialSize, 0)), finialMat);
    finial.position.set(x, yTop + finialSize * 0.65, 0);
    g.add(finial);
    const ringGeo = this.geo(new THREE.RingGeometry(finialSize * 1.1, finialSize * 1.65, 28));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = this.basicMat({
      color: emissive,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const ring = this.mesh(`${name}-ring`, ringGeo, ringMat);
    ring.position.set(x, yBase + 0.35, 0);
    g.add(ring);
    return g;
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
  }
}

/**
 * Push a horizontal terrain-conforming quad with strictly CCW upward (`+Y`) winding for `THREE.FrontSide`.
 * Corner ordering around centre `(ox, oz)`: `a=(r0, t0)`, `b=(r1, t0)`, `c=(r1, t1)`, `d=(r0, t1)`.
 * Since increasing `theta` moves clockwise from above, `(a, d, c)` and `(a, c, b)` yield `+Y` normals.
 */
function pushRadialQuad(
  positions: number[],
  colors: number[],
  indices: number[],
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number,
  col: THREE.Color,
): void {
  const base = positions.length / 3;
  positions.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
  for (let i = 0; i < 4; i++) colors.push(col.r, col.g, col.b);
  indices.push(base, base + 3, base + 2, base, base + 2, base + 1);
}

function buildShilohViewshed(b: OverlayBuilder): THREE.Group {
  const root = new THREE.Group();
  root.name = 'sightlines-shiloh';
  tagSource(root, 'shiloh_kodashim_kalim');

  const obsX = -42.7;
  const obsY = 4.5;
  const obsZ = 0;
  const azimuths = 72;
  const dTheta = TAU / azimuths;
  const radii: number[] = [];
  for (let r = 25; r < 620; r += 15) radii.push(r);
  radii.push(620);

  const visibleCol = new THREE.Color('#6ad99a');
  const shadowCol = new THREE.Color('#525c6b');
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < azimuths; i++) {
    const t0 = i * dTheta;
    const t1 = (i + 1) * dTheta;
    const tMid = (t0 + t1) * 0.5;
    const c0 = Math.cos(t0), s0 = Math.sin(t0);
    const c1 = Math.cos(t1), s1 = Math.sin(t1);
    const cM = Math.cos(tMid), sM = Math.sin(tMid);
    let maxAngle = -Infinity;

    for (let j = 0; j < radii.length - 1; j++) {
      const r0 = radii[j]!;
      const r1 = radii[j + 1]!;
      const rM = (r0 + r1) * 0.5;

      const sampleY = shilohElevationAt(obsX + rM * cM, obsZ + rM * sM);
      const angle = Math.atan2(sampleY - obsY, rM);
      const visible = angle >= maxAngle - 0.015;
      if (angle > maxAngle) maxAngle = angle;

      const ax = obsX + r0 * c0, az = obsZ + r0 * s0;
      const bx = obsX + r1 * c0, bz = obsZ + r1 * s0;
      const cx = obsX + r1 * c1, cz = obsZ + r1 * s1;
      const dx = obsX + r0 * c1, dz = obsZ + r0 * s1;
      pushRadialQuad(
        positions, colors, indices,
        ax, shilohElevationAt(ax, az) + 0.85, az,
        bx, shilohElevationAt(bx, bz) + 0.85, bz,
        cx, shilohElevationAt(cx, cz) + 0.85, cz,
        dx, shilohElevationAt(dx, dz) + 0.85, dz,
        visible ? visibleCol : shadowCol,
      );
    }
  }

  const viewshedGeo = b.geo(new THREE.BufferGeometry());
  viewshedGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  viewshedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  viewshedGeo.setIndex(indices);
  viewshedGeo.computeVertexNormals();

  const viewshedMat = b.basicMat({
    vertexColors: true,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  root.add(b.mesh('shiloh-viewshed-mesh', viewshedGeo, viewshedMat));

  // Golden 600 m terrain-conforming radial ring (ribbon + crisp line loop).
  const ringSegs = 144;
  const ringR = 600;
  const ringHalfW = 1.6;
  const ringPos: number[] = [];
  const ringCol: number[] = [];
  const ringIdx: number[] = [];
  const goldCol = new THREE.Color('#e6c15a');
  const linePts: THREE.Vector3[] = [];
  for (let i = 0; i < ringSegs; i++) {
    const t0 = (i / ringSegs) * TAU;
    const t1 = ((i + 1) / ringSegs) * TAU;
    const c0 = Math.cos(t0), s0 = Math.sin(t0);
    const c1 = Math.cos(t1), s1 = Math.sin(t1);
    const rIn = ringR - ringHalfW;
    const rOut = ringR + ringHalfW;
    const ax = obsX + rIn * c0, az = obsZ + rIn * s0;
    const bx = obsX + rOut * c0, bz = obsZ + rOut * s0;
    const cx = obsX + rOut * c1, cz = obsZ + rOut * s1;
    const dx = obsX + rIn * c1, dz = obsZ + rIn * s1;
    pushRadialQuad(
      ringPos, ringCol, ringIdx,
      ax, shilohElevationAt(ax, az) + 1.35, az,
      bx, shilohElevationAt(bx, bz) + 1.35, bz,
      cx, shilohElevationAt(cx, cz) + 1.35, cz,
      dx, shilohElevationAt(dx, dz) + 1.35, dz,
      goldCol,
    );
    const lx = obsX + ringR * c0;
    const lz = obsZ + ringR * s0;
    linePts.push(new THREE.Vector3(lx, shilohElevationAt(lx, lz) + 1.9, lz));
  }
  const ringGeo = b.geo(new THREE.BufferGeometry());
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
  ringGeo.setAttribute('color', new THREE.Float32BufferAttribute(ringCol, 3));
  ringGeo.setIndex(ringIdx);
  ringGeo.computeVertexNormals();
  root.add(b.mesh('shiloh-ring-600m', ringGeo, b.basicMat({
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  })));
  const loop = noRay(new THREE.LineLoop(
    b.geo(new THREE.BufferGeometry().setFromPoints(linePts)),
    b.lineMat('#f7dc84', 0.92),
  ));
  loop.name = 'shiloh-ring-600m-line';
  root.add(loop);

  // Subtle cardinal terrain-hugging bearing lines from the observer platform.
  const cardinalMat = b.lineMat('#f0cf70', 0.55);
  for (let d = 0; d < 4; d++) {
    const theta = (d * Math.PI) / 2;
    const ct = Math.cos(theta), st = Math.sin(theta);
    const pts: THREE.Vector3[] = [];
    for (let r = 25; r <= 600; r += 25) {
      const px = obsX + r * ct;
      const pz = obsZ + r * st;
      pts.push(new THREE.Vector3(px, shilohElevationAt(px, pz) + 1.4, pz));
    }
    const ray = noRay(new THREE.Line(b.geo(new THREE.BufferGeometry().setFromPoints(pts)), cardinalMat));
    ray.name = `shiloh-cardinal-${d}`;
    root.add(ray);
  }

  // Summit observer beacon post.
  const baseTerrainY = shilohElevationAt(obsX, obsZ);
  root.add(b.beaconPost('shiloh-summit-beacon', obsX, baseTerrainY, obsY, 0.34, 0xd4a438, 0x6ad99a, 1.35));

  return root;
}

function buildParahAxial(b: OverlayBuilder, era: 'bayis_sheni_ezra' | 'bayis_sheni' | 'bayis_shlishi'): THREE.Group {
  const root = new THREE.Group();
  root.name = `sightlines-parah-${era}`;
  tagSource(root, 'parah_adumah_causeway');

  const olives: readonly [number, number, number] = [540, 68, 0];
  const wallCrest: readonly [number, number, number] = [120, 4, 0];

  let heichalX: number;
  let heichalY: number;
  if (era === 'bayis_shlishi') {
    const plan = ERA_LAYOUT.bayis_shlishi;
    heichalX = (plan.houseEast - 22) * AMAH;
    // Azarah floor + 6-amah Sanctuary plinth + mid-height of the monumental Ulam doorway.
    heichalY = (plan.azarahLevel + 6 + 20) * AMAH;
  } else {
    const plan = ERA_LAYOUT[era];
    heichalX = (plan.heichalEast - 22) * AMAH;
    // Ulam floor + doorway mid-height (~16 m above world datum).
    heichalY = (plan.levels.ulam + 11.3) * AMAH;
  }
  const heichal: readonly [number, number, number] = [heichalX, heichalY, 0];

  // Primary straight Parah Adumah axial sightline (Har HaMishchah -> Heichal doorway).
  const goldMat = b.stdMat({
    color: 0xf5be41,
    emissive: 0xf0aa24,
    emissiveIntensity: 0.72,
    metalness: 0.45,
    roughness: 0.3,
    transparent: true,
    opacity: 0.88,
  });
  const glowBeamMat = b.basicMat({
    color: 0xf6c957,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const axisCore = b.beam('parah-axis-core', olives, heichal, 0.34, goldMat, 10);
  if (axisCore) root.add(axisCore);
  const axisHalo = b.beam('parah-axis-halo', olives, heichal, 1.15, glowBeamMat, 10);
  if (axisHalo) root.add(axisHalo);

  // Crisp centerline highlight.
  const axisLine = noRay(new THREE.Line(
    b.geo(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(olives[0], olives[1], olives[2]),
      new THREE.Vector3(heichal[0], heichal[1], heichal[2]),
    ])),
    b.lineMat('#ffe9a8', 0.95),
  ));
  axisLine.name = 'parah-axis-line';
  root.add(axisLine);

  // Clearance vertical indicator from low eastern wall / Sha'ar Shushan crest [120, 4, 0] up to the ray.
  const tWall = (olives[0] - wallCrest[0]) / (olives[0] - heichal[0]);
  const rayYAtWall = olives[1] + (heichal[1] - olives[1]) * tWall;
  const wallDrop = b.beam(
    'parah-wall-clearance',
    [wallCrest[0], wallCrest[1], wallCrest[2]],
    [wallCrest[0], rayYAtWall, 0],
    0.22,
    b.basicMat({ color: 0xf2b938, transparent: true, opacity: 0.72, depthWrite: false }),
    8,
  );
  if (wallDrop) root.add(wallDrop);

  // Dawn equinoctial solar ray for Tamid morning gate opening (entering from east +X, slightly angled upward toward +X).
  const dawnEast: readonly [number, number, number] = [480, heichalY + 38, 1.6];
  const dawnHeichal: readonly [number, number, number] = [heichalX, heichalY + 0.2, 1.6];
  const dawnBeam = b.beam(
    'tamid-dawn-ray',
    dawnEast,
    dawnHeichal,
    1.85,
    b.basicMat({ color: 0xffe6a3, transparent: true, opacity: 0.24, depthWrite: false }),
    12,
  );
  if (dawnBeam) root.add(dawnBeam);
  const dawnLine = noRay(new THREE.Line(
    b.geo(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(dawnEast[0], dawnEast[1], dawnEast[2]),
      new THREE.Vector3(dawnHeichal[0], dawnHeichal[1], dawnHeichal[2]),
    ])),
    b.lineMat('#fff2c9', 0.85),
  ));
  dawnLine.name = 'tamid-dawn-line';
  root.add(dawnLine);

  // Crisp bearing ticks every 50 m along the ground reference & axial sightline.
  const tickPts: number[] = [];
  for (let x = 0; x <= 500; x += 50) {
    const t = (olives[0] - x) / (olives[0] - heichal[0]);
    const yRay = olives[1] + (heichal[1] - olives[1]) * t;
    // Perpendicular cross-tick on the beam.
    tickPts.push(x, yRay, -4.5, x, yRay, 4.5);
    // Low datum ground tick over Har HaBayis & Kidron corridor.
    const yGround = x <= wallCrest[0]
      ? wallCrest[1] + 0.45
      : wallCrest[1] + (olives[1] - wallCrest[1]) * ((x - wallCrest[0]) / (olives[0] - wallCrest[0]));
    tickPts.push(x, yGround, -5.0, x, yGround, 5.0);
    // Faint vertical survey drop linking datum tick partway upward.
    tickPts.push(x, yGround, 0, x, yGround + Math.min(3.5, Math.max(1.2, (yRay - yGround) * 0.2)), 0);
  }
  const tickGeo = b.geo(new THREE.BufferGeometry());
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
  const ticks = noRay(new THREE.LineSegments(tickGeo, b.lineMat('#f2cc6c', 0.65)));
  ticks.name = 'parah-bearing-ticks-50m';
  root.add(ticks);

  // Station beacons at Har HaMishchah, low eastern wall / Sha'ar Shushan, and Heichal entrance.
  root.add(b.beaconPost('parah-olives-beacon', olives[0], olives[1] - 12, olives[1], 0.42, 0xc9962a, 0xf5be41, 2.2));
  root.add(b.beaconPost('parah-wall-beacon', wallCrest[0], wallCrest[1], wallCrest[1] + 5.2, 0.3, 0xd89b2b, 0xffdd78, 1.45));
  root.add(b.beaconPost('parah-heichal-beacon', heichal[0], heichal[1] - 5.5, heichal[1], 0.32, 0xe0b23c, 0xffe6a3, 1.65));

  return root;
}

function addSectorRibbon(
  b: OverlayBuilder,
  cx: number,
  cz: number,
  y: number,
  rInner: number,
  rOuter: number,
  thetaStart: number,
  thetaEnd: number,
  segments: number,
  colorHex: string,
  opacity: number,
  name: string,
): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const col = new THREE.Color(colorHex);
  const step = (thetaEnd - thetaStart) / segments;
  for (let i = 0; i < segments; i++) {
    const t0 = thetaStart + i * step;
    const t1 = t0 + step;
    const c0 = Math.cos(t0), s0 = Math.sin(t0);
    const c1 = Math.cos(t1), s1 = Math.sin(t1);
    pushRadialQuad(
      positions, colors, indices,
      cx + rInner * c0, y, cz + rInner * s0,
      cx + rOuter * c0, y, cz + rOuter * s0,
      cx + rOuter * c1, y, cz + rOuter * s1,
      cx + rInner * c1, y, cz + rInner * s1,
      col,
    );
  }
  const geo = b.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return b.mesh(name, geo, b.basicMat({
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }));
}

function buildMishkanDegalim(b: OverlayBuilder): THREE.Group {
  const root = new THREE.Group();
  root.name = 'sightlines-mishkan';
  tagSource(root, 'mishkan_courtyard_pillars');

  const cx = -42;
  const cy = 0.4;
  const cz = 0;
  const rayLen = 180;
  const leviRadius = 46;

  // Verify courtyard clearance directly against ERA_LAYOUT.mishkan (half-span < 46 m).
  const courtHalfEW = (ERA_LAYOUT.mishkan.courtyard.x1 - ERA_LAYOUT.mishkan.courtyard.x0) * 0.5 * AMAH;
  const innerArcStart = Math.max(leviRadius + 2, courtHalfEW + 4);

  const degalim = [
    { id: 'yehudah', theta: 0, fill: '#3b6cb0', rim: '#e0be5a' },        // East (+X): royal gold-blue
    { id: 'reuven', theta: Math.PI / 2, fill: '#c85f3e', rim: '#e48d68' }, // South (+Z): warm terracotta
    { id: 'efrayim', theta: Math.PI, fill: '#7d9658', rim: '#adc486' },    // West (-X): sage-olive
    { id: 'dan', theta: -Math.PI / 2, fill: '#4f6d9a', rim: '#8fa9cf' },   // North (-Z): slate-sapphire
  ] as const;

  for (const d of degalim) {
    const start = d.theta - Math.PI / 4 + 0.04;
    const end = d.theta + Math.PI / 4 - 0.04;
    root.add(addSectorRibbon(
      b, cx, cz, cy - 0.05, innerArcStart, 166, start, end, 24, d.fill, 0.22, `mishkan-degel-${d.id}`,
    ));
    root.add(addSectorRibbon(
      b, cx, cz, cy + 0.02, 163, 167.5, start, end, 24, d.rim, 0.68, `mishkan-degel-rim-${d.id}`,
    ));
  }

  // Inner Levitical camp ring (r = 46 m).
  root.add(addSectorRibbon(
    b, cx, cz, cy + 0.06, leviRadius - 1.1, leviRadius + 1.1, 0, TAU, 72, '#e5c77a', 0.72, 'mishkan-leviyah-ring',
  ));
  const leviPts: THREE.Vector3[] = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * TAU;
    leviPts.push(new THREE.Vector3(cx + leviRadius * Math.cos(t), cy + 0.35, cz + leviRadius * Math.sin(t)));
  }
  const leviLoop = noRay(new THREE.LineLoop(
    b.geo(new THREE.BufferGeometry().setFromPoints(leviPts)),
    b.lineMat('#f5dfa0', 0.9),
  ));
  leviLoop.name = 'mishkan-leviyah-line';
  root.add(leviLoop);

  // Four cardinal orientation rays extending 180 m out from [-42, 0.4, 0] with directional arrow tips.
  for (const d of degalim) {
    const dx = Math.cos(d.theta);
    const dz = Math.sin(d.theta);
    const tipX = cx + dx * rayLen;
    const tipZ = cz + dz * rayLen;
    const rayMat = b.stdMat({
      color: d.rim,
      emissive: d.rim,
      emissiveIntensity: 0.55,
      metalness: 0.4,
      roughness: 0.35,
    });
    const shaft = b.beam(
      `mishkan-cardinal-${d.id}`,
      [cx + dx * 6, cy + 0.25, cz + dz * 6],
      [tipX, cy + 0.25, tipZ],
      0.32,
      rayMat,
      8,
    );
    if (shaft) root.add(shaft);

    const coneGeo = b.geo(new THREE.ConeGeometry(2.6, 8.5, 8));
    const cone = b.mesh(`mishkan-arrow-${d.id}`, coneGeo, rayMat);
    cone.position.set(tipX + dx * 4.2, cy + 0.25, tipZ + dz * 4.2);
    cone.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx, 0, dz));
    root.add(cone);
  }

  // Subtle center datum marker ring around the Mishkan.
  root.add(addSectorRibbon(
    b, cx, cz, cy + 0.1, 4.8, 5.6, 0, TAU, 36, '#f0d27a', 0.72, 'mishkan-center-ring',
  ));

  return root;
}

function buildBayisRishonAxis(b: OverlayBuilder): THREE.Group {
  const root = new THREE.Group();
  root.name = 'sightlines-bayis-rishon';
  tagSource(root, 'goren_aravnah');

  const harHaZeisim: readonly [number, number, number] = [480, 56, 0];
  const gorenAravnah: readonly [number, number, number] = [0, 6, 0];
  const devir: readonly [number, number, number] = [-60, 8, 0];

  // Solomonic East-West sacred axis (Har HaZeisim -> Kidron -> Goren Aravnah -> Devir).
  const goldMat = b.stdMat({
    color: 0xf2c14e,
    emissive: 0xe8a828,
    emissiveIntensity: 0.68,
    metalness: 0.5,
    roughness: 0.3,
    transparent: true,
    opacity: 0.88,
  });
  const eastSeg = b.beam('rishon-axis-east', harHaZeisim, gorenAravnah, 0.34, goldMat, 10);
  if (eastSeg) root.add(eastSeg);
  const westSeg = b.beam('rishon-axis-west', gorenAravnah, devir, 0.34, goldMat, 10);
  if (westSeg) root.add(westSeg);

  const axisLine = noRay(new THREE.Line(
    b.geo(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...harHaZeisim),
      new THREE.Vector3(...gorenAravnah),
      new THREE.Vector3(...devir),
    ])),
    b.lineMat('#ffe9a6', 0.94),
  ));
  axisLine.name = 'rishon-axis-line';
  root.add(axisLine);

  // Bearing ticks every 50 m along the East-West axis.
  const tickPts: number[] = [];
  for (let x = -50; x <= 450; x += 50) {
    const y = x >= 0
      ? gorenAravnah[1] + ((harHaZeisim[1] - gorenAravnah[1]) * x) / harHaZeisim[0]
      : gorenAravnah[1] + ((devir[1] - gorenAravnah[1]) * x) / devir[0];
    tickPts.push(x, y, -4.5, x, y, 4.5);
  }
  const tickGeo = b.geo(new THREE.BufferGeometry());
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
  const ticks = noRay(new THREE.LineSegments(tickGeo, b.lineMat('#f5cf70', 0.68)));
  ticks.name = 'rishon-bearing-ticks';
  root.add(ticks);

  root.add(b.beaconPost('rishon-zeisim-beacon', harHaZeisim[0], harHaZeisim[1] - 12, harHaZeisim[1], 0.4, 0xc9962a, 0xf2c14e, 2.1));
  root.add(b.beaconPost('rishon-aravnah-beacon', gorenAravnah[0], 0, gorenAravnah[1], 0.32, 0xd8a838, 0xffe48c, 1.55));
  root.add(b.beaconPost('rishon-devir-beacon', devir[0], 0, devir[1], 0.32, 0xe0b23c, 0xffe8a3, 1.65));

  // Cyan-gold Gihon Spring -> Ophel ridge sightline bearing toward the SE ridge.
  const gihonGroup = new THREE.Group();
  gihonGroup.name = 'rishon-gihon-ophel-bearing';
  tagSource(gihonGroup, 'warrens_shaft_gihon');
  const gihon: readonly [number, number, number] = [132, -16, 411];
  const ophel: readonly [number, number, number] = [18, -4, 225];
  const gihonMat = b.stdMat({
    color: 0x58c9d4,
    emissive: 0x3ba8b8,
    emissiveIntensity: 0.72,
    metalness: 0.42,
    roughness: 0.32,
    transparent: true,
    opacity: 0.88,
  });
  const gihonSeg = b.beam('gihon-to-ophel', gihon, ophel, 0.34, gihonMat, 10);
  if (gihonSeg) gihonGroup.add(gihonSeg);
  const ophelToMount = b.beam(
    'ophel-to-aravnah',
    ophel,
    gorenAravnah,
    0.26,
    b.basicMat({ color: 0x8ad8d4, transparent: true, opacity: 0.65, depthWrite: false }),
    8,
  );
  if (ophelToMount) gihonGroup.add(ophelToMount);
  const gihonLine = noRay(new THREE.Line(
    b.geo(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...gihon),
      new THREE.Vector3(...ophel),
      new THREE.Vector3(...gorenAravnah),
    ])),
    b.lineMat('#c8f4f0', 0.9),
  ));
  gihonLine.name = 'gihon-ophel-line';
  gihonGroup.add(gihonLine);

  // Vertical anchor markers at Gihon Spring and Ophel gatehouse ridge.
  const gihonAnchor = b.beam('gihon-anchor', [gihon[0], gihon[1] - 24, gihon[2]], gihon, 0.28, gihonMat, 8);
  if (gihonAnchor) gihonGroup.add(gihonAnchor);
  const ophelAnchor = b.beam('ophel-anchor', [ophel[0], ophel[1] - 18, ophel[2]], ophel, 0.26, gihonMat, 8);
  if (ophelAnchor) gihonGroup.add(ophelAnchor);
  const gihonFinial = b.mesh('gihon-finial', b.geo(new THREE.OctahedronGeometry(1.7, 0)), gihonMat);
  gihonFinial.position.set(gihon[0], gihon[1] + 1.1, gihon[2]);
  gihonGroup.add(gihonFinial);
  const ophelFinial = b.mesh('ophel-finial', b.geo(new THREE.OctahedronGeometry(1.5, 0)), gihonMat);
  ophelFinial.position.set(ophel[0], ophel[1] + 1.0, ophel[2]);
  gihonGroup.add(ophelFinial);
  root.add(gihonGroup);

  return root;
}

function createCaptionPill(): {
  pill: HTMLDivElement | null;
  titleEl: HTMLDivElement | null;
  bodyEl: HTMLParagraphElement | null;
  legendEl: HTMLDivElement | null;
} {
  if (typeof document === 'undefined') {
    return { pill: null, titleEl: null, bodyEl: null, legendEl: null };
  }
  const pill = document.createElement('div');
  pill.className = 'vc-legend vc-sightlines';
  pill.hidden = true;
  pill.inert = true;
  pill.setAttribute('role', 'status');
  pill.setAttribute('aria-live', 'polite');
  Object.assign(pill.style, {
    display: 'none',
    position: 'fixed',
    zIndex: 'var(--z-kedushah, 30)',
    insetInlineStart: 'max(12px, var(--safe-inline-start, env(safe-area-inset-left, 0px)))',
    bottom: 'max(16px, calc(env(safe-area-inset-bottom) + 12px))',
    left: 'auto',
    transform: 'none',
    width: 'min(22rem, calc(100vw - 24px))',
    boxSizing: 'border-box',
    padding: '9px 12px',
    border: '1px solid var(--hud-hair, rgba(224, 190, 90, 0.42))',
    borderRadius: '10px',
    background: 'linear-gradient(120deg, rgba(28, 23, 17, 0.94), rgba(12, 13, 18, 0.92))',
    boxShadow: '0 8px 28px rgba(0, 0, 0, 0.4)',
    color: 'var(--hud-ivory, #f6efe0)',
    fontFamily: 'var(--font-ui, system-ui, sans-serif)',
    fontSize: '0.78rem',
    lineHeight: '1.42',
    pointerEvents: 'none',
  });

  const titleEl = document.createElement('div');
  Object.assign(titleEl.style, {
    color: 'var(--hud-gold, #e0be5a)',
    fontWeight: '600',
    fontSize: '0.84rem',
    marginBottom: '3px',
  });

  const bodyEl = document.createElement('p');
  Object.assign(bodyEl.style, {
    margin: '0 0 6px',
    color: 'var(--hud-ivory, #f6efe0)',
  });

  const legendEl = document.createElement('div');
  Object.assign(legendEl.style, {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px 12px',
    fontSize: '0.72rem',
    color: 'var(--hud-dim, #cdc2ac)',
  });

  pill.append(titleEl, bodyEl, legendEl);
  const host = document.querySelector('#ui') ?? document.body;
  host?.appendChild(pill);
  return { pill, titleEl, bodyEl, legendEl };
}

export function buildSightlinesOverlay(): SightlinesOverlayController {
  const group = new THREE.Group();
  group.name = 'sightlines-overlay';
  group.visible = false;

  const builder = new OverlayBuilder();
  const { pill, titleEl, bodyEl, legendEl } = createCaptionPill();

  let active = false;
  let disposed = false;
  let currentEra: TempleEraId = 'bayis_shlishi';
  let builtEra: TempleEraId | null = null;
  let currentLang: Lang = 'en';

  function clearScene(): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]!);
    }
    builder.dispose();
    builtEra = null;
  }

  function renderCaption(): void {
    if (!pill || !titleEl || !bodyEl || !legendEl) return;
    const copy = CAPTIONS[kindForEra(currentEra)][currentLang] ?? CAPTIONS[kindForEra(currentEra)][baseLang(currentLang)];
    const rtl = isRtlLang(currentLang);
    pill.lang = currentLang;
    pill.dir = rtl ? 'rtl' : 'ltr';
    pill.style.textAlign = rtl ? 'right' : 'left';
    titleEl.textContent = copy.title;
    bodyEl.textContent = copy.body;
    legendEl.replaceChildren(...copy.swatches.map(({ color, label }) => {
      const item = document.createElement('span');
      Object.assign(item.style, {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        whiteSpace: 'nowrap',
      });
      const swatch = document.createElement('span');
      swatch.setAttribute('aria-hidden', 'true');
      Object.assign(swatch.style, {
        width: '9px',
        height: '9px',
        borderRadius: '2px',
        background: color,
        border: '1px solid rgba(0, 0, 0, 0.35)',
        flex: 'none',
      });
      item.append(swatch, document.createTextNode(label));
      return item;
    }));
  }

  function buildEra(era: TempleEraId): void {
    clearScene();
    let built: THREE.Group;
    if (era === 'givon') {
      built = new THREE.Group();
      const ray = builder.beam('givon-jerusalem', [-59, 6, 0], [165, 48, 480], 0.22, builder.stdMat({ color: 0xf2c14e }), 8);
      if (ray) built.add(ray);
      tagSource(built, 'givon_empty_devir');
    } else if (era === 'shiloh') built = buildShilohViewshed(builder);
    else if (era === 'mishkan') built = buildMishkanDegalim(builder);
    else if (era === 'bayis_rishon') built = buildBayisRishonAxis(builder);
    else built = buildParahAxial(builder, era);
    group.add(built);
    builtEra = era;
  }

  function setVisible(on: boolean, era: TempleEraId): void {
    if (disposed) return;
    currentEra = era;
    active = on;
    group.visible = on;
    if (pill) {
      pill.hidden = !on;
      pill.inert = !on;
      pill.style.display = on ? 'block' : 'none';
    }
    if (!on) {
      clearScene();
      return;
    }
    if (builtEra !== era) buildEra(era);
    renderCaption();
  }

  function setLanguage(lang: Lang): void {
    if (disposed) return;
    currentLang = lang;
    if (active) renderCaption();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    active = false;
    group.visible = false;
    clearScene();
    group.removeFromParent();
    pill?.remove();
  }

  return {
    group,
    get active() { return active; },
    setVisible,
    setLanguage,
    dispose,
  };
}
