import { PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSheet } from '../../app/sheetContext';
import { useLiveChanges } from '../../data/live';
import { useContentProps } from '../../i18n';
import { stopNotes } from '../../lib/journal';
import { savedWho } from '../../lib/liveEdit';
import type { PlanStop } from './stops';
import './journal.css';

/**
 * Our journal under a stop: what each of us wrote on how it went, folded by default so the
 * day's plan stays short. Once the stop is behind us there is "How was it?" to write; my own
 * note opens again to change it.
 */
export function StopJournal({ stop, canWrite }: { stop: PlanStop; canWrite: boolean }) {
  const { t } = useTranslation();
  const { open } = useSheet();
  const content = useContentProps();
  const notes = stopNotes(useLiveChanges().journal, stop.id).map((note) => ({
    ...note,
    name: t(`journal.names.${note.who}`),
  }));
  const me = savedWho();
  if (!notes.length && !canWrite) return null;
  const write = () => open({ kind: 'journal', date: stop.date, stopId: stop.id });

  return (
    <div className="stop-journal">
      {notes.length > 0 && (
        <details className="journal-notes">
          <summary>
            {t('journal.notesBy', {
              names: notes.map(({ name, mood }) => (mood ? `${name} ${mood}` : name)).join(' · '),
            })}
          </summary>
          {notes.map(({ name, ...note }) => {
            // The mood is read out here as in the summary: it is part of what she wrote.
            const body = (
              <>
                <span className="journal-who">
                  {name}
                  {note.mood && ` ${note.mood}`}
                </span>
                <bdi className="journal-text" {...content}>
                  {note.text}
                </bdi>
              </>
            );
            const className = `journal-note is-${note.who}`;
            return note.who === me ? (
              <button
                key={note.who}
                type="button"
                className={className}
                aria-label={t('journal.edit', { name })}
                onClick={write}
              >
                {body}
              </button>
            ) : (
              <p key={note.who} className={className}>
                {body}
              </p>
            );
          })}
        </details>
      )}
      {canWrite && !notes.some((note) => note.who === me) && (
        <button
          type="button"
          className="journal-ask"
          aria-label={t('journal.askAbout', { title: stop.title })}
          onClick={write}
        >
          <PenLine size={13} aria-hidden="true" />
          {t('journal.ask')}
        </button>
      )}
    </div>
  );
}
