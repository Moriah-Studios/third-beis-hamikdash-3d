import { FR_AVODAH_SEQUENCES } from './frAvodahSeq';
import { FR_AVODAH_GUIDES_A } from './frAvodahGuideA';
import { FR_AVODAH_GUIDES_B } from './frAvodahGuideB';
import type { LocaleAvodahPack, LocaleStageGuideOverlay } from './types';

export { FR_AVODAH_SEQUENCES };

export const FR_AVODAH_GUIDES: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>> = {
  ...FR_AVODAH_GUIDES_A,
  ...FR_AVODAH_GUIDES_B,
};

export const LOCALE_AVODAH: LocaleAvodahPack = {
  sequences: FR_AVODAH_SEQUENCES,
  guides: FR_AVODAH_GUIDES,
};
