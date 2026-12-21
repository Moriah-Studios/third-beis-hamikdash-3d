import { FR_EVENTS_A } from './frEventsA';
import { FR_EVENTS_B } from './frEventsB';
import type { LocaleEventOverlay } from './types';

export const FR_EVENTS: Readonly<Record<string, LocaleEventOverlay>> = {
  ...FR_EVENTS_A,
  ...FR_EVENTS_B,
};

export const LOCALE_EVENTS = FR_EVENTS;
