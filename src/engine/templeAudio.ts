import { AMAH, DUCHAN, HEICHAL, KIYOR, KODESH_HAKODASHIM, MIZBEACH_HAOLAH, WATER_PATH, type Vec3 } from '../data/dimensions'
import { ERA_LAYOUT, type TempleEraId } from '../data/eras'

type CameraPosition = { x: number; y: number; z: number }
type SoundOptions = { insideSanctuary?: boolean; stageId?: string | null; era?: string }

// Stage identifiers from the two sequences, in place of fragile numeric indexes.
const signals = new Set(['morning_tamid', 'torah_musaf', 'nisuch_hayayin'])
const melody = [0, 7, 10, 7, 3, 1, 0, -5, 0, 3, 7, 3]
const fifth = 3 / 2
const root = 146.83

function gain(ctx: AudioContext, output: AudioNode, value = 0): GainNode {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(output)
  return node
}

function filter(ctx: AudioContext, output: AudioNode, type: BiquadFilterType, hz: number) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = hz
  node.Q.value = 0.72
  node.connect(output)
  return node
}

function tone(ctx: AudioContext, output: AudioNode, frequency: number, type: OscillatorType, start: number, end?: number) {
  const oscillator = ctx.createOscillator()
  oscillator.type = type
  oscillator.frequency.value = frequency
  oscillator.connect(output)
  oscillator.start(start)
  if (end !== undefined) oscillator.stop(end)
}

// A mixture of low-pass poles approximates the 3 dB/octave falloff of pink noise.
function pinkNoise(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let slow = 0, mid = 0, fast = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    slow = 0.997 * slow + 0.025 * white
    mid = 0.965 * mid + 0.085 * white
    fast = 0.57 * fast + 0.31 * white
    data[i] = (slow + mid + fast + 0.11 * white) * 0.44
  }
  return buffer
}

function reverberate(ctx: AudioContext, input: AudioNode, output: AudioNode) {
  const response = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.8), ctx.sampleRate)
  for (let channel = 0; channel < response.numberOfChannels; channel++) {
    const data = response.getChannelData(channel)
    for (let i = Math.floor(ctx.sampleRate * 0.025); i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-5 * i / data.length)
    }
  }
  const room = ctx.createConvolver()
  room.buffer = response
  input.connect(room)
  room.connect(filter(ctx, gain(ctx, output, 0.4), 'lowpass', 1500))
}

function createMix(ctx: AudioContext) {
  const master = gain(ctx, ctx.destination)
  const fire = gain(ctx, master)
  const wind = gain(ctx, master)
  const water = gain(ctx, master)
  const strings = gain(ctx, master)
  const hush = gain(ctx, master)
  const noise = pinkNoise(ctx)
  const now = ctx.currentTime
  function bed(destination: AudioNode, offset: number) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    source.connect(destination)
    source.start(now, offset)
  }
  bed(filter(ctx, fire, 'lowpass', 440), 0)
  bed(filter(ctx, wind, 'lowpass', 210), 2)
  const flow = filter(ctx, water, 'bandpass', 1700)
  bed(flow, 4)
  const shimmer = ctx.createGain()
  shimmer.gain.value = 370
  shimmer.connect(flow.frequency)
  tone(ctx, shimmer, 0.32, 'sine', now)

  tone(ctx, hush, root, 'sine', now)
  tone(ctx, gain(ctx, hush, 0.42), root * fifth, 'sine', now)
  tone(ctx, gain(ctx, hush, 0.16), root * 2.002, 'sine', now)
  reverberate(ctx, hush, master)
  master.gain.setTargetAtTime(0.23, now, 0.35)
  return { master, fire, wind, water, strings, hush, noise }
}

type Mix = ReturnType<typeof createMix>

// Distance to the entire channel, including the long stretches between waypoints.
function channelDistance(x: number, y: number, z: number) {
  let nearest = Infinity
  for (let i = 1; i < WATER_PATH.length; i++) {
    const [ax, ay, az] = WATER_PATH[i - 1]
    const [bx, by, bz] = WATER_PATH[i]
    const dx = bx - ax, dy = by - ay, dz = bz - az
    const projection = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)
    const t = Math.max(0, Math.min(1, projection))
    nearest = Math.min(nearest, Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t))
  }
  return nearest
}

const waterPoints: Record<TempleEraId, Vec3> = {
  mishkan: ERA_LAYOUT.mishkan.kiyor,
  shiloh: ERA_LAYOUT.shiloh.kiyor,
  bayis_rishon: ERA_LAYOUT.bayis_rishon.sea,
  bayis_sheni_ezra: ERA_LAYOUT.bayis_sheni_ezra.kiyor,
  bayis_sheni: ERA_LAYOUT.bayis_sheni.kiyor,
  bayis_shlishi: KIYOR.position,
}

const wing = DUCHAN.wings[1]
const duchanX = (wing.x[0] + wing.x[1]) / 2
const duchanZ = (wing.z[0] + wing.z[1]) / 2
const tentPlan = (era: TempleEraId) => era === 'mishkan' || era === 'shiloh'
const secondHouse = (era: TempleEraId) => era === 'bayis_sheni_ezra' || era === 'bayis_sheni'
const falloff = (distance: number, radius: number) => 1 / (1 + (distance / radius) ** 2)

// The host may supply a cutaway-aware override. Otherwise, keep a camera
// flying above the roof outdoors even when it crosses the rooms on the map.
function inSanctuary(era: TempleEraId, x: number, y: number, z: number) {
  if (tentPlan(era)) {
    const { tent } = ERA_LAYOUT.mishkan
    return x >= tent.x0 && x <= tent.x1 && Math.abs(z) <= tent.halfWidth && y >= 0 && y <= tent.height
  }
  const hall = HEICHAL.interior, inner = KODESH_HAKODASHIM.interior
  const east = era === 'bayis_rishon' ? -74 : secondHouse(era) ? -73 : hall.x[1]
  const floor = era === 'bayis_rishon' ? 0 : secondHouse(era) ? ERA_LAYOUT.bayis_sheni.levels.ulam : hall.y[0]
  const height = era === 'bayis_sheni_ezra' ? 30 : x <= inner.x[1] ? 20 : era === 'bayis_rishon' ? ERA_LAYOUT.bayis_rishon.house.height : 40
  return x >= inner.x[0] && x <= east && Math.abs(z) <= hall.z[1] && y >= floor && y <= floor + height
}

export class TempleAudio {
  private context?: AudioContext
  private mix?: Mix
  private enabled = false
  private disposed = false
  private stage: string | null = null
  private nextNote = 0
  private nextCrackle = 0
  private note = 0
  private nextMix = 0

  isEnabled(): boolean {
    return this.enabled
  }

  async setEnabled(enabled: boolean): Promise<void> {
    if (this.disposed || enabled === this.enabled) return
    if (!enabled) {
      this.release()
      return
    }
    if (typeof AudioContext === 'undefined') return
    let context: AudioContext | undefined
    try {
      context = new AudioContext()
      this.context = context
      this.enabled = true
      if (context.state === 'suspended') await context.resume()
      if (this.context !== context) return
      this.mix = createMix(context)
      this.nextMix = this.nextNote = this.nextCrackle = 0
      this.stage = null
    } catch {
      // A missing output device or denied playback must leave the viewer usable.
      if (this.context === context) this.release()
    }
  }

  async toggle(): Promise<boolean> {
    await this.setEnabled(!this.enabled)
    return this.enabled
  }

  update(cameraMeters: CameraPosition, opts: SoundOptions = {}): void {
    const ctx = this.context, mix = this.mix
    if (!ctx || !mix || !this.enabled) return
    const stage = opts.stageId ?? null
    if (stage && stage !== this.stage && signals.has(stage)) this.triggerTrumpetSignal()
    this.stage = stage

    // Drive events from the audio clock. No background timers survive pause or disposal.
    const now = ctx.currentTime
    if (now < this.nextMix) return
    this.nextMix = now + 1 / 30
    const x = cameraMeters.x / AMAH, y = cameraMeters.y / AMAH, z = cameraMeters.z / AMAH
    if (![x, y, z].every(Number.isFinite)) return
    const era = opts.era && Object.hasOwn(waterPoints, opts.era) ? opts.era as TempleEraId : 'bayis_shlishi'
    const [ax, ay, az] = ERA_LAYOUT[era].altar
    const fireHeight = tentPlan(era) ? 3 : era === 'bayis_rishon' ? 10
      : MIZBEACH_HAOLAH.topY - MIZBEACH_HAOLAH.position[1]
    const fire = falloff(Math.hypot(x - ax, y - ay - fireHeight, z - az), tentPlan(era) ? 10 : 28)
    const [wx, wy, wz] = waterPoints[era]
    let waterDistance = Math.hypot(x - wx, y - wy, z - wz)
    if (era === 'bayis_shlishi') waterDistance = Math.min(waterDistance, channelDistance(x, y, z))
    const platform = era === 'bayis_shlishi' ? duchanX : 12
    const music = tentPlan(era) ? 0 : falloff(Math.hypot(x - platform, y - ay, Math.abs(z) - duchanZ), 24)
    const inside = opts.insideSanctuary ?? inSanctuary(era, x, y, z)
    const open = inside ? 0.055 : 1
    mix.wind.gain.setTargetAtTime(0.105 * open, now, 0.65)
    mix.fire.gain.setTargetAtTime(0.55 * fire * open, now, 0.32)
    mix.water.gain.setTargetAtTime(0.43 * falloff(waterDistance, 13) * open, now, 0.35)
    mix.strings.gain.setTargetAtTime(0.095 * music * open, now, 0.5)
    mix.hush.gain.setTargetAtTime(inside ? 0.047 : 0, now, 0.75)

    if (now >= this.nextCrackle && fire * open > 0.03) {
      this.nextCrackle = now + 0.16 + Math.random() * 0.88
      const pop = ctx.createBufferSource()
      pop.buffer = mix.noise
      const envelope = gain(ctx, mix.fire)
      pop.connect(filter(ctx, envelope, 'bandpass', 1200 + Math.random() * 2000))
      envelope.gain.setValueAtTime(0, now)
      envelope.gain.linearRampToValueAtTime(0.24 + Math.random() * 0.55, now + 0.004)
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.055 + Math.random() * 0.1)
      pop.start(now, Math.random() * 5, 0.16)
    }
    if (now >= this.nextNote && music * open > 0.035) {
      const hz = root * 2 * 2 ** (melody[this.note++ % melody.length] / 12)
      this.nextNote = now + 1.45 + Math.random() * 1.15
      const pluck = gain(ctx, mix.strings)
      pluck.gain.setValueAtTime(0, now)
      pluck.gain.linearRampToValueAtTime(1, now + 0.018)
      pluck.gain.exponentialRampToValueAtTime(0.0001, now + 3.5)
      const body = filter(ctx, pluck, 'lowpass', 1650)
      body.frequency.exponentialRampToValueAtTime(480, now + 1.2)
      tone(ctx, body, hz, 'triangle', now, now + 3.5)
      tone(ctx, gain(ctx, body, 0.24), hz * 2.003, 'sine', now, now + 3.5)
    }
  }

  triggerTrumpetSignal(): void {
    const ctx = this.context, mix = this.mix
    if (!ctx || !mix || !this.enabled) return
    const now = ctx.currentTime
    const signal = gain(ctx, mix.master)
    signal.gain.setValueAtTime(0, now)
    signal.gain.linearRampToValueAtTime(0.042, now + 0.14)
    signal.gain.linearRampToValueAtTime(0.032, now + 0.86)
    signal.gain.exponentialRampToValueAtTime(0.0001, now + 1.95)
    for (const hz of [root * 2, root * 2 * fifth]) {
      tone(ctx, signal, hz, 'triangle', now, now + 2)
      tone(ctx, gain(ctx, signal, 0.21), hz * 2, 'sine', now, now + 2)
    }
  }

  private release() {
    const ctx = this.context
    this.enabled = false
    this.context = this.mix = undefined
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
  }

  dispose(): void {
    this.disposed = true
    this.release()
  }
}
