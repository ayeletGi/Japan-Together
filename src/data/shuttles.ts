import type { SourceCheck } from './types';

/** A run that serves one park only (red or blue in the hotel's timetable); other runs serve both parks. */
export type ShuttlePark = 'land' | 'sea';

export interface ShuttleRun {
  minute: number;
  only?: ShuttlePark;
}

/** One hour of the timetable: minutes past the hour for each direction. */
export interface ShuttleHour {
  hour: number;
  fromHotel: ShuttleRun[];
  fromLand: number[];
  fromSea: number[];
}

/** The last bus back from each park, by the park's closing time. */
export interface LastShuttle {
  close: string;
  land: string;
  sea: string;
}

export interface ShuttleTimetable {
  /** When we copied it from the hotel's site; the hotel changes it from time to time. */
  check: SourceCheck;
  hours: ShuttleHour[];
  lastBus: LastShuttle[];
}

const EVERY_10 = [0, 10, 20, 30, 40, 50];
const BACK_EVERY_10 = [5, 15, 25, 35, 45, 55];
const both = (minutes: number[]): ShuttleRun[] => minutes.map((minute) => ({ minute }));
const land = (minute: number): ShuttleRun => ({ minute, only: 'land' });
const sea = (minute: number): ShuttleRun => ({ minute, only: 'sea' });
const middayHour = (hour: number): ShuttleHour => ({
  hour,
  fromHotel: both([0, 30]),
  fromLand: [15, 45],
  fromSea: [25, 55],
});

/** The hotel's own page for its shuttle timetable; the departures plan links to it too. */
export const orientalShuttleLink = 'https://www.oriental-hotel.co.jp/access/timeshuttle/';

/** Oriental Hotel Tokyo Bay ↔ Tokyo Disney Resort, copied from the hotel's published timetable. */
const orientalShuttle: ShuttleTimetable = {
  check: {
    date: '2026-10-31',
    link: orientalShuttleLink,
    official: true,
  },
  hours: [
    {
      hour: 7,
      fromHotel: both(EVERY_10),
      fromLand: [15, 25, 35, 45, 55],
      fromSea: [25, 35, 45, 55],
    },
    { hour: 8, fromHotel: both(EVERY_10), fromLand: BACK_EVERY_10, fromSea: BACK_EVERY_10 },
    { hour: 9, fromHotel: both(EVERY_10), fromLand: BACK_EVERY_10, fromSea: BACK_EVERY_10 },
    { hour: 10, fromHotel: both([0, 20, 40]), fromLand: [5, 15, 35, 55], fromSea: [5, 15, 25, 45] },
    { hour: 11, fromHotel: both([0, 30]), fromLand: [15, 45], fromSea: [5, 25, 55] },
    ...[12, 13, 14, 15, 16].map(middayHour),
    {
      hour: 17,
      fromHotel: both(EVERY_10),
      fromLand: [25, 35, 45, 55],
      fromSea: [15, 25, 35, 45, 55],
    },
    { hour: 18, fromHotel: both(EVERY_10), fromLand: BACK_EVERY_10, fromSea: BACK_EVERY_10 },
    { hour: 19, fromHotel: both(EVERY_10), fromLand: BACK_EVERY_10, fromSea: BACK_EVERY_10 },
    {
      hour: 20,
      fromHotel: [...both([0, 10, 20, 30]), land(40), sea(45)],
      fromLand: BACK_EVERY_10,
      fromSea: [5, 15, 25, 35, 45],
    },
    {
      hour: 21,
      fromHotel: [land(0), sea(5), land(20), sea(20), land(40), sea(40)],
      fromLand: [5, 25, 45],
      fromSea: [5, 25, 45],
    },
    {
      hour: 22,
      fromHotel: [land(0), sea(0), land(20), sea(20)],
      fromLand: [5, 25, 45],
      fromSea: [5, 25, 45],
    },
    { hour: 23, fromHotel: [], fromLand: [5], fromSea: [5] },
  ],
  lastBus: [
    { close: '19:00', land: '20:45', sea: '20:45' },
    { close: '20:00', land: '21:45', sea: '21:45' },
    { close: '21:00', land: '22:45', sea: '22:45' },
    { close: '22:00', land: '23:05', sea: '23:05' },
  ],
};

/** The plan's shuttle stops between the hotel and the parks. */
const shuttleEvents: Record<string, ShuttleTimetable> = {
  'shuttle-to-disney-16': orientalShuttle,
  'shuttle-back-16': orientalShuttle,
  'shuttle-to-disney-17': orientalShuttle,
  'shuttle-back-17': orientalShuttle,
};

export function shuttleFor(eventId: string): ShuttleTimetable | undefined {
  return shuttleEvents[eventId];
}
