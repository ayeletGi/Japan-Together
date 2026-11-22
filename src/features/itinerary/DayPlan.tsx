import { MapPin, Pencil, Plus, Share2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { paths } from '../../app/router';
import { useSheet } from '../../app/sheetContext';
import { useToast } from '../../app/toastContext';
import { SectionTitle } from '../../components/SectionTitle';
import { useYenRate } from '../yen/rate';
import { hasEdits } from './planEdits';
import { PlanRow } from './PlanRow';
import { stopStateOn, type DayClock } from './progress';
import { StopJournal } from './StopJournal';
import { useDayPlan } from './useDayPlan';
import './plan-edit.css';

/**
 * "The day's plan": the timeline of stops, each with its stamp (inked once the cat reaches it), and
 * past / now / next states as the day goes (done stops are greyed and struck through). Each stop of
 * the plan has its own ✏️, which opens it for editing (for both of us). A day that is over (ticked ✓
 * in the day chips) closes its editing: one "Edit" button by the title opens the ✏️s and "add"
 * again.
 */
export function DayPlan({
  date,
  clock,
  reached,
  onStamp,
}: {
  date: string;
  /** Where the day stands, for each stop's done / now / next state. */
  clock: DayClock;
  /** How many stops the cat has reached; those are stamped. */
  reached: number;
  /** Before the trip: tapping a stop's stamp collects it (and every stamp before it). */
  onStamp?: (index: number) => void;
}) {
  const { t } = useTranslation();
  const { open } = useSheet();
  const toast = useToast();
  const { stops, edits, reset } = useDayPlan(date);
  const { rate } = useYenRate();
  // DayPage keys this by date, so the lock closes again on every finished day.
  const [unlocked, setUnlocked] = useState(false);
  const over = clock.kind === 'past';
  const editable = !over || unlocked;

  return (
    <section className="day-plan" aria-labelledby="plan-title">
      <SectionTitle
        id="plan-title"
        action={
          <span className="row">
            {over && (
              <button
                type="button"
                className={`btn btn--small${unlocked ? ' btn--primary' : ''}`}
                // The label itself says the state (Edit / Done), so no aria-pressed on top of it.
                onClick={() => setUnlocked((was) => !was)}
              >
                <Pencil size={16} aria-hidden="true" />
                {t(unlocked ? 'edit.done' : 'edit.start')}
              </button>
            )}
            <button
              type="button"
              className="btn btn--small"
              onClick={() => open({ kind: 'export', date })}
            >
              <Share2 size={16} aria-hidden="true" />
              {t('export.button')}
            </button>
            <a className="btn btn--small" href={paths.route(date)}>
              <MapPin size={16} aria-hidden="true" />
              {t('plan.route')}
            </a>
          </span>
        }
      >
        {t('plan.title')}
      </SectionTitle>
      {over && (
        <p className="plan-over muted">{t(unlocked ? 'plan.overOpen' : 'plan.overLocked')}</p>
      )}
      <ol className="plan-list">
        {stops.map((stop, index) => (
          <PlanRow
            key={stop.id}
            stop={stop}
            ilsPerJpy={rate.ilsPerJpy}
            stamped={index < reached}
            onStamp={onStamp && (() => onStamp(index))}
            state={stopStateOn(stops, index, clock)}
            onOpen={() => open({ kind: 'stop', date, stopId: stop.id })}
            // 📌 stops can't be moved, but their time and details can still change.
            onEdit={
              editable && stop.event
                ? () => open({ kind: 'edit', date, stopId: stop.id })
                : undefined
            }
          >
            {/* Once the cat has reached a stop, there is something to write about it. */}
            <StopJournal stop={stop} canWrite={index < reached} />
          </PlanRow>
        ))}
      </ol>
      {editable && (
        <div className="row plan-edit-footer">
          {/* An empty stamp at the end of the path: a quiet way in, not another big card. */}
          <button type="button" className="plan-add" onClick={() => open({ kind: 'add', date })}>
            <span className="plan-stamp" aria-hidden="true">
              <Plus size={16} strokeWidth={2.2} />
            </span>
            {t('edit.add')}
          </button>
          {hasEdits(edits) && (
            <button
              type="button"
              className="btn btn--small"
              onClick={() => {
                reset();
                toast(t('edit.resetDone'));
              }}
            >
              {t('edit.reset')}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
