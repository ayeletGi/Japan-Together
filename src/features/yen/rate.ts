import { useCallback, useEffect, useState } from 'react';
import { JPY_RATE, type Currency } from '../../data/budget';
import { isAbortError } from '../../lib/net';
import { loadJson, saveJson } from '../../lib/storage';
import { addDays, japanToday } from '../../lib/time';

/** A yen → shekel rate and where it came from, so the screen can say how fresh it is. */
export interface YenRate {
  ilsPerJpy: number;
  /** The day the rate is for (YYYY-MM-DD). */
  date: string;
  source: 'live' | 'saved' | 'builtin';
}

export type RateStatus = 'loading' | 'idle' | 'offline';

const CACHE_KEY = 'yenRate';
/** European Central Bank reference rates, today's and any past day's. */
const FRANKFURTER = 'https://api.frankfurter.dev/v1';
/** A saved rate younger than this is used without asking again. */
const FRESH_MS = 6 * 60 * 60 * 1000;

const builtin: YenRate = {
  ilsPerJpy: JPY_RATE.ilsPerJpy,
  date: JPY_RATE.checkedOn,
  source: 'builtin',
};

/** Rejects anything that can't be a yen → shekel rate, so a bad response never reaches the screen. */
const plausible = (rate: unknown): rate is number =>
  typeof rate === 'number' && rate > 0.005 && rate < 0.1;

/** A day's shekel rate and its date from a Frankfurter answer, when `check` finds it plausible. */
function readFrankfurter(
  json: unknown,
  check: (rate: unknown) => rate is number,
): { rate: number; date: string } | null {
  const data = json as { date?: string; rates?: { ILS?: number } };
  const rate = data?.rates?.ILS;
  return check(rate) && typeof data.date === 'string' ? { rate, date: data.date } : null;
}

/** Frankfurter (European Central Bank reference rates). */
export function parseFrankfurter(json: unknown): Omit<YenRate, 'source'> | null {
  const read = readFrankfurter(json, plausible);
  return read && { ilsPerJpy: read.rate, date: read.date };
}

/** ExchangeRate-API's open endpoint, used when Frankfurter doesn't answer. */
export function parseErApi(json: unknown): Omit<YenRate, 'source'> | null {
  const data = json as {
    result?: string;
    time_last_update_unix?: number;
    rates?: { ILS?: number };
  };
  const rate = data?.rates?.ILS;
  if (data?.result !== 'success' || !plausible(rate) || !data.time_last_update_unix) return null;
  return {
    ilsPerJpy: rate,
    date: new Date(data.time_last_update_unix * 1000).toISOString().slice(0, 10),
  };
}

const sources = [
  { url: `${FRANKFURTER}/latest?base=JPY&symbols=ILS`, parse: parseFrankfurter },
  { url: 'https://open.er-api.com/v6/latest/JPY', parse: parseErApi },
];

async function fetchLiveRate(signal: AbortSignal): Promise<YenRate> {
  for (const { url, parse } of sources) {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) continue;
      const rate = parse(await response.json());
      if (rate) return { ...rate, source: 'live' };
    } catch (error) {
      if (isAbortError(error)) throw error;
    }
  }
  throw new Error('no rate');
}

function readSaved(): (YenRate & { fetchedAt: number }) | null {
  const saved = loadJson<YenRate & { fetchedAt: number }>(CACHE_KEY);
  return saved && plausible(saved.ilsPerJpy) ? { ...saved, source: 'saved' } : null;
}

/** Without storage the next visit just asks again. */
const save = (rate: YenRate) => saveJson(CACHE_KEY, { ...rate, fetchedAt: Date.now() });

/**
 * The current rate: live when online, otherwise the last one this phone fetched, otherwise the
 * rate built into the app. Never blocks the converter; it works from the first render.
 */
export function useYenRate() {
  const [rate, setRate] = useState<YenRate>(() => readSaved() ?? builtin);
  const [status, setStatus] = useState<RateStatus>('loading');
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    const saved = readSaved();
    if (reloads === 0 && saved && Date.now() - saved.fetchedAt < FRESH_MS) {
      setStatus('idle');
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    fetchLiveRate(controller.signal)
      .then((live) => {
        save(live);
        setRate(live);
        setStatus('idle');
      })
      .catch((error: unknown) => {
        if (!isAbortError(error)) setStatus('offline');
      });
    return () => controller.abort();
  }, [reloads]);

  const refresh = useCallback(() => setReloads((count) => count + 1), []);
  return { rate, status, refresh };
}

/** The currencies a past day's rate is fetched for: where it is kept, and what a real one can be. */
const DAY_RATES = {
  JPY: { key: 'yenRate', plausible },
  USD: {
    key: 'usdRate',
    plausible: (rate: unknown): rate is number => typeof rate === 'number' && rate > 1 && rate < 10,
  },
} as const;
export type DayRateCurrency = keyof typeof DAY_RATES;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A past day's shekel rate for yen or dollars (for a weekend, the Friday before). It never
 * changes, so it is kept for good, unless the answer is for an earlier day while that day may still
 * be published: yesterday's ECB rate comes out around midnight Japan time, and the day before's
 * would otherwise stick.
 */
export async function fetchRateOn(
  date: string,
  signal?: AbortSignal,
  from: DayRateCurrency = 'JPY',
): Promise<number | null> {
  const { key, plausible: check } = DAY_RATES[from];
  const saved = loadJson<number>(`${key}.${date}`);
  if (check(saved)) return saved;
  const response = await fetch(`${FRANKFURTER}/${date}?base=${from}&symbols=ILS`, { signal });
  const read = response.ok ? readFrankfurter(await response.json(), check) : null;
  if (read && (read.date === date || addDays(date, 1) < japanToday())) {
    saveJson(`${key}.${date}`, read.rate);
  }
  return read?.rate ?? null;
}

/** That day's rate once fetched, or null while it isn't (or offline, or not `wanted`). */
function useDayRate(date: string, from: DayRateCurrency, wanted: boolean): number | null {
  const [fetched, setFetched] = useState<{ date: string; from: string; rate: number } | null>(null);
  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    fetchRateOn(date, controller.signal, from)
      .then((rate) => rate && setFetched({ date, from, rate }))
      .catch(() => {}); // Offline: the caller falls back.
    return () => controller.abort();
  }, [date, from, wanted]);
  return wanted && fetched?.date === date && fetched.from === from ? fetched.rate : null;
}

/**
 * The rate for a cost or settle-up dated `date`: that day's rate for a past day, so a receipt
 * entered later is converted at the rate of the day it was paid. Today, or when the day's rate
 * can't be fetched (offline), the current rate.
 */
export function useRateOn(date: string): number {
  const { rate } = useYenRate();
  const past = DATE.test(date) && date < japanToday();
  return useDayRate(date, 'JPY', past) ?? rate.ilsPerJpy;
}

/** A day whose dollar rate can be asked for: today (the latest published one) or before. */
const usdDay = (date: string) => DATE.test(date) && date <= japanToday();

/**
 * The dollar → shekel rate of the day a purchase was paid, or null until it is fetched (or while
 * not `wanted`). There is no built-in dollar rate to fall back on, so offline it stays null.
 */
export const useUsdRateOn = (date: string, wanted: boolean): number | null =>
  useDayRate(date, 'USD', wanted && usdDay(date));

/** How long a save waits for a dollar rate that hasn't come yet. */
const SAVE_WAIT_MS = 5 * 1000;

/**
 * The dollar rate to save a price with: none unless it is in dollars; the one already fetched;
 * else one more short try, so a save made before the first answer came (or right after a new date
 * or currency) still gets it. Null offline.
 */
export async function usdRateToSave(
  { currency, date }: { currency: Currency; date: string },
  fetched: number | null,
): Promise<number | null> {
  if (currency !== 'USD') return null;
  if (fetched || !usdDay(date)) return fetched;
  return fetchRateOn(date, AbortSignal.timeout(SAVE_WAIT_MS), 'USD').catch(() => null);
}

/** Typed text → number; accepts thousands separators and a comma as the decimal mark. */
export function parseAmount(text: string): number | null {
  let clean = text.replace(/[\s'’]/g, '');
  // "12,5" is a decimal comma; "1,000" is a thousands separator.
  clean =
    /,\d{1,2}$/.test(clean) && !clean.includes('.')
      ? clean.replace(',', '.')
      : clean.replace(/,/g, '');
  if (clean === '') return null;
  const value = Number(clean);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
