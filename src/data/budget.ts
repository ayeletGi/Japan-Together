/**
 * Trip costs, one entry per booking so a receipt and a confirmation are never counted twice.
 * Shekel amounts, discounts, who paid and what was settled come from the shared Drive sheet
 * (תקציב.xlsx, 13.10.2026). Rows the sheet still had as estimates or "not booked yet" were taken
 * from the booking receipts instead. Receipts and booking references stay private.
 */

import { COST_CATEGORIES, NEW_EXPENSE_FIELDS, TRAVELLERS } from '../../shared/liveSchema';
import { liveChanges, onLiveChange, type ExpenseChange } from './live';
import { hotels, nights, type HotelId } from './hotels';
import { TRIP } from './trip';
import { formatDayRange } from '../lib/dates';
import { trainToTokyo } from './journeys';

export type Currency = 'ILS' | 'JPY' | 'USD';
/** Who the cost is for: shared half-half, one traveller, or not yet decided. */
export type Owner = 'both' | 'ayelet' | 'flora' | 'unassigned';
export type Traveller = (typeof TRAVELLERS)[number];
/** `onSite`: booked, paid on the day in Japan. */
export type PaidState = 'paid' | 'reserved' | 'onSite';
export type CostCategory = (typeof COST_CATEGORIES)[number];
/** Whose code saved it. */
export type Who = Traveller | 'claude';

export interface Expense {
  id: string;
  /** Left out for costs paid before the trip. */
  dateLabel?: string;
  title: string;
  category: CostCategory;
  /** What was (or will be) charged. ILS when the sheet has the real card charge. */
  currency: Currency;
  amount: number;
  /** The booking's own price when the charge was in another currency. */
  original?: { amount: number; currency: Currency };
  /** Shekel discount already taken off `amount`. */
  discount?: number;
  owner: Owner;
  state: PaidState;
  /** Who paid up front, when known. */
  paidBy?: Traveller;
  /** Whether the other traveller already transferred her half. Only meaningful with `paidBy`. */
  settled?: boolean;
  /** Not a receipt amount; the sheet's own estimate. */
  estimate?: boolean;
  /** Shared between us but not part of the trip: counts in who owes whom, not in the trip totals. */
  outsideTrip?: boolean;
  note?: string;
  /** The day it was paid (YYYY-MM-DD), for costs added in the app. */
  date?: string | null;
  /**
   * The shekel value fixed when it was entered (for yen or dollars), so the balance doesn't move
   * with the rate. Without it yen go by `JPY_RATE`.
   */
  shekels?: number | null;
  /** Exact parts, in the cost's own currency, instead of half-half. */
  parts?: { ayelet: number; flora: number } | null;
  /** Drive file ids of the receipt photos, in the shared receipts folder (see `src/lib/drive.ts`). */
  receipts?: string[];
  /** When it was added in the app (ms), and with whose code. */
  at?: number;
  addedBy?: Who;
}

/** Money one of us gave the other to settle up (Bit, cash…). */
export interface Payment {
  id: string;
  from: Traveller;
  to: Traveller;
  currency: 'ILS' | 'JPY';
  amount: number;
  /** For yen: the shekel value on the day. */
  shekels?: number | null;
  date: string;
  note?: string;
  at: number;
  addedBy?: Who;
}

/**
 * Reference yen → shekel rate checked on 12.10.2026 (original plan), used only for rows paid in yen. Real card
 * charges can differ because of the charge date and fees.
 */
export const JPY_RATE = { ilsPerJpy: 0.0193621, checkedOn: '2026-10-12' } as const;

/** How many nights, in words, for the hotel rows. */
const NIGHTS_HE: Record<number, string> = {
  1: 'לילה אחד',
  2: 'שני לילות',
  3: 'שלושה לילות',
  4: 'ארבעה לילות',
  5: 'חמישה לילות',
};

/** A hotel row's dates and title, from the hotel's own check-in and check-out. */
function hotelStay(id: HotelId): Pick<Expense, 'dateLabel' | 'title'> {
  const hotel = hotels[id];
  const count = nights(hotel);
  return {
    dateLabel: formatDayRange(hotel.checkIn, hotel.checkOut),
    title: `${hotel.shortName} · ${NIGHTS_HE[count] ?? `${count} לילות`}`,
  };
}

/** The costs from the Drive sheet and the receipts, before any change made in the app. */
export const plannedExpenses: Expense[] = [
  {
    id: 'flight',
    dateLabel: formatDayRange(TRIP.start, TRIP.end, ' + '),
    title: 'EL AL LY91 / LY92 · שני כרטיסים',
    category: 'flight',
    currency: 'ILS',
    amount: 13738.03,
    discount: 105.66,
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
    note: 'נתוני דמו: הסכום בדוי.',
  },
  {
    id: 'shinagawa',
    ...hotelStay('shinagawa'),
    category: 'hotel',
    currency: 'ILS',
    amount: 941.66,
    discount: 42.86,
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
  },
  {
    id: 'kobe_hotel',
    ...hotelStay('kobe'),
    category: 'hotel',
    currency: 'ILS',
    amount: 1586.58,
    discount: 50.89,
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
  },
  {
    id: 'osaka_hotel',
    ...hotelStay('osakaNamba'),
    category: 'hotel',
    currency: 'ILS',
    amount: 1831.07,
    discount: 55.9,
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
  },
  {
    id: 'omori_hotel',
    ...hotelStay('omori'),
    category: 'hotel',
    currency: 'ILS',
    amount: 2845.62,
    discount: 57.55,
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
  },
  {
    id: 'oriental_hotel',
    ...hotelStay('orientalTokyoBay'),
    category: 'hotel',
    currency: 'ILS',
    amount: 1722.98,
    discount: 43,
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
  },
  {
    id: 'vegan_map',
    title: 'מפת המלצות אוכל צמחוני / טבעוני',
    category: 'guide',
    currency: 'ILS',
    amount: 81.1,
    discount: 34.76,
    owner: 'both',
    state: 'paid',
    paidBy: 'ayelet',
    settled: true,
  },
  {
    id: 'teamlab',
    dateLabel: '4.11',
    title: 'teamLab Planets · שני כרטיסים',
    category: 'attraction',
    currency: 'ILS',
    amount: 175.11,
    original: { amount: 9110, currency: 'JPY' },
    discount: 5.07,
    owner: 'both',
    state: 'paid',
    paidBy: 'ayelet',
    settled: false,
  },
  {
    id: 'shinkansen_out',
    dateLabel: '5.11',
    title: 'Shinkansen לקובה · NOZOMI 53 · שני כרטיסים',
    category: 'train',
    currency: 'JPY',
    amount: 25540,
    owner: 'both',
    state: 'reserved',
  },
  {
    id: 'kobe_chabad',
    dateLabel: '7.11',
    title: 'שבת בבית חב״ד קובה · שתי מבוגרות',
    category: 'food',
    currency: 'ILS',
    amount: 544.98,
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
  },
  {
    id: 'uzukyoto',
    dateLabel: '9.11',
    title: 'UZU Kyoto · שתי ארוחות',
    category: 'food',
    currency: 'JPY',
    amount: 19160,
    owner: 'both',
    state: 'paid',
    paidBy: 'ayelet',
    settled: false,
    note: 'שולם מראש ב־TableCheck. לא מופיע בגיליון ב־Drive.',
  },
  {
    id: 'kimono',
    dateLabel: '9.11',
    title: 'KIMONO RENTAL MOMO · גיון · השכרת קימונו',
    category: 'attraction',
    currency: 'ILS',
    amount: 917.33,
    owner: 'both',
    state: 'onSite',
    estimate: true,
    note: 'הערכה מהגיליון; ההזמנה באינסטגרם בלי מחיר. משלמות בחנות.',
  },
  {
    id: 'usj',
    dateLabel: '10.11',
    title: 'USJ · Studio Pass + Express Pass · שני כרטיסים',
    category: 'attraction',
    currency: 'ILS',
    amount: 1445.74,
    original: { amount: 56020, currency: 'JPY' },
    discount: 41.93,
    owner: 'both',
    state: 'paid',
    paidBy: 'ayelet',
    settled: false,
    note: 'נתוני דמו: הסכום בדוי.',
  },
  {
    id: 'shinkansen_back',
    dateLabel: '11.11',
    title: `Shinkansen חזור · ${trainToTokyo.number} · שני כרטיסים`,
    category: 'train',
    currency: 'JPY',
    amount: 24570,
    owner: 'both',
    state: 'reserved',
  },
  {
    id: 'tokyo_chabad',
    dateLabel: '13–14.11',
    title: 'סעודות שבת בחב״ד טוקיו · שתי מבוגרות',
    category: 'food',
    currency: 'ILS',
    amount: 462.49,
    original: { amount: 150.65, currency: 'USD' },
    owner: 'both',
    state: 'paid',
    paidBy: 'flora',
    settled: true,
  },
  {
    id: 'disneyland',
    dateLabel: '16.11',
    title: 'Tokyo Disneyland · שני כרטיסים',
    category: 'attraction',
    currency: 'JPY',
    amount: 24470,
    owner: 'both',
    state: 'paid',
  },
  {
    id: 'disneysea',
    dateLabel: '17.11',
    title: 'Tokyo DisneySea · שני כרטיסים',
    category: 'attraction',
    currency: 'JPY',
    amount: 20280,
    owner: 'both',
    state: 'paid',
  },
  {
    id: 'limousine_narita',
    dateLabel: '18.11',
    title: 'Airport Limousine · Shin-Urayasu → נריטה T1 · בוטל, נשארו דמי ביטול',
    category: 'train',
    currency: 'JPY',
    amount: 5610,
    owner: 'both',
    state: 'paid',
    note: 'נתוני דמו: הסכום בדוי.',
  },
];

const PLANNED_IDS = new Set(plannedExpenses.map((expense) => expense.id));
/** Whether a cost is from the sheet (edited or not), not one added during the trip. */
export const isPlanned = (id: string) => PLANNED_IDS.has(id);

/** The planned costs with the changes from the live database: new costs from the trip, and edits. */
export const expenses: Expense[] = [];
/** Settle-ups between us. */
export const payments: Payment[] = [];

function rebuild() {
  const changes = liveChanges().expenses;
  const merged = plannedExpenses.map((expense) => ({ ...expense, ...changes[expense.id] }));
  for (const [id, change] of Object.entries(changes)) {
    if (isPlanned(id)) continue;
    // A new cost needs every field the totals use; an incomplete one is left out, not counted as 0.
    if (NEW_EXPENSE_FIELDS.every((field) => field in change))
      merged.push({ ...change, id } as Expense);
  }
  const kept = merged.filter((expense) => !(expense as ExpenseChange).removed);
  expenses.splice(0, expenses.length, ...kept);
  const paid = Object.entries(liveChanges().payments).map(
    ([id, change]) => ({ ...change, id }) as Payment,
  );
  payments.splice(0, payments.length, ...paid);
}
rebuild();
onLiveChange(rebuild);
