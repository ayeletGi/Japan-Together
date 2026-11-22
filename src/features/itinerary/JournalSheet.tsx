import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  isTraveller,
  JOURNAL_MAX,
  journalKey,
  JOURNAL_MOODS,
  type JournalMood,
} from '../../../shared/liveSchema';
import { useSheet } from '../../app/sheetContext';
import { useToast } from '../../app/toastContext';
import { Sheet, SheetHeader } from '../../components/Sheet';
import type { Traveller } from '../../data/budget';
import { useLiveChanges } from '../../data/live';
import { useContentProps } from '../../i18n';
import { journalEntry } from '../../lib/journal';
import { errorReason, fetchWho, savedCode, savedWho, type LiveError } from '../../lib/liveEdit';
import { saveOrWait } from '../../lib/outbox';
import { Field, UnlockForm } from './LiveForm';
import { useDayPlan } from './useDayPlan';
import './journal.css';

/** Writing (or changing) my own note on how a stop went. */
function JournalForm({
  stop,
  who,
  onLocked,
}: {
  stop: { id: string; date: string };
  who: Traveller;
  /** The saved code was refused: ask for it again. */
  onLocked: () => void;
}) {
  const { t } = useTranslation();
  const { close } = useSheet();
  const toast = useToast();
  const content = useContentProps();
  const mine = useLiveChanges().journal[journalKey(stop.id, who)];
  const [form, setForm] = useState<{ text: string; mood: JournalMood | '' }>({
    text: mine?.text ?? '',
    mood: mine?.mood ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (note: ReturnType<typeof journalEntry> | 'remove') => {
    const entries =
      note === 'remove' ? { [journalKey(stop.id, who)]: null } : note && { [note[0]]: note[1] };
    if (!entries) return;
    setBusy(true);
    setError(null);
    try {
      const result = await saveOrWait('journal', entries);
      close();
      // A removal that has to wait says so, like a note that waits.
      toast(t(note === 'remove' && result === 'saved' ? 'journal.removed' : `journal.${result}`));
    } catch (failure) {
      const reason = errorReason(failure);
      if (reason === 'wrong') onLocked();
      else setError(t(`live.errors.${reason}`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="live-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save(journalEntry(stop, who, form.text, form.mood));
      }}
    >
      <fieldset className="journal-moods" disabled={busy}>
        <legend className="muted">{t('journal.mood')}</legend>
        {(['', ...JOURNAL_MOODS] as const).map((mood) => (
          <button
            key={mood || 'none'}
            type="button"
            className="journal-mood"
            aria-pressed={form.mood === mood}
            onClick={() => setForm({ ...form, mood })}
          >
            {mood || t('journal.noMood')}
          </button>
        ))}
      </fieldset>
      <Field label={t('journal.text')}>
        {(id) => (
          <textarea
            id={id}
            className="input"
            rows={3}
            maxLength={JOURNAL_MAX}
            placeholder={t('journal.placeholder')}
            value={form.text}
            onChange={(event) => setForm({ ...form, text: event.target.value })}
            disabled={busy}
            data-autofocus
            required
            {...content}
          />
        )}
      </Field>
      {error && (
        <p className="live-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
        {t('journal.save')}
      </button>
      {mine && (
        <button
          type="button"
          className="btn btn--wide"
          disabled={busy}
          onClick={() => void save('remove')}
        >
          {t('journal.remove')}
        </button>
      )}
    </form>
  );
}

/**
 * "How was it?" for one stop: a sentence or two and a mood, for each of us. It needs the personal
 * code once, like every change; without signal the note waits on this phone (`saveOrWait`).
 */
export function JournalSheet({ date, stopId }: { date: string; stopId: string }) {
  const { t } = useTranslation();
  const { close } = useSheet();
  const content = useContentProps();
  const stop = useDayPlan(date).stops.find((each) => each.id === stopId);
  const [unlocked, setUnlocked] = useState(() => !!savedCode());
  const [who, setWho] = useState(savedWho);
  const [whoFailure, setWhoFailure] = useState<LiveError | null>(null);

  // A code saved before the server said whose it is: ask, and again when signal comes back. A
  // wrong code is forgotten by `fetchWho`, so the code is asked for again.
  useEffect(() => {
    if (!unlocked || who) return;
    let gone = false;
    const ask = () =>
      fetchWho().then(setWho, (failure: unknown) => {
        if (gone) return;
        const reason = errorReason(failure);
        if (reason === 'wrong') setUnlocked(false);
        else setWhoFailure(reason);
      });
    void ask();
    window.addEventListener('online', ask);
    return () => {
      gone = true;
      window.removeEventListener('online', ask);
    };
  }, [unlocked, who]);

  if (!stop) return null;
  return (
    <Sheet label={t('journal.title')} onClose={close}>
      <SheetHeader
        kicker={<bdi {...content}>{stop.title}</bdi>}
        title={t('journal.title')}
        onClose={close}
      />
      <div className="sheet-body">
        {!unlocked ? (
          <UnlockForm
            onUnlocked={() => {
              setWho(savedWho());
              setUnlocked(true);
            }}
          />
        ) : isTraveller(who) ? (
          <JournalForm stop={stop} who={who} onLocked={() => setUnlocked(false)} />
        ) : who ? (
          <p className="muted">{t('journal.onlyUs')}</p>
        ) : (
          // Without signal (or with the server down) it can't say whose the code is yet.
          whoFailure && <p className="muted">{t(`live.errors.${whoFailure}`)}</p>
        )}
      </div>
    </Sheet>
  );
}
