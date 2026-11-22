import { useEffect, useState } from 'react';
import { useLiveChanges, type DayWeather } from '../../data/live';
import type { WeatherPlace } from '../../data/weather';
import { isAbortError } from '../../lib/net';
import {
  forecastUrl,
  parseForecast,
  type DailyForecast,
  type OpenMeteoDaily,
} from '../../lib/openMeteo';
import { loadJson, saveJson } from '../../lib/storage';
import { daysBetween, japanToday } from '../../lib/time';

/**
 * Open-Meteo daily forecast. Short-range forecasts only reach ~16 days ahead, so dates further out
 * never show numbers; the UI explains that instead of inventing a forecast. Once a day has ended,
 * the Worker saves its final weather to the live data, and that shows without asking again.
 */
const FORECAST_DAYS = 16;
const CACHE_MS = 3 * 60 * 60 * 1000;
const CACHE_PREFIX = 'forecast.';

export type ForecastState =
  | { status: 'too-early'; daysUntilWindow: number }
  | { status: 'loading' }
  | { status: 'ready'; forecast: DailyForecast }
  | { status: 'unavailable' };

/** Whether a forecast can exist for `date` today, without fetching. */
export function forecastWindow(date: string, today: string) {
  const ahead = daysBetween(today, date);
  if (ahead >= FORECAST_DAYS)
    return { status: 'too-early' as const, daysUntilWindow: ahead - FORECAST_DAYS + 1 };
  return { status: 'open' as const };
}

/** A finished day's saved weather as a forecast, when it was read for this day's place. */
export function finalForecast(
  date: string,
  place: WeatherPlace,
  saved: DayWeather | undefined,
): DailyForecast | null {
  if (!saved || saved.place !== place.name) return null;
  const { max, min, rainChance, code, at } = saved;
  return { date, max, min, rainChance, code, fetchedAt: new Date(at).toISOString() };
}

/**
 * A forecast fetched after its day ended in Japan is that day's final weather and never expires;
 * anything fetched earlier is kept for a few hours.
 */
export function isFresh(forecast: DailyForecast, now: Date = new Date()): boolean {
  const fetched = new Date(forecast.fetchedAt);
  if (japanToday(fetched) > forecast.date) return true;
  return now.getTime() - fetched.getTime() < CACHE_MS;
}

/** What to show for a day before its fetch answers: the saved copy, even an old one. */
function savedState(key: string): ForecastState {
  const stored = loadJson<DailyForecast>(key);
  return stored ? { status: 'ready', forecast: stored } : { status: 'loading' };
}

/**
 * Loads the forecast for one day and place; `refresh()` skips the cache for that day only. A saved
 * copy shows at once, on the first render, while a newer one loads behind it.
 */
export function useForecast(place: WeatherPlace | undefined, date: string) {
  const range = forecastWindow(date, japanToday());
  const key = place ? `${CACHE_PREFIX}${place.name}.${date}` : '';
  // The answer belongs to one day, so another day never shows it while its own loads.
  const [answer, setAnswer] = useState<{ key: string; state: ForecastState }>({
    key: '',
    state: { status: 'loading' },
  });
  const saved = useLiveChanges().weather[date];
  const final = place ? finalForecast(date, place, saved) : null;
  const open = place && range.status === 'open' && !final;
  // Refreshes count per day, so opening another day afterwards still uses its cache.
  const [reload, setReload] = useState({ key: '', count: 0 });
  const reloads = reload.key === key ? reload.count : 0;

  useEffect(() => {
    if (!open || !place) return;
    const stored = loadJson<DailyForecast>(key);
    if (reloads === 0 && stored && isFresh(stored)) return;
    const controller = new AbortController();
    fetch(forecastUrl(place, date), { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((json: OpenMeteoDaily) => {
        const forecast = parseForecast(json, new Date().toISOString());
        if (!forecast) throw new Error('empty');
        saveJson(key, forecast); // Without storage: one more request later.
        setAnswer({ key, state: { status: 'ready', forecast } });
      })
      .catch((error: unknown) => {
        // Offline, an older copy beats nothing (e.g. a past day last loaded on the day itself).
        if (!isAbortError(error))
          setAnswer({
            key,
            state: stored ? { status: 'ready', forecast: stored } : { status: 'unavailable' },
          });
      });
    return () => controller.abort();
  }, [open, place, date, key, reloads]);

  const refresh = () =>
    setReload((current) => ({ key, count: current.key === key ? current.count + 1 : 1 }));

  if (!place) return { state: { status: 'unavailable' } as ForecastState, refresh };
  if (range.status === 'too-early') return { state: range as ForecastState, refresh };
  if (final) return { state: { status: 'ready', forecast: final } as ForecastState, refresh };
  return { state: answer.key === key ? answer.state : savedState(key), refresh };
}

/** WMO weather code → a small description key. */
export function weatherKind(code: number): 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm' {
  if (code <= 1) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code <= 48) return 'fog';
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'rain';
}
