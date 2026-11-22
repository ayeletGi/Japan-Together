import { describe, expect, it } from 'vitest';
import { plannedExpenses } from '../src/data/budget';
import {
  buildCost,
  buildPayment,
  costFormFrom,
  emptyCostForm,
  emptyPaymentForm,
  paymentFormFrom,
  restOf,
} from '../src/features/budget/costForm';

const RATE = 0.02;

describe('the + cost form', () => {
  const form = { ...emptyCostForm('flora', '2026-11-04'), title: ' Ramen ', amount: '3,000' };

  it('saves a new yen cost at today’s rate, paid by the phone’s owner, half-half', () => {
    expect(buildCost(form, RATE)).toEqual({
      change: {
        title: 'Ramen',
        category: 'food',
        currency: 'JPY',
        amount: 3000,
        paidBy: 'flora',
        note: '',
        shekels: 60,
        owner: 'both',
        parts: null,
        date: '2026-11-04',
        dateLabel: '4.11',
        state: 'paid',
      },
    });
  });

  it('says what is missing', () => {
    expect(buildCost({ ...form, title: '' }, RATE)).toEqual({ problem: 'title' });
    expect(buildCost({ ...form, amount: '0' }, RATE)).toEqual({ problem: 'amount' });
    expect(buildCost({ ...form, currency: 'USD' }, RATE)).toEqual({ problem: 'shekels' });
    expect(
      buildCost({ ...form, forWhom: 'parts', ayeletPart: '1000', floraPart: '1000' }, RATE),
    ).toEqual({ problem: 'parts' });
  });

  it('keeps exact parts that add up, and fills in the other part', () => {
    expect(restOf('3000', '1200')).toBe('1800');
    expect(restOf('3000', '4000')).toBe('');
    const built = buildCost(
      { ...form, forWhom: 'parts', ayeletPart: '1200', floraPart: '1800' },
      RATE,
    );
    expect('change' in built && built.change.parts).toEqual({ ayelet: 1200, flora: 1800 });
  });

  it('saves only what changed on a cost from the sheet, and keeps its rate', () => {
    const disney = plannedExpenses.find((expense) => expense.id === 'disneyland')!;
    const edited = { ...costFormFrom(disney, 'ayelet'), paidBy: 'flora' as const };
    expect(buildCost(edited, RATE, disney)).toEqual({ change: { paidBy: 'flora' } });
    expect(buildCost(costFormFrom(disney, 'ayelet'), RATE, disney)).toEqual({
      change: { paidBy: 'ayelet' },
    });
  });
});

describe('editing the price of a cost or settle-up', () => {
  // Saved at ¥5,800, then the booking was cancelled and only a ¥220 fee was left.
  const limousine = {
    ...plannedExpenses.find((expense) => expense.id === 'limousine_narita')!,
    paidBy: 'ayelet' as const,
    shekels: 115.24,
  };

  it('works the shekels out again instead of keeping the old price’s value', () => {
    const form = { ...costFormFrom(limousine, 'ayelet'), amount: '220' };
    expect(form.shekels).toBe('115.24'); // the field still shows the old value
    expect(buildCost(form, RATE, limousine)).toEqual({ change: { amount: 220, shekels: 4.4 } });
  });

  it('keeps a shekel value typed for the new price', () => {
    const form = { ...costFormFrom(limousine, 'ayelet'), amount: '220', shekels: '4.37' };
    expect(buildCost(form, RATE, limousine)).toEqual({ change: { amount: 220, shekels: 4.37 } });
  });

  it('converts a yen cost again at the new day’s rate when only its date changed', () => {
    const ramen = { ...limousine, date: '2026-11-05', amount: 3000, shekels: 58 };
    const form = { ...costFormFrom(ramen, 'ayelet'), date: '2026-11-06' };
    expect(buildCost(form, RATE, ramen)).toEqual({
      change: { shekels: 60, date: '2026-11-06', dateLabel: '6.11' },
    });
  });

  it('keeps a shekel value typed by hand when a yen cost moves to another day', () => {
    const ramen = { ...limousine, date: '2026-11-05', amount: 3000, shekels: 58 };
    const form = { ...costFormFrom(ramen, 'ayelet'), date: '2026-11-06', shekels: '59.5' };
    expect(buildCost(form, RATE, ramen)).toEqual({
      change: { shekels: 59.5, date: '2026-11-06', dateLabel: '6.11' },
    });
  });

  it('keeps a dollar cost’s card charge when only its date changed', () => {
    const store = { ...limousine, currency: 'USD' as const, amount: 12, shekels: 38.53 };
    const form = { ...costFormFrom(store, 'ayelet'), date: '2026-11-14' };
    expect(buildCost(form, RATE, store)).toEqual({
      change: { date: '2026-11-14', dateLabel: '14.11' },
    });
  });

  it('asks again for the card charge of a dollar cost whose price changed, offline', () => {
    const store = { ...limousine, currency: 'USD' as const, amount: 11.36, shekels: 36 };
    const form = { ...costFormFrom(store, 'ayelet'), amount: '12' };
    expect(buildCost(form, RATE, store)).toEqual({ problem: 'shekels' });
    // Online, the day's dollar rate prices it instead.
    expect(buildCost(form, RATE, store, 3.2)).toEqual({ change: { amount: 12, shekels: 38.4 } });
  });

  it('prices a new dollar cost left without shekels at its day’s rate, and keeps a typed charge', () => {
    const dollars = {
      ...emptyCostForm('flora', '2026-11-07'),
      title: 'חב״ד',
      currency: 'USD' as const,
      amount: '11.36',
    };
    expect(buildCost(dollars, RATE, undefined, 3.199)).toMatchObject({
      change: { currency: 'USD', amount: 11.36, shekels: 36.34 },
    });
    expect(buildCost({ ...dollars, shekels: '37' }, RATE, undefined, 3.199)).toMatchObject({
      change: { shekels: 37 },
    });
  });

  it('does the same for a settle-up in yen', () => {
    const coins = {
      id: 'coins',
      from: 'flora' as const,
      to: 'ayelet' as const,
      currency: 'JPY' as const,
      amount: 1300,
      shekels: 26,
      date: '2026-11-14',
      at: 1,
    };
    const form = { ...paymentFormFrom(coins), amount: '1000' };
    expect(buildPayment(form, RATE, coins)).toEqual({ change: { amount: 1000, shekels: 20 } });
    const early = { ...coins, shekels: 25 }; // at the rate of 14.11
    const redated = { ...paymentFormFrom(early), date: '2026-11-13' };
    expect(buildPayment(redated, RATE, early)).toEqual({
      change: { shekels: 26, date: '2026-11-13' },
    });
  });
});

describe('the settle-up form', () => {
  it('starts from the balance and goes to the other one', () => {
    const form = emptyPaymentForm({ from: 'flora', amount: 106004 }, 'ayelet', '2026-11-04');
    expect(form).toMatchObject({ from: 'flora', amount: '1060.04', currency: 'ILS' });
    expect(buildPayment(form, RATE)).toEqual({
      change: {
        from: 'flora',
        to: 'ayelet',
        currency: 'ILS',
        amount: 1060.04,
        shekels: null,
        date: '2026-11-04',
        note: '',
      },
    });
    const yen = buildPayment({ ...form, currency: 'JPY', amount: '5000' }, RATE);
    expect('change' in yen && yen.change.shekels).toBe(100);
  });
});
