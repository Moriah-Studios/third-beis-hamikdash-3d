import { ES_SOURCES_A } from './esSourcesA';
import { ES_SOURCES_B } from './esSourcesB';
import type { LocaleSourceEntry } from './types';

export const ES_SOURCES: Readonly<Record<string, LocaleSourceEntry>> = {
  ...ES_SOURCES_A,
  ...ES_SOURCES_B,
};

export const LOCALE_SOURCES = ES_SOURCES;

export default ES_SOURCES;
