import { FR_SOURCES_A } from './frSourcesA';
import { FR_SOURCES_B } from './frSourcesB';
import type { LocaleSourceEntry } from './types';

export const FR_SOURCES: Readonly<Record<string, LocaleSourceEntry>> = {
  ...FR_SOURCES_A,
  ...FR_SOURCES_B,
};

export const LOCALE_SOURCES = FR_SOURCES;

export default FR_SOURCES;
