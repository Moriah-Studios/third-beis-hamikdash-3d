import { AMAH, DUCHAN, HEICHAL, INSTRUMENTS, KIYOR, KODESH_HAKODASHIM, MIZBEACH_HAOLAH, WATER_PATH, type Vec3 } from '../data/dimensions'
import { ERA_LAYOUT, type TempleEraId } from '../data/eras'
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } from '../data/herodianMount'
import { gradedTerrainHeightAt, terrainHeightAt } from './scene'
import { FESTIVAL_SITES, type FestivalAudioCue } from '../data/events'
import { isHolyDayNow } from '../data/sequences'
import type { AudioBusName, AudioEngine, ReverbPreset } from './audioEngine'
import { AMAH_STANDARDS, templeAmosToWorldMeters, worldMetersToTempleAmos } from '../data/units'

export type CameraPosition = { x: number; y: number; z: number }

export interface TempleAudioUpdateOptions {
  era?: TempleEraId
  stageId?: string | null
  cue?: FestivalAudioCue | null
  festivalId?: string | null
  insideSanctuary?: boolean
  inTunnel?: boolean
  existingPlatformOn?: boolean
  todayOverlay?: boolean
  dayOfWeek?: number
  studioActive?: boolean
}

type AcousticZone = 'devir' | 'heichal' | 'tunnel' | 'kotel' | 'valley' | 'courtyard'

/**
 * Two frames meet in the sound scene.
 * - `temple`: canonical Temple amos. Everything drawn under `temples` (the House, altar, spring, duchan, the
 *   earlier eras and their Herodian Mount) is scaled by the amah standard about the Even HaShtiyah line.
 * - `survey`: world metres / AMAH. Scene siblings placed by the survey (Kotel plaza, the present-day platform)
 *   keep their place at every amah standard.
 */
type AudioFrame = 'temple' | 'survey'

/** The listener in canonical Temple amos, for a world camera and the drawn Temple's scale (`temples.scale`). */
export function templeAudioListenerAmos(cameraMeters: CameraPosition, amahScale = 1): Vec3 {
  return worldMetersToTempleAmos(cameraMeters.x, cameraMeters.y, cameraMeters.z, amahScale)
}

/** World metres of an emitter given in amos of `frame`, so that it and the listener share one frame. */
export function templeAudioEmitterMeters([x, y, z]: Vec3, amahScale = 1, frame: AudioFrame = 'temple'): Vec3 {
  return frame === 'survey' ? [x * AMAH, y * AMAH, z * AMAH] : templeAmosToWorldMeters(x, y, z, amahScale)
}

const ROOT_HZ = 146.83 // D3
const FIFTH = 3 / 2

/** Semitones above ROOT_HZ. */
const pitch = (semitones: number): number => ROOT_HZ * 2 ** (semitones / 12)
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))
const clamp01 = (v: number): number => clamp(v, 0, 1)
const falloff = (distance: number, radius: number): number => 1 / (1 + (distance / radius) ** 2)

/**
 * Seven distinct Shir Shel Yom Levitical harp motifs (Tamid 7:4), indexed 0 (Sunday) .. 6 (Shabbos).
 * Values are semitones above D4 (`ROOT_HZ * 2`).
 */
const SHIR_SHEL_YOM_MOTIFS: readonly (readonly number[])[] = [
  // 0 Sunday · Psalm 24 — L'Hashem HaAretz U'Meloah (majestic ascending creation)
  [0, 4, 7, 12, 11, 7, 9, 7, 4, 2, 0, 7],
  // 1 Monday · Psalm 48 — Gadol Hashem U'Mehulal Me'od (regal peaks of Zion)
  [0, 7, 12, 14, 12, 9, 7, 5, 7, 12, 7, 0],
  // 2 Tuesday · Psalm 82 — Elokim Nitzav BaAdas E-l (solemn Phrygian gravity)
  [0, 1, 4, 5, 7, 5, 4, 1, 0, -2, 0, 4],
  // 3 Wednesday · Psalm 94 — E-l Nekamos Hashem (intense minor resolution)
  [0, 3, 7, 8, 7, 3, 5, 3, 2, 0, -2, 0],
  // 4 Thursday · Psalm 81 — Harninu L'Elokim Uzenu (joyful harp & timbrel cadence)
  [0, 7, 10, 12, 10, 7, 5, 7, 10, 12, 15, 12],
  // 5 Friday · Psalm 93 — Hashem Malach Ge'us Lavesh (flowing waters & sovereignty)
  [0, 2, 5, 7, 12, 10, 7, 5, 4, 2, 0, -5],
  // 6 Shabbos · Psalm 92 — Mizmor Shir L'Yom HaShabbos (serene luminous contemplation)
  [0, 7, 12, 16, 14, 12, 9, 7, 5, 4, 2, 0],
]

/** Yom Kippur Bigdei Zahav stages — ONLY these carry the 72 golden pa'amonim bells. */
const BIGDEI_ZAHAV_STAGES = new Set([
  'morning_tamid',
  'torah_musaf',
  'evening_lamps',
])

/** Yom Kippur Bigdei Lavan stages — stark silence, zero golden bells. */
const BIGDEI_LAVAN_STAGES = new Set([
  'white_linen',
  'first_viduy',
  'confession_goat',
  'goat_lottery',
  'inner_ketores',
  'short_prayer',
  'hazaos_par',
  'hazaos_sair',
  'hazaos',
  'azazel',
  'retrieve_vessels',
])

/** Extended Ezekiel 47 spring path starting from the House threshold (x = -72) through WATER_PATH. */
const EZEKIEL_SPRING_PATH: readonly Vec3[] = [
  [-72, 9.95, 3],
  ...WATER_PATH,
]

const WATER_POINTS: Record<TempleEraId, Vec3> = {
  mishkan: ERA_LAYOUT.mishkan.kiyor,
  givon: ERA_LAYOUT.givon.kiyor,
  shiloh: ERA_LAYOUT.shiloh.kiyor,
  bayis_rishon: ERA_LAYOUT.bayis_rishon.sea,
  bayis_sheni_ezra: ERA_LAYOUT.bayis_sheni_ezra.kiyor,
  bayis_sheni: ERA_LAYOUT.bayis_sheni.kiyor,
  bayis_shlishi: KIYOR.position,
}

const wing = DUCHAN.wings[1]!
const DUCHAN_X = (wing.x[0] + wing.x[1]) / 2
const DUCHAN_Z = (wing.z[0] + wing.z[1]) / 2

const isTentEra = (era: TempleEraId): boolean => era === 'mishkan' || era === 'shiloh' || era === 'givon'
const isSecondTemple = (era: TempleEraId): boolean => era === 'bayis_sheni_ezra' || era === 'bayis_sheni'

// Match presentDayMount.prayerLevel, converting the local metre slope to world amos.
const KOTEL_X = -346
const KOTEL_Y = (-2 - 16.8 - 2.4 * clamp01((HERODIAN_AMOS.bend[0] - KOTEL_X) * AMAH / 84)) / AMAH

// Match templeEras.buildMikveh: the terrace sits above the highest sampled grade.
function ophelBasin(anchor: readonly [number, number], u: number, d: number, width: number, length: number,
  scale?: number, pool = false): Vec3 {
  if (scale === 1 && anchor === HERODIAN_AMOS.doubleGate) d += 3.5
  const c = Math.cos(HERODIAN_WALLS_AMOS.southYaw)
  const s = Math.sin(HERODIAN_WALLS_AMOS.southYaw)
  const x = anchor[0] + u * c + d * s
  const z = anchor[1] - u * s + d * c
  let high = -Infinity
  for (let row = 0; row <= 12; row++) {
    for (let col = 0; col <= 10; col++) {
      const du = (col / 5 - 1) * (width / 2 + 1.75)
      const dd = (row / 6 - 1) * (length / 2 + 1.75)
      const [wx, , wz] = templeAmosToWorldMeters(x + du * c + dd * s, 0, z - du * s + dd * c, scale)
      high = Math.max(high, scale ? gradedTerrainHeightAt(wx, wz) / scale : terrainHeightAt(wx, wz))
    }
  }
  // The open and vaulted baths have steps at one end. Centre the sound
  // over the water rectangle, clear of the exposed upper treads.
  const offset = pool ? 0 : (0.09 - 0.33 * length) / 2
  return [x + offset * s, high / AMAH + 3.4 + 0.15 - 1.65, z + offset * c]
}

let ophelBasins: { scale: number; points: Vec3[] } | undefined
function mikvaos(scale: number): Vec3[] {
  if (ophelBasins?.scale === scale) return ophelBasins.points
  const { doubleGate, tripleGate } = HERODIAN_AMOS
  const large = scale === AMAH_STANDARDS.chazon_ish.meters / AMAH
  const points = scale === 1 ? [
    ophelBasin(doubleGate, -38, 48, 6.2, 9.2, scale),
    ophelBasin(doubleGate, -10, 49, 6.6, 9.6, scale),
    ophelBasin(doubleGate, 18, 48, 6.2, 9.2, scale),
    ophelBasin(tripleGate, -16, 48, 6, 8.8, scale),
    ophelBasin(tripleGate, 15, 49, 6.2, 9.2, scale),
  ] : [
    ophelBasin(doubleGate, -91, large ? 64 : 98, 6.2, 9.2, scale),
    ophelBasin(doubleGate, -76, large ? 54 : 87, 6.6, 9.6, scale),
    ophelBasin(doubleGate, 76, 61, 6.2, 9.2, scale),
    ophelBasin(tripleGate, -36, 58, 6, 8.8, scale),
    ophelBasin(tripleGate, 36, 49, 6.2, 9.2, scale),
  ]
  // The large pool and vaulted mikveh share one geometry across all scales.
  points.push(ophelBasin(doubleGate, 88, 30, 25, 20, undefined, true), ophelBasin(doubleGate, 111, 30, 6.2, 10.4))
  ophelBasins = { scale, points }
  return points
}

type SpringSample = { point: [number, number, number]; distance: number; progress: number }

function closestPointOnSpring(x: number, y: number, z: number, out: SpringSample): SpringSample {
  let nearest = Infinity
  let bestX = EZEKIEL_SPRING_PATH[0]![0]
  let bestY = EZEKIEL_SPRING_PATH[0]![1]
  let bestZ = EZEKIEL_SPRING_PATH[0]![2]
  for (let i = 1; i < EZEKIEL_SPRING_PATH.length; i++) {
    const [ax, ay, az] = EZEKIEL_SPRING_PATH[i - 1]!
    const [bx, by, bz] = EZEKIEL_SPRING_PATH[i]!
    const dx = bx - ax
    const dy = by - ay
    const dz = bz - az
    const lenSq = dx * dx + dy * dy + dz * dz
    const t = lenSq > 1e-6 ? clamp01(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / lenSq) : 0
    const px = ax + dx * t
    const py = ay + dy * t
    const pz = az + dz * t
    const dist = Math.hypot(x - px, y - py, z - pz)
    if (dist < nearest) {
      nearest = dist
      bestX = px
      bestY = py
      bestZ = pz
    }
  }
  // Progress 0 at House threshold (x = -72) -> 1 past East Gate into the healing river (x >= 240).
  out.progress = clamp01((bestX + 72) / (240 + 72))
  out.distance = nearest
  out.point[0] = bestX
  out.point[1] = bestY
  out.point[2] = bestZ
  return out
}

function inSanctuaryBounds(era: TempleEraId, x: number, y: number, z: number): boolean {
  if (isTentEra(era)) {
    const { tent } = ERA_LAYOUT.mishkan
    return x >= tent.x0 && x <= tent.x1 && Math.abs(z) <= tent.halfWidth && y >= 0 && y <= tent.height
  }
  const hall = HEICHAL.interior
  const inner = KODESH_HAKODASHIM.interior
  const east = era === 'bayis_rishon' ? -74 : isSecondTemple(era) ? -73 : hall.x[1]
  const floor = era === 'bayis_rishon' ? 0 : isSecondTemple(era) ? ERA_LAYOUT.bayis_sheni.levels.ulam : hall.y[0]
  const height = era === 'bayis_sheni_ezra'
    ? 30
    : x <= inner.x[1]
      ? 20
      : era === 'bayis_rishon'
        ? ERA_LAYOUT.bayis_rishon.house.height
        : 40
  return x >= inner.x[0] && x <= east && Math.abs(z) <= hall.z[1] && y >= floor && y <= floor + height
}

function inDevirBounds(era: TempleEraId, x: number, y: number, z: number): boolean {
  if (isTentEra(era)) {
    const { tent, parochesX } = ERA_LAYOUT.mishkan
    return x >= tent.x0 && x <= parochesX && Math.abs(z) <= tent.halfWidth && y >= 0 && y <= tent.height
  }
  const inner = KODESH_HAKODASHIM.interior
  const floor = era === 'bayis_rishon' ? 0 : isSecondTemple(era) ? ERA_LAYOUT.bayis_sheni.levels.ulam : inner.y[0]
  return x >= inner.x[0] && x <= inner.x[1] && Math.abs(z) <= inner.z[1] && y >= floor && y <= floor + 20
}

// ---------------------------------------------------------------------------
// Audio Graph Helpers
// ---------------------------------------------------------------------------

function makeGain(ctx: AudioContext, output: AudioNode, value = 0): GainNode {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(output)
  return node
}

function makeFilter(
  ctx: AudioContext,
  output: AudioNode,
  type: BiquadFilterType,
  hz: number,
  q = 0.72,
): BiquadFilterNode {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = hz
  node.Q.value = q
  node.connect(output)
  return node
}

function safeDisconnect(nodes: readonly AudioNode[]): void {
  for (const n of nodes) {
    try { n.disconnect() } catch { /* already disconnected */ }
  }
}

// ---------------------------------------------------------------------------
// Continuous Ambient + 3D Spatial Graph (Shared AudioEngine, Zero Duplicate Contexts)
// ---------------------------------------------------------------------------

interface AmbientGraph {
  readonly sources: AudioScheduledSourceNode[]
  readonly nodes: AudioNode[]
  readonly windGain: GainNode
  readonly windLowFilter: BiquadFilterNode
  readonly windGustGain: GainNode
  readonly windGustFilter: BiquadFilterNode
  readonly windGustLfoDepth: GainNode
  readonly clothGain: GainNode
  readonly fireGain: GainNode
  readonly firePanner: PannerNode
  readonly fireRevSend: GainNode
  readonly waterGain: GainNode
  readonly waterFilter: BiquadFilterNode
  readonly waterShimmerDepth: GainNode
  readonly waterRiverGain: GainNode
  readonly waterRiverFilter: BiquadFilterNode
  readonly waterPanner: PannerNode
  readonly waterRevSend: GainNode
  readonly musicGain: GainNode
  readonly signalPanner: PannerNode
  readonly musicPanner: PannerNode
  readonly musicRevSend: GainNode
  readonly crowdGain: GainNode
  readonly kotelGain: GainNode
  readonly crowdPanner: PannerNode
  readonly crowdRevSend: GainNode
  readonly heichalGain: GainNode
  readonly heichalWarmFilter: BiquadFilterNode
  readonly heichalRevSend: GainNode
  readonly menorahGain: GainNode
  readonly ketoresShimmerGain: GainNode
  readonly devirGain: GainNode
  readonly tunnelGain: GainNode
  readonly tunnelRevSend: GainNode
  readonly tunnelMurmurGain: GainNode
}

function createAmbientGraph(engine: AudioEngine): AmbientGraph {
  const ctx = engine.ctx
  const now = ctx.currentTime
  const sources: AudioScheduledSourceNode[] = []
  const nodes: AudioNode[] = []

  const track = <T extends AudioNode>(n: T): T => {
    nodes.push(n)
    return n
  }

  const loopNoise = (buf: AudioBuffer, dest: AudioNode, offset: number): AudioBufferSourceNode => {
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.connect(dest)
    src.start(now, offset % Math.max(0.5, buf.duration - 0.1))
    sources.push(src)
    nodes.push(src)
    return src
  }

  const loopOsc = (hz: number, type: OscillatorType, dest: AudioNode | AudioParam): OscillatorNode => {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = hz
    osc.connect(dest as AudioNode)
    osc.start(now)
    sources.push(osc)
    nodes.push(osc)
    return osc
  }

  // 1. Wind + Desert/Highland Gusts -> ambient bus
  const windGain = track(makeGain(ctx, engine.buses.ambient, 0))
  const windLowFilter = track(makeFilter(ctx, windGain, 'lowpass', 210, 0.7))
  loopNoise(engine.pinkNoise, windLowFilter, 0.4)

  const windGustGain = track(makeGain(ctx, windGain, 0.35))
  const windGustFilter = track(makeFilter(ctx, windGustGain, 'bandpass', 380, 1.35))
  loopNoise(engine.pinkNoise, windGustFilter, 2.7)
  const windGustLfoDepth = track(ctx.createGain())
  windGustLfoDepth.gain.value = 110
  windGustLfoDepth.connect(windGustFilter.frequency)
  loopOsc(0.085, 'sine', windGustLfoDepth)

  // 2. Tent-cloth woven fabric flutter (Mishkan & Shiloh) -> ambient bus
  const clothGain = track(makeGain(ctx, engine.buses.ambient, 0))
  const clothMod = track(makeGain(ctx, clothGain, 0.75))
  const clothFilter = track(makeFilter(ctx, clothMod, 'bandpass', 270, 1.5))
  loopNoise(engine.pinkNoise, clothFilter, 4.1)
  const clothLfoDepth = track(ctx.createGain())
  clothLfoDepth.gain.value = 0.28
  clothLfoDepth.connect(clothMod.gain)
  loopOsc(1.65, 'sine', clothLfoDepth)

  // 3. Mizbeach HaOlah 3D spatial fire emitter -> ambient bus + courtyard reverb
  const firePanner = track(engine.createPanner({ refDistance: 9, rolloffFactor: 0.75 }))
  firePanner.connect(engine.buses.ambient)
  const fireRevSend = track(makeGain(ctx, engine.reverbs.courtyard, 0.22))
  firePanner.connect(fireRevSend)
  const fireGain = track(makeGain(ctx, firePanner, 0))
  const fireFilter = track(makeFilter(ctx, fireGain, 'lowpass', 430, 0.72))
  loopNoise(engine.pinkNoise, fireFilter, 0.0)

  // 4. Water (Kiyor / Molten Sea / Ezekiel 47 Living Spring / Southern Mikva'os) 3D spatial emitter
  const waterPanner = track(engine.createPanner({ refDistance: 7.5, rolloffFactor: 0.8 }))
  waterPanner.connect(engine.buses.ambient)
  const waterRevSend = track(makeGain(ctx, engine.reverbs.courtyard, 0.26))
  waterPanner.connect(waterRevSend)

  const waterGain = track(makeGain(ctx, waterPanner, 0))
  const waterFilter = track(makeFilter(ctx, waterGain, 'bandpass', 1700, 0.9))
  loopNoise(engine.pinkNoise, waterFilter, 3.8)
  const waterShimmerDepth = track(ctx.createGain())
  waterShimmerDepth.gain.value = 340
  waterShimmerDepth.connect(waterFilter.frequency)
  loopOsc(0.32, 'sine', waterShimmerDepth)

  const waterRiverGain = track(makeGain(ctx, waterPanner, 0))
  const waterRiverFilter = track(makeFilter(ctx, waterRiverGain, 'lowpass', 360, 0.75))
  loopNoise(engine.pinkNoise, waterRiverFilter, 1.9)

  // 5. Levi'im Duchan / Nikanor 15-steps 3D spatial music emitter -> music bus + courtyard reverb
  const musicPanner = track(engine.createPanner({ refDistance: 11, rolloffFactor: 0.65 }))
  musicPanner.connect(engine.buses.music)
  const signalPanner = track(engine.createPanner({ refDistance: 11, rolloffFactor: 0.65 }))
  signalPanner.connect(engine.buses.music)
  const musicRevSend = track(makeGain(ctx, engine.reverbs.courtyard, 0.36))
  musicPanner.connect(musicRevSend)
  const musicGain = track(makeGain(ctx, musicPanner, 0))

  // 6. Har HaBayis Courtyard Crowd & Kotel Prayer Murmur 3D spatial emitter -> ambient bus + courtyard reverb
  const crowdPanner = track(engine.createPanner({ refDistance: 14, rolloffFactor: 0.65 }))
  crowdPanner.connect(engine.buses.ambient)
  const crowdRevSend = track(makeGain(ctx, engine.reverbs.courtyard, 0.24))
  crowdPanner.connect(crowdRevSend)

  const crowdGain = track(makeGain(ctx, crowdPanner, 0))
  const crowdLow = track(makeFilter(ctx, crowdGain, 'bandpass', 340, 1.9))
  const crowdMid = track(makeFilter(ctx, crowdGain, 'bandpass', 760, 2.2))
  loopNoise(engine.pinkNoise, crowdLow, 1.1)
  loopNoise(engine.pinkNoise, crowdMid, 4.7)
  const crowdSwell = track(ctx.createGain())
  crowdSwell.gain.value = 95
  crowdSwell.connect(crowdMid.frequency)
  loopOsc(0.27, 'sine', crowdSwell)

  const kotelGain = track(makeGain(ctx, crowdPanner, 0))
  const kotelVoiceA = track(makeFilter(ctx, kotelGain, 'bandpass', 245, 2.8))
  const kotelVoiceB = track(makeFilter(ctx, kotelGain, 'bandpass', 560, 3.1))
  loopNoise(engine.pinkNoise, kotelVoiceA, 2.2)
  loopNoise(engine.pinkNoise, kotelVoiceB, 5.0)
  const kotelSway = track(ctx.createGain())
  kotelSway.gain.value = 55
  kotelSway.connect(kotelVoiceB.frequency)
  loopOsc(0.42, 'sine', kotelSway)

  // 7. Heichal Interior Sanctuary (warm tall-hall reverb + Menorah oil warmth + Ketores shimmer)
  const heichalGain = track(makeGain(ctx, engine.buses.ambient, 0))
  const heichalRevSend = track(makeGain(ctx, engine.reverbs.heichal, 0.72))
  heichalGain.connect(heichalRevSend)
  const heichalWarmFilter = track(makeFilter(ctx, heichalGain, 'lowpass', 1100, 0.7))
  loopOsc(ROOT_HZ, 'sine', heichalWarmFilter)
  loopOsc(ROOT_HZ * FIFTH, 'sine', track(makeGain(ctx, heichalWarmFilter, 0.38)))
  loopOsc(ROOT_HZ * 2.002, 'sine', track(makeGain(ctx, heichalWarmFilter, 0.14)))

  const menorahGain = track(makeGain(ctx, heichalGain, 0))
  const menorahFilter = track(makeFilter(ctx, menorahGain, 'lowpass', 310, 0.85))
  loopNoise(engine.pinkNoise, menorahFilter, 3.1)

  const ketoresShimmerGain = track(makeGain(ctx, heichalGain, 0))
  const ketoresFilter = track(makeFilter(ctx, ketoresShimmerGain, 'bandpass', 2650, 3.4))
  loopNoise(engine.whiteNoise, ketoresFilter, 0.3)

  // 8. Devir (Kodesh HaKodashim) — near-silent pure sub-harmonic sacred stillness
  const devirGain = track(makeGain(ctx, engine.buses.ambient, 0))
  const devirRevSend = track(makeGain(ctx, engine.reverbs.heichal, 0.32))
  devirGain.connect(devirRevSend)
  loopOsc(ROOT_HZ * 0.5, 'sine', devirGain)
  loopOsc(ROOT_HZ, 'sine', track(makeGain(ctx, devirGain, 0.22)))

  // 9. Huldah Subterranean Tunnel — damp vault air + faint echoing pilgrim murmur through tunnel reverb
  const tunnelGain = track(makeGain(ctx, engine.buses.ambient, 0))
  const tunnelRevSend = track(makeGain(ctx, engine.reverbs.tunnel, 0.85))
  tunnelGain.connect(tunnelRevSend)
  const tunnelVaultLow = track(makeFilter(ctx, tunnelGain, 'bandpass', 135, 1.9))
  const tunnelVaultDamp = track(makeFilter(ctx, tunnelGain, 'bandpass', 490, 2.4))
  loopNoise(engine.pinkNoise, tunnelVaultLow, 0.9)
  loopNoise(engine.pinkNoise, tunnelVaultDamp, 3.4)

  const tunnelMurmurGain = track(makeGain(ctx, engine.reverbs.tunnel, 0))
  const tunnelMurmurFilter = track(makeFilter(ctx, tunnelMurmurGain, 'bandpass', 420, 2.6))
  loopNoise(engine.pinkNoise, tunnelMurmurFilter, 5.2)

  return {
    sources,
    nodes,
    windGain,
    windLowFilter,
    windGustGain,
    windGustFilter,
    windGustLfoDepth,
    clothGain,
    fireGain,
    firePanner,
    fireRevSend,
    waterGain,
    waterFilter,
    waterShimmerDepth,
    waterRiverGain,
    waterRiverFilter,
    waterPanner,
    waterRevSend,
    musicGain,
    signalPanner,
    musicPanner,
    musicRevSend,
    crowdGain,
    kotelGain,
    crowdPanner,
    crowdRevSend,
    heichalGain,
    heichalWarmFilter,
    heichalRevSend,
    menorahGain,
    ketoresShimmerGain,
    devirGain,
    tunnelGain,
    tunnelRevSend,
    tunnelMurmurGain,
  }
}

// ---------------------------------------------------------------------------
// Festival Synthesis (All 12 FestivalAudioCue types, enriched by festivalId & stageId)
// ---------------------------------------------------------------------------

interface NoteSpec {
  hz: number
  at: number
  length: number
  level: number
  attack?: number
  release?: number
}

interface Motion {
  rate: number
  depth: number
}

const TIMBRES = {
  horn: [1, 0.82, 0.66, 0.5, 0.3, 0.2, 0.12, 0.08, 0.05],
  trumpet: [0.7, 1, 0.9, 0.72, 0.6, 0.44, 0.34, 0.24, 0.17, 0.11],
  flute: [1, 0.2, 0.11, 0.03],
  string: [1, 0.46, 0.3, 0.14, 0.09, 0.05],
  throat: [1, 0.74, 0.6, 0.46, 0.36, 0.29, 0.23, 0.18, 0.14, 0.11, 0.08, 0.06],
  bell: [1, 0.35, 0.62, 0.18, 0.42, 0.14],
} as const
type Timbre = keyof typeof TIMBRES

const HARP = [0, 7, 12, 16, 19, 16, 12, 7, 5, 12, 17, 21, 24, 21, 17, 12, 7, 14, 19, 23, 26, 23, 19, 14, 0, 7, 12, 16, 19, 24, 19, 16]
const DANCE = [24, null, 28, 31, null, 28, 26, null, 24, 26, 28, null, 29, 28, 26, null]
const PASTORAL = [[19, 1.1], [21, 0.45], [24, 1.5], [21, 0.5], [19, 0.9], [16, 1.6], [null, 0.8], [17, 0.5], [19, 0.5], [21, 1.2], [19, 0.6], [16, 0.6], [14, 0.8], [12, 2.1], [null, 1.6]] as const
const HALLEL = [0, 2, 4, 5, 7, 5, 4, 2, 0, -3, 0, 2, 4, 2, 0, 0]
const VERSE = [0, 0, 2, 2, 3, 2, 2, 0, null, null, 2, 3, 5, 3, 2, 2, 0, -2, 0, null, null, null]
const VOWELS = [[640, 1150], [430, 1850], [390, 820], [520, 1500]] as const

function festivalBusForCue(cue: FestivalAudioCue): AudioBusName {
  // 'fast_trumpets' (Mishnah Rosh Hashanah 3:3–4) is music like 'shofar' and 'trumpets', so it takes the courtyard reverb below.
  // 'mortar_rhythm' (Kerisos 6b) is the sound of bronze and wood in a workroom, so it is an effect, not music.
  return cue === 'water' || cue === 'night_fire' || cue === 'pyre' || cue === 'wind' || cue === 'crowd' || cue === 'mortar_rhythm'
    ? 'sfx'
    : 'music'
}

class FestivalScene {
  private readonly ctx: AudioContext
  private readonly out: GainNode
  private readonly revSend?: GainNode
  private readonly bedSources: AudioScheduledSourceNode[] = []
  private readonly bedNodes: AudioNode[] = []
  private readonly waves = new Map<Timbre, PeriodicWave>()
  private cleanupTimer: number | null = null
  private stopped = false
  private next: number
  private nextPop: number
  private step = 0

  constructor(
    private readonly engine: AudioEngine,
    private readonly cue: FestivalAudioCue,
    private readonly festivalId: string | null,
    private readonly stageId: string | null,
  ) {
    this.ctx = engine.ctx
    const now = this.ctx.currentTime
    const bus = festivalBusForCue(cue)
    this.out = makeGain(this.ctx, engine.buses[bus], 0)
    this.out.gain.setTargetAtTime(0.68, now, 0.42)
    this.next = now + 0.32
    this.nextPop = now

    const reverbTarget: ReverbPreset | null =
      bus === 'music' || cue === 'mortar_rhythm'
        ? 'courtyard'
        : stageId === 'chanukah_menorah_miracle' || stageId === 'chanukah_cruse_of_oil'
          ? 'heichal'
          : stageId === 'kh_mekudash' || stageId === 'sukkos_nisuch_hamayim' || stageId === 'sukkos_hoshanos'
            ? 'courtyard'
            : null

    if (reverbTarget) {
      this.revSend = makeGain(this.ctx, engine.reverbs[reverbTarget], bus === 'music' ? 0.48 : 0.32)
      this.out.connect(this.revSend)
    }

    this.startBeds()
  }

  stop(immediate = false, onCleaned?: () => void): void {
    if (this.stopped) {
      if (immediate) {
        if (this.cleanupTimer !== null) {
          window.clearTimeout(this.cleanupTimer)
          this.cleanupTimer = null
        }
        const now = this.ctx.currentTime
        this.out.gain.cancelScheduledValues(now)
        this.out.gain.setValueAtTime(0, now)
        for (const s of this.bedSources) {
          try { s.stop(now) } catch { /* already stopped */ }
        }
        this.disconnectBeds()
        onCleaned?.()
      }
      return
    }
    this.stopped = true
    if (this.cleanupTimer !== null) {
      window.clearTimeout(this.cleanupTimer)
      this.cleanupTimer = null
    }
    const now = this.ctx.currentTime
    this.out.gain.cancelScheduledValues(now)
    if (immediate) {
      this.out.gain.setValueAtTime(0, now)
      for (const s of this.bedSources) {
        try { s.stop(now) } catch { /* already stopped */ }
      }
      this.disconnectBeds()
      onCleaned?.()
      return
    }
    this.out.gain.setTargetAtTime(0, now, 0.22)
    for (const s of this.bedSources) {
      try { s.stop(now + 0.95) } catch { /* already stopped */ }
    }
    this.cleanupTimer = window.setTimeout(() => {
      this.cleanupTimer = null
      this.disconnectBeds()
      onCleaned?.()
    }, 1050)
  }

  private disconnectBeds(): void {
    for (const s of this.bedSources) {
      try { s.stop() } catch { /* already stopped */ }
    }
    safeDisconnect(this.bedNodes)
    if (this.revSend) safeDisconnect([this.revSend])
    safeDisconnect([this.out])
    this.bedSources.length = 0
    this.bedNodes.length = 0
  }

  update(now: number): void {
    if (this.stopped) return
    if (this.next < now - 0.5) this.next = now + 0.1
    while (this.next < now + 0.2) this.next += this.play(this.next, this.step++)

    if ((this.cue === 'night_fire' || this.cue === 'pyre') && now >= this.nextPop) {
      const pyre = this.cue === 'pyre'
      this.nextPop = now + (pyre ? 0.08 : 0.18) + Math.random() * (pyre ? 0.32 : 0.65)
      if (!this.engine.playSample('fire_crackle', {
        bus: 'sfx',
        destination: this.out,
        gain: (pyre ? 0.24 : 0.15) * (0.45 + Math.random() * 0.75),
        playbackRate: 0.85 + Math.random() * 0.4,
        offset: Math.random() * 0.55,
        duration: 0.12 + Math.random() * 0.14,
      })) {
        this.burst(
          now,
          0.045 + Math.random() * 0.09,
          (pyre ? 0.26 : 0.16) * (0.4 + Math.random() * 0.8),
          'bandpass',
          950 + Math.random() * 2300,
        )
      }
    }
  }

  private startBeds(): void {
    switch (this.cue) {
      case 'water':
        if (this.stageId === 'sukkos_nisuch_hamayim') {
          // Dual silver-bowl libation streams: brighter water + slightly warmer wine pour.
          this.bed('bandpass', 1750, 0.36, { rate: 0.45, depth: 360 })
          this.bed('bandpass', 920, 0.28, { rate: 0.33, depth: 210 })
        } else {
          this.bed('bandpass', 1500, 0.38, { rate: 0.4, depth: 400 })
          this.bed('lowpass', 420, 0.18)
        }
        break
      case 'night_fire':
        this.bed('lowpass', 410, this.stageId === 'chanukah_menorah_miracle' ? 0.22 : 0.32, undefined, { rate: 2.3, depth: 0.09 })
        break
      case 'pyre':
        this.bed('lowpass', 240, 0.62, undefined, { rate: 1.7, depth: 0.14 })
        this.bed('bandpass', 900, 0.15, { rate: 0.7, depth: 240 })
        break
      case 'wind':
        if (this.stageId === 'chanukah_cruse_of_oil') {
          this.bed('lowpass', 220, 0.12)
        } else {
          this.bed('bandpass', 420, 0.42, { rate: 0.11, depth: 190 }, { rate: 0.17, depth: 0.16 })
          this.bed('lowpass', 170, 0.26)
        }
        break
      case 'crowd':
        this.murmur(this.stageId === 'kh_mekudash' ? 0.18 : 0.24)
        break
      case 'instruments':
        this.murmur(0.08)
        break
      case 'flute':
        this.murmur(0.05)
        break
      case 'fast_trumpets':
        // The assembly of a public fast stands hushed in the court.
        this.murmur(0.06)
        break
    }
  }

  private play(at: number, step: number): number {
    // Festival- & stage-specific enrichments before generic cue synthesis
    if (this.festivalId === 'rosh_hashanah' || this.stageId === 'rh_shofar_trumpets') {
      if (this.cue === 'shofar') {
        // RH 3:3: Shofar + 2 Chatzotzros together; silver trumpets cut short while Shofar sustains!
        const phase = step % 3
        if (phase === 0) {
          this.horn(at, 3.2, 0.2)
          this.trumpets(at + 0.04, 1.15, 0.09)
          return 3.9
        }
        if (phase === 1) {
          for (let i = 0; i < 3; i++) this.horn(at + i * 0.88, 0.76, 0.17)
          this.trumpets(at + 0.05, 0.95, 0.08)
          return 3.5
        }
        this.horn(at, 6.2, 0.24, 2.2)
        this.trumpets(at + 0.06, 1.35, 0.095)
        return 12.2
      }
    }

    if (this.stageId === 'sukkos_hoshanos') {
      // Rhythmic Lulav & Aravah palm-willow rustle during the altar circuits.
      const cycle = step % 4
      this.burst(at, 0.18, cycle === 0 ? 0.16 : 0.11, 'bandpass', 2600 + cycle * 350, true)
      if (cycle === 2) {
        this.burst(at + 0.16, 0.14, 0.1, 'bandpass', 3400, true)
      }
      return 0.72
    }

    if (this.stageId === 'sukkos_nisuch_hamayim') {
      // Alternating crystalline water & wine bowl droplets into the twin silver Sefalim.
      const isWater = step % 2 === 0
      this.engine.playSample('water_pour', {
        bus: 'sfx',
        destination: this.out,
        startAt: at,
        gain: isWater ? 0.11 : 0.085,
        playbackRate: isWater ? 1.04 + Math.random() * 0.12 : 0.86 + Math.random() * 0.1,
        offset: Math.random() * 0.4,
        duration: 0.24 + Math.random() * 0.12,
        reverb: 'courtyard',
        reverbGain: 0.22,
      })
      this.note(
        'flute',
        { hz: isWater ? 880 + Math.random() * 640 : 520 + Math.random() * 340, at, length: 0.14, level: 0.032, attack: 0.005 },
        this.out,
        isWater ? 1.42 : 1.24,
      )
      return 0.18 + Math.random() * 0.36
    }

    if (this.stageId === 'chanukah_altar_stones') {
      // Heavy stone-clearing rumble & ashlar knocks as the defiled altar stones are carried away.
      if (!this.engine.playSample('gate_thud', {
        bus: 'sfx',
        destination: this.out,
        startAt: at,
        gain: 0.26,
        playbackRate: 0.82 + Math.random() * 0.14,
        filter: { type: 'lowpass', frequency: 520, Q: 0.7 },
      })) {
        this.burst(at, 0.42, 0.24, 'lowpass', 190)
      }
      this.burst(at + 0.09, 0.12, 0.18, 'bandpass', 540)
      return 2.4 + Math.random() * 1.4
    }

    if (this.stageId === 'chanukah_cruse_of_oil') {
      // Delicate olive-oil pour: warm soft viscous glug drops into the golden cups.
      const hz = 420 + (step % 5) * 85 + Math.random() * 50
      this.note('flute', { hz, at, length: 0.16, level: 0.042, attack: 0.015, release: 0.08 }, this.out, 1.32)
      return step % 4 === 3 ? 1.15 : 0.28 + Math.random() * 0.12
    }

    if (this.stageId === 'chanukah_menorah_miracle') {
      // Luminous 7-lamp ascending golden chime progression.
      const lampNotes = [12, 14, 16, 19, 21, 24, 28] as const
      const idx = step % 8
      if (idx < 7) {
        const hz = pitch(lampNotes[idx]!)
        this.note('bell', { hz, at, length: 1.9, level: 0.085, attack: 0.015, release: 1.25 }, this.out)
        this.burst(at, 0.12, 0.04, 'bandpass', 2400, true)
        return 1.35
      }
      return 3.4
    }

    if (this.stageId === 'eitzim_lishkah') {
      // Warm dry timber rustle & cedar wood inspection knocks in the Lishkas HaEtz.
      this.burst(at, 0.16, 0.13, 'bandpass', 760 + Math.random() * 480)
      if (step % 2 === 0) {
        this.note('string', { hz: 195 + Math.random() * 55, at: at + 0.12, length: 0.09, level: 0.06, attack: 0.004, release: 0.06 }, this.out, 0.85)
      }
      return 1.05 + Math.random() * 0.9
    }

    if (this.stageId === 'kh_mekudash') {
      // Unison "Me-ku-dash! Me-ku-dash!" cadence from Beis Din answered by the assembly.
      const phase = step % 6
      if (phase === 0 || phase === 3) {
        // 3 syllables: Me - ku - dash!
        const syllables: readonly (readonly [number, number, number])[] = [
          [0, 0.24, 0],
          [0.28, 0.26, 2],
          [0.58, 0.72, 5],
        ]
        const boost = phase === 3 ? 1.25 : 0.95
        for (const [dt, dur, semi] of syllables) {
          this.sing(at + dt, pitch(semi), dur, 0.11 * boost, 0, 0.04)
          this.sing(at + dt, pitch(semi + 7), dur, 0.075 * boost, 1, 0.04)
        }
        return phase === 0 ? 1.9 : 4.2
      }
      return 0.65
    }

    switch (this.cue) {
      case 'shofar': {
        if (step % 3 === 0) {
          this.horn(at, 2.5, 0.2)
          return 3.1
        }
        if (step % 3 === 1) {
          for (let i = 0; i < 3; i++) this.horn(at + i * 0.86, 0.74, 0.17)
          return 3.2
        }
        this.horn(at, 6.4, 0.25, 2.4)
        return 12.6
      }
      case 'trumpets': {
        // Pesach three-group Tekiah-Teruah-Tekiah uses crisp triple-cadence spacing.
        const isPesach = this.festivalId === 'pesach' || this.stageId === 'pesach_three_groups'
        if (step % 3 === 1) {
          const count = isPesach ? 9 : 7
          for (let i = 0; i < count; i++) this.trumpets(at + i * 0.19, 0.14, 0.095)
          return isPesach ? 2.0 : 2.1
        }
        this.trumpets(at, step % 3 ? 2.7 : 1.85, 0.105)
        return step % 3 ? (isPesach ? 6.8 : 9.8) : 2.15
      }
      case 'fast_trumpets': {
        // Mishnah Rosh Hashanah 3:3–4, the mirror image of Rosh HaShanah (see the block at the top of this method):
        // there the shofar is held long and the two trumpets are cut short; on a public fast the two silver trumpets
        // are held long, and the curved shofar of rams' horns sounds short inside them, because the mitzvah of the
        // day is with the trumpets. Tekiah, Teruah, Tekiah.
        const phase = step % 3
        const held = phase === 0 ? 2.1 : phase === 1 ? 1.9 : 2.3
        this.silverTrumpets(at, held, 0.1)
        if (phase === 1) {
          // Teruah: three crisp broken blasts in the middle of the held trumpets (about 0.8 s together).
          const first = at + (held - 0.8) / 2
          for (let i = 0; i < 3; i++) this.horn(first + i * 0.28, 0.24, 0.16, 0.03)
        } else {
          // Tekiah: one short curved-horn burst in the middle of the held trumpets.
          this.horn(at + (held - 0.8) / 2, 0.8, 0.17, 0.05)
        }
        return held + 3.6
      }
      case 'mortar_rhythm': {
        // Pitum HaKetores, Kerisos 6b: "Hadek heitev, heitev hadek" - the spices are ground fine in the bronze mortar of
        // Beis Avtinas. The pestle falls about 1.8 times a second, a full stroke and then a lighter one, as two hands
        // take turns. Each stroke is a bronze ring over a soft thud of the wooden floor.
        const beat = 1 / 1.8
        const full = step % 2 === 0
        // The hand is not a metronome: the stroke is a few thousandths of a second early or late.
        const when = at + (Math.random() - 0.5) * 0.012
        const ring = pitch(full ? 12 : 19)
        this.note('bell', { hz: ring, at: when, length: full ? 0.62 : 0.42, level: full ? 0.05 : 0.028, attack: 0.004, release: full ? 0.42 : 0.28 }, this.out)
        // Bronze has overtones that are not whole multiples, so a quieter ring that is not a harmonic is added.
        this.note('bell', { hz: ring * 2.76, at: when, length: 0.22, level: full ? 0.012 : 0.006, attack: 0.002, release: 0.16 }, this.out)
        this.burst(when, 0.05, full ? 0.075 : 0.04, 'bandpass', 2300 + (full ? 0 : 500), true)
        this.burst(when, 0.11, full ? 0.15 : 0.085, 'lowpass', 150)
        return beat
      }
      case 'instruments': {
        const beat = 0.22
        this.pluck(at, pitch(HARP[step % HARP.length]!), 0.14)
        if (step % 8 === 0) this.pluck(at, pitch(HARP[step % HARP.length]! - 12), 0.13)
        if (step % 2 === 0) {
          const tune = DANCE[(step / 2) % DANCE.length]
          if (tune != null) this.reed(at, pitch(tune), beat * 1.85, 0.05)
        }
        if (step % 16 === 8) this.burst(at, 0.9, 0.032, 'highpass', 6000, true)
        return beat
      }
      case 'flute': {
        const [tune, seconds] = PASTORAL[step % PASTORAL.length]!
        if (tune !== null) this.reed(at, pitch(tune + 5), seconds * 0.96, 0.1)
        return seconds
      }
      case 'levite_song': {
        const tune = HALLEL[step % HALLEL.length]!
        this.sing(at, pitch(tune), 2.4, 0.115, step)
        this.sing(at, pitch(tune + 7), 2.4, 0.058, step)
        if (step % 2 === 0) this.sing(at, pitch(-12), 4.6, 0.075, 2)
        // Pesach Hallel layers the Chalil flute over the Levitical choir (Arachin 2:3).
        if (this.festivalId === 'pesach' || this.stageId === 'pesach_hallel') {
          this.reed(at + 0.12, pitch(tune + 12), 1.65, 0.068)
        }
        for (let i = 0; i < 3; i++) {
          this.pluck(at + i * 0.68, pitch(tune + [12, 19, 24][i]!), 0.05)
        }
        return 2.2
      }
      case 'reading': {
        const tune = VERSE[step % VERSE.length]
        const seconds = 0.28 + Math.random() * 0.11
        if (tune != null) {
          this.sing(at, pitch(tune - 3), seconds * 1.1, 0.14, Math.floor(Math.random() * VOWELS.length), 0.05)
        }
        return seconds
      }
      case 'water':
        this.note('flute', { hz: 620 + Math.random() * 900, at, length: 0.12, level: 0.024, attack: 0.004 }, this.out, 1.5)
        return 0.16 + Math.random() * 0.48
      default:
        return 1
    }
  }

  private wave(timbre: Timbre): PeriodicWave {
    let wave = this.waves.get(timbre)
    if (!wave) {
      const overtones = TIMBRES[timbre]
      wave = this.ctx.createPeriodicWave(new Float32Array(overtones.length + 1), new Float32Array([0, ...overtones]))
      this.waves.set(timbre, wave)
    }
    return wave
  }

  private note(
    timbre: Timbre,
    { hz, at, length, level, attack = 0.04, release = 0.1 }: NoteSpec,
    output: AudioNode,
    bend = 1,
    extraNodes: readonly AudioNode[] = [],
  ): OscillatorNode | null {
    const ctx = this.ctx
    const envelope = makeGain(ctx, output, 0)
    const held = Math.max(at + attack, at + length - release)
    envelope.gain.setValueAtTime(0.0001, at)
    envelope.gain.linearRampToValueAtTime(level, at + attack)
    envelope.gain.linearRampToValueAtTime(level * 0.8, held)
    envelope.gain.linearRampToValueAtTime(0.0001, held + release)

    const osc = ctx.createOscillator()
    osc.setPeriodicWave(this.wave(timbre))
    osc.frequency.setValueAtTime(hz, at)
    if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, hz * bend), at + length)
    osc.connect(envelope)

    const nodes: AudioNode[] = [osc, envelope, ...extraNodes]
    if (!this.engine.trackTransient(osc, nodes)) {
      safeDisconnect(nodes)
      return null
    }
    osc.start(at)
    osc.stop(held + release + 0.02)
    return osc
  }

  private vibrato(oscillator: OscillatorNode, at: number, length: number, rate: number, hz: number): void {
    const ctx = this.ctx
    const depth = ctx.createGain()
    depth.gain.setValueAtTime(0, at)
    depth.gain.linearRampToValueAtTime(hz, at + Math.min(0.6, length * 0.6))
    depth.connect(oscillator.frequency)
    const wobble = ctx.createOscillator()
    wobble.frequency.value = rate
    wobble.connect(depth)
    if (!this.engine.trackTransient(wobble, [wobble, depth])) {
      safeDisconnect([wobble, depth])
      return
    }
    wobble.start(at)
    wobble.stop(at + length + 0.18)
  }

  private horn(at: number, length: number, level: number, attack = 0.12): void {
    const base = pitch(7)
    const long = length > 2
    for (const [share, loud] of [[1, 1], [1.004, 0.45]] as const) {
      const osc = this.note('horn', { hz: base * 0.93 * share, at, length, level: level * loud, attack, release: 0.22 }, this.out)
      if (!osc) continue
      osc.frequency.exponentialRampToValueAtTime(base * share, at + 0.16)
      if (long) {
        osc.frequency.setValueAtTime(base * share, at + length * 0.62)
        osc.frequency.exponentialRampToValueAtTime(base * FIFTH * share, at + length * 0.62 + 0.14)
      } else {
        osc.frequency.exponentialRampToValueAtTime(base * FIFTH * share, at + length * 0.75)
      }
      if (share === 1 && long) this.vibrato(osc, at, length, 5.1, base * 0.006)
    }
    this.burst(at, Math.min(length, 0.45), level * 0.2, 'bandpass', 1900)
  }

  private trumpets(at: number, length: number, level: number): void {
    const attack = Math.min(0.045, length * 0.3)
    for (const [semitones, loud] of [[12, 1], [19, 0.72]] as const) {
      this.note('trumpet', { hz: pitch(semitones), at, length, level: level * loud, attack, release: attack * 2 }, this.out)
    }
  }

  /** Two long silver trumpets, an octave and a fifth above the root, that swell slowly and are held. */
  private silverTrumpets(at: number, length: number, level: number): void {
    const attack = Math.min(0.55, length * 0.3)
    const release = Math.min(0.4, length * 0.2)
    for (const [semitones, loud, drift] of [[12, 1, 1], [19, 0.78, 1.003], [24, 0.4, 0.998]] as const) {
      this.note('trumpet', { hz: pitch(semitones) * drift, at, length, level: level * loud, attack, release }, this.out)
    }
    this.burst(at, Math.min(0.3, length), level * 0.18, 'bandpass', 2600, true)
  }

  private reed(at: number, hz: number, length: number, level: number): void {
    const osc = this.note(
      'flute',
      { hz, at, length, level, attack: Math.min(0.08, length * 0.3), release: Math.min(0.15, length * 0.35) },
      this.out,
    )
    if (osc && length > 0.7) this.vibrato(osc, at, length, 4.7, hz * 0.007)
    this.burst(at, Math.min(0.2, length), level * 0.14, 'bandpass', hz * 2)
  }

  private pluck(at: number, hz: number, level: number): void {
    const ctx = this.ctx
    const envelope = makeGain(ctx, this.out, 0)
    envelope.gain.setValueAtTime(0.0001, at)
    envelope.gain.linearRampToValueAtTime(level, at + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.45)
    const str = ctx.createOscillator()
    str.setPeriodicWave(this.wave('string'))
    str.frequency.value = hz
    str.connect(envelope)
    if (!this.engine.trackTransient(str, [str, envelope])) {
      safeDisconnect([str, envelope])
      return
    }
    str.start(at)
    str.stop(at + 1.5)
  }

  private sing(at: number, hz: number, length: number, level: number, vowel: number, attack = 0.45): void {
    const ctx = this.ctx
    const voice = ctx.createGain()
    const mouth = VOWELS[vowel % VOWELS.length]!.map((resonance, i) => {
      const band = makeFilter(ctx, this.out, 'bandpass', resonance, i ? 4.8 : 2.9)
      voice.connect(band)
      return band
    })
    const chest = makeFilter(ctx, this.out, 'lowpass', 260)
    voice.connect(chest)
    this.note(
      'throat',
      { hz, at, length, level, attack, release: Math.min(0.45, length * 0.35) },
      voice,
      1,
      [voice, chest, ...mouth],
    )
  }

  private burst(
    at: number,
    length: number,
    level: number,
    type: BiquadFilterType,
    hz: number,
    useWhite = false,
  ): void {
    const ctx = this.ctx
    const envelope = makeGain(ctx, this.out, 0)
    envelope.gain.setValueAtTime(Math.max(0.0001, level), at)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length)
    const flt = makeFilter(ctx, envelope, type, hz)
    const src = ctx.createBufferSource()
    src.buffer = useWhite ? this.engine.whiteNoise : this.engine.pinkNoise
    src.connect(flt)
    if (!this.engine.trackTransient(src, [src, flt, envelope])) {
      safeDisconnect([src, flt, envelope])
      return
    }
    src.start(at, Math.random() * Math.max(0.2, src.buffer.duration - length - 0.1), length + 0.01)
  }

  private bed(type: BiquadFilterType, hz: number, level: number, sweep?: Motion, swell?: Motion): void {
    const ctx = this.ctx
    const loudness = makeGain(ctx, this.out, level)
    const tone = makeFilter(ctx, loudness, type, hz)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.pinkNoise
    src.loop = true
    src.connect(tone)
    src.start(ctx.currentTime, Math.random() * 4.5)
    this.bedSources.push(src)
    this.bedNodes.push(loudness, tone, src)

    for (const [motion, target] of [[sweep, tone.frequency], [swell, loudness.gain]] as const) {
      if (!motion) continue
      const depth = ctx.createGain()
      depth.gain.value = motion.depth
      depth.connect(target)
      const lfo = ctx.createOscillator()
      lfo.frequency.value = motion.rate
      lfo.connect(depth)
      lfo.start()
      this.bedSources.push(lfo)
      this.bedNodes.push(depth, lfo)
    }
  }

  private murmur(level: number): void {
    this.bed('bandpass', 310, level, undefined, { rate: 2.1, depth: level * 0.28 })
    this.bed('bandpass', 620, level * 0.68, { rate: 0.23, depth: 115 }, { rate: 3.3, depth: level * 0.26 })
    this.bed('bandpass', 1240, level * 0.24, { rate: 0.31, depth: 240 }, { rate: 4.4, depth: level * 0.12 })
  }
}

// ---------------------------------------------------------------------------
// Main TempleAudio Controller (Layered on Shared AudioEngine)
// ---------------------------------------------------------------------------

export class TempleAudio {
  private readonly engine: AudioEngine
  private readonly unsubscribeEngine: () => void
  private unsubscribeFireLoop?: () => void
  private graph?: AmbientGraph
  private readonly spring: SpringSample = { point: [0, 0, 0], distance: Infinity, progress: 0 }
  private era: TempleEraId = 'bayis_shlishi'
  private exteriorOpen = 1
  /** `temples.scale`: 1 at 48 cm, 1.2 at 57.6 cm. */
  private amahScale = 1
  // What `update` last sent to the ambient graph. Only `update` writes these mix params and the four emitter
  // places, and a target equal to the last one continues the same exponential approach, so it is not sent again.
  // All NaN until the first write, and again for a new graph.
  private mixGraph: ReturnType<typeof createAmbientGraph> | undefined
  private readonly mixSent = new Float64Array(24).fill(NaN)
  /** For each of the four emitters: its place in amos, the amah scale and the frame (0 temple, 1 survey). */
  private readonly placeSent = new Float64Array(4 * 5).fill(NaN)
  private readonly placeAt: [number, number, number] = [0, 0, 0]
  /** The camera of the last mix, in metres with the amah scale, and the listener in amos that came from it. */
  private readonly listenerSeen = new Float64Array(4).fill(NaN)
  private listenerAmos: Vec3 = [0, 0, 0]
  private festival?: FestivalScene
  private readonly fadingFestivals = new Set<FestivalScene>()
  private disposed = false

  private stage: string | null = null
  private cue: FestivalAudioCue | null = null
  private festivalId: string | null = null
  private studioDucked = false

  private nextMix = 0
  private nextNote = 0
  private nextCrackle = 0
  private nextEcho = 0
  private nextNature = 0
  private nextStageAccent = 0
  private noteIndex = 0
  private lastLeviteIncidentMs = -Infinity
  private readonly pendingTimers = new Set<number>()

  constructor(engine: AudioEngine) {
    this.engine = engine
    this.unsubscribeEngine = engine.onChange((state) => {
      if (!state.enabled && this.festival) {
        const old = this.festival
        this.festival = undefined
        this.fadingFestivals.add(old)
        old.stop(false, () => { this.fadingFestivals.delete(old) })
        this.cue = null
        this.stage = null
      }
    })
  }

  get enabled(): boolean {
    return !this.disposed && this.engine.enabled
  }

  isEnabled(): boolean {
    return this.enabled
  }

  async enable(): Promise<void> {
    await this.setEnabled(true)
  }

  async disable(): Promise<void> {
    await this.setEnabled(false)
  }

  async setEnabled(on: boolean): Promise<void> {
    if (this.disposed) return
    if (!on) {
      this.festival?.stop()
      this.festival = undefined
      this.cue = null
      this.stage = null
      this.festivalId = null
      await this.engine.setEnabled(false)
      return
    }
    await this.engine.setEnabled(true)
    if (!this.disposed && this.engine.enabled) {
      this.ensureGraph()
    }
  }

  async toggle(): Promise<boolean> {
    await this.setEnabled(!this.enabled)
    return this.enabled
  }

  private ensureGraph(): AmbientGraph | undefined {
    if (this.disposed) return undefined
    if (!this.graph) {
      const graph = createAmbientGraph(this.engine)
      this.graph = graph
      this.unsubscribeFireLoop?.()
      this.unsubscribeFireLoop = this.engine.samples.onReady('fire_loop', (buf) => {
        if (this.disposed || this.graph !== graph) return
        const ctx = this.engine.ctx
        const loopGain = makeGain(ctx, graph.fireGain, 0.36)
        const src = ctx.createBufferSource()
        src.buffer = buf
        src.loop = true
        src.connect(loopGain)
        src.start(ctx.currentTime)
        graph.sources.push(src)
        graph.nodes.push(loopGain, src)
      })
      const now = this.engine.ctx.currentTime
      this.nextMix = 0
      this.nextNote = now + 0.8
      this.nextCrackle = now + 0.5
      this.nextEcho = now + 8
      this.nextNature = now + 6
      this.nextStageAccent = now + 5
    }
    return this.graph
  }

  /** The scale of the drawn Temple (`temples.scale`), so that zones and emitters follow the amah standard. */
  setAmahScale(scale: number): void {
    if (scale > 0 && Number.isFinite(scale)) this.amahScale = scale
  }

  /** Put emitter `slot` (0 fire, 1 water, 2 music, 3 crowd) at a place in amos. Nothing is sent while it stays there. */
  private place(slot: number, panner: PannerNode, x: number, y: number, z: number, ramp?: number, frame: AudioFrame = 'temple'): void {
    const sent = this.placeSent
    const o = slot * 5
    const frameCode = frame === 'survey' ? 1 : 0
    if (sent[o] === x && sent[o + 1] === y && sent[o + 2] === z && sent[o + 3] === this.amahScale && sent[o + 4] === frameCode) return
    sent[o] = x
    sent[o + 1] = y
    sent[o + 2] = z
    sent[o + 3] = this.amahScale
    sent[o + 4] = frameCode
    const at = this.placeAt
    at[0] = x
    at[1] = y
    at[2] = z
    const [wx, wy, wz] = templeAudioEmitterMeters(at, this.amahScale, frame)
    this.engine.setPannerPosition(panner, wx, wy, wz, ramp)
  }

  /** Ease a mix param to `value`. Nothing is scheduled while the value is the one last sent. */
  private aim(slot: number, param: AudioParam, value: number, now: number, tc: number): void {
    const sent = this.mixSent
    if (sent[slot] === value) return
    sent[slot] = value
    param.setTargetAtTime(value, now, tc)
  }

  update(cameraMeters: CameraPosition, options: TempleAudioUpdateOptions = {}): void {
    if (this.disposed) return

    // Smoothly duck ambient & music beds when Keilim 3D Studio is active instead of freezing.
    const wantStudioDuck = Boolean(options.studioActive)
    if (wantStudioDuck !== this.studioDucked) {
      this.studioDucked = wantStudioDuck
      this.engine.setDuck('ambient', wantStudioDuck ? 0.14 : 1, 0.22)
      this.engine.setDuck('music', wantStudioDuck ? 0.1 : 1, 0.22)
    }

    if (!this.engine.enabled || this.engine.ctx.state !== 'running') return
    const graph = this.ensureGraph()
    if (!graph) return
    if (graph !== this.mixGraph) {
      this.mixGraph = graph
      this.mixSent.fill(NaN)
      this.placeSent.fill(NaN)
    }

    const ctx = this.engine.ctx
    const now = ctx.currentTime
    const era: TempleEraId = options.era && Object.hasOwn(WATER_POINTS, options.era)
      ? options.era
      : 'bayis_shlishi'

    // Handle stage / festival transitions immediately on the frame they occur.
    const stage = options.stageId ?? null
    const cue = options.cue ?? null
    const festivalId = options.festivalId ?? null

    if (cue !== this.cue || (cue && (stage !== this.stage || festivalId !== this.festivalId))) {
      if (this.festival) {
        const old = this.festival
        this.fadingFestivals.add(old)
        old.stop(false, () => { this.fadingFestivals.delete(old) })
      }
      this.festival = cue ? new FestivalScene(this.engine, cue, festivalId, stage) : undefined
      this.cue = cue
    }

    const stageChanged = stage !== this.stage
    if (!stageChanged && now < this.nextMix) return
    this.nextMix = now + 1 / 30

    if (!wantStudioDuck) {
      this.festival?.update(now)
    }

    // The listener in canonical Temple amos (zones, altar, spring, duchan) and in survey amos (Kotel plaza).
    // A camera that has not moved gives the same listener: convert it only when it has.
    const seen = this.listenerSeen
    if (seen[0] !== cameraMeters.x || seen[1] !== cameraMeters.y || seen[2] !== cameraMeters.z || seen[3] !== this.amahScale) {
      seen[0] = cameraMeters.x
      seen[1] = cameraMeters.y
      seen[2] = cameraMeters.z
      seen[3] = this.amahScale
      this.listenerAmos = templeAudioListenerAmos(cameraMeters, this.amahScale)
    }
    const x = this.listenerAmos[0]
    const y = this.listenerAmos[1]
    const z = this.listenerAmos[2]
    const sx = cameraMeters.x / AMAH
    const sy = cameraMeters.y / AMAH
    const sz = cameraMeters.z / AMAH
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return

    // 1. Acoustic Zone Classification (6 distinct zones, honoring Sanctuary Cutaway & Huldah Tunnels)
    const inTunnel = Boolean(options.inTunnel)
    let inDevir = false
    let inHeichal = false
    if (!inTunnel && options.insideSanctuary !== false) {
      if (options.insideSanctuary === true) {
        const devirEast = isTentEra(era) ? ERA_LAYOUT.mishkan.parochesX : KODESH_HAKODASHIM.interior.x[1]
        inDevir = x <= devirEast
        inHeichal = !inDevir
      } else {
        inDevir = inDevirBounds(era, x, y, z)
        inHeichal = !inDevir && inSanctuaryBounds(era, x, y, z)
      }
    }
    const inside = inDevir || inHeichal

    const herodianPlatformActive = era === 'bayis_sheni' || (era === 'bayis_shlishi' && Boolean(options.existingPlatformOn))
    // Bayis Sheni's Herodian Mount is drawn with the Temple; the present-day platform is a survey layer.
    const platformFrame: AudioFrame = era === 'bayis_sheni' ? 'temple' : 'survey'
    const platformInTemple = platformFrame === 'temple'
    const ex = platformInTemple ? x : sx
    const ey = platformInTemple ? y : sy
    const ez = platformInTemple ? z : sz
    // Prevent Herodian southern esplanade (z in [245, 520]) from falsely triggering open-valley wind.
    const onHerodianEsplanade = herodianPlatformActive && ex >= -310 && ex <= 260 && ez >= 245 && ez <= 520 && ey >= -25

    // The Kotel plaza is surveyed: it does not move with the amah standard.
    const kotelActive = Boolean(options.todayOverlay || options.existingPlatformOn) && !inTunnel && !inside
    const inKotelPlaza = kotelActive && sx < -338 && sz > 100
    const kotelZ = clamp(sz, 105, 270)
    const kotelFactor = inKotelPlaza ? falloff(Math.hypot(sx - KOTEL_X, sy - KOTEL_Y, sz - kotelZ), 75) : 0

    const inValley = !inside
      && !inTunnel
      && !isTentEra(era)
      && !onHerodianEsplanade
      && !inKotelPlaza
      && (Math.max(Math.abs(x), Math.abs(z)) > 245 || y < -6)

    const zone: AcousticZone = inTunnel
      ? 'tunnel'
      : inDevir
        ? 'devir'
        : inHeichal
          ? 'heichal'
          : inKotelPlaza
            ? 'kotel'
            : inValley
              ? 'valley'
              : 'courtyard'

    // Exterior attenuation by zone: Devir is near-silent sacred awe (0.004), Heichal muffled (0.04), Tunnel muffled (0.08).
    const exteriorOpen = zone === 'devir' ? 0.004 : zone === 'heichal' ? 0.04 : zone === 'tunnel' ? 0.08 : 1

    this.exteriorOpen = exteriorOpen
    this.era = era
    this.stage = stage
    this.festivalId = festivalId
    if (stageChanged && stage && !wantStudioDuck) {
      if (stage === 'shabbos_entering_watch' || stage === 'shabbos_watches' || stage === 'mishmar_blessing') {
        this.triggerMishmarBlessingCue(0.25)
      } else if (!cue) {
        this.triggerAvodahStageEntry(stage, era, options.dayOfWeek)
        this.nextStageAccent = now + 4.4 + Math.random() * 2.4
      }
    }

    // 2. Position 3D Spatial Emitters (in world meters)
    // 2a. Mizbeach HaOlah fire
    const [ax, ay, az] = ERA_LAYOUT[era].altar
    const fireHeight = isTentEra(era)
      ? 3
      : era === 'bayis_rishon'
        ? 10
        : MIZBEACH_HAOLAH.topY - MIZBEACH_HAOLAH.position[1]
    this.place(0, graph.firePanner, ax, ay + fireHeight, az, 0.08)
    const fireDist = Math.hypot(x - ax, y - (ay + fireHeight), z - az)
    const fireLevel = falloff(fireDist, isTentEra(era) ? 14 : 34)

    // 2b. Kiyor / Yam Shel Shlomo / Ezekiel 47 Living Spring / Southern Steps Mikva'os water
    let waterPos: Vec3 = WATER_POINTS[era]
    let waterLift = 1
    let waterDist = Math.hypot(x - waterPos[0], y - waterPos[1], z - waterPos[2])
    let springProgress = 0.4
    let waterTargetFreq = 1680
    let waterTargetQ = 0.95
    let waterRiverLevel = 0

    if (era === 'bayis_shlishi') {
      const spring = closestPointOnSpring(x, y, z, this.spring)
      if (spring.distance < waterDist + 6) {
        waterPos = spring.point
        waterDist = spring.distance
      }
      springProgress = spring.progress
      // Graduate Ezekiel 47 spring from delicate high trickle at the House threshold to rushing healing river past East Gate (x > 100).
      waterTargetFreq = 2400 - springProgress * 1250
      waterTargetQ = 2.2 - springProgress * 1.55
      waterRiverLevel = Math.max(0, (springProgress - 0.3) / 0.7) * 0.42
    } else if (era === 'bayis_rishon') {
      // Deeper resonant bronze Yam Shel Shlomo basin.
      waterTargetFreq = 920
      waterTargetQ = 1.45
      waterRiverLevel = 0.24
    } else if (isTentEra(era)) {
      // Brighter bronze Kiyor splash.
      waterTargetFreq = 1980
      waterTargetQ = 1.15
    } else if (era === 'bayis_sheni') {
      // Southern Steps mikva'os water proximity when south of the Hulda Gates.
      for (const basin of mikvaos(this.amahScale)) {
        const distance = Math.hypot(x - basin[0], y - basin[1], z - basin[2])
        if (distance >= waterDist) continue
        waterPos = basin
        waterLift = 0
        waterDist = distance
        waterTargetFreq = 1320
        waterTargetQ = 1.1
        waterRiverLevel = 0.1
      }
    }

    this.place(1, graph.waterPanner, waterPos[0], waterPos[1] + waterLift, waterPos[2], 0.08)
    const springVolumeScale = era === 'bayis_shlishi' ? 0.22 + springProgress * 0.85 : 1
    const waterProximity = falloff(waterDist, era === 'bayis_shlishi' ? 16 + springProgress * 18 : 16)

    // 2c. Levi'im Duchan / Nikanor 15-steps music emitter
    let musicX = -48
    let musicY = 1.5
    let musicZ = 0
    if (era === 'bayis_shlishi') {
      musicX = DUCHAN_X
      musicY = 5.8
      musicZ = z >= 0 ? DUCHAN_Z : -DUCHAN_Z
    } else if (isSecondTemple(era)) {
      if (x > 18) {
        musicX = 37
        musicY = 12
        musicZ = 0
      } else {
        musicX = 12
        musicY = 16.5
        musicZ = z >= 0 ? 12 : -12
      }
    } else if (era === 'bayis_rishon') {
      musicX = 12
      musicY = 1.5
      musicZ = z >= 0 ? 12 : -12
    }
    this.place(2, graph.musicPanner, musicX, musicY, musicZ, 0.08)

    const duchanMusic = isTentEra(era)
      ? 0
      : falloff(Math.hypot(x - musicX, y - musicY, z - musicZ), 34)
    const stepsMusic = isSecondTemple(era)
      ? falloff(Math.hypot(x - 37, y - 12, z), 32) * 0.88
      : 0
    const eraMusicScale = era === 'bayis_sheni_ezra' ? 0.65 : 1
    const musicProximity = Math.max(duchanMusic, stepsMusic) * eraMusicScale

    // 2d. Courtyard crowd & Kotel prayer murmur emitter
    let crowdX = 95
    let crowdY = 6
    let crowdZ = 0
    let crowdFrame: AudioFrame = 'temple'
    if (kotelFactor > 0.16) {
      crowdX = KOTEL_X
      crowdY = KOTEL_Y
      crowdZ = kotelZ
      crowdFrame = 'survey'
    } else if (isTentEra(era)) {
      crowdX = -32
      crowdY = 1.5
      crowdZ = 0
    } else if (era === 'bayis_rishon') {
      crowdX = 55
      crowdY = 1.5
      crowdZ = 0
    } else if (herodianPlatformActive && ez > 150) {
      crowdX = clamp(ex, -120, 120)
      crowdY = -12
      crowdZ = 290
      crowdFrame = platformFrame
    }
    this.place(3, graph.crowdPanner, crowdX, crowdY, crowdZ, 0.12, crowdFrame)

    const crowdInTemple = crowdFrame === 'temple'
    const crowdDist = Math.hypot((crowdInTemple ? x : sx) - crowdX, (crowdInTemple ? y : sy) - crowdY, (crowdInTemple ? z : sz) - crowdZ)
    const eraCrowdBase = era === 'bayis_sheni'
      ? 0.14
      : era === 'bayis_shlishi'
        ? 0.115
        : era === 'bayis_rishon'
          ? 0.105
          : era === 'bayis_sheni_ezra'
            ? 0.055
            : 0.04
    const crowdTarget = !this.cue && !inTunnel
      ? eraCrowdBase * falloff(crowdDist, 90) * exteriorOpen * (1 - kotelFactor * 0.7)
      : 0
    const kotelTarget = !this.cue && kotelFactor > 0.02
      ? 0.145 * kotelFactor * exteriorOpen
      : 0

    // 3. Era Wind & Tent-Cloth Signatures
    const windBase = era === 'mishkan'
      ? 0.14
      : era === 'shiloh'
        ? 0.115
        : zone === 'valley'
          ? 0.155
          : era === 'bayis_sheni_ezra'
            ? 0.075
            : 0.095
    const windGustHz = era === 'mishkan' ? 470 : era === 'shiloh' ? 390 : zone === 'valley' ? 350 : 310
    const windGustDepth = era === 'mishkan' ? 210 : era === 'shiloh' ? 130 : 95
    const windGustMix = era === 'mishkan' ? 0.62 : era === 'shiloh' ? 0.44 : zone === 'valley' ? 0.48 : 0.25

    const clothTarget = era === 'mishkan'
      ? (zone === 'devir' ? 0.008 : zone === 'heichal' ? 0.042 : 0.068 * falloff(Math.hypot(x + 100, z), 65))
      : era === 'shiloh'
        ? (zone === 'devir' ? 0.004 : zone === 'heichal' ? 0.022 : 0.03 * falloff(Math.hypot(x + 100, z), 55))
        : 0

    // 4. Apply Smooth Continuous Mix Parameters
    this.aim(0, graph.windLowFilter.frequency, zone === 'tunnel' ? 120 : era === 'mishkan' ? 260 : 210, now, 0.4)
    this.aim(1, graph.windGustFilter.frequency, windGustHz, now, 0.5)
    this.aim(2, graph.windGustLfoDepth.gain, windGustDepth, now, 0.5)
    this.aim(3, graph.windGustGain.gain, windGustMix, now, 0.45)
    this.aim(4, graph.windGain.gain, windBase * exteriorOpen, now, 0.55)
    this.aim(5, graph.clothGain.gain, clothTarget, now, 0.45)

    this.aim(6, graph.fireGain.gain, 0.52 * fireLevel * exteriorOpen, now, 0.3)
    this.aim(7, graph.waterFilter.frequency, waterTargetFreq, now, 0.35)
    this.aim(8, graph.waterFilter.Q, waterTargetQ, now, 0.35)
    this.aim(9, graph.waterShimmerDepth.gain, era === 'bayis_shlishi' ? 220 + springProgress * 220 : 320, now, 0.35)
    this.aim(10, graph.waterGain.gain, 0.46 * waterProximity * springVolumeScale * exteriorOpen, now, 0.32)
    this.aim(11, graph.waterRiverFilter.frequency, era === 'bayis_rishon' ? 270 : 340 + springProgress * 180, now, 0.35)
    this.aim(12, graph.waterRiverGain.gain, waterRiverLevel * waterProximity * exteriorOpen, now, 0.35)

    // Keep Levitical ambient harp quiet during Yom Kippur Bigdei Lavan silence, night watch, or active festival cues.
    const silentStage = stage !== null && BIGDEI_LAVAN_STAGES.has(stage)
    const isNightWatch = stage === 'daily_night_watch'
    const musicTarget = this.cue || silentStage || isNightWatch ? 0 : 0.16 * musicProximity * exteriorOpen
    this.aim(13, graph.musicGain.gain, musicTarget, now, 0.45)

    const crowdScale = silentStage ? 0.2 : isNightWatch ? 0.14 : 1
    this.aim(14, graph.crowdGain.gain, crowdTarget * crowdScale, now, 0.55)
    this.aim(15, graph.kotelGain.gain, kotelTarget, now, 0.55)

    // Heichal vs Devir vs Tunnel architectural acoustic zones
    const heichalTarget = zone === 'heichal' ? (era === 'bayis_rishon' ? 0.068 : 0.056) : 0
    this.aim(16, graph.heichalWarmFilter.frequency, era === 'bayis_rishon' ? 760 : 1120, now, 0.4)
    this.aim(17, graph.heichalGain.gain, heichalTarget, now, 0.6)
    this.aim(18, graph.menorahGain.gain, zone === 'heichal' ? 0.18 : 0, now, 0.5)
    this.aim(19, graph.ketoresShimmerGain.gain, zone === 'heichal' ? 0.042 : 0, now, 0.55)

    this.aim(20, graph.devirGain.gain, zone === 'devir' ? 0.028 : 0, now, 0.7)

    this.aim(21, graph.tunnelGain.gain, zone === 'tunnel' ? 0.16 : 0, now, 0.45)
    this.aim(22, graph.tunnelMurmurGain.gain, zone === 'tunnel' && !this.cue ? 0.052 : 0, now, 0.5)

    if (wantStudioDuck) return

    // 5. Periodic Ambient Transients (all voice-budgeted via engine.trackTransient)

    // 5a. Distant echoed Chatzotzros from the Mount when outdoors in the valleys (never in tunnels or esplanade)
    if (!this.cue && !silentStage && zone === 'valley' && now >= this.nextEcho) {
      this.nextEcho = now + 19 + Math.random() * 12
      this.triggerDistantTrumpet()
    }

    // 5b. Spatialized Mizbeach fire crackles
    if (now >= this.nextCrackle && fireLevel * exteriorOpen > 0.03) {
      this.nextCrackle = now + 0.18 + Math.random() * 0.9
      this.spawnFireCrackle(graph.fireGain, 0.2 + Math.random() * 0.46)
    }

    // 5c. Shiloh Judean highland subtle bird/cicada texture outdoors
    if (era === 'shiloh' && !inside && !inTunnel && !this.cue && now >= this.nextNature) {
      this.nextNature = now + 5.5 + Math.random() * 7.5
      this.triggerShilohHighlandBird()
    }

    // 5d. Day-of-week Shir Shel Yom Levitical harp plucks (0..6)
    if (!this.cue && !silentStage && now >= this.nextNote && musicProximity * exteriorOpen > 0.035) {
      const dayIdx = ((Math.floor(options.dayOfWeek ?? new Date().getDay()) % 7) + 7) % 7
      const motif = SHIR_SHEL_YOM_MOTIFS[dayIdx]!
      const semi = motif[this.noteIndex++ % motif.length]!
      const hz = ROOT_HZ * 2 * 2 ** (semi / 12)
      const cadence = dayIdx === 4 ? 1.05 : dayIdx === 6 ? 1.85 : 1.4
      this.nextNote = now + cadence + Math.random() * 0.95
      this.spawnLevitePluck(graph.musicGain, hz)
    }

    // 5e. Subtle periodic Avodah stage accents while an Avodah stage remains active
    if (stage && !this.cue && now >= this.nextStageAccent) {
      this.nextStageAccent = now + 4.8 + Math.random() * 3.4
      this.triggerAvodahStageAccent(stage, options.dayOfWeek)
    }
  }

  // -------------------------------------------------------------------------
  // Public & Ceremonial Avodah Sound Synthesizers
  // -------------------------------------------------------------------------

  private positionSignal([x, y, z]: Vec3, at: number): PannerNode {
    const panner = this.ensureGraph()!.signalPanner
    // A delayed cymbal must not move the preceding trumpet before its onset.
    // Festival sites and instruments are Temple places, drawn at the scale of the amah standard.
    const [wx, wy, wz] = templeAudioEmitterMeters([x, y, z], this.amahScale)
    if (panner.positionX) {
      panner.positionX.setValueAtTime(wx, at)
      panner.positionY.setValueAtTime(wy, at)
      panner.positionZ.setValueAtTime(wz, at)
    } else {
      this.engine.setPannerPosition(panner, wx, wy, wz)
    }
    return panner
  }

  /** Two silver Chatzotzros sounding a clear ceremonial fifth over the Azarah. */
  triggerTrumpetSignal(delaySec = 0): void {
    if (this.disposed || !this.engine.enabled || this.engine.ctx.state !== 'running') return
    const ctx = this.engine.ctx
    const at = ctx.currentTime + Math.max(0, delaySec)
    const signal = this.positionSignal(FESTIVAL_SITES[this.era].eastGate, at)
    for (const [hz, level] of [
      [ROOT_HZ * 2, 0.075],
      [ROOT_HZ * 2 * FIFTH, 0.058],
    ] as const) {
      const env = makeGain(ctx, signal, 0)
      const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.42)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, at)
      env.gain.linearRampToValueAtTime(level * this.exteriorOpen, at + 0.14)
      env.gain.linearRampToValueAtTime(level * 0.78 * this.exteriorOpen, at + 0.9)
      env.gain.exponentialRampToValueAtTime(0.0001, at + 1.95)
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(hz, at)
      osc.connect(env)
      if (!this.engine.trackTransient(osc, [osc, env, wet])) {
        safeDisconnect([osc, env, wet])
        continue
      }
      osc.start(at)
      osc.stop(at + 2.0)
    }
  }

  private triggerDistantTrumpet(): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime
    for (const [hz, level] of [
      [ROOT_HZ * 2, 0.052],
      [ROOT_HZ * 2 * FIFTH, 0.036],
    ] as const) {
      const env = makeGain(ctx, this.engine.reverbs.courtyard, 0)
      env.gain.setValueAtTime(0.0001, at)
      env.gain.linearRampToValueAtTime(level, at + 0.35)
      env.gain.linearRampToValueAtTime(level * 0.7, at + 1.8)
      env.gain.exponentialRampToValueAtTime(0.0001, at + 3.2)
      const lp = makeFilter(ctx, env, 'lowpass', 1050)
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(hz, at)
      osc.connect(lp)
      if (!this.engine.trackTransient(osc, [osc, lp, env])) {
        safeDisconnect([osc, lp, env])
        continue
      }
      osc.start(at)
      osc.stop(at + 3.25)
    }
  }

  private spawnFireCrackle(dest: AudioNode, peak: number): void {
    if (this.engine.playSample('fire_crackle', {
      bus: 'ambient',
      destination: dest,
      gain: peak * 0.62,
      playbackRate: 0.85 + Math.random() * 0.4,
      offset: Math.random() * 0.55,
      duration: 0.10 + Math.random() * 0.14,
      fadeIn: 0.005,
      fadeOut: 0.018,
    })) {
      return
    }
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    const dur = 0.055 + Math.random() * 0.095
    const env = makeGain(ctx, dest, 0)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(peak, now + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    const bp = makeFilter(ctx, env, 'bandpass', 1200 + Math.random() * 2100, 1.4)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.pinkNoise
    src.connect(bp)
    if (!this.engine.trackTransient(src, [src, bp, env])) {
      safeDisconnect([src, bp, env])
      return
    }
    src.start(now, Math.random() * 4.8, dur + 0.02)
  }

  private spawnLevitePluck(dest: AudioNode, hz: number, delaySec = 0, peak = 0.95): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime + Math.max(0, delaySec)
    const env = makeGain(ctx, dest, 0)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(peak, at + 0.016)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 3.1)
    const body = makeFilter(ctx, env, 'lowpass', 1750, 0.8)
    body.frequency.exponentialRampToValueAtTime(480, at + 1.15)
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(hz, at)
    osc.connect(body)
    if (!this.engine.trackTransient(osc, [osc, body, env])) {
      safeDisconnect([osc, body, env])
      return
    }
    osc.start(at)
    osc.stop(at + 3.15)
  }

  private triggerShilohHighlandBird(): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime
    const base = 2400 + Math.random() * 1100
    for (let i = 0; i < 2; i++) {
      const t = at + i * 0.14
      const env = makeGain(ctx, this.engine.buses.ambient, 0)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.014, t + 0.02)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(base, t)
      osc.frequency.exponentialRampToValueAtTime(base * (i === 0 ? 1.18 : 0.92), t + 0.09)
      osc.connect(env)
      if (!this.engine.trackTransient(osc, [osc, env])) {
        safeDisconnect([osc, env])
        continue
      }
      osc.start(t)
      osc.stop(t + 0.13)
    }
  }

  /** Dispatch authentic ceremonial cues when entering a Yom Kippur or Daily Tamid stage. */
  private triggerAvodahStageEntry(stage: string, era: TempleEraId, dayOfWeek?: number): void {
    switch (stage) {
      // --- Yom Kippur (Bigdei Zahav: golden pa'amonim bells) ---
      case 'morning_tamid':
      case 'torah_musaf':
        this.triggerTrumpetSignal()
        this.triggerPaamonimBells(0.25, 1.0)
        break
      case 'evening_lamps':
        this.triggerPaamonimBells(0.1, 1.0)
        this.triggerMenorahKindling(0.55)
        break

      // --- Yom Kippur (Bigdei Lavan: stark silence — ZERO golden bells!) ---
      case 'white_linen':
        this.triggerMikvehSplash()
        break
      case 'first_viduy':
      case 'confession_goat':
        this.triggerProstrationSwell()
        break
      case 'goat_lottery':
        this.triggerKalpiLottery()
        break
      case 'inner_ketores':
        // Dead-silent Devir pause -> crisp sizzle of Ketores hitting glowing coals.
        this.triggerKetoresSizzle(0.55)
        break
      case 'short_prayer':
        this.triggerShortPrayerTension()
        break
      case 'hazaos_par':
      case 'hazaos_sair':
      case 'hazaos':
        this.triggerHazaosSprinkle()
        break
      case 'azazel':
        this.triggerAzazelMiracle()
        break
      case 'retrieve_vessels':
        this.triggerSubtleVesselPick()
        break

      // --- Daily Tamid ---
      case 'oath_of_kohen_gadol':
        this.triggerMishmarOathCue(0.3)
        break
      case 'shabbos_entering_watch':
      case 'shabbos_watches':
      case 'mishmar_blessing':
        this.triggerMishmarBlessingCue(0.25)
        break
      case 'daily_night_watch':
        this.triggerTorchCrackle()
        if (!isHolyDayNow()) {
          this.triggerSleepingLeviteIncident(2.2)
        }
        break
      case 'daily_terumas_hadeshen':
        this.triggerMachtahScrape()
        break
      case 'daily_maarachah_kiyor':
        this.triggerMuchniWinch(isTentEra(era))
        break
      case 'daily_morning_tamid_slaughter':
        this.triggerGreatGateGroan(isTentEra(era))
        this.triggerTrumpetSignal(1.15)
        break
      case 'daily_menorah_dishun':
        this.triggerMenorahKindling(0.15)
        break
      case 'daily_shema_ketores_payis':
        this.triggerProstrationSwell(0.7)
        break
      case 'daily_morning_ketores_eivarim':
        this.triggerMagrefah()
        this.triggerKetoresSizzle(1.1)
        break
      case 'daily_birkas_kohanim_shir':
        this.triggerTrumpetSignal(0)
        this.triggerBenArzaCymbal(0.65)
        this.triggerLiquidPour(0.95)
        this.triggerShirShelYomPhrase(dayOfWeek, 1.25, 4)
        break
      case 'daily_afternoon_tamid_menorah':
        this.triggerTrumpetSignal(0)
        this.triggerMenorahKindling(0.7)
        break
      case 'daily_evening_neilah':
        this.triggerGateNeilah()
        break
    }
  }

  /** Subtle periodic ceremonial accents while an Avodah stage stays active. */
  private triggerAvodahStageAccent(stage: string, dayOfWeek?: number): void {
    if (stage === 'mishmar_blessing' || stage === 'shabbos_entering_watch' || stage === 'shabbos_watches') {
      this.triggerMishmarBlessingCue(0.25)
      return
    }
    if (BIGDEI_ZAHAV_STAGES.has(stage)) {
      this.triggerPaamonimBells(0, 0.55)
      return
    }
    if (stage === 'inner_ketores') {
      this.triggerKetoresSizzle(0, 0.45)
    } else if (stage === 'daily_night_watch') {
      this.triggerTorchCrackle(0.65)
    } else if (stage === 'daily_maarachah_kiyor') {
      this.triggerLiquidPour(0, 0.55)
    } else if (stage === 'daily_birkas_kohanim_shir') {
      this.triggerShirShelYomPhrase(dayOfWeek, 0, 3)
    }
  }

  /** Play a short day-of-week Shir Shel Yom Levitical harp phrase routed into the music bus. */
  private triggerShirShelYomPhrase(dayOfWeek?: number, delaySec = 0, count = 3): void {
    const dest = this.graph ? this.graph.musicGain : this.engine.buses.music
    const dayIdx = ((Math.floor(dayOfWeek ?? new Date().getDay()) % 7) + 7) % 7
    const motif = SHIR_SHEL_YOM_MOTIFS[dayIdx]!
    for (let i = 0; i < count; i++) {
      const semi = motif[(this.noteIndex + i) % motif.length]!
      this.spawnLevitePluck(dest, ROOT_HZ * 2 * 2 ** (semi / 12), delaySec + i * 0.42, 0.68)
    }
    this.noteIndex += count
  }

  /** Delicate crystalline jingle of the 72 golden pa'amonim bells on the Me'il (Bigdei Zahav ONLY). */
  private triggerPaamonimBells(delaySec = 0, scale = 1): void {
    const ctx = this.engine.ctx
    const baseAt = ctx.currentTime + delaySec
    let playedAny = false
    for (let i = 0; i < 3; i++) {
      const ok = this.engine.playSample('paamonim_bell', {
        bus: 'sfx',
        startAt: baseAt + i * 0.075 + Math.random() * 0.035,
        gain: 0.045 * scale * (1 - i * 0.12),
        playbackRate: 1.65 + Math.random() * 0.4,
        reverb: 'heichal',
        reverbGain: 0.35,
      })
      if (ok) playedAny = true
    }
    if (playedAny) return
    const freqs = [2637, 3136, 3520, 4186]
    freqs.forEach((hz, i) => {
      const t = baseAt + i * 0.065 + Math.random() * 0.03
      const env = makeGain(ctx, this.engine.buses.sfx, 0)
      const wet = makeGain(ctx, this.engine.reverbs.heichal, 0.35)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.032 * scale, t + 0.006)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.48)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz * (0.985 + Math.random() * 0.03), t)
      osc.connect(env)
      if (!this.engine.trackTransient(osc, [osc, env, wet])) {
        safeDisconnect([osc, env, wet])
        return
      }
      osc.start(t)
      osc.stop(t + 0.52)
    })
  }

  /** Mikveh immersion water splash for the Kohen Gadol's tevilah. */
  private triggerMikvehSplash(): void {
    if (this.engine.playSample('water_splash', {
      bus: 'sfx',
      gain: 0.28,
      playbackRate: 0.92 + Math.random() * 0.14,
      reverb: 'courtyard',
      reverbGain: 0.42,
    })) {
      return
    }
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    // Plunge body
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.42)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.24, now + 0.07)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.35)
    const bp = makeFilter(ctx, env, 'bandpass', 520, 1.1)
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.25)
    bp.frequency.exponentialRampToValueAtTime(640, now + 1.25)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.pinkNoise
    src.connect(bp)
    if (this.engine.trackTransient(src, [src, bp, env, wet])) {
      src.start(now, Math.random() * 2, 1.4)
    } else {
      safeDisconnect([src, bp, env, wet])
    }
    // Gentle ripple droplets
    for (let i = 0; i < 3; i++) {
      const t = now + 0.35 + i * 0.24
      const dEnv = makeGain(ctx, this.engine.buses.sfx, 0)
      dEnv.gain.setValueAtTime(0.0001, t)
      dEnv.gain.linearRampToValueAtTime(0.035, t + 0.006)
      dEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      const hz = 540 + i * 170
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.exponentialRampToValueAtTime(hz * 1.45, t + 0.12)
      osc.connect(dEnv)
      if (this.engine.trackTransient(osc, [osc, dEnv])) {
        osc.start(t)
        osc.stop(t + 0.16)
      } else {
        safeDisconnect([osc, dEnv])
      }
    }
  }

  /** Hushed awe crowd prostration swell ("Baruch Shem Kevod Malchuso L'Olam Va'ed"). */
  private triggerProstrationSwell(scale = 1): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    for (const [hz, peak] of [[240, 0.14], [520, 0.095]] as const) {
      const env = makeGain(ctx, this.engine.buses.sfx, 0)
      const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.55)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, now)
      env.gain.linearRampToValueAtTime(peak * scale, now + 0.85)
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.8)
      const bp = makeFilter(ctx, env, 'bandpass', hz, 2.5)
      const src = ctx.createBufferSource()
      src.buffer = this.engine.pinkNoise
      src.connect(bp)
      if (this.engine.trackTransient(src, [src, bp, env, wet])) {
        src.start(now, Math.random() * 2, 2.85)
      } else {
        safeDisconnect([src, bp, env, wet])
      }
    }
  }

  /** Wooden Kalpi box shake + two golden Goralos clinking (Yoma 3:9, 39a). */
  private triggerKalpiLottery(): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    // Wooden box shake
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.16
      const env = makeGain(ctx, this.engine.buses.sfx, 0)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.16, t + 0.015)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
      const bp = makeFilter(ctx, env, 'bandpass', 480 + i * 90, 2.2)
      const src = ctx.createBufferSource()
      src.buffer = this.engine.pinkNoise
      src.connect(bp)
      if (this.engine.trackTransient(src, [src, bp, env])) {
        src.start(t, Math.random() * 3, 0.14)
      } else {
        safeDisconnect([src, bp, env])
      }
    }
    // Two golden lots drawn & clinking
    for (const [dt, hz] of [[0.58, 1760], [0.76, 2217]] as const) {
      const t = now + dt
      const env = makeGain(ctx, this.engine.buses.sfx, 0)
      const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.35)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.06, t + 0.005)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.65)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz, t)
      osc.connect(env)
      if (this.engine.trackTransient(osc, [osc, env, wet])) {
        osc.start(t)
        osc.stop(t + 0.68)
      } else {
        safeDisconnect([osc, env, wet])
      }
    }
  }

  /** Crisp aromatic sizzle/hiss of Ketores placed onto glowing coals. */
  private triggerKetoresSizzle(delaySec = 0, scale = 1): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime + delaySec
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.heichal, 0.52)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(0.14 * scale, at + 0.08)
    env.gain.linearRampToValueAtTime(0.08 * scale, at + 0.8)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 2.3)
    const bp = makeFilter(ctx, env, 'bandpass', 3600, 1.3)
    bp.frequency.exponentialRampToValueAtTime(1850, at + 2.1)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.whiteNoise
    src.connect(bp)
    if (this.engine.trackTransient(src, [src, bp, env, wet])) {
      src.start(at, Math.random() * 0.5, 2.35)
    } else {
      safeDisconnect([src, bp, env, wet])
    }
  }

  /** Hushed outer-Heichal whisper tension for Tefillah Ketzarah (Yoma 5:1). */
  private triggerShortPrayerTension(): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.heichal, 0.65)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.055, now + 0.6)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
    const bp = makeFilter(ctx, env, 'bandpass', 720, 3.2)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.pinkNoise
    src.connect(bp)
    if (this.engine.trackTransient(src, [src, bp, env, wet])) {
      src.start(now, Math.random() * 2, 2.45)
    } else {
      safeDisconnect([src, bp, env, wet])
    }
  }

  /** Soft rhythmic 1 upward + 7 downward sprinkling droplets in sacred silence (Yoma 5:3-4). */
  private triggerHazaosSprinkle(): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime + 0.25
    // 1 upward (slightly higher) + pause + 7 downward droplets
    const schedule: readonly (readonly [number, number])[] = [
      [0.0, 960],
      [0.72, 740],
      [1.18, 720],
      [1.64, 705],
      [2.10, 690],
      [2.56, 680],
      [3.02, 665],
      [3.48, 650],
    ]
    for (const [dt, hz] of schedule) {
      const t = now + dt
      const env = makeGain(ctx, this.engine.buses.sfx, 0)
      const wet = makeGain(ctx, this.engine.reverbs.heichal, 0.48)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.042, t + 0.008)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.exponentialRampToValueAtTime(hz * 0.78, t + 0.16)
      osc.connect(env)
      if (this.engine.trackTransient(osc, [osc, env, wet])) {
        osc.start(t)
        osc.stop(t + 0.2)
      } else {
        safeDisconnect([osc, env, wet])
      }
    }
  }

  /** Azazel mountain ridge wind gust dissolving into a radiant major chord as the crimson wool turns white. */
  private triggerAzazelMiracle(): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    // Ridge wind sweep
    const wEnv = makeGain(ctx, this.engine.buses.sfx, 0)
    wEnv.gain.setValueAtTime(0.0001, now)
    wEnv.gain.linearRampToValueAtTime(0.18, now + 0.45)
    wEnv.gain.exponentialRampToValueAtTime(0.0001, now + 2.2)
    const bp = makeFilter(ctx, wEnv, 'bandpass', 520, 1.5)
    bp.frequency.exponentialRampToValueAtTime(1100, now + 1.0)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.pinkNoise
    src.connect(bp)
    if (this.engine.trackTransient(src, [src, bp, wEnv])) {
      src.start(now, Math.random() * 2, 2.25)
    } else {
      safeDisconnect([src, bp, wEnv])
    }
    // Radiant major chord shimmer (D major: D4, F#4, A4, D5)
    const chord = [12, 16, 19, 24] as const
    chord.forEach((semi, idx) => {
      const t = now + 0.55 + idx * 0.09
      const env = makeGain(ctx, this.engine.buses.music, 0)
      const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.55)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.044, t + 0.45)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 3.1)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(pitch(semi), t)
      osc.connect(env)
      if (this.engine.trackTransient(osc, [osc, env, wet])) {
        osc.start(t)
        osc.stop(t + 3.15)
      } else {
        safeDisconnect([osc, env, wet])
      }
    })
  }

  /** Quiet metallic glint when retrieving the golden Kaf and Machtah (zero bells). */
  private triggerSubtleVesselPick(): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime + 0.2
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.heichal, 0.4)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(0.024, at + 0.01)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.45)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(1174.66, at)
    osc.connect(env)
    if (this.engine.trackTransient(osc, [osc, env, wet])) {
      osc.start(at)
      osc.stop(at + 0.48)
    } else {
      safeDisconnect([osc, env, wet])
    }
  }

  /** Night watch torch & Beis HaMoked hearth crackle. */
  private triggerTorchCrackle(scale = 1): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.24 + Math.random() * 0.1
      const env = makeGain(ctx, this.engine.buses.sfx, 0)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.11 * scale, t + 0.008)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      const bp = makeFilter(ctx, env, 'bandpass', 1100 + Math.random() * 1400, 1.6)
      const src = ctx.createBufferSource()
      src.buffer = this.engine.pinkNoise
      src.connect(bp)
      if (this.engine.trackTransient(src, [src, bp, env])) {
        src.start(t, Math.random() * 3, 0.16)
      } else {
        safeDisconnect([src, bp, env])
      }
    }
  }

  /** Play the weekday-night sleeping Levite incident cue (Middos 1:2). */
  playSleepingLeviteIncident(lang?: 'en' | 'he'): void {
    this.triggerSleepingLeviteIncident(0.15, lang)
  }

  /**
   * Procedural audio for "קול בן לוי לוקה ובגדיו נשרפין על שישן לו על משמרו" (Mishnah Middos 1:2):
   * wooden staff strike, startled courtyard cry, garment singe/ember hiss, and optional non-overlapping speech.
   */
  triggerSleepingLeviteIncident(delay = 0.8, speakLang?: 'en' | 'he'): void {
    if (this.disposed || !this.engine.enabled || this.engine.ctx.state !== 'running') return
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (nowMs - this.lastLeviteIncidentMs < 25_000) return
    this.lastLeviteIncidentMs = nowMs

    const ctx = this.engine.ctx
    const baseAt = ctx.currentTime + Math.max(0, delay)
    const open = this.exteriorOpen

    // 1. Wooden staff strike: sharp bandpass crack (~900 Hz) + hollow wooden body thud (~150 Hz).
    const crackEnv = makeGain(ctx, this.engine.buses.sfx, 0)
    const crackWet = makeGain(ctx, this.engine.reverbs.courtyard, 0.35)
    crackEnv.connect(crackWet)
    crackEnv.gain.setValueAtTime(0.0001, baseAt)
    crackEnv.gain.linearRampToValueAtTime(0.26 * open, baseAt + 0.004)
    crackEnv.gain.exponentialRampToValueAtTime(0.0001, baseAt + 0.12)
    const crackBp = makeFilter(ctx, crackEnv, 'bandpass', 900, 2.4)
    const crackSrc = ctx.createBufferSource()
    crackSrc.buffer = this.engine.whiteNoise
    crackSrc.connect(crackBp)
    if (this.engine.trackTransient(crackSrc, [crackSrc, crackBp, crackEnv, crackWet])) {
      crackSrc.start(baseAt, Math.random() * 0.4, 0.14)
    } else {
      safeDisconnect([crackSrc, crackBp, crackEnv, crackWet])
    }

    const thudEnv = makeGain(ctx, this.engine.buses.sfx, 0)
    const thudWet = makeGain(ctx, this.engine.reverbs.courtyard, 0.32)
    thudEnv.connect(thudWet)
    thudEnv.gain.setValueAtTime(0.0001, baseAt)
    thudEnv.gain.linearRampToValueAtTime(0.24 * open, baseAt + 0.006)
    thudEnv.gain.exponentialRampToValueAtTime(0.0001, baseAt + 0.14)
    const thudOsc = ctx.createOscillator()
    thudOsc.type = 'triangle'
    thudOsc.frequency.setValueAtTime(165, baseAt)
    thudOsc.frequency.exponentialRampToValueAtTime(72, baseAt + 0.12)
    thudOsc.connect(thudEnv)
    if (this.engine.trackTransient(thudOsc, [thudOsc, thudEnv, thudWet])) {
      thudOsc.start(baseAt)
      thudOsc.stop(baseAt + 0.16)
    } else {
      safeDisconnect([thudOsc, thudEnv, thudWet])
    }

    // 2. Resonant distant courtyard startled exclamation echoing across the Azarah.
    const cryAt = baseAt + 0.08
    const cryOut = makeGain(ctx, this.engine.buses.sfx, 0)
    const cryWet = makeGain(ctx, this.engine.reverbs.courtyard, 0.62)
    cryOut.connect(cryWet)
    cryOut.gain.setValueAtTime(0.0001, cryAt)
    cryOut.gain.linearRampToValueAtTime(0.115 * open, cryAt + 0.045)
    cryOut.gain.exponentialRampToValueAtTime(0.082 * open, cryAt + 0.24)
    cryOut.gain.exponentialRampToValueAtTime(0.0001, cryAt + 0.68)
    const f1 = makeFilter(ctx, cryOut, 'bandpass', 780, 4.8)
    f1.frequency.exponentialRampToValueAtTime(610, cryAt + 0.62)
    const f2 = makeFilter(ctx, cryOut, 'bandpass', 1280, 5.6)
    f2.frequency.exponentialRampToValueAtTime(1090, cryAt + 0.62)
    const cryOsc = ctx.createOscillator()
    cryOsc.type = 'sawtooth'
    cryOsc.frequency.setValueAtTime(285, cryAt)
    cryOsc.frequency.exponentialRampToValueAtTime(415, cryAt + 0.075)
    cryOsc.frequency.exponentialRampToValueAtTime(320, cryAt + 0.62)
    cryOsc.connect(f1)
    cryOsc.connect(f2)
    if (this.engine.trackTransient(cryOsc, [cryOsc, f1, f2, cryOut, cryWet])) {
      cryOsc.start(cryAt)
      cryOsc.stop(cryAt + 0.72)
    } else {
      safeDisconnect([cryOsc, f1, f2, cryOut, cryWet])
    }

    // 3. Garment singe & ember hiss (high-pass crackle sizzle + warm flame whoosh over 1.4s).
    const singeAt = baseAt + 0.18
    const whooshEnv = makeGain(ctx, this.engine.buses.sfx, 0)
    const whooshWet = makeGain(ctx, this.engine.reverbs.courtyard, 0.28)
    whooshEnv.connect(whooshWet)
    whooshEnv.gain.setValueAtTime(0.0001, singeAt)
    whooshEnv.gain.linearRampToValueAtTime(0.115 * open, singeAt + 0.14)
    whooshEnv.gain.exponentialRampToValueAtTime(0.045 * open, singeAt + 0.8)
    whooshEnv.gain.exponentialRampToValueAtTime(0.0001, singeAt + 1.42)
    const whooshBp = makeFilter(ctx, whooshEnv, 'bandpass', 680, 1.1)
    whooshBp.frequency.exponentialRampToValueAtTime(1450, singeAt + 0.35)
    whooshBp.frequency.exponentialRampToValueAtTime(480, singeAt + 1.38)
    const whooshSrc = ctx.createBufferSource()
    whooshSrc.buffer = this.engine.pinkNoise
    whooshSrc.connect(whooshBp)
    if (this.engine.trackTransient(whooshSrc, [whooshSrc, whooshBp, whooshEnv, whooshWet])) {
      whooshSrc.start(singeAt, Math.random() * 2.5, 1.48)
    } else {
      safeDisconnect([whooshSrc, whooshBp, whooshEnv, whooshWet])
    }

    const sizzleEnv = makeGain(ctx, this.engine.buses.sfx, 0)
    sizzleEnv.gain.setValueAtTime(0.0001, singeAt)
    sizzleEnv.gain.linearRampToValueAtTime(0.068 * open, singeAt + 0.08)
    sizzleEnv.gain.exponentialRampToValueAtTime(0.0001, singeAt + 1.35)
    const sizzleHp = makeFilter(ctx, sizzleEnv, 'highpass', 3200, 0.9)
    const sizzleSrc = ctx.createBufferSource()
    sizzleSrc.buffer = this.engine.whiteNoise
    sizzleSrc.connect(sizzleHp)
    if (this.engine.trackTransient(sizzleSrc, [sizzleSrc, sizzleHp, sizzleEnv])) {
      sizzleSrc.start(singeAt, Math.random() * 0.3, 1.4)
    } else {
      safeDisconnect([sizzleSrc, sizzleHp, sizzleEnv])
    }

    for (let i = 0; i < 4; i++) {
      const popAt = singeAt + 0.14 + i * 0.24 + Math.random() * 0.08
      const pEnv = makeGain(ctx, this.engine.buses.sfx, 0)
      pEnv.gain.setValueAtTime(0.0001, popAt)
      pEnv.gain.linearRampToValueAtTime(0.08 * open, popAt + 0.005)
      pEnv.gain.exponentialRampToValueAtTime(0.0001, popAt + 0.065)
      const pHp = makeFilter(ctx, pEnv, 'highpass', 2800 + Math.random() * 1400, 1.2)
      const pSrc = ctx.createBufferSource()
      pSrc.buffer = this.engine.pinkNoise
      pSrc.connect(pHp)
      if (this.engine.trackTransient(pSrc, [pSrc, pHp, pEnv])) {
        pSrc.start(popAt, Math.random() * 3, 0.08)
      } else {
        safeDisconnect([pSrc, pHp, pEnv])
      }
    }

    // 4. Optional concise spoken call-and-response via speechSynthesis (non-overlapping, respects mute/volume).
    if (
      typeof window !== 'undefined'
      && 'speechSynthesis' in window
      && typeof SpeechSynthesisUtterance !== 'undefined'
      && this.engine.enabled
      && this.engine.state.master > 0.01
      && !window.speechSynthesis.speaking
    ) {
      const resolvedLang: 'en' | 'he' = speakLang
        ?? (typeof document !== 'undefined'
          && (document.documentElement.lang?.startsWith('he') || document.documentElement.dir === 'rtl')
          ? 'he'
          : 'en')
      const speechDelayMs = Math.max(0, Math.round((delay + 0.68) * 1000))
      const timer = window.setTimeout(() => {
        this.pendingTimers.delete(timer)
        if (
          this.disposed
          || !this.engine.enabled
          || this.engine.state.master <= 0.01
          || window.speechSynthesis.speaking
        ) return
        try {
          const utter = new SpeechSynthesisUtterance(
            resolvedLang === 'he'
              ? 'מה קול בעזרה? קול בן לוי לוקה ובגדיו נשרפין על שישן לו על משמרו!'
              : 'What is that sound in the Courtyard? The voice of a Levite being struck and his garment singed because he fell asleep on his watch!',
          )
          utter.lang = resolvedLang === 'he' ? 'he-IL' : 'en-US'
          utter.rate = resolvedLang === 'he' ? 0.96 : 0.98
          utter.volume = clamp01(this.engine.state.master * 0.9)
          window.speechSynthesis.speak(utter)
        } catch {
          // Speech synthesis may be unavailable in headless or restricted contexts.
        }
      }, speechDelayMs)
      this.pendingTimers.add(timer)
    }
  }

  /**
   * Solemn elders' chant cadence for the Oath of the Kohen Gadol (Yoma 1:5):
   * deep minor-mode male-register formant chord (zero bells) followed by a hushed descending cadence.
   */
  triggerMishmarOathCue(delay = 0.25): void {
    if (this.disposed || !this.engine.enabled || this.engine.ctx.state !== 'running') return
    const ctx = this.engine.ctx
    const baseAt = ctx.currentTime + Math.max(0, delay)
    const dest = this.graph ? this.graph.musicGain : this.engine.buses.music
    // Minor liturgical chord: D2 foundation + D3, F3, A3 male-register formant voices.
    const chord = [
      { semi: -12, level: 0.036 },
      { semi: 0, level: 0.048 },
      { semi: 3, level: 0.04 },
      { semi: 7, level: 0.036 },
    ] as const
    for (const voice of chord) {
      const env = makeGain(ctx, dest, 0)
      const wetC = makeGain(ctx, this.engine.reverbs.courtyard, 0.56)
      const wetH = makeGain(ctx, this.engine.reverbs.heichal, 0.24)
      env.connect(wetC)
      env.connect(wetH)
      env.gain.setValueAtTime(0.0001, baseAt)
      env.gain.linearRampToValueAtTime(voice.level, baseAt + 0.65)
      env.gain.linearRampToValueAtTime(voice.level * 0.82, baseAt + 2.25)
      env.gain.exponentialRampToValueAtTime(0.0001, baseAt + 3.6)
      const f1 = makeFilter(ctx, env, 'bandpass', 420, 3.6)
      const f2 = makeFilter(ctx, env, 'bandpass', 920, 4.4)
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(pitch(voice.semi), baseAt)
      osc.connect(f1)
      osc.connect(f2)
      if (this.engine.trackTransient(osc, [osc, f1, f2, env, wetC, wetH])) {
        osc.start(baseAt)
        osc.stop(baseAt + 3.68)
      } else {
        safeDisconnect([osc, f1, f2, env, wetC, wetH])
      }
    }
    // Hushed descending cadence evoking "הוא פורש ובוכה והן פורשין ובוכין".
    const descent = [3, 1, 0] as const
    descent.forEach((semi, idx) => {
      const t = baseAt + 2.15 + idx * 0.92
      const env = makeGain(ctx, dest, 0)
      const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.6)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.032 - idx * 0.005, t + 0.18)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 1.15)
      const f1 = makeFilter(ctx, env, 'bandpass', 390, 4.0)
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(pitch(semi), t)
      osc.frequency.exponentialRampToValueAtTime(pitch(semi - 0.15), t + 1.05)
      osc.connect(f1)
      if (this.engine.trackTransient(osc, [osc, f1, env, wet])) {
        osc.start(t)
        osc.stop(t + 1.2)
      } else {
        safeDisconnect([osc, f1, env, wet])
      }
    })
  }

  /**
   * Warm antiphonal two-choir Mishmar blessing cadence for Shabbos watch turnover (Berachos 12a / Tamid):
   * departing watch phrase answered by incoming watch in warm fifth/octave harmony.
   */
  triggerMishmarBlessingCue(delay = 0.2): void {
    if (this.disposed || !this.engine.enabled || this.engine.ctx.state !== 'running') return
    const ctx = this.engine.ctx
    const baseAt = ctx.currentTime + Math.max(0, delay)
    const dest = this.graph ? this.graph.musicGain : this.engine.buses.music
    const makePan = (panVal: number, output: AudioNode): { input: AudioNode; extra: AudioNode[] } => {
      if (typeof ctx.createStereoPanner === 'function') {
        const pan = ctx.createStereoPanner()
        pan.pan.value = panVal
        pan.connect(output)
        return { input: pan, extra: [pan] }
      }
      return { input: output, extra: [] }
    }

    // Departing Mishmar phrase (gentle ascending D3 -> E3 -> F#3 -> A3, left side).
    const departing = [0, 2, 4, 7] as const
    departing.forEach((semi, idx) => {
      const t = baseAt + idx * 0.34
      const pan = makePan(-0.45, dest)
      const env = makeGain(ctx, pan.input, 0)
      const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.52)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.044, t + 0.08)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.62)
      const f1 = makeFilter(ctx, env, 'bandpass', 520, 3.5)
      const f2 = makeFilter(ctx, env, 'bandpass', 1180, 4.2)
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(pitch(semi), t)
      osc.connect(f1)
      osc.connect(f2)
      const nodes: AudioNode[] = [osc, f1, f2, env, wet, ...pan.extra]
      if (this.engine.trackTransient(osc, nodes)) {
        osc.start(t)
        osc.stop(t + 0.66)
      } else {
        safeDisconnect(nodes)
      }
    })

    // Incoming Mishmar responsive chord (warm fifth/octave A3 + D4 + F#4, right side).
    const answering = [7, 12, 16] as const
    const ansAt = baseAt + 1.55
    answering.forEach((semi, idx) => {
      const t = ansAt + idx * 0.07
      const pan = makePan(0.45, dest)
      const env = makeGain(ctx, pan.input, 0)
      const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.62)
      env.connect(wet)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.046, t + 0.35)
      env.gain.linearRampToValueAtTime(0.036, t + 1.85)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 2.85)
      const f1 = makeFilter(ctx, env, 'bandpass', 540, 3.4)
      const f2 = makeFilter(ctx, env, 'bandpass', 1240, 4.0)
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(pitch(semi), t)
      osc.connect(f1)
      osc.connect(f2)
      const nodes: AudioNode[] = [osc, f1, f2, env, wet, ...pan.extra]
      if (this.engine.trackTransient(osc, nodes)) {
        osc.start(t)
        osc.stop(t + 2.92)
      } else {
        safeDisconnect(nodes)
      }
    })
  }

  /** Silver Machtah scraping glowing coals on the Mizbeach (Terumas HaDeshen). */
  private triggerMachtahScrape(): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    // Metallic silver scrape
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.3)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.14, now + 0.08)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.95)
    const bp = makeFilter(ctx, env, 'bandpass', 1450, 2.8)
    bp.frequency.exponentialRampToValueAtTime(2600, now + 0.55)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.whiteNoise
    src.connect(bp)
    if (this.engine.trackTransient(src, [src, bp, env, wet])) {
      src.start(now, Math.random() * 0.5, 1.0)
    } else {
      safeDisconnect([src, bp, env, wet])
    }
    // Subtle silver pan ring
    const rEnv = makeGain(ctx, this.engine.buses.sfx, 0)
    rEnv.gain.setValueAtTime(0.0001, now + 0.18)
    rEnv.gain.linearRampToValueAtTime(0.036, now + 0.19)
    rEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.85)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(1680, now + 0.18)
    osc.connect(rEnv)
    if (this.engine.trackTransient(osc, [osc, rEnv])) {
      osc.start(now + 0.18)
      osc.stop(now + 0.88)
    } else {
      safeDisconnect([osc, rEnv])
    }
  }

  /** Ben Katin's wooden muchni winch creak + 12 Kiyor spouts splashing + firewood crackle (Tamid 1:4, Yoma 3:10). */
  private triggerMuchniWinch(isTent: boolean): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    // Wooden winch creak (skipped in Mishkan/Shiloh which had no muchni wheel)
    if (!isTent) {
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.36
        const env = makeGain(ctx, this.engine.buses.sfx, 0)
        const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.35)
        env.connect(wet)
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.095, t + 0.06)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
        const osc = ctx.createOscillator()
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(118 + i * 12, t)
        osc.frequency.exponentialRampToValueAtTime(92 + i * 8, t + 0.28)
        const lp = makeFilter(ctx, env, 'bandpass', 340, 2.4)
        osc.connect(lp)
        if (this.engine.trackTransient(osc, [osc, lp, env, wet])) {
          osc.start(t)
          osc.stop(t + 0.34)
        } else {
          safeDisconnect([osc, lp, env, wet])
        }
      }
    }
    // 12 spouts splashing + firewood crackle
    this.triggerLiquidPour(isTent ? 0.1 : 0.72, 1.0)
    this.triggerTorchCrackle(0.8)
  }

  /** Great Heichal Gate deep bronze/cedar groan heard as far as Jericho (Tamid 3:7). */
  private triggerGreatGateGroan(isTent: boolean): void {
    if (isTent) return
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.65)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.16 * this.exteriorOpen, now + 0.28)
    env.gain.linearRampToValueAtTime(0.12 * this.exteriorOpen, now + 1.1)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.95)
    const bp = makeFilter(ctx, env, 'lowpass', 310, 2.2)
    bp.frequency.exponentialRampToValueAtTime(135, now + 1.8)
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(74, now)
    osc.frequency.exponentialRampToValueAtTime(52, now + 1.85)
    osc.connect(bp)
    if (this.engine.trackTransient(osc, [osc, bp, env, wet])) {
      osc.start(now)
      osc.stop(now + 2.0)
    } else {
      safeDisconnect([osc, bp, env, wet])
    }
  }

  /** Warm golden Menorah lamp tending & oil kindling shimmer. */
  private triggerMenorahKindling(delaySec = 0): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime + delaySec
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.heichal, 0.45)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(0.045, at + 0.04)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.75)
    const bp = makeFilter(ctx, env, 'bandpass', 2200, 2.2)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.pinkNoise
    src.connect(bp)
    if (this.engine.trackTransient(src, [src, bp, env, wet])) {
      src.start(at, Math.random() * 3, 0.8)
    } else {
      safeDisconnect([src, bp, env, wet])
    }
  }

  /** Booming resonant Magrefah signaling Kohanim, Levi'im, and Rosh HaMa'amad (Tamid 5:6). */
  private triggerMagrefah(): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    const signal = this.positionSignal(this.era === 'bayis_shlishi' ? INSTRUMENTS.magrefah.position : ERA_LAYOUT[this.era].altar, now)
    // Resonant multi-pipe bronze chord boom echoing across courtyard & Heichal
    for (const [hz, level] of [[98, 0.14], [147, 0.11], [220, 0.08], [330, 0.055]] as const) {
      const env = makeGain(ctx, signal, 0)
      const wetC = makeGain(ctx, this.engine.reverbs.courtyard, 0.6)
      const wetH = makeGain(ctx, this.engine.reverbs.heichal, 0.45)
      env.connect(wetC)
      env.connect(wetH)
      env.gain.setValueAtTime(0.0001, now)
      env.gain.linearRampToValueAtTime(level * this.exteriorOpen, now + 0.045)
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
      const lp = makeFilter(ctx, env, 'lowpass', 780)
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(hz, now)
      osc.frequency.exponentialRampToValueAtTime(hz * 0.96, now + 2.3)
      osc.connect(lp)
      if (this.engine.trackTransient(osc, [osc, lp, env, wetC, wetH])) {
        osc.start(now)
        osc.stop(now + 2.45)
      } else {
        safeDisconnect([osc, lp, env, wetC, wetH])
      }
    }
  }

  /** Ben Arza's bronze cymbal (tziltzal) signaling the Levi'im to begin Shir Shel Yom (Tamid 7:3). */
  private triggerBenArzaCymbal(delaySec = 0): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime + delaySec
    const signal = this.positionSignal(FESTIVAL_SITES[this.era].duchan, at)
    const env = makeGain(ctx, signal, 0)
    const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.55)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(0.11 * this.exteriorOpen, at + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 1.85)
    const hp = makeFilter(ctx, env, 'highpass', 3800, 0.9)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.whiteNoise
    src.connect(hp)
    if (this.engine.trackTransient(src, [src, hp, env, wet])) {
      src.start(at, Math.random() * 0.4, 1.9)
    } else {
      safeDisconnect([src, hp, env, wet])
    }
    // Metallic shimmer ring
    const rEnv = makeGain(ctx, signal, 0)
    rEnv.gain.setValueAtTime(0.0001, at)
    rEnv.gain.linearRampToValueAtTime(0.042 * this.exteriorOpen, at + 0.008)
    rEnv.gain.exponentialRampToValueAtTime(0.0001, at + 1.6)
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(2489, at)
    osc.connect(rEnv)
    if (this.engine.trackTransient(osc, [osc, rEnv])) {
      osc.start(at)
      osc.stop(at + 1.65)
    } else {
      safeDisconnect([osc, rEnv])
    }
  }

  /** Wine libation / Kiyor spouts pouring stream. */
  private triggerLiquidPour(delaySec = 0, scale = 1): void {
    const ctx = this.engine.ctx
    const at = ctx.currentTime + delaySec
    if (this.engine.playSample('water_pour', {
      bus: 'sfx',
      startAt: at,
      gain: 0.18 * scale,
      playbackRate: 0.95 + Math.random() * 0.12,
      duration: 0.85,
      reverb: 'courtyard',
      reverbGain: 0.28,
    })) {
      return
    }
    const env = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.28)
    env.connect(wet)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(0.14 * scale, at + 0.12)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 1.35)
    const bp = makeFilter(ctx, env, 'bandpass', 1350, 1.2)
    bp.frequency.exponentialRampToValueAtTime(1950, at + 0.9)
    const src = ctx.createBufferSource()
    src.buffer = this.engine.pinkNoise
    src.connect(bp)
    if (this.engine.trackTransient(src, [src, bp, env, wet])) {
      src.start(at, Math.random() * 2.5, 1.4)
    } else {
      safeDisconnect([src, bp, env, wet])
    }
  }

  /** Evening Ne'ilah: metallic ring/key jingle followed by heavy bronze gates bolting shut. */
  private triggerGateNeilah(): void {
    const ctx = this.engine.ctx
    const now = ctx.currentTime
    // Metallic keys jingling
    for (const [dt, hz] of [[0, 2960], [0.09, 3440], [0.18, 2720]] as const) {
      const t = now + dt
      const env = makeGain(ctx, this.engine.buses.sfx, 0)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.04, t + 0.005)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz, t)
      osc.connect(env)
      if (this.engine.trackTransient(osc, [osc, env])) {
        osc.start(t)
        osc.stop(t + 0.26)
      } else {
        safeDisconnect([osc, env])
      }
    }
    // Heavy bronze gate thud + iron bolt locking
    const thudAt = now + 0.45
    const tEnv = makeGain(ctx, this.engine.buses.sfx, 0)
    const wet = makeGain(ctx, this.engine.reverbs.courtyard, 0.62)
    tEnv.connect(wet)
    tEnv.gain.setValueAtTime(0.0001, thudAt)
    tEnv.gain.linearRampToValueAtTime(0.24, thudAt + 0.015)
    tEnv.gain.exponentialRampToValueAtTime(0.0001, thudAt + 0.65)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(105, thudAt)
    osc.frequency.exponentialRampToValueAtTime(42, thudAt + 0.32)
    osc.connect(tEnv)
    if (this.engine.trackTransient(osc, [osc, tEnv, wet])) {
      osc.start(thudAt)
      osc.stop(thudAt + 0.68)
    } else {
      safeDisconnect([osc, tEnv, wet])
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const timer of this.pendingTimers) window.clearTimeout(timer)
    this.pendingTimers.clear()
    this.unsubscribeEngine()
    this.unsubscribeFireLoop?.()
    this.unsubscribeFireLoop = undefined
    if (this.studioDucked) {
      this.studioDucked = false
      this.engine.setDuck('ambient', 1, 0.1)
      this.engine.setDuck('music', 1, 0.1)
    }
    this.festival?.stop(true)
    this.festival = undefined
    for (const old of this.fadingFestivals) old.stop(true)
    this.fadingFestivals.clear()
    if (this.graph) {
      const now = this.engine.ctx.currentTime
      for (const s of this.graph.sources) {
        try { s.stop(now) } catch { /* already stopped */ }
      }
      safeDisconnect(this.graph.nodes)
      this.graph = undefined
    }
  }
}
