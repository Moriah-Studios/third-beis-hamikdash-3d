import { RU_EVENTS_A } from './ruEventsA';
import { RU_EVENTS_B } from './ruEventsB';
import type { LocaleEventOverlay } from './types';

export const RU_EVENTS: Readonly<Record<string, LocaleEventOverlay>> = {
  ...RU_EVENTS_A,
  ...RU_EVENTS_B,
};

export const LOCALE_EVENTS = RU_EVENTS;
