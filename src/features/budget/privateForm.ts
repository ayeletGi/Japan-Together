import { japanToday } from '../../lib/time';
import { driveFileIds, driveFileUrl } from '../../lib/drive';
import type { PrivateItem } from '../../lib/privateItems';
import { parseAmount } from '../yen/rate';
import { round2 } from '../../lib/money';
import type { CostProblem } from './costForm';

/** What the private purchase form can be missing: the cost form's problems, plus the refund. */
export type PrivateProblem =
  Extract<CostProblem, 'title' | 'amount' | 'date' | 'receipts'> | 'refund';

/** The form as typed: amounts and links stay text until saving. */
export interface PrivateForm {
  title: string;
  amount: string;
  currency: PrivateItem['currency'];
  date: string;
  note: string;
  taxRefund: string;
  receipts: string;
}

export const emptyPrivateForm = (now = new Date()): PrivateForm => ({
  title: '',
  amount: '',
  currency: 'JPY',
  date: japanToday(now),
  note: '',
  taxRefund: '',
  receipts: '',
});

export const privateFormFrom = (item: PrivateItem): PrivateForm => ({
  title: item.title,
  amount: String(item.amount),
  currency: item.currency,
  date: item.date,
  note: item.note ?? '',
  taxRefund: item.taxRefund ? String(item.taxRefund) : '',
  receipts: (item.receipts ?? []).map(driveFileUrl).join('\n'),
});

/**
 * A dollar price in shekels: at the day's rate when it is known, else the value saved before if
 * the price and day are the same; else none yet (it saves anyway, and the total says it's missing).
 */
function dollarShekels(
  item: Pick<PrivateItem, 'currency' | 'amount' | 'date'>,
  ilsPerUsd: number | null,
  before?: PrivateItem,
): number | undefined {
  if (item.currency !== 'USD') return undefined;
  if (ilsPerUsd) return round2(item.amount * ilsPerUsd);
  const same =
    before?.currency === 'USD' && before.amount === item.amount && before.date === item.date;
  return same ? before.shekels : undefined;
}

/** The purchase to save, or what is missing. Keeps the first save time of one being edited. */
export function buildPrivate(
  form: PrivateForm,
  before?: PrivateItem,
  now = Date.now(),
  /** The dollar rate of the form's day, once fetched. */
  ilsPerUsd: number | null = null,
): { item: PrivateItem } | { problem: PrivateProblem } {
  const title = form.title.trim();
  if (!title) return { problem: 'title' };
  const amount = parseAmount(form.amount);
  if (!amount) return { problem: 'amount' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) return { problem: 'date' };
  const refund = form.taxRefund.trim() ? parseAmount(form.taxRefund) : 0;
  if (refund === null) return { problem: 'refund' };
  const receipts = driveFileIds(form.receipts);
  if (receipts === null) return { problem: 'receipts' };
  const note = form.note.trim();
  const shekels = dollarShekels({ ...form, amount }, ilsPerUsd, before);
  return {
    item: {
      date: form.date,
      title,
      currency: form.currency,
      amount,
      ...(shekels ? { shekels } : {}),
      ...(note ? { note } : {}),
      ...(refund ? { taxRefund: refund } : {}),
      ...(receipts.length ? { receipts } : {}),
      at: before?.at ?? now,
    },
  };
}
