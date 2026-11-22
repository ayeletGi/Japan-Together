// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { privateProblem } from '../shared/liveSchema';
import { ToastContext } from '../src/app/toastContext';
import { BudgetPage } from '../src/features/budget/BudgetPage';
import {
  buildPrivate,
  emptyPrivateForm,
  privateFormFrom,
} from '../src/features/budget/privateForm';
import { he } from '../src/i18n/he';
import { driveFileUrl } from '../src/lib/drive';
import { forgetCode, PRIVATE_CACHE_KEY } from '../src/lib/liveEdit';
import { japanToday } from '../src/lib/time';
import {
  CURRENCY_SYMBOL,
  formatOriginal,
  formatShekelsRounded,
  yenToAgorot,
} from '../src/lib/money';
import {
  byNewest,
  loadPrivate,
  newPrivateKey,
  privateTotals,
  usePrivateItems,
  type PrivateItem,
  type PrivateItems,
} from '../src/lib/privateItems';
import { loadJson, saveJson } from '../src/lib/storage';
import '../src/i18n';

const CODE = '135790';
const RECEIPT = '1dvyyfshsNzy4TXzZxAnPBGmuT2awJxdJ';
const coffee: PrivateItem = {
  date: '2026-11-16',
  title: 'קפה',
  currency: 'JPY',
  amount: 600,
  at: 2,
};
const bag: PrivateItem = {
  date: '2026-11-08',
  title: 'מזוודה',
  currency: 'JPY',
  amount: 39600,
  taxRefund: 3600,
  at: 1,
};
const insurance: PrivateItem = {
  date: '2026-11-01',
  title: 'ביטוח',
  currency: 'ILS',
  amount: 127.74,
  at: 3,
};

describe('private purchases, without the page', () => {
  it('sums each currency apart, all of it in shekels, and counts the refunds still to collect', () => {
    const priced: PrivateItem = { ...coffee, currency: 'USD', amount: 12, shekels: 38.53 };
    const unpriced: PrivateItem = { ...coffee, currency: 'USD', amount: 5 };
    expect(
      privateTotals([coffee, bag, insurance, { ...insurance, amount: 0.1 }, priced, unpriced]),
    ).toEqual({
      byCurrency: { JPY: 40200, ILS: 127.84, USD: 17 },
      // Yen by the reference rate, as the shared budget; dollars by the shekels their day's rate
      // gave. One saved offline has none yet, so it stays out and is counted as such.
      shekels: yenToAgorot(600) + yenToAgorot(39600) + 12774 + 10 + 3853,
      unconverted: 1,
      taxRefund: 3600,
      taxCount: 1,
    });
    expect(privateTotals([])).toEqual({
      byCurrency: {},
      shekels: 0,
      unconverted: 0,
      taxRefund: 0,
      taxCount: 0,
    });
  });

  it('lists the newest day first, and within a day the latest added', () => {
    const later = { ...coffee, at: 5 };
    expect(byNewest({ a: bag, b: coffee, c: later }).map(([key]) => key)).toEqual(['c', 'b', 'a']);
    expect(newPrivateKey(36)).toBe('p-10');
  });

  it('builds a purchase from the form, and says what is missing or wrong', () => {
    const form = { ...emptyPrivateForm(), title: ' קפה ', amount: '600', date: '2026-11-16' };
    expect(buildPrivate(form, undefined, 9)).toEqual({ item: { ...coffee, at: 9 } });
    expect(buildPrivate({ ...form, title: ' ' })).toEqual({ problem: 'title' });
    expect(buildPrivate({ ...form, amount: '0' })).toEqual({ problem: 'amount' });
    expect(buildPrivate({ ...form, date: '' })).toEqual({ problem: 'date' });
    expect(buildPrivate({ ...form, taxRefund: 'הרבה' })).toEqual({ problem: 'refund' });
    expect(buildPrivate({ ...form, receipts: 'https://example.com/x' })).toEqual({
      problem: 'receipts',
    });
  });

  it('prices a dollar purchase at its day’s rate, and keeps that value offline if nothing changed', () => {
    const form = {
      ...emptyPrivateForm(),
      title: 'חב״ד',
      amount: '12',
      currency: 'USD' as const,
      date: '2026-11-14',
    };
    const online = buildPrivate(form, undefined, 1, 3.2107);
    const saved: PrivateItem = {
      date: '2026-11-14',
      title: 'חב״ד',
      currency: 'USD',
      amount: 12,
      shekels: 38.53,
      at: 1,
    };
    expect(online).toEqual({ item: saved });
    expect(buildPrivate(privateFormFrom(saved), saved, 2, null)).toEqual({ item: saved });
    // Offline with a new price: no shekel value yet, so the total leaves it out and says so.
    const changed = buildPrivate({ ...privateFormFrom(saved), amount: '13' }, saved, 2, null);
    expect(changed).toEqual({ item: { ...saved, amount: 13, shekels: undefined } });
    expect(privateTotals([saved]).shekels).toBe(3853);
    expect(privateProblem('p-1', saved)).toBeNull();
  });

  it('keeps the first save time and every field through an edit', () => {
    const full = { ...bag, note: 'הערה', receipts: [RECEIPT] };
    expect(privateFormFrom(full).receipts).toBe(driveFileUrl(RECEIPT));
    expect(buildPrivate(privateFormFrom(full), full, 99)).toEqual({ item: full });
    expect(privateProblem('p-1', full)).toBeNull();
  });
});

/** A tiny copy of the Worker's /api/private: one code, its own items, and a switch to fail. */
function fakeServer(start: PrivateItems = {}) {
  const items: PrivateItems = { ...start };
  const control = { offline: false };
  const answerRate = () =>
    new Response(JSON.stringify({ date: japanToday(), rates: { ILS: 3.2107 } }));
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    if (control.offline) throw new TypeError('offline');
    // The dollar rate of a day, from the European Central Bank's rates.
    if (input.includes('base=USD')) return answerRate();
    const path = new URL(input).pathname.replace(/^\/api/, '');
    const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
    const auth = (init.headers as Record<string, string> | undefined)?.Authorization;
    if (path === '/changes') return reply({ version: -1, unchanged: true });
    if (auth !== `Bearer ${CODE}`) return reply({ error: 'wrong code' }, 401);
    if (path === '/me') return reply({ who: 'ayelet' });
    if (path !== '/private') return reply({ error: 'not found' }, 404);
    if (init.method === 'POST') {
      const { key, data } = JSON.parse(String(init.body)) as {
        key: string;
        data: PrivateItem | null;
      };
      if (data) items[key] = data;
      else delete items[key];
    }
    return reply({ items });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { items, control, fetchMock };
}

function renderBudget() {
  const toasts: string[] = [];
  render(
    <ToastContext.Provider value={(message) => toasts.push(message)}>
      <BudgetPage />
    </ToastContext.Provider>,
  );
  return { toasts };
}

const openMine = () => fireEvent.click(screen.getByRole('button', { name: he.budget.private.tab }));

describe('the "mine" tab', () => {
  beforeEach(() => {
    saveJson('liveCode', CODE);
    saveJson('liveWho', 'ayelet');
  });
  afterEach(() => {
    cleanup();
    forgetCode();
    vi.unstubAllGlobals();
  });

  it('shows only on a phone with one of our codes', () => {
    fakeServer();
    forgetCode();
    renderBudget();
    expect(screen.queryByRole('button', { name: he.budget.private.tab })).toBeNull();
    cleanup();
    saveJson('liveCode', CODE);
    saveJson('liveWho', 'claude');
    renderBudget();
    expect(screen.queryByRole('button', { name: he.budget.private.tab })).toBeNull();
  });

  it('reads this code’s purchases from the server, with totals and the refunds to collect', async () => {
    fakeServer({ 'p-1': coffee, 'p-2': bag });
    renderBudget();
    openMine();
    expect(await screen.findByText('קפה')).toBeTruthy();
    // The big number is the whole in shekels; the formatter adds direction marks, so compare text.
    expect(document.querySelector('.private-total strong')?.textContent).toBe(
      formatShekelsRounded(yenToAgorot(600) + yenToAgorot(39600)),
    );
    expect(screen.getByText('¥40,200')).toBeTruthy();
    expect(screen.getByText(/טקס פרי לאסוף במכס: ¥3,600/)).toBeTruthy();
    expect(loadJson(PRIVATE_CACHE_KEY)).toEqual({
      who: 'ayelet',
      items: { 'p-1': coffee, 'p-2': bag },
    });
  });

  it('counts dollars in the shekel total, and says "roughly" only when something was converted', async () => {
    // Priced at its day's rate when it was saved.
    const dollars: PrivateItem = {
      ...coffee,
      title: 'מתנה',
      currency: 'USD',
      amount: 12,
      shekels: 38.53,
    };
    fakeServer({ 'p-1': insurance, 'p-2': dollars });
    renderBudget();
    openMine();
    expect(await screen.findByText('ביטוח')).toBeTruthy();
    const card = () => document.querySelector('.private-total')!;
    const roughly = he.budget.private.converted.split('{{')[0];
    expect(card().querySelector('strong')?.textContent).toBe(formatShekelsRounded(12774 + 3853));
    expect(card().querySelector('bdi')?.textContent).toBe(
      `${formatOriginal(127.74, 'ILS')} + ${formatOriginal(12, 'USD')}`,
    );
    expect(card().textContent).toContain(roughly);
    cleanup();
    // Shekels only: nothing was converted, so the total is exact.
    fakeServer({ 'p-1': insurance });
    renderBudget();
    openMine();
    expect(await screen.findByText('ביטוח')).toBeTruthy();
    expect(card().querySelector('strong')?.textContent).toBe(formatShekelsRounded(12774));
    expect(card().textContent).not.toContain(roughly);
    cleanup();
    fakeServer();
    renderBudget();
    openMine();
    expect(await screen.findByText(he.budget.private.empty)).toBeTruthy();
    expect(card().querySelector('strong')?.textContent).toBe(formatShekelsRounded(0));
    expect(card().querySelector('bdi')).toBeNull();
    expect(card().textContent).not.toContain(roughly);
  });

  it('falls back to this phone’s copy offline, but never to another code’s copy', async () => {
    const server = fakeServer();
    server.control.offline = true;
    saveJson(PRIVATE_CACHE_KEY, { who: 'ayelet', items: { 'p-1': coffee } });
    renderBudget();
    openMine();
    expect(await screen.findByText('קפה')).toBeTruthy();
    expect(screen.getByText(he.budget.private.savedCopy)).toBeTruthy();
    cleanup();
    saveJson(PRIVATE_CACHE_KEY, { who: 'flora', items: { 'p-1': coffee } });
    renderBudget();
    openMine();
    expect(await screen.findByText(he.budget.private.failed)).toBeTruthy();
    expect(screen.queryByText('קפה')).toBeNull();
  });

  it('adds a purchase for this code only, and forgets the copy with the code', async () => {
    const server = fakeServer();
    const { toasts } = renderBudget();
    openMine();
    await screen.findByText(he.budget.private.empty);
    fireEvent.click(screen.getByRole('button', { name: he.budget.private.add }));
    const dialog = screen.getByRole('dialog');
    const [what, amount] = dialog.querySelectorAll('input');
    fireEvent.change(what, { target: { value: 'קפה' } });
    fireEvent.change(amount, { target: { value: '600' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: he.budget.form.add }));
    });
    await waitFor(() => expect(Object.values(server.items)).toHaveLength(1));
    expect(Object.values(server.items)[0]).toMatchObject({ title: 'קפה', amount: 600 });
    expect(toasts).toContain(he.budget.private.saved);
    expect(await screen.findByText('קפה')).toBeTruthy();
    forgetCode();
    expect(loadJson(PRIVATE_CACHE_KEY)).toBeUndefined();
  });

  it('prices a dollar purchase saved right after choosing dollars, before the rate came', async () => {
    const server = fakeServer();
    renderBudget();
    openMine();
    await screen.findByText(he.budget.private.empty);
    fireEvent.click(screen.getByRole('button', { name: he.budget.private.add }));
    const dialog = screen.getByRole('dialog');
    const [what, amount] = dialog.querySelectorAll('input');
    fireEvent.change(what, { target: { value: 'מתנה' } });
    fireEvent.change(amount, { target: { value: '12' } });
    // Dollars, then save before the rate the form asked for has answered.
    fireEvent.click(screen.getByRole('button', { name: CURRENCY_SYMBOL.USD }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: he.budget.form.add }));
    });
    await waitFor(() => expect(Object.values(server.items)).toHaveLength(1));
    expect(Object.values(server.items)[0]).toMatchObject({
      currency: 'USD',
      amount: 12,
      shekels: 38.53,
    });
    // The form's own request, then one more at save time.
    const asked = server.fetchMock.mock.calls.filter(([url]) => url.includes('base=USD'));
    expect(asked).toHaveLength(2);
  });

  it('drops an answer that arrives after the phone changed code, never keeping it as the new one’s', async () => {
    let answer!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    const loading = loadPrivate();
    saveJson('liveCode', '246802');
    saveJson('liveWho', 'flora');
    answer(new Response(JSON.stringify({ items: { 'p-1': coffee } })));
    await loading;
    expect(loadJson(PRIVATE_CACHE_KEY)).toBeUndefined();
    expect(renderHook(usePrivateItems).result.current.items).toEqual({});
  });

  it('keeps the form open and says why when saving fails', async () => {
    const server = fakeServer({ 'p-1': coffee });
    const { toasts } = renderBudget();
    openMine();
    fireEvent.click(
      await screen.findByRole('button', { name: he.budget.openOne.replace('{{title}}', 'קפה') }),
    );
    server.control.offline = true;
    fireEvent.click(screen.getByRole('button', { name: he.budget.form.delete }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: he.budget.form.deleteSure }));
    });
    await waitFor(() => expect(toasts).toContain(he.live.errors.offline));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(server.items['p-1']).toEqual(coffee);
  });
});
