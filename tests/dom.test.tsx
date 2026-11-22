// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveJson } from '../src/lib/storage';
import i18n from '../src/i18n';

const DAY = '2026-11-04';
const savedEdits = () => JSON.parse(localStorage.getItem('japan-together.planEdits') ?? '{}');

/** A fresh copy of the app's modules, as after reopening the page (nothing kept in memory). */
async function reopen() {
  vi.resetModules();
  const { DayPlan } = await import('../src/features/itinerary/DayPlan');
  const { useLocalState } = await import('../src/hooks/useLocalState');
  await import('../src/i18n');
  return { DayPlan, useLocalState };
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useLocalState', () => {
  it('shares one value between screens and saves it for the next visit', async () => {
    const { useLocalState } = await reopen();
    const NONE: string[] = [];
    const a = renderHook(() => useLocalState('example', NONE));
    const b = renderHook(() => useLocalState('example', NONE));
    act(() => a.result.current[1]([DAY]));
    expect(b.result.current[0]).toEqual([DAY]);
    expect(a.result.current[2].saved).toBe(true);
    expect(localStorage.getItem('japan-together.example')).toBe(`["${DAY}"]`);

    const next = await reopen();
    const c = renderHook(() => next.useLocalState('example', NONE));
    expect(c.result.current[0]).toEqual([DAY]);
  });

  it('keeps working for the visit when storage is blocked, and says it was not saved', async () => {
    const { useLocalState } = await reopen();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useLocalState('theme', null as string | null));
    act(() => result.current[1]('dark'));
    expect(result.current[0]).toBe('dark');
    expect(result.current[2].saved).toBe(false);
    vi.restoreAllMocks();
  });
});

describe('useContentProps', () => {
  it('keeps Hebrew trip content right to left even when it starts with an English name', async () => {
    const { useContentProps } = await import('../src/i18n');
    await act(() => i18n.changeLanguage('he'));
    expect(renderHook(() => useContentProps()).result.current).toEqual({ dir: 'rtl' });
    await act(() => i18n.changeLanguage('en'));
    expect(renderHook(() => useContentProps()).result.current).toEqual({ lang: 'he', dir: 'rtl' });
    await act(() => i18n.changeLanguage('he'));
  });

  it('gives the departures page its Hebrew titles and links in their own direction', async () => {
    const { DeparturesPage } = await import('../src/features/departures/DeparturesPage');
    const { container } = render(<DeparturesPage />);
    expect(screen.getByText('MOMO · קימונו בגיון').getAttribute('dir')).toBe('rtl');
    const unset = [...container.querySelectorAll('h2 bdi, .departure-sources bdi')].filter(
      (bdi) => !bdi.hasAttribute('dir'),
    );
    expect(unset).toEqual([]);
  });
});

describe('editing a day', () => {
  it('offers to clear the old this-phone-only edits, and only when there are some', async () => {
    let { DayPlan } = await reopen();
    render(<DayPlan date={DAY} clock={{ kind: 'future' }} reached={0} />);
    expect(screen.queryByRole('button', { name: i18n.t('edit.reset') })).toBeNull();

    // From before editing went live: UZU (12:30) moved on this phone only.
    cleanup();
    localStorage.setItem(
      'japan-together.planEdits',
      JSON.stringify({
        [DAY]: { moved: { 'd4-02': '12:45' }, replaced: {}, removed: [], added: [] },
      }),
    );
    ({ DayPlan } = await reopen());
    render(<DayPlan date={DAY} clock={{ kind: 'future' }} reached={0} />);
    expect(screen.getAllByText('12:45').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: i18n.t('edit.reset') }));
    expect(savedEdits()[DAY]).toBeUndefined();
    expect(screen.queryByText('12:45')).toBeNull();
  });
});

describe('the stamps on the plan', () => {
  const collect = new RegExp(`^${i18n.t('rally.collect', { title: '' }).trim()}`);

  it('inks the stamps of the stops the cat has reached, and only those', async () => {
    const { DayPlan } = await reopen();
    const { container } = render(<DayPlan date={DAY} clock={{ kind: 'future' }} reached={2} />);
    const collected = i18n.t('rally.stamped', { title: '' }).replace(/^:\s*/, '');
    expect(screen.getAllByRole('img', { name: new RegExp(collected) })).toHaveLength(2);
    // Each inked stamp keeps its stop's icon and gets the green ✓ on its corner.
    const ticks = container.querySelectorAll('.done-tick');
    expect(ticks).toHaveLength(2);
    for (const tick of ticks) {
      expect(tick.parentElement?.classList.contains('is-done')).toBe(true);
      expect(tick.parentElement?.querySelector(':scope > svg')).not.toBeNull();
    }
    // During the trip the cat follows the clock, so the stamps aren't buttons.
    expect(screen.queryAllByRole('button', { name: collect })).toHaveLength(0);
  });

  it('marks every stop of an earlier day as done', async () => {
    const { DayPlan } = await reopen();
    const { container } = render(<DayPlan date={DAY} clock={{ kind: 'past' }} reached={0} />);
    const rows = container.querySelectorAll('.plan-row');
    expect(container.querySelectorAll('.plan-row.is-past')).toHaveLength(rows.length);
    expect(screen.getAllByText(i18n.t('plan.done'))).toHaveLength(rows.length);
  });

  it('closes the editing of a finished day until "Edit" opens it', async () => {
    const { DayPlan } = await reopen();
    const { container } = render(<DayPlan date={DAY} clock={{ kind: 'past' }} reached={0} />);
    const pencils = () => container.querySelectorAll('.plan-edit');
    const add = () => screen.queryByRole('button', { name: i18n.t('edit.add') });
    expect(screen.getByText(i18n.t('plan.overLocked'))).toBeTruthy();
    expect(pencils()).toHaveLength(0);
    expect(add()).toBeNull();

    const toggle = screen.getByRole('button', { name: i18n.t('edit.start') });
    // Its label already says the state, so it is not also a pressed/unpressed toggle.
    expect(toggle.hasAttribute('aria-pressed')).toBe(false);
    fireEvent.click(toggle);
    expect(pencils().length).toBeGreaterThan(0);
    expect(add()).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('edit.done') }));
    expect(pencils()).toHaveLength(0);
    expect(add()).toBeNull();
  });

  it('leaves a day that is not over open for editing', async () => {
    const { DayPlan } = await reopen();
    const { container } = render(<DayPlan date={DAY} clock={{ kind: 'future' }} reached={0} />);
    expect(screen.queryByRole('button', { name: i18n.t('edit.start') })).toBeNull();
    expect(container.querySelectorAll('.plan-edit').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: i18n.t('edit.add') })).toBeTruthy();
  });

  it('before the trip, a stamp is a button that collects it', async () => {
    const { DayPlan } = await reopen();
    const onStamp = vi.fn();
    render(<DayPlan date={DAY} clock={{ kind: 'future' }} reached={0} onStamp={onStamp} />);
    const stamps = screen.getAllByRole('button', { name: collect });
    fireEvent.click(stamps[1]);
    expect(onStamp).toHaveBeenCalledWith(1);
  });
});

describe('the next-up line', () => {
  async function load() {
    vi.resetModules();
    await import('../src/i18n');
    const { NextUpLine } = await import('../src/features/itinerary/NextUpLine');
    const { SheetContext } = await import('../src/app/sheetContext');
    const { baseStops } = await import('../src/features/itinerary/stops');
    const { getDay } = await import('../src/data/trip');
    return { NextUpLine, SheetContext, stops: baseStops(getDay(DAY)!) };
  }

  it('names the next stop when there is no leave time, and opens it on tap', async () => {
    const { NextUpLine, SheetContext, stops } = await load();
    const open = vi.fn();
    render(
      <SheetContext.Provider value={{ current: null, open, close: () => {} }}>
        <NextUpLine date={DAY} next={{ kind: 'next', stop: stops[1] }} />
      </SheetContext.Provider>,
    );
    const line = screen.getByRole('button');
    expect(line.textContent).toContain(i18n.t('nextUp.next') + stops[1].name);
    // A Hebrew stop name starting with an English word stays right to left.
    expect(screen.getByText(stops[1].name).getAttribute('dir')).toBe('rtl');
    fireEvent.click(line);
    expect(open).toHaveBeenCalledWith({ kind: 'stop', date: DAY, stopId: stops[1].id });
  });

  it('counts down to leaving for the next stop, from the hotel or from the stop before', async () => {
    const { NextUpLine, stops } = await load();
    const stop = stops[1];
    const leave = (from: 'hotel' | 'stop') => ({
      eventId: stop.id,
      leave: '08:45',
      arriveBy: '09:30',
      from,
      steps: [],
      estimate: true,
    });
    const { rerender } = render(
      <NextUpLine
        date={DAY}
        next={{ kind: 'leave', stop, leave: leave('hotel'), inMinutes: 165 }}
      />,
    );
    const inTime = i18n.t('nextUp.inHoursMinutes', { hours: 2, minutes: 45 });
    const line = screen.getByRole('button');
    expect(line.textContent).toContain(i18n.t('nextUp.leaveHotelIn', { in: inTime }));
    expect(line.textContent).toContain(i18n.t('leave.estimate'));
    expect(line.textContent).toContain('08:45');
    expect(line.textContent).toContain(stop.name);
    rerender(
      <NextUpLine date={DAY} next={{ kind: 'leave', stop, leave: leave('stop'), inMinutes: 60 }} />,
    );
    expect(screen.getByRole('button').textContent).toContain(
      i18n.t('nextUp.leaveIn', { in: i18n.t('nextUp.inHours', { hours: 1 }) }),
    );
  });

  it('says a finished day is complete, with nothing to stamp by hand', async () => {
    const { NextUpLine } = await load();
    render(<NextUpLine date={DAY} next={{ kind: 'done' }} />);
    expect(screen.getByText(i18n.t('nextUp.complete'))).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('folds and opens the map from the "day complete" line', async () => {
    const { NextUpLine } = await load();
    const toggle = vi.fn();
    const { rerender } = render(
      <NextUpLine date={DAY} next={{ kind: 'done' }} map={{ open: false, toggle }} />,
    );
    const line = screen.getByRole('button', { expanded: false });
    expect(line.getAttribute('aria-label')).toContain(i18n.t('nextUp.showMap'));
    fireEvent.click(line);
    expect(toggle).toHaveBeenCalledOnce();
    rerender(<NextUpLine date={DAY} next={{ kind: 'done' }} map={{ open: true, toggle }} />);
    expect(screen.getByRole('button', { expanded: true }).getAttribute('aria-label')).toContain(
      i18n.t('nextUp.hideMap'),
    );
  });

  it('says nothing on a day without stops', async () => {
    const { NextUpLine } = await load();
    const { container } = render(<NextUpLine date={DAY} next={null} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('the stamp rally', () => {
  async function renderRally() {
    vi.resetModules();
    const { StampRally } = await import('../src/features/itinerary/StampRally');
    const { ToastContext } = await import('../src/app/toastContext');
    const toasts: string[] = [];
    const rally = (date: string, reached: number) => (
      <ToastContext.Provider value={(message) => toasts.push(message)}>
        <StampRally date={date} count={4} reached={reached} dayTitle="Tokyo" onStop={() => {}} />
      </ToastContext.Provider>
    );
    return { toasts, rally, ...render(rally(DAY, 1)) };
  }

  it('announces a new stamp, but not the ones already there or another day’s', async () => {
    const { toasts, rally, rerender } = await renderRally();
    expect(toasts).toEqual([]);
    rerender(rally(DAY, 3));
    expect(toasts).toEqual([i18n.t('rally.newStamp', { points: 100 })]);
    rerender(rally('2026-11-05', 4));
    expect(toasts).toHaveLength(1);
  });

  it('tells a screen reader how many stamps the day has collected', async () => {
    await renderRally();
    const label = i18n.t('rally.mapLabel', { title: 'Tokyo', reached: 1, count: 4 });
    expect(screen.getByRole('img', { name: label })).toBeTruthy();
  });

  it('folds its map away on a finished day, keeping the status line', async () => {
    vi.resetModules();
    const { StampRally } = await import('../src/features/itinerary/StampRally');
    render(
      <StampRally
        date={DAY}
        count={4}
        reached={4}
        dayTitle="Tokyo"
        onStop={() => {}}
        showMap={false}
      >
        <p>status</p>
      </StampRally>,
    );
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('status')).toBeTruthy();
  });
});

describe('a finished day on Today', () => {
  it('folds the map, opens it from the "day complete" line, and folds it again on another day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-06T12:00:00+09:00'));
    // jsdom has no scrolling; the day chips scroll the chosen day into view.
    Element.prototype.scrollIntoView = () => {};
    vi.resetModules();
    const { DayPage } = await import('../src/features/itinerary/DayPage');
    const { container, rerender } = render(<DayPage date={DAY} />);
    const map = () => container.querySelector('.rally-map');
    expect(map()).toBeNull();
    const line = () => screen.getByRole('button', { name: new RegExp(i18n.t('nextUp.complete')) });
    expect(line().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(line());
    expect(map()).toBeTruthy();
    expect(line().getAttribute('aria-expanded')).toBe('true');

    // The open map belongs to the day it was opened on.
    rerender(<DayPage date="2026-11-05" />);
    expect(map()).toBeNull();
  });
});

describe('useForecast', () => {
  const tokyo = {
    name: 'Tokyo',
    label: 'טוקיו',
    lat: 35.6762,
    lon: 139.6503,
    accuWeather: { slug: 'tokyo', key: 226396 },
  };
  const answer = (date: string) => ({
    daily: {
      time: [date],
      weather_code: [1],
      temperature_2m_max: [19.4],
      temperature_2m_min: [11.2],
      precipitation_probability_max: [10],
    },
  });

  const answerForecast = (date: string) => ({
    date,
    max: 19,
    min: 11,
    rainChance: 10,
    code: 1,
  });

  it('refreshes only the day asked for; other days still use their saved forecast', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-01T09:00:00+09:00'));
    const fetchMock = vi.fn(async (url: string) => {
      const date = new URL(url).searchParams.get('start_date')!;
      return new Response(JSON.stringify(answer(date)));
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { useForecast } = await import('../src/features/weather/forecast');

    const { result, rerender } = renderHook(({ date }) => useForecast(tokyo, date), {
      initialProps: { date: '2026-11-03' },
    });
    await vi.waitFor(() => expect(result.current.state.status).toBe('ready'));
    rerender({ date: '2026-11-04' });
    await vi.waitFor(() =>
      expect(result.current.state).toMatchObject({ forecast: { date: '2026-11-04' } }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);

    rerender({ date: '2026-11-03' });
    await vi.waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(fetchMock).toHaveBeenCalledTimes(2); // from the cache

    act(() => result.current.refresh());
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    rerender({ date: '2026-11-04' });
    await vi.waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(fetchMock).toHaveBeenCalledTimes(3); // 4 November was not refreshed
    expect(result.current.state).toMatchObject({ forecast: { date: '2026-11-04', max: 19 } });
  });

  it("keeps a finished day's weather for good, without asking again", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-07T09:00:00+09:00'));
    // Fetched on 5 November in Japan, after 4 November was over.
    saveJson('forecast.Tokyo.2026-11-04', {
      ...answerForecast('2026-11-04'),
      fetchedAt: '2026-11-05T08:00:00+09:00',
    });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { useForecast } = await import('../src/features/weather/forecast');

    const { result } = renderHook(() => useForecast(tokyo, '2026-11-04'));
    await vi.waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the saved forecast on the first render, and an old one while a newer loads', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-07T09:00:00+09:00'));
    saveJson('forecast.Tokyo.2026-11-07', {
      ...answerForecast('2026-11-07'),
      max: 15,
      fetchedAt: '2026-11-07T01:00:00+09:00', // 8 hours old: refetched
    });
    let answerFetch: (response: Response) => void = () => {};
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answerFetch = resolve)));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { useForecast } = await import('../src/features/weather/forecast');

    const { result } = renderHook(() => useForecast(tokyo, '2026-11-07'));
    expect(result.current.state).toMatchObject({ forecast: { max: 15 } });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => answerFetch(new Response(JSON.stringify(answer('2026-11-07')))));
    await vi.waitFor(() => expect(result.current.state).toMatchObject({ forecast: { max: 19 } }));
  });

  it("shows a finished day's weather from the live data, without asking Open-Meteo", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-07T09:00:00+09:00'));
    const fetchMock = vi.fn(async (url: string) => {
      const date = new URL(url).searchParams.get('start_date')!;
      return new Response(JSON.stringify(answer(date)));
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { useForecast } = await import('../src/features/weather/forecast');
    const { liveChanges, setLiveChanges } = await import('../src/data/live');
    const final = { max: 17, min: 9, rainChance: 80, code: 61, at: 1 };
    setLiveChanges({
      ...liveChanges(),
      version: liveChanges().version + 1,
      weather: {
        '2026-11-04': { ...final, place: 'Tokyo' },
        // Read for another place than this day's: not this day's weather.
        '2026-11-05': { ...final, place: 'Kobe' },
      },
    });

    const { result, rerender } = renderHook(({ date }) => useForecast(tokyo, date), {
      initialProps: { date: '2026-11-04' },
    });
    expect(result.current.state).toMatchObject({ forecast: { date: '2026-11-04', max: 17 } });
    rerender({ date: '2026-11-05' });
    await vi.waitFor(() => expect(result.current.state).toMatchObject({ forecast: { max: 19 } }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('offline, shows an older saved copy, and says unavailable only when there is none', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-07T09:00:00+09:00'));
    // Saved on the day itself, so only a forecast and due for a refetch.
    saveJson('forecast.Tokyo.2026-11-04', {
      ...answerForecast('2026-11-04'),
      fetchedAt: '2026-11-04T08:00:00+09:00',
    });
    const fetchMock = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { useForecast } = await import('../src/features/weather/forecast');

    const { result, rerender } = renderHook(({ date }) => useForecast(tokyo, date), {
      initialProps: { date: '2026-11-04' },
    });
    await vi.waitFor(() =>
      expect(result.current.state).toMatchObject({ forecast: { date: '2026-11-04' } }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    rerender({ date: '2026-11-05' });
    await vi.waitFor(() => expect(result.current.state.status).toBe('unavailable'));
  });
});

describe('WeatherBadge', () => {
  it("links to that day's forecast for its city on AccuWeather, in the app's language", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-01T09:00:00+09:00')); // too early: no fetch needed
    vi.resetModules();
    const { WeatherBadge } = await import('../src/features/weather/WeatherBadge');
    const { default: appI18n } = await import('../src/i18n');

    await act(() => appI18n.changeLanguage('he'));
    const { rerender } = render(<WeatherBadge date="2026-11-09" />);
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      'https://www.accuweather.com/he/jp/kyoto-shi/224436/daily-weather-forecast/224436?day=40',
    );

    await act(() => appI18n.changeLanguage('en'));
    rerender(<WeatherBadge date="2026-11-09" />);
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      'https://www.accuweather.com/en/jp/kyoto-shi/224436/daily-weather-forecast/224436?day=40',
    );
    await act(() => appI18n.changeLanguage('he'));
  });
});

describe('the hero skyline', () => {
  it('repeats the city at its phone size instead of stretching it, with one cat', async () => {
    const { Skyline } = await import('../src/features/itinerary/Skyline');
    const { container } = render(<Skyline />);
    const skyline = container.querySelector('svg.skyline');
    // No viewBox: a viewBox would scale the drawing up to the hero's width.
    expect(skyline?.getAttribute('viewBox')).toBeNull();
    expect(skyline?.querySelector('rect[fill="url(#skyline-block)"]')).not.toBeNull();
    expect(skyline?.querySelectorAll('.sk-cat')).toHaveLength(1);
  });
});
