import {
  FR_AWE_MOMENTS,
  FR_CERTAINTY_META,
  FR_CHANGELOG,
  FR_CHAPTERS,
  FR_COMMAND_PALETTE_WORDS,
  FR_COMPARE_BAR_WORDS,
  FR_DAILY_AVODAH_SLOTS,
  FR_FAST_DAYS,
  FR_FEEDBACK_WORDS,
  FR_KEDUSHAH_LEVELS,
  FR_KEDUSHAH_ROLES,
  FR_MISC_UI,
  FR_PASSPORT_WORDS,
  FR_POIS,
  FR_PRACTICE_LABELS,
  FR_SHIR_SHEL_YOM,
  FR_SHIUR_WORDS,
  FR_TOUR_BAR_LABELS,
} from './frContentUi';
import { FR_ERAS, FR_SHITTAH_SUMMARIES, FR_SOURCE_TITLES } from './frContentData';
import {
  FR_CERTAINTY_LENS,
  FR_CONTEXT_PINS,
  FR_CUTAWAY,
  FR_ERA_COMPARISON,
  FR_KEILIM_UI,
  FR_MINIMAP_UI,
  FR_MINIMAP_ZONES,
  FR_SCALE_REF,
} from './frOverlays';
import type { LocaleContentPack } from './types';

export * from './frContentUi';
export * from './frContentData';
export * from './frOverlays';

export const LOCALE_CONTENT: LocaleContentPack = {
  chapters: FR_CHAPTERS,
  pois: FR_POIS,
  certaintyMeta: FR_CERTAINTY_META,
  kedushahLevels: FR_KEDUSHAH_LEVELS,
  kedushahRoles: FR_KEDUSHAH_ROLES,
  practiceLabels: FR_PRACTICE_LABELS,
  dailyAvodahSlots: FR_DAILY_AVODAH_SLOTS,
  shirShelYom: FR_SHIR_SHEL_YOM,
  fastDays: FR_FAST_DAYS,
  aweMoments: FR_AWE_MOMENTS,
  changelog: FR_CHANGELOG,
  feedbackWords: FR_FEEDBACK_WORDS,
  passportWords: FR_PASSPORT_WORDS,
  tourBarLabels: FR_TOUR_BAR_LABELS,
  compareBarWords: FR_COMPARE_BAR_WORDS,
  commandPaletteWords: FR_COMMAND_PALETTE_WORDS,
  shiurWords: FR_SHIUR_WORDS,
  miscUi: FR_MISC_UI,
  shittahSummaries: FR_SHITTAH_SUMMARIES,
  eras: FR_ERAS,
  sourceTitles: FR_SOURCE_TITLES,
  keilimUi: FR_KEILIM_UI,
  minimapZones: FR_MINIMAP_ZONES,
  minimapUi: FR_MINIMAP_UI,
  certaintyLens: FR_CERTAINTY_LENS,
  contextPins: FR_CONTEXT_PINS,
  cutaway: FR_CUTAWAY,
  scaleRef: FR_SCALE_REF,
  eraComparison: FR_ERA_COMPARISON,
};
