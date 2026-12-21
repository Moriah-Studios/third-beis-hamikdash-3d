import { YI_STORIES_A, type YiStoryOverlay } from './yiStoriesA';
import { YI_STORIES_B } from './yiStoriesB';

export type { YiStoryOverlay };

export const YI_STORIES: Readonly<Record<string, YiStoryOverlay>> = {
  ...YI_STORIES_A,
  ...YI_STORIES_B,
};

export const LOCALE_STORIES = YI_STORIES;

export default YI_STORIES;
