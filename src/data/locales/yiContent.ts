import {
  YI_AWE_MOMENTS,
  YI_CERTAINTY_META,
  YI_CHANGELOG,
  YI_CHAPTERS,
  YI_COMMAND_PALETTE_WORDS,
  YI_COMPARE_BAR_WORDS,
  YI_DAILY_AVODAH_SLOTS,
  YI_FAST_DAYS,
  YI_FEEDBACK_WORDS,
  YI_KEDUSHAH_LEVELS,
  YI_KEDUSHAH_ROLES,
  YI_MISC_UI,
  YI_PASSPORT_WORDS,
  YI_POIS,
  YI_PRACTICE_LABELS,
  YI_SHIR_SHEL_YOM,
  YI_SHIUR_WORDS,
  YI_TOUR_BAR_LABELS,
} from './yiContentUi';
import { YI_ERAS, YI_SHITTAH_SUMMARIES, YI_SOURCE_TITLES } from './yiContentData';
import {
  YI_CERTAINTY_LENS,
  YI_CONTEXT_PINS,
  YI_CUTAWAY,
  YI_ERA_COMPARISON,
  YI_KEILIM_UI,
  YI_MINIMAP_UI,
  YI_MINIMAP_ZONES,
  YI_SCALE_REF,
} from './yiOverlays';
import type { LocaleContentPack } from './types';

export * from './yiContentUi';
export * from './yiContentData';
export * from './yiOverlays';

export const LOCALE_CONTENT: LocaleContentPack = {
  chapters: YI_CHAPTERS,
  pois: YI_POIS,
  certaintyMeta: YI_CERTAINTY_META,
  kedushahLevels: YI_KEDUSHAH_LEVELS,
  kedushahRoles: YI_KEDUSHAH_ROLES,
  practiceLabels: YI_PRACTICE_LABELS,
  dailyAvodahSlots: YI_DAILY_AVODAH_SLOTS,
  shirShelYom: YI_SHIR_SHEL_YOM,
  fastDays: YI_FAST_DAYS,
  aweMoments: YI_AWE_MOMENTS,
  changelog: YI_CHANGELOG,
  feedbackWords: YI_FEEDBACK_WORDS,
  passportWords: YI_PASSPORT_WORDS,
  tourBarLabels: YI_TOUR_BAR_LABELS,
  compareBarWords: YI_COMPARE_BAR_WORDS,
  commandPaletteWords: YI_COMMAND_PALETTE_WORDS,
  shiurWords: YI_SHIUR_WORDS,
  miscUi: YI_MISC_UI,
  shittahSummaries: YI_SHITTAH_SUMMARIES,
  eras: YI_ERAS,
  sourceTitles: YI_SOURCE_TITLES,
  keilimUi: YI_KEILIM_UI,
  minimapZones: YI_MINIMAP_ZONES,
  minimapUi: YI_MINIMAP_UI,
  certaintyLens: YI_CERTAINTY_LENS,
  contextPins: YI_CONTEXT_PINS,
  cutaway: YI_CUTAWAY,
  scaleRef: YI_SCALE_REF,
  eraComparison: YI_ERA_COMPARISON,
};
