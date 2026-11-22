import {
  JPY_RATE,
  isPlanned,
  type Expense,
  type Owner,
  type PaidState,
  type Payment,
  type Traveller,
} from '../data/budget';
import { formatDotted } from './dates';
import { japanToday } from './time';

/** The day the reference yen rate was checked, as the budget shows it. */
/** Rounded to agorot or cents, so sums never show floating-point crumbs. */
export const round2 = (value: number) => Math.round(value * 100) / 100;

export const rateDate = formatDotted(JPY_RATE.checkedOn);

/** Amounts are handled in agorot (integers) so splits and totals never drift. */
export type Agorot = number;

/**
 * Shekel value of an expense or payment, or `null` when no rate or shekel charge is known (never
 * 0). A shekel value fixed when it was entered wins over the reference rate.
 */
export function toAgorot(expense: Pick<Expense, 'amount' | 'currency' | 'shekels'>): Agorot | null {
  if (expense.currency !== 'ILS' && typeof expense.shekels === 'number') {
    return Math.round(expense.shekels * 100);
  }
  switch (expense.currency) {
    case 'ILS':
      return Math.round(expense.amount * 100);
    case 'JPY':
      return yenToAgorot(expense.amount);
    case 'USD':
      return null;
  }
}

export function yenToAgorot(yen: number): Agorot {
  return Math.round(yen * JPY_RATE.ilsPerJpy * 100);
}

export interface Shares {
  ayelet: Agorot;
  flora: Agorot;
  /** Not yet assigned in the source; kept apart instead of being split by guess. */
  unassigned: Agorot;
}

/** Shared costs split half-half; an odd agora goes to Ayelet so the parts always add up. */
export function split(total: Agorot, owner: Owner): Shares {
  switch (owner) {
    case 'both': {
      const flora = Math.floor(total / 2);
      return { ayelet: total - flora, flora, unassigned: 0 };
    }
    case 'ayelet':
      return { ayelet: total, flora: 0, unassigned: 0 };
    case 'flora':
      return { ayelet: 0, flora: total, unassigned: 0 };
    case 'unassigned':
      return { ayelet: 0, flora: 0, unassigned: total };
  }
}

/**
 * Who each cost is for, in agorot: its exact parts when it has them (scaled to the shekel value,
 * the rest of an agora to Ayelet), otherwise by `owner`.
 */
export function sharesOf(item: Pick<Expense, 'owner' | 'parts'>, total: Agorot): Shares {
  const parts = item.parts;
  const sum = parts ? parts.ayelet + parts.flora : 0;
  if (!parts || sum <= 0) return split(total, item.owner);
  const flora = Math.round((total * parts.flora) / sum);
  return { ayelet: total - flora, flora, unassigned: 0 };
}

export interface BudgetSummary {
  total: Agorot;
  shares: Shares;
  byState: Record<PaidState, Agorot>;
  byCategory: Record<string, Agorot>;
  /** Expenses with no shekel amount; listed separately and excluded from totals. */
  unknown: Expense[];
}

export function summarize(items: Expense[]): BudgetSummary {
  const summary: BudgetSummary = {
    total: 0,
    shares: { ayelet: 0, flora: 0, unassigned: 0 },
    byState: { paid: 0, reserved: 0, onSite: 0 },
    byCategory: {},
    unknown: [],
  };
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) continue; // One booking, one transaction.
    if (item.outsideTrip) continue; // Settled between us, but not a trip cost.
    seen.add(item.id);
    const value = toAgorot(item);
    if (value === null) {
      summary.unknown.push(item);
      continue;
    }
    const shares = sharesOf(item, value);
    summary.total += value;
    summary.shares.ayelet += shares.ayelet;
    summary.shares.flora += shares.flora;
    summary.shares.unassigned += shares.unassigned;
    summary.byState[item.state] += value;
    summary.byCategory[item.category] = (summary.byCategory[item.category] ?? 0) + value;
  }
  return summary;
}

export interface Settlement {
  from: Traveller;
  to: Traveller;
  amount: Agorot;
  /** Costs one paid for the other that count toward it; listed so the amount can be checked. */
  items: Expense[];
  /** What was already given back through settle-ups (either way, in agorot). */
  paidBack: Agorot;
}

const other = (t: Traveller): Traveller => (t === 'ayelet' ? 'flora' : 'ayelet');

/**
 * Who still owes whom, like Splitwise: for every cost one of us paid that isn't marked settled,
 * the other owes her own share; every settle-up takes off what the giver owed. Costs with no known
 * payer or shekel value are left out. Null when we are even.
 */
export function settlement(items: Expense[], paid: Payment[] = []): Settlement | null {
  const owed = { ayelet: 0, flora: 0 }; // owed[x]: what the other one owes x
  const open: Expense[] = [];
  for (const item of items) {
    if (!item.paidBy || item.settled === true) continue;
    const value = toAgorot(item);
    if (value === null) continue;
    const debtor = other(item.paidBy);
    const share = sharesOf(item, value)[debtor];
    if (share === 0) continue;
    owed[item.paidBy] += share;
    open.push(item);
  }
  let paidBack = 0;
  for (const payment of paid) {
    const value = toAgorot(payment);
    if (value === null || payment.from === payment.to) continue;
    owed[payment.to] -= value;
    paidBack += value;
  }
  const net = owed.ayelet - owed.flora;
  if (net === 0) return null;
  return net > 0
    ? { from: 'flora', to: 'ayelet', amount: net, items: open, paidBack }
    : { from: 'ayelet', to: 'flora', amount: -net, items: open, paidBack };
}

/** The day a cost belongs to: its date, or, with none, the Japan day it was added. */
export const costDay = (expense: Pick<Expense, 'date' | 'at'>): string | null =>
  expense.date ?? (expense.at ? japanToday(new Date(expense.at)) : null);

/** One row of the "latest" list: a cost added after the sheet, or a settle-up. */
export type ActivityItem =
  { expense: Expense; payment?: undefined } | { payment: Payment; expense?: undefined };

/**
 * The "latest" list: every cost added after the sheet and every settle-up, by the day it was paid,
 * newest first, then by when it was added. A cost with no date goes by the Japan day it was added.
 * Sorting by `at` alone put backdated entries out of order. "Added after the sheet" goes by the id,
 * not by `at`/`addedBy`: a cost entered from the command line can carry neither.
 */
export function latestActivity(items: Expense[], paid: Payment[]): ActivityItem[] {
  const rows = [
    ...items
      .filter((expense) => !isPlanned(expense.id))
      .map((expense) => ({
        day: costDay(expense) ?? '',
        at: expense.at ?? 0,
        item: { expense },
      })),
    ...paid.map((payment) => ({ day: payment.date, at: payment.at, item: { payment } })),
  ];
  return rows.sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at).map(({ item }) => item);
}

const shekel = new Intl.NumberFormat('he-IL', {
  style: 'currency',
  currency: 'ILS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const shekelRounded = new Intl.NumberFormat('he-IL', {
  style: 'currency',
  currency: 'ILS',
  maximumFractionDigits: 0,
});

export const formatShekels = (agorot: Agorot) => shekel.format(agorot / 100);
export const formatShekelsRounded = (agorot: Agorot) => shekelRounded.format(agorot / 100);

/** The one symbol per currency, for chips and form labels. */
export const CURRENCY_SYMBOL: Record<Expense['currency'], string> = {
  JPY: '¥',
  ILS: '₪',
  USD: '$',
};

/** An amount in its own currency; shekels look the same as everywhere else in the app. */
export function formatOriginal(amount: number, currency: Expense['currency']): string {
  if (currency === 'ILS') return formatShekels(Math.round(amount * 100));
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

/** A cost's title as its name and the detail after the first " · " ("Head Spa · לאילת בלבד"). */
export function titleParts(title: string): { name: string; detail?: string } {
  const at = title.indexOf(' · ');
  return at < 0 ? { name: title } : { name: title.slice(0, at), detail: title.slice(at + 3) };
}

/** "¥1,000" */
export const formatYen = (yen: number) => formatOriginal(yen, 'JPY');
