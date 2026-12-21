/**
 * The bilingual index behind the command palette: every story, ceremony, vessel, shittah, offering, playthrough,
 * era and source, each with the action that opens it.
 *
 * Only types are imported at the top. `buildSearchIndex` loads the catalogues on the first search, so this module
 * adds nothing to the first load of the page.
 */
import type { InspectableKliId } from '../builders/keilimInspector'
import type { TempleEraId } from './eras'
import type { FestivalEventId } from './events'
import type { PlaythroughMenuId, StoryId } from './grandeur'
import type { IndividualKorbanSequenceId } from './sequencesMeta'
import type { ShittahPresetId } from './shittos'

export type SearchCategory =
  | 'all'
  | 'stories'
  | 'ceremonies'
  | 'keilim'
  | 'shittos'
  | 'korbanos'
  | 'playthroughs'
  | 'eras'
  | 'sources'

export type SearchAction =
  | { kind: 'story'; id: StoryId }
  | { kind: 'ceremony'; id: FestivalEventId }
  | { kind: 'kli'; id: InspectableKliId }
  | { kind: 'shittah'; id: ShittahPresetId }
  | { kind: 'korban'; stage: number }
  | { kind: 'korban_seq'; id: IndividualKorbanSequenceId }
  | { kind: 'playthrough'; id: PlaythroughMenuId }
  | { kind: 'era'; id: TempleEraId }
  | { kind: 'source'; id: string }

export interface SearchItem {
  /** Unique in the whole index: the kind of the action, a colon, and the id in its own catalogue. */
  readonly id: string
  readonly category: Exclude<SearchCategory, 'all'>
  readonly titleEn: string
  readonly titleHe: string
  readonly subtitleEn: string
  readonly subtitleHe: string
  /** Already normalized with `normalizeSearchQuery`. */
  readonly keywords: string
  readonly action: SearchAction
}

// ---------------------------------------------------------------------------
// Normalizing
// ---------------------------------------------------------------------------

const QUOTES = /['"״׳’‘‛“”„`´ʼʹ]/g
const DIRECTION_MARKS = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g
/** Hyphens, dashes and the maqqaf (U+05BE). */
const HYPHENS = /[-\u2010-\u2015\u2212\u05BE]/g
const NIQQUD = /[\u0591-\u05C7]/g
const ACCENTS = /\p{M}/gu

/**
 * One spelling for text and for queries: no niqqud, cantillation, accents, geresh, gershayim or quotes, and Latin in
 * lower case. A hyphen or maqqaf becomes a space, so that a hyphenated name is found by either of its words. It must be
 * replaced before the niqqud is removed, because the maqqaf lies inside that range.
 */
export function normalizeSearchQuery(s: string): string {
  return s
    .replace(QUOTES, '')
    .replace(DIRECTION_MARKS, '')
    .replace(HYPHENS, ' ')
    .normalize('NFKD')
    .replace(NIQQUD, '')
    .replace(ACCENTS, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

// ---------------------------------------------------------------------------
// Other names for the same thing
// ---------------------------------------------------------------------------

/** An item that has one name of a group as whole words is also found by the others. */
const ALIASES: readonly (readonly string[])[] = [
  ['temple', 'mikdash', 'beis hamikdash', 'beit hamikdash', 'bais hamikdash', 'מקדש', 'בית המקדש'],
  ['first temple', 'bayis rishon', 'bayit rishon', 'בית ראשון'],
  ['second temple', 'bayis sheni', 'bayit sheni', 'בית שני'],
  ['third temple', 'third beis hamikdash', 'bayis shlishi', 'bayit shlishi', 'בית שלישי'],
  ['tabernacle', 'mishkan', 'משכן'],
  ['shiloh', 'shilo', 'שילה'],
  ['altar', 'mizbeach', 'mizbeiach', 'mizbach', 'מזבח'],
  ['ark', 'aron', 'ארון'],
  ['lampstand', 'candelabrum', 'menorah', 'menora', 'מנורה'],
  ['incense', 'ketores', 'ketoret', 'קטורת'],
  ['curtain', 'veil', 'paroches', 'parochos', 'parochet', 'פרוכת', 'פרכת'],
  ['table', 'shulchan', 'shulchanos', 'שולחן', 'שלחן'],
  ['showbread', 'lechem hapanim', 'לחם הפנים'],
  ['basin', 'laver', 'kiyor', 'כיור'],
  ['high priest', 'kohen gadol', 'cohen gadol', 'כהן גדול'],
  ['priest', 'priests', 'priestly', 'kohen', 'kohanim', 'cohen', 'כהן', 'כהנים'],
  ['levite', 'levites', 'levi', 'leviim', 'לוי', 'לויים', 'לוים'],
  ['cherubim', 'cherubs', 'cheruvim', 'keruvim', 'כרובים'],
  ['breastplate', 'choshen', 'חושן', 'חשן'],
  ['ephod', 'eifod', 'efod', 'אפוד'],
  ['urim', 'urim vetumim', 'אורים', 'אורים ותומים'],
  ['holy of holies', 'kodesh hakodashim', 'devir', 'קודש הקודשים', 'קדש הקדשים', 'דביר'],
  ['sanctuary', 'heichal', 'hechal', 'היכל'],
  ['courtyard', 'court', 'azarah', 'azara', 'עזרה'],
  ['chamber', 'lishkah', 'lishkas', 'lishkos', 'lishkat', 'לשכה', 'לשכת', 'לשכות'],
  ['gate', 'gates', 'shaar', 'שער', 'שערי'],
  ['nikanor', 'nicanor', 'ניקנור', 'נקנור'],
  ['temple mount', 'har habayis', 'har habayit', 'הר הבית'],
  ['foundation stone', 'even hashtiyah', 'even hashesiyah', 'אבן השתיה', 'אבן השתייה'],
  ['trumpet', 'trumpets', 'chatzotzros', 'chatzotzrot', 'חצוצרות'],
  ['offering', 'offerings', 'sacrifice', 'korban', 'korbanos', 'korbanot', 'קרבן', 'קורבן', 'קרבנות', 'קורבנות'],
  ['burnt offering', 'olah', 'עולה'],
  ['sin offering', 'chatas', 'chatat', 'חטאת'],
  ['guilt offering', 'asham', 'אשם'],
  ['peace offering', 'shelamim', 'שלמים'],
  ['meal offering', 'menachos', 'menachot', 'minchah', 'מנחות', 'מנחה'],
  ['yom kippur', 'yom hakippurim', 'day of atonement', 'יום כיפור', 'יום כפור', 'יום הכיפורים', 'יום הכפורים'],
  ['rosh hashanah', 'rosh hashana', 'ראש השנה'],
  ['passover', 'pesach', 'פסח'],
  ['shavuos', 'shavuot', 'שבועות'],
  ['sukkos', 'sukkot', 'succos', 'tabernacles', 'סוכות'],
  ['shemini atzeres', 'shemini atzeret', 'שמיני עצרת'],
  ['chanukah', 'chanukas', 'hanukkah', 'חנוכה', 'חנוכת'],
  ['sabbath', 'shabbos', 'shabbat', 'שבת'],
  ['new moon', 'rosh chodesh', 'ראש חודש', 'ראש חדש'],
  ['water drawing', 'simchas beis hashoevah', 'simchat beit hashoeva', 'שמחת בית השואבה'],
  ['first fruits', 'bikkurim', 'bikurim', 'ביכורים', 'בכורים'],
  ['red heifer', 'parah adumah', 'para aduma', 'פרה אדומה'],
  ['half shekel', 'shekalim', 'machatzis hashekel', 'שקלים', 'מחצית השקל'],
  ['sotah', 'sota', 'סוטה'],
  ['nazir', 'nazirite', 'nazarite', 'נזיר'],
  ['metzora', 'leper', 'מצורע'],
  ['yoledes', 'childbirth', 'new mother', 'יולדת'],
  ['zav', 'zavah', 'זב', 'זבה'],
  ['kinnim', 'bird pairs', 'קינין', 'קינים'],
  ['oleh veyored', 'sliding scale', 'עולה ויורד'],
  ['mechusrei kapparah', 'מחוסרי כפרה'],
  ['nesachim', 'libations', 'נסכים'],
  ['chosamos', 'seals', 'tokens', 'חותמות'],
  ['tapuach', 'hotzaas hadeshen', 'תפוח', 'הוצאת הדשן'],
  ['arachin', 'valuations', 'ערכין'],
  ['hekdesh', 'consecrated', 'הקדש'],
  ['bedek habayis', 'temple repairs', 'בדק הבית'],
  ['sanhedrin', 'supreme court', 'סנהדרין'],
  ['pilgrim', 'pilgrims', 'oleh regel', 'olei regalim', 'עולה רגל', 'עולי רגל', 'עולי רגלים'],
  ['shiloach', 'siloam', 'שילוח', 'שלוח'],
  ['solomon', 'solomons', 'shlomo', 'שלמה'],
  ['moses', 'moshe', 'משה'],
  ['aaron', 'aharon', 'אהרן', 'אהרון'],
  ['david', 'dovid', 'דוד'],
  ['ezekiel', 'yechezkel', 'יחזקאל'],
  ['herod', 'herodian', 'hordus', 'הורדוס'],
  ['maimonides', 'rambam', 'רמב״ם'],
  ['nachmanides', 'ramban', 'רמב״ן'],
  ['archaeology', 'archaeological', 'ארכאולוגי', 'ארכיאולוגי', 'ארכאולוגיה'],
].map((group) => group.map(normalizeSearchQuery))

const WORD_BREAK = /[^\p{L}\p{N}]+/gu
const HEBREW = /[\u05D0-\u05EA]/

/** Whole words only: "ark" is not in "dark". A Hebrew name may carry up to two prefix letters. */
const ALIAS_GROUPS = ALIASES.map((names) => ({
  text: names.join(' '),
  test: new RegExp(` (?:${names.map((name) => (HEBREW.test(name) ? `[ובהכלמש]{0,2}${name}` : name)).join('|')}) `),
}))

function keywordsFor(...parts: readonly string[]): string {
  const own = normalizeSearchQuery(parts.join(' ').replaceAll('_', ' '))
  const words = ` ${own.replace(WORD_BREAK, ' ')} `
  const extra = ALIAS_GROUPS.filter((group) => group.test.test(words)).map((group) => group.text)
  return [own, ...extra].join(' ')
}

// ---------------------------------------------------------------------------
// Building
// ---------------------------------------------------------------------------

interface Draft {
  readonly key: string
  readonly category: SearchItem['category']
  readonly action: SearchAction
  readonly en: readonly [title: string, subtitle: string]
  readonly he: readonly [title: string, subtitle: string]
  /** Words that find the item and are not shown. */
  readonly extra?: readonly string[]
}

const toItem = ({ key, category, action, en, he, extra = [] }: Draft): SearchItem => ({
  id: `${action.kind}:${key}`,
  category,
  titleEn: en[0],
  titleHe: he[0],
  subtitleEn: en[1],
  subtitleHe: he[1],
  keywords: keywordsFor(...en, ...he, key, ...extra),
  action,
})

async function loadIndex(): Promise<readonly SearchItem[]> {
  const [grandeur, events, inspector, shittos, korbanos, eras, sources] = await Promise.all([
    import('./grandeur'),
    import('./events'),
    import('../builders/keilimInspector'),
    import('./shittos'),
    import('./korbanos'),
    import('./eras'),
    import('./sourcesIndex'),
  ])
  const sourceCategories = new Map(sources.SOURCE_CATEGORIES.map((category) => [category.id, category]))

  const drafts: Draft[] = [
    ...grandeur.STORY_MENU.map(({ id, en, he }): Draft => ({
      key: id,
      category: 'stories',
      action: { kind: 'story', id },
      en: [en.title, en.subtitle],
      he: [he.title, he.subtitle],
      extra: [en.badge, he.badge],
    })),
    ...events.FESTIVAL_EVENTS.map(({ id, en, he }): Draft => ({
      key: id,
      category: 'ceremonies',
      action: { kind: 'ceremony', id },
      en: [en.title, en.subtitle],
      he: [he.title, he.subtitle],
      extra: [en.badge, he.badge],
    })),
    ...inspector.INSPECTABLE_KEILIM.map(({ id, title, shortTitle, subtitle }): Draft => ({
      key: id,
      category: 'keilim',
      action: { kind: 'kli', id },
      en: [title.en, subtitle.en],
      he: [title.he, subtitle.he],
      extra: [shortTitle.en, shortTitle.he],
    })),
    ...shittos.SHITTAH_PRESETS.map(({ id, en, he }): Draft => ({
      key: id,
      category: 'shittos',
      action: { kind: 'shittah', id },
      en: [en.name, en.summary],
      he: [he.name, he.summary],
    })),
    ...Object.values(korbanos.INDIVIDUAL_KORBAN_SEQUENCES).map(({ id, en, he }): Draft => ({
      key: id,
      category: 'korbanos',
      action: { kind: 'korban_seq', id: id as IndividualKorbanSequenceId },
      en: [en.title, en.subtitle],
      he: [he.title, he.subtitle],
    })),
    ...korbanos.KORBANOS_SEQUENCE.stages.map(({ id, en, he }, stage): Draft => ({
      key: id,
      category: 'korbanos',
      action: { kind: 'korban', stage },
      en: [en.title, en.subtitle],
      he: [he.title, he.subtitle],
    })),
    ...grandeur.PLAYTHROUGH_MENU.map(({ id, en, he }): Draft => ({
      key: id,
      category: 'playthroughs',
      action: { kind: 'playthrough', id },
      en: [en.title, en.subtitle],
      he: [he.title, he.subtitle],
      extra: [en.badge, he.badge],
    })),
    ...eras.TEMPLE_ERAS.map(({ id, en, he }): Draft => ({
      key: id,
      category: 'eras',
      action: { kind: 'era', id },
      en: [en.name, en.subtitle],
      he: [he.name, he.subtitle],
      extra: [en.period, he.period],
    })),
    ...sources.SOURCE_INDEX.map(({ id, category, era, titleEn, titleHe }): Draft => {
      const group = sourceCategories.get(category)
      const temple = era ? eras.TEMPLE_ERA_MAP[era] : undefined
      const join = (...parts: readonly (string | undefined)[]): string => parts.filter(Boolean).join(' · ')
      return {
        key: id,
        category: 'sources',
        action: { kind: 'source', id },
        en: [titleEn, join(group?.label, temple?.en.name)],
        he: [titleHe, join(group?.hebrew, temple?.he.name)],
      }
    }),
  ]
  return drafts.map(toItem)
}

let index: Promise<readonly SearchItem[]> | null = null

/** The whole index. It is built once. A load that failed is tried again on the next call. */
export function buildSearchIndex(): Promise<readonly SearchItem[]> {
  index ??= loadIndex().catch((error: unknown) => {
    index = null
    throw error
  })
  return index
}

// ---------------------------------------------------------------------------
// Searching
// ---------------------------------------------------------------------------

interface Haystack {
  readonly titles: readonly string[]
  readonly rest: string
}

const haystacks = new WeakMap<SearchItem, Haystack>()

function haystackOf(item: SearchItem): Haystack {
  let found = haystacks.get(item)
  if (!found) {
    found = {
      titles: [normalizeSearchQuery(item.titleEn), normalizeSearchQuery(item.titleHe)],
      rest: normalizeSearchQuery(`${item.subtitleEn} ${item.subtitleHe} ${item.keywords}`),
    }
    haystacks.set(item, found)
  }
  return found
}

const LETTER = /[\p{L}\p{N}]/u

function startsWord(text: string, token: string): boolean {
  for (let at = text.indexOf(token); at !== -1; at = text.indexOf(token, at + 1)) {
    if (at === 0 || !LETTER.test(text[at - 1]!)) return true
  }
  return false
}

/** 0 is the best match, and null is none. */
function rank(item: SearchItem, query: string, tokens: readonly string[]): number | null {
  const { titles, rest } = haystackOf(item)
  if (!tokens.every((token) => rest.includes(token) || titles.some((title) => title.includes(token)))) return null
  if (titles.includes(query)) return 0
  if (titles.some((title) => title.startsWith(query))) return 1
  if (titles.some((title) => tokens.every((token) => startsWord(title, token)))) return 2
  if (titles.some((title) => tokens.every((token) => title.includes(token)))) return 3
  return 4
}

/** The first items of every category in turn, with the items of one category kept together. */
function highlights(items: readonly SearchItem[], limit: number): SearchItem[] {
  const groups = new Map<string, SearchItem[]>()
  for (const item of items) {
    const group = groups.get(item.category)
    if (group) group.push(item)
    else groups.set(item.category, [item])
  }
  const lists = [...groups.values()]
  const total = Math.min(limit, items.length)
  const take = lists.map(() => 0)
  for (let taken = 0; taken < total;) {
    for (let i = 0; i < lists.length && taken < total; i++) {
      if (take[i]! >= lists[i]!.length) continue
      take[i]!++
      taken++
    }
  }
  return lists.flatMap((list, i) => list.slice(0, take[i]))
}

/**
 * The items that hold every word of the query, best first. Items of equal rank keep the order of the index. With no
 * query it gives the first items, shared between the categories when none is chosen.
 */
export function searchCatalog(
  items: readonly SearchItem[],
  query: string,
  category: SearchCategory = 'all',
  limit = 40,
): SearchItem[] {
  const pool = category === 'all' ? items : items.filter((item) => item.category === category)
  const normalized = normalizeSearchQuery(query)
  if (!normalized) return category === 'all' ? highlights(pool, limit) : pool.slice(0, limit)
  const tokens = normalized.split(' ')
  return pool
    .flatMap((item) => {
      const score = rank(item, normalized, tokens)
      return score === null ? [] : [{ item, score }]
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ item }) => item)
}
