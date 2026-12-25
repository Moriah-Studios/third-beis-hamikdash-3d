/**
 * Toggleable real-world Scale Reference overlay (`src/builders/scaleReference.ts`).
 *
 * Loaded lazily ONLY when the user turns on "Scale Reference" — zero startup cost.
 * Renders museum-grade architectural benchmarks alongside the active Beis HaMikdash era:
 *  - Vertical height ruler next to the Sanctuary (scaled to the active amah standard, e.g.
 *    48 m / ~15 stories at 48 cm or 57.6 m / ~18 stories at 57.6 cm, plus a fixed 46 m
 *    15-story architectural frame)
 *  - Human scale silhouette (1.75 m) beside the monumental Ulam doorway (20 × 40 amos)
 *    and (in Bayis Sheni) beside a highlighted 13.6 m × 3.3 m Western Stone block on the Kotel
 *  - Regulation 100 m × 50 m football field outline on the Har HaBayis plateau (240 × 240 m
 *    at 48 cm or 288 × 288 m at 57.6 cm)
 *
 * All Hebrew labels are 100% pure Hebrew (zero Latin characters).
 */
import * as THREE from 'three';
import { ERA_LAYOUT, type TempleEraId } from '../data/eras';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } from '../data/herodianMount';
import { baseLang, getLocaleContent } from '../data/i18n';
import type { Lang } from '../data/i18n';
import { AMAH_STANDARDS, BASE_AMAH_METERS, templeAmosToWorldMeters, type AmahStandardId } from '../data/units';

export interface ScaleReferenceController {
  readonly group: THREE.Group;
  setVisible(visible: boolean): void;
  setEra(era: TempleEraId): void;
  setLanguage(lang: Lang): void;
  setAmahStandard(id: AmahStandardId): void;
  dispose(): void;
}

const CYAN = 0x5ce1e6;
const GOLD = 0xffcf6b;
const WHITE = 0xf5ecd6;

interface LabelSpec {
  readonly pos: readonly [number, number, number]; // world metres
  readonly en: string;
  readonly he: string;
  readonly loc?: string;
  readonly color: string;
  readonly scale?: number;
}

function makeSpriteLabel(text: string, color: string, scale = 1): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const w = 1152, h = 192;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // High-contrast museum pill with subtle gold rim for crisp overview legibility
  const r = 36;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 9, 14, 0.94)';
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(10, 12, w - 20, h - 24, r);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(16, 18, w - 32, h - 36, r - 6);
  ctx.stroke();
  ctx.restore();

  // Fit font size proportionally (no horizontal glyph squishing)
  const maxTextW = w - 84;
  let fontPx = 62;
  ctx.font = `800 ${fontPx}px system-ui, -apple-system, sans-serif`;
  const measured = ctx.measureText(text).width;
  if (measured > maxTextW) {
    fontPx = Math.max(38, Math.floor((fontPx * maxTextW) / measured));
    ctx.font = `800 ${fontPx}px system-ui, -apple-system, sans-serif`;
  }

  ctx.save();
  ctx.fillStyle = color;
  ctx.direction = /[\u0590-\u05ff]/.test(text) ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 6;
  ctx.fillText(text, w / 2, h / 2 + 2, maxTextW);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false });
  const sprite = new THREE.Sprite(mat);
  // 1.45× larger overview world scale (preserving 6:1 pill aspect)
  sprite.scale.set(34.8 * scale, 5.8 * scale, 1);
  sprite.renderOrder = 20;
  return sprite;
}

const fmtM = (m: number): string => String(Number(m.toFixed(1)));

function buildScaleForEra(era: TempleEraId, lang: Lang, amah: AmahStandardId): { root: THREE.Group; disposables: Array<{ dispose(): void }> } {
  const root = new THREE.Group();
  root.name = `scale-reference-${era}`;
  const disposables: Array<{ dispose(): void }> = [];

  const linePos: number[] = [];
  const lineCol: number[] = [];
  const tmpColor = new THREE.Color();

  const seg = (a: readonly [number, number, number], b: readonly [number, number, number], hex: number): void => {
    tmpColor.setHex(hex);
    linePos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    lineCol.push(tmpColor.r, tmpColor.g, tmpColor.b, tmpColor.r, tmpColor.g, tmpColor.b);
  };

  const rectXZ = (x0: number, x1: number, z0: number, z1: number, y: number, hex: number): void => {
    seg([x0, y, z0], [x1, y, z0], hex);
    seg([x1, y, z0], [x1, y, z1], hex);
    seg([x1, y, z1], [x0, y, z1], hex);
    seg([x0, y, z1], [x0, y, z0], hex);
  };

  const wireBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hex: number): void => {
    rectXZ(x0, x1, z0, z1, y0, hex);
    rectXZ(x0, x1, z0, z1, y1, hex);
    for (const x of [x0, x1]) for (const z of [z0, z1]) seg([x, y0, z], [x, y1, z], hex);
  };

  const locScale = getLocaleContent(lang)?.scaleRef;
  const labels: LabelSpec[] = [];
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';

  const amahMeters = AMAH_STANDARDS[amah].meters;
  const scale = amahMeters / BASE_AMAH_METERS;
  const toWorldX = (xAmos: number): number => templeAmosToWorldMeters(xAmos, 0, 0, scale)[0];
  const mountM = Math.round(500 * amahMeters); // 240 m (48 cm) or 288 m (57.6 cm)

  // Sanctuary floor & total height in world metres
  const floorAmos =
    era === 'bayis_shlishi' ? 4
      : era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? ERA_LAYOUT.bayis_sheni.levels.kohanim
        : 0;
  const sanctuaryHAmos =
    tent ? 10
      : era === 'bayis_rishon' ? 30
        : era === 'bayis_sheni_ezra' ? 60
          : 100;
  const floorY = floorAmos * amahMeters;
  const totalHM = sanctuaryHAmos * amahMeters; // 4.8/5.8 m, 14.4/17.3 m, 28.8/34.6 m, or 48/57.6 m

  // --- 1. Vertical height ruler & 15-story building benchmark cleanly outside the Azarah/Soreg wall ---
  const rulerX = toWorldX(tent ? -99 : -62);
  const rulerZ = (tent ? 14 : era === 'bayis_sheni' ? 92 : era === 'bayis_shlishi' ? 78 : 82) * amahMeters;
  const rulerFloorY = tent ? floorY : 0; // stands on the open Har HaBayis pavement outside the Azarah!
  // Main vertical mast from Har HaBayis pavement up to Sanctuary parapet top
  const heichalTopY = floorY + totalHM;
  seg([rulerX, rulerFloorY, rulerZ], [rulerX, heichalTopY, rulerZ], GOLD);
  seg([rulerX - 1.5, rulerFloorY, rulerZ], [rulerX + 1.5, rulerFloorY, rulerZ], GOLD);
  seg([rulerX - 3, heichalTopY, rulerZ], [rulerX + 3, heichalTopY, rulerZ], GOLD);

  // Story ticks (3.2 m per modern story, fixed in real metres)
  const storyM = 3.2;
  const stories = Math.round(totalHM / storyM);
  for (let s = 1; s <= stories; s++) {
    const y = floorY + s * storyM;
    if (y > heichalTopY + 0.5) break;
    const major = s % 5 === 0 || s === stories;
    const tick = major ? 2.4 : 1.1;
    seg([rulerX - tick, y, rulerZ], [rulerX + tick, y, rulerZ], major ? CYAN : WHITE);
  }

  labels.push({
    pos: [tent ? rulerX : rulerX - 14.5, tent ? heichalTopY + 1.8 : heichalTopY - 2.6, rulerZ],
    en: `${sanctuaryHAmos} amos · ${fmtM(totalHM)} m (~${stories} stories)`,
    he: `${sanctuaryHAmos} אמה · ${fmtM(totalHM)} מ׳ (כ־${stories} קומות)`,
    loc: locScale?.sanctuaryLabel(sanctuaryHAmos, fmtM(totalHM), stories),
    color: '#ffcf6b',
    scale: tent ? 0.56 : 1.12,
  });

  if (!tent && totalHM >= 28) {
    // Translucent 15-story modern building wireframe fixed in real metres standing beside the Heichal
    const bx0 = rulerX + 5;
    const bx1 = bx0 + 15;
    const bz0 = rulerZ - 7;
    const bz1 = rulerZ + 7;
    const benchH = Math.min(totalHM, 46); // 46 m = Statue of Liberty height (base to torch) / ~15 stories
    const benchStories = Math.round(benchH / storyM);
    wireBox(bx0, bx1, rulerFloorY, rulerFloorY + benchH, bz0, bz1, CYAN);
    for (let y = rulerFloorY + storyM; y < rulerFloorY + benchH - 0.5; y += storyM) {
      rectXZ(bx0, bx1, bz0, bz1, y, CYAN);
    }
    const ghostGeo = new THREE.BoxGeometry(bx1 - bx0, benchH, bz1 - bz0);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: CYAN,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    ghostMesh.position.set((bx0 + bx1) / 2, rulerFloorY + benchH / 2, (bz0 + bz1) / 2);
    ghostMesh.renderOrder = 14;
    root.add(ghostMesh);
    disposables.push(ghostGeo, ghostMat);

    labels.push({
      pos: [(bx0 + bx1) / 2, rulerFloorY + benchH * 0.56, bz1 + 3.5],
      en: totalHM >= 46 ? '15-story tower · 46 m' : `${benchStories}-story tower · ${fmtM(benchH)} m`,
      he: totalHM >= 46 ? 'מגדל 15 קומות · 46 מ׳' : `מגדל ${benchStories} קומות · ${fmtM(benchH)} מ׳`,
      loc: totalHM >= 46 ? locScale?.tower15Label : locScale?.towerBenchLabel(benchStories, fmtM(benchH)),
      color: '#5ce1e6',
      scale: 1.02,
    });
  }

  // --- 2. 1.75 m Human Scale Silhouette beside the Ulam / Sanctuary Entrance ---
  const doorX = toWorldX(tent ? -97 : -47);
  const doorZ = (tent ? 3.5 : 14) * amahMeters;
  const doorFloorY = (era === 'bayis_sheni' || era === 'bayis_sheni_ezra'
    ? ERA_LAYOUT.bayis_sheni.levels.ulam
    : era === 'bayis_shlishi' ? 9
      : 0) * amahMeters;
  // Crisp glowing 1.75 m sculpted human silhouette (draped robe, shoulders, neck & head)
  const humanMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85, fog: false });
  const bodyGeo = new THREE.LatheGeometry(
    [
      [0.22, 0.0], [0.20, 0.45], [0.17, 0.92], [0.22, 1.26], [0.23, 1.38],
      [0.13, 1.46], [0.06, 1.49], [0.06, 1.54], [0.095, 1.61], [0.098, 1.69],
      [0.06, 1.74], [0.0, 1.75],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    14,
  );
  bodyGeo.scale(1.06, 1, 0.78);
  const body = new THREE.Mesh(bodyGeo, humanMat);
  body.position.set(doorX, doorFloorY, doorZ);
  root.add(body);
  disposables.push(bodyGeo, humanMat);
  seg([doorX, doorFloorY, doorZ - 0.5], [doorX, doorFloorY + 1.75, doorZ - 0.5], CYAN);
  labels.push({
    pos: [doorX, tent ? doorFloorY + 2.85 : doorFloorY + 3.65, doorZ + 1.2],
    en: 'Human · 1.75 m',
    he: 'גובה אדם · 1.75 מ׳',
    loc: locScale?.humanLabel,
    color: '#5ce1e6',
    scale: tent ? 0.52 : 0.92,
  });

  // --- 3. Regulation Football Field (100 m × 50 m) on the Temple Mount plateau ---
  if (!tent) {
    // Place in the open southern esplanade (inside 500×500 in Shlishi/Rishon/Ezra, or in the huge southern expansion in Sheni!)
    const fieldCenterX = era === 'bayis_sheni' ? -18 : toWorldX(0);
    const fieldCenterZ = era === 'bayis_sheni' ? 148 : 82 * scale;
    const halfL = 50; // 100 m long E-W
    const halfW = 25; // 50 m wide N-S
    const fy = 0.25;
    rectXZ(fieldCenterX - halfL, fieldCenterX + halfL, fieldCenterZ - halfW, fieldCenterZ + halfW, fy, CYAN);
    // Midfield + 25 m yard lines
    for (const dx of [-25, 0, 25]) {
      seg([fieldCenterX + dx, fy, fieldCenterZ - halfW], [fieldCenterX + dx, fy, fieldCenterZ + halfW], CYAN);
    }
    // Subtle translucent green-cyan pitch fill
    const pitchGeo = new THREE.PlaneGeometry(halfL * 2, halfW * 2).rotateX(-Math.PI / 2);
    const pitchMat = new THREE.MeshBasicMaterial({
      color: 0x35d49a,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.position.set(fieldCenterX, fy - 0.04, fieldCenterZ);
    pitch.renderOrder = 12;
    root.add(pitch);
    disposables.push(pitchGeo, pitchMat);

    labels.push({
      pos: [fieldCenterX, fy + 6.5, fieldCenterZ],
      en: era === 'bayis_sheni'
        ? 'Football Field (100 × 50 m) · Herod’s Mount is 488 m long'
        : `Football Field (100 × 50 m) · Har HaBayis is ${mountM} × ${mountM} m`,
      he: era === 'bayis_sheni'
        ? 'מגרש כדורגל (100×50 מ׳) · מתחם הורדוס 488 מ׳'
        : `מגרש כדורגל (100×50 מ׳) · הר הבית ${mountM}×${mountM} מ׳`,
      loc: era === 'bayis_sheni' ? locScale?.fieldHerodian : locScale?.fieldMount(mountM),
      color: '#5ce1e6',
      scale: 1.65,
    });
  }

  // --- 4. Bayis Sheni: Highlight the 13.6 m × 3.3 m Western Stone block on the Kotel! ---
  if (era === 'bayis_sheni') {
    const wx = HERODIAN_AMOS.wilson[0] * BASE_AMAH_METERS - 0.6;
    const wz = (HERODIAN_AMOS.wilson[1] + 58) * BASE_AMAH_METERS;
    const wy = -17.5;
    const yaw = HERODIAN_WALLS_AMOS.westLowerYaw;
    const dx = Math.cos(yaw) * 6.8, dz = -Math.sin(yaw) * 6.8;
    seg([wx - dx, wy, wz - dz], [wx + dx, wy, wz + dz], GOLD);
    seg([wx - dx, wy + 3.3, wz - dz], [wx + dx, wy + 3.3, wz + dz], GOLD);
    seg([wx - dx, wy, wz - dz], [wx - dx, wy + 3.3, wz - dz], GOLD);
    seg([wx + dx, wy, wz + dz], [wx + dx, wy + 3.3, wz + dz], GOLD);
    labels.push({
      pos: [wx - 4, wy + 5.2, wz],
      en: 'Western Stone · 13.6 m · radar ~250–300 tonnes (earlier ~550–600)',
      he: 'האבן המערבית · 13.6 מ׳ · לפי מכ״ם כ־250–300 טון (אומדן קודם כ־550–600)',
      loc: locScale?.stoneLabel,
      color: '#ffcf6b',
      scale: 0.95,
    });
  }

  // Merge all scale lines into 1 single draw call
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineCol, 3));
  const lineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    fog: false,
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.renderOrder = 15;
  root.add(lines);
  disposables.push(lineGeo, lineMat);

  for (const spec of labels) {
    const sprite = makeSpriteLabel(spec.loc ?? (baseLang(lang) === 'he' ? spec.he : spec.en), spec.color, spec.scale ?? 1);
    sprite.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    root.add(sprite);
    disposables.push(sprite.material.map!, sprite.material);
  }

  return { root, disposables };
}

export function buildScaleReference(initialAmah: AmahStandardId = 'rav_chaim_naeh'): ScaleReferenceController {
  const group = new THREE.Group();
  group.name = 'scale-reference';
  group.visible = false;

  let era: TempleEraId = 'bayis_shlishi';
  let lang: Lang = 'en';
  let amah: AmahStandardId = initialAmah;
  let current: { root: THREE.Group; disposables: Array<{ dispose(): void }> } | null = null;
  let dirty = true;

  const clear = (): void => {
    if (!current) return;
    current.root.removeFromParent();
    for (const d of current.disposables) d.dispose();
    current = null;
  };

  const rebuildIfVisible = (): void => {
    if (!group.visible || !dirty) return;
    clear();
    current = buildScaleForEra(era, lang, amah);
    group.add(current.root);
    dirty = false;
  };

  return {
    group,
    setVisible(visible: boolean) {
      group.visible = visible;
      if (visible) rebuildIfVisible();
    },
    setEra(next: TempleEraId) {
      if (next === era) return;
      era = next;
      dirty = true;
      rebuildIfVisible();
    },
    setLanguage(next: Lang) {
      if (next === lang) return;
      lang = next;
      dirty = true;
      rebuildIfVisible();
    },
    setAmahStandard(next: AmahStandardId) {
      if (next === amah) return;
      amah = next;
      dirty = true;
      rebuildIfVisible();
    },
    dispose() {
      clear();
      group.removeFromParent();
    },
  };
}
