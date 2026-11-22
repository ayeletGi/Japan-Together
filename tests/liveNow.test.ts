import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { dailyBudget } from '../src/data/dailyBudget';
import { restaurantForEvent } from '../src/data/dining';
import { setLiveChanges } from '../src/data/live';
import { routeFor } from '../src/data/routes';
import { days, getDay } from '../src/data/trip';
import { dayGroups } from '../src/lib/dailyBudget';

// Other tests run on a frozen copy of the live data (see vite.config.ts). These check the copy the
// app ships with now, so a change made during the trip can't leave a screen pointing at nothing.
beforeAll(() => {
  const live = JSON.parse(readFileSync('src/data/live-seed.json', 'utf8'));
  expect(setLiveChanges(live)).toBe(true);
});

describe('the live data the app ships with', () => {
  it('routes every leg to an activity still on that day', () => {
    for (const { date } of days)
      for (const segment of routeFor(date)?.segments ?? [])
        if (segment.eventId)
          expect(
            getDay(date)!.events.map((e) => e.id),
            segment.eventId,
          ).toContain(segment.eventId);
  });

  it('links the lunch we added on 5.11 to its restaurant', () => {
    const lunch = getDay('2026-11-05')!.events.find((e) => e.id === 'live-d5-babylon');
    expect(lunch).toBeDefined();
    expect(restaurantForEvent(lunch!.id)?.id).toBe('ain-soph-shinjuku');
  });

  it('pins money only to stops still on the day', () => {
    for (const day of dailyBudget) {
      const ids = getDay(day.date)!.events.map((e) => e.id);
      for (const line of dayGroups(day).flatMap((group) => group.lines))
        if (line.stop) expect(ids, line.stop).toContain(line.stop);
    }
  });
});
