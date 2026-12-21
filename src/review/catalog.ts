/**
 * Translatable catalog builder for the Language Review Workbench (`/translate`).
 *
 * Loads core UI, eras, shittos, stories, festivals, guided tours, POIs, and film
 * chapters from the repository's single source of truth, and lazy-loads the large
 * Torah sources catalog only when the reviewer opens the `sources` section.
 */
import { FLYTHROUGH_CHAPTERS, POI_LIST } from '../data/dimensions';
import { TEMPLE_ERAS } from '../data/eras';
import { CHAPTER_HE, POI_HE, SOURCE_CATEGORY_HE, UI_STRINGS } from '../data/i18n';
import { SHITTAH_CONTROLS, SHITTAH_PRESETS, SHITTAH_ZONES } from '../data/shittos';
import { extractPlaceholders, type ReviewLang, type ReviewSection } from './validation';

export interface CatalogEntry {
  readonly id: string;
  readonly section: ReviewSection;
  readonly key: string;
  readonly label: string;
  readonly values: Readonly<Record<ReviewLang, string>>;
  readonly placeholders: readonly string[];
  readonly previewPath?: string;
}

export const SECTION_ORDER: readonly ReviewSection[] = [
  'messages',
  'sourceCategories',
  'eras',
  'shittahZones',
  'shittahPresets',
  'shittahControls',
  'stories',
  'festivals',
  'guidedTours',
  'playthroughs',
  'korbanos',
  'pois',
  'chapters',
  'sources',
];

interface GenericLocalePack {
  readonly messages?: Readonly<Record<string, string>>;
  readonly sourceCategories?: Readonly<Record<string, string>>;
  readonly eras?: Readonly<Record<string, { readonly name?: string; readonly subtitle?: string }>>;
  readonly shittahZones?: Readonly<Record<string, { readonly title?: string; readonly subtitle?: string }>>;
  readonly shittahPresets?: Readonly<Record<string, { readonly name?: string; readonly summary?: string }>>;
  readonly shittahControls?: Readonly<Record<string, {
    readonly title?: string;
    readonly options?: readonly string[] | Readonly<Record<string, string>>;
  }>>;
  readonly stories?: Readonly<Record<string, string>>;
  readonly festivals?: Readonly<Record<string, string>>;
  readonly guidedTours?: Readonly<Record<string, string>>;
  readonly playthroughs?: Readonly<Record<string, { readonly title?: string; readonly subtitle?: string }>>;
  readonly korbanos?: Readonly<Record<string, string>>;
}

function makeEntry(
  section: ReviewSection,
  key: string,
  label: string,
  values: Readonly<Record<ReviewLang, string>>,
  previewPath?: string,
): CatalogEntry {
  return {
    id: `${section}:${key}`,
    section,
    key,
    label,
    values,
    placeholders: extractPlaceholders(values.en || values.he),
    previewPath,
  };
}

function readShittahOption(
  pack: GenericLocalePack | undefined,
  controlKey: string,
  valueKey: string,
  index: number,
): string {
  const options = pack?.shittahControls?.[controlKey]?.options;
  if (!options) return '';
  if (Array.isArray(options)) return typeof options[index] === 'string' ? options[index]! : '';
  return (options as Readonly<Record<string, string>>)[valueKey] ?? '';
}

let coreCache: readonly CatalogEntry[] | null = null;
let corePromise: Promise<readonly CatalogEntry[]> | null = null;
let sourcesCache: readonly CatalogEntry[] | null = null;
let sourcesPromise: Promise<readonly CatalogEntry[]> | null = null;

export function loadCoreCatalog(): Promise<readonly CatalogEntry[]> {
  if (coreCache) return Promise.resolve(coreCache);
  if (corePromise) return corePromise;
  corePromise = (async () => {
    const [
      yiMod,
      yiContentMod,
      frMod,
      frContentMod,
      ruMod,
      ruContentMod,
      esMod,
      esContentMod,
      storiesMod,
      eventsMod,
      toursMod,
      grandeurMod,
      korbanosMod,
    ] = await Promise.all([
      import('../data/locales/yi'),
      import('../data/locales/yiContent'),
      import('../data/locales/fr'),
      import('../data/locales/frContent'),
      import('../data/locales/ru'),
      import('../data/locales/ruContent'),
      import('../data/locales/es'),
      import('../data/locales/esContent'),
      import('../data/stories'),
      import('../data/events'),
      import('../data/guidedTours'),
      import('../data/grandeur'),
      import('../data/korbanos'),
    ]);

    const yi = yiMod.LOCALE_YI as GenericLocalePack;
    const yiPois = yiContentMod.YI_POIS;
    const yiChapters = yiContentMod.YI_CHAPTERS;
    const fr = frMod.LOCALE_FR as GenericLocalePack;
    const frPois = frContentMod.LOCALE_CONTENT.pois;
    const frChapters = frContentMod.LOCALE_CONTENT.chapters;
    const ru = ruMod.LOCALE_RU as GenericLocalePack;
    const ruPois = ruContentMod.LOCALE_CONTENT.pois;
    const ruChapters = ruContentMod.LOCALE_CONTENT.chapters;
    const es = esMod.LOCALE_ES as GenericLocalePack;
    const esPois = esContentMod.LOCALE_CONTENT.pois;
    const esChapters = esContentMod.LOCALE_CONTENT.chapters;

    const entries: CatalogEntry[] = [];

    // 1. UI messages
    for (const key of Object.keys(UI_STRINGS.en)) {
      entries.push(makeEntry('messages', key, key, {
        en: UI_STRINGS.en[key] ?? '',
        he: UI_STRINGS.he[key] ?? '',
        yi: yi.messages?.[key] ?? '',
        fr: fr.messages?.[key] ?? '',
        ru: ru.messages?.[key] ?? '',
        es: es.messages?.[key] ?? '',
      }));
    }

    // 2. Source categories
    const sourceCats = Object.keys(SOURCE_CATEGORY_HE) as (keyof typeof SOURCE_CATEGORY_HE)[];
    for (const cat of sourceCats) {
      entries.push(makeEntry('sourceCategories', cat, cat, {
        en: UI_STRINGS.en[cat] ?? cat,
        he: SOURCE_CATEGORY_HE[cat] ?? '',
        yi: yi.sourceCategories?.[cat] ?? '',
        fr: fr.sourceCategories?.[cat] ?? '',
        ru: ru.sourceCategories?.[cat] ?? '',
        es: es.sourceCategories?.[cat] ?? '',
      }, 'tab=sources'));
    }

    // 3. Historical eras
    for (const era of TEMPLE_ERAS) {
      entries.push(makeEntry('eras', `${era.id}.name`, `${era.en.name} · Name`, {
        en: era.en.name,
        he: era.he.name,
        yi: yi.eras?.[era.id]?.name ?? '',
        fr: fr.eras?.[era.id]?.name ?? '',
        ru: ru.eras?.[era.id]?.name ?? '',
        es: es.eras?.[era.id]?.name ?? '',
      }, `era=${encodeURIComponent(era.id)}`));

      entries.push(makeEntry('eras', `${era.id}.subtitle`, `${era.en.name} · Subtitle`, {
        en: era.en.subtitle,
        he: era.he.subtitle,
        yi: yi.eras?.[era.id]?.subtitle ?? '',
        fr: fr.eras?.[era.id]?.subtitle ?? '',
        ru: ru.eras?.[era.id]?.subtitle ?? '',
        es: es.eras?.[era.id]?.subtitle ?? '',
      }, `era=${encodeURIComponent(era.id)}`));
    }

    // 4. Shittah zones
    for (const zone of SHITTAH_ZONES) {
      entries.push(makeEntry('shittahZones', `${zone.id}.title`, `${zone.en.title} · Title`, {
        en: zone.en.title,
        he: zone.he.title,
        yi: yi.shittahZones?.[zone.id]?.title ?? '',
        fr: fr.shittahZones?.[zone.id]?.title ?? '',
        ru: ru.shittahZones?.[zone.id]?.title ?? '',
        es: es.shittahZones?.[zone.id]?.title ?? '',
      }, 'tab=shittos'));

      entries.push(makeEntry('shittahZones', `${zone.id}.subtitle`, `${zone.en.title} · Subtitle`, {
        en: zone.en.subtitle,
        he: zone.he.subtitle,
        yi: yi.shittahZones?.[zone.id]?.subtitle ?? '',
        fr: fr.shittahZones?.[zone.id]?.subtitle ?? '',
        ru: ru.shittahZones?.[zone.id]?.subtitle ?? '',
        es: es.shittahZones?.[zone.id]?.subtitle ?? '',
      }, 'tab=shittos'));
    }

    // 5. Shittah presets
    for (const preset of SHITTAH_PRESETS) {
      entries.push(makeEntry('shittahPresets', `${preset.id}.name`, `${preset.en.name} · Name`, {
        en: preset.en.name,
        he: preset.he.name,
        yi: yi.shittahPresets?.[preset.id]?.name ?? '',
        fr: fr.shittahPresets?.[preset.id]?.name ?? '',
        ru: ru.shittahPresets?.[preset.id]?.name ?? '',
        es: es.shittahPresets?.[preset.id]?.name ?? '',
      }, 'tab=shittos'));

      entries.push(makeEntry('shittahPresets', `${preset.id}.summary`, `${preset.en.name} · Summary`, {
        en: preset.en.summary,
        he: preset.he.summary,
        yi: yi.shittahPresets?.[preset.id]?.summary ?? '',
        fr: fr.shittahPresets?.[preset.id]?.summary ?? '',
        ru: ru.shittahPresets?.[preset.id]?.summary ?? '',
        es: es.shittahPresets?.[preset.id]?.summary ?? '',
      }, 'tab=shittos'));
    }

    // 6. Shittah controls & options (normalizing FR/YI arrays and RU/ES keyed-object options)
    for (const control of SHITTAH_CONTROLS) {
      entries.push(makeEntry('shittahControls', `${control.key}.title`, `${control.en.title} · Title`, {
        en: control.en.title,
        he: control.he.title,
        yi: yi.shittahControls?.[control.key]?.title ?? '',
        fr: fr.shittahControls?.[control.key]?.title ?? '',
        ru: ru.shittahControls?.[control.key]?.title ?? '',
        es: es.shittahControls?.[control.key]?.title ?? '',
      }, 'tab=shittos'));

      const enOpts = [control.en.optionA, control.en.optionB, ...(control.en.optionC ? [control.en.optionC] : []), ...(control.en.optionD ? [control.en.optionD] : [])];
      const heOpts = [control.he.optionA, control.he.optionB, ...(control.he.optionC ? [control.he.optionC] : []), ...(control.he.optionD ? [control.he.optionD] : [])];

      enOpts.forEach((opt, idx) => {
        const valueKey = control.values[idx] !== undefined ? String(control.values[idx]) : String(idx);
        entries.push(makeEntry(
          'shittahControls',
          `${control.key}.option.${valueKey}`,
          `${control.en.title} · ${opt.label}`,
          {
            en: opt.label,
            he: heOpts[idx]?.label ?? '',
            yi: readShittahOption(yi, control.key, valueKey, idx),
            fr: readShittahOption(fr, control.key, valueKey, idx),
            ru: readShittahOption(ru, control.key, valueKey, idx),
            es: readShittahOption(es, control.key, valueKey, idx),
          },
          'tab=shittos',
        ));
      });
    }

    // 7. 3D stories
    for (const [id, story] of Object.entries(storiesMod.TANACH_STORIES)) {
      entries.push(makeEntry('stories', id, story.title.en, {
        en: story.title.en,
        he: story.title.he,
        yi: yi.stories?.[id] ?? '',
        fr: fr.stories?.[id] ?? '',
        ru: ru.stories?.[id] ?? '',
        es: es.stories?.[id] ?? '',
      }, `story=${encodeURIComponent(id)}`));
    }

    // 8. Festivals & ceremonies
    for (const ev of eventsMod.FESTIVAL_EVENTS) {
      entries.push(makeEntry('festivals', ev.id, ev.en.title, {
        en: ev.en.title,
        he: ev.he.title,
        yi: yi.festivals?.[ev.id] ?? '',
        fr: fr.festivals?.[ev.id] ?? '',
        ru: ru.festivals?.[ev.id] ?? '',
        es: es.festivals?.[ev.id] ?? '',
      }, `event=${encodeURIComponent(ev.id)}`));
    }

    // 9. Guided tours
    for (const tour of toursMod.GUIDED_TOURS) {
      entries.push(makeEntry('guidedTours', tour.id, tour.title.en, {
        en: tour.title.en,
        he: tour.title.he,
        yi: yi.guidedTours?.[tour.id] ?? '',
        fr: fr.guidedTours?.[tour.id] ?? '',
        ru: ru.guidedTours?.[tour.id] ?? '',
        es: es.guidedTours?.[tour.id] ?? '',
      }));
    }

    // 10. Interactive playthroughs
    for (const pt of grandeurMod.PLAYTHROUGH_MENU) {
      entries.push(makeEntry('playthroughs', `${pt.id}.title`, `${pt.en.title} · Title`, {
        en: pt.en.title,
        he: pt.he.title,
        yi: yi.playthroughs?.[pt.id]?.title ?? '',
        fr: fr.playthroughs?.[pt.id]?.title ?? '',
        ru: ru.playthroughs?.[pt.id]?.title ?? '',
        es: es.playthroughs?.[pt.id]?.title ?? '',
      }));
      entries.push(makeEntry('playthroughs', `${pt.id}.subtitle`, `${pt.en.title} · Subtitle`, {
        en: pt.en.subtitle,
        he: pt.he.subtitle,
        yi: yi.playthroughs?.[pt.id]?.subtitle ?? '',
        fr: fr.playthroughs?.[pt.id]?.subtitle ?? '',
        ru: ru.playthroughs?.[pt.id]?.subtitle ?? '',
        es: es.playthroughs?.[pt.id]?.subtitle ?? '',
      }));
    }

    // 11. Korbanos stages + dedicated single-Korban sequence titles
    const seenKorbanKeys = new Set<string>();
    for (const ks of korbanosMod.KORBANOS_SEQUENCE.stages) {
      seenKorbanKeys.add(ks.id);
      entries.push(makeEntry('korbanos', ks.id, ks.en.title, {
        en: ks.en.title,
        he: ks.he.title,
        yi: yi.korbanos?.[ks.id] ?? '',
        fr: fr.korbanos?.[ks.id] ?? '',
        ru: ru.korbanos?.[ks.id] ?? '',
        es: es.korbanos?.[ks.id] ?? '',
      }));
    }
    for (const seq of Object.values(korbanosMod.INDIVIDUAL_KORBAN_SEQUENCES)) {
      if (seenKorbanKeys.has(seq.id)) continue;
      seenKorbanKeys.add(seq.id);
      entries.push(makeEntry('korbanos', seq.id, seq.en.title, {
        en: seq.en.title,
        he: seq.he.title,
        yi: yi.korbanos?.[seq.id] ?? '',
        fr: fr.korbanos?.[seq.id] ?? '',
        ru: ru.korbanos?.[seq.id] ?? '',
        es: es.korbanos?.[seq.id] ?? '',
      }, `seq=${encodeURIComponent(seq.id)}`));
    }

    // 12. Landmarks (POIs)
    for (const poi of POI_LIST) {
      const hePoi = POI_HE[poi.id];
      const yiPoi = yiPois[poi.id];
      entries.push(makeEntry('pois', `${poi.id}.title`, `${poi.title} · Title`, {
        en: poi.title,
        he: hePoi?.title ?? poi.hebrew,
        yi: yiPoi?.title ?? '',
        fr: frPois[poi.id]?.title ?? '',
        ru: ruPois[poi.id]?.title ?? '',
        es: esPois[poi.id]?.title ?? '',
      }));
      entries.push(makeEntry('pois', `${poi.id}.caption`, `${poi.title} · Caption`, {
        en: poi.caption,
        he: hePoi?.subtitle ?? '',
        yi: yiPoi?.caption ?? '',
        fr: frPois[poi.id]?.caption ?? '',
        ru: ruPois[poi.id]?.caption ?? '',
        es: esPois[poi.id]?.caption ?? '',
      }));
    }

    // 13. Film chapters
    for (const ch of FLYTHROUGH_CHAPTERS) {
      const heCh = CHAPTER_HE[ch.id];
      const yiCh = yiChapters[ch.id];
      entries.push(makeEntry('chapters', `${ch.id}.title`, `${ch.title} · Title`, {
        en: ch.title,
        he: heCh?.title ?? ch.hebrew,
        yi: yiCh?.title ?? '',
        fr: frChapters[ch.id]?.title ?? '',
        ru: ruChapters[ch.id]?.title ?? '',
        es: esChapters[ch.id]?.title ?? '',
      }));
      entries.push(makeEntry('chapters', `${ch.id}.caption`, `${ch.title} · Caption`, {
        en: ch.caption,
        he: heCh?.subtitle ?? '',
        yi: yiCh?.caption ?? '',
        fr: frChapters[ch.id]?.caption ?? '',
        ru: ruChapters[ch.id]?.caption ?? '',
        es: esChapters[ch.id]?.caption ?? '',
      }));
    }

    coreCache = entries;
    return entries;
  })().catch((err: unknown) => {
    corePromise = null;
    throw err;
  });
  return corePromise;
}

export function loadSourcesCatalog(): Promise<readonly CatalogEntry[]> {
  if (sourcesCache) return Promise.resolve(sourcesCache);
  if (sourcesPromise) return sourcesPromise;
  sourcesPromise = (async () => {
    const [
      srcMod,
      srcHeMod,
      yiContentMod,
      yiSourcesMod,
      frContentMod,
      frSourcesMod,
      ruContentMod,
      ruSourcesMod,
      esContentMod,
      esSourcesMod,
    ] = await Promise.all([
      import('../data/sources'),
      import('../data/sourcesHe'),
      import('../data/locales/yiContent'),
      import('../data/locales/yiSources'),
      import('../data/locales/frContent'),
      import('../data/locales/frSources'),
      import('../data/locales/ruContent'),
      import('../data/locales/ruSources'),
      import('../data/locales/esContent'),
      import('../data/locales/esSources'),
    ]);
    const yiTitles = yiContentMod.YI_SOURCE_TITLES;
    const yiSources = yiSourcesMod.YI_SOURCES;
    const frTitles = frContentMod.LOCALE_CONTENT.sourceTitles;
    const frSources = frSourcesMod.LOCALE_SOURCES;
    const ruTitles = ruContentMod.LOCALE_CONTENT.sourceTitles;
    const ruSources = ruSourcesMod.LOCALE_SOURCES;
    const esTitles = esContentMod.LOCALE_CONTENT.sourceTitles;
    const esSources = esSourcesMod.LOCALE_SOURCES;
    const entries: CatalogEntry[] = [];
    for (const src of srcMod.SOURCE_ENTRIES) {
      const heEntry = srcHeMod.SOURCE_ENTRIES_HE[src.id];
      const yiEntry = yiSources[src.id];
      const frEntry = frSources[src.id];
      const ruEntry = ruSources[src.id];
      const esEntry = esSources[src.id];
      entries.push(makeEntry('sources', `${src.id}.title`, `${src.titleEn} · Title`, {
        en: src.titleEn,
        he: heEntry?.title ?? src.titleHe,
        yi: yiTitles[src.id] ?? '',
        fr: frEntry?.title ?? frTitles[src.id] ?? '',
        ru: ruEntry?.title ?? ruTitles[src.id] ?? '',
        es: esEntry?.title ?? esTitles[src.id] ?? '',
      }, 'tab=sources'));
      entries.push(makeEntry('sources', `${src.id}.summary`, `${src.titleEn} · Summary`, {
        en: src.summary,
        he: heEntry?.summary ?? '',
        yi: yiEntry?.summary ?? '',
        fr: frEntry?.summary ?? '',
        ru: ruEntry?.summary ?? '',
        es: esEntry?.summary ?? '',
      }, 'tab=sources'));
      if (src.reconciliation) {
        entries.push(makeEntry('sources', `${src.id}.reconciliation`, `${src.titleEn} · Reconciliation`, {
          en: src.reconciliation,
          he: heEntry?.reconciliation ?? '',
          yi: yiEntry?.reconciliation ?? '',
          fr: frEntry?.reconciliation ?? '',
          ru: ruEntry?.reconciliation ?? '',
          es: esEntry?.reconciliation ?? '',
        }, 'tab=sources'));
      }
    }
    sourcesCache = entries;
    return entries;
  })().catch((err: unknown) => {
    sourcesPromise = null;
    throw err;
  });
  return sourcesPromise;
}

export function buildPreviewUrl(entry: CatalogEntry, lang: ReviewLang): string {
  const params = new URLSearchParams();
  params.set('lang', lang);
  if (entry.previewPath) {
    for (const [k, v] of new URLSearchParams(entry.previewPath)) {
      params.set(k, v);
    }
  }
  return `/?${params.toString()}`;
}
