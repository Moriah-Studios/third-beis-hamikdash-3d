import * as THREE from 'three'
import { indexExact, refreshStaticRoot } from '../engine/visibility'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AMAH, AZARAH, HAR_HABAYIS, KODESH_HAKODASHIM, MIZBEACH_HAOLAH, type Vec3 } from '../data/dimensions'
import { ERA_LAYOUT, type TempleEraId } from '../data/eras'
import {
  EAST_WALL_SURVEY, HERODIAN_OFFSETS, HERODIAN_SURVEY, MOUNT_DECK, WESTERN_GATE_OPENING, WILSON_ARCH, mountLevels, photoOffset,
} from '../data/herodianMount'
import { terrainHeightAt } from '../engine/scene'
import { tagSource } from '../engine/sourceTags'
import { chuldahSteps } from './huldahInteriors'
import { GLSL_NOISE } from '../materials/shaders'

export type PresentDayMode = 'off' | 'overlay' | 'present_only'
export type HarHaBayisAlignmentOption = 'koren_rock' | 'radbaz_tiferes' | 'goren_south'

interface LandmarkText {
  label: string
  detail: string
  distanceNote: string
}
export interface PresentDayLandmark {
  id: string
  en: LandmarkText
  he: LandmarkText
  cameraAmos: { pos: Vec3; target: Vec3; fov?: number }
}

// Survey of the straightened orthophoto: 560 m across 2048 pixels (shared with bayis_sheni in herodianMount.ts).
const { stoneX, originX, span, pixels, metresPerPixel, anchorU, anchorV } = HERODIAN_SURVEY
type Point = readonly [x: number, z: number]
const photo = photoOffset

// World heights in metres. The esplanade lies just below the approach terrace
// of the model, so the opaque Temple platform covers it without any blending.
const esplanade = MOUNT_DECK.presentDay
const LEVEL = mountLevels(esplanade)
const terrace = esplanade + 3.5
const plaza = esplanade - 16.8
const foundation = HERODIAN_SURVEY.foundationMeters

const { nw, ne, se, sw, bend, perimeter, goldenGate } = HERODIAN_OFFSETS
// The western stair is cut into the raised court.
const raisedCourt = [
  photo(767, 678), photo(1335, 686), photo(1257, 1278), photo(782, 1278),
  photo(771, 1098), photo(842, 1098), photo(842, 1040), photo(770, 1040),
]
const prayerCourt = [
  photo(304, 1452), photo(607.2, 1452), photo(609.7, 1670), photo(492, 1660),
  photo(452, 1668), photo(436, 1748), photo(308, 1748),
]

function view([x, z]: Point, y: number, [dx, dy, dz]: Vec3, fov: number) {
  const target: Vec3 = [stoneX + x / AMAH, y / AMAH, z / AMAH]
  const pos: Vec3 = [target[0] + dx / AMAH, target[1] + dy / AMAH, target[2] + dz / AMAH]
  return { pos, target, fov }
}

export const PRESENT_DAY_LANDMARKS: readonly PresentDayLandmark[] = [
  {
    id: 'kotel',
    en: {
      label: 'Kotel HaMa’aravi',
      detail: 'The prayer plaza lies below the western retaining wall. Wilson’s Arch spans the space at its northern end.',
      distanceNote: 'The western wall runs about 488 metres. Only part of it faces the plaza.',
    },
    he: {
      label: 'הכותל המערבי',
      detail: 'רחבת התפילה נמצאת למרגלות קיר התמך המערבי. קשת וילסון ניצבת בקצה הצפוני של הרחבה.',
      distanceNote: 'אורך הכותל כארבע מאות שמונים ושמונה מטרים. רק חלק ממנו פונה לרחבת התפילה.',
    },
    cameraAmos: view(photo(612, 1522), plaza + 11, [-58, 1, 33], 52),
  },
  {
    id: 'even-hashtiyah',
    en: {
      label: 'Even HaShtiyah alignment',
      detail: 'The model centres the octagon and the Kodesh HaKodashim on the same point. This alignment is a reconstruction.',
      distanceNote: 'The stone lies 124 amos west of the model origin.',
    },
    he: {
      label: 'מקומה של אבן השתייה',
      detail: 'בשחזור זה מרכז המבנה המתומן ומרכז קודש הקודשים חופפים מעל אבן השתייה. הזיהוי משוער.',
      distanceNote: 'האבן נמצאת מאה ועשרים וארבע אמות ממערב לנקודת הראשית של הדגם.',
    },
    cameraAmos: view(photo(anchorU, anchorV), terrace + 13, [52, 62, 84], 46),
  },
  {
    id: 'davidson',
    en: {
      label: 'Davidson Park · Robinson’s Arch',
      detail: 'Fallen blocks lie across the paved street between the Western Wall and the four shops in the arch pier. Stepped ritual baths flank the ruins.',
      distanceNote: 'The surviving springer is about 15 metres wide.',
    },
    he: {
      label: 'גן דוידסון וקשת רובינסון',
      detail: 'אבני המפולת מונחות על הרחוב המרוצף בין הכותל המערבי לארבע החנויות שבבסיס הקשת. לצד השרידים נראים מקוואות מדורגים.',
      distanceNote: 'רוחב שרידי הקשת כחמישה עשר מטרים.',
    },
    cameraAmos: view(photo(572, 1885), -30, [-24, 24, 22], 52),
  },
  {
    id: 'huldah',
    en: {
      label: 'Huldah Steps and Robinson’s Arch',
      detail: 'Broad steps climb to the blocked Double and Triple Huldah Gates in Herod’s southern retaining wall, aligned directly with the Post-Herod Second Temple model. Round the southwest corner, Robinson’s Arch projects from the wall.',
      distanceNote: 'The south wall spans about 280 metres.',
    },
    he: {
      label: 'מדרגות חולדה וקשת רובינסון',
      detail: 'מדרגות רחבות עולות אל שערי חולדה הכפול והמשולש החסומים בכותל התמך הדרומי של הורדוס, החופפים לדגם בית שני שלאחר הורדוס. מעבר לפינה הדרומית מערבית בולטות אבני הבסיס של קשת רובינסון.',
      distanceNote: 'אורך הכותל הדרומי כמאתיים ושמונים מטרים.',
    },
    cameraAmos: view(photo(800, 1940), -21, [-112, 46, 138], 50),
  },
  {
    id: 'golden-gate',
    en: {
      label: 'Sha’ar HaRachamim · Golden Gate',
      detail: 'Two sealed arches mark the eastern wall north of the line through the stone.',
      distanceNote: 'The eastern wall runs about 470 metres.',
    },
    he: {
      label: 'שער הרחמים',
      detail: 'שני פתחים מקושתים וחתומים נראים בכותל המזרחי מצפון לקו העובר דרך אבן השתייה.',
      distanceNote: 'אורך הכותל המזרחי כארבע מאות ושבעים מטרים.',
    },
    cameraAmos: view(goldenGate, 0, [62, 16, 30], 44),
  },
  {
    id: 'mount-comparison',
    en: {
      label: 'The 500 × 500 square and today’s Mount',
      detail: 'Gold traces the sacred 500 × 500 amah Har HaBayis of Mishnah Middos inside Herod’s ~488 × 280 m retaining enclosure. In Post-Herod Bayis Sheni, the full retaining walls align directly with today’s Kotel and Huldah Gates.',
      distanceNote: 'At 48 centimetres per amah, the sacred square measures 240 × 240 metres.',
    },
    he: {
      label: 'ריבוע הר הבית לעומת המתחם כיום',
      detail: 'קווי הזהב מסמנים את ריבוע הר הבית המקודש של חמש מאות על חמש מאות אמה לפי משנה מידות בתוך מתחם התמך ההורדוסי. בדגם בית שני שלאחר הורדוס כתלי התמך חופפים לכותל המערבי ולשערי חולדה שבימינו.',
      distanceNote: 'לפי אמה של ארבעים ושמונה סנטימטרים, אורך כל צלע בריבוע המקודש מאתיים וארבעים מטרים.',
    },
    cameraAmos: view(photo(1085, 1070), 0, [0, 640, 18], 50),
  },
]

export interface PresentDayMountController {
  /** Includes retouching the aerial and planting the groves. Read after setMode(). */
  readonly ready: Promise<void>
  readonly group: THREE.Group
  setMode(mode: PresentDayMode, era: TempleEraId): void
  setOpacity(opacity: number): void
  getMode(): PresentDayMode
  getOpacity(): number
  setEra(era: TempleEraId): void
  setHarHaBayisAlignment(mode: HarHaBayisAlignmentOption): void
  dispose(): void
}

export type PresentDayMount = PresentDayMountController

// ---------------------------------------------------------------------------
// Static geometry
// ---------------------------------------------------------------------------

/** How the shared stone shader lays its courses. */
const HERODIAN = 0, ASHLAR = 1, DRESSED = 2
const LIMESTONE = 0xe2d2b0, PALE = 0xf0e6cf, SHADE = 0x2c241b

/** Bakes primitives into one flat-shaded stream. UVs are metres on each face. */
class Masonry {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly uv: number[] = []
  private readonly color: number[] = []
  private readonly course: number[] = []
  private readonly frame = new THREE.Matrix4()
  private readonly tint = new THREE.Color(1, 1, 1)
  private kind = DRESSED

  use(kind: number, color: number) {
    this.kind = kind
    this.tint.setHex(color)
    return this
  }

  orient(x = 0, z = 0, yaw = 0) {
    this.frame.makeRotationY(yaw).setPosition(x, 0, z)
    return this
  }

  add(shape: THREE.BufferGeometry, x = 0, y = 0, z = 0, yaw = 0) {
    shape.rotateY(yaw).translate(x, y, z).applyMatrix4(this.frame)
    const p = shape.getAttribute('position'), index = shape.index
    const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const
    const n = new THREE.Vector3(), edge = new THREE.Vector3()
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      corners.forEach((corner, k) => corner.fromBufferAttribute(p, index ? index.getX(i + k) : i + k))
      const [a, b, c] = corners
      n.subVectors(c, b).cross(edge.subVectors(a, b)).normalize()
      const flat = Math.abs(n.y) > 0.75, run = Math.hypot(n.x, n.z) || 1
      for (const corner of corners) {
        this.position.push(corner.x, corner.y, corner.z)
        this.normal.push(n.x, n.y, n.z)
        this.uv.push(flat ? corner.x : (corner.x * n.z - corner.z * n.x) / run, flat ? corner.z : corner.y)
        this.color.push(this.tint.r, this.tint.g, this.tint.b)
        this.course.push(this.kind)
      }
    }
    shape.dispose()
    return this
  }

  box(x: number, base: number, z: number, width: number, height: number, depth: number, yaw = 0) {
    return this.add(new THREE.BoxGeometry(width, height, depth), x, base + height / 2, z, yaw)
  }

  /** A vertical face that looks to the right of a run from a to b. */
  face([ax, az]: Point, [bx, bz]: Point, low: number, high: number, lowB = low, highB = high) {
    const quad = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
      ax, low, az, bx, lowB, bz, bx, highB, bz, ax, low, az, bx, highB, bz, ax, high, az,
    ], 3))
    return this.add(quad)
  }

  /** Spandrel and soffit of a round arch. The opening stays open. */
  arch(x: number, spring: number, z: number, radius: number, depth: number, yaw = 0, rise = radius + 0.5, curve = 6) {
    const section = new THREE.Shape()
    const r = radius + 0.02
    section.moveTo(-r, 0).lineTo(-radius, 0).absarc(0, 0, radius, Math.PI, 0, true).lineTo(r, 0).lineTo(r, rise).lineTo(-r, rise)
    const arch = new THREE.ExtrudeGeometry(section, { depth, bevelEnabled: false, curveSegments: curve })
    return this.add(arch.translate(0, 0, -depth / 2), x, spring, z, yaw)
  }

  /** A flat arched panel that faces +Z in its own frame: a door, or a window. */
  panel(x: number, base: number, z: number, width: number, height: number, yaw = 0) {
    const r = width / 2
    const shape = new THREE.Shape()
    shape.moveTo(-r, 0).lineTo(r, 0).lineTo(r, height - r).absarc(0, height - r, r, 0, Math.PI, false)
    return this.add(new THREE.ShapeGeometry(shape, 5), x, base, z, yaw)
  }

  finish() {
    return indexExact(new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
      .setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
      .setAttribute('course', new THREE.Float32BufferAttribute(this.course, 1)))
  }
}

const bearing = ([ax, az]: Point, [bx, bz]: Point) => -Math.atan2(bz - az, bx - ax)
const between = ([ax, az]: Point, [bx, bz]: Point, t: number): Point => [ax + (bx - ax) * t, az + (bz - az) * t]
const distance = ([ax, az]: Point, [bx, bz]: Point) => Math.hypot(bx - ax, bz - az)

/** Paint a smooth primitive and drop its UVs, ready to merge. */
function painted(shape: THREE.BufferGeometry, color: number) {
  const solid = shape.index ? shape.toNonIndexed() : shape
  if (solid !== shape) shape.dispose()
  const tint = new THREE.Color(color), count = solid.getAttribute('position').count
  solid.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => tint.toArray()).flat(), 3))
  solid.deleteAttribute('uv')
  return solid
}

function merge(shapes: THREE.BufferGeometry[]) {
  const whole = mergeGeometries(shapes)
  for (const shape of shapes) shape.dispose()
  if (!whole) throw new Error('Present-day Mount: parts with different attributes')
  return indexExact(whole)
}

/** Slightly stilted and pointed, like the timber shells of both buildings. */
function domeShell(radius: number, rise: number, around = 40) {
  const profile = [[1, 0], [1.035, 0.09], [1.03, 0.21], [0.985, 0.36], [0.895, 0.52], [0.75, 0.68], [0.55, 0.82], [0.31, 0.93], [0.1, 0.985], [0, 1]]
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r! * radius, y! * rise)), around)
}

// ---------------------------------------------------------------------------
// Photographs and finishes
// ---------------------------------------------------------------------------

// The photograph shows roofs and their shadows lying on the ground. Roofs move
// to a corner of the sheet that no court uses, and paving from the same courts
// covers the places where the buildings stand in three dimensions.
const roofStore = { u: 873, v: 1645, width: 195, height: 306 }

/** One colour of stone, so that nothing is black while a photograph loads. */
function plainTexture(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const texture: THREE.Texture = new THREE.CanvasTexture(canvas)
  return texture
}

function retouch(image: CanvasImageSource) {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = pixels
  const ctx = sheet.getContext('2d')!
  ctx.drawImage(image, 0, 0, pixels, pixels)
  const { u, v, width, height } = roofStore
  ctx.drawImage(image, u, v, width, height, 0, 0, width, height)
  const brush = document.createElement('canvas')
  function patch(su: number, sv: number, w: number, h: number, du: number, dv: number, mirror = false) {
    brush.width = w
    brush.height = h
    const tip = brush.getContext('2d')!
    if (mirror) tip.setTransform(1, 0, 0, -1, 0, h)
    tip.drawImage(image, su, sv, w, h, 0, 0, w, h)
    tip.resetTransform()
    tip.globalCompositeOperation = 'destination-in'
    for (const [x, y, size] of [[w, 0, w], [0, h, h]] as const) {
      const soft = tip.createLinearGradient(0, 0, x, y), edge = Math.min(0.3, 14 / size)
      soft.addColorStop(0, 'transparent')
      soft.addColorStop(edge, '#000')
      soft.addColorStop(1 - edge, '#000')
      soft.addColorStop(1, 'transparent')
      tip.fillStyle = soft
      tip.fillRect(0, 0, w, h)
    }
    ctx.drawImage(brush, du, dv)
  }
  // The octagon, its shadow, and the small domed pavilion beside it.
  patch(1045, 692, 225, 160, 872, 815)
  patch(1045, 692, 225, 160, 872, 945, true)
  patch(1045, 692, 225, 160, 872, 1000)
  patch(1168, 860, 78, 124, 1088, 962)
  // The temporary bridge and its shadow across the prayer court.
  patch(1045, 692, 200, 150, 418, 1532)
  patch(1045, 692, 200, 110, 418, 1584, true)
  patch(1060, 700, 70, 60, 364, 1544)
  // The southern hall and the shadow along its northern front.
  for (let row = 0; row < 3; row++) patch(1290, 1712, 232, 150, 858, 1574 + row * 122, row === 1)
  return sheet
}

/** Lays real stones in courses. One closely photographed block covers each stone. */
function stoneMaterial(map: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.93, metalness: 0 })
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' }
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float course;\nflat varying float vCourse;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCourse = course;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        flat varying float vCourse;
        ${GLSL_NOISE}
        float pdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 pdP = vMapUv;
        vec2 pdDx = dFdx(pdP), pdDy = dFdy(pdP);
        float pdPixel = max(1e-6, max(length(pdDx), length(pdDy)));
        vec2 pdTilt = vec2(0.0);
        vec3 pdStone;
        if (vCourse > 1.5) {
          vec3 grain = textureGrad(map, vec2(0.78, 0.2) + fract(pdP * 0.31) * vec2(0.19, 0.7), pdDx * 0.1, pdDy * 0.1).rgb;
          pdStone = vec3(mix(1.0, dot(grain, vec3(0.333)) / 0.30, 0.22));
        } else {
          // Great drafted blocks below, then smaller repairs up to the parapet.
          float h = pdP.y - float(${plaza.toFixed(2)});
          vec2 size = vec2(1.15, 0.58);
          float base = 0.0;
          bool great = false;
          if (vCourse < 0.5) {
            if (h < 9.8) { size = vec2(3.5, 1.4); great = true; }
            else if (h < 13.4) { size = vec2(1.9, 0.9); base = 9.8; }
            else { size = vec2(0.95, 0.5); base = 13.4; }
          }
          float row = floor((h - base) / size.y);
          float y = h - base - row * size.y;
          float seed = row + base * 17.0 + vCourse * 91.0;
          float x = pdP.x / size.x + pdHash(vec2(seed, 3.0)) * 9.0;
          float i = floor(x);
          float a = i + 0.5 * (pdHash(vec2(i, seed)) - 0.5);
          float b = i + 1.0 + 0.5 * (pdHash(vec2(i + 1.0, seed)) - 0.5);
          if (x < a) { i -= 1.0; b = a; a = i + 0.5 * (pdHash(vec2(i, seed)) - 0.5); }
          else if (x >= b) { i += 1.0; a = b; b = i + 1.0 + 0.5 * (pdHash(vec2(i + 1.0, seed)) - 0.5); }
          float w = (b - a) * size.x;
          x = (x - a) * size.x;
          vec3 r = vec3(pdHash(vec2(i, seed + 0.3)), pdHash(vec2(i, seed + 5.7)), pdHash(vec2(i, seed + 9.1)));
          // Stay clear of the open joint in the photograph, at 0.69 to 0.76.
          float left = great ? 0.02 : 0.775, room = great ? 0.66 : 0.205;
          float k = min(0.145, room / w);
          vec2 at = vec2(left + (room - w * k) * r.x + x * k, 0.09 + (0.88 - size.y * k) * r.y + y * k);
          vec3 photo = textureGrad(map, at, pdDx * k, pdDy * k).rgb;
          float dx = min(x, w - x), dy = min(y, size.y - y), d = min(dx, dy);
          float gap = great ? 0.022 : 0.016;
          float seam = (1.0 - smoothstep(gap, gap + 0.012 + pdPixel, d)) * min(1.0, 2.6 * gap / pdPixel);
          pdStone = photo * mix(0.84, 1.16, r.z) * mix(vec3(1.04, 1.0, 0.93), vec3(0.97, 1.0, 1.06), r.x);
          if (great) {
            // Chiselled margins around a raised face.
            float near = 1.0 - smoothstep(0.03, 0.12, pdPixel);
            float margin = (1.0 - smoothstep(0.11, 0.13 + pdPixel, d)) * near;
            pdStone = mix(pdStone, vec3(dot(photo, vec3(0.333))) * vec3(1.32, 1.14, 0.89), margin * 0.5);
            vec2 outward = dx < dy ? vec2(x < w * 0.5 ? -1.0 : 1.0, 0.0) : vec2(0.0, y < size.y * 0.5 ? -1.0 : 1.0);
            pdTilt = outward * smoothstep(0.1, 0.13, d) * (1.0 - smoothstep(0.15, 0.2, d)) * 0.75 * near;
          }
          if (vCourse > 0.5) pdStone = vec3(dot(pdStone, vec3(0.333)) / 0.27);
          else {
            // Weathered gold over the pale bed of the stone.
            float tone = dot(pdStone, vec3(0.3, 0.5, 0.2));
            pdStone = mix(pdStone, tone * vec3(1.2, 1.0, 0.72), 0.45) * 1.66 + vec3(0.095, 0.082, 0.058);
          }
          pdStone *= 1.0 - 0.7 * seam;
          // Caper bushes root in the joints above the great courses — irregular olive-sage tufts with root shadow.
          if (vCourse < 0.5 && h > 6.0 && h < 16.0) {
            vec2 plot = vec2(9.0, 3.3), cell = floor(vec2(pdP.x, h) / plot);
            vec2 root = (cell + 0.25 + 0.5 * vec2(pdHash(cell + 4.1), pdHash(cell + 8.3))) * plot;
            float sizeVar = mix(0.55, 1.45, pdHash(cell + 6.9));
            vec2 away = (vec2(pdP.x, h) - root) / (vec2(1.05, 0.68) * sizeVar);
            // Slightly droop tufts downward under gravity and break circular silhouettes with multi-frequency noise.
            away.y -= 0.18 * away.x * away.x;
            float leaf = tbNoise2(pdP * 6.5) * 0.52 + tbNoise2(pdP * 15.5 + 3.1) * 0.30 + tbNoise2(pdP * 29.0) * 0.18;
            float exists = step(0.66, pdHash(cell + 2.7)) * (1.0 - smoothstep(0.14, 0.36, pdPixel));
            float dropShadow = smoothstep(0.0, 0.35 + pdPixel, 1.15 - length(away - vec2(0.0, -0.22))) * exists;
            pdStone *= mix(1.0, 0.72, dropShadow * 0.55);
            float bush = exists * smoothstep(0.0, 0.16 + pdPixel, 0.94 - length(away) + (leaf - 0.44) * 0.92);
            vec3 sageDark = vec3(0.11, 0.14, 0.065);
            vec3 sageTip = vec3(0.27, 0.31, 0.145);
            pdStone = mix(pdStone, mix(sageDark, sageTip, smoothstep(0.28, 0.78, leaf)), bush);
          }
        }
        diffuseColor.rgb *= pdStone;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        if (pdTilt != vec2(0.0)) {
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          normal = normalize(normal + normalize(cross(up, normal)) * pdTilt.x + up * pdTilt.y);
        }`)
  }
  material.customProgramCacheKey = () => 'present-day-stone'
  return material
}

/** The photograph, with crisp stone slabs, limestone micro-grain, and beveled edges up close. */
function courtMaterial(map: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 })
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' }
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        ${GLSL_NOISE}`)
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
      // Open the deep shade of the photograph and hold back its sunlit paving.
      diffuseColor.rgb = pow(sampledDiffuseColor.rgb, vec3(0.80, 0.82, 0.86)) * vec3(0.80, 0.765, 0.70);
      vec2 pdP = vMapUv * ${span.toFixed(1)};
      float pdDx = length(dFdx(pdP));
      float pdDy = length(dFdy(pdP));
      // Balance grazing-angle anisotropy so low eye views retain crisp foreground pavers.
      float pdMetric = mix(min(pdDx, pdDy), max(pdDx, pdDy), 0.30);
      float pdNear = 1.0 - smoothstep(0.10, 0.32, min(pdDx, pdDy));
      vec2 pdTilt = vec2(0.0);
      if (pdNear > 0.0) {
        // Drop MIP blur from 5.5 -> 3.5 to preserve macro tonal variation without smudge patches.
        vec3 pdCalm = pow(textureLod(map, vMapUv, 3.5).rgb, vec3(0.80, 0.82, 0.86)) * vec3(0.80, 0.765, 0.70);
        // Keep shaded Kotel Plaza & Mughrabi Ramp flagstones crisp (still masking dark trees/asphalt).
        float pdPaved = pdNear * smoothstep(0.10, 0.28, dot(pdCalm, vec3(0.333)));
        diffuseColor.rgb = mix(diffuseColor.rgb, pdCalm, pdPaved * 0.82);
        float row = floor(pdP.y / 0.62);
        vec2 cell = vec2(pdP.x / 1.05 + 0.37 * row, pdP.y / 0.62);
        vec2 inCell = fract(cell);
        vec2 gap = min(inCell, 1.0 - inCell) * vec2(1.05, 0.62);
        float tone = fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453);
        float micro = (tbNoise2(pdP * 7.5) - 0.5) * 0.10 + (tbNoise2(pdP * 23.0) - 0.5) * 0.06;
        float seamFade = 1.0 - smoothstep(0.18, 0.65, pdMetric);
        float seam = (1.0 - smoothstep(0.012, 0.032 + pdMetric, min(gap.x, gap.y))) * seamFade;
        diffuseColor.rgb *= 1.0 + pdPaved * ((tone - 0.5) * 0.16 + micro - seam * 0.28);
        vec2 outward = gap.x < gap.y
          ? vec2(inCell.x < 0.5 ? -1.0 : 1.0, 0.0)
          : vec2(0.0, inCell.y < 0.5 ? -1.0 : 1.0);
        float bevel = smoothstep(0.012, 0.028, min(gap.x, gap.y)) * (1.0 - smoothstep(0.032, 0.075, min(gap.x, gap.y)));
        pdTilt = outward * bevel * pdPaved * seamFade * 0.26;
      }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        if (pdTilt != vec2(0.0)) {
          vec3 pdTx = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          vec3 pdTz = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
          normal = normalize(normal + pdTx * pdTilt.x + pdTz * pdTilt.y);
        }`)
  }
  material.customProgramCacheKey = () => 'present-day-court'
  return material
}

/** Marble below, glazed tile above, and a strip for the drum along the top. */
function facadeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function tiles(x: number, y: number, w: number, h: number, cell: number, colors: readonly string[]) {
    for (let j = 0; j * cell < h; j++) {
      for (let i = 0; i * cell < w; i++) {
        const cx = x + (i + 0.5) * cell, cy = y + (j + 0.5) * cell
        ctx.fillStyle = colors[(i + j) % colors.length]!
        ctx.beginPath()
        ctx.moveTo(cx, cy - cell * 0.46)
        ctx.lineTo(cx + cell * 0.46, cy)
        ctx.lineTo(cx, cy + cell * 0.46)
        ctx.lineTo(cx - cell * 0.46, cy)
        ctx.fill()
      }
    }
  }
  function arched(x: number, y: number, w: number, h: number) {
    ctx.beginPath()
    ctx.moveTo(x - w / 2, y)
    ctx.lineTo(x - w / 2, y - h + w / 2)
    ctx.arc(x, y - h + w / 2, w / 2, Math.PI, 0)
    ctx.lineTo(x + w / 2, y)
    ctx.closePath()
  }
  function window(x: number, y: number, w: number, h: number) {
    arched(x, y, w + 22, h + 11)
    ctx.fillStyle = '#e9e2cb'
    ctx.fill()
    arched(x, y, w + 12, h + 6)
    ctx.fillStyle = '#1d7f93'
    ctx.fill()
    arched(x, y, w, h)
    ctx.fillStyle = '#0a1c3c'
    ctx.fill()
    ctx.save()
    ctx.clip()
    tiles(x - w / 2, y - h, w, h, 10, ['#2b5c8e', '#12305c'])
    ctx.restore()
  }
  // One side of the octagon, 20.6 m by 12 m, stands on row 1023.
  rect('#12397a', 0, 400, 1024, 624)
  tiles(0, 400, 1024, 344, 14, ['#1d57a6', '#0e2f6b', '#2c83ab', '#143f86'])
  rect('#0b2558', 0, 400, 1024, 58)
  tiles(0, 410, 1024, 38, 19, ['#e8e3cf', '#2f93a8'])
  rect('#d9c48a', 0, 456, 1024, 5)
  for (let i = 0; i < 7; i++) window(80 + i * 144, 722, 74, 224)
  rect('#e6dcc3', 0, 738, 1024, 14)
  // Book-matched grey and cream marble in tall panels.
  rect('#d8cfbc', 0, 752, 1024, 272)
  for (let i = 0; i < 14; i++) {
    const x = 8 + i * 72.6
    rect(i % 3 === 1 ? '#b9b3a6' : '#e7dfce', x, 766, 60, 214)
    ctx.strokeStyle = i % 3 === 1 ? '#8b887f' : '#c2b69e'
    for (let k = 0; k < 9; k++) {
      ctx.lineWidth = 0.6 + random() * 1.6
      ctx.beginPath()
      const y = 776 + k * 22
      ctx.moveTo(x, y + random() * 14)
      ctx.quadraticCurveTo(x + 30, y - 16 + random() * 26, x + 60, y + random() * 14)
      ctx.stroke()
    }
  }
  rect('#a89c85', 0, 988, 1024, 36)
  for (const x of [0, 1010]) rect('#e6dcc3', x, 400, 14, 624)
  // A quarter of the drum, in row 0 to 380.
  rect('#134488', 0, 0, 1024, 392)
  tiles(0, 0, 1024, 392, 16, ['#1a5fa9', '#0f3575', '#39a0ac', '#17498f'])
  rect('#0b2558', 0, 0, 1024, 70)
  tiles(0, 12, 1024, 46, 23, ['#e8e3cf', '#3fa5ad'])
  rect('#e0c477', 0, 70, 1024, 7)
  for (let i = 0; i < 4; i++) window(128 + i * 256, 356, 108, 244)
  rect('#e0c477', 0, 372, 1024, 20)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/**
 * Clear glass with a bright rim. The second pass draws only what the Temple
 * hides, and it fades as the eye sinks below the esplanade, so that a visitor in
 * the plaza does not see the dome through the Kotel.
 */
function glassMaterial(hidden: boolean) {
  const strength = { value: 1 }
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, fog: false,
    depthFunc: hidden ? THREE.GreaterDepth : THREE.LessEqualDepth,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uStrength = strength
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPdNormal;\nvarying vec3 vPdEye;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPdNormal = normalMatrix * normal;\nvPdEye = -mvPosition.xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uStrength;\nvarying vec3 vPdNormal;\nvarying vec3 vPdEye;')
      .replace('#include <opaque_fragment>', /* glsl */ `
        float pdFace = abs(dot(normalize(vPdNormal), normalize(vPdEye)));
        float pdRim = pow(max(1.0 - pdFace, 0.0), 2.4);
        outgoingLight = mix(outgoingLight * 1.25, outgoingLight * 2.4 + 0.1, pdRim);
        diffuseColor.a = uStrength * (0.2 + 0.75 * pdRim);
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'present-day-glass'
  // The WebGPU port of this material reads the same handle.
  material.userData.tsl = { kind: 'present-day-glass', uStrength: strength }
  return { material, strength }
}

/** 0.3 for an eye below the esplanade (the superimposition stays legible, quieter), 1 once it is well above. */
const overview = (camera: THREE.Camera) =>
  0.3 + 0.7 * THREE.MathUtils.smoothstep(camera.matrixWorld.elements[13]!, esplanade + 3, esplanade + 26)

/**
 * The visible glass fill. At eye level the flat interior faces read as yellow slabs cutting through the Ulam,
 * so the fill, in front of and behind the Temple walls, thins to 55% there while the rim and the outline (its own
 * material) stay crisp.
 */
const glassFill = (camera: THREE.Camera) =>
  0.55 + 0.45 * THREE.MathUtils.smoothstep(camera.matrixWorld.elements[13]!, esplanade + 3, esplanade + 26)

// ---------------------------------------------------------------------------
// The courts
// ---------------------------------------------------------------------------

const groundAt = (x: number, z: number) => terrainHeightAt(x + originX, z) + 1.1
/** The prayer court falls gently away from the wall. */
const prayerLevel = (x: number) => plaza - 2.4 * THREE.MathUtils.clamp((bend[0] - x) / 84, 0, 1)

class Court {
  private readonly position: number[] = []
  private readonly uv: number[] = []

  private push(x: number, y: number, z: number, du = 0, dv = 0) {
    this.position.push(x, y, z)
    this.uv.push((x / metresPerPixel + anchorU + du) / pixels, 1 - (z / metresPerPixel + anchorV + dv) / pixels)
  }

  polygon(points: readonly Point[], level: (x: number, z: number) => number) {
    const contour = points.map(([x, z]) => new THREE.Vector2(x, z))
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const corners = [contour[a!]!, contour[b!]!, contour[c!]!]
      const up = (corners[1]!.x - corners[0]!.x) * (corners[2]!.y - corners[0]!.y) - (corners[1]!.y - corners[0]!.y) * (corners[2]!.x - corners[0]!.x)
      if (up > 0) corners.reverse()
      for (const { x, y } of corners) this.push(x, level(x, y), y)
    }
  }

  /** A patch between four corners, NW, NE, SE, SW, that follows the hillside. */
  drape([a, b, c, d]: readonly [Point, Point, Point, Point], nx: number, nz: number) {
    const at = (i: number, j: number) => between(between(a, b, i / nx), between(d, c, i / nx), j / nz)
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const [p, q, r, s] = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]
        for (const [x, z] of [p, q, r, p, r, s]) this.push(x, groundAt(x, z), z)
      }
    }
  }

  /** A roof from the photograph. The heights are west, ridge and east. */
  roof(west: number, ridge: number, east: number, north: number, south: number, heights: Vec3, stored = false) {
    const [du, dv] = stored ? [-roofStore.u, -roofStore.v] : [0, 0]
    const [w, m, e, y0, y1, y2] = [photo(west, 0)[0], photo(ridge, 0)[0], photo(east, 0)[0], ...heights]
    const [n, s] = [photo(0, north)[1], photo(0, south)[1]]
    const quad = (x0: number, h0: number, x1: number, h1: number) => {
      for (const [x, y, z] of [[x0, h0, n], [x0, h0, s], [x1, h1, s], [x0, h0, n], [x1, h1, s], [x1, h1, n]] as const) this.push(x, y, z, du, dv)
    }
    if (ridge > west) quad(w, y0, m, y1)
    if (east > ridge) quad(m, y1, e, y2)
  }

  finish() {
    const shape = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    shape.computeVertexNormals()
    return indexExact(shape)
  }
}

// ---------------------------------------------------------------------------
// The buildings
// ---------------------------------------------------------------------------

function retainingWalls(stone: Masonry) {
  const top = esplanade + 1.5
  const westLowLen = distance(sw, bend)
  const wilsonPt = between(sw, bend, (1956 - 1428) / (1956 - 1440))
  const wilsonFromBend = distance(bend, wilsonPt)
  function wall(a: Point, b: Point, battlements: readonly [number, number], gaps: readonly (readonly [number, number])[] = []) {
    const length = distance(a, b)
    stone.orient().use(HERODIAN, 0xffffff).face(b, a, foundation, top)
    stone.orient(a[0], a[1], bearing(a, b))
    // The frame runs along the wall with the Mount on its +Z side.
    const sorted = [...gaps].sort((p, q) => p[0] - q[0])
    const emit = (u0: number, u1: number) => {
      const segLen = u1 - u0
      if (segLen <= 0.15) return
      const um = (u0 + u1) * 0.5
      stone.use(ASHLAR, LIMESTONE).box(um, esplanade - 0.3, 0.85, segLen, 1.8, 1.5)
      // Weathered warm limestone coping (avoids overly clean synthetic white stripe at skyline).
      stone.use(ASHLAR, 0xcabaa0).box(um, top, 0.7, segLen + 0.08, 0.28, 2)
    }
    let cursor = 0
    for (const [g0, g1] of sorted) {
      emit(cursor, Math.max(cursor, g0))
      cursor = Math.max(cursor, g1)
    }
    emit(cursor, length)
    for (let u = battlements[0] * length + 1; u < battlements[1] * length; u += 3.1) {
      if (sorted.some(([g0, g1]) => u + 0.8 > g0 && u - 0.8 < g1)) continue
      stone.use(ASHLAR, 0xd1c2a8).box(u, top + 0.28, 0.35, 1.6, 1, 0.7)
    }
  }
  wall(nw, ne, [0, 0])
  wall(ne, se, [0.02, 0.99])
  wall(se, sw, [0, 0.36])
  // Cut parapet openings for all 7 Western Wall esplanade gates (Mughrabi, Chain, Ablution, Cotton, Iron, Inspector, Ghawanima).
  wall(sw, bend, [0, 0], [
    [82.0 - 2.4, 82.0 + 2.4], // Mughrabi Gate
    [westLowLen - 4.5, westLowLen], // Chain Gate south wing
  ])
  wall(bend, nw, [0, 0], [
    [0, wilsonFromBend + 7.5], // Chain Gate
    [wilsonFromBend + 48.0 - 2.4, wilsonFromBend + 48.0 + 2.4], // Ablution Gate (Bab al-Mathara)
    [wilsonFromBend + 86.0 - 2.8, wilsonFromBend + 86.0 + 2.8], // Cotton Merchants' Gate
    [wilsonFromBend + 138.0 - 2.4, wilsonFromBend + 138.0 + 2.4], // Iron Gate
    [wilsonFromBend + 196.0 - 2.4, wilsonFromBend + 196.0 + 2.4], // Inspector's Gate
    [wilsonFromBend + 258.0 - 2.4, wilsonFromBend + 258.0 + 2.4], // Ghawanima Gate
  ])
  stone.orient()
}

/** Exposed plaster beds in the excavation terraces. Sample the full footprint
 * above the draped aerial and extend the outer limestone down into the slope. */
function excavatedBath(stone: Masonry, [x, z]: Point, yaw: number) {
  let bed = -Infinity, footing = Infinity
  for (const u of [-3, 0, 3]) for (const d of [-4, 0, 4]) {
    const y = groundAt(x + u * Math.cos(yaw) + d * Math.sin(yaw), z - u * Math.sin(yaw) + d * Math.cos(yaw))
    bed = Math.max(bed, y + 0.22)
    footing = Math.min(footing, y - 2)
  }
  stone.orient(x, z, yaw).use(ASHLAR, LIMESTONE).box(0, footing, 0, 6, bed - footing, 8)
  for (const side of [-1, 1]) {
    stone.box(side * 2.5, bed, 0, 1, 1.65, 8).box(0, bed, side * 3.5, 4, 1.65, 1)
  }
  stone.use(DRESSED, 0xafa998).box(0, bed, 0, 4, 0.08, 6)
  for (let i = 0; i < 7; i++) {
    const h = 1.45 - i * 0.2, d = 2.75 - i * 0.5
    stone.box(0, bed + 0.08, d, 4, h, 0.5).box(0, bed + 0.08 + h, d, 0.19, 0.16, 0.49)
  }
}

/** Davidson Park. Local x runs north and negative z runs west.
 * All pieces, including the 70 CE fall, share the retaining-wall batch. */
function davidsonPark(stone: Masonry, x: number, z: number, yaw: number) {
  const point = (u: number, d: number): Point =>
    [x + u * Math.cos(yaw) - d * Math.sin(yaw), z - u * Math.sin(yaw) - d * Math.cos(yaw)]
  const grade = (u: number) => -30.4 + Math.sign(u) * Math.max(0, Math.floor((Math.abs(u) - 7) / 2)) * 0.28
  stone.orient(x, z, yaw)
  for (let u = -19; u < 39; u++) {
    const y = grade(u)
    stone.use(ASHLAR, 0xb4a081).box(u + 0.5, y - 9, -7.55, 1, 8.73, 15.1)
    for (let j = 0; j < 6; j++) {
      const dent = Math.abs(u) < 6 && j > 0 && j < 5 ? 0.09 * (1 + Math.sin(13 * u + j)) : 0
      stone.use(DRESSED, (u + j) % 3 ? 0xd2c4aa : 0xc0b295)
        .box(u + 0.5, y - 0.27, -3.8 - j * 1.5, 0.976, 0.27 - dent, 1.48)
    }
    for (const d of [1.525, 13.575]) {
      stone.use(ASHLAR, LIMESTONE).box(u + 0.5, y - 0.27, -d, 1, 0.46, 3.05)
      stone.use(DRESSED, PALE).box(u + 0.5, y + 0.19, d < 2 ? -2.9 : -12.2, 0.98, 0.13, 0.3)
    }
  }
  const base = grade(0) + 0.19
  stone.use(ASHLAR, LIMESTONE).box(0, base - 10, -19.1, 15.2, 10, 8)
    .box(0, base, -22.5, 15.2, 2.8, 1.2)
  for (let i = -2; i <= 2; i++) {
    stone.box(i * 3.55, base, -18.5, 1, 2.1 + (i % 2) * 0.35, 6.8)
  }
  // Irregular courses of fallen ashlars and tapered arch stones, settled
  // into the broken paving. Upper stones straddle the lower course.
  for (let i = -4; i <= 4; i++) {
    const rows = 4 - Math.floor(Math.abs(i) * 0.75)
    for (let j = 0; j < rows; j++) {
      const seed = i * 17 + j * 31
      const h = 1.23 + 0.21 * Math.cos(seed)
      const block = new THREE.BoxGeometry(2.1 + 0.36 * Math.sin(seed), h, 1.65)
      const vertices = block.getAttribute('position')
      if (j % 2 === 0) for (let k = 0; k < vertices.count; k++) {
        if (vertices.getY(k) < 0) vertices.setX(k, vertices.getX(k) * 0.76)
      }
      stone.use(ASHLAR, j % 2 ? 0xb79c78 : 0xcab493)
        .add(block.rotateX(0.32 * Math.cos(seed)).rotateZ(0.37 * Math.sin(seed)),
          i * 2 + 0.28 * Math.cos(seed), grade(i * 2) + h / 2 - 0.19, -5 - j * 1.68 + 0.35 * Math.sin(seed), seed)
    }
    if (rows >= 3) stone.use(ASHLAR, 0xe0c9a4).add(new THREE.BoxGeometry(2.55, 1.34, 1.7)
      .rotateZ(0.26 * Math.cos(i)), i * 2, base + 1.15, -6.8 + Math.sin(i), i * 0.91)
  }
  for (const u of [-13, 14, 23]) excavatedBath(stone, point(u, 20), yaw)
}

/**
 * Exposed 2025 IAA & Western Wall Heritage Foundation 70 CE destruction-sealed mikveh cutaway
 * in the Western Wall Plaza at world [-197, 158] m (footprint strictly inside [-202, -192] × [154, 162]).
 * Shares the batched stone material (zero extra materials/textures, TB_NO_POINT_LIGHTS, FrontSide).
 */
function westernWallPlazaMikveh(stone: Masonry) {
  const cx = -197 - originX
  const cz = 158
  let maxGround = -Infinity
  let minGround = Infinity
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -2; iz <= 2; iz++) {
      const lx = cx + ix * 1.8
      const lz = cz + iz * 1.6
      const py = prayerLevel(lx)
      const ty = terrainHeightAt(lx + originX, lz)
      maxGround = Math.max(maxGround, py, ty)
      minGround = Math.min(minGround, py, ty)
    }
  }
  const bed = maxGround + 0.22
  const footing = minGround - 2.2
  const depth = 1.85
  const rim = bed + depth
  const innerW = 1.35
  const innerL = 3.05
  const halfW = innerW * 0.5
  const halfL = innerL * 0.5
  const totalH = rim - footing

  stone.orient(cx, cz, 0)

  // Outer dressed limestone cutaway baulk & deep foundation skirt framing the 1.35 × 3.05 m immersion bath.
  // Inner west/north shelves are wider to support the 70 CE black ash stratigraphic horizon & chalk vessels.
  stone.use(ASHLAR, 0xd6c4a4)
    .box(-1.4125, footing, -0.15, 1.475, totalH, 5.0) // West baulk (-2.15..-0.675, -2.65..2.35)
    .box(0.4375, footing, -2.0875, 2.225, totalH, 1.125) // North baulk (-0.675..1.55, -2.65..-1.525)
    .box(1.1125, footing, 0.4125, 0.875, totalH, 3.875) // East viewing wall (0.675..1.55, -1.525..2.35)
    .box(0.0, footing, 1.9375, innerW, totalH, 0.825) // South entry wall (-0.675..0.675, 1.525..2.35)

  // Solid base slab beneath the bath floor so zero gaps appear on any side.
  stone.use(ASHLAR, 0xcab795).box(0, footing, 0, innerW + 0.1, bed - footing, innerL + 0.1)

  // Hydraulic grey-beige mikveh plaster lining the floor and lower vertical walls.
  const plaster = 0xa8a190
  const plasterWall = 0x9c9586
  stone.use(DRESSED, plaster).box(0, bed, 0, innerW, 0.08, innerL)
  stone.use(DRESSED, plasterWall)
    .box(-halfW + 0.03, bed + 0.08, 0, 0.06, depth - 0.08, innerL)
    .box(halfW - 0.03, bed + 0.08, 0, 0.06, depth - 0.08, innerL)
    .box(0, bed + 0.08, -halfL + 0.03, innerW - 0.12, depth - 0.08, 0.06)
    .box(0, bed + 0.08, halfL - 0.03, innerW - 0.12, depth - 0.08, 0.06)

  // Four rock-cut plastered steps descending northward (+Z → -Z) from the south lip into the 1.85 m basin.
  const stepCount = 4
  const stepD = 0.34
  const stepRise = depth / (stepCount + 1)
  for (let i = 0; i < stepCount; i++) {
    const zCenter = halfL - (i + 0.5) * stepD
    const stepH = (stepCount - i) * stepRise
    stone.use(DRESSED, plaster).box(0, bed + 0.08, zCenter, innerW - 0.12, stepH - 0.08, stepD)
    stone.use(DRESSED, 0xc4bcae).box(0, bed + stepH - 0.05, zCenter - stepD * 0.5 + 0.05, innerW - 0.12, 0.05, 0.1)
  }

  // Dressed east viewing steps descending from the cutaway rim back to the plaza floor.
  for (let i = 0; i < 4; i++) {
    const stepTop = rim - (i + 1) * stepRise
    const xCenter = 1.55 + (i + 0.5) * 0.42
    stone.use(ASHLAR, 0xcfbda0).box(xCenter, footing, 0.25, 0.44, stepTop - footing, 2.6)
    stone.use(DRESSED, PALE).box(xCenter, stepTop - 0.06, 0.25, 0.44, 0.07, 2.6)
  }

  // Low protective IAA plaza border curb & corner bollards strictly inside [-4.4, 4.4] × [-3.5, 3.5].
  const curbH = 0.24
  const curbTop = maxGround + 0.16
  stone.use(ASHLAR, 0xcfc2ab)
    .box(0, footing, -3.45, 8.8, curbTop + curbH - footing, 0.28)
    .box(0, footing, 3.45, 8.8, curbTop + curbH - footing, 0.28)
    .box(-4.26, footing, 0, 0.28, curbTop + curbH - footing, 6.62)
    .box(4.26, footing, 0, 0.28, curbTop + curbH - footing, 6.62)
  for (const bx of [-4.26, 4.26]) for (const bz of [-3.45, 3.45]) {
    stone.use(DRESSED, PALE).box(bx, curbTop, bz, 0.36, 0.72, 0.36)
  }

  // 70 CE Black Charcoal & Ash Destruction Horizon Rim (0.22 m thick) capping the west & north cut baulk.
  const ash = 0x1f1c19
  const ashThick = 0.22
  stone.use(DRESSED, ash)
    .box(-1.43, rim, -0.165, 1.42, ashThick, 4.97) // West arm (-2.14..-0.72, -2.65..2.32)
    .box(0.40, rim, -2.115, 2.24, ashThick, 1.07) // North arm (-0.72..1.52, -2.65..-1.58)
  // Subtle irregular soot/charcoal overhang clods along the exposed inner cut face facing the mikveh bath.
  for (let k = 0; k < 5; k++) {
    const zOff = -1.35 + k * 0.72
    stone.box(-0.71, rim - 0.02, zOff, 0.10, 0.12 + (k % 2) * 0.05, 0.32)
  }
  for (let k = 0; k < 3; k++) {
    const xOff = -0.35 + k * 0.45
    stone.box(xOff, rim - 0.02, -1.56, 0.26, 0.11 + (k % 2) * 0.05, 0.10)
  }
  // Thin weathered crushed-limestone cap set slightly back so the black 70 CE ash band reads cleanly.
  stone.use(ASHLAR, 0xc7b89c)
    .box(-1.76, rim + ashThick, -0.165, 0.76, 0.14, 4.92)
    .box(0.40, rim + ashThick, -2.35, 2.20, 0.14, 0.56)

  // Three lathe-turned pale white-chalk ritual vessels (Klei Even) nestled beside the 70 CE ash layer.
  const chalk = 0xf2ede3
  const vesselY = rim + ashThick
  const latheVessel = (profile: readonly (readonly [r: number, y: number])[], segs: number, x: number, y: number, z: number) => {
    const pts = profile.map(([r, h]) => new THREE.Vector2(r, h))
    stone.use(DRESSED, chalk).add(new THREE.LatheGeometry(pts, segs), x, y, z)
  }
  // 1. Tall kallal jar on the NW corner shelf beside the black ash baulk.
  latheVessel([
    [0.02, 0.0], [0.09, 0.0], [0.10, 0.05], [0.16, 0.18], [0.155, 0.30],
    [0.105, 0.39], [0.09, 0.43], [0.12, 0.47], [0.105, 0.48], [0.075, 0.42], [0.02, 0.34],
  ], 14, -1.16, vesselY, -1.94)
  // 2. Flared kli even measuring cup with carved lug handle on the west ash shelf.
  latheVessel([
    [0.018, 0.0], [0.072, 0.0], [0.085, 0.09], [0.102, 0.21], [0.108, 0.24],
    [0.092, 0.24], [0.078, 0.11], [0.018, 0.03],
  ], 12, -1.08, vesselY, -0.35)
  stone.use(DRESSED, chalk).box(-1.08, vesselY + 0.08, -0.23, 0.045, 0.11, 0.055)
  // 3. Carved chalk bowl / vessel base nestled along the north ash rim.
  latheVessel([
    [0.02, 0.0], [0.085, 0.0], [0.135, 0.07], [0.148, 0.17], [0.142, 0.19],
    [0.122, 0.185], [0.105, 0.08], [0.02, 0.025],
  ], 12, 0.42, vesselY, -1.92)

  stone.orient()
}

function westernWall(stone: Masonry) {
  const yaw = bearing(sw, bend)
  const yawUp = bearing(bend, nw)
  const westLowLen = distance(sw, bend)
  const westUpLen = distance(bend, nw)
  const along = (v: number): Point => between(sw, bend, (1956 - v) / (1956 - 1440))
  const alongLowM = (m: number): Point => between(sw, bend, m / westLowLen)
  const alongUpM = (m: number): Point => between(bend, nw, m / westUpLen)
  // Here +X runs north along the wall and +Z runs into the Mount, so the plaza/west is at -Z.
  // Wilson's Arch springs from the wall at the northern end of the prayer court.
  const [wx, wz] = along(1428)
  stone.orient(wx, wz, yaw).use(ASHLAR, LIMESTONE)
  // It has its surveyed measures. The west pier carries the far side, and a cornice widens the top for the bridge.
  const wilsonR = WILSON_ARCH.span / 2
  const vaultTop = LEVEL.wilsonCrown + 1.2
  const bridgeDeck = esplanade - 0.7
  // The pier is 0.02 narrower than the vault on each side, so their faces do not share a plane.
  stone.box(0, plaza - 14, -WILSON_ARCH.span - 1.85, WILSON_ARCH.width - 0.04, vaultTop - (plaza - 14), 3.7)
  stone.use(DRESSED, PALE).arch(0, LEVEL.wilsonCrown - wilsonR, -wilsonR, wilsonR, WILSON_ARCH.width, Math.PI / 2, wilsonR + 1.2, 12)
  stone.box(0, vaultTop, -8, WILSON_ARCH.width + 0.6, 0.2, 17.2).box(0, vaultTop + 0.2, -8, 14.6, bridgeDeck - vaultTop - 0.2, 17.6)
  stone.box(0.3, plaza - 12, -7, 12.2, 13.5, 14).box(0, plaza - 12, -7, 13.4, 12.75, 14)
  // Soften northern tunnel mouth interior so it reads as shaded vaulted masonry depth instead of pure #000.
  stone.use(ASHLAR, 0x4e4439).box(6.1, plaza, -wilsonR, 0.4, LEVEL.wilsonCrown + 0.1 - plaza, WILSON_ARCH.span + 0.1)
  stone.use(DRESSED, 0x3b332b).box(5.8, plaza + 0.3, -wilsonR, 0.25, 7.6, 11.4)
  // Chain Gate (Shaar HaShalsheles) monumental stone gatehouse rising above Wilson's Arch bridgehead.
  stone.use(ASHLAR, LIMESTONE)
  for (const side of [-5.8, 5.8]) {
    stone.box(side, bridgeDeck, -2.1, 2.0, esplanade + 4.8 - bridgeDeck, 4.4)
    // Wing return cheeks anchoring the gatehouse flanks cleanly onto the bridgehead deck.
    stone.box(side * 1.15, bridgeDeck, -3.9, 1.4, esplanade + 0.9 - bridgeDeck, 2.8)
  }
  stone.use(DRESSED, PALE).arch(0, esplanade - 0.3, -2.1, 4.8, 4.4, 0, 5.1, 10)
  stone.box(0, esplanade + 4.8, -2.1, 14.2, 0.45, 4.9)
  // Helper: recessed stone portal reveal + twin cedar/iron doors with strap hinges & bronze studs (or blocked Herodian infill).
  // Local frame: +X north along wall, -Z outward toward plaza, +Z inward into Mount. Zero extra draw calls.
  const recessedDoor = (
    base: number,
    halfW: number,
    height: number,
    recessZ: number,
    leaves = 2,
    arched = true,
    blocked = false,
    bothSides = false,
  ) => {
    const revealD = bothSides ? 1.85 : 0.72;
    const zBack = recessZ + 0.42;
    const springH = arched ? Math.max(0.8, height - halfW) : height;
    // Recessed inner stone reveal jambs + stone threshold sill.
    stone.use(DRESSED, 0xb8a686);
    for (const side of [-1, 1]) {
      stone.box(side * (halfW - 0.14), base, bothSides ? zBack - 0.04 : recessZ + revealD * 0.25, 0.28, springH + 0.1, revealD);
    }
    stone.use(DRESSED, 0xcebca0).box(0, base - 0.08, bothSides ? zBack - 0.04 : recessZ + 0.08, halfW * 2 + 0.3, 0.22, bothSides ? revealD + 0.12 : 0.85);
    if (blocked) {
      // Stepped coursed Herodian blocking masonry (no flat void).
      const courses = Math.max(3, Math.round(height / 1.18));
      const ch = height / courses;
      for (let r = 0; r < courses; r++) {
        const y0 = base + 0.14 + r * ch;
        const cols = r % 2 === 0 ? 3 : 2;
        const bw = (halfW * 2 - 0.56) / cols;
        for (let c = 0; c < cols; c++) {
          const bx = -halfW + 0.28 + (c + 0.5) * bw;
          stone.use(ASHLAR, (r + c) % 2 ? 0xa99677 : 0xbca887)
            .box(bx, y0, zBack - 0.12 - ((r + c) % 3) * 0.025, bw - 0.04, ch - 0.05, 0.28);
        }
      }
      stone.use(DRESSED, 0x4b4032).box(0, base + height - 0.16, zBack - 0.16, halfW * 2 - 0.48, 0.14, 0.22);
      return;
    }
    // Recessed warm-shadowed limestone tympanum backing the arched head (omitted on two-sided gates so +Z plaza side sees the full arch & fanlight).
    if (arched && !bothSides) {
      stone.use(DRESSED, 0x6c5e4c).panel(0, base + 0.1, zBack + 0.14, halfW * 2 - 0.32, height - 0.1, Math.PI);
    }
    const leafSpan = halfW * 2 - 0.58;
    const leafH = arched ? springH + Math.min(0.45, halfW * 0.18) : height - 0.2;
    const leafW = leafSpan / leaves;
    const leafZ = zBack - 0.04;
    const leafThick = bothSides ? 0.22 : 0.14;
    const faceSigns = bothSides ? ([-1, 1] as const) : ([-1] as const);
    // Weathered cedar door leaves.
    for (let i = 0; i < leaves; i++) {
      const lx = -leafSpan * 0.5 + (i + 0.5) * leafW;
      stone.use(DRESSED, i % 2 === 0 ? 0x4a3626 : 0x433022).box(lx, base + 0.14, leafZ, leafW - 0.06, leafH, leafThick);
      for (const fz of faceSigns) {
        const faceZ = leafZ + fz * (leafThick * 0.5 + 0.006);
        // Recessed vertical center/plank seams.
        stone.use(DRESSED, 0x2a1f16).box(lx, base + 0.14, faceZ, 0.04, leafH, 0.02);
        // Three iron strap hinges / lock rails per leaf + bronze dome studs.
        for (const f of [0.16, 0.5, 0.84]) {
          const sy = base + 0.14 + leafH * f;
          stone.use(DRESSED, 0x2f2a26).box(lx, sy - 0.08, faceZ + fz * 0.012, leafW - 0.08, 0.16, 0.035);
          for (const sf of [-0.34, 0, 0.34]) {
            stone.use(DRESSED, 0x8c6d3f).box(lx + sf * leafW, sy - 0.035, faceZ + fz * 0.035, 0.07, 0.07, 0.035);
          }
        }
      }
    }
    // Center meeting stile shadow seam for double leaves.
    if (leaves >= 2) {
      stone.use(DRESSED, 0x211912).box(0, base + 0.14, leafZ, 0.08, leafH, leafThick + 0.06);
    }
    // Upper transom lintel beam + vertical/horizontal fanlight grille under the arch.
    if (arched) {
      const transY = base + 0.14 + leafH;
      const archCrownY = base + height - 0.18;
      const tympH = Math.max(0.2, archCrownY - transY);
      stone.use(DRESSED, 0x3b2c1e).box(0, transY, leafZ, leafSpan + 0.12, 0.24, leafThick + 0.08);
      // Vertical iron/timber fanlight bars clipped neatly beneath the semicircular arch profile.
      const barCount = Math.max(5, Math.round(leafSpan / 0.85));
      for (let b = 1; b < barCount; b++) {
        const bx = -leafSpan * 0.5 + (b / barCount) * leafSpan;
        const frac = Math.min(0.98, Math.abs(bx) / (halfW - 0.2));
        const maxBarH = Math.sqrt(Math.max(0, 1 - frac * frac)) * tympH - 0.06;
        if (maxBarH > 0.25) {
          stone.use(DRESSED, 0x2c2621).box(bx, transY + 0.22, leafZ, 0.09, maxBarH, 0.08);
        }
      }
      // Mid-tympanum horizontal transom tie rail.
      if (tympH > 1.2) {
        const railY = transY + tympH * 0.48;
        const railHalf = Math.sqrt(Math.max(0, 1 - 0.48 * 0.48)) * (halfW - 0.24);
        stone.use(DRESSED, 0x3b2c1e).box(0, railY, leafZ, railHalf * 2, 0.16, 0.12);
      }
      // Subtle recessed pale inner arch reveal molding on west (-Z) and, for two-sided gates, east (+Z) too.
      stone.use(DRESSED, 0xb8a686).arch(0, base + springH, zBack - 0.26, halfW - 0.22, 0.34, 0, height - springH - 0.12, 10);
      if (bothSides) {
        stone.use(DRESSED, 0xb8a686).arch(0, base + springH, zBack + 0.26, halfW - 0.22, 0.34, 0, height - springH - 0.12, 10);
      }
    }
  };

  // Deep recessed warm-stone gate passage & bronze-studded twin cedar/iron doors inside Chain Gate (visible from BOTH sides).
  recessedDoor(esplanade - 0.1, 4.4, 4.85, -1.05, 2, true, false, true);
  // Grounded Chain Gate bridge deck spanning from the door threshold across Wilson's Arch
  // plus a western Street of the Chain stepped viaduct descending to meet the Old City hillside (groundAt).
  {
    const sinW = Math.sin(yaw), cosW = Math.cos(yaw);
    const wilsonG = (lz: number) => groundAt(wx + lz * sinW, wz + lz * cosW);
    const bridgeHW = 5.4;
    // Masonry bridge box grounding Chain Gate's threshold down onto the Wilson's Arch vault deck (-16.5..-0.5).
    stone.use(ASHLAR, LIMESTONE).box(0, bridgeDeck, -8.5, bridgeHW * 2 + 1.0, esplanade - bridgeDeck, 16.0);
    stone.use(DRESSED, PALE).box(0, esplanade - 0.1, -8.5, bridgeHW * 2, 0.14, 16.0);
    for (const s of [-1, 1] as const) {
      stone.use(ASHLAR, 0xcab99c).box(s * (bridgeHW + 0.35), esplanade, -9.8, 0.7, 1.1, 13.4);
      stone.use(DRESSED, PALE).box(s * (bridgeHW + 0.35), esplanade + 1.1, -9.8, 0.84, 0.16, 13.5);
    }
    const chStartZ = -16.5;
    const chEndZ = -56.5;
    const chEndY = wilsonG(chEndZ) + 0.15;
    const chDrop = esplanade - chEndY;
    const chCauseway = chDrop < 1.2;
    const chSteps = chCauseway ? 8 : Math.max(8, Math.min(24, Math.round(Math.abs(chDrop) * 1.8)));
    const chStepD = (chStartZ - chEndZ) / chSteps;
    const chLandings = chCauseway
      ? new Set<number>()
      : chSteps >= 16
        ? new Set([Math.floor(chSteps / 3), Math.floor((chSteps * 2) / 3)])
        : chSteps >= 10
          ? new Set([Math.floor(chSteps / 2)])
          : new Set<number>();
    const chEffTotal = Math.max(1, chSteps - chLandings.size);
    const chPiers = new Set([0, Math.round(chSteps * 0.25), Math.round(chSteps * 0.5), Math.round(chSteps * 0.75)]);
    let chEffIdx = 0;
    for (let i = 0; i < chSteps; i++) {
      const zEast = chStartZ - i * chStepD;
      const zWest = chStartZ - (i + 1) * chStepD;
      const zMid = (zEast + zWest) * 0.5;
      const localG = Math.max(wilsonG(zEast), wilsonG(zMid), wilsonG(zWest));
      const baseSy = chCauseway
        ? esplanade - (i / Math.max(1, chSteps - 1)) * Math.max(0, chDrop)
        : esplanade - (chEffIdx / chEffTotal) * chDrop;
      if (!chLandings.has(i)) chEffIdx++;
      const sy = Math.max(baseSy, localG + 0.15);
      const isPier = chPiers.has(i);
      const soffit = isPier || sy - 1.85 <= localG + 1.5 ? localG - 3.5 : sy - 1.75;
      const bodyH = Math.max(0.25, sy - 0.06 - soffit);
      stone.use(ASHLAR, LIMESTONE).box(0, soffit, zMid, bridgeHW * 2, bodyH, chStepD + 0.06);
      stone.use(DRESSED, PALE).box(0, soffit + bodyH, zMid, bridgeHW * 2 - 0.06, 0.1, chStepD + 0.06);
      for (const s of [-1, 1] as const) {
        const px = s * (bridgeHW + 0.35);
        const cheekH = Math.max(0.3, sy + 1.1 - soffit);
        stone.use(ASHLAR, 0xcab99c).box(px, soffit, zMid, 0.7, cheekH, chStepD + 0.06);
        stone.use(DRESSED, PALE).box(px, soffit + cheekH, zMid, 0.84, 0.15, chStepD + 0.08);
      }
    }
    const chApronG = Math.max(wilsonG(chEndZ), wilsonG(chEndZ - 1.8), wilsonG(chEndZ - 3.6));
    const chApronY = Math.max(chApronG + 0.15, Math.min(chEndY, chApronG + 0.25));
    const chApronH = Math.max(0.3, chApronY - 0.05 - (chApronG - 3.0));
    stone.use(ASHLAR, LIMESTONE).box(0, chApronG - 3.0, chEndZ - 1.8, bridgeHW * 2 + 1.4, chApronH, 3.7);
    stone.use(DRESSED, PALE).box(0, chApronG - 3.0 + chApronH, chEndZ - 1.8, bridgeHW * 2 + 1.0, 0.1, 3.6);
  }
  // A low arcade closes the court on the north (recessed reveals, doors & fanlights facing plaza +Z).
  stone.orient(...photo(304, 1451), bearing(photo(304, 1451), photo(607, 1451))).use(ASHLAR, LIMESTONE)
  for (let i = 0; i < 7; i++) {
    const u = 5.5 + i * 9
    stone.use(ASHLAR, LIMESTONE).box(u - 4.5, plaza - 9, -1.2, 1.6, 15, 2.4).arch(u, plaza + 1.4, -1.2, 3.7, 2.4, 0, 4.6)
    // Pale dressed inner soffit/voussoir depth ring + jamb reveals + raised threshold sill.
    stone.use(DRESSED, 0xcab99c).arch(u, plaza + 1.4, -1.95, 3.62, 0.72, 0, 4.28, 10)
    for (const s of [-1, 1]) {
      stone.use(DRESSED, 0xb6a484).box(u + s * 3.55, plaza - 0.15, -1.85, 0.34, 1.65, 1.25)
    }
    stone.use(DRESSED, 0xd4c4a8).box(u, plaza - 0.2, -1.7, 7.2, 0.32, 1.55)
    // Recessed weathered cedar twin service doors with iron strap hinges facing the plaza (+Z).
    const doorZ = -2.42
    const doorH = 2.65
    for (const s of [-1, 1]) {
      const lx = u + s * 1.62
      stone.use(DRESSED, s < 0 ? 0x523c2a : 0x493525).box(lx, plaza + 0.12, doorZ, 3.16, doorH, 0.16)
      stone.use(DRESSED, 0x2f251d).box(lx, plaza + 0.12, doorZ + 0.085, 0.05, doorH, 0.02)
      for (const f of [0.22, 0.56, 0.85]) {
        const sy = plaza + 0.12 + doorH * f
        stone.use(DRESSED, 0x352e28).box(lx, sy - 0.07, doorZ + 0.095, 3.04, 0.14, 0.035)
        for (const sf of [-0.34, 0, 0.34]) {
          stone.use(DRESSED, 0x947544).box(lx + sf * 3.0, sy - 0.035, doorZ + 0.115, 0.07, 0.07, 0.035)
        }
      }
    }
    stone.use(DRESSED, 0x241c15).box(u, plaza + 0.12, doorZ + 0.085, 0.1, doorH, 0.04)
    // Timber transom lintel + arched fanlight grille bars over the recessed door.
    const transY = plaza + 0.12 + doorH
    stone.use(DRESSED, 0x433223).box(u, transY, doorZ + 0.04, 6.8, 0.24, 0.24)
    for (let b = -3; b <= 3; b++) {
      const bx = u + b * 0.85
      const frac = Math.min(0.96, Math.abs(b * 0.85) / 3.5)
      const maxH = Math.sqrt(Math.max(0, 1 - frac * frac)) * 2.15
      if (maxH > 0.25) {
        stone.use(DRESSED, 0x342c26).box(bx, transY + 0.22, doorZ + 0.08, 0.09, maxH, 0.08)
      }
    }
    // Recessed carved stone tympanum backing each arch (warm limestone shade, never pitch black).
    stone.use(DRESSED, 0x7b6b57).panel(u, plaza + 0.12, -2.62, 7.1, 4.95, 0)
  }
  stone.use(ASHLAR, LIMESTONE).box(64, plaza - 9, -1.2, 2.5, 15, 2.4)
  // Continuous recessed warm-masonry gallery wall behind the arcade + stepped Old City retaining parapet skirt
  // masking the low-res eye-level aerial terrain band behind the arcade.
  stone.use(ASHLAR, 0x8f7f68).box(33, plaza - 5, -3.1, 66, 11.2, 0.5)
  stone.use(ASHLAR, 0xc3b293).box(33, plaza + 5.8, -5.0, 82, 4.0, 1.8)
  stone.use(DRESSED, PALE).box(33, plaza + 9.8, -5.0, 82.6, 0.42, 2.2)
  for (let p = 0; p < 8; p++) {
    stone.use(ASHLAR, 0xb8a686).box(1 + p * 9, plaza + 5.8, -4.0, 1.15, 4.0, 0.45)
  }
  stone.use(DRESSED, PALE).box(32.5, plaza + 6, -1.3, 66, 0.4, 3.2)
  // Barclay's Gate (82 m N of SW corner, southern Kotel Plaza): blocked Herodian portal & 7.2 × 2.1 m lintel.
  const [bx, bz] = alongLowM(82.0)
  stone.orient(bx, bz, yaw)
  recessedDoor(LEVEL.barclaySill, 2.53, WESTERN_GATE_OPENING.barclay, -0.52, 2, false, true)
  stone.use(ASHLAR, LIMESTONE)
  // The sill stands a little above the floor of the plaza, on a plain plinth.
  stone.box(0, plaza - 1, -0.5, 7.2, LEVEL.barclaySill - 0.08 - (plaza - 1), 1)
  for (const side of [-2.95, 2.95]) stone.box(side, LEVEL.barclaySill - 0.1, -0.28, 0.84, WESTERN_GATE_OPENING.barclay + 0.1, 0.56)
  stone.use(DRESSED, 0xdccba6).box(0, LEVEL.barclayLintel, -0.38, 7.2, 2.1, 0.76)
  stone.use(DRESSED, PALE).box(0, LEVEL.barclayLintel + 2.1, -0.44, 7.5, 0.28, 0.88)
  // Mughrabi Gate (Shaar HaRambam) portal directly above Barclay's Gate + elevated ramp to the SW plaza.
  stone.use(ASHLAR, LIMESTONE)
  for (const side of [-3.1, 3.1]) stone.box(side, esplanade, 0.2, 1.4, 5.3, 2.8)
  stone.use(DRESSED, PALE).arch(0, esplanade + 2.2, 0.2, 2.4, 2.8, 0, 3.1, 10)
  stone.box(0, esplanade + 5.3, 0.2, 7.9, 0.36, 3.1)
  recessedDoor(esplanade, 2.35, 4.3, -0.22, 2, true, false, true)
  // Continuous sloped timber Mughrabi Ramp descending cleanly from the gate portal to a grounded plaza landing.
  const rampStartZ = -0.5
  const rampRun = 23.0
  const rampEndZ = rampStartZ - rampRun
  const rampEndY = plaza + 3.2
  const rampDrop = esplanade - rampEndY
  const rampSlopeLen = Math.hypot(rampRun, rampDrop)
  const rampPitch = -Math.atan2(rampDrop, rampRun)
  const rampMidZ = (rampStartZ + rampEndZ) / 2
  const rampMidY = (esplanade + rampEndY) / 2
  const deckYAt = (z: number) => esplanade - ((rampStartZ - z) / rampRun) * rampDrop
  // Solid continuous sloped timber deck + deep side stringers.
  stone.use(DRESSED, 0x9a7d56)
    .add(new THREE.BoxGeometry(2.5, 0.42, rampSlopeLen + 0.3).rotateX(rampPitch), 0, rampMidY - 0.21, rampMidZ)
  // Continuous sloped enclosed timber side parapets & weathered handrails seated flush on the deck.
  for (const edge of [-1.17, 1.17]) {
    stone.use(DRESSED, 0x765b3a)
      .add(new THREE.BoxGeometry(0.16, 1.15, rampSlopeLen + 0.25).rotateX(rampPitch), edge, rampMidY + 0.56, rampMidZ)
    stone.use(DRESSED, 0x8d6e46)
      .add(new THREE.BoxGeometry(0.24, 0.14, rampSlopeLen + 0.3).rotateX(rampPitch), edge, rampMidY + 1.18, rampMidZ)
  }
  // Five grounded trestle support bents extending cleanly from below the plaza grade up into the sloped deck.
  for (let i = 1; i <= 5; i++) {
    const t = i / 5.4
    const bz = rampStartZ - t * rampRun
    const topY = deckYAt(bz) - 0.24
    const colH = topY - (plaza - 1.0)
    stone.use(ASHLAR, 0x7e6d56)
    for (const px of [-0.9, 0.9]) stone.box(px, plaza - 1.0, bz, 0.42, colH, 0.48)
    // Transverse cap beam, mid-height tie beam, and X-diagonal timber cross-braces stiffening each bent.
    stone.use(DRESSED, 0x6c5336).box(0, topY - 0.36, bz, 2.3, 0.34, 0.52)
    if (colH > 4.5) {
      const midY = plaza + colH * 0.42 - 1.0
      stone.box(0, midY, bz, 2.1, 0.24, 0.34)
      const braceSpanY = topY - 0.52 - (midY + 0.12)
      if (braceSpanY > 1.2) {
        const braceLen = Math.hypot(1.8, braceSpanY)
        const braceAng = Math.atan2(braceSpanY, 1.8)
        for (const s of [-1, 1]) {
          stone.add(
            new THREE.BoxGeometry(braceLen, 0.16, 0.18).rotateZ(s * braceAng),
            0,
            (topY - 0.52 + midY + 0.12) * 0.5,
            bz + s * 0.11,
          )
        }
      }
      const lowerSpanY = midY - (plaza + 0.35)
      if (lowerSpanY > 1.2) {
        const braceLen = Math.hypot(1.8, lowerSpanY)
        const braceAng = Math.atan2(lowerSpanY, 1.8)
        for (const s of [-1, 1]) {
          stone.add(
            new THREE.BoxGeometry(braceLen, 0.16, 0.18).rotateZ(s * braceAng),
            0,
            (midY + plaza + 0.35) * 0.5,
            bz + s * 0.11,
          )
        }
      }
    }
    // Concrete footing plinth anchoring the bent solidly into the plaza.
    stone.use(ASHLAR, 0xb0a38e).box(0, plaza - 1.0, bz, 2.4, 1.35, 0.95)
  }
  // Solid lower stone landing abutment & dressed descending stair grounding the western end of the ramp into the plaza.
  const endWorldX = bx + (rampEndZ - 9.4) * Math.sin(yaw)
  const localPlazaY = prayerLevel(endWorldX)
  stone.use(ASHLAR, 0xb8a88c).box(0, localPlazaY - 1.0, rampEndZ - 1.1, 3.0, rampEndY - (localPlazaY - 1.0), 2.6)
  stone.use(DRESSED, 0xd8cbb2).box(0, rampEndY - 0.08, rampEndZ - 1.1, 2.5, 0.12, 2.4)
  stone.use(DRESSED, 0x8a6d48)
  for (const edge of [-1.17, 1.17]) stone.box(edge, rampEndY, rampEndZ - 1.1, 0.18, 1.15, 2.5)
  // Open west face onto an 8-step dressed limestone stairway descending straight to the Kotel Plaza floor.
  const mgSteps = 8
  const mgStairStartZ = rampEndZ - 2.3
  const mgStairEndZ = mgStairStartZ - 7.2
  const mgStepD = (mgStairStartZ - mgStairEndZ) / mgSteps
  for (let i = 0; i < mgSteps; i++) {
    const zMid = mgStairStartZ - (i + 0.5) * mgStepD
    const sy = rampEndY - ((i + 1) / mgSteps) * (rampEndY - localPlazaY)
    stone.use(ASHLAR, 0xb8a88c).box(0, localPlazaY - 1.0, zMid, 2.6, Math.max(0.2, sy - (localPlazaY - 1.0)), mgStepD + 0.05)
    stone.use(DRESSED, 0xd8cbb2).box(0, sy - 0.07, zMid, 2.44, 0.1, mgStepD + 0.06)
    for (const edge of [-1.26, 1.26]) {
      stone.use(ASHLAR, 0xcab99c).box(edge, localPlazaY - 1.0, zMid, 0.32, sy + 1.05 - (localPlazaY - 1.0), mgStepD + 0.05)
      stone.use(DRESSED, PALE).box(edge, sy + 1.05, zMid, 0.42, 0.14, mgStepD + 0.07)
    }
  }
  // Flush dressed Kotel Plaza entry apron welcoming walkers onto the Mughrabi Ramp steps.
  stone.use(DRESSED, 0xd8cbb2).box(0, localPlazaY - 0.06, mgStairEndZ - 1.5, 4.2, 0.12, 3.2)
  // Robinson's Arch: coursed ASHLAR voussoir blocks projecting near the southwest corner with mortar joints.
  const [rx, rz] = along(1885)
  stone.orient(rx, rz, yaw)
  for (let i = 0; i < 4; i++) {
    const projD = 1 + i * 1.5
    const courseY = LEVEL.robinsonSpring + i * 1.1
    // Recessed bed joint against the Western Wall grounds the springer cleanly.
    stone.use(DRESSED, 0x7c6e58).box(0, courseY + 0.04, -0.14, 15.26, 0.14, 0.28)
    const cols = 7
    const blockW = 15.2 / cols
    const stagger = (i % 2) * (blockW * 0.22)
    for (let c = 0; c < cols; c++) {
      const x0 = -7.6 + c * blockW + (c === 0 ? 0 : stagger * 0.15)
      const x1 = -7.6 + (c + 1) * blockW + (c === cols - 1 ? 0 : stagger * 0.15)
      const bw = Math.max(0.4, x1 - x0 - 0.07)
      const bx = (x0 + x1) * 0.5
      const proud = (i + c) % 2 === 0 ? 0.06 : -0.02
      stone.use(ASHLAR, (i + c) % 2 === 0 ? 0xd7c5a2 : 0xcab692)
        .box(bx, courseY + 0.02, -(projD + proud) * 0.5, bw, 1.04, projD + proud)
    }
  }
  davidsonPark(stone, rx, rz, yaw)
  // The divider of the prayer area.
  const [mx, mz] = along(1561)
  stone.orient(mx, mz, yaw).use(DRESSED, 0xe9dfc8).box(0, plaza - 1, -17, 0.22, 2.7, 33)
  for (let i = 0; i < 9; i++) stone.box(0, plaza - 1, -0.8 - i * 4.05, 0.42, 2.95, 0.3)
  // Western Stone Master Course (13.55 × 3.30 m + 2.00 / 12.12 / 8.00 m flanking blocks) & Warren's Gate along bend -> nw.
  const wilsonFromBend = distance(bend, [wx, wz])
  const courseH = 3.3
  const courseY0 = LEVEL.westernStoneTop - courseH
  const blocks: readonly (readonly [number, number])[] = [
    [12.0, 2.00], [14.0, 13.55], [27.55, 12.12], [39.67, 8.00],
  ]
  for (const [startM, lenM] of blocks) {
    const [cx, cz] = alongUpM(wilsonFromBend + startM + lenM * 0.5)
    stone.orient(cx, cz, yawUp)
    stone.use(ASHLAR, LIMESTONE).box(0, courseY0, -0.14, lenM - 0.06, courseH, 0.28)
    stone.use(DRESSED, 0xdccba6).box(0, courseY0 + 0.14, -0.34, lenM - 0.34, courseH - 0.28, 0.22)
  }
  // Warren's Gate (46.0 m north of Wilson's Arch, directly west of Kodesh HaKodashim axis — subterranean/blocked).
  const [wgx, wgz] = alongUpM(wilsonFromBend + 46.0)
  stone.orient(wgx, wgz, yawUp)
  stone.use(ASHLAR, LIMESTONE)
  for (const side of [-3.42, 3.42]) stone.box(side, LEVEL.warrenSill, -0.32, 0.85, WESTERN_GATE_OPENING.warren, 0.64)
  recessedDoor(LEVEL.warrenSill, 3.0, WESTERN_GATE_OPENING.warren, -0.52, 2, false, true)
  const warrenLintel = LEVEL.warrenSill + WESTERN_GATE_OPENING.warren
  stone.use(DRESSED, 0xdccba6).box(0, warrenLintel, -0.42, 7.4, 1.6, 0.84)
  stone.use(DRESSED, PALE).box(0, warrenLintel + 1.6, -0.48, 7.7, 0.28, 0.96)
  // All 5 Northern Western Wall gate portals (Ablution, Cotton Merchants', Iron, Inspector's, Ghawanima) along bend -> nw, visible from BOTH west & east faces.
  const sinUp = Math.sin(yawUp), cosUp = Math.cos(yawUp)
  for (const [distM, halfW, archRise] of [
    [48.0, 2.4, 3.0],   // Ablution Gate (Bab al-Mathara), directly above Warren's Gate
    [86.0, 2.8, 3.6],   // Cotton Merchants' Gate (Shaar HaKatanim)
    [138.0, 2.4, 3.0],  // Iron Gate (Shaar HaBarzel)
    [196.0, 2.4, 3.0],  // Inspector's Gate (Shaar HaNazir)
    [258.0, 2.4, 3.0],  // Ghawanima Gate (Shaar Bani Ghanim)
  ] as const) {
    const [gx, gz] = alongUpM(wilsonFromBend + distM)
    const springH = archRise * 0.58
    const totalH = springH + halfW + 0.65
    stone.orient(gx, gz, yawUp)
    stone.use(ASHLAR, LIMESTONE)
    for (const side of [-halfW - 0.7, halfW + 0.7]) stone.box(side, esplanade, 0.35, 1.4, totalH, 2.7)
    stone.use(DRESSED, PALE).arch(0, esplanade + springH, 0.35, halfW, 2.7, 0, halfW + 0.65, 10)
    stone.box(0, esplanade + totalH, 0.35, (halfW + 1.5) * 2, 0.36, 3.0)
    recessedDoor(esplanade, halfW - 0.05, springH + halfW - 0.1, -0.08, 2, true, false, true)
    // Grounded Old City arched bridge landing & stepped viaduct descending westward (-Z) to groundAt.
    const gateG = (lz: number) => groundAt(gx + lz * sinUp, gz + lz * cosUp)
    const deckW = (halfW + 0.9) * 2
    const landZ = -6.5
    const endZ = -44.5
    const endY = gateG(endZ) + 0.12
    stone.use(ASHLAR, LIMESTONE).box(0, esplanade - 1.1, landZ * 0.5 - 0.25, deckW + 0.96, 1.06, Math.abs(landZ) - 0.4)
    stone.use(DRESSED, PALE).box(0, esplanade - 0.04, landZ * 0.5 - 0.25, deckW, 0.1, Math.abs(landZ) - 0.4)
    for (const s of [-1, 1] as const) {
      const px = s * (halfW + 1.14)
      stone.use(ASHLAR, 0xcab99c).box(px, esplanade, landZ * 0.5 - 0.25, 0.48, 1.05, Math.abs(landZ) - 0.4)
      stone.use(DRESSED, PALE).box(px, esplanade + 1.05, landZ * 0.5 - 0.25, 0.62, 0.14, Math.abs(landZ) - 0.3)
    }
    // Grounded outer landing pier (leaving -5.6..0 clear above Warren's Gate & the Western Stone).
    const p1G = gateG(-6.4)
    stone.use(ASHLAR, LIMESTONE).box(0, p1G - 3.5, -6.4, deckW + 0.96, esplanade - 1.1 - (p1G - 3.5), 1.6)
    const vDrop = esplanade - endY
    const vCauseway = vDrop < 1.2
    const vSteps = vCauseway ? 8 : Math.max(8, Math.min(24, Math.round(Math.abs(vDrop) * 1.8)))
    const vStepD = (landZ - endZ) / vSteps
    const vLandings = vCauseway
      ? new Set<number>()
      : vSteps >= 16
        ? new Set([Math.floor(vSteps / 3), Math.floor((vSteps * 2) / 3)])
        : vSteps >= 10
          ? new Set([Math.floor(vSteps / 2)])
          : new Set<number>()
    const vEffTotal = Math.max(1, vSteps - vLandings.size)
    const vPiers = new Set([Math.round(vSteps * 0.25), Math.round(vSteps * 0.5), Math.round(vSteps * 0.75)])
    let vEffIdx = 0
    for (let i = 0; i < vSteps; i++) {
      const zEast = landZ - i * vStepD
      const zWest = landZ - (i + 1) * vStepD
      const zMid = (zEast + zWest) * 0.5
      const localG = Math.max(gateG(zEast), gateG(zMid), gateG(zWest))
      const baseSy = vCauseway
        ? esplanade - (i / Math.max(1, vSteps - 1)) * Math.max(0, vDrop)
        : esplanade - (vEffIdx / vEffTotal) * vDrop
      if (!vLandings.has(i)) vEffIdx++
      const sy = Math.max(baseSy, localG + 0.15)
      const isPier = vPiers.has(i)
      const soffit = isPier || sy - 1.75 <= localG + 1.5 ? localG - 3.2 : sy - 1.65
      const bodyH = Math.max(0.25, sy - 0.06 - soffit)
      stone.use(ASHLAR, LIMESTONE).box(0, soffit, zMid, deckW, bodyH, vStepD + 0.06)
      stone.use(DRESSED, PALE).box(0, soffit + bodyH, zMid, deckW - 0.06, 0.1, vStepD + 0.06)
      for (const s of [-1, 1] as const) {
        const px = s * (halfW + 1.14)
        const cheekH = Math.max(0.3, sy + 1.05 - soffit)
        stone.use(ASHLAR, 0xcab99c).box(px, soffit, zMid, 0.48, cheekH, vStepD + 0.06)
        stone.use(DRESSED, PALE).box(px, soffit + cheekH, zMid, 0.62, 0.14, vStepD + 0.08)
      }
    }
    const apronG = Math.max(gateG(endZ), gateG(endZ - 1.8), gateG(endZ - 3.6))
    const apronY = Math.max(apronG + 0.15, Math.min(endY, apronG + 0.25))
    const apronH = Math.max(0.3, apronY - 0.05 - (apronG - 3.0))
    stone.use(ASHLAR, LIMESTONE).box(0, apronG - 3.0, endZ - 1.8, deckW + 1.1, apronH, 3.6)
    stone.use(DRESSED, PALE).box(0, apronG - 3.0 + apronH, endZ - 1.8, deckW + 0.7, 0.1, 3.5)
  }
  // Jewish Quarter western entrance stairs descending into the west edge of the Kotel Prayer Plaza (with stepped cheek parapets).
  const jqWestTop = prayerCourt[0]!
  const jqWestBot = prayerCourt[prayerCourt.length - 1]!
  const jqYaw = bearing(jqWestBot, jqWestTop)
  const jqLen = distance(jqWestBot, jqWestTop)
  stone.orient(jqWestBot[0], jqWestBot[1], jqYaw)
  for (const [uCenter, stairW] of [[jqLen * 0.28, 10.0], [jqLen * 0.68, 12.0]] as const) {
    const footY = prayerLevel(jqWestBot[0])
    const topY = footY + 7.2
    const steps = 18
    const westZ = -12.0
    const eastZ = 0.2
    for (let i = 0; i < steps; i++) {
      const f0 = i / steps
      const f1 = (i + 1) / steps
      const sz = westZ + (f0 + f1) * 0.5 * (eastZ - westZ)
      const treadD = (eastZ - westZ) / steps
      const sy = topY - f0 * (topY - footY)
      stone.use(ASHLAR, LIMESTONE).box(uCenter, footY - 1.5, sz, stairW, Math.max(0.2, sy - (footY - 1.5)), treadD + 0.04)
      stone.use(DRESSED, PALE).box(uCenter, sy - 0.08, sz, stairW - 0.08, 0.1, treadD + 0.05)
      for (const s of [-1, 1] as const) {
        stone.use(ASHLAR, 0xcab99c).box(uCenter + s * (stairW * 0.5 + 0.42), footY - 1.5, sz, 0.84, sy + 1.15 - (footY - 1.5), treadD + 0.04)
      }
    }
    stone.use(DRESSED, PALE).box(uCenter, footY - 1.5, westZ - 2.0, stairW + 1.68, topY - (footY - 1.5), 4.0)
  }
  // Dung Gate / southern plaza entrance opening (dressed stone gate piers & paved approach apron on south edge of Kotel Plaza).
  const dgMid = between(photo(308, 1748), photo(436, 1748), 0.56)
  const dgYaw = bearing(photo(308, 1748), photo(436, 1748))
  const dgY = prayerLevel(dgMid[0])
  stone.orient(dgMid[0], dgMid[1], dgYaw)
  for (const s of [-1, 1] as const) {
    stone.use(ASHLAR, LIMESTONE).box(s * 6.8, dgY - 1.0, 0.2, 1.35, 3.6, 1.45)
    stone.use(DRESSED, PALE).box(s * 6.8, dgY + 2.6, 0.2, 1.72, 0.3, 1.8)
  }
  stone.use(DRESSED, 0xd8cbb2).box(0, dgY - 0.30, -4.2, 12.6, 0.3, 9.0)
  stone.orient()
}

function southernSteps(stone: Masonry) {
  const yaw = bearing(sw, se), length = distance(sw, se)
  const gate = (x: number, arches: number, width: number) => {
    const u = (x - sw[0]) / Math.cos(yaw)
    const [px, pz] = between(sw, se, u / length)
    const landing = LEVEL.huldahSill
    stone.orient(px, pz, yaw)
    for (let i = 0; i < arches; i++) {
      const at = (i - (arches - 1) / 2) * 5.4
      stone.use(ASHLAR, 0xc9b68f).panel(at, landing, 0.06, 4.4, 7.4)
      stone.use(DRESSED, PALE).arch(at, landing + 5.2, 0.3, 2.2, 0.7, 0, 2.7)
      for (const side of [-2.45, 2.45]) stone.box(at + side, landing, 0.3, 0.5, 7.9, 0.7)
    }
    // Narrow treads alternate with broad ones, as they do on the site. They end on the ground, at most 18.4 m from the wall.
    const terraceD = 1.5
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)]
    const hillside = (d: number) => Math.max(...[-0.5, 0, 0.5].map((s) => groundAt(px + s * width * cos + d * sin, pz - s * width * sin + d * cos))) + 0.1
    const treads = chuldahSteps(landing, hillside, terraceD, 16.9)
    const foot = treads.at(-1)!.y
    stone.use(DRESSED, 0xddcda9).box(0, foot - 4, terraceD / 2, width, landing - (foot - 4), terraceD)
    for (const { d0, d1, y } of treads) {
      stone.box(0, foot - 4, (d0 + d1) / 2, width, y - (foot - 4), d1 - d0)
    }
  }
  gate(12, 2, 62)
  gate(86, 3, 24)
  for (const u of [68, 77, 156]) {
    const [x, z] = between(sw, se, u / length)
    excavatedBath(stone, [x + 11 * Math.sin(yaw), z + 11 * Math.cos(yaw)], yaw)
  }
  stone.orient()
}

function gateOfMercy(stone: Masonry) {
  const yaw = bearing(ne, se)
  const t = (goldenGate[1] - ne[1]) / (se[1] - ne[1])
  const [x, z] = between(ne, se, t)
  // +Z points into the Mount. The doors face east, at -Z.
  stone.orient(x, z, yaw)
  stone.use(ASHLAR, LIMESTONE).box(0, esplanade - 12, 8, 18.6, 18, 25)
  stone.use(DRESSED, PALE).box(0, esplanade + 6, 8, 19.4, 0.5, 25.8)
  for (let i = 0; i < 6; i++) stone.box(-8 + i * 3.2, esplanade + 6.5, -4.2, 1.7, 1.1, 0.8)
  for (const side of [-4.2, 4.2]) {
    stone.use(ASHLAR, 0xb9a57d).panel(side, LEVEL.goldenGateSill, -4.55, 6.2, esplanade + 2.4 - LEVEL.goldenGateSill, Math.PI)
    stone.use(DRESSED, PALE).arch(side, esplanade - 0.7, -4.85, 3.1, 0.9, 0, 4.1, 12)
    for (const edge of [-3.5, 3.5]) stone.box(side + edge, LEVEL.goldenGateSill, -4.85, 0.8, esplanade - 0.6 - LEVEL.goldenGateSill, 0.9)
    // Two low domes stand on the roof of the gatehouse.
    stone.use(DRESSED, LIMESTONE).add(new THREE.SphereGeometry(3.4, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2), side, esplanade + 6.4, 10)
  }
  stone.orient()
}

/**
 * Eastern Wall: the straight joint 32.2 m north of the SE corner (`se -> ne`), and the bend at 79.2 m.
 * South of the seam: smooth-margin Herodian ashlar extension. North of the seam: projecting rough-bossed pre-Herodian
 * (Hasmonean / earlier) courses, abutting without interlocking. They run straight as far as the bend.
 */
function easternWallStraightJoint(stone: Masonry) {
  const { joint: sjU, bend: bendU, bendOut } = EAST_WALL_SURVEY
  const yaw = bearing(se, ne)
  const eastLen = distance(se, ne)
  const [sjX, sjZ] = between(se, ne, sjU / eastLen)
  const baseY = Math.max(foundation, groundAt(sjX, sjZ) - 2.4)
  const topY = esplanade - 0.15

  // Local frame: +X north along Eastern Wall, +Z EAST outward toward Kidron Valley (z = 0 is outer wall face).
  stone.orient(se[0], se[1], yaw)

  const uSouth = sjU - 0.18
  const uNorth = sjU + 0.18

  // Vertical masonry seam recess (strictly z > 0.04 so zero z-fighting with retaining wall plane at z = 0).
  stone.use(DRESSED, 0x3b3126).box(sjU, baseY, 0.075, 0.36, topY - baseY - 0.4, 0.07)
  // Framing vertical cheek arrises flanking the joint (stepped behind alternating course faces to avoid z-fighting).
  stone.use(DRESSED, 0xcab897).box(uSouth - 0.28, baseY, 0.08, 0.56, topY - baseY - 0.3, 0.08)
  stone.use(ASHLAR, 0xbaa683).box(uNorth + 0.26, baseY, 0.24, 0.52, topY - baseY - 0.3, 0.08)

  // The older wall runs on in one straight line from the joint to the bend. There its line turns a little to the east,
  // drawn as in `templeEras.ts` over 11.5 m. The angle is illustrative.
  const bendH = topY - baseY - 0.4
  stone.use(ASHLAR, 0xc5b291).box((uNorth + bendU) / 2, baseY, 0.19, bendU - uNorth, bendH, 0.30)
  const turnLen = 11.5
  const turned = new THREE.BoxGeometry(turnLen, bendH, 0.30)
  const at = turned.getAttribute('position')
  for (let i = 0; i < at.count; i++) if (at.getX(i) > 0) at.setZ(i, at.getZ(i) + bendOut)
  stone.use(ASHLAR, 0xc5b291).add(turned, bendU + turnLen / 2, baseY + bendH / 2, 0.19)

  // Alternating courses up to ~28 m above grade (stopping cleanly beneath the parapet band).
  const courseH = 1.18
  const courseGap = 0.06
  const topCourseY = Math.min(topY - 1.1, baseY + 28.0)
  let ci = 0
  for (let y = baseY; y + 0.55 < topCourseY; y += courseH, ci++) {
    const h = Math.min(courseH - courseGap, topCourseY - y)
    const isHeader = ci % 2 === 0

    // South side (Herodian extension): smooth-margin dressed ashlar quoins terminating cleanly at the seam.
    const quoinLen = isHeader ? 2.45 : 3.65
    const quoinD = isHeader ? 0.16 : 0.12
    stone.use(DRESSED, isHeader ? 0xd9c9aa : 0xd2c2a2)
      .box(uSouth - 0.03 - quoinLen * 0.5, y, 0.04 + quoinD * 0.5, quoinLen, h, quoinD)
    const nextLen = isHeader ? 3.9 : 2.7
    const nextD = isHeader ? 0.10 : 0.14
    stone.use(ASHLAR, isHeader ? 0xcfc0a0 : 0xd6c7a8)
      .box(uSouth - 0.03 - quoinLen - 0.05 - nextLen * 0.5, y, 0.04 + nextD * 0.5, nextLen, h, nextD)

    // North side (pre-Herodian / Hasmonean wall): projecting rough-bossed stone headers abutting the seam without interlocking.
    const bossLen = isHeader ? 1.85 : 3.15
    const bossD = isHeader ? 0.28 : 0.20
    stone.use(ASHLAR, isHeader ? 0xbaa582 : 0xc2ad8b)
      .box(uNorth + 0.03 + bossLen * 0.5, y, 0.20 + bossD * 0.5, bossLen, h, bossD)
    if (h > 0.42 && bossLen > 0.8) {
      const padD = isHeader ? 0.08 : 0.05
      stone.use(DRESSED, isHeader ? 0xab9775 : 0xb39f7d)
        .box(uNorth + 0.03 + bossLen * 0.5, y + 0.14, 0.20 + bossD + padD * 0.5, bossLen - 0.32, h - 0.28, padD)
    }
    const northNextLen = isHeader ? 3.4 : 2.2
    const northNextD = isHeader ? 0.17 : 0.23
    stone.use(ASHLAR, isHeader ? 0xc0ab89 : 0xb7a380)
      .box(uNorth + 0.03 + bossLen + 0.06 + northNextLen * 0.5, y, 0.20 + northNextD * 0.5, northNextLen, h, northNextD)
  }

  stone.orient()
}

/**
 * Sealed exterior Single Gate (**post-Herodian / medieval**, NOT Herodian!) at 32 m west of the SE corner (`se -> sw`),
 * paired with a recessed subterranean cutaway context into the SE Herodian Subterranean Vaults ("Solomon's Stables")
 * pier bays behind the SE corner (strictly east of the Triple Gate at x = 26.48 m).
 */
function seSealedSingleGateAndVaults(stone: Masonry) {
  const sgU = 32.0
  const yaw = bearing(se, sw)
  const southLen = distance(se, sw)
  const [sgX, sgZ] = between(se, sw, sgU / southLen)
  // On `se -> sw`: +X runs WEST toward Triple Gate, -Z points SOUTH (outward toward Ophel), +Z points NORTH (inward).
  const gradeY = groundAt(sgX - 3.0 * Math.sin(yaw), sgZ - 3.0 * Math.cos(yaw))
  const gateSillY = Math.max(gradeY - 0.8, -20.8)
  const footingY = Math.min(gradeY - 4.0, gateSillY - 6.0)
  const maxCrown = esplanade - 3.2
  const springY = Math.min(gateSillY + 5.6, maxCrown - 2.9)
  const rise = Math.min(2.8, maxCrown - springY)
  const halfW = 2.3
  const outerHalf = halfW + 0.85

  stone.orient(se[0], se[1], yaw)

  // --- Part A: Sealed Exterior Single Gate (post-Herodian / medieval pointed relieving arch — NOT Herodian!) ---
  // Grounded stone threshold & rubble base apron down into the Ophel slope.
  stone.use(ASHLAR, 0xc0ae8f).box(sgU, footingY, -0.42, outerHalf * 2 + 1.0, gateSillY - footingY, 0.74)
  stone.use(DRESSED, PALE).box(sgU, gateSillY - 0.22, -0.50, outerHalf * 2 + 0.7, 0.26, 0.88)

  // Flanking medieval limestone jamb piers projecting outward past the recessed infill masonry.
  for (const s of [-1, 1] as const) {
    stone.use(ASHLAR, 0xcbb99a).box(sgU + s * (halfW + 0.42), gateSillY, -0.46, 0.84, springY - gateSillY + 0.15, 0.80)
    stone.use(DRESSED, PALE).box(sgU + s * (halfW + 0.42), springY - 0.14, -0.52, 0.96, 0.26, 0.92)
  }

  // Recessed post-Herodian / medieval blocking masonry infill courses inside the sealed opening (zero z-fighting at z <= -0.06).
  const infillColors = [0x9c8c72, 0xb0a084, 0x8e7f66] as const
  const blockH = 0.62
  let row = 0
  for (let y = gateSillY; y + 0.2 < springY + rise - 0.18; y += blockH, row++) {
    const h = Math.min(blockH - 0.04, springY + rise - 0.18 - y)
    const yTop = y + h
    const f = yTop < springY ? 0 : Math.min(0.99, (yTop - springY) / Math.max(0.2, rise))
    // Invert the pointed arch quadratic y(t) = 2(1-t)t*(0.68*rise) + t^2*rise so infill stays strictly inside the curve.
    const t = f <= 0 ? 0 : Math.min(1, (1.36 - Math.sqrt(Math.max(0, 1.36 * 1.36 - 1.44 * f))) / 0.72)
    const rowHalf = Math.max(0.28, halfW * ((1 - t) * (1 - t) + 1.44 * (1 - t) * t) - 0.05)
    stone.use(ASHLAR, infillColors[row % infillColors.length]!)
      .box(sgU, y, -0.19, rowHalf * 2, h, 0.26)
  }

  // Pointed / two-centered post-Herodian medieval relieving arch spandrel (distinct from Herodian flat lintels / round arches).
  const pointedArchSpandrel = (depth: number, zFront: number, margin: number, color: number) => {
    const oh = outerHalf + margin
    const hw = halfW + (margin > 0 ? 0.08 : 0)
    const rTop = rise + 0.55 + margin * 0.6
    const sh = new THREE.Shape()
      .moveTo(-oh, 0)
      .lineTo(-hw, 0)
      .quadraticCurveTo(-hw * 0.72, rise * 0.68, 0, rise)
      .quadraticCurveTo(hw * 0.72, rise * 0.68, hw, 0)
      .lineTo(oh, 0)
      .lineTo(oh, rTop)
      .lineTo(-oh, rTop)
      .closePath()
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 8 })
    stone.use(DRESSED, color).add(geo, sgU, springY, zFront, 0)
  }
  pointedArchSpandrel(0.62, -0.72, 0.0, 0xcab899)
  // Projecting hood-mold trim frame + central keystone marking the medieval pointed arch apex.
  pointedArchSpandrel(0.16, -0.84, 0.18, PALE)
  stone.use(DRESSED, PALE).box(sgU, springY + rise - 0.12, -0.58, 0.58, 0.78, 0.62)
  // Crisp horizontal hood-mold cornice above the sealed post-Herodian Single Gate.
  stone.use(DRESSED, 0xd4c5a8).box(sgU, springY + rise + 0.55, -0.54, outerHalf * 2 + 0.9, 0.28, 0.96)

  // --- Part B: SE Herodian Subterranean Vaults ("Solomon's Stables") Pier-Bay Context ---
  // Positioned east of the Single Gate (x = 12.25..26.5 m west of SE corner) — clear of Single Gate, Triple Gate & walkways.
  const bayCount = 3
  const baySpan = 4.75
  const vStart = 12.25
  const vEnd = vStart + bayCount * baySpan // 26.5
  const vMid = (vStart + vEnd) * 0.5
  const vWidth = vEnd - vStart
  const vSillY = gateSillY - 0.4
  const vFootY = footingY
  const vSpringY = vSillY + 4.3
  const vBayR = 1.72
  const vTopY = vSpringY + vBayR + 0.65

  // Grounded stone apron & framing sill beneath the subterranean cutaway window.
  stone.use(ASHLAR, 0xbaa98c).box(vMid, vFootY, -0.40, vWidth + 1.4, vSillY - vFootY, 0.70)
  stone.use(DRESSED, 0xd0c1a5).box(vMid, vSillY - 0.22, -0.48, vWidth + 1.5, 0.24, 0.86)
  // Dark recessed subterranean cavern backdrop (z = -0.05..-0.12, strictly clear of outer wall face).
  stone.use(DRESSED, 0x261f18).box(vMid, vSillY, -0.085, vWidth + 0.4, vTopY - vSillY - 0.2, 0.07)

  // 4 battered Herodian limestone piers supporting 3 vaulted barrel/cross-vault bays.
  for (let i = 0; i <= bayCount; i++) {
    const px = vStart + i * baySpan
    stone.use(ASHLAR, 0xc9b796).box(px, vSillY, -0.44, 1.18, vSpringY - vSillY + 0.1, 0.66)
    stone.use(DRESSED, PALE).box(px, vSpringY - 0.14, -0.48, 1.32, 0.24, 0.74)
  }
  for (let i = 0; i < bayCount; i++) {
    const bx = vStart + (i + 0.5) * baySpan
    // Semicircular vaulted arch spandrel (ExtrudeGeometry extends +Z from zFront = -0.70 to -0.12).
    stone.use(DRESSED, 0xd4c5a8).arch(bx, vSpringY, -0.70, vBayR, 0.58, 0, vBayR + 0.62, 10)
    // Inner recessed multi-aisled pier stubs fading into the dark vault depth.
    stone.use(ASHLAR, 0x524538).box(bx - 0.95, vSillY, -0.19, 0.46, vSpringY - vSillY - 0.25, 0.14)
    stone.use(ASHLAR, 0x524538).box(bx + 0.95, vSillY, -0.19, 0.46, vSpringY - vSillY - 0.25, 0.14)
    stone.use(ASHLAR, 0x3b3127).box(bx, vSillY, -0.15, 0.52, vSpringY - vSillY + 0.4, 0.08)
  }
  // Upper heavy Herodian ashlar cornice framing the vaulted pier-bay relief.
  stone.use(DRESSED, 0xcabaa0).box(vMid, vTopY - 0.05, -0.46, vWidth + 1.5, 0.34, 0.82)

  stone.orient()
}

/** A low kerb around both lower courts, with a retaining face down to the hill. */
function lowerKerbs(stone: Masonry) {
  function kerb(a: Point, b: Point, level: (x: number, z: number) => number, depth: number, gaps: readonly (readonly [number, number])[] = []) {
    const steps = Math.max(1, Math.ceil(distance(a, b) / 14))
    const total = distance(a, b)
    for (let i = 0; i < steps; i++) {
      const f0 = i / steps, f1 = (i + 1) / steps
      const midU = (f0 + f1) * 0.5 * total
      if (gaps.some(([g0, g1]) => midU >= g0 && midU <= g1)) continue
      const p = between(a, b, f0), q = between(a, b, f1)
      const [yp, yq] = [level(...p), level(...q)]
      stone.orient().use(ASHLAR, LIMESTONE).face(q, p, yq - depth, yq + 0.55, yp - depth, yp + 0.55)
      const run = distance(p, q), slope = Math.atan2(yq - yp, run)
      stone.orient(p[0], p[1], bearing(p, q)).use(DRESSED, PALE)
        .add(new THREE.BoxGeometry(run / Math.cos(slope) + 0.1, 0.6, 0.9).rotateZ(slope), run / 2, (yp + yq) / 2 + 0.4, 0.4)
    }
  }
  const dgEdgeLen = distance(prayerCourt[5]!, prayerCourt[6]!)
  const jqEdgeLen = distance(prayerCourt[6]!, prayerCourt[0]!)
  for (let i = 2; i < prayerCourt.length; i++) {
    const gaps = i === 5
      ? [[dgEdgeLen * 0.44 - 7.0, dgEdgeLen * 0.44 + 7.0] as const]
      : i === 6
        ? [[jqEdgeLen * 0.28 - 5.5, jqEdgeLen * 0.28 + 5.5] as const, [jqEdgeLen * 0.68 - 6.5, jqEdgeLen * 0.68 + 6.5] as const]
        : []
    kerb(prayerCourt[i]!, prayerCourt[(i + 1) % prayerCourt.length]!, prayerLevel, 26, gaps)
    // Subtle dark base grounding skirt & contact plinth along the western/southern plaza edges
    // where modern aerial Kotel Plaza houses meet the hillside (zero extra draw calls, TSL-safe).
    if (i === 5 || i === 6) {
      const a = prayerCourt[i]!, b = prayerCourt[(i + 1) % prayerCourt.length]!
      const edgeLen = distance(a, b)
      const segs = Math.max(1, Math.ceil(edgeLen / 12))
      for (let s = 0; s < segs; s++) {
        const f0 = s / segs, f1 = (s + 1) / segs
        const midU = (f0 + f1) * 0.5 * edgeLen
        if (gaps.some(([g0, g1]) => midU >= g0 && midU <= g1)) continue
        const p = between(a, b, f0), q = between(a, b, f1)
        const [yp, yq] = [prayerLevel(p[0]), prayerLevel(q[0])]
        const [gp, gq] = [groundAt(...p) - 4.0, groundAt(...q) - 4.0]
        const run = distance(p, q), slope = Math.atan2(yq - yp, run)
        const skirtBot = Math.min(gp, gq, yp - 18, yq - 18)
        const skirtTop = (yp + yq) / 2 - 0.14
        const skirtH = Math.max(0.5, skirtTop - skirtBot)
        stone.orient(p[0], p[1], bearing(p, q))
        stone.use(ASHLAR, 0x4d4338).box(run / 2, skirtBot, -0.42, run + 0.12, skirtH, 0.72)
        stone.use(DRESSED, 0x594d40)
          .add(new THREE.BoxGeometry(run / Math.cos(slope) + 0.12, 0.28, 0.78).rotateZ(slope), run / 2, (yp + yq) / 2 - 0.02, -0.44)
      }
    }
  }
  const edge = [photo(1636, 1931.5), photo(1590, 2042), photo(440, 2042), photo(440, 1957), photo(486, 1700), photo(610, 1692)]
  for (let i = 0; i + 1 < edge.length; i++) kerb(edge[i]!, edge[i + 1]!, groundAt, 5)
}

/** The raised court: retaining face, coping, eight stairs and their arcades. */
function innerCourt(stone: Masonry) {
  raisedCourt.forEach((a, i) => {
    const b = raisedCourt[(i + 1) % raisedCourt.length]!
    stone.orient().use(ASHLAR, LIMESTONE).face(b, a, esplanade - 0.2, terrace + 0.02)
    const length = distance(a, b)
    stone.orient(a[0], a[1], bearing(a, b)).use(DRESSED, PALE).box(length / 2, terrace - 0.22, 0.3, length, 0.4, 0.9)
  })
  function stair([x, z]: Point, yaw: number, bays: number, run: number, inset = 0) {
    const bay = 3.5, width = bays * bay + 1
    // +Z runs down and away from the court.
    stone.orient(x, z, yaw)
    const steps = 9
    for (let i = 0; i < steps; i++) {
      const drop = ((i + 1) * 3.5) / (steps + 1)
      stone.use(DRESSED, i % 2 ? 0xdccdab : PALE).box(0, esplanade - 0.1, ((i + 0.5) * run) / steps, width, 3.6 - drop, run / steps)
    }
    stone.use(DRESSED, PALE)
    for (let i = 0; i <= bays; i++) {
      const u = (i - bays / 2) * bay
      const pier = i === 0 || i === bays
      stone.box(u, terrace, -0.8 - inset, pier ? 1.05 : 0.5, 4.2, pier ? 1.1 : 0.5)
      if (!pier) stone.box(u, terrace + 3.8, -0.8 - inset, 0.8, 0.4, 0.8)
      if (i < bays) stone.arch(u + bay / 2, terrace + 4.2, -0.8 - inset, 1.42, 0.95, 0, 2.1, 7)
    }
    for (let i = 1; i < bays; i++) stone.box((i - bays / 2) * bay, terrace + 4.2, -0.8 - inset, 0.7, 2.1, 0.95)
    stone.use(ASHLAR, LIMESTONE).box(0, terrace + 6.3, -0.8 - inset, width + 0.1, 0.75, 1)
    stone.use(DRESSED, PALE).box(0, terrace + 7.05, -0.8 - inset, width + 0.7, 0.3, 1.5)
  }
  const [north, south, east, west] = [Math.PI, 0, Math.PI / 2, -Math.PI / 2]
  stair(photo(1002, 681), north, 3, 10)
  stair(photo(1157, 683), north, 3, 10)
  stair(photo(1002, 1278), south, 4, 9)
  stair(photo(1152, 1278), south, 3, 9)
  stair(photo(1287, 1048), east, 5, 11)
  stair(photo(842, 1069), west, 4, 19)
  stair(photo(768, 720), west, 3, 8)
  stair(photo(778, 1200), west, 3, 8)
  stone.orient()
}

const porchYaw = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const
const pavilion = photo(1127, 1042)
const hallDome = photo(964, 1916)

function sanctuaryStone(stone: Masonry) {
  // Plinth and four porches of the octagon.
  stone.orient().use(DRESSED, PALE).add(new THREE.CylinderGeometry(27.6, 27.9, 0.5, 8), 0, terrace + 0.2, 0, Math.PI / 8)
  for (const yaw of porchYaw) {
    stone.orient(0, 0, yaw)
    stone.use(DRESSED, PALE).box(0, terrace, 26, 9, 5.6, 2.6).box(0, terrace + 5.6, 26, 9.8, 0.4, 3.4)
    stone.use(DRESSED, 0x23506a).panel(0, terrace + 0.3, 27.34, 3.4, 4.9)
  }
  // Columns of the small pavilion to the east.
  stone.orient(...pavilion).use(DRESSED, PALE)
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2
    stone.box(Math.cos(a) * 6.6, terrace, Math.sin(a) * 6.6, 0.45, 4.6, 0.45)
  }
  stone.orient()
}

const hall = { west: 873, nave: 918, ridge: 963, aisle: 1008, east: 1063, north: 1651, south: 1949, low: 10.5, eave: 13, high: 18 }

function southernHall(stone: Masonry, roofs: Court) {
  const { west, nave, ridge, aisle, east, north, south, low, eave, high } = hall
  const g = esplanade
  const block = (u0: number, u1: number, v0: number, v1: number, h0: number, h1 = h0) => {
    const [a, b, c, d] = [photo(u0, v0), photo(u1, v0), photo(u1, v1), photo(u0, v1)]
    stone.orient().use(ASHLAR, LIMESTONE)
    stone.face(b, a, g - 0.3, g + h1, g - 0.3, g + h0).face(c, b, g - 0.3, g + h1)
    stone.face(d, c, g - 0.3, g + h0, g - 0.3, g + h1).face(a, d, g - 0.3, g + h0)
  }
  block(west, nave, north, south, low)
  block(nave, ridge, 1685, south, eave, high)
  block(ridge, aisle, 1685, south, high, eave)
  block(aisle, east, 1685, south, low + 1, low)
  block(nave, 1080, north, 1688, low)
  roofs.roof(west, nave, nave, north, south, [g + low, g + low, g + low], true)
  roofs.roof(nave, ridge, aisle, 1685, south, [g + eave, g + high, g + eave], true)
  roofs.roof(aisle, east, east, 1685, south, [g + low + 1, g + low, g + low], true)
  roofs.roof(nave, 1068, 1068, north, 1688, [g + low, g + low, g + low], true)
  // Lower ranges along the southwest corner.
  for (const [u0, u1, v0, v1, h] of [[616, 871, 1880, 1951, 7], [641, 692, 1679, 1880, 6.5], [1063, 1272, 1880, 1941, 5]] as const) {
    block(u0, u1, v0, v1, h)
    roofs.roof(u0, u1, u1, v0, v1, [g + h, g + h, g + h])
  }
  // Seven bays along the northern front. The middle one is taller.
  const [x0, z0] = photo(west, north), width = photo(1080, 0)[0] - x0, bay = width / 7
  stone.orient(x0, z0)
  for (let i = 0; i < 7; i++) {
    const u = (i + 0.5) * bay, tall = i === 3 ? 1.6 : 0
    stone.use(DRESSED, SHADE).panel(u, g, -0.08, 5.4, 7.2 + tall, Math.PI)
    stone.use(DRESSED, PALE).arch(u, g + 4.5 + tall, -0.7, 2.7, 1.5, 0, 3.5, 8)
    for (const side of [-3.1, 3.1]) stone.box(u + side, g, -0.7, 0.8, 8 + tall, 1.5)
  }
  stone.box(width / 2, g + low, 0, width + 0.8, 0.6, 2.4)
  for (let i = 0; i < 22; i++) stone.box(1.2 + (i * (width - 2.4)) / 21, g + low + 0.6, -0.6, 1.3, 0.9, 0.7)
  // Clerestory and side windows.
  for (let i = 0; i < 7; i++) {
    const z = photo(0, 1715 + i * 33)[1]
    stone.orient().use(DRESSED, SHADE)
    stone.panel(photo(east, 0)[0] + 0.06, g + 4, z, 2.4, 4.6, Math.PI / 2)
    stone.panel(photo(west, 0)[0] - 0.06, g + 4, z, 2.4, 4.6, -Math.PI / 2)
  }
}

/** Surfaces of the domed buildings that are not masonry. */
function domedParts() {
  const tile: THREE.BufferGeometry[] = [], gold: THREE.BufferGeometry[] = [], lead: THREE.BufferGeometry[] = []
  const t = terrace
  function band(radiusTop: number, radius: number, base: number, height: number, sides: number, repeat: number, v0: number, v1: number, [x, z]: Point = [0, 0], turn = 0) {
    const side = new THREE.CylinderGeometry(radiusTop, radius, height, sides, 1, true).toNonIndexed()
    const uv = side.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat, v0 + uv.getY(i) * (v1 - v0))
    if (sides <= 11) side.computeVertexNormals()
    tile.push(side.rotateY(turn).translate(x, base + height / 2, z))
  }
  const split = 400 / 1024
  band(26.9, 26.9, t + 0.4, 12, 8, 8, 0, 1 - split, undefined, Math.PI / 8)
  band(11.9, 11.9, t + 13.4, 7, 40, 4, 1 - 386 / 1024, 1)
  band(6.2, 6.2, t + 5, 1.5, 11, 4, 1 - 76 / 1024, 1, pavilion)
  band(3.5, 3.5, t + 7.4, 2.4, 11, 3, 1 - 360 / 1024, 1, pavilion)

  const sheet = 0x9aa4a6
  lead.push(
    painted(new THREE.CylinderGeometry(12, 26.1, 2.6, 8, 1, true).toNonIndexed().rotateY(Math.PI / 8).translate(0, t + 13.4, 0), sheet),
    painted(new THREE.RingGeometry(25.7, 27.05, 8, 1, Math.PI / 8).rotateX(-Math.PI / 2).translate(0, t + 12.5, 0), 0xe8dec4),
    painted(new THREE.CylinderGeometry(27.05, 27.05, 0.4, 8, 1, true).rotateY(Math.PI / 8).translate(0, t + 12.3, 0), 0xe8dec4),
    painted(new THREE.CylinderGeometry(3.6, 6.9, 1.4, 22, 1, true).translate(pavilion[0], t + 7.1, pavilion[1]), sheet),
    painted(domeShell(3.6, 3.6, 22).translate(pavilion[0], t + 9.8, pavilion[1]), sheet),
    painted(new THREE.CylinderGeometry(6.9, 7.1, 5, 28, 1, true).translate(hallDome[0], esplanade + 17, hallDome[1]), LIMESTONE),
    painted(domeShell(6.9, 8.6, 32).translate(hallDome[0], esplanade + 19.5, hallDome[1]), 0x8c9499),
    painted(domeShell(3.1, 3.2, 18).translate(photo(666, 0)[0], esplanade + 6.5, photo(0, 1768)[1]), 0x8c9499),
  )
  const crown = t + 34.4
  gold.push(
    painted(domeShell(11.9, 14, 48).translate(0, t + 20.5, 0), 0xffffff),
    painted(new THREE.CylinderGeometry(12.3, 12.1, 0.55, 40).translate(0, t + 20.35, 0), 0xffffff),
    painted(new THREE.CylinderGeometry(0.16, 0.3, 2.6, 6).translate(0, crown + 1.1, 0), 0xffffff),
    painted(new THREE.SphereGeometry(0.55, 10, 6).translate(0, crown + 0.7, 0), 0xffffff),
    painted(new THREE.SphereGeometry(0.38, 8, 5).translate(0, crown + 1.7, 0), 0xffffff),
    painted(new THREE.TorusGeometry(0.85, 0.16, 5, 16, Math.PI * 1.6).rotateZ(Math.PI * 0.7).translate(0, crown + 3.2, 0), 0xffffff),
    painted(new THREE.CylinderGeometry(0.08, 0.14, 2, 5).translate(hallDome[0], esplanade + 29, hallDome[1]), 0xffffff),
  )
  return { tile: merge(tile), gold: merge(gold), lead: merge(lead) }
}

/** Clean silhouettes for the overlay, with the lines that describe them. */
function silhouettes() {
  const t = terrace, g = esplanade
  const gold = 0xffc247, pearl = 0xffe3ad
  const shells: THREE.BufferGeometry[] = []
  const strokes: number[] = [], tints: number[] = []
  const color = new THREE.Color()
  function line(points: readonly Vec3[], tint: number, closed = false) {
    color.setHex(tint)
    for (let i = 0; i + (closed ? 0 : 1) < points.length; i++) {
      strokes.push(...points[i]!, ...points[(i + 1) % points.length]!)
      const [r, g, b] = [color.r * 2.4, color.g * 2.4, color.b * 2.4]
      tints.push(r, g, b, r, g, b)
    }
  }
  const ring = (radius: number, y: number, sides: number, [x, z]: Point = [0, 0], turn = 0): Vec3[] =>
    Array.from({ length: sides }, (_, i) => {
      const a = turn + (i / sides) * Math.PI * 2
      return [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius]
    })
  const eighth = Math.PI / 8
  const prism = (radius: number, top: number, base: number, height: number) => {
    const side = new THREE.CylinderGeometry(top, radius, height, 8, 1, true).rotateY(eighth).toNonIndexed()
    side.computeVertexNormals()
    return side.translate(0, base + height / 2, 0)
  }
  shells.push(
    painted(prism(26.9, 26.9, t, 12.4), gold),
    painted(prism(26.9, 12, t + 12.4, 2), gold),
    painted(new THREE.CylinderGeometry(11.9, 11.9, 6.2, 40, 1, true).translate(0, t + 17.4, 0), gold),
    painted(domeShell(11.9, 14, 48).translate(0, t + 20.5, 0), gold),
  )
  const [low, high] = [ring(26.9, t, 8, undefined, eighth), ring(26.9, t + 12.4, 8, undefined, eighth)]
  line(low, gold, true)
  line(high, gold, true)
  low.forEach((corner, i) => line([corner, high[i]!], gold))
  line(ring(12, t + 14.4, 40), gold, true)
  line(ring(12.1, t + 20.5, 40), gold, true)
  const top = t + 34.5
  line([[0, top, 0], [0, top + 2.4, 0]], gold)
  line(Array.from({ length: 13 }, (_, i): Vec3 => {
    const a = Math.PI * (0.7 + (i / 12) * 1.6)
    return [Math.cos(a) * 1.1, top + 3.4 + Math.sin(a) * 1.1, 0]
  }), gold)

  // The southern hall in pearl, quieter than the octagon.
  const { west, nave, ridge, aisle, east, north, south, low: side, eave, high: peak } = hall
  const [z0, z1] = [photo(0, north)[1], photo(0, south)[1]]
  const section: [number, number][] = [[west, 0], [west, side], [nave, side], [nave, eave], [ridge, peak], [aisle, eave], [aisle, side + 1], [east, side], [east, 0]]
  const outline = section.map(([u, y]): [number, number] => [photo(u, 0)[0], g + y])
  const profile = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  shells.push(painted(new THREE.ExtrudeGeometry(profile, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), pearl))
  for (const z of [z0, z1]) line(outline.map(([x, y]): Vec3 => [x, y, z]), pearl, true)
  for (const [x, y] of outline) line([[x, y, z0], [x, y, z1]], pearl)
  const width = photo(east, 0)[0] - photo(west, 0)[0]
  for (let i = 0; i < 7; i++) {
    const x = photo(west, 0)[0] + ((i + 0.5) * width) / 7, r = 2.7
    line([[x - r, g, z0], ...Array.from({ length: 9 }, (_, k): Vec3 => {
      const a = Math.PI * (1 - k / 8)
      return [x + Math.cos(a) * r, g + 4.6 + Math.sin(a) * r, z0]
    }), [x + r, g, z0]], pearl)
  }
  shells.push(painted(domeShell(6.9, 8.6, 32).translate(hallDome[0], g + 18.5, hallDome[1]), pearl))
  line(ring(7, g + 18.5, 32, hallDome), pearl, true)
  // Edges of the Mount and of the excavated Kotel prayer court (clamped to the ~46.5 m excavated plaza width
  // west of the Kotel bend so the overlay wireframe never overhangs empty hillside beyond the plaza boundary).
  line(perimeter.map(([x, z]): Vec3 => [x, g + 1.85, z]), pearl, true)
  const kotelWestX = bend[0] - 46.5
  const prayerCourtOverlay: Point[] = []
  for (const [x, z] of prayerCourt) {
    const pt: Point = [Math.max(x, kotelWestX), z]
    const prev = prayerCourtOverlay.at(-1)
    if (!prev || distance(prev, pt) > 0.2) prayerCourtOverlay.push(pt)
  }
  line(prayerCourtOverlay.map(([x, z]): Vec3 => [x, prayerLevel(x) + 0.8, z]), pearl, true)
  const lines = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(strokes, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(tints, 3))
  return { glass: merge(shells), lines }
}

/** Opaque vertex-displaced multi-lobe foliage with single-noise mottling (full Early-Z, zero discard). */
function foliageMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 })
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' }
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPdLeaf;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPdLeaf = (instanceMatrix * vec4(position, 1.0)).xyz;
        float pdBump = 0.09 * sin(dot(vPdLeaf, vec3(2.1, 2.7, 1.9))) + 0.05 * cos(dot(vPdLeaf, vec3(4.3, 3.1, 5.1)));
        transformed += normal * pdBump;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPdLeaf;\n${GLSL_NOISE}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float pdLeaf = tbNoise3(vPdLeaf * 2.8);
        diffuseColor.rgb *= 0.55 + 0.85 * pdLeaf;`)
  }
  material.customProgramCacheKey = () => 'present-day-leaves-opaque'
  return material
}

/** The plants and rocks of the terrain, with their GLSL shaders and as node materials on WebGPU. */
const HILLSIDE = /^hillside-(?:detail|opaque)(?: \[TSL\])?$/

/**
 * The trees and rocks of the open hillside also grow where today's courts stand.
 * Fold those instances away while the overlay is on. Their shared material keeps
 * its own shader, and its buffers stay with the terrain.
 */
function clearHillside(scene: THREE.Object3D) {
  const shown = { value: 0 }
  const found = new Set<THREE.Material>()
  scene.traverse((part) => {
    if (part instanceof THREE.InstancedMesh && !Array.isArray(part.material) && HILLSIDE.test(part.material.name)) found.add(part.material)
  })
  const box = (a: Point, b: Point) => `pdInside(pdAt, vec4(${[a[0] + originX, a[1], b[0] + originX, b[1]].map((n) => n.toFixed(1)).join(', ')}))`
  const areas = [
    box(photo(560, 165), photo(1708, 1960)), box(photo(290, 1436), photo(620, 1760)), box(photo(428, 1680), photo(1645, 2052)),
  ].join(' || ')
  const undo = [...found].map((material) => {
    // The WebGPU ports read this handle in every frame. They were made with the terrain, long before this overlay.
    material.userData.tsl = { ...(material.userData.tsl ?? {}), uPdClear: shown }
    const forget = () => { delete material.userData.tsl.uPdClear }
    // A node material takes no GLSL: the WebGPU port reads `uPdClear` above. On WebGL2 both the near
    // trees (`hillside-detail`) and the opaque rocks, scarps, scree and far trees (`hillside-opaque`) clear.
    if ((material as { isNodeMaterial?: boolean }).isNodeMaterial || material.name.endsWith('[TSL]')) return forget
    const { onBeforeCompile, customProgramCacheKey } = material
    const key = customProgramCacheKey.call(material)
    material.onBeforeCompile = (shader, renderer) => {
      onBeforeCompile.call(material, shader, renderer)
      shader.uniforms.uPdClear = shown
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uPdClear;
          bool pdInside(vec2 p, vec4 b) { return p.x > b.x && p.y > b.y && p.x < b.z && p.y < b.w; }`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          #ifdef USE_INSTANCING
            vec2 pdAt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
            if (uPdClear > 0.5 && (${areas})) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          #endif`)
    }
    material.customProgramCacheKey = () => `${key} present-day`
    material.needsUpdate = true
    return () => {
      forget()
      material.onBeforeCompile = onBeforeCompile
      material.customProgramCacheKey = customProgramCacheKey
      material.needsUpdate = true
    }
  })
  return { shown, restore: () => undo.forEach((step) => step()) }
}

/** Olive crowns where the photograph shows green, in the colours that it has there. */
function plantGroves(group: THREE.Group, sheet: HTMLCanvasElement) {
  const size = 512, small = document.createElement('canvas')
  small.width = small.height = size
  const ctx = small.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(sheet, 0, 0, size, size)
  const { data } = ctx.getImageData(0, 0, size, size)
  const shrink = size / pixels
  const inside = ([x, z]: Point, polygon: readonly Point[], margin: number) => polygon.every((a, i) => {
    const b = polygon[(i + 1) % polygon.length]!
    return ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / distance(a, b) > margin
  })
  const trees: { at: Point; tint: THREE.Color; size: number; lean: number }[] = []
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const court = raisedCourt.slice(0, 4)
  for (let v = 190; v < 1900; v += 24) {
    for (let u = 580; u < 1690; u += 24) {
      const pu = u + random() * 18, pv = v + random() * 18, at = photo(pu, pv)
      if (!inside(at, perimeter, 4) || inside(at, court, -9)) continue
      const i = (Math.floor(pv * shrink) * size + Math.floor(pu * shrink)) * 4
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!]
      if (g < r * 1.03 || g < b * 1.12 || g > 135 || g < 34) continue
      const tint = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
      tint.lerp(new THREE.Color(0x6e7d52), 0.58).multiplyScalar(0.98 + random() * 0.28)
      trees.push({ at, tint, size: 2.35 + random() * 1.4, lean: random() * Math.PI })
    }
  }
  // An even thinning keeps the spread of the groves.
  const limit = 205, every = Math.max(1, trees.length / limit)
  const kept = Array.from({ length: Math.min(limit, trees.length) }, (_, i) => trees[Math.floor(i * every)]!)
  const crown = (r: number, x: number, y: number, z: number) => {
    const ball = new THREE.IcosahedronGeometry(r, 1)
    const p = ball.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i)
      const k = 1 + 0.11 * Math.sin(vx * 3.7 + vy * 2.9) * Math.cos(vz * 3.3 - vx * 2.1)
      p.setXYZ(i, vx * k, vy * k, vz * k)
    }
    ball.computeVertexNormals()
    return ball.scale(1, 0.78, 1).translate(x, y, z)
  }
  const leaves = merge([
    crown(0.96, 0, 1.62, 0),
    crown(0.72, 0.56, 1.98, 0.34),
    crown(0.66, -0.48, 1.78, -0.34),
  ])
  const bark = new THREE.CylinderGeometry(0.11, 0.21, 1.35, 7).translate(0, 0.62, 0)
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b5a47, roughness: 0.94, metalness: 0 })
  barkMat.defines = { ...barkMat.defines, TB_NO_POINT_LIGHTS: '' }
  const trunks = new THREE.InstancedMesh(bark, barkMat, kept.length)
  trunks.name = 'Olive trunks'
  trunks.castShadow = false
  trunks.receiveShadow = true
  const groves = new THREE.InstancedMesh(leaves, foliageMaterial(), kept.length)
  const pose = new THREE.Object3D()
  kept.forEach(({ at: [x, z], tint, size: s, lean }, i) => {
    pose.position.set(x, esplanade - 0.12, z)
    pose.rotation.set(0, lean, 0)
    pose.scale.set(s, s * 1.08, s)
    pose.updateMatrix()
    groves.setMatrixAt(i, pose.matrix)
    groves.setColorAt(i, tint)
    pose.scale.set(s * 0.85, s * 0.95, s * 0.85)
    pose.updateMatrix()
    trunks.setMatrixAt(i, pose.matrix)
  })
  groves.name = 'Olive groves'
  groves.receiveShadow = true
  group.add(trunks, groves)
  return groves
}

// ---------------------------------------------------------------------------
// The measured squares of the Mikdash
// ---------------------------------------------------------------------------

/** Each outline is a bright ribbon with a soft glow and a short curtain of light. */
function footprint(era: TempleEraId, mode: PresentDayMode) {
  const position: number[] = [], color: number[] = []
  const onToday = mode === 'present_only'
  function rect(west: number, east: number, halfWidth: number, floor: number, width: number) {
    const x0 = (west - stoneX) * AMAH, x1 = (east - stoneX) * AMAH, half = halfWidth * AMAH
    const y = floor + 0.35
    const loop = (grow: number, rise: number): Vec3[] => [
      [x0 - grow, y + rise, -half - grow], [x1 + grow, y + rise, -half - grow],
      [x1 + grow, y + rise, half + grow], [x0 - grow, y + rise, half + grow],
    ]
    const strip = (inner: Vec3[], outer: Vec3[], a: number, b: number) => {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        for (const [p, alpha] of [[inner[i]!, a], [outer[i]!, b], [outer[j]!, b], [inner[i]!, a], [outer[j]!, b], [inner[j]!, a]] as const) {
          position.push(...p)
          // The core is nearly white and the glow is amber.
          color.push(3.4, 1.5 + 0.5 * alpha, 0.2 + 0.25 * alpha, alpha)
        }
      }
    }
    strip(loop(-width, 0), loop(width, 0), 1, 1)
    strip(loop(width, 0), loop(width * 5, 0), 0.4, 0)
    strip(loop(-width, 0), loop(-width * 5, 0), 0.4, 0)
    strip(loop(0, 0), loop(0, width * 4), 0.22, 0)
  }
  const layout = ERA_LAYOUT[era]
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon'
  const storeys = 'levels' in layout ? layout.levels : undefined
  // Over today's Mount the outlines follow its paving. In the overlay each one
  // lies on the floor of its own court in the model.
  const level = (amos: number) => (onToday ? terrace : amos * AMAH)
  const courtLevel = level(storeys?.yisrael ?? ('azarahLevel' in layout ? layout.azarahLevel : 0))
  const houseLevel = level(storeys?.ulam ?? (era === 'bayis_shlishi' ? KODESH_HAKODASHIM.center[1] : 0))
  rect(-HAR_HABAYIS.half, HAR_HABAYIS.half, HAR_HABAYIS.half, onToday ? esplanade : 0, 0.7)
  if ('courtyard' in layout) rect(layout.courtyard.x0, layout.courtyard.x1, layout.courtyard.z1, courtLevel, 0.34)
  else if ('azarah' in layout) rect(layout.azarah.x0, layout.azarah.x1, layout.azarah.halfWidth, courtLevel, 0.34)
  else if ('innerCourt' in layout) rect(layout.innerCourt.x0, layout.innerCourt.x1, layout.innerCourt.z1, courtLevel, 0.34)
  else rect(...AZARAH.floor.x, AZARAH.floor.z[1], courtLevel, 0.34)
  const [ax, altarFloor] = layout.altar
  const r = tent ? 2.5 : era === 'bayis_rishon' ? 10 : MIZBEACH_HAOLAH.widths[0] / 2
  rect(ax - r, ax + r, r, level(altarFloor), 0.26)
  if (tent) rect(stoneX - 5, stoneX + 5, 5, houseLevel, 0.2)
  else rect(...KODESH_HAKODASHIM.interior.x, KODESH_HAKODASHIM.interior.z[1], houseLevel, 0.26)
  const anchor = KODESH_HAKODASHIM.evenHashtiyah
  rect(...anchor.x, anchor.z[1], houseLevel, 0.12)
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(color, 4))
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

export function buildPresentDayMount(getActiveTempleRoots: () => THREE.Object3D[]): PresentDayMountController {
  const group = tagSource(new THREE.Group(), 'har_habayis')
  group.name = 'Present-day Har HaBayis'
  group.visible = false
  // One datum for every era: the terrain and the platform of the model do not move either.
  group.position.set(originX, 0, 0)
  const hidden = new Map<THREE.Object3D, boolean>()
  let mode: PresentDayMode = 'off'
  let opacity = 0.35
  let alignment: HarHaBayisAlignmentOption = 'koren_rock'
  let shownEra: TempleEraId = 'bayis_shlishi'
  let disposed = false
  let ready = Promise.resolve()

  /** How far today's Mount lies from its place in the first option, in amos east and south. */
  function alignmentOffset(era: TempleEraId): readonly [number, number] {
    // Middos 2:1, "the largest part of it from the south": the precinct is 14 amos further north, so today's Mount is that much further south.
    if (alignment === 'radbaz_tiferes') return [0, 14]
    // R' Goren: the rock is the place of the Altar, and not of the Kodesh HaKodashim.
    if (alignment === 'goren_south') return [ERA_LAYOUT[era].altar[0] - stoneX, 0]
    return [0, 0]
  }

  /** Beside the Temple of the model, today's Mount moves. When today's Mount stands alone it stays on its hill, and the measured squares move. */
  function applyAlignment() {
    if (!model) return
    const [east, south] = alignmentOffset(shownEra)
    const alone = mode === 'present_only'
    const { alignmentGroup, ribbon, ghost } = model
    alignmentGroup.position.set(alone ? 0 : east * AMAH, 0, alone ? 0 : south * AMAH)
    for (const square of [ribbon, ghost]) square.position.set(alone ? -east * AMAH : 0, 0, alone ? -south * AMAH : 0)
    for (const part of [alignmentGroup, ribbon, ghost]) {
      part.updateMatrix()
      part.updateMatrixWorld(true)
    }
  }

  function construct() {
    const textures: THREE.Texture[] = []
    // Alignment container holds the present-day Mount survey & glass silhouettes so
    // `setHarHaBayisAlignment` shifts today's Mount relative to the Temple & 500×500 footprint.
    const alignmentGroup = new THREE.Group()
    alignmentGroup.name = 'Present-day alignment'
    group.add(alignmentGroup)
    // The realistic Mount and the glass one share the walls and the courts.
    const today = new THREE.Group(), overlay = new THREE.Group()
    const dome = tagSource(new THREE.Group(), 'even_hashtiyah')
    dome.name = 'Octagon above the Foundation Stone'
    today.add(dome)
    alignmentGroup.add(today, overlay)
    const path = `${import.meta.env.BASE_URL}textures/`
    const blocks = plainTexture('#b9a282'), aerial = plainTexture('#e6dcc6')
    for (const texture of [blocks, aerial]) {
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 8
      textures.push(texture)
    }
    blocks.wrapS = blocks.wrapT = THREE.RepeatWrapping
    const stone = stoneMaterial(blocks), court = courtMaterial(aerial)
    const add = (parent: THREE.Object3D, shape: THREE.BufferGeometry, material: THREE.Material, name: string, shadows = true) => {
      const mesh = new THREE.Mesh(shape, material)
      mesh.name = name
      mesh.castShadow = shadows
      mesh.receiveShadow = shadows
      parent.add(mesh)
      return mesh
    }

    const outer = new Masonry()
    retainingWalls(outer)
    westernWall(outer)
    southernSteps(outer)
    gateOfMercy(outer)
    lowerKerbs(outer)
    const walls = add(alignmentGroup, outer.finish(), stone, 'Herodian walls, arches and gates')
    walls.renderOrder = 1

    const mikvehBatch = new Masonry()
    westernWallPlazaMikveh(mikvehBatch)
    const mikvehGroup = tagSource(new THREE.Group(), 'western_wall_plaza_70ce_mikveh')
    mikvehGroup.name = 'Western Wall Plaza 70 CE Mikveh Cutaway'
    const mikvehMesh = add(mikvehGroup, mikvehBatch.finish(), stone, '70 CE destruction-sealed mikveh cutaway')
    mikvehMesh.renderOrder = 3
    alignmentGroup.add(mikvehGroup)

    const straightJointBatch = new Masonry()
    easternWallStraightJoint(straightJointBatch)
    const straightJointGroup = tagSource(new THREE.Group(), 'eastern_wall_straight_joint')
    straightJointGroup.name = 'Eastern Wall Straight Joint'
    const straightJointMesh = add(
      straightJointGroup,
      straightJointBatch.finish(),
      stone,
      'Eastern Wall straight joint and pre-Herodian masonry bend',
      false,
    )
    straightJointMesh.receiveShadow = true
    straightJointMesh.renderOrder = 3
    alignmentGroup.add(straightJointGroup)

    const seVaultsBatch = new Masonry()
    seSealedSingleGateAndVaults(seVaultsBatch)
    const seVaultsGroup = tagSource(new THREE.Group(), 'se_herodian_vaults_stables')
    seVaultsGroup.name = 'SE Herodian Vaults & Sealed Post-Herodian Single Gate'
    const seVaultsMesh = add(
      seVaultsGroup,
      seVaultsBatch.finish(),
      stone,
      'Post-Herodian / medieval sealed Single Gate and SE Herodian subterranean vault pier bays',
      false,
    )
    seVaultsMesh.receiveShadow = true
    seVaultsMesh.renderOrder = 3
    alignmentGroup.add(seVaultsGroup)

    const courts = new Court()
    courts.polygon(perimeter, () => esplanade)
    courts.polygon(prayerCourt, prayerLevel)
    courts.drape([photo(440, 1957), photo(1636, 1931.5), photo(1590, 2042), photo(440, 2042)], 60, 5)
    courts.drape([photo(486, 1700), photo(611, 1692), photo(613, 1957), photo(440, 1957)], 7, 14)
    const ground = add(alignmentGroup, courts.finish(), court, 'Esplanade, prayer court and southern excavations')
    ground.castShadow = false
    ground.renderOrder = 2

    const inner = new Masonry(), raised = new Court()
    raised.polygon(raisedCourt, () => terrace)
    innerCourt(inner)
    sanctuaryStone(inner)
    southernHall(inner, raised)
    add(today, inner.finish(), stone, 'Raised court, arcades and southern hall')
    const raisedMesh = add(today, raised.finish(), court, 'Raised court paving and roofs')
    raisedMesh.castShadow = false

    const facade = facadeTexture()
    textures.push(facade)
    const { tile, gold, lead } = domedParts()
    const noPt = (m: THREE.MeshStandardMaterial) => {
      m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' }
      return m
    }
    add(dome, tile, noPt(new THREE.MeshStandardMaterial({ map: facade, roughness: 0.42, metalness: 0.05 })), 'Marble and glazed tile')
    add(dome, gold, noPt(new THREE.MeshStandardMaterial({ color: 0xffc650, metalness: 0.85, roughness: 0.25 })), 'Gilded dome')
    add(today, lead, noPt(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5 })), 'Lead roofs')

    const front = glassMaterial(false), behind = glassMaterial(true)
    const { glass, lines } = silhouettes()
    const ink = () => new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false })
    const line = new THREE.LineSegments(lines, ink()), faint = new THREE.LineSegments(lines, ink())
    faint.material.depthFunc = THREE.GreaterDepth
    const clear = add(overlay, glass, front.material, 'Glass silhouettes', false)
    const veiled = add(overlay, glass, behind.material, 'Glass silhouettes within the Temple', false)
    overlay.add(line, faint)
    ;[veiled, clear, faint, line].forEach((part, i) => { part.renderOrder = 4 + i })

    const light = () => new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true,
    })
    // The outline comes later, but the WebGPU scene looks for vertex colours as soon as a mesh is added.
    const pending = new THREE.BufferGeometry().setAttribute('color', new THREE.Float32BufferAttribute([], 4))
    const ribbon = new THREE.Mesh(pending, light()), ghost = new THREE.Mesh(ribbon.geometry, light())
    ribbon.material.polygonOffset = true
    ribbon.material.polygonOffsetFactor = -1
    ribbon.material.polygonOffsetUnits = -2
    ghost.material.depthFunc = THREE.GreaterDepth
    ghost.renderOrder = 8
    ribbon.renderOrder = 9
    group.add(ghost, ribbon)

    // What a Temple wall hides stays faintly visible from above, never flattening depth behind solid walls from the plaza.
    const base = { front: 1, veiled: 1, faint: 1, ghost: 1 }
    clear.onBeforeRender = (_renderer, _scene, camera) => { front.strength.value = base.front * glassFill(camera) }
    veiled.onBeforeRender = (_renderer, _scene, camera) => {
      const ov = overview(camera)
      behind.strength.value = base.veiled * ov * ov * glassFill(camera)
    }
    faint.onBeforeRender = (_renderer, _scene, camera) => { faint.material.opacity = base.faint * overview(camera) }
    ghost.onBeforeRender = (_renderer, _scene, camera) => { ghost.material.opacity = base.ghost * overview(camera) }

    const loader = new THREE.ImageLoader().setPath(path)
    const fetchPhoto = async (name: string, use: (image: HTMLImageElement) => void): Promise<void> => {
      try {
        const image = await loader.loadAsync(name)
        if (!disposed) use(image)
      } catch (error) {
        if (!disposed) console.warn(`Present-day Mount: ${name} did not load`, error)
      }
    }
    // A texture that changes size needs new storage on the GPU.
    const show = (texture: THREE.Texture, image: HTMLImageElement | HTMLCanvasElement) => {
      texture.dispose()
      texture.image = image
      texture.needsUpdate = true
    }
    ready = Promise.all([
      fetchPhoto('kotel-stones.webp', (image) => show(blocks, image)),
      fetchPhoto('har-habayis-today-aerial.webp', (image) => {
        const sheet = retouch(image)
        show(aerial, sheet)
        plantGroves(today, sheet)
        refreshStaticRoot(group)
      }),
    ]).then(() => undefined)
    return { textures, alignmentGroup, today, overlay, walls, stone, court, front, line, ribbon, ghost, base, drawn: '' }
  }
  let model: ReturnType<typeof construct> | undefined
  let hillside: ReturnType<typeof clearHillside> | undefined

  function style() {
    if (!model) return
    const { today, overlay, walls, stone, court, line, ribbon, base } = model
    const solid = mode === 'present_only'
    today.visible = solid
    overlay.visible = !solid
    walls.castShadow = solid
    const alpha = solid ? 1 : opacity
    for (const material of [stone, court]) {
      // Translucent walls still write depth, so only their nearest face shows.
      if (material.transparent === solid) {
        material.transparent = !solid
        material.polygonOffset = !solid
        // Pull today's surface towards the eye. Where it coincides with the era's own wall or floor
        // (always so on the existing Herodian platform) a push away lets the era hide it entirely.
        material.polygonOffsetFactor = material.polygonOffsetUnits = -2
        material.needsUpdate = true
      }
    }
    // The default, 0.35, is already four fifths solid. The rest of the slider
    // runs on to opaque, and its first third fades today's Mount out evenly.
    const strength = alpha < 0.35 ? (alpha / 0.35) * 0.8 : 0.8 + ((alpha - 0.35) / 0.65) * 0.2
    stone.opacity = court.opacity = strength
    // At zero they would still write depth, so leave them out of the frame.
    stone.visible = court.visible = strength > 0.01
    // The glass fill is only 0.2 of its strength face-on. 50% stays a delicate silhouette (fill about 0.25) and
    // 100% a strong crystal (fill about 0.45, rim already saturated), never the opaque 0.63 slab of a 3.15 strength.
    const glass = alpha < 0.35 ? (alpha / 0.35) * 0.95 : 0.95 + ((alpha - 0.35) / 0.65) * 1.25
    base.front = glass
    // Occluded glass inside solid masonry stays softer so outer stone walls retain crisp front/back depth (even at 0.65+).
    const veiledScale = alpha < 0.35 ? (alpha / 0.35) * 0.48 : 0.48 + ((alpha - 0.35) / 0.65) * 0.24
    base.veiled = Math.min(veiledScale, 0.72)
    line.material.opacity = strength
    base.faint = strength * 0.38
    // The measured squares stay legible even when the slider reaches zero; soften the occluded portion behind walls.
    ribbon.material.opacity = 1
    base.ghost = solid ? 0.28 : 0.22
  }

  function restore() {
    for (const [root, visible] of hidden) root.visible = visible
    hidden.clear()
  }

  function setEra(era: TempleEraId) {
    if (disposed) return
    if (mode === 'present_only') {
      const active = new Set(getActiveTempleRoots())
      for (const [root, visible] of hidden) {
        if (!active.has(root)) {
          root.visible = visible
          hidden.delete(root)
        }
      }
      for (const root of active) {
        if (!hidden.has(root)) hidden.set(root, root.visible)
        root.visible = false
      }
    } else restore()
    shownEra = era
    applyAlignment()
    const drawn = `${era} ${mode}`
    if (!model || model.drawn === drawn || mode === 'off') return
    model.ribbon.geometry.dispose()
    model.ribbon.geometry = model.ghost.geometry = indexExact(footprint(era, mode))
    model.drawn = drawn
    refreshStaticRoot(group)
  }

  return {
    group, setEra,
    get ready() { return ready },
    getMode: () => mode,
    getOpacity: () => opacity,
    setHarHaBayisAlignment(next: HarHaBayisAlignmentOption) {
      if (disposed) return
      alignment = next
      applyAlignment()
      if (model) refreshStaticRoot(group)
    },
    setOpacity(value) {
      if (disposed || !Number.isFinite(value)) return
      opacity = THREE.MathUtils.clamp(value, 0, 1)
      style()
    },
    setMode(next, era) {
      if (disposed) return
      mode = next
      group.visible = mode !== 'off'
      if (group.visible) {
        model ??= construct()
        if (group.parent) hillside ??= clearHillside(group.parent)
      }
      if (hillside) hillside.shown.value = group.visible ? 1 : 0
      style()
      setEra(era)
    },
    dispose() {
      if (disposed) return
      disposed = true
      mode = 'off'
      restore()
      hillside?.restore()
      group.visible = false
      refreshStaticRoot(group, true)
      group.removeFromParent()
      for (const texture of model?.textures ?? []) texture.dispose()
      group.traverse((part) => {
        if (part instanceof THREE.InstancedMesh) part.dispose()
        if (part instanceof THREE.Mesh || part instanceof THREE.LineSegments) {
          part.geometry.dispose()
          part.material.dispose()
        }
      })
      group.clear()
      model = undefined
    },
  }
}
