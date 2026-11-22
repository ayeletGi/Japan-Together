import { describe, expect, it } from 'vitest';
import { weatherPlaces } from '../src/data/weather';
import { forecastSiteUrl } from '../src/lib/forecastSite';

const osaka = weatherPlaces['2026-11-08'];
const dayParam = (date: string, today: string) =>
  new URL(forecastSiteUrl(osaka, date, today, 'he')).searchParams.get('day');

describe('forecastSiteUrl', () => {
  it("opens the city's AccuWeather page in the app's language", () => {
    expect(forecastSiteUrl(osaka, '2026-11-08', '2026-11-08', 'en')).toBe(
      'https://www.accuweather.com/en/jp/osaka-shi/225007/daily-weather-forecast/225007?day=1',
    );
  });

  it('counts the day from today in Japan, today being day 1', () => {
    expect(dayParam('2026-11-08', '2026-10-25')).toBe('15');
    expect(dayParam('2026-11-08', '2026-11-07')).toBe('2');
  });

  it("a day already gone opens the city's month page", () => {
    expect(forecastSiteUrl(osaka, '2026-11-08', '2026-11-10', 'he')).toBe(
      'https://www.accuweather.com/he/jp/osaka-shi/225007/november-weather/225007?year=2026',
    );
  });
});
