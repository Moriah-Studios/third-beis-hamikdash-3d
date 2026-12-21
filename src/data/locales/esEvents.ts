import { ES_EVENTS_A } from './esEventsA';
import { ES_EVENTS_B } from './esEventsB';
import type { LocaleEventOverlay } from './types';

export const ES_EVENTS: Readonly<Record<string, LocaleEventOverlay>> = {
  ...ES_EVENTS_A,
  ...ES_EVENTS_B,
};

export const LOCALE_EVENTS = ES_EVENTS;
