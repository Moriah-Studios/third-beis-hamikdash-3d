import {
  RU_AWE_MOMENTS,
  RU_CERTAINTY_META,
  RU_CHANGELOG,
  RU_CHAPTERS,
  RU_COMMAND_PALETTE_WORDS,
  RU_COMPARE_BAR_WORDS,
  RU_DAILY_AVODAH_SLOTS,
  RU_FAST_DAYS,
  RU_FEEDBACK_WORDS,
  RU_KEDUSHAH_LEVELS,
  RU_KEDUSHAH_ROLES,
  RU_MISC_UI,
  RU_PASSPORT_WORDS,
  RU_POIS,
  RU_PRACTICE_LABELS,
  RU_SHIR_SHEL_YOM,
  RU_SHIUR_WORDS,
  RU_TOUR_BAR_LABELS,
} from './ruContentUi';
import { RU_ERAS, RU_SHITTAH_SUMMARIES, RU_SOURCE_TITLES } from './ruContentData';
import {
  RU_CERTAINTY_LENS,
  RU_CONTEXT_PINS,
  RU_CUTAWAY,
  RU_ERA_COMPARISON,
  RU_KEILIM_NAMES,
  RU_KEILIM_UI,
  RU_MINIMAP_UI,
  RU_MINIMAP_ZONES,
  RU_SCALE_REF,
} from './ruOverlays';
import { RU_STARTER_SHIURIM } from './ruStarterShiurim';
import type { LocaleContentPack } from './types';

export * from './ruContentUi';
export * from './ruContentData';
export * from './ruOverlays';

export const LOCALE_CONTENT: LocaleContentPack = {
  chapters: RU_CHAPTERS,
  pois: RU_POIS,
  certaintyMeta: RU_CERTAINTY_META,
  kedushahLevels: RU_KEDUSHAH_LEVELS,
  kedushahRoles: RU_KEDUSHAH_ROLES,
  practiceLabels: RU_PRACTICE_LABELS,
  dailyAvodahSlots: RU_DAILY_AVODAH_SLOTS,
  shirShelYom: RU_SHIR_SHEL_YOM,
  fastDays: RU_FAST_DAYS,
  aweMoments: RU_AWE_MOMENTS,
  changelog: RU_CHANGELOG,
  feedbackWords: RU_FEEDBACK_WORDS,
  passportWords: RU_PASSPORT_WORDS,
  tourBarLabels: RU_TOUR_BAR_LABELS,
  compareBarWords: RU_COMPARE_BAR_WORDS,
  commandPaletteWords: RU_COMMAND_PALETTE_WORDS,
  shiurWords: RU_SHIUR_WORDS,
  starterShiurim: RU_STARTER_SHIURIM,
  miscUi: RU_MISC_UI,
  shittahSummaries: RU_SHITTAH_SUMMARIES,
  eras: RU_ERAS,
  sourceTitles: RU_SOURCE_TITLES,
  keilimUi: RU_KEILIM_UI,
  keilimNames: RU_KEILIM_NAMES,
  minimapZones: RU_MINIMAP_ZONES,
  minimapUi: RU_MINIMAP_UI,
  certaintyLens: RU_CERTAINTY_LENS,
  contextPins: RU_CONTEXT_PINS,
  cutaway: RU_CUTAWAY,
  scaleRef: RU_SCALE_REF,
  eraComparison: RU_ERA_COMPARISON,
};
