import { AMAH, DUCHAN, HEICHAL, KIYOR, KODESH_HAKODASHIM, MIZBEACH_HAOLAH, WATER_PATH, type Vec3 } from '../data/dimensions'
import { ERA_LAYOUT, type TempleEraId } from '../data/eras'
import type { FestivalAudioCue } from '../data/events'

type CameraPosition = { x: number; y: number; z: number }
type SoundOptions = { insideSanctuary?: boolean; stageId?: string | null; era?: string; cue?: FestivalAudioCue | null }

// Stage identifiers from the two sequences of the Avodah, in place of fragile numeric indexes.
const signals = new Set([
  'morning_tamid',
  'torah_musaf',
  'nisuch_hayayin',
  'daily_birkas_kohanim_shir',
  'daily_afternoon_tamid_menorah',
])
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
  // The court answers the instruments of the festivals.
  const hall = ctx.createGain()
  reverberate(ctx, hall, master)
  master.gain.setTargetAtTime(0.23, now, 0.35)
  return { master, fire, wind, water, strings, hush, hall, noise }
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

// ---------------------------------------------------------------------------
// The sounds of the festivals
// ---------------------------------------------------------------------------

/** A semitone above the root of the house melody, in the octave of a low voice. */
const pitch = (semitones: number) => root * 2 ** (semitones / 12)

interface Note {
  hz: number
  at: number
  length: number
  level: number
  attack?: number
  release?: number
}

/** Overtones of each instrument, from the fundamental up. */
const TIMBRES = {
  // A ram's horn is strong in its lower overtones and rough at the top.
  horn: [1, 0.82, 0.66, 0.5, 0.3, 0.2, 0.12, 0.08, 0.05],
  // A thin silver tube rings higher.
  trumpet: [0.7, 1, 0.9, 0.72, 0.6, 0.44, 0.34, 0.24, 0.17, 0.11],
  flute: [1, 0.2, 0.11, 0.03],
  string: [1, 0.46, 0.3, 0.14, 0.09, 0.05],
  throat: [1, 0.74, 0.6, 0.46, 0.36, 0.29, 0.23, 0.18, 0.14, 0.11, 0.08, 0.06],
} as const
type Timbre = keyof typeof TIMBRES

/** The joy of the Levi'im: steps of a harp, a flute over it. Semitones above the root, or null for a rest. */
const HARP = [0, 7, 12, 16, 19, 16, 12, 7, 5, 12, 17, 21, 24, 21, 17, 12, 7, 14, 19, 23, 26, 23, 19, 14, 0, 7, 12, 16, 19, 24, 19, 16]
const DANCE = [24, null, 28, 31, null, 28, 26, null, 24, 26, 28, null, 29, 28, 26, null]
/** A shepherd's tune, as [semitones above the root, seconds]. */
const PASTORAL = [[19, 1.1], [21, 0.45], [24, 1.5], [21, 0.5], [19, 0.9], [16, 1.6], [null, 0.8], [17, 0.5], [19, 0.5], [21, 1.2], [19, 0.6], [16, 0.6], [14, 0.8], [12, 2.1], [null, 1.6]] as const
const HALLEL = [0, 2, 4, 5, 7, 5, 4, 2, 0, -3, 0, 2, 4, 2, 0, 0]
/** The voice of one who reads: it rises a little, and falls at the end of the verse. */
const VERSE = [0, 0, 2, 2, 3, 2, 2, 0, null, null, 2, 3, 5, 3, 2, 2, 0, -2, 0, null, null, null]
const VOWELS = [[640, 1150], [430, 1850], [390, 820], [520, 1500]] as const

/**
 * The sound of one stage. Notes are placed on the audio clock by `update`, a moment ahead, so nothing
 * runs when the scene is paused. Each note takes itself apart when it ends, and `stop` fades out the rest.
 */
class FestivalScene {
  private readonly out: GainNode
  private readonly running: AudioScheduledSourceNode[] = []
  private readonly waves = new Map<Timbre, PeriodicWave>()
  private next: number
  private nextPop: number
  private step = 0

  constructor(private readonly ctx: AudioContext, private readonly mix: Mix, private readonly cue: FestivalAudioCue) {
    const now = ctx.currentTime
    this.out = gain(ctx, mix.master)
    this.out.gain.setTargetAtTime(1, now, 0.5)
    this.next = now + 0.35
    this.nextPop = now
    if (!['water', 'night_fire', 'pyre', 'wind', 'crowd'].includes(cue)) this.out.connect(mix.hall)
    this.startBeds()
  }

  stop(): void {
    const { ctx, out } = this
    const now = ctx.currentTime
    out.gain.cancelScheduledValues(now)
    out.gain.setTargetAtTime(0, now, 0.28)
    // This silent source is a clock: when it ends, the fade is over.
    const clock = ctx.createConstantSource()
    clock.offset.value = 0
    clock.connect(out)
    clock.onended = () => out.disconnect()
    clock.start(now)
    for (const source of [...this.running, clock]) source.stop(now + 1.6)
  }

  update(now: number): void {
    // After a pause the music goes on from here. It does not catch up.
    if (this.next < now - 0.5) this.next = now + 0.1
    while (this.next < now + 0.2) this.next += this.play(this.next, this.step++)
    if ((this.cue === 'night_fire' || this.cue === 'pyre') && now >= this.nextPop) {
      const pyre = this.cue === 'pyre'
      this.nextPop = now + (pyre ? 0.05 : 0.12) + Math.random() * (pyre ? 0.3 : 0.6)
      this.burst(now, 0.04 + Math.random() * 0.1, (pyre ? 0.3 : 0.2) * (0.4 + Math.random()), 'bandpass', 900 + Math.random() * 2400)
    }
  }

  /** The part of the sound that does not stop. */
  private startBeds(): void {
    switch (this.cue) {
      case 'water':
        this.bed('bandpass', 1500, 0.42, { rate: 0.4, depth: 420 })
        this.bed('lowpass', 420, 0.2)
        break
      case 'night_fire':
        this.bed('lowpass', 420, 0.34, undefined, { rate: 2.3, depth: 0.1 })
        break
      case 'pyre':
        this.bed('lowpass', 240, 0.7, undefined, { rate: 1.7, depth: 0.16 })
        this.bed('bandpass', 900, 0.16, { rate: 0.7, depth: 260 })
        break
      case 'wind':
        this.bed('bandpass', 420, 0.5, { rate: 0.11, depth: 210 }, { rate: 0.17, depth: 0.2 })
        this.bed('lowpass', 170, 0.3)
        break
      case 'crowd':
        this.murmur(0.26)
        break
      case 'instruments':
        this.murmur(0.08)
        break
      case 'flute':
        this.murmur(0.05)
        break
    }
  }

  /** Place the next notes, and return the seconds until the ones after them. */
  private play(at: number, step: number): number {
    switch (this.cue) {
      case 'shofar': {
        // Tekiah, three broken sounds of Shevarim, and a long Tekiah that grows.
        if (step % 3 === 0) {
          this.horn(at, 2.5, 0.2)
          return 3.1
        }
        if (step % 3 === 1) {
          for (let i = 0; i < 3; i++) this.horn(at + i * 0.86, 0.74, 0.17)
          return 3.2
        }
        this.horn(at, 6.8, 0.26, 2.6)
        return 13
      }
      case 'trumpets': {
        // Tekiah, Teruah, Tekiah, by two silver trumpets a fifth apart with the octave below.
        if (step % 3 === 1) {
          for (let i = 0; i < 9; i++) this.trumpets(at + i * 0.19, 0.15, 0.1)
          return 2.1
        }
        this.trumpets(at, step % 3 ? 2.9 : 1.9, 0.11)
        return step % 3 ? 10.5 : 2.2
      }
      case 'instruments': {
        const beat = 0.21
        this.pluck(at, pitch(HARP[step % HARP.length]!), 0.15)
        if (step % 8 === 0) this.pluck(at, pitch(HARP[step % HARP.length]! - 12), 0.14)
        if (step % 2 === 0) {
          const tune = DANCE[(step / 2) % DANCE.length]
          if (tune != null) this.reed(at, pitch(tune), beat * 1.85, 0.05)
        }
        if (step % 16 === 8) this.burst(at, 1.1, 0.035, 'highpass', 6200)
        return beat
      }
      case 'flute': {
        const [tune, seconds] = PASTORAL[step % PASTORAL.length]!
        if (tune !== null) this.reed(at, pitch(tune + 5), seconds * 0.96, 0.1)
        return seconds
      }
      case 'levite_song': {
        const tune = HALLEL[step % HALLEL.length]!
        // Three parts: the tune, a fifth under the octave, and a held low note.
        this.sing(at, pitch(tune), 2.5, 0.12, step)
        this.sing(at, pitch(tune + 7), 2.5, 0.06, step)
        if (step % 2 === 0) this.sing(at, pitch(-12), 4.8, 0.08, 2)
        for (let i = 0; i < 4; i++) this.pluck(at + i * 0.55, pitch(tune + [12, 19, 24, 19][i]!), 0.055)
        return 2.2
      }
      case 'reading': {
        const tune = VERSE[step % VERSE.length]
        const seconds = 0.27 + Math.random() * 0.11
        if (tune != null) this.sing(at, pitch(tune - 3), seconds * 1.1, 0.15, Math.floor(Math.random() * VOWELS.length), 0.05)
        return seconds
      }
      case 'water':
        // Drops that fall into the bowl.
        this.note('flute', { hz: 620 + Math.random() * 900, at, length: 0.12, level: 0.022, attack: 0.004 }, this.out, 1.5)
        return 0.14 + Math.random() * 0.5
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

  /** One tone that swells, holds and dies away. `bend` is the share of the pitch that it ends on. */
  private note(timbre: Timbre, { hz, at, length, level, attack = 0.04, release = 0.1 }: Note, output: AudioNode, bend = 1): OscillatorNode {
    const { ctx } = this
    const envelope = gain(ctx, output)
    const held = Math.max(at + attack, at + length - release)
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(level, at + attack)
    envelope.gain.linearRampToValueAtTime(level * 0.8, held)
    envelope.gain.linearRampToValueAtTime(0, held + release)
    const oscillator = ctx.createOscillator()
    oscillator.setPeriodicWave(this.wave(timbre))
    oscillator.frequency.setValueAtTime(hz, at)
    if (bend !== 1) oscillator.frequency.exponentialRampToValueAtTime(hz * bend, at + length)
    oscillator.connect(envelope)
    oscillator.onended = () => envelope.disconnect()
    oscillator.start(at)
    oscillator.stop(held + release + 0.02)
    return oscillator
  }

  private vibrato(oscillator: OscillatorNode, at: number, length: number, rate: number, hz: number): void {
    const { ctx } = this
    const depth = ctx.createGain()
    depth.gain.setValueAtTime(0, at)
    depth.gain.linearRampToValueAtTime(hz, at + Math.min(0.6, length * 0.6))
    depth.connect(oscillator.frequency)
    const wobble = ctx.createOscillator()
    wobble.frequency.value = rate
    wobble.connect(depth)
    wobble.onended = () => depth.disconnect()
    wobble.start(at)
    wobble.stop(at + length + 0.2)
  }

  /** The horn slides up to its note, and a long sound grows and leaps a fifth at its end. */
  private horn(at: number, length: number, level: number, attack = 0.12): void {
    const base = pitch(7)
    const long = length > 2
    for (const [share, loud] of [[1, 1], [1.004, 0.5]] as const) {
      const tone = this.note('horn', { hz: base * 0.93 * share, at, length, level: level * loud, attack, release: 0.22 }, this.out)
      tone.frequency.exponentialRampToValueAtTime(base * share, at + 0.16)
      if (long) {
        tone.frequency.setValueAtTime(base * share, at + length * 0.62)
        tone.frequency.exponentialRampToValueAtTime(base * fifth * share, at + length * 0.62 + 0.14)
      } else {
        tone.frequency.exponentialRampToValueAtTime(base * fifth * share, at + length * 0.75)
      }
      this.vibrato(tone, at, length, 5.1, base * 0.006)
    }
    // Breath at the mouthpiece.
    this.burst(at, Math.min(length, 0.5), level * 0.22, 'bandpass', 1900)
  }

  private trumpets(at: number, length: number, level: number): void {
    const attack = Math.min(0.05, length * 0.3)
    for (const [semitones, loud] of [[12, 1], [19, 0.75], [24, 0.4], [12.06, 0.5]] as const) {
      this.note('trumpet', { hz: pitch(semitones), at, length, level: level * loud, attack, release: attack * 2 }, this.out)
    }
  }

  private reed(at: number, hz: number, length: number, level: number): void {
    const tone = this.note('flute', { hz, at, length, level, attack: Math.min(0.09, length * 0.3), release: Math.min(0.16, length * 0.35) }, this.out)
    if (length > 0.5) this.vibrato(tone, at, length, 4.7, hz * 0.008)
    this.burst(at, Math.min(0.22, length), level * 0.16, 'bandpass', hz * 2)
  }

  private pluck(at: number, hz: number, level: number): void {
    const { ctx, out } = this
    const envelope = gain(ctx, out)
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(level, at + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.5)
    const string = ctx.createOscillator()
    string.setPeriodicWave(this.wave('string'))
    string.frequency.value = hz
    string.connect(envelope)
    string.onended = () => envelope.disconnect()
    string.start(at)
    string.stop(at + 1.55)
  }

  /** A voice: a rough tone through the two resonances of a vowel. */
  private sing(at: number, hz: number, length: number, level: number, vowel: number, attack = 0.5): void {
    const { ctx, out } = this
    const voice = ctx.createGain()
    const mouth = VOWELS[vowel % VOWELS.length]!.map((resonance, i) => {
      const band = filter(ctx, out, 'bandpass', resonance)
      band.Q.value = i ? 5 : 3
      voice.connect(band)
      return band
    })
    const chest = filter(ctx, out, 'lowpass', 260)
    voice.connect(chest)
    const tone = this.note('throat', { hz, at, length, level, attack, release: Math.min(0.5, length * 0.35) }, voice)
    const { onended } = tone
    tone.onended = (event) => {
      onended?.call(tone, event)
      for (const node of [voice, chest, ...mouth]) node.disconnect()
    }
    if (length > 1) this.vibrato(tone, at, length, 4.6 + Math.random() * 0.6, hz * 0.009)
  }

  /** A short piece of noise that dies away. */
  private burst(at: number, length: number, level: number, type: BiquadFilterType, hz: number): void {
    const { ctx, mix, out } = this
    const envelope = gain(ctx, out)
    envelope.gain.setValueAtTime(level, at)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length)
    const source = ctx.createBufferSource()
    source.buffer = mix.noise
    source.connect(filter(ctx, envelope, type, hz))
    source.onended = () => envelope.disconnect()
    source.start(at, Math.random() * 4, length)
  }

  /** Noise that goes on. `sweep` moves the filter, in hertz, and `swell` the loudness. */
  private bed(type: BiquadFilterType, hz: number, level: number, sweep?: Motion, swell?: Motion): void {
    const { ctx, mix, out, running } = this
    const loudness = gain(ctx, out, level)
    const tone = filter(ctx, loudness, type, hz)
    const source = ctx.createBufferSource()
    source.buffer = mix.noise
    source.loop = true
    source.connect(tone)
    source.start(ctx.currentTime, Math.random() * 5)
    running.push(source)
    for (const [motion, target] of [[sweep, tone.frequency], [swell, loudness.gain]] as const) {
      if (!motion) continue
      const depth = ctx.createGain()
      depth.gain.value = motion.depth
      depth.connect(target)
      const wave = ctx.createOscillator()
      wave.frequency.value = motion.rate
      wave.connect(depth)
      wave.start()
      running.push(wave)
    }
  }

  /** Many voices at a distance. Each layer swells at the speed of speech. */
  private murmur(level: number): void {
    this.bed('bandpass', 310, level, undefined, { rate: 2.1, depth: level * 0.3 })
    this.bed('bandpass', 620, level * 0.7, { rate: 0.23, depth: 120 }, { rate: 3.3, depth: level * 0.3 })
    this.bed('bandpass', 1250, level * 0.28, { rate: 0.31, depth: 260 }, { rate: 4.4, depth: level * 0.14 })
  }
}

interface Motion {
  rate: number
  depth: number
}

export class TempleAudio {
  private context?: AudioContext
  private mix?: Mix
  private enabled = false
  private disposed = false
  private stage: string | null = null
  private cue: FestivalAudioCue | null = null
  private festival?: FestivalScene
  private nextNote = 0
  private nextCrackle = 0
  private nextEcho = 0
  private note = 0
  private nextMix = 0

  /** `ready` is a context that the caller opened inside a click. The first start uses it. */
  constructor(private ready?: AudioContext) {}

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
      context = this.ready ?? new AudioContext()
      this.ready = undefined
      this.context = context
      this.enabled = true
      if (context.state === 'suspended') await context.resume()
      if (this.context !== context) return
      this.mix = createMix(context)
      this.nextMix = this.nextNote = this.nextCrackle = 0
      this.nextEcho = context.currentTime + 7
      this.stage = this.cue = null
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
    const cue = opts.cue ?? null
    if (cue !== this.cue || (cue && stage !== this.stage)) {
      this.festival?.stop()
      this.festival = cue ? new FestivalScene(ctx, mix, cue) : undefined
      this.cue = cue
    }
    this.stage = stage

    // Drive events from the audio clock. No background timers survive pause or disposal.
    const now = ctx.currentTime
    if (now < this.nextMix) return
    this.nextMix = now + 1 / 30
    this.festival?.update(now)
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
    const duchanMusic = tentPlan(era) ? 0 : falloff(Math.hypot(x - platform, y - ay, Math.abs(z) - duchanZ), 24)
    // In Bayis Sheni, ascending the 15 semicircular steps toward Sha'ar Nikanor swells the Levitical Shir HaMa'alos!
    const stepsMusic = secondHouse(era) ? falloff(Math.hypot(x - 34, y - 9.5, z), 30) * 0.85 : 0
    const music = Math.max(duchanMusic, stepsMusic)
    const inside = opts.insideSanctuary ?? inSanctuary(era, x, y, z)
    // Outside the Mount walls or down in the valleys, open hillside wind swells and distant trumpets echo across the ridge.
    const inValley = !inside && !tentPlan(era) && (Math.max(Math.abs(x), Math.abs(z)) > 245 || y < -6)
    const open = inside ? 0.04 : 1
    mix.wind.gain.setTargetAtTime((inValley ? 0.145 : 0.095) * open, now, 0.65)
    mix.fire.gain.setTargetAtTime(0.55 * fire * open, now, 0.32)
    mix.water.gain.setTargetAtTime(0.43 * falloff(waterDistance, 13) * open, now, 0.35)
    mix.strings.gain.setTargetAtTime(this.cue ? 0 : 0.11 * music * open, now, 0.5)
    mix.hush.gain.setTargetAtTime(inside ? 0.052 : 0, now, 0.75)

    // Distant reverberant silver trumpet call echoing from the Mount when gazing up from the surrounding valleys.
    if (!this.cue && inValley && now >= this.nextEcho) {
      this.nextEcho = now + 19 + Math.random() * 12
      this.triggerDistantTrumpet()
    }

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
    // The Levi'im have their own song while a festival is open.
    if (!this.cue && now >= this.nextNote && music * open > 0.035) {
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

  /** Soft, reverberant silver chatzotzros echoing across the valleys from the distant Temple Mount. */
  private triggerDistantTrumpet(): void {
    const ctx = this.context, mix = this.mix
    if (!ctx || !mix || !this.enabled) return
    const now = ctx.currentTime
    const echo = gain(ctx, mix.hall)
    echo.gain.setValueAtTime(0, now)
    echo.gain.linearRampToValueAtTime(0.034, now + 0.35)
    echo.gain.linearRampToValueAtTime(0.024, now + 1.8)
    echo.gain.exponentialRampToValueAtTime(0.0001, now + 3.2)
    const soften = filter(ctx, echo, 'lowpass', 1100)
    for (const hz of [root * 2, root * 2 * fifth]) {
      tone(ctx, soften, hz, 'triangle', now, now + 3.25)
      tone(ctx, gain(ctx, soften, 0.16), hz * 2, 'sine', now, now + 3.25)
    }
  }

  private release() {
    const ctx = this.context
    this.enabled = false
    this.festival = undefined
    this.context = this.mix = undefined
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
  }

  dispose(): void {
    this.disposed = true
    this.release()
  }
}
