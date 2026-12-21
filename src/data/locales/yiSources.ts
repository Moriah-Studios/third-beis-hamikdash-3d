import { YI_SOURCES_A, type YiSourceEntry } from './yiSourcesA';
import { YI_SOURCES_B } from './yiSourcesB';

export type { YiSourceEntry };

export const YI_SOURCES: Readonly<Record<string, YiSourceEntry>> = {
  ...YI_SOURCES_A,
  ...YI_SOURCES_B,
};

export const LOCALE_SOURCES = YI_SOURCES;

export default YI_SOURCES;
