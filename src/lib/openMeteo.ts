import { JAPAN_TZ } from './time';

/**
 * Open-Meteo's daily weather for one day and place, shared by the app (the forecast badge) and the
 * Worker (which saves each finished day's final weather to the live data).
 */
export interface DailyForecast {
  date: string;
  max: number;
  min: number;
  rainChance: number | null;
  code: number;
  fetchedAt: string;
}

export function forecastUrl(place: { lat: number; lon: number }, date: string): string {
  const params = new URLSearchParams({
    latitude: String(place.lat),
    longitude: String(place.lon),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: JAPAN_TZ,
    start_date: date,
    end_date: date,
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

export interface OpenMeteoDaily {
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max?: (number | null)[];
  };
}

export function parseForecast(json: OpenMeteoDaily, fetchedAt: string): DailyForecast | null {
  const daily = json.daily;
  if (!daily?.time?.length || daily.temperature_2m_max[0] == null) return null;
  return {
    date: daily.time[0],
    max: Math.round(daily.temperature_2m_max[0]),
    min: Math.round(daily.temperature_2m_min[0]),
    rainChance: daily.precipitation_probability_max?.[0] ?? null,
    code: daily.weather_code[0],
    fetchedAt,
  };
}
