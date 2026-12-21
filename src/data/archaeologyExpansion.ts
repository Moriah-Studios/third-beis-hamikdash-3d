import { ARCHAEOLOGY_EXPANSION_EARLY } from './archaeologyExpansionEarly'
import { ARCHAEOLOGY_EXPANSION_LATE } from './archaeologyExpansionLate'
import type { SourceEntry } from './sourcesIndex'

export { ARCHAEOLOGY_EXPANSION_EARLY } from './archaeologyExpansionEarly'
export { ARCHAEOLOGY_EXPANSION_LATE } from './archaeologyExpansionLate'

/**
 * Combined bilingual catalog of expanded archaeological evidence (68 entries across all 6 eras:
 * mishkan 12, shiloh 6, bayis_rishon 15, bayis_sheni_ezra 14, bayis_sheni 17, bayis_shlishi 4).
 * Always framed strictly as Archaeological Context beside primary Torah and Chazal sources.
 */
export const ARCHAEOLOGY_EXPANSION_ENTRIES: readonly SourceEntry[] = [
  ...ARCHAEOLOGY_EXPANSION_EARLY,
  ...ARCHAEOLOGY_EXPANSION_LATE,
]
