import * as THREE from 'three'
import { AMAH, AZARAH, HAR_HABAYIS, KODESH_HAKODASHIM, MIZBEACH_HAOLAH, type Vec3 } from '../data/dimensions'
import { ERA_LAYOUT, type TempleEraId } from '../data/eras'
import { tagSource } from '../engine/sourceTags'

export type PresentDayMode = 'off' | 'overlay' | 'present_only'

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

// The straightened Esri tile is 640 m square. Register the visible octagon
// (midpoint of its opposing roof edges) to the model stone, 31.77808 N,
// 35.23539 E. The roof is offset from the nominal tile centre (768, 768).
// Pixel columns run east and rows south. No further rotation or stretching.
const [stoneX] = ERA_LAYOUT.sacredPoint
const span = 640, pixels = 1536, metresPerPixel = span / pixels
const anchorU = 739, anchorV = 784
const lower = -4, plaza = -23
type Point = readonly [number, number]
const photo = (u: number, v: number): Point => [(u - anchorU) * metresPerPixel, (v - anchorV) * metresPerPixel]
const nw = photo(464, 229), ne = photo(1224, 241)
const sw = photo(496, 1387), se = photo(1164, 1366)
const wilson = photo(494, 990)
const perimeter = [nw, wilson, sw, se, ne]
const terrace = [photo(590, 533), photo(611, 936), photo(923, 933), photo(973, 548)] as const
const goldenGate = photo(1205, 600)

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
    cameraAmos: view(photo(495, 1056), -12, [-7, 2.6, 3], 39),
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
    cameraAmos: view(photo(anchorU, anchorV), 8, [32, 96, 46], 48),
  },
  {
    id: 'huldah',
    en: {
      label: 'Huldah Steps and Robinson’s Arch',
      detail: 'Broad steps climb to the blocked southern gates. Round the southwest corner, the springing of Robinson’s Arch projects from the wall.',
      distanceNote: 'The south wall spans about 280 metres.',
    },
    he: {
      label: 'מדרגות חולדה וקשת רובינסון',
      detail: 'מדרגות רחבות עולות אל שערי חולדה החסומים. מעבר לפינה הדרומית מערבית בולטות מן הכותל אבני הבסיס של קשת רובינסון.',
      distanceNote: 'אורך הכותל הדרומי כמאתיים ושמונים מטרים.',
    },
    cameraAmos: view(photo(672, 1360), -12, [-112, 93, 139], 53),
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
    cameraAmos: view(goldenGate, 0, [41, 8, 13], 44),
  },
  {
    id: 'mount-comparison',
    en: {
      label: 'The 500 × 500 square and today’s Mount',
      detail: 'Gold traces the square in the model. With the stone as the common anchor, its eastern edge runs close to today’s eastern wall.',
      distanceNote: 'At 48 centimetres per amah, each side measures 240 metres.',
    },
    he: {
      label: 'ריבוע הר הבית לעומת המתחם כיום',
      detail: 'קווי הזהב מסמנים את הריבוע בדגם. כאשר מצמידים את שתי התכניות לפי אבן השתייה, צלעו המזרחית של הריבוע סמוכה לכותל המזרחי של ימינו.',
      distanceNote: 'לפי אמה של ארבעים ושמונה סנטימטרים, אורך כל צלע חמש מאות אמה, שהן מאתיים וארבעים מטרים.',
    },
    cameraAmos: view(photo(840, 805), 0, [0, 606, 22], 51),
  },
]

export interface PresentDayMountController {
  readonly group: THREE.Group
  setMode(mode: PresentDayMode, era: TempleEraId): void
  setOpacity(opacity: number): void
  getMode(): PresentDayMode
  getOpacity(): number
  setEra(era: TempleEraId): void
  dispose(): void
}

function geometry(positions: number[]) {
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
}

// Bake static primitives into one unindexed triangle stream per finish. Skip
// UVs, material groups and interior triangulation lines in the blueprint.
class Batch {
  private positions: number[] = []
  private frame = new THREE.Matrix4()

  orient(x = 0, z = 0, yaw = 0) {
    this.frame.makeRotationY(yaw).setPosition(x, 0, z)
  }

  add(shape: THREE.BufferGeometry, x: number, y: number, z: number, yaw = 0) {
    shape.rotateY(yaw).translate(x, y, z).applyMatrix4(this.frame)
    const p = shape.getAttribute('position'), index = shape.index
    for (let i = 0; i < (index?.count ?? p.count); i++) {
      const j = index ? index.getX(i) : i
      this.positions.push(p.getX(j), p.getY(j), p.getZ(j))
    }
    shape.dispose()
  }

  box(x: number, base: number, z: number, width: number, height: number, depth: number) {
    this.add(new THREE.BoxGeometry(width, height, depth), x, base + height / 2, z)
  }

  // A real opening through the spandrel, including the soffit.
  arch(x: number, spring: number, z: number, radius: number, depth: number, yaw = 0) {
    const r = radius + 0.28
    const section = new THREE.Shape()
    section.moveTo(-r, 0)
    section.lineTo(-radius, 0)
    section.absarc(0, 0, radius, Math.PI, 0, true)
    section.lineTo(r, 0)
    section.lineTo(r, r)
    section.lineTo(-r, r)
    section.closePath()
    const arch = new THREE.ExtrudeGeometry(section, { depth, bevelEnabled: false, curveSegments: 5 })
    this.add(arch.translate(0, 0, -depth / 2), x, spring, z, yaw)
  }

  finish() {
    const mesh = geometry(this.positions)
    mesh.computeVertexNormals()
    return mesh
  }
}

// A rounded, rectangular fade leaves the southern excavations and all four
// corners of the Mount fully covered. Alpha maps sample the green channel.
function feather() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const data = ctx.createImageData(canvas.width, canvas.height)
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const u = (x + 0.5) / canvas.width, v = (y + 0.5) / canvas.height
      const radial = Math.hypot(u - 0.5, v - 0.5)
      const edge = Math.min(u, 1 - u, v, 1 - v)
      const opacity = THREE.MathUtils.smoothstep(edge, 0, 0.075) *
        (1 - THREE.MathUtils.smoothstep(radial, 0.48, 0.63))
      const i = (y * canvas.width + x) * 4
      data.data[i + 1] = Math.round(255 * opacity)
      data.data[i + 3] = 255
    }
  }
  ctx.putImageData(data, 0, 0)
  return new THREE.CanvasTexture(canvas)
}

function photographs(group: THREE.Group) {
  const loader = new THREE.TextureLoader().setPath(`${import.meta.env.BASE_URL}textures/`)
  function load(name: string) {
    const texture = loader.load(name)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
  }
  const aerial = load('har-habayis-today-aerial.webp')
  const blocks = load('kotel-stones.webp')
  blocks.wrapS = blocks.wrapT = THREE.RepeatWrapping
  const mask = feather()
  mask.offset.set(0.5 - anchorU / pixels, anchorV / pixels - 0.5)
  const outside = new THREE.MeshBasicMaterial({
    map: aerial, alphaMap: mask, transparent: true, depthWrite: false, depthTest: false, fog: false,
  })
  const inside = new THREE.MeshBasicMaterial({ map: aerial, transparent: true, depthWrite: false, fog: false })
  // Split the horizontal orthophoto at the retaining walls. Both levels
  // sample identical world-space UVs, with no duplicate photo below the deck.
  const path = (points: Point[]) => points.map(([x, z]) => new THREE.Vector2(x, -z))
  function layer(shape: THREE.Shape, y: number, material: THREE.MeshBasicMaterial, order: number) {
    const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2)
    const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / span + anchorU / pixels, 1 - anchorV / pixels - pos.getZ(i) / span)
    }
    const mesh = new THREE.Mesh(geo, material)
    mesh.position.y = y
    mesh.name = 'Jerusalem orthophoto'
    mesh.renderOrder = order
    group.add(mesh)
  }
  const h = span / 2
  const surround = new THREE.Shape(path([[-h, -h], [h, -h], [h, h], [-h, h]]))
  surround.holes.push(new THREE.Path(path(perimeter)))
  layer(surround, plaza, outside, -3)
  layer(new THREE.Shape(path(perimeter)), lower, inside, -2)
  return { outside, inside, blocks, textures: [aerial, blocks, mask] }
}

function architecture(group: THREE.Group, blocks: THREE.Texture) {
  const stone = new Batch(), glass = new Batch(), trim = new Batch()
  const outline: number[] = []
  const stairways = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), 8 * 20 + 2 * 30)
  const matrix = new THREE.Matrix4()
  let step = 0
  const faces: number[] = [], uvs: number[] = [], joints: number[] = []
  // Local +Z faces out. Stagger the planar UVs and vary course lengths to
  // avoid a grid of identical seams. The photographed joint is at u = 0.71.
  function wall([x, z]: Point, [tx, tz]: Point) {
    const length = Math.hypot(tx - x, tz - z)
    const yaw = -Math.atan2(tz - z, tx - x)
    for (const batch of [stone, trim, glass]) batch.orient(x, z, yaw)
    const at = (u: number, y: number): Vec3 => [x + u * Math.cos(yaw), y, z - u * Math.sin(yaw)]
    const top = lower + 3, courses = 20, rise = (top - plaza) / courses
    trim.box(length / 2, top, -0.3, length, 0.36, 1.2)
    for (let row = 0; row < courses; row++) {
      const y = plaza + row * rise, next = y + rise
      const shift = (row * 0.47) % 1, tile = 2.8 + 0.35 * Math.sin(row * 2)
      const end = length / tile + shift
      faces.push(...at(0, y), ...at(length, y), ...at(length, next),
        ...at(0, y), ...at(length, next), ...at(0, next))
      uvs.push(shift, 0, end, 0, end, 1, shift, 0, end, 1, shift, 1)
      joints.push(...at(0, y), ...at(length, y))
      for (let u = ((1.71 - shift) % 1) * tile; u < length; u += tile) {
        joints.push(...at(u, y), ...at(u, next))
      }
    }
    // Project measured feature centres onto this wall's local course.
    return ([px, pz]: Point) => (px - x) * Math.cos(yaw) - (pz - z) * Math.sin(yaw)
  }

  wall(nw, wilson)
  const west = wall(wilson, sw)
  const prayer = [wilson, photo(295, 990), photo(295, 1319), photo(379, 1319),
    photo(392, 1172), photo(441, 1124), photo(495, 1116)]
  function court(corners: readonly Point[], y: number) {
    corners.forEach(([x, z], i) => {
      const [tx, tz] = corners[(i + 1) % corners.length]!
      outline.push(x, y, z, tx, y, tz)
    })
  }
  court(prayer, plaza + 0.05)
  court(terrace, 0)
  court(perimeter, lower + 3.4)
  stone.box(0, plaza, 15.7, 15, 9, 3)
  stone.arch(0, -14, 7.6, 6.5, 15, Math.PI / 2)
  stone.box(0, -7.22, 9, 15, 1.3, 16)
  const robinson = west(photo(496, 1338))
  for (let i = 0; i < 4; i++) {
    const reach = 0.9 + i * 0.72
    trim.box(robinson, -15 + i * 0.95, reach / 2, 15, 0.95, reach)
  }

  const south = wall(sw, se)
  const southFrame = new THREE.Matrix4().makeRotationY(-Math.atan2(se[1] - sw[1], se[0] - sw[0]))
    .setPosition(sw[0], 0, sw[1])
  for (const [centre, count] of [[south(photo(693, 1381)), 2], [south(photo(868, 1375)), 3]]) {
    for (let i = 0; i < count; i++) {
      const x = centre + (i - (count - 1) / 2) * 5.6
      glass.box(x, -17, 0.24, 5, 6, 0.32)
      trim.arch(x, -11, 0.5, 2.5, 0.75)
    }
    for (let i = 0; i < 30; i++) {
      const run = i % 2 ? 0.44 : 0.96
      const start = Math.floor(i / 2) * 1.4 + (i % 2 ? 0.96 : 0)
      const width = count === 2 ? 65 : 23, height = 6 - i * 0.2
      matrix.makeScale(width, height, run).setPosition(centre, plaza + height / 2, start + run / 2)
      stairways.setMatrixAt(step++, matrix.premultiply(southFrame))
      if (i % 5 === 0) {
        for (const side of [-1, 1]) {
          const point = new THREE.Vector3(centre + side * width / 2, plaza + height, start + run).applyMatrix4(southFrame)
          outline.push(point.x, point.y, point.z)
        }
      }
    }
  }
  const east = wall(se, ne)
  const gate = east(goldenGate)
  stone.box(gate, -14, 1.8, 20, 17, 8)
  trim.box(gate, 3, 1.8, 21, 0.65, 9)
  for (const x of [gate - 4.1, gate + 4.1]) {
    glass.box(x, -13, 5.89, 7.4, 8, 0.25)
    trim.arch(x, -5, 6.1, 3.7, 1)
    for (const dx of [-3.85, 3.85]) trim.box(x + dx, -13, 6.12, 0.48, 8, 0.85)
  }
  wall(ne, nw)
  const limestone = new THREE.MeshBasicMaterial({ map: blocks, transparent: true, fog: false })
  const wallMesh = new THREE.Mesh(geometry(faces).setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)), limestone)
  wallMesh.name = 'Retaining walls · Kotel limestone'
  wallMesh.renderOrder = -1
  group.add(wallMesh)
  const mortar = new THREE.LineBasicMaterial({ color: 0x49362a, transparent: true, depthWrite: false })
  group.add(new THREE.LineSegments(geometry(joints), mortar))
  for (const batch of [stone, glass, trim]) batch.orient()

  const raised = new THREE.Shape(terrace.map(([x, z]) => new THREE.Vector2(x, -z)))
  stone.add(new THREE.ExtrudeGeometry(raised, { depth: -lower, bevelEnabled: false }).rotateX(-Math.PI / 2), 0, lower, 0)
  // Three western, two northern, two southern and one eastern staircase.
  function staircase(x: number, z: number, yaw: number, bays: number) {
    const frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
    for (let i = 0; i < 20; i++) {
      const height = 4 - i * 0.2
      matrix.makeScale(bays * 3.56 + 1, height, 0.47).setPosition(0, lower + height / 2, 0.235 + i * 0.47)
      stairways.setMatrixAt(step++, matrix.premultiply(frame))
    }
    trim.orient(x, z, yaw)
    for (let i = 0; i <= bays; i++) {
      const u = (i - bays / 2) * 3.56
      trim.box(u, 0, -0.5, 0.56, 3.4, 0.85)
      trim.box(u, 3.4, -0.5, 0.88, 0.38, 1)
      if (i < bays) trim.arch(u + 1.78, 3.78, -0.5, 1.5, 0.9)
    }
  }
  function approaches([x, z]: Point, [tx, tz]: Point, bays: number, ...fractions: number[]) {
    const yaw = -Math.atan2(tz - z, tx - x)
    for (const t of fractions) staircase(x + t * (tx - x), z + t * (tz - z), yaw, bays)
  }
  const [a, b, c, d] = terrace
  approaches(a, b, 3, 0.08, 0.63, 0.94)
  approaches(d, a, 3, 0.43, 0.83)
  approaches(b, c, 4, 0.44, 0.78)
  approaches(c, d, 5, 0.38)
  trim.orient()

  // Octagonal perimeter, shallow roof, drum, dome and finial.
  const sanctuary = new Batch()
  function dome(batch: Batch, z: number, y: number, radius: number, rise: number) {
    const cap = new THREE.SphereGeometry(radius, 32, 10, 0, 2 * Math.PI, 0, Math.PI / 2)
    batch.add(cap.scale(1, rise / radius, 1), 0, y, z)
    batch.add(new THREE.ConeGeometry(0.28, 2.6, 8), 0, y + rise + 1.28, z)
  }
  sanctuary.add(new THREE.CylinderGeometry(26.875, 26.875, 12, 8), 0, 6, 0, Math.PI / 8)
  sanctuary.add(new THREE.CylinderGeometry(11, 27, 4, 8), 0, 14, 0, Math.PI / 8)
  sanctuary.add(new THREE.CylinderGeometry(10.65, 10.65, 6, 32), 0, 19, 0)
  dome(sanctuary, 0, 22, 10.22, 13.4)
  // Seven bays along the north front of the southern hall.
  const [hallX, hallZ] = photo(737, 1280)
  for (const batch of [glass, trim]) batch.orient(hallX, hallZ)
  glass.box(0, lower, 0, 58, 12, 81)
  glass.box(0, 8, 0, 11, 3, 81)
  for (let i = -3; i <= 3; i++) {
    trim.arch(i * 8, 2, -42, 3.72, 3)
    trim.box(i * 8 - 4, lower, -42, 0.6, 6, 3)
  }
  trim.box(28, lower, -42, 0.6, 6, 3)
  glass.add(new THREE.CylinderGeometry(8.6, 8.6, 5, 24), 0, 13.5, 29)
  dome(glass, 29, 16, 8.6, 8.8)

  const surfaces: THREE.MeshLambertMaterial[] = []
  function install(batch: Batch, name: string, color: number, threshold = 25, strokes = outline) {
    const material = new THREE.MeshLambertMaterial({ color, transparent: true, depthWrite: false })
    surfaces.push(material)
    const mesh = new THREE.Mesh(batch.finish(), material)
    mesh.name = name
    const edges = new THREE.EdgesGeometry(mesh.geometry, threshold)
    const positions = edges.getAttribute('position')
    for (let i = 0; i < positions.count; i++) strokes.push(positions.getX(i), positions.getY(i), positions.getZ(i))
    edges.dispose()
    group.add(mesh)
    return mesh
  }
  install(stone, 'Excavations and courts', 0x94adbf)
  install(glass, 'Southern hall and sealed gates', 0x567996)
  install(trim, 'Arcades and dressed stone', 0xd4deea)
  const octagon: number[] = []
  tagSource(install(sanctuary, 'Octagon above the Foundation Stone', 0xd4a955, 10, octagon), 'even_hashtiyah')
  const gilding = new THREE.LineBasicMaterial({ color: 0xffc35a, transparent: true, depthWrite: false, fog: false })
  const ribs = new THREE.LineSegments(geometry(octagon), gilding)
  ribs.renderOrder = 2
  group.add(ribs)
  stairways.name = 'Southern steps and eight terrace approaches'
  stairways.material.color.setHex(0xb4c8da)
  stairways.material.transparent = true
  stairways.material.depthWrite = false
  surfaces.push(stairways.material)
  group.add(stairways)
  const ink = new THREE.LineBasicMaterial({ color: 0xbbe6ff, transparent: true, depthWrite: false })
  const edges = new THREE.LineSegments(geometry(outline), ink)
  edges.renderOrder = 2
  group.add(edges)
  return { surfaces, ink, gilding, limestone, mortar }
}

// Keep all plan guides on one datum, independent of the modern terrace.
function footprint(era: TempleEraId) {
  const lines: number[] = [], glow: number[] = []
  function segment(x: number, z: number, tx: number, tz: number) {
    const y = 0.08
    lines.push(x, y, z, tx, y, tz)
    const dx = x === tx ? 0.78 : 0, dz = z === tz ? 0.78 : 0
    glow.push(x - dx, y, z - dz, x + dx, y, z + dz, tx + dx, y, tz + dz,
      x - dx, y, z - dz, tx + dx, y, tz + dz, tx - dx, y, tz - dz)
  }
  function rect(west: number, east: number, halfWidth: number) {
    const x0 = (west - stoneX) * AMAH, x1 = (east - stoneX) * AMAH, half = halfWidth * AMAH
    for (const sign of [-1, 1]) {
      const z = sign * half
      const x = sign < 0 ? x0 : x1
      segment(x, -half, x, half)
      segment(x0, z, x1, z)
    }
  }
  const tent = era === 'mishkan' || era === 'shiloh'
  const layout = ERA_LAYOUT[era]
  rect(-HAR_HABAYIS.half, HAR_HABAYIS.half, HAR_HABAYIS.half)
  if ('courtyard' in layout) rect(layout.courtyard.x0, layout.courtyard.x1, layout.courtyard.z1)
  else if ('azarah' in layout) rect(layout.azarah.x0, layout.azarah.x1, layout.azarah.halfWidth)
  else if ('innerCourt' in layout) rect(layout.innerCourt.x0, layout.innerCourt.x1, layout.innerCourt.z1)
  else rect(...AZARAH.floor.x, AZARAH.floor.z[1])
  const [ax] = layout.altar
  const r = tent ? 2.5 : era === 'bayis_rishon' ? 10 : MIZBEACH_HAOLAH.widths[0] / 2
  rect(ax - r, ax + r, r)
  if (tent) rect(stoneX - 5, stoneX + 5, 5)
  else rect(...KODESH_HAKODASHIM.interior.x, KODESH_HAKODASHIM.interior.z[1])
  const anchor = KODESH_HAKODASHIM.evenHashtiyah
  rect(...anchor.x, anchor.z[1])
  return { lines: geometry(lines), glow: geometry(glow) }
}

export function buildPresentDayMount(getActiveTempleRoots: () => THREE.Object3D[]): PresentDayMountController {
  const group = tagSource(new THREE.Group(), 'har_habayis')
  group.name = 'Present-day Har HaBayis'
  group.visible = false
  const hidden = new Map<THREE.Object3D, boolean>()
  let mode: PresentDayMode = 'off'
  let opacity = 0.35
  let disposed = false

  function construct() {
    const photos = photographs(group)
    const architectureMaterials = architecture(group, photos.blocks)
    // Draw last so the sanctuary footprint remains legible under the dome.
    const gold = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }
    const line = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ ...gold, color: 0xffea88 }))
    const halo = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
      ...gold, color: 0xf18c05, side: THREE.DoubleSide, forceSinglePass: true,
    }))
    halo.renderOrder = 3
    line.renderOrder = 4
    group.add(halo, line)
    return { ...photos, ...architectureMaterials, line, halo, era: undefined as TempleEraId | undefined }
  }
  let model: ReturnType<typeof construct> | undefined

  function style() {
    if (!model) return
    const todayOnly = mode === 'present_only'
    const alpha = todayOnly ? 1 : opacity
    model.outside.opacity = model.inside.opacity = model.limestone.opacity = alpha
    model.inside.depthWrite = model.limestone.depthWrite = todayOnly
    // The surrounding hills predate the plaza. Replace their depth at the
    // exposed face so features behind the Kotel cannot show through it.
    model.limestone.depthFunc = todayOnly ? THREE.AlwaysDepth : THREE.LessEqualDepth
    model.gilding.depthTest = todayOnly
    model.gilding.opacity = Math.min(0.85, alpha * 1.8)
    model.mortar.opacity = alpha * 0.32
    for (const material of model.surfaces) material.opacity = alpha * 0.24
    model.ink.color.setHex(todayOnly ? 0x213b56 : 0x91c8ef)
    model.ink.opacity = alpha * 0.54
    // The comparison should survive even when the slider reaches zero.
    model.line.material.opacity = 1
    model.halo.material.opacity = 0.86
  }

  function restore() {
    for (const [root, visible] of hidden) root.visible = visible
    hidden.clear()
  }

  function setEra(era: TempleEraId) {
    if (disposed) return
    const layout = ERA_LAYOUT[era]
    // Early models use the thin paving beneath the Ark as the common datum.
    const floor = 'levels' in layout ? layout.levels.ulam :
      era === 'bayis_shlishi' ? KODESH_HAKODASHIM.center[1] : era === 'bayis_rishon' ? 0.08 : 0.04
    group.position.set(stoneX * AMAH, floor * AMAH, 0)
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
    if (!model || model.era === era || mode === 'off') return
    const next = footprint(era)
    model.line.geometry.dispose()
    model.halo.geometry.dispose()
    model.line.geometry = next.lines
    model.halo.geometry = next.glow
    model.era = era
  }

  return {
    group, setEra,
    getMode: () => mode,
    getOpacity: () => opacity,
    setOpacity(value) {
      if (disposed || !Number.isFinite(value)) return
      opacity = THREE.MathUtils.clamp(value, 0, 1)
      style()
    },
    setMode(next, era) {
      if (disposed) return
      mode = next
      group.visible = mode !== 'off'
      if (group.visible) model ??= construct()
      setEra(era)
      style()
    },
    dispose() {
      if (disposed) return
      disposed = true
      mode = 'off'
      restore()
      group.visible = false
      group.removeFromParent()
      for (const texture of model?.textures ?? []) texture.dispose()
      for (const child of group.children) {
        if (child instanceof THREE.InstancedMesh) child.dispose()
        if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
          child.geometry.dispose()
          child.material.dispose()
        }
      }
      group.clear()
      model = undefined
    },
  }
}
