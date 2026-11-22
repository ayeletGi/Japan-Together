import { describe, expect, it } from 'vitest';
import { dailyBudget, POCKET_YEN, PREPAID_DAYS } from '../src/data/dailyBudget';
import { allEvents, tripDates } from '../src/data/trip';
import {
  dayCosts,
  dayGroups,
  dayMoney,
  dayPrepaid,
  dayTotals,
  formatYenAsShekels,
  rangeCost,
  spentEach,
  byCategory,
  spentLines,
  stopPrice,
  yenToShekels,
} from '../src/lib/dailyBudget';
import { plannedExpenses, type Expense } from '../src/data/budget';
import { formatShekelsRounded } from '../src/lib/money';

const RATE = 0.0196;
const day = (date: string) => dailyBudget.find((d) => d.date === date)!;

describe('daily budget', () => {
  it('has one entry per day in Japan, in order', () => {
    expect(dailyBudget.map((d) => d.date)).toEqual(tripDates.slice(1));
  });

  it('links prices only to stops that exist in the plan', () => {
    const ids = new Set(allEvents.map((event) => event.id));
    const stops = dailyBudget.flatMap((d) =>
      [...d.food, ...d.extra, ...d.shop].flatMap((item) => (item.stop ? [item.stop] : [])),
    );
    expect(stops.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('matches the daily budget page for 12.11 (food budget, spa, shared-out shopping)', () => {
    const totals = dayTotals(day('2026-11-12'), dailyBudget, RATE);
    expect(totals.food).toBe(8000);
    expect(totals.extra).toBe(19250);
    expect(totals.shop).toBe(23500);
    expect(totals.move).toBe(700);
    // Pocket money and the day's Suica rides; the spa is card only.
    expect(totals.cash).toBe(POCKET_YEN + 700);
    expect(totals.card).toBe(totals.total - totals.cash);
    expect(yenToShekels(totals.total, RATE)).toBe(1008);
  });

  it('adds up a range in either order', () => {
    const costs = dayCosts('2026-11-01', [], dailyBudget, RATE);
    const range = rangeCost('2026-11-12', '2026-11-08', costs);
    expect(range.days).toBe(5);
    expect(range.spentDays).toBe(0);
    const plan = ['2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12'].map(
      (date) => yenToShekels(dayTotals(day(date), dailyBudget, RATE).total, RATE) * 100,
    );
    expect(range.agorot).toBe(plan.reduce((a, b) => a + b, 0));
    expect(range.agorot).toBe(3190_00);
  });

  it('counts luggage sent from a hotel desk as cash, but not the N’EX on Suica', () => {
    const fourth = dayTotals(day('2026-11-04'), dailyBudget, RATE);
    expect(fourth.cash).toBe(POCKET_YEN + 3160 + 1000);
    const third = dayTotals(day('2026-11-03'), dailyBudget, RATE);
    expect(third.cash).toBe(POCKET_YEN + (3750 - 3140));
  });

  it('prices a stop from its items and marks cash', () => {
    expect(stopPrice('d12-04')).toEqual({ yen: 19250, cash: false });
    expect(stopPrice('d6-02')).toEqual({ yen: 1800, cash: true });
    expect(stopPrice('d5-02')?.yen).toBe(6000);
    expect(stopPrice('gion-walk')).toEqual({ yen: 3800, cash: true });
    expect(stopPrice('d12-01')).toBeNull();
  });

  it('lists a day by kind, each kind adding up to its total', () => {
    for (const entry of dailyBudget) {
      const totals = dayTotals(entry, dailyBudget, RATE);
      for (const group of dayGroups(entry, dailyBudget, RATE)) {
        const lines = group.lines.reduce((total, line) => total + line.yen, 0);
        expect(lines).toBeCloseTo(totals[group.key], 6);
      }
    }
  });

  it('adds the food budget left over the listed places, and leaves out empty kinds', () => {
    const groups = dayGroups(day('2026-11-12'), dailyBudget, RATE);
    const food = groups.find((group) => group.key === 'food')!;
    const listed = day('2026-11-12').food.length;
    expect(food.lines.slice(listed)).toEqual([
      {
        kind: 'foodSpare',
        yen: food.yen - food.lines.slice(0, listed).reduce((a, l) => a + l.yen, 0),
        cash: false,
      },
    ]);
    expect(groups.every((group) => group.yen > 0)).toBe(true);
  });

  it('marks Suica rides and hotel-desk luggage as cash, but a day of only N’EX as card', () => {
    const move = (date: string) =>
      dayGroups(day(date), dailyBudget, RATE).find((group) => group.key === 'move')!.lines;
    expect(move('2026-11-04')).toEqual([
      expect.objectContaining({ kind: 'rides', cash: true }),
      expect.objectContaining({ kind: 'luggage', yen: 3160, cash: true }),
    ]);
    // 3.11: the suitcases ride the Narita Express with us, so nothing is sent.
    expect(move('2026-11-03').some((line) => line.kind === 'luggage')).toBe(false);
    expect(
      dayGroups({ ...day('2026-11-03'), rides: 3140, notSuica: 3140 }, dailyBudget, RATE)
        .find((group) => group.key === 'move')!
        .lines.find((line) => line.kind === 'rides')?.cash,
    ).toBe(false);
  });

  it('formats yen as rounded shekels', () => {
    expect(formatYenAsShekels(10_000, RATE)).toBe(formatShekelsRounded(19_600));
  });

  describe('what a day really cost', () => {
    const cost = (fields: Partial<Expense>): Expense => ({
      id: 'x',
      title: 'x',
      category: 'food',
      currency: 'ILS',
      amount: 0,
      owner: 'both',
      state: 'paid',
      ...fields,
    });
    const items = [
      cost({ id: 'a', date: '2026-11-04', amount: 100 }),
      cost({ id: 'b', date: '2026-11-04', currency: 'JPY', amount: 9852, shekels: 196.93 }),
      cost({ id: 'c', date: '2026-11-04', amount: 50, outsideTrip: true }),
      cost({ id: 'd', date: '2026-11-05', amount: 40 }),
    ];

    it('splits the costs dated that day evenly, leaving out ones outside the trip', () => {
      expect(spentEach('2026-11-04', items)).toBe(Math.round((100_00 + 196_93) / 2));
      expect(spentEach('2026-11-06', items)).toBeNull();
    });

    it('lists the costs dated that day, each as its half', () => {
      expect(spentLines('2026-11-04', items)).toEqual([
        { id: 'a', title: 'x', category: 'food', agorot: 50_00 },
        { id: 'b', title: 'x', category: 'food', agorot: 196_93 / 2 },
      ]);
      expect(spentLines('2026-11-06', items)).toEqual([]);
    });

    it('groups lines by budget category, in the budget’s order', () => {
      const lines = spentLines('2026-11-07', [
        cost({ id: 'bag', date: '2026-11-07', category: 'shopping' }),
        cost({ id: 'tax', date: '2026-11-07', category: 'hotel' }),
        cost({ id: 'tea', date: '2026-11-07', category: 'food' }),
        cost({ id: 'cake', date: '2026-11-07', category: 'food' }),
      ]);
      expect(
        byCategory(lines).map((group) => [group.category, group.lines.map((l) => l.id)]),
      ).toEqual([
        ['hotel', ['tax']],
        ['food', ['tea', 'cake']],
        ['shopping', ['bag']],
      ]);
    });

    it('uses what we spent for days that are over, and the plan for today and later', () => {
      const costs = dayCosts('2026-11-05', items, dailyBudget, RATE);
      const byDate = (date: string) => costs.find((c) => c.date === date)!;
      expect(byDate('2026-11-04')).toEqual({
        date: '2026-11-04',
        agorot: 148_47,
        spent: true,
        cashYen: 0,
      });
      // Today has a cost already, but stays on the plan until it is over.
      expect(byDate('2026-11-05').spent).toBe(false);
      // A day that is over with nothing recorded keeps its plan.
      const third = byDate('2026-11-03');
      expect(third.spent).toBe(false);
      expect(third.cashYen).toBe(dayTotals(day('2026-11-03'), dailyBudget, RATE).cash);
      const range = rangeCost('2026-11-03', '2026-11-05', costs);
      expect(range.spentDays).toBe(1);
      expect(range.cashYen).toBe(third.cashYen + byDate('2026-11-05').cashYen);
    });
  });

  describe('bookings paid in advance', () => {
    const booking = (fields: Partial<Expense> & Pick<Expense, 'id' | 'amount'>): Expense => ({
      title: fields.id,
      category: 'hotel',
      currency: 'ILS',
      owner: 'both',
      state: 'paid',
      ...fields,
    });

    it('puts every planned booking paid in advance on trip days, and only those', () => {
      const ids = new Set(plannedExpenses.map((item) => item.id));
      const dates = new Set(tripDates);
      for (const [id, days] of Object.entries(PREPAID_DAYS)) {
        expect(ids.has(id), id).toBe(true);
        expect(
          days.every((date) => dates.has(date)),
          id,
        ).toBe(true);
      }
      const onSite = plannedExpenses.filter((item) => item.state === 'onSite');
      expect(onSite.filter((item) => item.id in PREPAID_DAYS)).toEqual([]);
      // dayPrepaid halves each booking, which is right only for one we share half-half.
      const notShared = plannedExpenses.filter(
        (item) => item.id in PREPAID_DAYS && (item.owner !== 'both' || item.parts),
      );
      expect(notShared).toEqual([]);
    });

    it('splits a booking over its days and between us, and skips a cost with no shekel value', () => {
      const items = [
        booking({ id: 'hotel', amount: 300 }),
        booking({ id: 'ticket', amount: 50, currency: 'USD' }),
        booking({ id: 'other', amount: 999 }),
      ];
      const days = { hotel: ['2026-11-03', '2026-11-04', '2026-11-05'], ticket: ['2026-11-04'] };
      expect(dayPrepaid('2026-11-04', items, days)).toEqual([
        { id: 'hotel', title: 'hotel', category: 'hotel', agorot: 50_00 },
      ]);
      expect(dayPrepaid('2026-11-06', items, days)).toEqual([]);
    });

    it('adds the day up as paid in advance + card + cash', () => {
      const items = [
        booking({ id: 'shinagawa', amount: 400 }),
        booking({ id: 'teamlab', amount: 100 }),
      ];
      const money = dayMoney(day('2026-11-04'), items, dailyBudget, RATE);
      const plan = dayTotals(day('2026-11-04'), dailyBudget, RATE);
      expect(money.prepaid.map((line) => line.id)).toEqual(['shinagawa', 'teamlab']);
      expect(money.prepaidAgorot).toBe(100_00 + 50_00);
      expect(money.cashAgorot).toBe(yenToShekels(plan.cash, RATE) * 100);
      expect(money.totalAgorot).toBe(yenToShekels(plan.total, RATE) * 100 + 150_00);
      expect(money.prepaidAgorot + money.cardAgorot + money.cashAgorot).toBe(money.totalAgorot);
    });

    it('leaves the day as the plan when a booking was removed', () => {
      const money = dayMoney(day('2026-11-04'), [], dailyBudget, RATE);
      expect(money.prepaid).toEqual([]);
      expect(money.totalAgorot).toBe(
        yenToShekels(dayTotals(day('2026-11-04'), dailyBudget, RATE).total, RATE) * 100,
      );
    });
  });
});
