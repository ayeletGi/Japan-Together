import type { Tone } from '../components/tone';

/** Where the trip is on a given day; `flight` covers the two travel days. */
export type CityId = 'tokyo' | 'kobe' | 'osaka' | 'kyoto' | 'disney' | 'flight';

/** One colour family per city, for the schedule ribbons and the hotel dots. */
export const cityTone: Record<CityId, Tone> = {
  tokyo: 'pink',
  kobe: 'mint',
  osaka: 'lav',
  kyoto: 'sun',
  disney: 'sky',
  flight: 'gray',
};

/** i18n keys for the city names, on the calendar ribbons and the route; flights have their own. */
export const cityNameKey = {
  tokyo: 'places.tokyo',
  kobe: 'places.kobe',
  osaka: 'places.osaka',
  kyoto: 'places.kyoto',
  disney: 'places.disney',
  flight: 'places.flight',
} as const satisfies Record<CityId, string>;
