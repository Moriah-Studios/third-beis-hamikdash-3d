import { YI_EVENTS_A, type YiEventOverlay, type YiEventStageOverlay } from './yiEventsA';
import { YI_EVENTS_B } from './yiEventsB';

export type { YiEventOverlay, YiEventStageOverlay };

export const YI_EVENTS: Readonly<Record<string, YiEventOverlay>> = {
  ...YI_EVENTS_A,
  ...YI_EVENTS_B,
};

export const LOCALE_EVENTS = YI_EVENTS;

export default YI_EVENTS;
