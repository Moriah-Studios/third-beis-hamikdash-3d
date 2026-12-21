import { RU_STORIES_A } from './ruStoriesA';
import { RU_STORIES_B } from './ruStoriesB';
import type { LocaleStoryOverlay } from './types';

export const RU_STORIES: Readonly<Record<string, LocaleStoryOverlay>> = {
  ...RU_STORIES_A,
  ...RU_STORIES_B,
};

export const LOCALE_STORIES = RU_STORIES;
