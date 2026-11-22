import { JOURNAL_MAX, journalKey, type JournalMood } from '../../shared/liveSchema';
import type { Traveller } from '../data/budget';
import type { JournalNote } from '../data/live';

/** A stop's notes, the first written first. */
export const stopNotes = (journal: Record<string, JournalNote>, stop: string): JournalNote[] =>
  Object.values(journal)
    .filter((note) => note.stop === stop)
    .sort((a, b) => a.at - b.at);

/** The note to save, keyed by stop and writer, or null when nothing was written. */
export function journalEntry(
  stop: { id: string; date: string },
  who: Traveller,
  text: string,
  mood: JournalMood | '',
  now = Date.now(),
): [string, JournalNote] | null {
  const clean = text.trim().slice(0, JOURNAL_MAX);
  if (!clean) return null;
  return [
    journalKey(stop.id, who),
    { stop: stop.id, date: stop.date, who, text: clean, mood, at: now },
  ];
}
