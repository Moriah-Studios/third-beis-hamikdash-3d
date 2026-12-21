import { FR_STORIES_A } from './frStoriesA';
import { FR_STORIES_B } from './frStoriesB';
import type { LocaleStoryOverlay } from './types';

export const FR_STORIES: Readonly<Record<string, LocaleStoryOverlay>> = {
  ...FR_STORIES_A,
  ...FR_STORIES_B,
};

export const LOCALE_STORIES = FR_STORIES;
