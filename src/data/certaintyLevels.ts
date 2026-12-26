/**
 * The five levels of certainty, with their names and colours. The interface shows this key from the start.
 * The badge of each source, with its reason, is in `certainty.ts` (about 40 KB gzipped). That file loads through
 * `ensureCertainty()` when a list or a card of sources opens.
 */
import type { BaseLang } from './i18n'

/**
 * `explicit`, `derived` and `locked` rest on the Torah and Chazal. `excavated` is physical evidence from archaeology: it
 * gives context and never overrides them (CONSTITUTION.md). `reconstruction` is what the artist supplied.
 */
export type CertaintyLevel = 'explicit' | 'derived' | 'locked' | 'excavated' | 'reconstruction'

export interface CertaintyInfo {
  level: CertaintyLevel
  en: { label: string; reason: string }
  he: { label: string; reason: string }
  /** What the model added to the stated fact, when that rests on less than the fact does. The reasons above end with it. */
  drawn?: { level: CertaintyLevel; en: string; he: string }
}

export const CERTAINTY_META: Record<CertaintyLevel, Record<BaseLang, {
  label: string
  description: string
}> & {
  /** On the dark interface. */
  color: string
  /** On paper. No one colour reads well on both. */
  printColor: string
}> = {
  explicit: {
    en: { label: 'Explicit', description: 'The cited text states this feature or measure directly.' },
    he: { label: 'מפורש', description: 'התכונה או המידה נאמרת במפורש במקור המצוטט.' },
    color: '#91d6b3',
    printColor: '#1f6b47',
  },
  derived: {
    en: { label: 'Calculated', description: 'The model calculates this value from the cited measures.' },
    he: { label: 'מחושב', description: 'הערך בדגם מחושב על פי המידות שבמקורות.' },
    color: '#96c9ef',
    printColor: '#1a5c8a',
  },
  locked: {
    en: { label: 'Interpretive choice', description: 'The model adopts one reading among several for illustration.' },
    he: { label: 'הכרעה במחלוקת', description: 'לצורך ההמחשה נבחרה אחת מכמה שיטות, ללא הכרעה להלכה.' },
    color: '#e9c477',
    printColor: '#7d5608',
  },
  excavated: {
    en: {
      label: 'Excavated',
      description: 'Uncovered in archaeological excavations; missing upper parts are restored and marked. Contextual evidence only — never overrides Torah or Chazal.',
    },
    he: {
      label: 'נחשף בחפירה',
      description: 'נחשף בחפירות ארכאולוגיות; החלקים העליונים החסרים שוחזרו וסומנו. עדות להקשר בלבד, שלעולם אינה גוברת על התורה וחז״ל.',
    },
    color: '#f28b6e',
    printColor: '#a8371b',
  },
  reconstruction: {
    en: { label: 'Reconstruction', description: 'The artist supplied details the cited texts leave open.' },
    he: { label: 'שחזור', description: 'פרטים שלא פורשו במקורות הושלמו לצורך ההמחשה.' },
    color: '#cfb8e7',
    printColor: '#69449a',
  },
}

type CertaintyLookup = (sourceId: string) => CertaintyInfo

let lookup: CertaintyLookup | null = null
let lookupPromise: Promise<CertaintyLookup> | null = null

/** `certainty.ts` calls this once, when it loads. */
export function registerCertainty(loaded: CertaintyLookup): void {
  lookup = loaded
}

/** The badge of a source by its id, or null until the badges have loaded. */
export const getLoadedCertainty = (): CertaintyLookup | null => lookup

/** Load the badges of the sources. A failed load is tried again at the next call. */
export function ensureCertainty(): Promise<CertaintyLookup> {
  if (lookup) return Promise.resolve(lookup)
  return (lookupPromise ??= import('./certainty')
    .then(({ getSourceCertainty }) => (lookup = getSourceCertainty))
    .catch((err: unknown) => {
      lookupPromise = null
      throw err
    }))
}
