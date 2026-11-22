import { describe, expect, it } from 'vitest';
import { journeyFor } from '../src/data/journeys';
import { tickets } from '../src/data/tickets';

describe('journeys', () => {
  it('has the daytime train to Tokyo on 11.11 on the Fuji side after the SmartEX changes', () => {
    expect(journeyFor('d11-04')).toMatchObject({
      number: 'NOZOMI 406',
      depart: { date: '2026-11-11', clock: '13:39', place: 'Shin-Osaka' },
      arrive: { date: '2026-11-11', clock: '15:58', place: 'Shinagawa' },
    });
    // Mt Fuji is on the D/E side of the car in both directions.
    expect(journeyFor('d11-04')?.seats).toMatch(/14D.*14E|14E.*14D/);
  });

  // Train tickets are built from their journeys, so a booking change is one edit.
  it('builds each Shinkansen ticket from its journey', () => {
    const train = (id: string) => tickets.find((ticket) => ticket.id === id);
    expect(train('nozomi-53')).toMatchObject({
      title: 'NOZOMI 53 · Shinagawa → Shin-Kobe',
      date: '2026-11-05',
      eventIds: ['d5-03'],
      when: '5.11 · 17:19–19:53',
      quantity: 'אושר לשתיכן · קרון 14, 10D/10E',
    });
    expect(train('nozomi-406')).toMatchObject({
      title: 'NOZOMI 406 · Shin-Osaka → Shinagawa',
      date: '2026-11-11',
      eventIds: ['d11-04'],
      when: '11.11 · 13:39–15:58',
      quantity: 'אושר לשתיכן · קרון 3, 14D/14E',
    });
  });
});
