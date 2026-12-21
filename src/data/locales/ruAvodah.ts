import { RU_AVODAH_SEQUENCES } from './ruAvodahSeq';
import { RU_AVODAH_GUIDES_A } from './ruAvodahGuideA';
import { RU_AVODAH_GUIDES_B } from './ruAvodahGuideB';
import type { LocaleAvodahPack, LocaleStageGuideOverlay } from './types';

export { RU_AVODAH_SEQUENCES };

export const RU_AVODAH_GUIDES: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>> = {
  ...RU_AVODAH_GUIDES_A,
  ...RU_AVODAH_GUIDES_B,
};

export const LOCALE_AVODAH: LocaleAvodahPack = {
  sequences: RU_AVODAH_SEQUENCES,
  guides: RU_AVODAH_GUIDES,
};
