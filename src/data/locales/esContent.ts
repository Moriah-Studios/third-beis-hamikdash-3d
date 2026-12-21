import {
  ES_AWE_MOMENTS,
  ES_CERTAINTY_META,
  ES_CHANGELOG,
  ES_CHAPTERS,
  ES_COMMAND_PALETTE_WORDS,
  ES_COMPARE_BAR_WORDS,
  ES_DAILY_AVODAH_SLOTS,
  ES_FAST_DAYS,
  ES_FEEDBACK_WORDS,
  ES_KEDUSHAH_LEVELS,
  ES_KEDUSHAH_ROLES,
  ES_MISC_UI,
  ES_PASSPORT_WORDS,
  ES_POIS,
  ES_PRACTICE_LABELS,
  ES_SHIR_SHEL_YOM,
  ES_SHIUR_WORDS,
  ES_TOUR_BAR_LABELS,
} from './esContentUi';
import { ES_ERAS, ES_SHITTAH_SUMMARIES, ES_SOURCE_TITLES } from './esContentData';
import {
  ES_CERTAINTY_LENS,
  ES_CONTEXT_PINS,
  ES_CUTAWAY,
  ES_ERA_COMPARISON,
  ES_KEILIM_UI,
  ES_MINIMAP_UI,
  ES_MINIMAP_ZONES,
  ES_SCALE_REF,
} from './esOverlays';
import type { LocaleContentPack } from './types';

export * from './esContentUi';
export * from './esContentData';
export * from './esOverlays';

export const LOCALE_CONTENT: LocaleContentPack = {
  chapters: ES_CHAPTERS,
  pois: ES_POIS,
  certaintyMeta: ES_CERTAINTY_META,
  kedushahLevels: ES_KEDUSHAH_LEVELS,
  kedushahRoles: ES_KEDUSHAH_ROLES,
  practiceLabels: ES_PRACTICE_LABELS,
  dailyAvodahSlots: ES_DAILY_AVODAH_SLOTS,
  shirShelYom: ES_SHIR_SHEL_YOM,
  fastDays: ES_FAST_DAYS,
  aweMoments: ES_AWE_MOMENTS,
  changelog: ES_CHANGELOG,
  feedbackWords: ES_FEEDBACK_WORDS,
  passportWords: ES_PASSPORT_WORDS,
  tourBarLabels: ES_TOUR_BAR_LABELS,
  compareBarWords: ES_COMPARE_BAR_WORDS,
  commandPaletteWords: ES_COMMAND_PALETTE_WORDS,
  shiurWords: ES_SHIUR_WORDS,
  miscUi: ES_MISC_UI,
  shittahSummaries: ES_SHITTAH_SUMMARIES,
  eras: ES_ERAS,
  sourceTitles: ES_SOURCE_TITLES,
  keilimUi: ES_KEILIM_UI,
  minimapZones: ES_MINIMAP_ZONES,
  minimapUi: ES_MINIMAP_UI,
  certaintyLens: ES_CERTAINTY_LENS,
  contextPins: ES_CONTEXT_PINS,
  cutaway: ES_CUTAWAY,
  scaleRef: ES_SCALE_REF,
  eraComparison: ES_ERA_COMPARISON,
};
