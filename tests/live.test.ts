import { afterEach, describe, expect, it } from 'vitest';
import { expenses } from '../src/data/budget';
import { photoFolderFor } from '../src/data/dayFolders';
import { liveChanges, setLiveChanges, type LiveChanges } from '../src/data/live';
import seed from '../src/data/live-seed.json';
import { reservationNeeds, unbookedReservations } from '../src/data/reservations';
import rawDays from '../src/data/trip-days.json';
import { dailyBudget } from '../src/data/dailyBudget';
import { plannedEventIds, restaurantForEvent, restaurants } from '../src/data/dining';
import { routeFor } from '../src/data/routes';
import { dayGroups } from '../src/lib/dailyBudget';
import { allEvents, getDay, getEvent, REMOVED_EVENTS } from '../src/data/trip';
import type { TripEvent } from '../src/data/types';
import { eventDisplay } from '../src/features/itinerary/eventDisplay';

const base = seed as LiveChanges;
afterEach(() => setLiveChanges({ ...base, version: -1 }));

const dinner: TripEvent = {
  id: 'live-ramen',
  title: 'Ramen',
  time: '20:00',
  end: null,
  date: '2026-11-03',
  city: 'טוקיו',
  status: 'planned',
  kind: 'meal',
  place: 'Ramen place Tokyo',
  note: '',
  source: 'live',
  priority: false,
  special: null,
};

describe('live changes', () => {
  it('starts from the corrections that moved out of the code', () => {
    expect(liveChanges().events['d3-03'].time).toBe('16:30');
    expect(getEvent('d3-03')!.time).toBe('16:30');
    expect(REMOVED_EVENTS.has('gym-2026-11-12')).toBe(true);
    expect(getEvent('gym-2026-11-12')).toBeUndefined();
  });

  it('swaps a restaurant everywhere at once: the day, the route, the card', () => {
    const before = routeFor('2026-11-03')!.segments.find((s) => s.eventId === 'd3-05')!;
    expect(before.toLabel).toBe('Equal Cafe');

    const swapped = setLiveChanges({
      ...base,
      version: 5,
      events: {
        ...base.events,
        'd3-05': {
          title: 'Vegan Ramen Shibuya',
          place: 'Vegan Ramen Shibuya Tokyo',
          placeLabel: 'Vegan Ramen',
          displayTitle: 'ראמן טבעוני בשיבויה',
          displayDescription: 'החלפנו את Equal Cafe.',
        },
      },
    });
    expect(swapped).toBe(true);

    const event = getDay('2026-11-03')!.events.find((e) => e.id === 'd3-05')!;
    expect(event.place).toBe('Vegan Ramen Shibuya Tokyo');
    expect(eventDisplay(event).title).toBe('ראמן טבעוני בשיבויה');
    const segments = routeFor('2026-11-03')!.segments;
    const index = segments.findIndex((s) => s.eventId === 'd3-05');
    expect(segments[index]).toMatchObject({
      to: 'Vegan Ramen Shibuya Tokyo',
      toLabel: 'Vegan Ramen',
    });
    expect(segments[index + 1]).toMatchObject({ from: 'Vegan Ramen Shibuya Tokyo' });
    // The old restaurant's hours and "in the plan" date no longer show on the new place.
    expect(restaurantForEvent('d3-05')).toBeUndefined();
  });

  it("skips a removed stop on the route and its pin in the day's money", () => {
    setLiveChanges({
      ...base,
      version: 5,
      events: { ...base.events, 'shop-itoya-ginza': { removed: true } },
    });
    const segments = routeFor('2026-11-04')!.segments;
    expect(segments.map((s) => s.eventId)).not.toContain('shop-itoya-ginza');
    // The walk to KOMEDA now starts in Ginza, where the stop before it ended.
    expect(segments.find((s) => s.eventId === 'd4-04')).toMatchObject({
      from: 'Ginza Tokyo',
      fromLabel: 'גינזה',
    });
    const shop = dayGroups(dailyBudget.find((d) => d.date === '2026-11-04')!).find(
      (g) => g.key === 'shop',
    )!;
    expect(shop.lines.find((line) => line.label?.startsWith('Ginza Itoya'))?.stop).toBeUndefined();
  });

  it('drops a removed meal from its restaurant, so the card never says "in the plan" empty', () => {
    const junkies = restaurants.find((r) => r.id === 'veggie-junkies')!;
    expect(plannedEventIds(junkies)).toEqual(['d6-02']);
    setLiveChanges({ ...base, version: 5, events: { ...base.events, 'd6-02': { removed: true } } });
    expect(plannedEventIds(junkies)).toEqual([]);
    expect(restaurantForEvent('d6-02')).toBeUndefined();
  });

  it('adds activities, costs and photo folders, and ignores the same version twice', () => {
    const count = allEvents.length;
    const next = {
      ...base,
      version: 6,
      added: { [dinner.id]: dinner },
      expenses: {
        'live-ramen': {
          title: 'ראמן',
          category: 'food' as const,
          currency: 'JPY' as const,
          amount: 3000,
          owner: 'both' as const,
          state: 'paid' as const,
        },
      },
      photoFolders: { '2026-11-03': { url: 'https://drive.google.com/drive/folders/x' } },
    };
    expect(setLiveChanges(next)).toBe(true);
    expect(setLiveChanges(next)).toBe(false);
    expect(allEvents).toHaveLength(count + 1);
    expect(getDay('2026-11-03')!.events.map((e) => e.id)).toContain('live-ramen');
    expect(expenses.find((e) => e.id === 'live-ramen')?.amount).toBe(3000);
    expect(photoFolderFor('2026-11-03')).toBe('https://drive.google.com/drive/folders/x');
  });

  it('drops a booking from the not-booked list once the live change confirms it', () => {
    const unbooked = () => unbookedReservations().map((need) => need.eventId);
    expect(unbooked()).toContain('d18-02');

    setLiveChanges({
      ...base,
      version: 9,
      events: { ...base.events, 'd18-02': { status: 'confirmed' } },
    });
    expect(unbooked()).not.toContain('d18-02');

    setLiveChanges({
      ...base,
      version: 10,
      events: { ...base.events, 'd18-02': { removed: true } },
    });
    expect(unbooked()).not.toContain('d18-02');
  });

  it('names only stops that exist in the original plan, so the filter never hides a typo', () => {
    const planIds = new Set(rawDays.days.flatMap((day) => day.events.map((event) => event.id)));
    for (const need of reservationNeeds) expect(planIds).toContain(need.eventId);
  });

  it('refuses something that is not a set of changes', () => {
    expect(setLiveChanges({ version: 9 })).toBe(false);
    expect(setLiveChanges(null)).toBe(false);
  });
});

describe('a copy with entries the app could not show', () => {
  it('skips just those entries and keeps the rest', () => {
    const accepted = setLiveChanges({
      ...base,
      version: 7,
      events: { ...base.events, 'd3-05': { time: '25:00' }, 'd4-02': { note: 'ok' } },
      added: { 'live-x': { id: 'live-x', title: 'no other fields' } },
      expenses: {
        'live-half': { title: 'no amount', category: 'food' },
        flight: { note: 'an edit of a planned cost needs no other field' },
      },
    });
    expect(accepted).toBe(true);
    expect(liveChanges().events['d3-05']).toBeUndefined();
    expect(getEvent('d4-02')!.note).toBe('ok');
    expect(getEvent('live-x')).toBeUndefined();
    // An incomplete new cost is left out instead of breaking the totals.
    expect(expenses.some((expense) => expense.id === 'live-half')).toBe(false);
    expect(expenses.find((expense) => expense.id === 'flight')?.note).toBe(
      'an edit of a planned cost needs no other field',
    );
  });

  it('shows a renamed activity by its new name', () => {
    setLiveChanges({
      ...base,
      version: 8,
      events: { ...base.events, 'd4-02': { title: '🍜 Afuri Ramen' } },
    });
    // d4-02 has card copy written for its old name in presentation.ts.
    expect(eventDisplay(getEvent('d4-02')!).title).toBe('Afuri Ramen');
  });
});
