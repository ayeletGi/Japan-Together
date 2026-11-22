// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JPY_RATE } from '../src/data/budget';
import { fetchRateOn, usdRateToSave, useRateOn, useUsdRateOn } from '../src/features/yen/rate';

const answer = (rate: number, date: string) =>
  Promise.resolve(new Response(JSON.stringify({ date, rates: { ILS: rate } })));

describe('the rate of the day a cost was paid', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    localStorage.clear();
  });

  it('asks for that day’s rate once and keeps it', async () => {
    const fetch = vi.fn(() => answer(0.020205, '2026-11-06'));
    vi.stubGlobal('fetch', fetch);
    expect(await fetchRateOn('2026-11-06')).toBe(0.020205);
    expect(await fetchRateOn('2026-11-06')).toBe(0.020205);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]).toEqual([
      'https://api.frankfurter.dev/v1/2026-11-06?base=JPY&symbols=ILS',
      { signal: undefined },
    ]);
  });

  it('does not keep a nonsense answer', async () => {
    vi.stubGlobal('fetch', () => answer(20, '2026-11-06'));
    expect(await fetchRateOn('2026-11-06')).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('does not keep an earlier day’s rate for yesterday, whose own may not be out yet', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-11-15T15:30:00Z'), toFake: ['Date'] }); // 00:30 in Japan
    const fetch = vi.fn(() => answer(0.0201, '2026-11-13'));
    vi.stubGlobal('fetch', fetch);
    expect(await fetchRateOn('2026-11-15')).toBe(0.0201);
    expect(localStorage.length).toBe(0);
    // Two days back, an earlier day's answer is final (a weekend or holiday): kept.
    expect(await fetchRateOn('2026-11-14')).toBe(0.0201);
    expect(localStorage.length).toBe(1);
  });

  it('converts a past day at its own rate, and today or offline at the current one', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-11-15T03:00:00Z'), toFake: ['Date'] });
    vi.stubGlobal('fetch', (url: string) =>
      url.includes('/2026-11-06') ? answer(0.020205, '2026-11-06') : Promise.reject(new Error()),
    );
    const past = renderHook(() => useRateOn('2026-11-06'));
    await waitFor(() => expect(past.result.current).toBe(0.020205));
    // The current rate here is the built-in one: the live one can't be fetched.
    expect(renderHook(() => useRateOn('2026-11-15')).result.current).toBe(JPY_RATE.ilsPerJpy);
    const offline = renderHook(() => useRateOn('2026-11-07'));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(offline.result.current).toBe(JPY_RATE.ilsPerJpy);
  });

  it('fetches a day’s dollar rate apart from the yen one, and keeps only a real one', async () => {
    const fetch = vi.fn((url: string) =>
      url.includes('base=USD') ? answer(3.199, '2026-11-06') : answer(0.020205, '2026-11-06'),
    );
    vi.stubGlobal('fetch', fetch);
    expect(await fetchRateOn('2026-11-06', undefined, 'USD')).toBe(3.199);
    expect(await fetchRateOn('2026-11-06')).toBe(0.020205);
    expect(await fetchRateOn('2026-11-06', undefined, 'USD')).toBe(3.199);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).toBe(
      'https://api.frankfurter.dev/v1/2026-11-06?base=USD&symbols=ILS',
    );
    localStorage.clear();
    // A yen-sized answer is not a dollar rate.
    vi.stubGlobal('fetch', () => answer(0.02, '2026-11-06'));
    expect(await fetchRateOn('2026-11-06', undefined, 'USD')).toBeNull();
  });

  it('has no dollar rate offline or for a day still ahead, since none is built in', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-11-15T03:00:00Z'), toFake: ['Date'] });
    const fetch = vi.fn(() => answer(3.2, '2026-11-14'));
    vi.stubGlobal('fetch', fetch);
    const today = renderHook(() => useUsdRateOn('2026-11-15', true));
    await waitFor(() => expect(today.result.current).toBe(3.2));
    expect(renderHook(() => useUsdRateOn('2026-11-20', true)).result.current).toBeNull();
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const offline = renderHook(() => useUsdRateOn('2026-11-07', true));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(offline.result.current).toBeNull();
  });

  it('asks for no dollar rate while the price is in another currency', async () => {
    const fetch = vi.fn(() => answer(3.2, '2026-11-06'));
    vi.stubGlobal('fetch', fetch);
    const yen = renderHook(() => useUsdRateOn('2026-11-06', false));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(yen.result.current).toBeNull();
    expect(await usdRateToSave({ currency: 'JPY', date: '2026-11-06' }, null)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tries once more for the dollar rate at save time, when it hasn’t come yet', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-11-15T03:00:00Z'), toFake: ['Date'] });
    const fetch = vi.fn(() => answer(3.2, '2026-11-06'));
    vi.stubGlobal('fetch', fetch);
    const dollars = { currency: 'USD' as const, date: '2026-11-06' };
    expect(await usdRateToSave(dollars, 3.1)).toBe(3.1);
    expect(fetch).not.toHaveBeenCalled();
    expect(await usdRateToSave(dollars, null)).toBe(3.2);
    // A day still ahead has no rate, and offline there is none to get.
    expect(await usdRateToSave({ ...dollars, date: '2026-11-20' }, null)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
    localStorage.clear();
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    expect(await usdRateToSave(dollars, null)).toBeNull();
  });
});
