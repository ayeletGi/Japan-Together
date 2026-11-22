import { Check, ChevronDown, Footprints } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSheet } from '../../app/sheetContext';
import { IsraelTime } from '../../components/IsraelTime';
import { useContentProps } from '../../i18n';
import { StopTime } from './PlanRow';
import { splitDuration, type NextUp } from './progress';

/** "בעוד 2 ש׳ ו־45 דק׳" */
function useIn() {
  const { t } = useTranslation();
  return (total: number) => {
    const { days, hours, minutes } = splitDuration(total);
    if (days === 1) return hours ? t('nextUp.inDayHours', { hours }) : t('nextUp.inDay');
    if (days) return t('nextUp.inDays', { days });
    if (!hours) return t('nextUp.inMinutes', { minutes });
    if (!minutes) return t('nextUp.inHours', { hours });
    return t('nextUp.inHoursMinutes', { hours, minutes });
  };
}

/** The rally's map on a finished day: folded away, and the "day complete" line opens it. */
export interface MapFold {
  open: boolean;
  toggle: () => void;
}

/** When every stop is stamped: the day is done. */
function DayComplete({ map }: { map?: MapFold }) {
  const { t } = useTranslation();
  const summary = (
    <>
      <span className="next-up-icon">
        <Check size={18} aria-hidden="true" />
      </span>
      <span className="next-up-text">
        <strong>{t('nextUp.complete')}</strong>
      </span>
    </>
  );
  return (
    <div className="next-up next-up--done">
      {map ? (
        <button
          type="button"
          className="next-up-fold"
          aria-expanded={map.open}
          aria-label={`${t('nextUp.complete')} ${t(map.open ? 'nextUp.hideMap' : 'nextUp.showMap')}`}
          onClick={map.toggle}
        >
          {summary}
          <ChevronDown size={16} className="next-up-chevron" aria-hidden="true" />
        </button>
      ) : (
        summary
      )}
    </div>
  );
}

/**
 * The status line at the foot of the stamp rally, on every day with stops: when to leave for the
 * next stop (while it is not yet time to go), else which stop is next, or "day complete". Tapping a
 * next stop opens its sheet; tapping "day complete" folds or opens the map (`map`).
 */
export function NextUpLine({
  date,
  next,
  map,
}: {
  date: string;
  next: NextUp | null;
  map?: MapFold;
}) {
  const { t } = useTranslation();
  const { open } = useSheet();
  const inTime = useIn();
  const content = useContentProps();
  if (!next) return null;
  if (next.kind === 'done') return <DayComplete map={map} />;
  const { stop } = next;
  return (
    <button
      type="button"
      className="next-up"
      onClick={() => open({ kind: 'stop', date, stopId: stop.id })}
    >
      <span className="next-up-icon">
        <Footprints size={18} aria-hidden="true" />
      </span>
      {next.kind === 'leave' ? (
        <span className="next-up-text">
          <small className="next-up-kicker">
            {t(
              next.leave.from === 'hotel' || next.leave.from === 'shuttle'
                ? 'nextUp.leaveHotelIn'
                : 'nextUp.leaveIn',
              { in: inTime(next.inMinutes) },
            )}
            {next.leave.estimate && ` ${t('leave.estimate')}`}
          </small>
          <strong>
            <span className="num">{next.leave.leave}</span> · {t('nextUp.to')}
            <bdi {...content}>{stop.name}</bdi>
          </strong>
          <small>
            <IsraelTime date={date} start={next.leave.leave} variant="bare" /> ·{' '}
            {t('nextUp.arriveBy')} <span className="num">{next.leave.arriveBy}</span>
            <IsraelTime date={date} start={next.leave.arriveBy} />
          </small>
        </span>
      ) : (
        <span className="next-up-text">
          <strong>
            {t('nextUp.next')}
            <bdi {...content}>{stop.name}</bdi>
          </strong>
          <small>
            <StopTime stop={stop} />
          </small>
        </span>
      )}
    </button>
  );
}
