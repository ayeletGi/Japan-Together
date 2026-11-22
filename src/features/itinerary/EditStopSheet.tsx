import { ChevronDown, ChevronUp, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSheet } from '../../app/sheetContext';
import { useToast } from '../../app/toastContext';
import { Sheet } from '../../components/Sheet';
import { useLiveVersion } from '../../data/live';
import { getDay } from '../../data/trip';
import { useSave } from '../../hooks/useSave';
import { useContentProps } from '../../i18n';
import {
  eventForm,
  forgetCode,
  mergeEventChange,
  saveEventChange,
  saveEventChanges,
  savedCode,
  swapTimes,
  undoLastChange,
  type EventForm,
} from '../../lib/liveEdit';
import { eventDisplay } from './eventDisplay';
import { Field, UnlockForm } from './LiveForm';
import { StopSheetHeader } from './StopSheet';
import { baseStops, type PlanStop } from './stops';
import { useDayPlan } from './useDayPlan';
import './live-edit.css';

/** Runs one save of the sheet; `after` only once it worked. */
type Run = (action: () => Promise<void>, done: string, after?: () => void) => Promise<void>;

/** ▲ / ▼: swaps times with the stop before or after; a 📌 stop says why it stays put. */
function MoveRow({ stop, busy, run }: { stop: PlanStop; busy: boolean; run: Run }) {
  const { t } = useTranslation();
  const toast = useToast();
  if (stop.pinned) return <p className="small-note live-pinned">{t('live.pinned')}</p>;

  const move = (direction: -1 | 1) => {
    // The shared plan's times, without this phone's own old edits.
    const day = getDay(stop.date);
    const changes = day && swapTimes(baseStops(day), stop.id, direction);
    if (!changes) toast(t(direction < 0 ? 'edit.first' : 'edit.last'));
    else void run(() => saveEventChanges(changes), t('live.moved'));
  };
  return (
    <div className="live-move" role="group" aria-label={t('live.move')}>
      <button
        type="button"
        className="btn btn--small"
        disabled={busy}
        onClick={() => move(-1)}
        aria-label={t('live.up')}
      >
        <ChevronUp size={18} aria-hidden="true" />
        {t('live.earlier')}
      </button>
      <button
        type="button"
        className="btn btn--small"
        disabled={busy}
        onClick={() => move(1)}
        aria-label={t('live.down')}
      >
        <ChevronDown size={18} aria-hidden="true" />
        {t('live.later')}
      </button>
    </div>
  );
}

/**
 * The activity's fields. Until something is typed, it follows the saved values (a change from the
 * other phone shows up); once something is typed, a refresh never wipes it.
 */
function EditForm({
  stop,
  busy,
  run,
  onClose,
}: {
  stop: PlanStop;
  busy: boolean;
  run: Run;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const content = useContentProps();
  const event = stop.event!;
  const fresh = eventForm(event, eventDisplay(event));
  const [state, setState] = useState({ before: fresh, form: fresh, typed: false });
  if (!state.typed && JSON.stringify(state.before) !== JSON.stringify(fresh)) {
    setState({ before: fresh, form: fresh, typed: false });
  }
  const { before, form } = state;
  const [unchanged, setUnchanged] = useState(false);
  const set = (field: keyof EventForm, value: string) => {
    setUnchanged(false);
    setState({ before, form: { ...form, [field]: value }, typed: true });
  };
  const text = (field: keyof EventForm, label: string, hint?: string, long = false) => (
    <Field label={label} hint={hint}>
      {(id) =>
        long ? (
          <textarea
            id={id}
            className="input"
            rows={3}
            value={form[field]}
            onChange={(e) => set(field, e.target.value)}
            {...content}
          />
        ) : (
          <input
            id={id}
            className="input"
            value={form[field]}
            onChange={(e) => set(field, e.target.value)}
            {...content}
          />
        )
      }
    </Field>
  );
  const clock = (field: 'time' | 'end', label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      {(id) => (
        <input
          id={id}
          type="time"
          className="input"
          dir="ltr"
          value={form[field]}
          onChange={(e) => set(field, e.target.value)}
        />
      )}
    </Field>
  );

  return (
    <form
      className="live-form"
      onSubmit={(submit) => {
        submit.preventDefault();
        const change = mergeEventChange(before, form);
        if (!change) setUnchanged(true);
        else void run(() => saveEventChange(event.id, change), t('live.saved'), onClose);
      }}
    >
      <div className="live-times">
        {clock('time', t('live.fields.time'), t('live.noTime'))}
        {clock('end', t('live.fields.end'))}
      </div>
      {text('displayTitle', t('live.fields.displayTitle'))}
      {text('displayDescription', t('live.fields.displayDescription'), undefined, true)}
      <details className="live-more">
        <summary>{t('live.more')}</summary>
        {text('place', t('live.fields.place'), t('live.placeHint'))}
        {text('title', t('live.fields.title'))}
        {text('note', t('live.fields.note'), undefined, true)}
      </details>
      {unchanged && (
        <p className="live-error" role="alert">
          {t('live.nothingChanged')}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
        {t('live.save')}
      </button>
    </form>
  );
}

/**
 * The quiet actions under the form: undo, take the stop out (asks first; not a 📌 one), lock this
 * phone.
 */
function EditFooter({
  stop,
  busy,
  run,
  onClose,
  onLock,
}: {
  stop: PlanStop;
  busy: boolean;
  run: Run;
  onClose: () => void;
  onLock: () => void;
}) {
  const { t } = useTranslation();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const key = stop.event!.id;

  if (confirmRemove) {
    return (
      <div className="live-confirm" role="group" aria-label={t('live.remove')}>
        <p>{t('live.removeAsk')}</p>
        <div className="row">
          <button
            type="button"
            className="btn btn--small btn--danger"
            disabled={busy}
            autoFocus
            onClick={() =>
              void run(() => saveEventChange(key, { removed: true }), t('live.removed'), onClose)
            }
          >
            {t('live.confirmRemove')}
          </button>
          <button type="button" className="btn btn--small" onClick={() => setConfirmRemove(false)}>
            {t('live.keep')}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="live-footer">
      <button
        type="button"
        className="text-link"
        disabled={busy}
        onClick={() => void run(() => undoLastChange({ kind: 'events', key }), t('live.undone'))}
      >
        <Undo2 size={14} aria-hidden="true" />
        {t('live.undo')}
      </button>
      {/* A 📌 stop is booked: its time can change, but it stays in the plan. */}
      {!stop.pinned && (
        <button
          type="button"
          className="text-link live-remove"
          disabled={busy}
          onClick={() => setConfirmRemove(true)}
        >
          {t('live.remove')}
        </button>
      )}
      <button
        type="button"
        className="text-link live-lock"
        onClick={() => {
          forgetCode();
          onLock();
        }}
      >
        {t('live.lock')}
      </button>
    </div>
  );
}

/**
 * ✏️ One stop of the day, opened for editing: move it earlier or later, change its time, card and
 * details, or take it out. Changes go to the live database (`src/data/live.ts`), so both phones
 * see them. Needs the personal code once per phone.
 */
export function EditStopSheet({ date, stopId }: { date: string; stopId: string }) {
  const { t } = useTranslation();
  const { close } = useSheet();
  // Redraws with every new copy, so moving uses the latest shared times.
  useLiveVersion();
  const stop = useDayPlan(date).stops.find((each) => each.id === stopId);
  const [unlocked, setUnlocked] = useState(() => !!savedCode());
  const [busy, setBusy] = useState(false);
  const save = useSave(() => setUnlocked(false));
  if (!stop?.event) return null;

  // A failed save says why in a toast and keeps the sheet open with what was typed; a wrong code
  // asks for it again instead.
  const run: Run = async (action, done, after) => {
    setBusy(true);
    const saved = await save(action, done);
    setBusy(false);
    if (saved) after?.();
  };

  return (
    <Sheet label={t('live.editStop', { title: stop.title })} onClose={close}>
      <StopSheetHeader stop={stop} onClose={close} />
      <div className="sheet-body">
        {!unlocked ? (
          <UnlockForm onUnlocked={() => setUnlocked(true)} />
        ) : (
          <>
            <MoveRow stop={stop} busy={busy} run={run} />
            <EditForm stop={stop} busy={busy} run={run} onClose={close} />
            <EditFooter
              stop={stop}
              busy={busy}
              run={run}
              onClose={close}
              onLock={() => setUnlocked(false)}
            />
          </>
        )}
      </div>
    </Sheet>
  );
}
