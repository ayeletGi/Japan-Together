import { Bus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SourceCheckNote } from '../../components/SourceCheckNote';
import { shuttleFor, type ShuttlePark, type ShuttleRun } from '../../data/shuttles';

const pad = (value: number) => String(value).padStart(2, '0');

/** The small letter on a run that serves one park only, like the hotel's red and blue minutes. */
function OnlyMark({ park }: { park: ShuttlePark }) {
  const { t } = useTranslation();
  return <sup className={`shuttle-only shuttle-only--${park}`}>{t(`shuttle.mark.${park}`)}</sup>;
}

/** Minutes past the hour; a plain number is a run that serves both parks. */
function Minutes({ runs }: { runs: (ShuttleRun | number)[] }) {
  return (
    <span className="shuttle-minutes" dir="ltr">
      {runs
        .map((run) => (typeof run === 'number' ? { minute: run } : run))
        .map((run, index) => (
          <span key={index}>
            {pad(run.minute)}
            {run.only && <OnlyMark park={run.only} />}
          </span>
        ))}
    </span>
  );
}

/** The hotel's full shuttle timetable, shown on the plan's shuttle stops. */
export function ShuttleTimetable({ eventId }: { eventId: string }) {
  const { t } = useTranslation();
  const timetable = shuttleFor(eventId);
  if (!timetable) return null;
  return (
    <section className="shuttle-timetable" aria-label={t('shuttle.title')}>
      <strong className="shuttle-title">
        <Bus size={16} aria-hidden="true" />
        {t('shuttle.title')}
      </strong>
      <table className="num">
        <thead>
          <tr>
            <th scope="col">{t('shuttle.hour')}</th>
            <th scope="col">{t('shuttle.fromHotel')}</th>
            <th scope="col">{t('shuttle.fromLand')}</th>
            <th scope="col">{t('shuttle.fromSea')}</th>
          </tr>
        </thead>
        <tbody>
          {timetable.hours.map((row) => (
            <tr key={row.hour}>
              <th scope="row">{pad(row.hour)}</th>
              <td>
                <Minutes runs={row.fromHotel} />
              </td>
              <td>
                <Minutes runs={row.fromLand} />
              </td>
              <td>
                <Minutes runs={row.fromSea} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small-note">
        <OnlyMark park="land" /> {t('shuttle.only.land')} · <OnlyMark park="sea" />{' '}
        {t('shuttle.only.sea')}
      </p>

      <strong className="shuttle-title">{t('shuttle.lastBus')}</strong>
      <table className="num">
        <thead>
          <tr>
            <th scope="col">{t('shuttle.close')}</th>
            <th scope="col">{t('shuttle.fromLand')}</th>
            <th scope="col">{t('shuttle.fromSea')}</th>
          </tr>
        </thead>
        <tbody>
          {timetable.lastBus.map((row) => (
            <tr key={row.close}>
              <th scope="row">{row.close}</th>
              <td>{row.land}</td>
              <td>{row.sea}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small-note">{t('shuttle.notes')}</p>
      <SourceCheckNote check={timetable.check} />
    </section>
  );
}
