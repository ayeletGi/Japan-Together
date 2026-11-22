import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  calendarWeeks,
  citySpans,
  homeCity,
  isReturn,
  stampedDays,
  tripRoute,
  weekRibbons,
} from '../src/features/schedule/calendar';
import { calendarDays } from '../src/data/calendarDays';
import { SchedulePage } from '../src/features/schedule/SchedulePage';
import { tripDates } from '../src/data/trip';
import '../src/i18n';

describe('trip calendar', () => {
  it('has three Sunday-first weeks and a cell for every trip day', () => {
    const weeks = calendarWeeks();
    expect(weeks).toHaveLength(3);
    expect(weeks[0][0]).toBe('2026-11-01');
    expect(weeks[2][6]).toBe('2026-11-21');
    expect(Object.keys(calendarDays).sort()).toEqual(tripDates);
    for (const day of Object.values(calendarDays))
      expect((day.extra ?? []).length).toBeLessThanOrEqual(2);
  });

  it('lists the route as the cities we sleep in, in order', () => {
    expect(tripRoute()).toEqual(['tokyo', 'kobe', 'osaka', 'tokyo', 'disney']);
  });

  it('knows a move is back to a city only after we slept there', () => {
    expect(isReturn('tokyo', '2026-11-11')).toBe(true);
    expect(isReturn('kobe', '2026-11-05')).toBe(false);
    expect(isReturn('tokyo', '2026-11-03')).toBe(false);
  });

  it('splits the trip into city stretches from the hotel stays, moving at midday', () => {
    expect(citySpans()).toEqual([
      { city: 'flight', start: 2, end: 3.5 },
      { city: 'tokyo', start: 3.5, end: 5.5 },
      { city: 'kobe', start: 5.5, end: 8.5 },
      { city: 'osaka', start: 8.5, end: 11.5 },
      { city: 'tokyo', start: 11.5, end: 15.5 },
      { city: 'disney', start: 15.5, end: 18.5 },
      { city: 'flight', start: 18.5, end: 19 },
    ]);
    expect(homeCity('2026-11-09')).toBe('osaka');
    expect(homeCity('2026-11-03')).toBe('flight');
  });

  it('rounds ribbons only at real ends and names only those a day or longer', () => {
    const first = weekRibbons('2026-11-01');
    expect(first.map((r) => [r.city, r.columnStart, r.columnEnd])).toEqual([
      ['flight', 3, 6],
      ['tokyo', 6, 10],
      ['kobe', 10, 15],
    ]);
    expect(first[2]).toMatchObject({ roundStart: true, roundEnd: false, labelled: true });
    const third = weekRibbons('2026-11-15');
    expect(third.at(-1)).toMatchObject({ city: 'flight', labelled: false, roundEnd: true });
  });

  it('stamps nothing before the trip, and every day that has passed during it', () => {
    const before = new Date('2026-10-14T12:00:00+03:00');
    const during = new Date('2026-11-06T10:00:00+09:00');
    expect(stampedDays(before).size).toBe(0);
    expect([...stampedDays(during)].sort()).toEqual([
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the poster with flights, 17 days that open their plans and the five hotels', () => {
    // Before the trip, so no day is stamped done yet.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-01T09:00:00+09:00'));
    const html = renderToStaticMarkup(React.createElement(SchedulePage, {}));
    expect(html.match(/class="calendar-cell[^"]*" style/g)).toHaveLength(17 + 4);
    expect(html.match(/href="#\/day\//g)).toHaveLength(17);
    expect(html).toContain('class="day-greeting"');
    expect(html).not.toContain('2.11–18.11.2026');
    expect(html).toContain('הלוך LY91');
    expect(html).toContain('חזור LY92');
    expect(html).toContain('איפה ישנים · 5 מלונות');
    expect(html).toContain('0 ימים מאחורינו · 17 לפנינו');
    expect(html).toContain('בקיוטו');
    expect(html).toContain('17 ימים ביפן');
    expect(html).toContain('<ul class="schedule-route" aria-label="המסלול">');
    // The city route sits under the flight details.
    expect(html.indexOf('schedule-route')).toBeGreaterThan(html.indexOf('חזור LY92'));
    expect(html).toContain('>לקובה<');
    expect(html).toContain('>בחזרה לטוקיו<');
    expect(html).not.toContain('מעבר מלון');
  });

  it('counts the days behind us and ahead, saying one day in words', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const pill = (now: string) => {
      vi.setSystemTime(new Date(now));
      return renderToStaticMarkup(React.createElement(SchedulePage, {}));
    };
    expect(pill('2026-11-03T10:00:00+09:00')).toContain('יום אחד מאחורינו · 16 לפנינו');
    expect(pill('2026-11-08T10:00:00+09:00')).toContain('6 ימים מאחורינו · 11 לפנינו');
  });
});
