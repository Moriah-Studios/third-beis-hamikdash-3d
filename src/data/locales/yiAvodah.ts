import { YI_AVODAH_SEQUENCES, type YiSeqOverlay, type YiSeqStageOverlay } from './yiAvodahSeq';
import { YI_AVODAH_GUIDES_A, type YiStageGuideOverlay } from './yiAvodahGuideA';
import { YI_AVODAH_GUIDES_B } from './yiAvodahGuideB';

export type { YiSeqOverlay, YiSeqStageOverlay, YiStageGuideOverlay };
export { YI_AVODAH_SEQUENCES };

export const YI_AVODAH_GUIDES: Readonly<Record<string, Readonly<Record<string, YiStageGuideOverlay>>>> = {
  ...YI_AVODAH_GUIDES_A,
  ...YI_AVODAH_GUIDES_B,
};

export const LOCALE_AVODAH = {
  sequences: YI_AVODAH_SEQUENCES,
  guides: YI_AVODAH_GUIDES,
};
