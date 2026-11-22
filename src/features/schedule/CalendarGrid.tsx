import {
  Castle,
  Gamepad2,
  Moon,
  Plane,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Trees,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { paths } from '../../app/router';
import { Hanko } from '../../components/Hanko';
import { KimonoIcon } from '../../components/icons';
import { RIPPLE_MS, usePressedLink } from '../../hooks/usePressedLink';
import { calendarDays, type CellIcon } from '../../data/calendarDays';
import { cityNameKey, cityTone } from '../../data/cities';
import { useLanguage } from '../../i18n';
import { dayOfMonth, formatDayMonth, formatWeekdayLetter } from '../../lib/dates';
import { calendarWeeks, citySpans, homeCity, isReturn, weekRibbons } from './calendar';

const cellIcons: Record<CellIcon, LucideIcon> = {
  plane: Plane,
  art: Sparkles,
  train: TrainFront,
  park: Trees,
  moon: Moon,
  kimono: KimonoIcon,
  game: Gamepad2,
  shop: ShoppingBag,
  castle: Castle,
};

/**
 * Three week rows, Sunday to Saturday. Each trip day shows its main thing and at most two extra
 * lines; under each week, city ribbons in the city colours. Days that have passed carry the red
 * 済 hanko. Tapping a day ripples pink, then opens its plan.
 */
export function CalendarGrid({ stamped, today }: { stamped: Set<string>; today: string | null }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const spans = citySpans();
  const weeks = calendarWeeks();
  const { pressed, onClick } = usePressedLink();
  return (
    <div className="calendar card" role="group" aria-label={t('schedule.calendarLabel')}>
      <div className="calendar-head" aria-hidden="true">
        {weeks[0].map((date) => (
          <span key={date}>{formatWeekdayLetter(date, lang)}</span>
        ))}
      </div>
      {weeks.map((week) => (
        <div className="calendar-week" key={week[0]}>
          {week.map((date, index) => {
            const column = { gridColumn: `${index * 2 + 1} / span 2` };
            const cell = calendarDays[date];
            if (!cell)
              return (
                <span key={date} className="calendar-cell is-off" style={column}>
                  <b className="num">{dayOfMonth(date)}</b>
                </span>
              );
            const Icon = cellIcons[cell.icon];
            const home = homeCity(date, spans);
            const dayTrip =
              cell.main !== 'move' &&
              cell.city !== 'flight' &&
              home !== undefined &&
              home !== 'flight' &&
              home !== cell.city;
            const done = stamped.has(date);
            const main =
              cell.main === 'move'
                ? t(isReturn(cell.city, date) ? 'schedule.moveBack' : 'schedule.moveTo', {
                    city: t(cityNameKey[cell.city]),
                  })
                : cell.main[lang];
            const href = paths.day(date);
            return (
              <a
                key={date}
                href={href}
                onClick={onClick}
                className={`calendar-cell${date === today ? ' is-today' : ''}`}
                style={column}
                data-city={cell.city}
                aria-current={date === today ? 'date' : undefined}
                aria-label={t(done ? 'schedule.cellDone' : 'schedule.cell', {
                  date: formatDayMonth(date, lang),
                  main,
                })}
              >
                {pressed === href && (
                  <span
                    className="calendar-ripple"
                    style={{ animationDuration: `${RIPPLE_MS}ms` }}
                    aria-hidden="true"
                  />
                )}
                {done && <Hanko />}
                <b className="num">{dayOfMonth(date)}</b>
                <Icon size={16} className="calendar-icon" aria-hidden="true" />
                <span className="calendar-main">{main}</span>
                {cell.extra?.map((line) => (
                  <span key={line.en} className="calendar-extra">
                    {line[lang]}
                  </span>
                ))}
                {dayTrip && (
                  <span className="calendar-trip">
                    {t('schedule.dayTrip', { city: t(cityNameKey[cell.city]) })}
                  </span>
                )}
              </a>
            );
          })}
          {weekRibbons(week[0], spans).map((ribbon) => (
            <span
              key={`${ribbon.city}-${ribbon.columnStart}`}
              className={`calendar-ribbon tone-${cityTone[ribbon.city]}${ribbon.roundStart ? ' is-start' : ''}${ribbon.roundEnd ? ' is-end' : ''}`}
              style={{ gridColumn: `${ribbon.columnStart} / ${ribbon.columnEnd}` }}
              aria-hidden="true"
            >
              {ribbon.labelled && t(cityNameKey[ribbon.city])}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
