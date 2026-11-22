import { LIMOUSINE_SITE } from './tickets';
import { getEvent, isConfirmed } from './trip';
import type { ExternalResource, TripEvent } from './types';

/**
 * Stops in the plan that need (or really should have) an online booking and weren't booked yet.
 * Checked 2026-10-13. Once a stop is booked, mark its event `confirmed` and the marker disappears.
 */

export interface ReservationNeed {
  eventId: string;
  /** `required`: no booking, no entry. `recommended`: walk-in possible but risky. */
  level: 'required' | 'recommended';
  date: string;
  title: string;
  why: string;
  book: ExternalResource;
}

export const reservationNeeds: ReservationNeed[] = [
  {
    eventId: 'd15-02',
    level: 'required',
    date: '2026-11-15',
    title: 'Shibuya Sky',
    why: 'כרטיסים אונליין נפתחים כשבועיים לפני (סביב 1.11) ונגמרים מהר, בעיקר בשקיעה. בקופה ביום עצמו לרוב אין.',
    book: {
      label: 'האתר הרשמי של Shibuya Sky',
      url: 'https://www.shibuya-scramble-square.com/sky/ticket/',
    },
  },
  {
    eventId: 'd18-02',
    level: 'recommended',
    date: '2026-11-18',
    title: 'Airport Limousine · Shin-Urayasu → נריטה',
    why: 'מספר המושבים מוגבל ואם מלא לא עולים. כדאי לשריין אונליין או בדלפק המלון ביום ההגעה.',
    book: {
      label: 'הזמנה ב־Airport Limousine',
      url: LIMOUSINE_SITE,
    },
  },
];

/** The booking a stop still needs, or nothing once it is confirmed (in the plan or live). */
export const unbookedReservationFor = (event: TripEvent) =>
  isConfirmed(event) ? undefined : reservationNeeds.find((need) => need.eventId === event.id);

/** Every booking still needed now; a stop removed through the live changes drops out too. */
export const unbookedReservations = () =>
  reservationNeeds.filter((need) => {
    const event = getEvent(need.eventId);
    return event !== undefined && unbookedReservationFor(event) !== undefined;
  });
