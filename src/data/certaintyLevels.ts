/**
 * The four levels of certainty, with their names and colours. The interface shows this key from the start.
 * The badge of each source, with its reason, is in `certainty.ts` (about 40 KB gzipped). That file loads through
 * `ensureCertainty()` when a list or a card of sources opens.
 */
import type { BaseLang } from './i18n'

export type CertaintyLevel = 'explicit' | 'derived' | 'locked' | 'reconstruction'

export interface CertaintyInfo {
  level: CertaintyLevel
  en: { label: string; reason: string }
  he: { label: string; reason: string }
}

export const CERTAINTY_META: Record<CertaintyLevel, Record<BaseLang, {
  label: string
  description: string
}> & { color: string }> = {
  explicit: {
    en: { label: 'Explicit', description: 'The cited text states this feature or measure directly.' },
    he: { label: 'מפורש', description: 'התכונה או המידה נאמרת במפורש במקור המצוטט.' },
    color: '#91d6b3',
  },
  derived: {
    en: { label: 'Calculated', description: 'The model calculates this value from the cited measures.' },
    he: { label: 'מחושב', description: 'הערך בדגם מחושב על פי המידות שבמקורות.' },
    color: '#96c9ef',
  },
  locked: {
    en: { label: 'Interpretive choice', description: 'The model adopts one reading among several for illustration.' },
    he: { label: 'הכרעה במחלוקת', description: 'לצורך ההמחשה נבחרה אחת מכמה שיטות, ללא הכרעה להלכה.' },
    color: '#e9c477',
  },
  reconstruction: {
    en: { label: 'Reconstruction', description: 'The artist supplied details the cited texts leave open.' },
    he: { label: 'שחזור', description: 'פרטים שלא פורשו במקורות הושלמו לצורך ההמחשה.' },
    color: '#cfb8e7',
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
