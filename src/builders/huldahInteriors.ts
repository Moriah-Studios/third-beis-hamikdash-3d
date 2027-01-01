import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH } from '../data/dimensions';
import { AMAH_STANDARDS, templeAmosToWorldMeters } from '../data/units';
import {
  HERODIAN_SURVEY, HERODIAN_WALLS_AMOS, HERODIAN_WORLD_METERS, HULDAH_SLOPE_DEG, MOUNT_DECK, mountLevels, todayPaving, type Point2,
} from '../data/herodianMount';
import { tagSource } from '../engine/sourceTags';
import { applyBoxUV } from '../materials/textures';

type GateBays = 2 | 3;
type StoneBounds = { u0: number; u1: number; d0: number; d1: number; y0: number; y1: number };
const lerp = THREE.MathUtils.lerp;
const HALL_SPRING = 4.55;
const PENDENTIVE_RISE = 1.85;
const DOME_RISE = 0.72;
const VAULT_SPRING = 3.25;
const VAULT_RISE = 1.85;
const RIB = 0.18;

export type MountLayer = keyof typeof MOUNT_DECK;

/** Sill of both gates in world metres, for one of the three layers of the Mount. */
export const huldahSill = (layer: MountLayer): number => mountLevels(MOUNT_DECK[layer]).huldahSill;

/** A tread of a stair, in metres. It reaches from `d0` to `d1`, and people walk at `y`. */
type Tread = { d0: number; d1: number; y: number };

/** The Southern Steps as excavated, in metres. A narrow tread and a broad one take turns, so nobody can run up to the gates. */
export const SOUTHERN_STEP = { narrow: 0.3, broad: 0.9, riser: 0.2 } as const;
/** The steepest pair of treads that people can still walk on. */
const STEEPEST = { narrow: 0.2, broad: 0.6, riser: 0.32 } as const;

/**
 * The Southern Steps before a gate, from the landing at `top` down to the `hillside`, which gives the height of the ground at a
 * distance from the wall. `start` and `room` are metres out from the wall.
 * The steps have their real size where such a flight reaches the ground within `room`. On lower ground the flight is steeper:
 * the risers grow and the treads shrink in equal measure. No riser is higher than 0.32 m and no tread narrower than 0.2 m, so
 * that people can still walk there.
 */
export function chuldahSteps(top: number, hillside: (d: number) => number, start: number, room: number): Tread[] {
  const { narrow, broad, riser } = SOUTHERN_STEP;
  const real = narrow + broad;
  const most = Math.floor(room / real);
  const drop = (length: number): number => top - hillside(start + length);
  let pairs = 1;
  while (pairs < most && drop(pairs * real) > pairs * 2 * riser) pairs++;
  let length = pairs * real;
  if (drop(length) > pairs * 2 * riser * 1.1) {
    length = room;
    pairs = Math.max(Math.round(Math.sqrt(drop(room) / (2 * riser) * room / real)), Math.ceil(drop(room) / (2 * STEEPEST.riser)));
  }
  const foot = top - drop(length);
  const pair = length / pairs;
  const first = Math.max(pair * narrow / real, STEEPEST.narrow);
  return Array.from({ length: pairs * 2 }, (_, i) => {
    const d0 = start + Math.floor(i / 2) * pair + (i % 2) * first;
    return { d0, d1: d0 + (i % 2 ? pair - first : first), y: lerp(top, foot, (i + 1) / (pairs * 2)) };
  });
}

/**
 * Where the Southern Steps of each layer lie, in metres out from the wall. `top` is how far people walk above the sill, on
 * the paving. `ground` is how far the drawn ground lies above the hillside: today's excavations have a paving of their own.
 * The parapets reach from the edge of the steps to `cheek.wide` beyond it, and `cheek.rise` above each tread.
 */
const SOUTHERN_STEPS: Record<MountLayer, {
  width: Record<GateBays, number>; start: number; room: number; top: number; ground: number; cheek: { wide: number; rise: number } | null;
}> = {
  // On Herod's Mount the flight ends before the mikva'os of the Ophel.
  sheni: { width: { 2: 62, 3: 24 }, start: 2 * AMAH, room: 18.2, top: 0.02 * AMAH, ground: 0, cheek: { wide: 2.4 * AMAH, rise: 2.05 * AMAH } },
  existing: { width: { 2: 56, 3: 28 }, start: 3.2, room: 26, top: 0.02, ground: 0, cheek: { wide: 1.25, rise: 1.05 } },
  presentDay: { width: { 2: 62, 3: 24 }, start: 1.5, room: 16.9, top: 0, ground: 1.1, cheek: null },
};

/**
 * The Southern Steps of one layer, in metres, with `d` out from the wall. The builders lay exactly these stones, and the walker,
 * the camera and the figures stand on them: `floor` is the finished surface, and nothing stands out over a tread.
 *
 * The real flight ends (`end`) on the smooth hillside. The hill is drawn as a net of large flat triangles, with half as many lines
 * at the low quality, and in places that ground lies more than a metre lower. Herod's Mount also grows with the amah, while the
 * hill stays as it is. The steps therefore go on until the last one (`last`) is no more than a riser above the lowest ground that
 * is drawn, at every quality and every amah. Where the ground is higher, it covers that part. The parapets stop at `end`.
 *
 * `terrain` is the smooth hillside and `lowest` the lowest ground that is drawn, both in metres of the world. The builders and the
 * walker use `southernSteps` of `southernFlights.ts`, which knows both. Without `lowest` only the part below `end` differs.
 */
export function southernSteps(
  layer: MountLayer, bays: GateBays, terrain: (x: number, z: number) => number, lowest: (x: number, z: number) => number = terrain,
) {
  const { width: widths, start, room, top, ground, cheek } = SOUTHERN_STEPS[layer];
  const width = widths[bays];
  const [x, z] = HERODIAN_WORLD_METERS[bays === 2 ? 'doubleGate' : 'tripleGate'];
  const cos = Math.cos(HERODIAN_WALLS_AMOS.southYaw), sin = Math.sin(HERODIAN_WALLS_AMOS.southYaw);
  /** A place in the world: `u` across and `d` out from the gate, in the metres of the layer at `scale`. */
  const place = (u: number, d: number, scale: number): Point2 => {
    const [wx, , wz] = templeAmosToWorldMeters((x + u * cos + d * sin) / AMAH, 0, (z - u * sin + d * cos) / AMAH, scale);
    return [wx, wz];
  };
  /** Lowest and highest ground across the flight and its parapets, in the metres of the layer at `scale`. */
  const across = (d: number, scale: number): [number, number] => {
    const half = width / 2 + (cheek?.wide ?? 0);
    const heights = [-1, -0.5, 0, 0.5, 1].map((s) => (terrain(...place(s * half, d, scale)) + ground) / scale);
    return [Math.min(...heights), Math.max(...heights)];
  };
  // The flight goes down to the lowest ground along its width, so nobody meets a riser that stands clear of the ground. Where
  // the ground is higher, it covers the lowest treads.
  const hillside = (d: number, scale = 1): number => {
    const [low, high] = across(d, scale);
    return Math.max(low, high - 1.2) + 0.09;
  };
  const landing = huldahSill(layer) + top;
  const treads = chuldahSteps(landing, hillside, start, room);
  const { d1: end, y: foot } = treads.at(-1)!;
  // The largest amah comes first, since its flight is the last one to reach the hill.
  const scales = layer === 'sheni' ? Object.values(AMAH_STANDARDS).map(({ meters }) => meters / AMAH).sort((p, q) => q - p) : [1];
  /** The lowest ground under a walker at a place. Today's paving lies over the hill. */
  const lowestFooting = (wx: number, wz: number): number => {
    const hill = lowest(wx, wz);
    if (layer !== 'presentDay') return hill;
    const { originX } = HERODIAN_SURVEY;
    const { away, height } = todayPaving(wx - originX, wz, (px, pz) => terrain(px + originX, pz));
    return lerp(Math.max(hill, height), hill, Math.min(1, away / 3));
  };
  /** Whether people can step from this tread on to the ground, all along its width. */
  const reached = ({ d1, y }: Tread): boolean => scales.every((scale) => {
    for (let i = 0; i <= 24; i++) if (y > lowestFooting(...place((i / 24 - 0.5) * width, d1, scale)) / scale + SOUTHERN_STEP.riser) return false;
    return true;
  });
  // Herod's flight goes on as steep as people can walk, and the others at their own pace.
  const [narrow, broad] = treads as [Tread, Tread];
  const pace = layer === 'sheni' ? STEEPEST : { narrow: narrow.d1 - narrow.d0, broad: broad.d1 - broad.d0, riser: landing - narrow.y };
  while (!reached(treads.at(-1)!) && treads.length < 400) {
    const { d1, y } = treads.at(-1)!;
    treads.push({ d0: d1, d1: d1 + (treads.length % 2 ? pace.broad : pace.narrow), y: y - pace.riser });
  }
  const last = treads.at(-1)!;
  /** Finished height of the landing or of the tread at `d`. */
  const floor = (d: number): number => {
    if (d <= start) return landing;
    let lo = 0, hi = treads.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (d > treads[mid]!.d1) lo = mid + 1;
      else hi = mid;
    }
    return treads[lo]!.y;
  };
  /** Underside of the masonry at `d`: under the ground at every amah, and under the tread. */
  const base = (d: number): number => Math.min(floor(d), ...scales.map((scale) => across(d, scale)[0])) - 3;
  return { width, landing, start, end, last: last.d1, foot, treads, floor, base, cheek };
}

/**
 * Metres throughout. Local +u runs SW → SE and negative d runs inward.
 *
 * Both gates stand at the surveyed sill (`MOUNT_SURVEY_DROP.huldahSill`), 12.2 m under the court. Past the domed hall the
 * passage stays level, and then climbs in one even slope of about 12° to the court. The vault follows the slope as far as
 * the court leaves room for it. From there on (`shaft`) the stairs lie open to the sky.
 */
export function huldahLayout(existing: boolean, bays: GateBays) {
  const pitch = existing ? 4.4 : 5.4;
  const half = (bays - 1) * pitch * 0.5 + (existing ? 1.55 : 2.2);
  const start = existing ? -3.2 : -1.8 * AMAH;
  const hallEnd = -12.5;
  const exitY = existing ? MOUNT_DECK.existing : 0.015 * AMAH;
  const deckBase = exitY - (existing ? 1.2 : 1.55 * AMAH);
  const layer = existing ? 'existing' : 'sheni';
  const hallY = huldahSill(layer) + SOUTHERN_STEPS[layer].top;
  const rise = exitY - hallY;
  const slope = Math.tan(THREE.MathUtils.degToRad(HULDAH_SLOPE_DEG));
  // On Herod's Mount the climb begins at the hall. Under the Third House the stairs come up farther north, by the way to the
  // sacred square, and the passage before them is longer.
  const climb = existing ? -88 + rise / slope : hallEnd;
  const exit = climb - rise / slope;
  const shaft = exit + (exitY - (deckBase - 5.35)) / slope;
  const middle = (start + hallEnd) * 0.5;
  const hallEdges = [-half, ...Array.from({ length: bays - 1 }, (_, i) => (i - (bays - 2) * 0.5) * pitch), half];
  const lanes = bays === 2 ? hallEdges : [-half, half];
  // Whole bays of the vault on the level and on the slope, with a rib exactly where the climb begins.
  const levelBays = Math.ceil((hallEnd - climb) / 4.7);
  const slopeBays = Math.ceil((climb - shaft) / 4.7);
  const flightBays = levelBays + slopeBays;
  const bayEdge = (i: number): number => (i < levelBays ? lerp(hallEnd, climb, i / levelBays) : lerp(climb, shaft, (i - levelBays) / slopeBays));
  const profile = (d: number): number => lerp(hallY, exitY, THREE.MathUtils.clamp((climb - d) / (climb - exit), 0, 1));

  // Low monumental treads, broad and narrow in turn. They stay far within the shared 0.7-amah walk/VR step limit.
  const count = 72;
  const shaftSteps = Math.round(count * (shaft - exit) / (climb - exit));
  const treads: { d0: number; d1: number; y: number }[] = [];
  for (const [front, back, steps] of [[climb, shaft, count - shaftSteps], [shaft, exit, shaftSteps]] as const) {
    const length = Math.floor(steps / 2) * 2 + (steps % 2) * 0.86;
    let distance = 0;
    for (let i = 0; i < steps; i++) {
      const d1 = lerp(front, back, distance / length);
      distance += i % 2 ? 1.14 : 0.86;
      const d0 = i === steps - 1 ? back : lerp(front, back, distance / length);
      treads.push({ d0, d1, y: lerp(profile(front), profile(back), (i + 1) / steps) });
    }
  }
  const floor = (d: number): number => {
    if (d >= climb) return hallY;
    if (d <= exit) return exitY;
    let lo = 0, hi = treads.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (d < treads[mid]!.d0) lo = mid + 1;
      else hi = mid;
    }
    return treads[lo]!.y;
  };

  const pillars: StoneBounds[] = [];
  const addPier = (u: number, d: number, halfW: number, halfD: number, top: number): void => {
    pillars.push({ u0: u - halfW, u1: u + halfW, d0: d - halfD, d1: d + halfD, y0: floor(d + halfD) - 0.04, y1: top });
  };
  if (bays === 2) {
    for (let i = 0; i < flightBays; i++) {
      const d = bayEdge(i);
      addPier(0, d - 0.25, 0.42, 0.29, profile(d - 0.25) + VAULT_SPRING);
    }
    addPier(0, shaft + 0.31, 0.42, 0.31, profile(shaft) + VAULT_SPRING);
  } else {
    for (const u of hallEdges.slice(1, -1)) {
      for (const d of [start + 0.45, middle, hallEnd + 0.34]) addPier(u, d, 0.43, 0.34, hallY + HALL_SPRING);
    }
  }

  return { existing, bays, half, pitch, start, hallEnd, climb, middle, shaft, exit, hallY, exitY, deckBase, hallEdges, lanes, treads, pillars, flightBays, bayEdge, profile, floor };
}

type Layout = ReturnType<typeof huldahLayout>;
const COLUMN_FOOT = 0.99;
/** The treads of the open stair go on this far under the vault, in metres, so that no one who looks down from the court sees their end. */
const OPEN_STAIR_REACH = 6;

function archHeight(unitX: number): number {
  return Math.sqrt(Math.max(0, 1 - unitX * unitX));
}

function domeHeight(r: number): number {
  return r <= 1
    ? HALL_SPRING + PENDENTIVE_RISE + DOME_RISE * (1 - r * r)
    : HALL_SPRING + PENDENTIVE_RISE * Math.sqrt(Math.max(0, 2 - r * r));
}

/** The same surfaces drive the walk/VR collision and the spring-arm camera. */
export function huldahCeiling(layout: Layout, u: number, d: number): number {
  const { hallEdges, lanes, start, middle, hallEnd, shaft, bays, hallY, profile } = layout;
  if (d < shaft || d > start || Math.abs(u) > layout.half) return Infinity;
  const edges = d >= hallEnd ? hallEdges : lanes;
  let i = 0;
  while (i < edges.length - 2 && u > edges[i + 1]!) i++;
  const u0 = edges[i]!, u1 = edges[i + 1]!;
  const cross = (2 * u - u0 - u1) / (u1 - u0);
  if (d < hallEnd) return profile(d) + VAULT_SPRING + VAULT_RISE * archHeight(cross);
  if (bays === 3) return hallY + HALL_SPRING + PENDENTIVE_RISE * archHeight(cross);
  const [d0, d1] = d > middle ? [middle, start] : [hallEnd, middle];
  return hallY + domeHeight(Math.hypot(cross, (2 * d - d0 - d1) / (d1 - d0)));
}

export function huldahColumn(layout: Layout): StoneBounds | undefined {
  if (layout.bays !== 2) return undefined;
  return {
    u0: -COLUMN_FOOT, u1: COLUMN_FOOT,
    d0: layout.middle - COLUMN_FOOT, d1: layout.middle + COLUMN_FOOT,
    y0: layout.hallY - 0.03, y1: layout.hallY + HALL_SPRING,
  };
}

const SIZE = 512;
type ReliefPattern = 'vines' | 'rosette';
type Relief = { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; users: number };
const reliefs = new Map<ReliefPattern, Relief>();

function canvas2d(size: number, options?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas.getContext('2d', options)!;
}

function bakeRelief(pattern: ReliefPattern): Relief {
  // Its pixels are read back below. On the GPU that would hold the page up until all that is queued there has been drawn.
  const relief = canvas2d(SIZE, { willReadFrequently: true });
  const center = SIZE / 2;
  relief.fillStyle = '#202020';
  relief.fillRect(0, 0, SIZE, SIZE);
  relief.translate(center, center);
  relief.lineJoin = 'round';
  relief.lineCap = 'round';

  const ring = (r: number, width: number, tone: number): void => {
    relief.strokeStyle = `rgb(${tone} ${tone} ${tone})`;
    relief.lineWidth = width;
    relief.beginPath();
    relief.arc(0, 0, r, 0, Math.PI * 2);
    relief.stroke();
  };
  const outline = (vertices: number, radius: number, inner: number, tone: number): void => {
    relief.beginPath();
    for (let i = 0; i < vertices; i++) {
      const angle = (i / vertices - 0.25) * Math.PI * 2;
      const r = i % 2 ? inner : radius;
      const x = r * Math.cos(angle), y = r * Math.sin(angle);
      if (i === 0) relief.moveTo(x, y);
      else relief.lineTo(x, y);
    }
    relief.closePath();
    relief.fillStyle = `rgb(${tone} ${tone} ${tone})`;
    relief.fill();
  };
  const leaf = (x: number, y: number, width: number, length: number, angle: number): void => {
    relief.save();
    relief.translate(x, y);
    relief.rotate(angle);
    const bevel = relief.createLinearGradient(-width, 0, width, 0);
    bevel.addColorStop(0, '#383838');
    bevel.addColorStop(0.5, '#c4c4c4');
    bevel.addColorStop(1, '#383838');
    relief.fillStyle = bevel;
    relief.beginPath();
    relief.moveTo(0, 0);
    relief.bezierCurveTo(-width, -length * 0.3, -width, -length * 0.7, 0, -length);
    relief.bezierCurveTo(width, -length * 0.7, width, -length * 0.3, 0, 0);
    relief.fill();
    relief.restore();
  };

  for (const [r, w, v] of [[188, 7, 163], [179, 3, 116], [171, 4, 140], [99, 6, 156], [90, 3, 103]] as const) ring(r, w, v);
  if (pattern === 'vines') {
    outline(16, 83, 52, 160);
    outline(16, 69, 41, 75);
    outline(16, 56, 34, 177);
    ring(19, 5, 68);
    ring(12, 6, 194);
    for (let i = 0; i < 8; i++) {
      relief.save();
      relief.rotate(i * Math.PI / 4);
      // Paired rinceaux, each with a stem curling inward above its hanging fruit.
      for (const sign of [-1, 1]) {
        relief.save();
        relief.scale(sign, 1);
        relief.beginPath();
        relief.moveTo(0, -103);
        relief.bezierCurveTo(-10, -128, 57, -122, 51, -151);
        relief.bezierCurveTo(47, -177, 13, -163, 24, -147);
        relief.bezierCurveTo(28, -142, 34, -148, 34, -152);
        relief.strokeStyle = '#afafaf';
        relief.lineWidth = 4.5;
        relief.stroke();
        leaf(38, -126, 11, 24, 1.14);
        relief.restore();
      }
      for (let row = 0; row < 4; row++) {
        for (let j = 0; j <= row; j++) {
          const x = (j - row / 2) * 9.1, y = -137 - row * 7.4;
          const grape = relief.createRadialGradient(x - 0.4, y - 0.4, 0.5, x, y, 5.1);
          grape.addColorStop(0, '#cecece');
          grape.addColorStop(0.64, '#a3a3a3');
          grape.addColorStop(1, '#484848');
          relief.fillStyle = grape;
          relief.beginPath();
          relief.arc(x, y, 5.1, 0, Math.PI * 2);
          relief.fill();
        }
      }
      relief.restore();
    }
  } else {
    relief.beginPath();
    for (let i = 0; i <= 360; i++) {
      const a = i * Math.PI / 180;
      const r = 72 + 7 * Math.cos(12 * a);
      if (i === 0) relief.moveTo(r, 0);
      else relief.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    relief.closePath();
    relief.fillStyle = '#696969';
    relief.fill();
    relief.strokeStyle = '#bcbcbc';
    relief.lineWidth = 5;
    relief.stroke();
    for (let i = 0; i < 12; i++) {
      relief.save();
      relief.rotate(i * Math.PI / 6);
      leaf(0, -13, 12, 45, 0);
      leaf(0, -105, 20, 62, 0);
      leaf(-5, -110, 9, 41, -0.51);
      leaf(5, -110, 9, 41, 0.51);
      relief.restore();
    }
    ring(10, 7, 196);
  }
  for (let i = 0; i < 4; i++) {
    relief.save();
    relief.rotate(Math.PI / 4 + i * Math.PI / 2);
    for (const sign of [-1, 1]) {
      for (let row = 0; row < 3; row++) leaf(0, -233 - row * 19, 15, 49 - row * 7, sign * (1.01 + row * 0.25));
    }
    leaf(0, -222, 16, 91, 0);
    relief.restore();
  }

  const height = relief.getImageData(0, 0, SIZE, SIZE).data;
  const color = canvas2d(SIZE);
  const normal = canvas2d(SIZE);
  const rgb = color.createImageData(SIZE, SIZE);
  const nrm = normal.createImageData(SIZE, SIZE);
  const sample = (x: number, y: number): number =>
    height[(Math.max(0, Math.min(y, SIZE - 1)) * SIZE + Math.max(0, Math.min(x, SIZE - 1))) * 4]!;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const idx = (y * SIZE + x) * 4;
      const dx = (sample(x - 2, y) - sample(x + 2, y)) / 102;
      const dy = (sample(x, y + 2) - sample(x, y - 2)) / 102;
      const n = Math.hypot(dx, dy, 1);
      const shade = (0.42 * dx - 0.31 * dy) / n * 37;
      const grain = ((x * 19 + y * 43 + (x * y) % 23) % 17) * 0.45;
      const tone = 147 + height[idx]! * 0.31 + shade + grain;
      rgb.data[idx] = tone + 19;
      rgb.data[idx + 1] = tone + 7;
      rgb.data[idx + 2] = tone - 11;
      nrm.data[idx] = 128 + 127 * dx / n;
      nrm.data[idx + 1] = 128 + 127 * dy / n;
      nrm.data[idx + 2] = 128 + 127 / n;
      rgb.data[idx + 3] = nrm.data[idx + 3] = 255;
    }
  }
  color.putImageData(rgb, 0, 0);
  normal.putImageData(nrm, 0, 0);
  const map = new THREE.CanvasTexture(color.canvas);
  const normalMap = new THREE.CanvasTexture(normal.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = normalMap.anisotropy = 8;
  map.name = `huldah-${pattern}-limestone`;
  normalMap.name = `huldah-${pattern}-normal`;
  return { map, normalMap, users: 0 };
}

function carvedLimestone(pattern: ReliefPattern): THREE.MeshStandardMaterial {
  const relief = reliefs.get(pattern) ?? bakeRelief(pattern);
  reliefs.set(pattern, relief);
  relief.users++;
  const material = stoneMaterial({
    name: `huldah-relief-${pattern}`,
    vertexColors: true,
    map: relief.map,
    normalMap: relief.normalMap,
    normalScale: new THREE.Vector2(0.82, 0.82),
    emissive: 0x9e7650,
    emissiveMap: relief.map,
    emissiveIntensity: 0.27,
  });
  const release = (): void => {
    material.removeEventListener('dispose', release);
    if (--relief.users > 0) return;
    relief.map.dispose();
    relief.normalMap.dispose();
    reliefs.delete(pattern);
  };
  material.addEventListener('dispose', release);
  return material;
}

function stoneMaterial(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.88, ...params });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  return material;
}

function dome(u0: number, u1: number, d0: number, d1: number, y: number): THREE.BufferGeometry {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const around = 96, rings = 24;
  // One radial band for the saucer and one for the spherical pendentives. The
  // square perimeter meets the adjacent arch crowns and drops onto the corners.
  for (let row = 0; row <= rings; row++) {
    for (let i = 0; i <= around; i++) {
      const theta = (i / around) * Math.PI * 2;
      const x = Math.cos(theta), z = Math.sin(theta);
      const circle = row <= 16;
      const r = circle ? row / 16 : lerp(1, 1 / Math.max(Math.abs(x), Math.abs(z)), (row - 16) / 8);
      positions.push(lerp(u0, u1, (1 + x * r) * 0.5), y + domeHeight(r), lerp(d0, d1, (1 + z * r) * 0.5));
      uv.push(0.5 + 0.36 * x * r, 0.5 - 0.36 * z * r);
      if (i < around && row < rings) {
        const a = row * (around + 1) + i, b = a + around + 1;
        if (row > 0) indices.push(a, b + 1, a + 1);
        indices.push(a, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** An annular arch section, its visible soffit facing inward and down. */
function archSection(half: number, rise: number, thick: number, a: number, b: number): THREE.Shape {
  const path = new THREE.Shape();
  const segments = Math.max(2, Math.round((b - a) * 12));
  for (let i = 0; i <= segments; i++) {
    const theta = lerp(a, b, i / segments);
    const x = -half * Math.cos(theta), y = rise * Math.sin(theta);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const theta = lerp(a, b, i / segments);
    path.lineTo(-(half + thick) * Math.cos(theta), (rise + thick) * Math.sin(theta));
  }
  return path.closePath();
}

function extrude(shape: THREE.Shape, depth: number): THREE.ExtrudeGeometry {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
}

/**
 * Compile-time baked vertex AO and aperture sky-visibility shading for Huldah tunnel stone:
 *  - Floor-wall junction & stair-riser contact occlusion (`0.72..1.0`)
 *  - Vault-springing & transverse-rib crevice darkening (`0.78..1.0`)
 *  - Aperture sky-visibility gradient (warm sunlit limestone bounce near southern portal and
 *    northern exit stairs vs. cooler reverent shaded stone deep in the mid-tunnel vault)
 * Zero runtime shadow-map cost, 0 extra PointLights, 0 extra draw calls.
 */
function bakeVaultVertexAO(geo: THREE.BufferGeometry, layout: Layout): void {
  const pos = geo.getAttribute('position');
  if (!pos) return;
  let nrm = geo.getAttribute('normal');
  if (!nrm) {
    geo.computeVertexNormals();
    nrm = geo.getAttribute('normal');
  }
  let col = geo.getAttribute('color');
  if (!col) {
    const white = new Float32Array(pos.count * 3).fill(1);
    col = new THREE.BufferAttribute(white, 3);
    geo.setAttribute('color', col);
  }
  const { half, start, middle, hallEnd, climb, shaft, exit, bays, flightBays, bayEdge, pillars, floor } = layout;
  const hallArchDs = [start + 0.11, middle, hallEnd + 0.11];
  const smoothstep = THREE.MathUtils.smoothstep;
  const clamp = THREE.MathUtils.clamp;
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const ny = nrm ? nrm.getY(i) : 0;
    const localFloor = floor(pz);
    const hy = py - localFloor;

    // 1. Floor-wall junction & stair-riser contact occlusion (0.72..1.0)
    let floorAO = 1.0;
    if (Math.abs(ny) < 0.55) {
      if (hy >= -0.08 && hy < 0.95) {
        floorAO = Math.min(floorAO, lerp(0.72, 1.0, smoothstep(Math.max(0, hy), 0, 0.95)));
      }
      // Subtle riser-to-tread corner darkening on the ascending ramp & exit stair flights.
      if (pz < climb && pz > exit && hy >= -0.04 && hy < 0.36) {
        floorAO = Math.min(floorAO, lerp(0.78, 1.0, smoothstep(Math.max(0, hy), 0, 0.36)));
      }
      // Vertical pier/wall edge corner proximity.
      const wallFrac = Math.abs(px) / half;
      if (wallFrac > 0.92 && hy < 1.6) {
        floorAO = Math.min(floorAO, lerp(1.0, 0.80, smoothstep(wallFrac, 0.92, 1.0) * (1 - smoothstep(Math.max(0, hy), 0, 1.6))));
      }
    } else if (ny > 0.65) {
      // Flagstone / tread edge occlusion right where floors meet the side walls.
      const wallDist = half - Math.abs(px);
      if (wallDist < 0.85) {
        floorAO = Math.min(floorAO, lerp(0.76, 1.0, smoothstep(Math.max(0, wallDist), 0, 0.85)));
      }
      // Grounding ring beneath central column (Double Gate) and interior piers.
      if (bays === 2 && pz >= hallEnd) {
        const colDist = Math.hypot(px, pz - middle) - COLUMN_FOOT;
        if (colDist < 0.72) {
          floorAO = Math.min(floorAO, lerp(0.78, 1.0, smoothstep(Math.max(0, colDist), 0, 0.72)));
        }
      }
      for (const p of pillars) {
        const dx = Math.max(p.u0 - px, 0, px - p.u1);
        const dz = Math.max(p.d0 - pz, 0, pz - p.d1);
        const pd = Math.hypot(dx, dz);
        if (pd < 0.55) {
          floorAO = Math.min(floorAO, lerp(0.80, 1.0, smoothstep(pd, 0, 0.55)));
        }
      }
    }

    // 2. Vault-springing & transverse-rib crevice darkening (0.78..1.0)
    let springAO = 1.0;
    const springY = pz >= hallEnd ? HALL_SPRING : VAULT_SPRING;
    const distSpring = Math.abs(hy - springY);
    if (distSpring < 0.72 && ny < 0.55) {
      const sAmt = 1.0 - smoothstep(distSpring, 0, 0.72);
      springAO = Math.min(springAO, lerp(1.0, 0.78, sAmt));
    }
    // Side-wall haunch deepening along upper vaults and dome pendentives.
    if (hy > springY - 0.15 && Math.abs(px) > half * 0.78) {
      springAO = Math.min(springAO, lerp(1.0, 0.82, smoothstep(Math.abs(px), half * 0.78, half)));
    }
    let ribAO = 1.0;
    if (hy >= springY - 0.25) {
      if (pz >= hallEnd) {
        let dMin = Infinity;
        for (const ad of hallArchDs) dMin = Math.min(dMin, Math.abs(pz - ad));
        if (dMin < 0.44) ribAO = lerp(0.80, 1.0, smoothstep(dMin, 0, 0.44));
      } else if (pz > shaft) {
        let dMin = Infinity;
        for (let b = 0; b < flightBays; b++) dMin = Math.min(dMin, Math.abs(pz - (bayEdge(b) - 0.29)));
        if (dMin < 0.42) ribAO = lerp(0.82, 1.0, smoothstep(dMin, 0, 0.42));
      }
    }
    const ao = clamp(Math.min(floorAO, Math.min(springAO, ribAO)), 0.72, 1.0);

    // 3. Aperture sky-visibility gradient: warm sunlit limestone bounce at portals vs. cooler shaded mid-tunnel.
    const southVis = Math.exp(-Math.max(0, start - pz) / 12.5);
    const northVis = Math.exp(-Math.max(0, pz - exit) / 11.5);
    const skyVis = clamp(Math.max(southVis, northVis), 0, 1);
    const tintR = lerp(0.82, 1.00, skyVis);
    const tintG = lerp(0.84, 0.96, skyVis);
    const tintB = lerp(0.90, 0.88, skyVis);

    tmp.fromBufferAttribute(col, i);
    col.setXYZ(
      i,
      Math.min(1, tmp.r * ao * tintR),
      Math.min(1, tmp.g * ao * tintG),
      Math.min(1, tmp.b * ao * tintB),
    );
  }
  col.needsUpdate = true;
}

interface InteriorOwner {
  material(material: THREE.Material): void;
  mesh?(mesh: THREE.Mesh): void;
  // The existing platform batches its lamp flames together with its retaining-wall decorations.
  flameParts?: THREE.BufferGeometry[];
}

export function buildHuldahInterior(
  layout: Layout, gate: Point2, yaw: number, owner: InteriorOwner,
): THREE.Group {
  const { bays, half, start, hallEnd, climb, middle, shaft, hallY, hallEdges, lanes, pillars, profile, floor } = layout;
  const group = new THREE.Group();
  group.name = bays === 2 ? 'Huldah Double Gate interior' : 'Huldah Triple Gate interior';
  // The stairs that lie open to the sky, with the first of those under the vault. Seen from above, they are the ground of the court,
  // so they are drawn when the tunnel is hidden (`classifySubterranean` in visibility.ts). Without them, the hill shows in the shaft.
  const openStair = new THREE.Group();
  openStair.name = `${bays === 2 ? 'Huldah Double Gate' : 'Huldah Triple Gate'} open stair`;
  group.add(openStair);
  group.position.set(gate[0], 0, gate[1]);
  group.rotation.y = yaw;
  group.updateMatrix();

  const material = <T extends THREE.Material>(mat: T): T => { owner.material(mat); return mat; };
  const finish = canvas2d(128);
  const pixels = finish.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    const x = i % 128, z = Math.floor(i / 128);
    const hash = Math.imul(i + 1, 0x45d9f3b);
    const grain = ((hash ^ (hash >>> 13)) & 31) * 0.70;
    const strata = 4 * Math.sin((z * 3 + Math.cos(x / 9)) * Math.PI / 32);
    const tone = 226 + grain + strata;
    pixels.data[i * 4] = pixels.data[i * 4 + 1] = tone;
    pixels.data[i * 4 + 2] = tone - 2;
    pixels.data[i * 4 + 3] = 255;
  }
  finish.putImageData(pixels, 0, 0);
  const stoneMap = new THREE.CanvasTexture(finish.canvas);
  stoneMap.colorSpace = THREE.SRGBColorSpace;
  stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping;
  const limestone = material(stoneMaterial({
    name: 'huldah-ashlar', color: 0xffffff, vertexColors: true, map: stoneMap,
    emissive: 0xb58b5a, emissiveIntensity: 0.12,
  }));
  limestone.addEventListener('dispose', () => stoneMap.dispose());
  const trim = material(stoneMaterial({
    name: 'huldah-dressed-stone', color: 0xd0b48f, map: stoneMap, emissive: 0xbc935f, emissiveIntensity: 0.11,
  }));
  const mortar = material(stoneMaterial({
    name: 'huldah-recessed-joints', color: 0x8b785f, vertexColors: true, emissive: 0x8b785f, emissiveIntensity: 0.09,
  }));
  const clay = material(stoneMaterial({ name: 'huldah-terracotta', color: 0x94512f, roughness: 0.72 }));
  const tunnelParts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const openParts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  let parts = tunnelParts;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = limestone): void => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    const list = parts.get(mat) ?? [];
    if (mat === limestone) {
      const count = g.getAttribute('position').count;
      const rgb = new Float32Array(count * 3);
      const tint = new THREE.Color(0xb8a182).multiplyScalar(0.89 + ((list.length * 13) % 19) * 0.013);
      for (let i = 0; i < count; i++) tint.toArray(rgb, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    }
    list.push(mat === limestone || mat === trim ? applyBoxUV(g, [2.8, 2.8]) : g);
    parts.set(mat, list);
  };
  const attach = <T extends THREE.Mesh>(mesh: T, to = group): T => {
    to.add(mesh);
    owner.mesh?.(mesh);
    return mesh;
  };
  const box = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, mat = limestone): void => {
    if (u1 <= u0 || y1 <= y0 || d1 <= d0) return;
    add(new THREE.BoxGeometry(u1 - u0, y1 - y0, d1 - d0).translate((u0 + u1) / 2, (y0 + y1) / 2, (d0 + d1) / 2), mat);
  };
  /** Arches that stand side by side share their springers, so give two neighbours a different depth. */
  const arch = (u: number, y: number, d: number, hw: number, rise: number, depth: number, longitudinal = false): void => {
    for (let i = 0; i < 13; i++) {
      const a = i * Math.PI / 13 + 0.006, b = (i + 1) * Math.PI / 13 - 0.006;
      const g = extrude(archSection(hw, rise, RIB, a, b), depth).translate(0, 0, -depth / 2);
      if (longitudinal) g.rotateY(Math.PI / 2);
      add(g.translate(u, y, d));
    }
    const backing = extrude(archSection(hw + 0.028, rise + 0.028, RIB - 0.028, 0, Math.PI), depth - 0.028)
      .translate(0, 0, -(depth - 0.028) / 2);
    if (longitudinal) backing.rotateY(Math.PI / 2);
    add(backing.translate(u, y, d), mortar);
  };

  // The flagstones sit flush on a continuous slab. Closed risers support every ascending tread.
  box(-half - 0.12, half + 0.12, hallY - 0.64, hallY - 0.026, climb, start + 0.02, mortar);
  const rows = Math.ceil((start - climb) / 1.43);
  for (let row = 0; row < rows; row++) {
    const d0 = lerp(start, climb, (row + 1) / rows);
    const d1 = lerp(start, climb, row / rows);
    for (let u = -half - (row % 2) * 0.87; u < half; u += 1.74) {
      box(Math.max(-half, u) + 0.008, Math.min(half, u + 1.74) - 0.008, hallY - 0.031, hallY, d0 + 0.009, d1 - 0.009);
    }
  }
  let previousY = hallY;
  for (const { d0, d1, y } of layout.treads) {
    parts = d1 <= shaft + OPEN_STAIR_REACH ? openParts : tunnelParts;
    box(-half - 0.11, half + 0.11, Math.min(previousY, y) - 0.36, y - 0.044, d0, d1);
    box(-half - 0.09, half + 0.09, y - 0.044, y, d0, d1 + 0.012);
    // Each tread is darker at its back, under the next riser. From the court, only the tops show, and without this they read as a ramp.
    const plate = parts.get(limestone)!.at(-1)!, at = plate.getAttribute('position'), shade = plate.getAttribute('color');
    for (let i = 0; i < at.count; i++) {
      const tone = at.getZ(i) < (d0 + d1) / 2 ? 0.66 : 1.12;
      shade.setXYZ(i, shade.getX(i) * tone, shade.getY(i) * tone, shade.getZ(i) * tone);
    }
    previousY = y;
  }
  parts = tunnelParts;

  if (bays === 2) {
    const columnY = [
      [0.0, 0.89], [0.10, 0.89], [0.13, 0.84], [0.20, 0.87], [0.26, 0.86], [0.33, 0.77],
      [0.40, 0.77], [0.45, 0.75], [0.90, 0.738], [3.76, 0.66],
      [3.87, 0.65], [3.93, 0.69], [4.01, 0.67], [4.21, 0.73], [4.38, 0.84], [4.49, 0.91], [4.55, 0.91],
    ] as const;
    box(-COLUMN_FOOT, COLUMN_FOOT, hallY - 0.015, hallY + 0.1, middle - COLUMN_FOOT, middle + COLUMN_FOOT, trim);
    add(new THREE.LatheGeometry(columnY.map(([y, r]) => new THREE.Vector2(r, y)), 40).translate(0, hallY, middle), trim);
    box(-0.96, 0.96, hallY + 4.47, hallY + HALL_SPRING, middle - 0.96, middle + 0.96, trim);

    // Two tiers of lanceolate acanthus leaves, flared off the stone basket.
    const leaf = new THREE.BufferGeometry();
    leaf.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, -0.105, 0.19, 0.055, 0, 0.23, 0.135, 0.105, 0.19, 0.055, 0, 0.39, 0.22,
    ], 3));
    leaf.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
    leaf.computeVertexNormals();
    leaf.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0, 0, 0.5, 0.5, 0.6, 1, 0.5, 0.5, 1], 2));
    const leaves = attach(new THREE.InstancedMesh(leaf, trim, 20));
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < 20; i++) {
      const a = Math.PI * 2 * (i % 10 + (i < 10 ? 0 : 0.5)) / 10;
      const radius = i < 10 ? 0.67 : 0.74;
      matrix.makeRotationY(a).setPosition(Math.sin(a) * radius, hallY + (i < 10 ? 3.96 : 4.08), middle + Math.cos(a) * radius);
      leaves.setMatrixAt(i, matrix);
    }

    for (const pattern of ['vines', 'rosette'] as const) {
      const mat = material(carvedLimestone(pattern));
      const [d0, d1] = pattern === 'vines' ? [middle, start] : [hallEnd, middle];
      const pair = [dome(-half, 0, d0, d1, hallY), dome(0, half, d0, d1, hallY)];
      const domeGeo = mergeGeometries(pair)!;
      bakeVaultVertexAO(domeGeo, layout);
      const ceiling = attach(new THREE.Mesh(domeGeo, mat));
      ceiling.name = `Huldah saucer domes (${pattern})`;
      tagSource(ceiling, 'double_gate_herodian_domes');
      for (const geo of pair) geo.dispose();
    }
    // The two arches meet over the column. One is narrower, so that their side faces do not share a plane there.
    for (const [d0, d1, width] of [[hallEnd, middle, 0.404], [middle, start, 0.42]] as const) {
      arch(0, hallY + HALL_SPRING, (d0 + d1) / 2, (d1 - d0) / 2 - 0.085, PENDENTIVE_RISE - 0.085, width, true);
    }
  }

  for (const d of [start + 0.11, middle, hallEnd + 0.11]) {
    for (let i = 0; i < bays; i++) {
      const u0 = hallEdges[i]!, u1 = hallEdges[i + 1]!;
      arch((u0 + u1) / 2, hallY + HALL_SPRING, d, (u1 - u0) / 2 - 0.09, PENDENTIVE_RISE - 0.095, i % 2 ? 0.338 : 0.35);
    }
  }
  // Seal the spandrel/tympanum gap between the reconstructed outer portal arch crown (7.40 m)
  // and the lower interior saucer dome / front vault rib (6.305 m–7.12 m) without intruding into clearance.
  if (!layout.existing) {
    const tympTop = 7.55;
    for (let i = 0; i < bays; i++) {
      const u0 = hallEdges[i]!, u1 = hallEdges[i + 1]!;
      const center = (u0 + u1) / 2;
      const hw = (u1 - u0) / 2 - 0.09;
      const rise = PENDENTIVE_RISE - 0.095;
      const leftPad = i === 0 ? -half - 0.25 : u0;
      const rightPad = i === bays - 1 ? half + 0.25 : u1;
      // Its foot lies 0.012 below the springing, clear of the feet of the arches and vaults.
      const foot = HALL_SPRING - 0.012;
      const shape = new THREE.Shape();
      shape.moveTo(leftPad - center, tympTop);
      shape.lineTo(leftPad - center, foot);
      shape.lineTo(-hw, foot);
      const segs = 20;
      for (let s = 1; s < segs; s++) {
        const a = Math.PI * (1 - s / segs);
        shape.lineTo(Math.cos(a) * hw, HALL_SPRING + Math.sin(a) * rise);
      }
      shape.lineTo(hw, foot);
      shape.lineTo(rightPad - center, foot);
      shape.lineTo(rightPad - center, tympTop);
      shape.closePath();
      add(extrude(shape, 0.30).translate(center, hallY, start - 0.08));
    }
  }

  /**
   * `nudge` moves a vault along the passage. Neighbours share their springers, so every second one is moved. The mortar
   * lies 0.015 further on than the voussoirs, so that the two never end in one plane and no joint opens between bays.
   */
  const shearedVault = (u0: number, u1: number, front: number, back: number, spring: number, rise: number, nudge: number): void => {
    const profileFront = profile(front), profileBack = profile(back);
    const center = (u0 + u1) / 2;
    // Longitudinal voussoir courses give the vault real joints without separate draws.
    for (let i = 0; i < 15; i++) {
      const a = i * Math.PI / 15, b = (i + 1) * Math.PI / 15;
      const g = extrude(archSection((u1 - u0) / 2, rise, 0.26, a + 0.006, b - 0.006), front - back);
      const p = g.getAttribute('position');
      for (let j = 0; j < p.count; j++) p.setY(j, p.getY(j) + lerp(profileBack, profileFront, (p.getZ(j) + nudge) / (front - back)));
      g.computeVertexNormals();
      add(g.translate(center, spring, back + nudge));
    }
    const backing = extrude(archSection((u1 - u0) / 2 + 0.026, rise + 0.026, 0.18, 0, Math.PI), front - back);
    const p = backing.getAttribute('position');
    const shift = nudge + 0.015;
    for (let j = 0; j < p.count; j++) p.setY(j, p.getY(j) + lerp(profileBack, profileFront, (p.getZ(j) + shift) / (front - back)));
    backing.computeVertexNormals();
    add(backing.translate(center, spring, back + shift), mortar);
  };

  if (bays === 3) {
    for (let i = 0; i < bays; i++) {
      shearedVault(hallEdges[i]!, hallEdges[i + 1]!, start, hallEnd, HALL_SPRING, PENDENTIVE_RISE, i % 2 ? -0.012 : 0);
    }
    for (const u of hallEdges.slice(1, -1)) {
      for (const [d0, d1] of [[hallEnd, middle], [middle, start]] as const) {
        arch(u, hallY + 3.28, (d0 + d1) / 2, (d1 - d0) / 2, HALL_SPRING - 3.37, 0.73, true);
      }
    }
    // Attic-Ionic jamb at the west end of the vestibule, clear of the portal bay.
    box(-half - 0.17, -half + 0.14, hallY, hallY + 4.48, start - 0.24, start + 0.09, trim);
    for (const y of [0.10, 0.22, 4.23, 4.36, 4.48]) {
      box(-half - 0.23, -half + 0.22, hallY + y, hallY + y + 0.075, start - 0.31, start + 0.14, trim);
    }
    for (const sign of [-1, 1]) {
      const scroll = Array.from({ length: 27 }, (_, i) => {
        const angle = i * Math.PI / 10;
        const radius = lerp(0.071, 0.014, i / 26);
        return new THREE.Vector3(-half + sign * (0.1 + radius * Math.cos(angle)),
          hallY + 4.34 + radius * Math.sin(angle), start - 0.322);
      });
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(scroll), 30, 0.018, 6, false), trim);
    }
  }

  const transform = new THREE.Object3D();
  const instances = (
    geometry: THREE.BufferGeometry, mat: THREE.Material,
    poses: readonly (readonly [number, number, number, number, number, number, number])[],
  ): void => {
    const mesh = attach(new THREE.InstancedMesh(geometry, mat, poses.length));
    poses.forEach(([u, y, d, w, h, depth, angle], i) => {
      transform.position.set(u, y, d);
      transform.scale.set(w, h, depth);
      transform.rotation.y = angle;
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    });
  };
  type Pose = [u: number, y: number, d: number, w: number, h: number, depth: number, yaw: number];
  const blocks: Pose[] = [];
  const pushCoursedPier = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number): void => {
    const courses = Math.ceil((y1 - y0) / 0.52);
    box(u0 + 0.026, u1 - 0.026, y0, y1, d0 + 0.026, d1 - 0.026, mortar);
    for (let i = 0; i < courses; i++) {
      const bottom = lerp(y0, y1, i / courses), top = lerp(y0, y1, (i + 1) / courses);
      blocks.push([(u0 + u1) / 2, (bottom + top) / 2, (d0 + d1) / 2, u1 - u0, top - bottom - 0.024, d1 - d0, 0]);
    }
  };
  for (const { u0, u1, y0, y1, d0, d1 } of pillars) {
    pushCoursedPier(u0, u1, y0, y1, d0, d1);
  }
  // Flush Double Gate outer-wall pilasters beneath every transverse arch/rib spring so no rib undercuts the flat ashlar wall.
  if (bays === 2) {
    for (const s of [-1, 1] as const) {
      const wallU = s * half;
      for (const d of [start + 0.11, middle, hallEnd + 0.11]) {
        const a = wallU - s * 0.095;
        const b = wallU + s * 0.02;
        pushCoursedPier(Math.min(a, b), Math.max(a, b), hallY - 0.04, hallY + HALL_SPRING + 0.01, d - 0.18, d + 0.18);
      }
      for (let i = 0; i < layout.flightBays; i++) {
        const d = layout.bayEdge(i) - 0.29;
        const a = wallU - s * 0.115;
        const b = wallU + s * 0.02;
        pushCoursedPier(Math.min(a, b), Math.max(a, b), floor(d + 0.13) - 0.04, profile(d) + VAULT_SPRING + 0.01, d - 0.13, d + 0.13);
      }
    }
  }
  instances(new THREE.BoxGeometry(), trim, blocks);

  const ribs = new Map<number, Pose[]>();
  const baysForWalls: [number, number][] = [[start, middle], [middle, hallEnd]];
  for (let i = 0; i < layout.flightBays; i++) {
    const front = layout.bayEdge(i), back = layout.bayEdge(i + 1);
    baysForWalls.push([front, back]);
    for (let j = 1; j < lanes.length; j++) {
      const u0 = lanes[j - 1]!, u1 = lanes[j]!;
      shearedVault(u0, u1, front, back, VAULT_SPRING, VAULT_RISE, j % 2 ? 0 : -0.012);
      const width = (u1 - u0) / 2;
      const positions = ribs.get(width) ?? [];
      positions.push([(u0 + u1) / 2, profile(front - 0.29) + VAULT_SPRING, front - 0.29, 1, 1, 1, 0]);
      ribs.set(width, positions);
      if (i === 0) {
        const head = new THREE.Shape().moveTo(-width, 0);
        for (let k = 1; k <= 36; k++) {
          const a = k * Math.PI / 36;
          head.lineTo(-width * Math.cos(a), VAULT_RISE * Math.sin(a));
        }
        const top = HALL_SPRING + PENDENTIVE_RISE - VAULT_SPRING;
        head.lineTo(width, top).lineTo(-width, top).closePath();
        const center = (u0 + u1) / 2;
        add(extrude(head, 0.24).translate(center, hallY + VAULT_SPRING, hallEnd - 0.22));
      }
    }
    if (bays === 2) {
      // The last spine ends 0.015 within the pier at the shaft.
      const foot = i === layout.flightBays - 1 ? back + 0.015 : back;
      const hw = (front - foot) / 2;
      const spine = new THREE.Shape().moveTo(-hw, 2.21);
      for (let j = 1; j <= 20; j++) {
        const a = j * Math.PI / 20;
        spine.lineTo(-hw * Math.cos(a), 2.21 + 0.96 * Math.sin(a));
      }
      spine.lineTo(hw, VAULT_SPRING + 0.04).lineTo(-hw, VAULT_SPRING + 0.04).closePath();
      const g = extrude(spine, 0.67);
      const p = g.getAttribute('position');
      for (let j = 0; j < p.count; j++) p.setY(j, p.getY(j) + profile((front + foot) / 2 - p.getX(j)));
      g.computeVertexNormals();
      add(g.rotateY(Math.PI / 2).translate(-0.335, 0, (front + foot) / 2));
    }
  }
  for (const [hw, poses] of ribs) {
    instances(extrude(archSection(hw - 0.11, VAULT_RISE - 0.13, 0.15, 0, Math.PI), 0.24).translate(0, 0, -0.12), trim, poses);
  }

  const lamps: Pose[] = [], brackets: Pose[] = [], flames: Pose[] = [], haloPoses: Pose[] = [], corbels: Pose[] = [], glowPoses: Pose[] = [];
  for (const [front, back] of baysForWalls) {
    const hall = front > hallEnd;
    const d = (front + back) / 2;
    const y = floor(d) + 1.84;
    for (const s of [-1, 1] as const) {
      const wallX = s * half;
      const top = hall ? hallY + HALL_SPRING : profile(back) + VAULT_SPRING;
      const bottom = profile(front) - 0.5;
      const wall = (d0: number, d1: number, y0: number, y1: number, inner = 0, outer = 0.55, mat = limestone): void => {
        const a = wallX + s * inner, b = wallX + s * outer;
        box(Math.min(a, b), Math.max(a, b), y0, y1, d0, d1, mat);
      };
      // The mortar ends below the top of the niches. The wall above the springing starts and ends just past the vault.
      wall(back, front, bottom, top - 0.02, 0.45, 0.78, mortar);
      if (hall) wall(back === hallEnd ? back - 0.02 : back, front, top - 0.006, top + PENDENTIVE_RISE + 0.03);
      for (const [d0, d1] of [[back, d - 0.48], [d + 0.48, front]] as const) {
        const courses = Math.ceil((top - bottom) / 0.54);
        for (let i = 0; i < courses; i++) {
          const y0 = lerp(bottom, top, i / courses), y1 = lerp(bottom, top, (i + 1) / courses);
          const run = Math.max(1, Math.round((d1 - d0) / 1.11));
          for (let j = 0; j < run; j++) {
            const seam = (k: number): number => k === 0 || k === run ? k / run : (k + (i % 2 ? 0.24 : -0.24)) / run;
            wall(lerp(d0, d1, seam(j)) + 0.006, lerp(d0, d1, seam(j + 1)) - 0.006, y0 + 0.007, y1 - 0.007);
          }
        }
      }
      wall(d - 0.48, d + 0.48, bottom, y - 0.25);
      const niche = new THREE.Shape().moveTo(-0.49, y - 0.25).lineTo(-0.34, y - 0.25).lineTo(-0.34, y + 0.46);
      niche.absarc(0, y + 0.46, 0.34, Math.PI, 0, true);
      niche.lineTo(0.34, y - 0.25).lineTo(0.49, y - 0.25).lineTo(0.49, top).lineTo(-0.49, top).closePath();
      add(extrude(niche, 0.48).rotateY(s * Math.PI / 2).translate(wallX - s * 0.012, 0, d));
      corbels.push([wallX + s * 0.21, y - 0.15, d, 0.43, 0.19, 0.36, 0]);
      lamps.push([wallX + s * 0.18, y, d, 1, 1, 1, -s * Math.PI / 2]);
      brackets.push([wallX + s * 0.09, y - 0.04, d, 1, 1, 1, -s * Math.PI / 2]);
      flames.push([wallX + s * 0.10, y + 0.14, d, 1, 1, 1, 0]);
      haloPoses.push([wallX + s * 0.11, y + 0.19, d, 0.52, 0.56, 1, -s * Math.PI / 2]);
      glowPoses.push([wallX + s * 0.443, y + 0.26, d, 0.78, 1.05, 1, -s * Math.PI / 2]);
    }
  }

  instances(new THREE.BoxGeometry(), trim, corbels);
  // Warm bronze wall brackets supporting each clay oil lamp inside its arched niche (1 instanced draw call).
  const bronze = material(Object.assign(stoneMaterial({ color: 0x6f4d28, roughness: 0.42, metalness: 0.78 }), { defines: { TB_NO_POINT_LIGHTS: '' } }));
  const bracketParts = [
    new THREE.BoxGeometry(0.18, 0.28, 0.035).translate(0, -0.02, -0.14).toNonIndexed(),
    new THREE.BoxGeometry(0.05, 0.04, 0.24).translate(0, -0.09, -0.03).toNonIndexed(),
    new THREE.TorusGeometry(0.11, 0.018, 6, 14).rotateX(Math.PI / 2).translate(0, -0.02, 0.07).toNonIndexed(),
  ];
  const bracketGeo = mergeGeometries(bracketParts, false)!;
  for (const p of bracketParts) p.dispose();
  instances(bracketGeo, bronze, brackets);
  instances(new THREE.LatheGeometry([
    new THREE.Vector2(0, -0.061), new THREE.Vector2(0.095, -0.061), new THREE.Vector2(0.143, -0.018),
    new THREE.Vector2(0.143, 0.031), new THREE.Vector2(0.105, 0.061), new THREE.Vector2(0.03, 0.065),
  ], 16).scale(1, 1, 1.36), clay, lamps);
  // Sculpted teardrop oil flame (replaces flat pale-ivory cone) with warm amber emissive glow.
  const teardrop = new THREE.LatheGeometry([
    new THREE.Vector2(0.002, -0.04),
    new THREE.Vector2(0.032, -0.02),
    new THREE.Vector2(0.044, 0.02),
    new THREE.Vector2(0.036, 0.075),
    new THREE.Vector2(0.019, 0.135),
    new THREE.Vector2(0.005, 0.185),
    new THREE.Vector2(0.001, 0.205),
  ], 10).scale(0.92, 1, 0.92);
  if (owner.flameParts) {
    for (const [u, y, d] of flames) {
      const g = teardrop.clone().translate(u, y, d).applyMatrix4(group.matrix);
      const raw = g.toNonIndexed();
      g.dispose();
      owner.flameParts.push(raw);
    }
    teardrop.dispose();
  } else {
    instances(teardrop, material(stoneMaterial({ color: 0xffd27a, emissive: 0xff7b14, emissiveIntensity: 2.35 })), flames);
  }

  const glow = canvas2d(128);
  const gradient = glow.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,215,125,0.95)');
  gradient.addColorStop(0.32, 'rgba(255,145,45,0.52)');
  gradient.addColorStop(0.68, 'rgba(255,95,18,0.16)');
  gradient.addColorStop(1, 'rgba(255,70,0,0)');
  glow.fillStyle = gradient;
  glow.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(glow.canvas);
  const haloMat = material(Object.assign(new THREE.MeshBasicMaterial({
    map: texture, color: 0xffaa44, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending,
  }), { defines: { TB_NO_POINT_LIGHTS: '' } }));
  const spill = material(Object.assign(new THREE.MeshBasicMaterial({
    map: texture, color: 0xff9a3c, transparent: true, opacity: 0.44, depthWrite: false,
  }), { defines: { TB_NO_POINT_LIGHTS: '' } }));
  spill.addEventListener('dispose', () => texture.dispose());
  instances(new THREE.PlaneGeometry(), haloMat, haloPoses);
  instances(new THREE.PlaneGeometry(), spill, glowPoses);

  const decalStart = start + 0.04;
  const decalEnd = Math.max(hallEnd + 0.1, start - 6.4);
  const portalSpill = new THREE.PlaneGeometry(half * 2, decalStart - decalEnd).rotateX(-Math.PI / 2)
    .translate(0, hallY + 0.015, (decalStart + decalEnd) / 2);
  attach(new THREE.Mesh(portalSpill, spill));

  // Bake per-vertex warm radial lamp-bounce falloff and subtle niche-lip soot darkening onto ashlar & vaults (0 extra PointLights / draws).
  const stoneGeos = [tunnelParts, openParts].flatMap((built) => built.get(limestone) ?? []);
  if (stoneGeos.length && flames.length) {
    const amber = new THREE.Color(0xffcb85);
    const coolVault = new THREE.Color(0x8b857b);
    const tmp = new THREE.Color();
    for (const g of stoneGeos) {
      const pos = g.getAttribute('position');
      const col = g.getAttribute('color');
      if (!pos || !col) continue;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        let warm = 0;
        let soot = 0;
        for (const [fx, fy, fz] of flames) {
          const dx = px - fx, dy = py - fy, dz = pz - fz;
          const d2 = dx * dx + dy * dy + dz * dz;
          warm = Math.max(warm, Math.exp(-d2 / 8.5));
          // Darkened soot plume just above each niche lip.
          if (Math.abs(dx) < 0.58 && dy > 0.36 && dy < 1.05 && Math.abs(dz) < 0.34) {
            const sAmt = (1 - Math.abs(dx) / 0.58) * (1 - Math.abs(dy - 0.66) / 0.42) * (1 - Math.abs(dz) / 0.34);
            soot = Math.max(soot, Math.max(0, sAmt) * 0.42);
          }
        }
        const localFloor = floor(pz);
        const crownFade = THREE.MathUtils.clamp((py - (localFloor + 3.0)) / 2.2, 0, 1);
        tmp.fromBufferAttribute(col, i);
        tmp.lerp(coolVault, crownFade * (1 - warm) * 0.38);
        tmp.lerp(amber, warm * 0.36);
        tmp.multiplyScalar(1 + warm * 0.18 - soot);
        col.setXYZ(i, Math.min(1, tmp.r), Math.min(1, tmp.g), Math.min(1, tmp.b));
      }
      col.needsUpdate = true;
    }
  }

  for (const [built, home] of [[tunnelParts, group], [openParts, openStair]] as const) {
    for (const [mat, geometries] of built) {
      const combined = mergeGeometries(geometries)!;
      for (const g of geometries) g.dispose();
      if (mat === limestone || mat === mortar) bakeVaultVertexAO(combined, layout);
      attach(new THREE.Mesh(combined, mat), home);
    }
  }
  return group;
}
