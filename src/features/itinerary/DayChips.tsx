import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { TripCountdown } from '../../components/TripCountdown';
import { paths } from '../../app/router';
import { getDay, tripDates } from '../../data/trip';
import { placeName, useLanguage } from '../../i18n';
import { dayOfMonth, formatDayMonth, formatWeekdayLetter } from '../../lib/dates';
import { DoneTick } from './DoneTick';

/**
 * All 17 days as a row of chips; the chosen one is pink and scrolled into view. `all` adds a
 * first "every day" chip (Discover), chosen when no day is. `countdown` (Today) puts a small
 * "in 17 days" above the first day's chip until the trip. `done` (Today) puts a small green ✓ on the
 * corner of each day that is over, clear of its number.
 */
export function DayChips({
  selected,
  href = paths.day,
  label,
  all,
  countdown,
  done,
}: {
  selected?: string;
  href?: (date: string) => string;
  label?: string;
  all?: { href: string; label: string };
  countdown?: boolean;
  done?: (date: string) => boolean;
}) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const row = useRef<HTMLElement>(null);

  useEffect(() => {
    row.current
      ?.querySelector('[aria-current="date"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [selected]);

  return (
    <nav className="day-chips" aria-label={label ?? t('today.pickDay')} ref={row}>
      {all && (
        <a
          href={all.href}
          className="day-chip day-chip--all"
          aria-current={selected ? undefined : 'date'}
        >
          {all.label}
        </a>
      )}
      {tripDates.map((date, index) => {
        const over = done?.(date) ?? false;
        const name = `${formatDayMonth(date, lang)} · ${placeName(getDay(date)?.city ?? '', t)}`;
        return (
          <a
            key={date}
            href={href(date)}
            className={`day-chip${over ? ' is-done' : ''}`}
            aria-current={date === selected ? 'date' : undefined}
            aria-label={over ? `${name} · ${t('plan.dayDone')}` : name}
          >
            <span>{formatWeekdayLetter(date, lang)}</span>
            <b className="num">{dayOfMonth(date)}</b>
            {over && <DoneTick />}
            {countdown && index === 0 && <TripCountdown />}
          </a>
        );
      })}
    </nav>
  );
}
