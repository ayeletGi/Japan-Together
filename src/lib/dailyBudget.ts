import {
  dailyBudget,
  POCKET_YEN,
  PREPAID_DAYS,
  SHOP_BUDGET_YEN,
  type DailyDay,
  type DailyItem,
} from '../data/dailyBudget';
import { COST_CATEGORIES } from '../../shared/liveSchema';
import { JPY_RATE, type CostCategory, type Expense } from '../data/budget';
import { formatShekelsRounded, toAgorot, type Agorot } from './money';
import { REMOVED_EVENTS } from '../data/trip';

/** Yen per person of one item; a shekel price goes back to yen by the reference rate. */
export function itemYen(item: DailyItem, ilsPerJpy: number = JPY_RATE.ilsPerJpy): number {
  if (item.yen !== undefined) return item.yen;
  return item.ils !== undefined ? item.ils / ilsPerJpy : 0;
}

const sum = (items: DailyItem[], rate: number) =>
  items.reduce((total, item) => total + itemYen(item, rate), 0);

/** All the trip's shopping estimates, which `SHOP_BUDGET_YEN` is spread over. */
const shopEstimate = (days: DailyDay[], rate: number) =>
  days.reduce((total, day) => total + sum(day.shop, rate), 0);

/** One day's (or a range's) budget per person, in yen. */
export interface DayTotals {
  food: number;
  extra: number;
  shop: number;
  /** Local rides + luggage forwarding. */
  move: number;
  total: number;
  cash: number;
  card: number;
}

/** What needs cash on a day: items marked cash, pocket money, hotel-desk luggage, Suica top-up. */
export function cashYen(day: DailyDay, rate: number = JPY_RATE.ilsPerJpy): number {
  const items = [...day.food, ...day.extra, ...day.shop].filter((item) => item.cash);
  const suica = day.rides - (day.notSuica ?? 0);
  return (
    sum(items, rate) +
    POCKET_YEN +
    (day.luggage?.hotelDesk ? day.luggage.yen : 0) +
    // A physical Suica card is topped up at station machines, in cash only.
    Math.max(0, suica)
  );
}

/**
 * A day's budget: food is the budget we chose or the estimate if higher, shopping is the trip's
 * shopping budget shared out by the day's list (rounded to ¥500), the rest as listed.
 */
export function dayTotals(
  day: DailyDay,
  days: DailyDay[] = dailyBudget,
  rate: number = JPY_RATE.ilsPerJpy,
): DayTotals {
  const food = Math.max(sum(day.food, rate), day.foodBudget);
  const extra = sum(day.extra, rate);
  const estimate = shopEstimate(days, rate);
  const shop = estimate
    ? Math.round((sum(day.shop, rate) * SHOP_BUDGET_YEN) / estimate / 500) * 500
    : 0;
  const move = day.rides + (day.luggage?.yen ?? 0);
  const total = food + extra + shop + move;
  const cash = cashYen(day, rate);
  return { food, extra, shop, move, total, cash, card: total - cash };
}

/** A cost in shekels on one day, per person, with its budget category. */
export interface ShekelLine {
  id: string;
  title: string;
  category: CostCategory;
  agorot: Agorot;
}

/** The costs dated that day (shared-but-not-trip ones left out), each split evenly. */
export function spentLines(date: string, items: Expense[]): ShekelLine[] {
  return items
    .filter((item) => item.date === date && !item.outsideTrip)
    .map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      agorot: (toAgorot(item) ?? 0) / 2,
    }));
}

/** Lines by budget category, in the budget's order, empty ones left out. */
export function byCategory(lines: ShekelLine[]): { category: CostCategory; lines: ShekelLine[] }[] {
  return COST_CATEGORIES.map((category) => ({
    category,
    lines: lines.filter((line) => line.category === category),
  })).filter((group) => group.lines.length > 0);
}

/** Lines of a day's money added up, in whole agorot (a cost's half can end in half an agora). */
export const sumAgorot = (lines: { agorot: Agorot }[]): Agorot =>
  Math.round(lines.reduce((total, line) => total + line.agorot, 0));

/**
 * What a day really cost each of us, in agorot: its recorded costs split evenly. `null` when
 * nothing is dated that day.
 */
export function spentEach(date: string, items: Expense[]): Agorot | null {
  const lines = spentLines(date, items);
  return lines.length ? sumAgorot(lines) : null;
}

/**
 * The bookings paid in advance that a day covers, each split evenly over its days and between us.
 * The costs as they are now (with the app's edits); a removed one drops out.
 */
export function dayPrepaid(
  date: string,
  items: Expense[],
  prepaidDays: Record<string, string[]> = PREPAID_DAYS,
): ShekelLine[] {
  return items.flatMap((item) => {
    const days = prepaidDays[item.id];
    const agorot = toAgorot(item);
    if (!days?.includes(date) || agorot === null) return [];
    return [
      {
        id: item.id,
        title: item.title,
        category: item.category,
        agorot: Math.round(agorot / days.length / 2),
      },
    ];
  });
}

/** A day's whole cost per person, in agorot, split by how it is paid. */
export interface DayMoneySplit {
  prepaid: ShekelLine[];
  prepaidAgorot: Agorot;
  cardAgorot: Agorot;
  cashAgorot: Agorot;
  totalAgorot: Agorot;
}

/** The plan for the day (card and cash, in whole shekels) plus the bookings paid in advance. */
export function dayMoney(
  day: DailyDay,
  items: Expense[],
  days: DailyDay[] = dailyBudget,
  rate: number = JPY_RATE.ilsPerJpy,
): DayMoneySplit {
  const plan = dayTotals(day, days, rate);
  const prepaid = dayPrepaid(day.date, items);
  const prepaidAgorot = sumAgorot(prepaid);
  const cashAgorot = yenToShekels(plan.cash, rate) * 100;
  // The card part is what is left of the rounded total, so the three parts add up to it.
  const cardAgorot = yenToShekels(plan.total, rate) * 100 - cashAgorot;
  return {
    prepaid,
    prepaidAgorot,
    cardAgorot,
    cashAgorot,
    totalAgorot: prepaidAgorot + cardAgorot + cashAgorot,
  };
}

/** One day of the strip, per person: what it really cost once it is over, otherwise the plan. */
export interface DayCost {
  date: string;
  agorot: Agorot;
  spent: boolean;
  /** Cash to have on hand, only for a day still to come. */
  cashYen: number;
}

export function dayCosts(
  today: string,
  items: Expense[],
  days: DailyDay[] = dailyBudget,
  rate: number = JPY_RATE.ilsPerJpy,
): DayCost[] {
  return days.map((day) => {
    const spent = day.date < today ? spentEach(day.date, items) : null;
    if (spent !== null) return { date: day.date, agorot: spent, spent: true, cashYen: 0 };
    const plan = dayTotals(day, days, rate);
    return {
      date: day.date,
      agorot: yenToShekels(plan.total, rate) * 100,
      spent: false,
      cashYen: plan.cash,
    };
  });
}

/** The days from `from` to `to` (inclusive, either order) added up. */
export function rangeCost(from: string, to: string, costs: DayCost[]) {
  const [start, end] = from <= to ? [from, to] : [to, from];
  const picked = costs.filter((cost) => cost.date >= start && cost.date <= end);
  return {
    days: picked.length,
    spentDays: picked.filter((cost) => cost.spent).length,
    agorot: picked.reduce((total, cost) => total + cost.agorot, 0),
    cashYen: picked.reduce((total, cost) => total + cost.cashYen, 0),
  };
}

/** One line of a day's money list: a listed item, or a built-in line named by `kind`. */
export interface DayLine {
  /** The item's own label (trip content). */
  label?: string;
  /** The food budget left over the listed food, the day's rides, or the suitcase sent ahead. */
  kind?: 'foodSpare' | 'rides' | 'luggage';
  yen: number;
  cash: boolean;
  /** Also on the day's plan as a stop. */
  stop?: string;
}

export interface DayGroup {
  key: 'food' | 'extra' | 'shop' | 'move';
  yen: number;
  lines: DayLine[];
}

const toLines = (items: DailyItem[], rate: number): DayLine[] =>
  items.map((item) => ({
    label: item.label,
    yen: itemYen(item, rate),
    cash: Boolean(item.cash),
    // A stop removed later is no longer on the day's plan.
    stop: item.stop && !REMOVED_EVENTS.has(item.stop) ? item.stop : undefined,
  }));

/**
 * A day's money by kind, each kind's lines adding up to its total: food gets a line for the
 * budget left over the listed places, shopping lines are scaled to the day's share of the budget.
 */
export function dayGroups(
  day: DailyDay,
  days: DailyDay[] = dailyBudget,
  rate: number = JPY_RATE.ilsPerJpy,
): DayGroup[] {
  const totals = dayTotals(day, days, rate);
  const food = toLines(day.food, rate);
  const spare = totals.food - sum(day.food, rate);
  if (spare > 0) food.push({ kind: 'foodSpare', yen: spare, cash: false });
  const listed = sum(day.shop, rate);
  const shop = toLines(day.shop, rate).map((line) => ({
    ...line,
    yen: listed ? (line.yen * totals.shop) / listed : 0,
  }));
  const move: DayLine[] = [];
  if (day.rides)
    move.push({ kind: 'rides', yen: day.rides, cash: day.rides > (day.notSuica ?? 0) });
  if (day.luggage) {
    move.push({
      kind: 'luggage',
      label: day.luggage.note,
      yen: day.luggage.yen,
      cash: Boolean(day.luggage.hotelDesk),
    });
  }
  const groups: DayGroup[] = [
    { key: 'food', yen: totals.food, lines: food },
    { key: 'extra', yen: totals.extra, lines: toLines(day.extra, rate) },
    { key: 'shop', yen: totals.shop, lines: shop },
    { key: 'move', yen: totals.move, lines: move },
  ];
  return groups.filter((group) => group.yen > 0);
}

/** The price of one stop on the day's plan: its items together, and whether any needs cash. */
export interface StopPrice {
  yen: number;
  cash: boolean;
}

export function stopPrice(
  stopId: string,
  days: DailyDay[] = dailyBudget,
  rate: number = JPY_RATE.ilsPerJpy,
): StopPrice | null {
  let yen = 0;
  let cash = false;
  let found = false;
  for (const day of days) {
    for (const item of [...day.food, ...day.extra, ...day.shop]) {
      if (item.stop !== stopId) continue;
      found = true;
      yen += itemYen(item, rate);
      cash ||= Boolean(item.cash);
    }
  }
  return found ? { yen, cash } : null;
}

/** Yen → rounded whole shekels, for the budget's estimates. */
export const yenToShekels = (yen: number, rate: number = JPY_RATE.ilsPerJpy) =>
  Math.round(yen * rate);

/** Yen → "₪1,234", for showing the budget's estimates. */
export const formatYenAsShekels = (yen: number, rate: number = JPY_RATE.ilsPerJpy) =>
  formatShekelsRounded(yenToShekels(yen, rate) * 100);
