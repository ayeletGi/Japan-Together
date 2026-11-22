import { daysBetween } from '../lib/time';

/** The trip's first and last day (Japan dates), on their own so the data files that `trip.ts` reads can use them too. */
const start = '2026-11-02';
const end = '2026-11-18';

export const TRIP = { start, end, dayCount: daysBetween(start, end) + 1 } as const;
