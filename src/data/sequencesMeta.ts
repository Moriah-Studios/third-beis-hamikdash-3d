import { EVEN_HASHTIYAH_WEST_DX, KOHANIM_STATIONS, MIZBEACH_HAOLAH, type Vec3 } from './dimensions'
import { ERA_LAYOUT, type TempleEraId } from './eraLayout'
import type { KorbanStageKind } from './korbanos'
import type { ShittahOptions } from './shittos'

/**
 * What the entry of the app needs of the guided sequences before any stage text is loaded: the names of the sequences, the realism
 * choice, the first scene state and where the Kohen Gadol stands. The stages, their words and their cameras are in `sequences.ts`,
 * which re-exports all of this and which the app loads when a sequence or a list of them is first wanted.
 *
 * Do not import `sequences.ts` or `korbanos.ts` here as values: that would bring the stages back into the first download.
 */
/** The whole of `sequences.ts`, as a loaded module is handed around. The app has it only after `import('./sequences')` has resolved. */
export type SequenceLibrary = typeof import('./sequences')

export type IndividualKorbanSequenceId =
  | 'korban_olah'
  | 'korban_chatas'
  | 'korban_chatas_pnimis'
  | 'korban_asham'
  | 'korban_shelamim'
  | 'korban_todah'
  | 'korban_menachos'
  | 'korban_olas_haof'
  | 'korban_chatas_haof'
  | 'korban_bechor_maaser'

export type SequenceId = 'yom_kippur' | 'tamid' | 'korbanos' | IndividualKorbanSequenceId

/** Every dedicated single-korban sequence, in halachic order (Zevachim Ch. 5 & Menachos). */
export const INDIVIDUAL_KORBAN_SEQUENCE_IDS: readonly IndividualKorbanSequenceId[] = [
  'korban_olah',
  'korban_chatas',
  'korban_chatas_pnimis',
  'korban_asham',
  'korban_shelamim',
  'korban_todah',
  'korban_menachos',
  'korban_olas_haof',
  'korban_chatas_haof',
  'korban_bechor_maaser',
]

export const isIndividualKorbanSequenceId = (
  id: string | null | undefined,
): id is IndividualKorbanSequenceId =>
  (INDIVIDUAL_KORBAN_SEQUENCE_IDS as readonly string[]).includes(id ?? '')

export const isKorbanSequenceId = (
  id: string | null | undefined,
): id is 'korbanos' | IndividualKorbanSequenceId =>
  id === 'korbanos' || isIndividualKorbanSequenceId(id)

/**
 * How the rites are drawn. `classroom` shows clean, schematic motions and marks; `realistic` shows the halachic mechanics as they
 * were done (see `getKorbanNote` in `korbanos.ts`). It is orthogonal to the stage: seeking a stage never changes it.
 */
export type AvodahRealismMode = 'classroom' | 'realistic'
export const AVODAH_REALISM_MODES: readonly AvodahRealismMode[] = ['classroom', 'realistic']
export const DEFAULT_AVODAH_REALISM: AvodahRealismMode = 'classroom'
export type KohenGadolGarmentMode = 'bigdei_zahav' | 'bigdei_lavan'
export type KohenGadolPoseSpot =
  | 'default_heichal'
  | 'azarah_bull'
  | 'lottery_north'
  | 'kodesh_hakodashim'
  | 'paroches_sprinkle'
  | 'ulam_steps'
  | 'mizbeach_top'

export interface SequenceSceneState {
  active: boolean
  sequenceId: SequenceId | null
  stageIndex: number
  lighting: 'tamid_morning' | 'midday' | 'tamid_afternoon' | 'twilight'
  kohenGadolGarments: KohenGadolGarmentMode
  kohenGadolSpot: KohenGadolPoseSpot
  kalpiLotteryVisible: boolean
  crimsonThread: 'none' | 'red' | 'white'
  holyOfHoliesIncense: boolean
  showBullOfferings: boolean
  /** Which rite of Seder HaKorbanos is shown. Set on every stage of `KORBANOS_SEQUENCE` and absent elsewhere. */
  korbanStage?: KorbanStageKind
  /** The chosen view. Absent means `DEFAULT_AVODAH_REALISM`. */
  realism?: AvodahRealismMode
}

// A complete snapshot per stage allows arbitrary seeking without retaining
// the previous stage's offerings, smoke or garment changes.
export const ORDINARY_SCENE_STATE: Omit<SequenceSceneState, 'active' | 'sequenceId' | 'stageIndex'> = {
  lighting: 'tamid_morning',
  kohenGadolGarments: 'bigdei_zahav',
  kohenGadolSpot: 'default_heichal',
  kalpiLotteryVisible: false,
  crimsonThread: 'none',
  holyOfHoliesIncense: false,
  showBullOfferings: false,
}

export const DEFAULT_SEQUENCE_STATE: SequenceSceneState = {
  active: false, sequenceId: null, stageIndex: 0, ...ORDINARY_SCENE_STATE,
}

/** Every sequence, in the order of the lists. */
export const SEQUENCE_IDS: readonly SequenceId[] = [
  'yom_kippur',
  'tamid',
  'korbanos',
  ...INDIVIDUAL_KORBAN_SEQUENCE_IDS,
]

export type PriestSpot = { pos: Vec3; yaw: number }
export const west = -Math.PI / 2
export const east = Math.PI / 2
export const standing = (x: number, y: number, z = 0, yaw = west): PriestSpot => ({ pos: [x, y, z], yaw })
const { mishkan, bayis_rishon: first, bayis_sheni: second, sacredPoint } = ERA_LAYOUT
const { kohanim, ulam } = second.levels
export const gadol = KOHANIM_STATIONS.find(s => s.id === 'gadol')!
const fire = MIZBEACH_HAOLAH.maarachos[0].position

export const mishkanSpots = {
  default_heichal: standing(mishkan.incenseX + 1.5, 0.04),
  azarah_bull: standing(-71, 0.04, -3),
  lottery_north: standing(-49, 0.04, -10),
  kodesh_hakodashim: standing(mishkan.aron[0] + 2.3, 0.04),
  paroches_sprinkle: standing(mishkan.parochesX + 1.5, 0.04),
  ulam_steps: standing(mishkan.tent.x1 + 2, 0.04, 0, east),
  mizbeach_top: standing(mishkan.altar[0], 3.05, 2.35, Math.PI),
}

export const secondTempleSpots = {
  default_heichal: standing(-93.5, ulam + 0.08),
  // East of the foot of the Ulam flight (x = -32, `secondTempleUlamTopAt`) and west of the altar (its west face is x = -29). The bull
  // stands 1.13 amos west and 2.2 north of him (`avodahSequences.ts`), so it spans x = -31.6 to -30.4 and keeps clear of the treads.
  azarah_bull: standing(-29.9, kohanim + 0.04, -3),
  lottery_north: standing(8, kohanim + 0.04, -22),
  kodesh_hakodashim: standing(sacredPoint[0] + 2, ulam + 0.08),
  paroches_sprinkle: standing(-110, ulam + 0.08),
  ulam_steps: standing(second.heichalEast + 0.5, ulam, 0, east),
  mizbeach_top: standing(second.altar[0] + 2, second.altarTopY, 13, Math.PI),
}

// Feet rest on the finished meshes in templeEras.ts, including the stone pavement
// and thin gold floors above the structural levels. Yaw is from local +Z.
export const priestSpots: Record<TempleEraId, Record<KohenGadolPoseSpot, PriestSpot>> = {
  mishkan: mishkanSpots,
  givon: mishkanSpots,
  shiloh: {
    ...mishkanSpots,
    default_heichal: standing(mishkan.incenseX + 1.5, 0.06),
    kodesh_hakodashim: standing(mishkan.aron[0] + 2.3, 0.06),
    paroches_sprinkle: standing(mishkan.parochesX + 1.5, 0.06),
  },
  bayis_rishon: {
    default_heichal: standing(first.incenseX + 1.5, 0.08),
    azarah_bull: standing(-38, 0.06, -3),
    lottery_north: standing(9, 0.06, -18),
    kodesh_hakodashim: standing(sacredPoint[0] + 2.3, 0.08),
    paroches_sprinkle: standing(-112.6, 0.08, -1.4),
    ulam_steps: standing(first.house.x1 + 9, 0.12, 0, east),
    mizbeach_top: standing(first.altar[0], 9.05, 9.2, Math.PI),
  },
  bayis_sheni_ezra: secondTempleSpots,
  bayis_sheni: secondTempleSpots,
  // Keep the existing Avodah cast and its altar-fire bearing for the main scene.
  bayis_shlishi: {
    default_heichal: { pos: gadol.position, yaw: gadol.facing },
    azarah_bull: standing(-30.2 + 1.13, 4, -2.4 + 2.2),
    lottery_north: standing(24.3 + 1.75, 4, -26),
    kodesh_hakodashim: standing(-121.3, 10),
    paroches_sprinkle: standing(-108, 10),
    ulam_steps: standing(-49.62, 10, 0, east),
    mizbeach_top: standing(3.5, MIZBEACH_HAOLAH.topY, 4.5, Math.atan2(fire[0] - 3.5, fire[2] - 4.5)),
  },
}

/** Eras where Even HaShtiyah shifts west under Rambam's Hilchos Beis HaBechirah 4:1 reading. */
export const EVEN_HASHTIYAH_ERAS: ReadonlySet<TempleEraId> = new Set([
  'bayis_rishon',
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
])

export function evenHashtiyahDxFor(
  era: TempleEraId,
  evenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center',
): number {
  return evenHashtiyah === 'rambam_west' && EVEN_HASHTIYAH_ERAS.has(era) ? EVEN_HASHTIYAH_WEST_DX : 0
}

export function getEraKohenGadolSpotAmos(
  spot: KohenGadolPoseSpot,
  era: TempleEraId,
  evenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center',
): PriestSpot {
  const base = priestSpots[era][spot]
  if (spot !== 'kodesh_hakodashim') return base
  const dx = evenHashtiyahDxFor(era, evenHashtiyah)
  if (!dx) return base
  return { ...base, pos: [base.pos[0] + dx, base.pos[1], base.pos[2]] }
}

/**
 * Festivals whose 3D staging & narration belong strictly to specific Sanctuary eras.
 * Simchas Beis HaSho'evah (Ezras Nashim lampstands, torch dance, 15 steps, Shiloach water drawing)
 * belongs strictly to the four Jerusalem Temple eras, never the wilderness Mishkan or Shiloh.
 */
export const FESTIVAL_STAGED_ERAS: Readonly<Partial<Record<string, readonly TempleEraId[]>>> = {
  sukkos: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
}

export const FESTIVAL_PREFERRED_ERA: Readonly<Partial<Record<string, TempleEraId>>> = {
  sukkos: 'bayis_sheni',
}

export const isFestivalStagedInEra = (id: string, era: TempleEraId): boolean => {
  const allowed = FESTIVAL_STAGED_ERAS[id]
  return !allowed || allowed.includes(era)
}

export const preferredEraForFestival = (id: string, currentEra: TempleEraId): TempleEraId => {
  if (isFestivalStagedInEra(id, currentEra)) return currentEra
  return FESTIVAL_PREFERRED_ERA[id] ?? FESTIVAL_STAGED_ERAS[id]?.[0] ?? 'bayis_sheni'
}
