import { ES_AVODAH_SEQUENCES } from './esAvodahSeq';
import { ES_AVODAH_GUIDES_A } from './esAvodahGuideA';
import { ES_AVODAH_GUIDES_B } from './esAvodahGuideB';
import type { LocaleAvodahPack, LocaleStageGuideOverlay } from './types';

export { ES_AVODAH_SEQUENCES };

export const ES_AVODAH_GUIDES: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>> = {
  ...ES_AVODAH_GUIDES_A,
  ...ES_AVODAH_GUIDES_B,
};

export const LOCALE_AVODAH: LocaleAvodahPack = {
  sequences: ES_AVODAH_SEQUENCES,
  guides: ES_AVODAH_GUIDES,
};
