// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { paths } from '../src/app/router';
import { RIPPLE_MS } from '../src/hooks/usePressedLink';
import { CalendarGrid } from '../src/features/schedule/CalendarGrid';
import { stampedDays } from '../src/features/schedule/calendar';
import { tripDates } from '../src/data/trip';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

const dayLinks = () => screen.getAllByRole('link');

describe('trip calendar', () => {
  it('links every trip day to its plan', () => {
    render(<CalendarGrid stamped={new Set()} today={null} />);
    expect(dayLinks().map((link) => link.getAttribute('href'))).toEqual(tripDates.map(paths.day));
  });

  it('stamps only the days that have passed, and tapping a day does not stamp it', () => {
    const stamped = stampedDays(new Date('2026-11-06T10:00:00+09:00'));
    const { container } = render(<CalendarGrid stamped={stamped} today="2026-11-06" />);
    expect(container.querySelectorAll('.hanko')).toHaveLength(4);
    const today = dayLinks()[4];
    expect(today.getAttribute('aria-current')).toBe('date');
    fireEvent.click(today);
    expect(container.querySelectorAll('.hanko')).toHaveLength(4);
  });

  it('ripples a tapped day and opens its plan once the ripple has played', () => {
    vi.useFakeTimers();
    const { container } = render(<CalendarGrid stamped={new Set()} today={null} />);
    const day = dayLinks()[2];
    fireEvent.click(day);
    expect(day.querySelector('.calendar-ripple')).not.toBeNull();
    expect(container.querySelectorAll('.calendar-ripple')).toHaveLength(1);
    expect(window.location.hash).toBe('');
    act(() => vi.advanceTimersByTime(RIPPLE_MS));
    expect(window.location.hash).toBe(paths.day(tripDates[2]));
    expect(container.querySelector('.calendar-ripple')).toBeNull();
  });

  it('leaves a tap with a modifier key to the browser', () => {
    render(<CalendarGrid stamped={new Set()} today={null} />);
    const day = dayLinks()[2];
    fireEvent.click(day, { ctrlKey: true });
    expect(day.querySelector('.calendar-ripple')).toBeNull();
  });

  it('opens the plan at once, with no ripple, when motion is reduced', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    render(<CalendarGrid stamped={new Set()} today={null} />);
    const day = dayLinks()[2];
    fireEvent.click(day);
    expect(window.location.hash).toBe(paths.day(tripDates[2]));
    expect(day.querySelector('.calendar-ripple')).toBeNull();
  });
});
