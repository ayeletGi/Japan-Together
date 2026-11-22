import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  expenses,
  payments,
  plannedExpenses,
  type Expense,
  type Payment,
} from '../src/data/budget';
import {
  dayZones,
  matchesFoodFilters,
  nearbyRestaurants,
  proximity,
  restaurants,
  restaurantForEvent,
  zoneCity,
  zoneNames,
} from '../src/data/dining';
import { gyms } from '../src/data/gyms';
import { shoppingDays } from '../src/data/shopping';
import { tickets } from '../src/data/tickets';
import { allEvents } from '../src/data/trip';
import { en } from '../src/i18n/en';
import { HE_NAMES } from '../src/data/travellers';
import { he } from '../src/i18n/he';
import { entryProblem } from '../shared/liveSchema';
import { BudgetPage } from '../src/features/budget/BudgetPage';
import { rankRestaurants } from '../src/features/explore/ranking';
import { DiscoverPage } from '../src/features/explore/DiscoverPage';
import { forecastWindow, isFresh } from '../src/features/weather/forecast';
import { parseForecast } from '../src/lib/openMeteo';
import {
  buildIcs,
  calendarEvents,
  calendarSpan,
  eventEnd,
  googleCalendarUrl,
} from '../src/lib/calendar';
import {
  costDay,
  latestActivity,
  settlement,
  sharesOf,
  split,
  summarize,
  toAgorot,
  yenToAgorot,
} from '../src/lib/money';
import { liveChanges, setLiveChanges } from '../src/data/live';
import '../src/i18n';

const render = (component: React.FC<never>, props = {}) =>
  renderToStaticMarkup(React.createElement(component as React.FC, props));

describe('budget', () => {
  it('converts yen with the dated reference rate and keeps unknown amounts out of totals', () => {
    expect(toAgorot({ amount: 17600, currency: 'JPY' })).toBe(34077); // ₪340.77, as in the original plan
    expect(toAgorot({ amount: 29040, currency: 'JPY' })).toBe(56228); // ₪562.28, as in the original plan
    expect(toAgorot({ amount: 2347.57, currency: 'USD' })).toBeNull();
    expect(yenToAgorot(17600)).toBe(toAgorot({ amount: 17600, currency: 'JPY' }));
    const summary = summarize(expenses);
    expect(summary.unknown).toEqual([]);
    expect(summary.shares.ayelet + summary.shares.flora + summary.shares.unassigned).toBe(
      summary.total,
    );
    const { paid, reserved, onSite } = summary.byState;
    expect(paid + reserved + onSite).toBe(summary.total);
  });

  it('uses the Drive sheet’s real shekel charges where it has them', () => {
    const at = (id: string) => toAgorot(expenses.find((e) => e.id === id)!);
    expect(at('flight')).toBe(1373803); // both tickets, not one in dollars
    expect(at('tokyo_chabad')).toBe(46249);
    expect(at('kobe_chabad')).toBe(54498);
    expect(at('usj')).toBe(144574);
  });

  it('works out who still owes whom from unsettled costs one of them paid', () => {
    // Flora owes half of teamLab (₪175.11), USJ (₪1,445.74) and UZU (¥19,160 → ₪370.98).
    expect(settlement(plannedExpenses)).toMatchObject({
      from: 'flora',
      to: 'ayelet',
      amount: 99591,
    });
    const base = {
      dateLabel: '',
      title: '',
      category: 'food',
      currency: 'ILS',
      state: 'paid',
    } as const;
    expect(
      settlement([
        { ...base, id: 'a', amount: 100, owner: 'both', paidBy: 'ayelet', settled: false },
        { ...base, id: 'b', amount: 300, owner: 'both', paidBy: 'flora', settled: false },
        { ...base, id: 'c', amount: 999, owner: 'both', paidBy: 'flora', settled: true },
      ]),
    ).toMatchObject({ from: 'ayelet', to: 'flora', amount: 10000 });
  });

  it('counts a cost outside the trip in who owes whom, but not in the trip totals', () => {
    const base = {
      title: '',
      category: 'other',
      currency: 'ILS',
      state: 'paid',
      owner: 'both',
    } as const;
    const costs = [
      { ...base, id: 'trip', amount: 1000, paidBy: 'ayelet' as const },
      { ...base, id: 'home', amount: 400, paidBy: 'flora' as const, outsideTrip: true },
    ];
    expect(summarize(costs).total).toBe(100000);
    expect(settlement(costs)).toMatchObject({ from: 'flora', to: 'ayelet', amount: 30000 });
  });

  it('takes settle-ups off the balance, and can flip who owes whom', () => {
    const base = {
      title: '',
      category: 'food',
      currency: 'ILS',
      state: 'paid',
      owner: 'both',
    } as const;
    const costs = [{ ...base, id: 'a', amount: 1000, paidBy: 'ayelet' as const }];
    const pay = (amount: number, currency: 'ILS' | 'JPY' = 'ILS', shekels?: number) => ({
      id: `p${amount}`,
      from: 'flora' as const,
      to: 'ayelet' as const,
      currency,
      amount,
      shekels,
      date: '2026-11-04',
      at: 1,
    });
    // A cost added in the app has no `settled`: it counts until settled up.
    expect(settlement(costs)).toMatchObject({ from: 'flora', amount: 50000, paidBack: 0 });
    expect(settlement(costs, [pay(200)])).toMatchObject({ from: 'flora', amount: 30000 });
    expect(settlement(costs, [pay(500)])).toBeNull();
    expect(settlement(costs, [pay(600)])).toMatchObject({
      from: 'ayelet',
      to: 'flora',
      amount: 10000,
    });
    // Yen handed over count at the shekel value fixed that day.
    expect(settlement(costs, [pay(5000, 'JPY', 100)])).toMatchObject({ amount: 40000 });
  });

  it('splits by exact parts and keeps the shekel value fixed when it was entered', () => {
    expect(sharesOf({ owner: 'both', parts: { ayelet: 3000, flora: 1000 } }, 10001)).toEqual({
      ayelet: 7501,
      flora: 2500,
      unassigned: 0,
    });
    expect(sharesOf({ owner: 'flora', parts: null }, 500).flora).toBe(500);
    expect(toAgorot({ amount: 4000, currency: 'JPY', shekels: 97.5 })).toBe(9750);
    expect(toAgorot({ amount: 100, currency: 'USD', shekels: 371 })).toBe(37100);
    expect(toAgorot({ amount: 100, currency: 'ILS', shekels: 5 })).toBe(10000);
  });

  it("splits shared costs to the agora, and one traveller's own costs to her alone", () => {
    expect(split(101, 'both')).toEqual({ ayelet: 51, flora: 50, unassigned: 0 });
    expect(split(500, 'ayelet')).toEqual({ ayelet: 500, flora: 0, unassigned: 0 });
  });

  it("keeps Ayelet's private costs out of the original plan (they live in her own Drive)", () => {
    expect(plannedExpenses.some((e) => e.owner === 'ayelet')).toBe(false);
  });

  it('counts a booking once even if it is listed twice', () => {
    const once = summarize([expenses[0]]).total;
    expect(summarize([expenses[0], expenses[0]]).total).toBe(once);
  });

  it('lists what was added in the app by the day it was paid, newest first', () => {
    const cost = (id: string, extra: Partial<Expense>): Expense => ({
      id,
      title: id,
      category: 'food',
      currency: 'ILS',
      amount: 10,
      owner: 'both',
      state: 'paid',
      ...extra,
    });
    const items = [
      cost('flight', { paidBy: 'ayelet' }), // from the sheet, even when edited: never in the list
      cost('bare', { date: '2026-11-02' }), // added from the command line with no `at`/`addedBy`
      cost('mochi', { date: '2026-09-11', at: 1, addedBy: 'claude' }),
      cost('heinemann', { date: '2026-11-02', at: 300 }),
      cost('limousine', { date: '2026-11-03', at: 100 }),
      cost('uber', { date: '2026-11-03', at: 200 }),
      cost('amazon', { date: '2026-11-01', addedBy: 'ayelet' }), // no `at`: still listed
      // No date: by the Japan day it was added (2.11 09:00 JST), not at the bottom.
      cost('undated', { date: null, at: Date.parse('2026-11-02T00:00:00Z') }),
    ];
    const bit: Payment = {
      id: 'bit',
      from: 'flora',
      to: 'ayelet',
      currency: 'ILS',
      amount: 5,
      date: '2026-10-18',
      at: 2,
    };
    const sameDay: Payment = { ...bit, id: 'sameDay', date: '2026-11-03', at: 150 };
    const order = latestActivity(items, [bit, sameDay]).map(({ expense, payment }) =>
      expense ? expense.id : payment.id,
    );
    expect(order).toEqual([
      'uber',
      'sameDay',
      'limousine',
      'undated',
      'heinemann',
      'bare',
      'amazon',
      'bit',
      'mochi',
    ]);
  });

  it('puts a cost with no date on the Japan day it was added, for the list and its row', () => {
    expect(costDay({ date: '2026-11-04', at: 0 })).toBe('2026-11-04');
    expect(costDay({ date: null, at: Date.parse('2026-11-02T16:00:00Z') })).toBe('2026-11-03');
    expect(costDay({ date: null })).toBeNull();
  });

  it('shows shekels on the main screen', () => {
    const html = render(BudgetPage);
    expect(html).toContain('₪');
    expect(html).toContain(HE_NAMES.ayelet);
    expect(html).toContain(HE_NAMES.flora);
  });

  it('folds the open costs behind the balance under a count', () => {
    const base = liveChanges();
    const cost = (title: string) => ({
      title,
      category: 'food' as const,
      currency: 'ILS' as const,
      amount: 100,
      owner: 'both' as const,
      state: 'paid' as const,
      paidBy: 'ayelet' as const,
    });
    setLiveChanges({
      ...base,
      version: base.version + 1,
      expenses: { ...base.expenses, 'open-a': cost('קפה'), 'open-b': cost('סושי') },
    });
    try {
      const open = settlement(expenses, payments)!.items.length;
      expect(open).toBeGreaterThanOrEqual(2);
      expect(render(BudgetPage)).toMatch(
        new RegExp(`<details class="balance-items"><summary>${open} הוצאות פתוחות</summary>.*סושי`),
      );
    } finally {
      setLiveChanges({ ...base, version: -1 });
    }
  });
});

describe('calendar export', () => {
  const at = (id: string) => allEvents.find((e) => e.id === id)!;

  it('uses the right zones: Israel for LY91 departure, Japan for everything else', () => {
    expect(calendarSpan(at('d2-01'))).toEqual({
      start: '20261102T170000Z',
      end: '20261103T042500Z',
      allDay: false,
    });
    expect(calendarSpan(at('d18-03')).end).toBe('20261118T200500Z');
    expect(calendarSpan(at('d4-01'))).toEqual({
      start: '20261104T010000Z',
      end: '20261104T013000Z',
      allDay: false,
    });
    expect(calendarSpan(at('d16-01')).allDay).toBe(true);
  });

  it('times the booked airport bus from its booking, though the plan left it untimed', () => {
    expect(calendarSpan(at('d18-02'))).toEqual({
      start: '20261118T020300Z',
      end: '20261118T030500Z',
      allDay: false,
    });
  });

  it('ends a late event on the next date when its hour runs past midnight', () => {
    expect(eventEnd({ date: '2026-11-04', time: '20:00', end: null })).toEqual({
      date: '2026-11-04',
      clock: '21:00',
    });
    expect(eventEnd({ date: '2026-11-04', time: '23:30', end: null })).toEqual({
      date: '2026-11-05',
      clock: '00:30',
    });
    expect(eventEnd({ date: '2026-11-04', time: '22:00', end: '01:00' }).date).toBe('2026-11-05');
    const late = { ...at('d4-01'), time: '23:30', end: null };
    expect(calendarSpan(late)).toMatchObject({
      start: '20261104T143000Z',
      end: '20261104T153000Z',
    });
  });

  it('builds links and an ICS with stable IDs and no duplicates', () => {
    const url = new URL(googleCalendarUrl(at('d9-05')));
    expect(url.searchParams.get('dates')).toBe('20261109T090000Z/20261109T101500Z');
    expect(url.searchParams.get('ctz')).toBe('Asia/Tokyo');
    const events = calendarEvents(allEvents);
    expect(events.some((e) => e.id === 'd3-01')).toBe(false); // original plan: calendarDisabled
    expect(events.every((e) => e.status === 'confirmed')).toBe(true);
    const ics = buildIcs(events, new Date('2026-10-13T00:00:00Z'));
    const uids = [...ics.matchAll(/UID:(.+)\r\n/g)].map((m) => m[1]);
    expect(new Set(uids).size).toBe(events.length);
  });
});

describe('restaurants', () => {
  it('lists all 30 fully vegan places and links every planned meal to one', () => {
    expect(restaurants).toHaveLength(30);
    // HealthyTOKYO closed; the others need a booked time for a long set meal, so we dropped them.
    for (const id of ['healthytokyo', 'vegan-sushi-tokyo', 'sushi-babylon', 'shojin-minamo'])
      expect(
        restaurants.find((r) => r.id === id),
        id,
      ).toBeUndefined();
    for (const r of restaurants.filter((x) => x.check))
      expect(r.check!.link).toMatch(/^https:\/\//);
    for (const r of restaurants) expect(r.sources.length, r.id).toBeGreaterThan(0);
    // We don't like curry or Indian food.
    for (const r of restaurants) expect(r.food, r.id).not.toMatch(/קארי|הודי/);
    for (const note of [he.food.disneyNote, en.food.disneyNote])
      expect(note).not.toMatch(/קארי|curry/i);
    const meals = allEvents.filter(
      // Food we bring or buy: the Disney picnics, breakfast in the room, the AEON dinner.
      // d13-01 was breakfast at HealthyTOKYO, which closed; it goes once deleted in the live data.
      (e) => e.kind === 'food' && !['d16-02', 'd17-02', 'd9-01', 'd15-04', 'd13-01'].includes(e.id),
    );
    for (const meal of meals) expect(restaurantForEvent(meal.id), meal.id).toBeDefined();
  });

  it('suggests nearby alternatives first and keeps the UZU Kyoto booking fixed', () => {
    const ranked = rankRestaurants(restaurants, 'gion', 'nearby', 'zirael');
    expect(ranked[0].id).toBe('zirael');
    expect(ranked.slice(0, 3).every((r) => r.city === 'kyoto')).toBe(true);
    expect(restaurants.find((r) => r.id === 'uzu-kyoto')!.booked).toBeTruthy();
    const html = render(DiscoverPage, { tab: 'food', date: '2026-11-09', eventId: 'd9-04' });
    expect(html).toContain('לפי התכנון המקורי · מקור ותאריך לא תועדו');
    expect(html).not.toMatch(/₪\d/); // no invented restaurant prices
  });

  it('places every restaurant and planned day in a known area of its own city', () => {
    for (const r of restaurants) {
      expect(zoneNames[r.zone], r.id).toBeDefined();
      // The Narita stall is filed under Tokyo for the city filter but sits in the airport area.
      expect(zoneCity[r.zone] === 'airport' ? 'tokyo' : zoneCity[r.zone], r.id).toBe(r.city);
    }
    for (const zone of Object.values(dayZones)) expect(zoneNames[zone!]).toBeDefined();
  });

  it('keeps Narita apart from Tokyo and never offers the doubtful airport stall as a stop', () => {
    const byId = (id: string) => restaurants.find((r) => r.id === id)!;
    expect(proximity(byId('ts-tantan'), 'narita')).toBe('other');
    expect(proximity(byId('ts-tantan-narita'), 'shibuya')).toBe('other');
    expect(proximity(byId('ts-tantan-narita'), 'narita')).toBe('same');
    expect(nearbyRestaurants('narita')).toEqual([]);
    expect(nearbyRestaurants('gion').map((r) => r.id)).toContain('zirael');
  });

  it('filters by city, type and source together', () => {
    const all = { city: 'all', type: 'all', source: 'all' } as const;
    const zen = restaurants.find((r) => r.id === 'vegan-ramen-zen')!;
    expect(matchesFoodFilters(zen, all)).toBe(true);
    expect(matchesFoodFilters(zen, { city: 'kyoto', type: 'ramen', source: 'facebook' })).toBe(
      true,
    );
    expect(matchesFoodFilters(zen, { ...all, source: 'drive' })).toBe(false);
    expect(matchesFoodFilters(zen, { ...all, type: 'sushi' })).toBe(false);
    expect(matchesFoodFilters(zen, { ...all, city: 'tokyo' })).toBe(false);
  });

  it('shows where each place came from on its card', () => {
    const html = render(DiscoverPage, { tab: 'food', date: '2026-11-09' });
    expect(html).toContain('מאיפה הגיע: פייסבוק');
    expect(html).toContain('כנראה מהמפה שלנו');
  });
});

describe('shopping and gyms', () => {
  it('keeps every shopping area and day from the original plan', () => {
    expect(shoppingDays.map((d) => d.date)).toEqual([
      '2026-11-04',
      '2026-11-05',
      '2026-11-08',
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
      '2026-11-15',
    ]);
    const names = shoppingDays.flatMap((d) => d.picks.map((p) => p.name)).join(' ');
    for (const shop of ['Itoya', 'Sekaido', 'Tools Osaka', 'UNIQLO', 'GU', 'SHIBUYA109', 'PARCO'])
      expect(names).toContain(shop);
    for (const shop of ['@cosme TOKYO', '@cosme OSAKA', 'Pokémon Center', 'Card Labo'])
      expect(names).toContain(shop);
    for (const day of shoppingDays) expect(day.picks[0].check).toBeUndefined(); // the original pick stays first
  });

  it('prefers Saturday nights and marks the Kobe gym as open to visitors', () => {
    expect(gyms.filter((g) => g.saturdayNight).map((g) => g.date)).toEqual([
      '2026-11-07',
      '2026-11-14',
    ]);
    expect(gyms.find((g) => g.id === 'golds-kobe')!.access).toBe('visitor');
    expect(gyms.every((g) => g.saturdayNight)).toBe(true);
  });
});

describe('tickets', () => {
  it('covers every confirmed booking', () => {
    const covered = new Set(tickets.flatMap((t) => t.eventIds));
    for (const event of allEvents.filter((e) => e.status === 'confirmed' && e.kind !== 'hotel'))
      expect(covered.has(event.id), event.id).toBe(true);
  });
});

describe('weather', () => {
  it('never shows a forecast outside the 16-day window', () => {
    expect(forecastWindow('2026-11-04', '2026-10-13')).toEqual({
      status: 'too-early',
      daysUntilWindow: 7,
    });
    expect(forecastWindow('2026-11-04', '2026-11-01').status).toBe('open');
    // A day already gone still loads, so it keeps its weather.
    expect(forecastWindow('2026-11-04', '2026-11-05').status).toBe('open');
    expect(parseForecast({}, 'x')).toBeNull();
    expect(
      parseForecast(
        {
          daily: {
            time: ['2026-11-04'],
            weather_code: [61],
            temperature_2m_max: [17.6],
            temperature_2m_min: [10.2],
            precipitation_probability_max: [60],
          },
        },
        '2026-11-01T00:00:00Z',
      ),
    ).toMatchObject({ max: 18, min: 10, rainChance: 60 });
  });

  it("checks a finished day's saved weather, keyed by its date", () => {
    const data = { place: 'Tokyo', max: 17, min: 9, rainChance: null, code: 61, at: 1 };
    expect(entryProblem('weather', '2026-11-04', data)).toBeNull();
    expect(entryProblem('weather', 'tokyo', data)).toMatch(/date/);
    expect(entryProblem('weather', '2026-11-04', { ...data, max: '17' })).toBe('bad max');
    const noCode: Partial<typeof data> = { ...data };
    delete noCode.code;
    expect(entryProblem('weather', '2026-11-04', noCode)).toBe('missing code');
  });

  it('keeps a finished day for good, but refetches a forecast after a few hours', () => {
    const forecast = { date: '2026-11-04', max: 18, min: 10, rainChance: 60, code: 61 };
    const now = new Date('2026-11-07T00:00:00Z');
    // Fetched on 5 Nov in Japan: the day was over, so this is its final weather.
    expect(isFresh({ ...forecast, fetchedAt: '2026-11-04T16:00:00Z' }, now)).toBe(true);
    // Fetched on the day itself (4 Nov, 23:00 JST): only a forecast, now stale.
    expect(isFresh({ ...forecast, fetchedAt: '2026-11-04T14:00:00Z' }, now)).toBe(false);
    expect(
      isFresh({ ...forecast, date: '2026-11-08', fetchedAt: '2026-11-06T23:00:00Z' }, now),
    ).toBe(true);
  });
});
