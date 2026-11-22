// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { entryProblem } from '../shared/liveSchema';
import { plannedExpenses } from '../src/data/budget';
import { liveChanges, setLiveChanges } from '../src/data/live';
import { BudgetPage } from '../src/features/budget/BudgetPage';
import { buildCost, costFormFrom, emptyCostForm } from '../src/features/budget/costForm';
import { he } from '../src/i18n/he';
import { driveFileIds, driveFileUrl } from '../src/lib/drive';
import '../src/i18n';

const A = '1ujfmH3WBe-s1EThUI2dbE2tUTE0mvccG';
const B = '15RlCYAEHK-pLAgN94tqr6x2jM1GbCN4R';

afterEach(cleanup);

describe('receipt links', () => {
  it('takes file ids from Drive links, bare ids, one per line, without repeats', () => {
    expect(
      driveFileIds(`https://drive.google.com/file/d/${A}/view?usp=drivesdk\n${B}, ${A}`),
    ).toEqual([A, B]);
    expect(driveFileIds(`https://drive.google.com/open?id=${B}`)).toEqual([B]);
    expect(driveFileIds('  ')).toEqual([]);
    expect(driveFileUrl(A)).toBe(`https://drive.google.com/file/d/${A}/view`);
  });

  it('refuses anything that is not a Drive file', () => {
    expect(driveFileIds('https://example.com/receipt.jpg')).toBeNull();
    expect(driveFileIds(`${A} not-an-id`)).toBeNull();
    // Drive's link shapes on another site are not Drive files.
    expect(driveFileIds(`https://example.com/file/d/${A}/view`)).toBeNull();
    expect(driveFileIds(`https://example.com/open?id=${A}`)).toBeNull();
  });

  it('lets the database hold only lists of Drive ids on a cost', () => {
    expect(entryProblem('expenses', 'c-x', { receipts: [A, B] })).toBeNull();
    expect(entryProblem('expenses', 'c-x', { receipts: [`https://x.com/${A}`] })).toBe(
      'bad receipts',
    );
    expect(entryProblem('expenses', 'c-x', { receipts: A })).toBe('bad receipts');
  });
});

describe('receipts in the cost form', () => {
  const form = {
    ...emptyCostForm('ayelet', '2026-11-04'),
    title: '7-Eleven',
    amount: '2872',
    receipts: `https://drive.google.com/file/d/${A}/view`,
  };

  it('saves the pasted links as ids, and says when one is not a Drive file', () => {
    const built = buildCost(form, 0.02);
    expect('change' in built && built.change.receipts).toEqual([A]);
    expect(buildCost({ ...form, receipts: 'https://example.com' }, 0.02)).toEqual({
      problem: 'receipts',
    });
    expect('change' in buildCost({ ...form, receipts: '' }, 0.02)).toBe(true);
    expect(
      (buildCost({ ...form, receipts: '' }, 0.02) as { change: object }).change,
    ).not.toHaveProperty('receipts');
  });

  it('changes nothing on an edit that leaves the receipts alone, and can clear them', () => {
    const before = { ...plannedExpenses[0], receipts: [A, B] };
    const same = costFormFrom(before, 'ayelet');
    expect(same.receipts).toBe(`${driveFileUrl(A)}\n${driveFileUrl(B)}`);
    expect(buildCost(same, 0.02, before)).toEqual({ change: {} });
    expect(buildCost({ ...same, receipts: '' }, 0.02, before)).toEqual({
      change: { receipts: [] },
    });
  });
});

describe('a cost’s details', () => {
  it('opens from the row with its receipts, the note and an edit button', () => {
    const base = liveChanges();
    setLiveChanges({
      ...base,
      version: base.version + 1,
      expenses: {
        ...base.expenses,
        'c-receipt-test': {
          title: 'קבלה לבדיקה',
          category: 'food',
          currency: 'JPY',
          amount: 1000,
          owner: 'both',
          state: 'paid',
          paidBy: 'ayelet',
          note: 'הערה מלאה',
          receipts: [A, B],
          at: Date.now(),
        },
      },
    });
    try {
      render(<BudgetPage />);
      const [row] = screen.getAllByRole('button', {
        name: he.budget.openOne.replace('{{title}}', 'קבלה לבדיקה'),
      });
      fireEvent.click(row);
      const dialog = screen.getByRole('dialog');
      const links = [...dialog.querySelectorAll('a')].map((a) => a.getAttribute('href'));
      expect(links).toEqual([driveFileUrl(A), driveFileUrl(B)]);
      expect(dialog.textContent).toContain('הערה מלאה');
      fireEvent.click(screen.getByRole('button', { name: he.budget.edit }));
      // No code on this phone: editing asks for it first.
      expect(screen.getByRole('dialog').textContent).toContain(he.lists.unlockTitle);
    } finally {
      setLiveChanges({ ...base, version: -1 });
    }
  });

  it('says when a cost has no receipt yet', () => {
    render(<BudgetPage />);
    fireEvent.click(screen.getAllByRole('button', { name: /^הפרטים של/ })[0]);
    expect(screen.getByRole('dialog').textContent).toContain(he.budget.noReceipt);
  });
});
