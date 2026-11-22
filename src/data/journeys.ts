import type { Journey } from './types';

/** Flights, booked trains and the airport bus, restructured from the confirmed source notes. */
const journeys: Journey[] = [
  {
    eventId: 'd2-01',
    number: 'LY91',
    depart: { date: '2026-11-02', clock: '19:00', zone: 'Asia/Jerusalem', place: 'נתב״ג T3' },
    arrive: { date: '2026-11-03', clock: '13:25', zone: 'Asia/Tokyo', place: 'נריטה T1' },
    seats: 'Economy, Zone 7 · מושבים 28K (חלון), 28H (מעבר)',
  },
  {
    eventId: 'd5-03',
    number: 'NOZOMI 53',
    depart: { date: '2026-11-05', clock: '17:19', zone: 'Asia/Tokyo', place: 'Shinagawa' },
    arrive: { date: '2026-11-05', clock: '19:53', zone: 'Asia/Tokyo', place: 'Shin-Kobe' },
    seats: 'קרון 14 · מושבים 10D, 10E',
    seating: { car: 14, pair: '10D/10E' },
  },
  {
    eventId: 'd11-04',
    // Moved on 7.11 from the evening NOZOMI 46 so the ride is in daylight, then to NOZOMI 406,
    // which starts at Shin-Osaka, to get seats on the D/E (north, Mt Fuji) side.
    number: 'NOZOMI 406',
    depart: { date: '2026-11-11', clock: '13:39', zone: 'Asia/Tokyo', place: 'Shin-Osaka' },
    arrive: { date: '2026-11-11', clock: '15:58', zone: 'Asia/Tokyo', place: 'Shinagawa' },
    seats: 'קרון 3 · מושבים 14E (חלון, צד פוג׳י), 14D (מעבר)',
    seating: { car: 3, pair: '14D/14E' },
    platformBy: '13:20',
  },
  {
    // Arrival is the bus company's estimate; traffic can change it.
    eventId: 'd18-02',
    number: 'Airport Limousine',
    depart: { date: '2026-11-18', clock: '11:03', zone: 'Asia/Tokyo', place: 'Shin-Urayasu' },
    arrive: { date: '2026-11-18', clock: '12:05', zone: 'Asia/Tokyo', place: 'נריטה T1 (משוער)' },
  },
  {
    eventId: 'd18-03',
    number: 'LY92',
    depart: { date: '2026-11-18', clock: '15:45', zone: 'Asia/Tokyo', place: 'נריטה T1' },
    arrive: { date: '2026-11-18', clock: '22:05', zone: 'Asia/Jerusalem', place: 'נתב״ג T3' },
  },
];

export function journeyFor(eventId: string): Journey | undefined {
  return journeys.find((journey) => journey.eventId === eventId);
}

/** The flights there and back. */
export const outbound = journeyFor('d2-01')!;
export const homebound = journeyFor('d18-03')!;

export type BookedTrain = Journey & Required<Pick<Journey, 'seating'>>;

function bookedTrain(eventId: string): BookedTrain {
  const journey = journeyFor(eventId);
  if (!journey?.seating) throw new Error(`No booked train for ${eventId}`);
  return { ...journey, seating: journey.seating };
}

/** The booked Shinkansen. Their tickets, and the text that quotes them, are built from these. */
export const trainToKobe = bookedTrain('d5-03');
export const trainToTokyo = bookedTrain('d11-04');
