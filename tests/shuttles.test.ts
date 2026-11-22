import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { shuttleFor } from '../src/data/shuttles';
import { allEvents } from '../src/data/trip';
import { ShuttleTimetable } from '../src/features/itinerary/ShuttleTimetable';
import '../src/i18n';

const render = (eventId: string) =>
  renderToStaticMarkup(React.createElement(ShuttleTimetable, { eventId }));

describe('hotel shuttle timetable', () => {
  it('belongs to every shuttle stop of the plan', () => {
    const shuttles = allEvents.filter((event) => event.id.startsWith('shuttle'));
    expect(shuttles.map((event) => event.id).sort()).toEqual([
      'shuttle-back-16',
      'shuttle-back-17',
      'shuttle-to-disney-16',
      'shuttle-to-disney-17',
    ]);
    for (const event of shuttles) expect(shuttleFor(event.id)).toBeDefined();
  });

  it('lists hours in order with minutes 0–59, in order within each hour', () => {
    const { hours } = shuttleFor('shuttle-to-disney-16')!;
    expect(hours.map((row) => row.hour)).toEqual([...Array(17).keys()].map((n) => n + 7));
    for (const row of hours) {
      for (const minutes of [row.fromHotel.map((run) => run.minute), row.fromLand, row.fromSea]) {
        expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
        expect(minutes.every((minute) => minute >= 0 && minute < 60)).toBe(true);
      }
    }
  });

  it('shows the first bus, the one-park runs and the last bus by closing time', () => {
    const html = render('shuttle-back-16');
    expect(html).toContain('לוח השאטלים של המלון');
    expect(html).toContain('<th scope="row">07</th>');
    expect(html).toContain('shuttle-only--land');
    expect(html).toContain('shuttle-only--sea');
    expect(html).toContain('23:05');
    expect(html).toContain('https://www.oriental-hotel.co.jp/access/timeshuttle/');
  });

  it('stays away from stops that are not a shuttle', () => {
    expect(shuttleFor('d16-01')).toBeUndefined();
    expect(render('d16-01')).toBe('');
  });
});
