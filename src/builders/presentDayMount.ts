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
    cameraAmos: { pos: [-637, 12, 345], target: [-489, -16, 277], fov: 54 },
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
    cameraAmos: { pos: [-35, 196, 122], target: [-124, 9, 0], fov: 50 },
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
    cameraAmos: { pos: [-641, 127, 763], target: [-350, -20, 509], fov: 58 },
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
    cameraAmos: { pos: [225, 22, -47], target: [125, -5, -112], fov: 42 },
  },
  {
    id: 'mount-comparison',
    en: {
      label: 'The 500 × 500 square and today’s Mount',
      detail: 'Gold traces the square in the model. Its eastern edge extends past today’s wall when the two plans share the stone as their anchor.',
      distanceNote: 'At 48 centimetres per amah, each side measures 240 metres.',
    },
    he: {
      label: 'ריבוע הר הבית לעומת המתחם כיום',
      detail: 'קווי הזהב מסמנים את הריבוע בדגם. כאשר מצמידים את שתי התכניות לפי אבן השתייה, צלעו המזרחית של הריבוע חורגת מן הכותל של ימינו.',
      distanceNote: 'לפי אמה של ארבעים ושמונה סנטימטרים, אורך כל צלע חמש מאות אמה, שהן מאתיים וארבעים מטרים.',
    },
    cameraAmos: { pos: [-120, 1170, 218], target: [-120, 0, 10], fov: 55 },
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

// Metres relative to the stone, with the upper terrace at y = 0. Approximate
// corners fit the four lengths independently of the historical square.
const [stoneX] = ERA_LAYOUT.sacredPoint
const lower = -4
const terraceX = 60
const terraceZ = 66
type Point = readonly [number, number]
const nw: Point = [-190, -235], ne: Point = [124.8, -224]
const sw: Point = [-170, 252.6], se: Point = [110, 246]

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

function architecture(group: THREE.Group) {
  const stone = new Batch(), glass = new Batch(), trim = new Batch()
  const outline: number[] = []
  const paving = new THREE.Shape()
  paving.moveTo(nw[0], -nw[1])
  for (const [x, z] of [ne, se, sw]) paving.lineTo(x, -z)
  const slab = new THREE.ExtrudeGeometry(paving, { depth: 24, bevelEnabled: false })
  stone.add(slab.rotateX(-Math.PI / 2), 0, lower - 24, 0)

  // Walk counterclockwise on the plan. Local +Z faces away from the Mount.
  function wall([x, z]: Point, [tx, tz]: Point) {
    const length = Math.hypot(tx - x, tz - z)
    const yaw = -Math.atan2(tz - z, tx - x)
    for (const batch of [stone, trim, glass]) batch.orient(x, z, yaw)
    stone.box(length / 2, lower - 24, 0.5, length, 27, 1.2)
    trim.box(length / 2, lower + 3, 0.5, length + 0.4, 0.36, 1.6)
    // Staggered joints drawn as linework. No hidden block faces in the slab.
    const frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
    const point = new THREE.Vector3()
    function vertex(u: number, v: number) {
      point.set(u, v, 1.14).applyMatrix4(frame)
      outline.push(point.x, point.y, point.z)
    }
    for (let row = 0; row < 25; row++) {
      const y = lower - 24 + row * 1.08
      vertex(0, y)
      vertex(length, y)
      for (let u = 2 + (row % 2) * 2.2; u < length; u += 4.4) {
        vertex(u, y)
        vertex(u, y + 1.08)
      }
    }
  }

  wall(nw, sw)
  stone.box(367, -24, 36, 85, 1, 70)
  stone.box(367, -25, 83, 108, 2, 24)
  // Seven courses of projecting ashlars at the prayer plaza.
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < 13; i++) {
      trim.box(341 + 4.3 * i + (row % 2) * 2, -23 + 1.08 * row, 1.28 - row * 0.016, 4.26, 1.045, 0.58)
    }
  }
  stone.box(332, -23, 15.7, 15, 9, 3)
  stone.arch(332, -14, 7.6, 6.5, 15, Math.PI / 2)
  stone.box(332, -7.22, 9, 15, 1.3, 16)
  for (let i = 0; i < 4; i++) {
    const reach = 0.9 + i * 0.72
    trim.box(469, -15 + i * 0.95, 1.1 + reach / 2, 15, 0.95, reach)
  }
  stone.box(464, -29, 14, 48, 1.1, 27)

  wall(sw, se)
  stone.box(107, -29, 21, 212, 1, 40)
  for (const [centre, count] of [[82, 2], [155, 3]]) {
    for (let i = 0; i < count; i++) {
      const x = centre + (i - (count - 1) / 2) * 5.6
      glass.box(x, -22, 1.24, 5, 6, 0.32)
      trim.arch(x, -16, 1.5, 2.5, 0.75)
    }
    for (let i = 0; i < 30; i++) {
      const run = i % 2 ? 0.44 : 0.96
      const start = Math.floor(i / 2) * 1.4 + (i % 2 ? 0.96 : 0)
      stone.box(centre, -28, 1.5 + start + run / 2, count === 2 ? 65 : 23, 6 - i * 0.2, run)
    }
  }
  wall(se, ne)
  stone.box(301, -14, 1.8, 20, 17, 8)
  trim.box(301, 3, 1.8, 21, 0.65, 9)
  for (const x of [296.9, 305.1]) {
    glass.box(x, -13, 5.89, 7.4, 8, 0.25)
    trim.arch(x, -5, 6.1, 3.7, 1)
    for (const dx of [-3.85, 3.85]) trim.box(x + dx, -13, 6.12, 0.48, 8, 0.85)
  }
  wall(ne, nw)
  for (const batch of [stone, glass, trim]) batch.orient()

  stone.box(0, lower, 0, terraceX * 2, -lower, terraceZ * 2)
  // Three western, two northern, two southern and one eastern staircase.
  const stairways = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), 8 * 20)
  const matrix = new THREE.Matrix4()
  let step = 0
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
  for (const z of [-44, 0, 44]) staircase(-terraceX, z, -Math.PI / 2, 3)
  for (const x of [-31, 12]) staircase(x, -terraceZ, Math.PI, 3)
  for (const x of [0, 39]) staircase(x, terraceZ, 0, 4)
  staircase(terraceX, 0, Math.PI / 2, 5)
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
  glass.box(0, lower, 202, 58, 12, 78)
  glass.box(0, 8, 202, 11, 3, 78)
  for (let i = -3; i <= 3; i++) {
    trim.arch(i * 8, 2, 159, 3.72, 3)
    trim.box(i * 8 - 4, lower, 159, 0.6, 6, 3)
  }
  trim.box(28, lower, 159, 0.6, 6, 3)
  glass.add(new THREE.CylinderGeometry(8.6, 8.6, 5, 24), 0, 13.5, 222)
  dome(glass, 222, 16, 8.6, 8.8)

  const surfaces: THREE.MeshLambertMaterial[] = []
  function install(batch: Batch, name: string, color: number, threshold = 25) {
    const material = new THREE.MeshLambertMaterial({ color })
    surfaces.push(material)
    const mesh = new THREE.Mesh(batch.finish(), material)
    mesh.name = name
    const edges = new THREE.EdgesGeometry(mesh.geometry, threshold)
    const positions = edges.getAttribute('position')
    for (let i = 0; i < positions.count; i++) outline.push(positions.getX(i), positions.getY(i), positions.getZ(i))
    edges.dispose()
    group.add(mesh)
    return mesh
  }
  install(stone, 'Retaining walls, excavations and courts', 0x94adbf)
  install(glass, 'Southern hall and sealed gates', 0x567996)
  install(trim, 'Arcades and dressed stone', 0xd4deea)
  tagSource(install(sanctuary, 'Octagon above the Foundation Stone', 0x628eb0, 9), 'even_hashtiyah')
  stairways.name = 'Eight stepped approaches'
  stairways.material.color.setHex(0xb4c8da)
  surfaces.push(stairways.material)
  group.add(stairways)
  const ink = new THREE.LineBasicMaterial({ color: 0xbbe6ff, transparent: true, depthWrite: false })
  const edges = new THREE.LineSegments(geometry(outline), ink)
  edges.renderOrder = 2
  group.add(edges)
  return { surfaces, ink }
}

// Split at the terrace edge so that the court and altar follow both levels.
// Preserve the full square even where its east side falls outside the trapezoid.
function footprint(era: TempleEraId) {
  const lines: number[] = [], glow: number[] = []
  function segment(x: number, z: number, tx: number, tz: number) {
    const y = Math.abs(x + tx) <= 2 * terraceX && Math.abs(z + tz) <= 2 * terraceZ ? 0.08 : lower + 0.08
    lines.push(x, y, z, tx, y, tz)
    const dx = x === tx ? 0.52 : 0, dz = z === tz ? 0.52 : 0
    glow.push(x - dx, y, z - dz, x + dx, y, z + dz, tx + dx, y, tz + dz,
      x - dx, y, z - dz, tx + dx, y, tz + dz, tx - dx, y, tz - dz)
  }
  function rect(west: number, east: number, halfWidth: number) {
    const x0 = (west - stoneX) * AMAH, x1 = (east - stoneX) * AMAH, half = halfWidth * AMAH
    for (const sign of [-1, 1]) {
      const z = sign * half
      const x = sign < 0 ? x0 : x1
      segment(x, -half, x, half)
      if (x0 < terraceX && x1 > terraceX && half < terraceZ) {
        segment(x0, z, terraceX, z)
        segment(terraceX, z, x1, z)
        lines.push(terraceX, lower, z, terraceX, 0, z)
      } else segment(x0, z, x1, z)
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
    const architectureMaterials = architecture(group)
    // Draw last so the sanctuary footprint remains legible under the dome.
    const gold = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }
    const line = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ ...gold, color: 0xffdf73 }))
    const halo = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
      ...gold, color: 0xffad22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, forceSinglePass: true,
    }))
    halo.renderOrder = 3
    line.renderOrder = 4
    group.add(halo, line)
    return { ...architectureMaterials, line, halo, era: undefined as TempleEraId | undefined }
  }
  let model: ReturnType<typeof construct> | undefined

  function style() {
    if (!model) return
    const solid = mode === 'present_only'
    for (const material of model.surfaces) {
      // Three compiles the opaque path with a forced fragment alpha of one.
      if (material.transparent === solid) material.needsUpdate = true
      material.transparent = !solid
      material.opacity = solid ? 1 : opacity
      material.depthWrite = solid
      material.polygonOffset = true
      material.polygonOffsetFactor = solid ? 1 : -1
      material.polygonOffsetUnits = solid ? 2 : -2
    }
    model.ink.color.setHex(solid ? 0x243f5d : 0xbbe6ff)
    model.ink.opacity = solid ? 0.64 : Math.min(1, opacity * 1.9)
    model.line.material.opacity = solid ? 1 : opacity * 0.85
    model.halo.material.opacity = solid ? 0.48 : opacity * 0.25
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
