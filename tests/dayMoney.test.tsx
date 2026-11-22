// @vitest-environment jsdom
import { cleanup, fireEvent, render as mount, screen } from '@testing-library/react';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { expenses, type Expense } from '../src/data/budget';
import { DayMoney } from '../src/features/itinerary/DayMoney';
import { spentLines, sumAgorot } from '../src/lib/dailyBudget';
import { formatShekelsRounded } from '../src/lib/money';
import i18n from '../src/i18n';

// Noon in Japan on 5.11: 4.11 is over, 5.11 is today.
const NOW = new Date('2026-11-05T03:00:00Z');
const render = (date: string, now = NOW) =>
  renderToStaticMarkup(React.createElement(DayMoney, { date, now }));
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
const saved = [...expenses];
// The whole class, so `is-spent` does not also match `is-spentSoFar`.
const part = (key: string) => new RegExp(`\\bis-${key}\\b`);
/** The card opened to its full list; returns the list's row titles. */
const openRows = (date: string) => {
  mount(React.createElement(DayMoney, { date, now: NOW }));
  fireEvent.click(screen.getByRole('button'));
  return [...document.querySelectorAll('.day-money-group-head > span')].map(
    (row) => row.textContent,
  );
};

describe('the day page money line', () => {
  afterEach(() => {
    cleanup();
    expenses.splice(0, expenses.length, ...saved);
  });

  it('shows the day as paid in advance, card and cash', () => {
    const html = render('2026-11-04');
    expect(html).toMatch(part('prepaid'));
    expect(html).toMatch(part('card'));
    expect(html).toMatch(part('cash'));
  });

  it('hides the paid-in-advance part on a day with no booking left', () => {
    expenses.splice(0, expenses.length);
    const html = render('2026-11-04');
    expect(html).not.toMatch(part('prepaid'));
    expect(html).toMatch(part('cash'));
  });

  it('shows nothing for a day outside the trip', () => {
    expect(render('2026-11-01')).toBe('');
  });

  it('shows the flight out on its own day, with what we spent there', () => {
    expenses.push(cost({ id: 'dutyfree', date: '2026-11-02', category: 'shopping', amount: 80 }));
    const html = render('2026-11-02');
    expect(html).toContain('בפועל לאדם');
    expect(html).toMatch(part('prepaid'));
    expect(html).toMatch(part('spent'));
    expect(html).not.toMatch(part('card'));
  });

  it('lists what we spent on the flight out by kind, as a day that is over', () => {
    expenses.push(cost({ id: 'dutyfree', date: '2026-11-02', category: 'shopping', amount: 80 }));
    mount(React.createElement(DayMoney, { date: '2026-11-02', now: NOW }));
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText(i18n.t('budget.categories.shopping'))).toBeTruthy();
    expect(screen.getByText(i18n.t('daily.actualNote'))).toBeTruthy();
  });

  it('does not call the flight out actual before we fly', () => {
    const html = render('2026-11-02', new Date('2026-11-01T03:00:00Z'));
    expect(html).toContain('לפי התכנון לאדם');
    expect(html).toMatch(part('prepaid'));
    expect(html).not.toMatch(part('spent'));
  });

  it('shows what a day that is over really cost, once costs are recorded on it', () => {
    expenses.push(cost({ id: 'ramen', date: '2026-11-04', amount: 300 }));
    const html = render('2026-11-04');
    expect(html).toContain('בפועל לאדם');
    expect(html).toMatch(part('spent'));
    // Its bookings still count; the plan's card and cash do not.
    expect(html).toMatch(part('prepaid'));
    expect(html).not.toMatch(part('card'));
    expect(html).not.toMatch(part('cash'));
  });

  it('keeps the plan for a day that is over with nothing recorded', () => {
    const undated = expenses.filter((item) => item.date !== '2026-11-03');
    expenses.splice(0, expenses.length, ...undated);
    const html = render('2026-11-03');
    expect(html).toContain('לפי התכנון לאדם');
    expect(html).toMatch(part('card'));
    expect(html).not.toMatch(part('spent'));
  });

  it('adds what was spent so far today to the plan', () => {
    expenses.push(cost({ id: 'konbini', date: '2026-11-05', amount: 40 }));
    const html = render('2026-11-05');
    expect(html).toMatch(part('card'));
    const amount = formatShekelsRounded(sumAgorot(spentLines('2026-11-05', expenses)));
    expect(html).toMatch(part('spentSoFar'));
    expect(html).toContain(i18n.t('daily.parts.spentSoFar', { amount }));
  });

  it('opens a day that is over to its costs by budget category, each with its dot', () => {
    expenses.push(cost({ id: 'dutyfree', date: '2026-11-02', category: 'shopping', amount: 80 }));
    const rows = openRows('2026-11-02');
    expect(rows).toContain(i18n.t('budget.categories.shopping'));
    expect(rows).not.toContain(i18n.t('daily.prepaid'));
    expect(document.querySelectorAll('.day-money-group .category-dot')).toHaveLength(rows.length);
  });

  it('opens a planned day to its bookings, what was spent and the plan by kind', () => {
    expenses.push(cost({ id: 'konbini', date: '2026-11-05', amount: 40 }));
    const rows = openRows('2026-11-05');
    expect(rows.slice(0, 3)).toEqual([
      i18n.t('daily.prepaid'),
      i18n.t('daily.spentToday'),
      i18n.t('daily.food'),
    ]);
    // Bookings and spending are not categories: they take the pills' icons, not a dot.
    expect(document.querySelectorAll('.day-money-group .day-money-mark')).toHaveLength(2);
  });
});
