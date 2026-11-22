import { useSyncExternalStore } from 'react';
import { call, inOrder, PRIVATE_CACHE_KEY, savedCode, savedWho, withCode } from './liveEdit';
import { round2, toAgorot, type Agorot } from './money';
import { loadJson, saveJson } from './storage';

/**
 * One person's private purchases. The server keeps them per code (`/api/private`), outside the
 * open changes, the history and the bundled seed, so only that code reads them. This phone keeps
 * its owner's copy for offline use, and forgets it with the code (`forgetCode`).
 */
export interface PrivateItem {
  date: string;
  title: string;
  currency: 'JPY' | 'ILS' | 'USD';
  amount: number;
  /** A dollar price in shekels, at the rate of the day it was paid (yen go by the reference rate). */
  shekels?: number;
  note?: string;
  /** The tax-free refund in yen still to collect at customs. */
  taxRefund?: number;
  /** Drive file ids of the receipt photos. */
  receipts?: string[];
  at: number;
}

export type PrivateItems = Record<string, PrivateItem>;
/** Whether the copy shown came from the server just now, or is this phone's saved one. */
export type PrivateStatus = 'loading' | 'fresh' | 'saved' | 'failed';

interface Cache {
  who: string;
  items: PrivateItems;
}

interface State {
  items: PrivateItems;
  status: PrivateStatus;
}

/** The saved copy, only when it is this code's: a phone that changed code never shows the old one. */
function cached(): PrivateItems {
  const cache = loadJson<Cache>(PRIVATE_CACHE_KEY);
  return cache && cache.who === savedWho() ? cache.items : {};
}

let state: State = { items: {}, status: 'loading' };
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const listener of listeners) listener();
}

/**
 * Keeps the server's answer for `code`. When the phone's code changed while it was on the way, the
 * answer is the old code's purchases: drop it, so it is never shown or saved as the new person's.
 */
function keep(code: string, items: PrivateItems) {
  if (savedCode() !== code) return;
  const who = savedWho();
  if (who) saveJson(PRIVATE_CACHE_KEY, { who, items } satisfies Cache);
  set({ items, status: 'fresh' });
}

/** Reads this code's purchases from the server; offline or failing, the saved copy stays. */
export async function loadPrivate(): Promise<void> {
  if (!savedCode()) return set({ items: {}, status: 'failed' });
  set({ items: cached(), status: state.status === 'fresh' ? 'fresh' : 'loading' });
  try {
    // An answer dropped by `keep` is left alone: the load for the new code shows its own.
    return await withCode(async (code) => {
      const { items } = (await call('/private', code)) as { items: PrivateItems };
      keep(code, items);
    });
  } catch {
    // Offline or failing: the saved copy below.
  }
  const saved = cached();
  set({ items: saved, status: Object.keys(saved).length ? 'saved' : 'failed' });
}

/** Saves (or, with null, deletes) one purchase; the server answers with them all. */
export async function savePrivate(key: string, item: PrivateItem | null): Promise<void> {
  await inOrder(() =>
    withCode(async (code) => {
      const body = JSON.stringify({ key, data: item });
      const { items } = (await call('/private', code, { method: 'POST', body })) as {
        items: PrivateItems;
      };
      keep(code, items);
    }),
  );
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** This code's private purchases, and where the copy came from. */
export const usePrivateItems = (): State => useSyncExternalStore(subscribe, () => state);

/** A new purchase's key. */
export const newPrivateKey = (now = Date.now()) => `p-${now.toString(36)}`;

export interface PrivateTotals {
  /** Sums by currency, only the currencies that appear. */
  byCurrency: Partial<Record<PrivateItem['currency'], number>>;
  /**
   * Everything in shekels: shekel prices as they are, yen by the reference rate (`toAgorot`, the
   * same as the shared budget), dollars by their day's rate. A dollar price saved offline has no
   * shekel value yet, so it stays out and `unconverted` counts it.
   */
  shekels: Agorot;
  unconverted: number;
  /** Tax-free refunds still to collect at customs, in yen. */
  taxRefund: number;
  taxCount: number;
}

export function privateTotals(items: PrivateItem[]): PrivateTotals {
  const totals: PrivateTotals = {
    byCurrency: {},
    shekels: 0,
    unconverted: 0,
    taxRefund: 0,
    taxCount: 0,
  };
  for (const item of items) {
    totals.byCurrency[item.currency] = round2(
      (totals.byCurrency[item.currency] ?? 0) + item.amount,
    );
    const value = toAgorot(item);
    if (value === null) totals.unconverted += 1;
    else totals.shekels += value;
    if (item.taxRefund) {
      totals.taxRefund += item.taxRefund;
      totals.taxCount += 1;
    }
  }
  return totals;
}

/** Newest day first; within a day, the latest added first. */
export const byNewest = (items: PrivateItems): [string, PrivateItem][] =>
  Object.entries(items).sort(([, a], [, b]) => b.date.localeCompare(a.date) || b.at - a.at);
