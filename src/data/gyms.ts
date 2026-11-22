/**
 * Strength training: one session a week, only on Saturday night after Shabbat (decided 1.11.2026).
 * From the original plan (GYMS_RECS). "verified" means the plan records the visitor entry as checked against the gym's
 * own terms; everything else must be confirmed with the branch before relying on it.
 * Gyms with a `check` were added on 13.10.2026 from the source named there.
 */

import type { MoreLink, SourceCheck } from './types';
import { hotels } from './hotels';

export type GymAccess = 'guests' | 'visitor' | 'unverified';

export type GymCity = 'tokyo' | 'kobe' | 'osaka';

export interface Gym {
  id: string;
  city: GymCity;
  /** Trip date, or null for an alternative without a fixed day. */
  date: string | null;
  name: string;
  role: string;
  hours: string;
  /** One-time entry price in yen as listed in the original plan; `0` for hotel guests, `null` when unknown. */
  priceJpy: number | null;
  access: GymAccess;
  accessNote: string;
  women: string;
  website: string;
  near: string;
  mapsQuery: string;
  saturdayNight: boolean;
  /** Matching itinerary event, if the session is on the timeline. */
  eventId?: string;
  /** Trip week for an alternative without a date (defaults to week 2). */
  week?: 1 | 2;
  /** Added after the original plan: where the details were checked. */
  check?: SourceCheck;
}

export const gyms: Gym[] = [
  {
    id: 'golds-kobe',
    city: 'kobe',
    date: '2026-11-07',
    name: 'Gold’s Gym Kobe Motomachi',
    role: 'מוצ״ש בעדיפות · שבוע ראשון',
    hours: 'שבת 07:00–23:00; אימון מוצע 18:30–20:00 אחרי הבדלה',
    priceJpy: 2700,
    access: 'visitor',
    accessNote: `מקבלים מבקרות בלי מנוי, עד 5 שעות, עם דרכון (fitmap.jp, נבדק 1.11). במלון ${hotels.kobe.shortName} אין חדר כושר.`,
    women: 'אזור נשים, שאר המקום מעורב',
    website: 'https://www.goldsgym.jp/shop/kobe-motomachi/',
    near: 'אזור Motomachi בקובה, סמוך לאזור המלון',
    mapsQuery: 'Golds Gym Kobe Motomachi 47 Akashimachi Kobe',
    saturdayNight: true,
    eventId: 'gym-kobe-motzash',
  },

  {
    id: 'golds-omori-14',
    city: 'tokyo',
    date: '2026-11-14',
    name: 'Gold’s Gym South Tokyo ANNEX',
    role: 'מוצ״ש בעדיפות · שבוע שני',
    hours: 'שבת עד 23:30; אימון מוצע 19:30–20:45 אחרי צאת שבת',
    priceJpy: 3080,
    access: 'visitor',
    accessNote: 'רק אחרי צאת שבת והבדלה; לא הזמנה',
    women: 'מעורב',
    website: 'https://www.goldsgym.jp/shop/south-tokyo-annex/membership/',
    near: 'ליד תחנת Omori',
    mapsQuery: 'Golds Gym South Tokyo ANNEX Omori',
    saturdayNight: true,
    eventId: 'gym-2026-11-14',
  },
];

/** The planned Saturday-night workouts, for the tab's intro. */
export const saturdayNightDates = gyms.flatMap((gym) =>
  gym.saturdayNight && gym.date ? [gym.date] : [],
);

/** Outside pages for gym entry rules and passes. */
export const gymLinks: MoreLink[] = [
  {
    label: 'Gold’s Gym · מידע לתיירות',
    note: 'כניסה יומית כ־¥2,700–3,000 (עד 5 שעות). דרכון + כתובת המלון; קעקועים מכוסים.',
    url: 'https://www.goldsgym.jp/?p=5949',
  },
];
