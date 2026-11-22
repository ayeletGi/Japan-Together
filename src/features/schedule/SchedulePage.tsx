import { Check, ChevronLeft, Plane, Share2 } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSheet } from '../../app/sheetContext';
import { DayGreeting } from '../../components/DayGreeting';
import { IsraelTime } from '../../components/IsraelTime';
import { Pill } from '../../components/Pill';
import { cityNameKey, cityTone } from '../../data/cities';
import { homebound, outbound } from '../../data/journeys';
import { tripDates, tripToday } from '../../data/trip';
import { useNow } from '../../hooks/useNow';
import { isTripMode } from '../../lib/tripMode';
import { stampedDays, tripRoute } from './calendar';
import { CalendarGrid } from './CalendarGrid';
import { HotelList } from './HotelList';
import './schedule.css';

/** "2026-11-02" → "2.11" */
const dotted = (date: string) => `${Number(date.slice(8, 10))}.${Number(date.slice(5, 7))}`;

/**
 * The whole trip on one screen to screenshot and send: a greeting for the hour in Japan, both
 * flights and the route, the calendar with city ribbons and hanko stamps on the days that have
 * passed (each day opens its plan), where we sleep, and how many days are behind us. The app opens here.
 */
export function SchedulePage({ focus }: { focus?: 'hotels' }) {
  const { t } = useTranslation();
  const { open } = useSheet();
  const now = useNow();
  const stamped = stampedDays(now);
  const today = isTripMode(now) ? tripToday(now) : null;

  useEffect(() => {
    if (focus === 'hotels') document.getElementById('hotels')?.scrollIntoView();
  }, [focus]);

  return (
    <div className="wrap schedule">
      <header className="schedule-head">
        <div>
          <DayGreeting now={now} />
          <h1>{t('schedule.title', { count: tripDates.length })}</h1>
        </div>
        <div className="schedule-flights">
          <span>
            <Plane size={14} aria-hidden="true" />
            {t('schedule.outbound', { number: outbound.number })} ·{' '}
            <bdi dir="ltr">{dotted(outbound.depart.date)}</bdi> ·{' '}
            <b className="num">{outbound.depart.clock}</b> {t('time.israelClock')}
          </span>
          <span>
            <Plane size={14} className="flip-ltr schedule-plane-back" aria-hidden="true" />
            {t('schedule.homebound', { number: homebound.number })} ·{' '}
            <bdi dir="ltr">{dotted(homebound.depart.date)}</bdi> ·{' '}
            <b className="num">{homebound.depart.clock}</b> {t('time.japanClock')}
            <IsraelTime date={homebound.depart.date} start={homebound.depart.clock} />
          </span>
        </div>
        <ul className="schedule-route" aria-label={t('schedule.route')}>
          {tripRoute().map((city, index) => (
            <li key={index}>
              {index > 0 && <ChevronLeft size={14} className="flip-ltr" aria-hidden="true" />}
              <Pill tone={cityTone[city]}>{t(cityNameKey[city])}</Pill>
            </li>
          ))}
        </ul>
      </header>

      <CalendarGrid stamped={stamped} today={today} />
      <HotelList />

      <div className="schedule-foot">
        <Pill tone="pink" icon={<Check size={13} aria-hidden="true" />}>
          <span className="num">
            {t('schedule.daysBehind', {
              count: stamped.size,
              ahead: tripDates.length - stamped.size,
            })}
          </span>
        </Pill>
        <button type="button" className="btn btn--small" onClick={() => open({ kind: 'export' })}>
          <Share2 size={15} aria-hidden="true" />
          {t('export.button')}
        </button>
      </div>
    </div>
  );
}
