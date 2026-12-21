import { RU_SOURCES_A } from './ruSourcesA';
import { RU_SOURCES_B } from './ruSourcesB';
import type { LocaleSourceEntry } from './types';

export const RU_SOURCES: Readonly<Record<string, LocaleSourceEntry>> = {
  ...RU_SOURCES_A,
  ...RU_SOURCES_B,
};

export const LOCALE_SOURCES = RU_SOURCES;

export default RU_SOURCES;
