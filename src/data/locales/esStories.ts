import { ES_STORIES_A } from './esStoriesA';
import { ES_STORIES_B } from './esStoriesB';
import type { LocaleStoryOverlay } from './types';

export const ES_STORIES: Readonly<Record<string, LocaleStoryOverlay>> = {
  ...ES_STORIES_A,
  ...ES_STORIES_B,
};

export const LOCALE_STORIES = ES_STORIES;
