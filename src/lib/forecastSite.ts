import type { WeatherPlace } from '../data/weather';
import type { Language } from '../i18n';
import { daysBetween } from './time';

/** AccuWeather's month-page slug, e.g. 'november' for any November date. */
const monthName = (date: string) =>
  new Date(`${date}T00:00:00Z`)
    .toLocaleString('en', { month: 'long', timeZone: 'UTC' })
    .toLowerCase();

/**
 * AccuWeather's forecast page for one day in a city, in the app's language. Its `day` counts from
 * 1 = today in Japan; past the window it shows the furthest day it has, so a far date still lands.
 * A day already gone opens the city's month page, which lists what each day was.
 */
export function forecastSiteUrl(
  { accuWeather: { slug, key } }: WeatherPlace,
  date: string,
  today: string,
  lang: Language,
): string {
  const ahead = daysBetween(today, date);
  if (ahead < 0) {
    const year = date.slice(0, 4);
    return `https://www.accuweather.com/${lang}/jp/${slug}/${key}/${monthName(date)}-weather/${key}?year=${year}`;
  }
  return `https://www.accuweather.com/${lang}/jp/${slug}/${key}/daily-weather-forecast/${key}?day=${ahead + 1}`;
}
