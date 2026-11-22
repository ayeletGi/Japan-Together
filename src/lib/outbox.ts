import { entryProblem, isLiveKind } from '../../shared/liveSchema';
import { showLocally, type LiveKind } from '../data/live';
import { errorReason, LiveEditError, saveEntries } from './liveEdit';
import { loadJson, saveJson } from './storage';

/**
 * Saves that wait on this phone for signal. A save made offline shows at once and is kept here,
 * so it survives closing the app, and goes to the server, oldest first, once the phone is back
 * online. Only for entries that belong to one of us alone (a journal note), so a late send only
 * meets that person's own notes. The Worker doesn't check whose code wrote it, and one of us with
 * two phones could still have an old offline note land after a newer one from the other phone.
 */

const STORAGE_KEY = 'liveOutbox';

type Entries = Record<string, object | null>;

interface Waiting {
  kind: LiveKind;
  entries: Entries;
}

/** What waits, in order, each with the handle that keeps it on the screen meanwhile. */
let waiting: { save: Waiting; shown: { putBack: () => void } }[] = [];

const keep = () =>
  saveJson(
    STORAGE_KEY,
    waiting.map(({ save }) => save),
  );

const shownFor = (save: Waiting) => showLocally(save.kind, save.entries as never);

function hold(save: Waiting) {
  waiting.push({ save, shown: shownFor(save) });
}

/** A save kept on this phone from before, if it still reads as one the server would take. */
function isWaiting(value: unknown): value is Waiting {
  if (!value || typeof value !== 'object') return false;
  const { kind, entries } = value as Partial<Waiting>;
  if (!isLiveKind(kind) || !entries || typeof entries !== 'object') return false;
  return Object.entries(entries).every(
    ([key, data]) => data === null || entryProblem(kind, key, data) === null,
  );
}

let sending: Promise<void> | null = null;
/** Asked again while sending: signal may have come back after the attempt in flight failed. */
let again = false;

async function sendInOrder() {
  while (waiting.length) {
    const [first, ...later] = waiting;
    const sent = saveEntries(first.save.kind, first.save.entries as never);
    // Sending shows `first` again on top of everything; the newer saves behind it go back on top,
    // so a newer note (or its removal) never hides under an older one meanwhile.
    for (const each of later) {
      each.shown.putBack();
      each.shown = shownFor(each.save);
    }
    try {
      await sent;
    } catch (error) {
      // Only a save the server refused is dropped; anything else (no signal, a code to type
      // again, the server not ready) waits for the next try.
      if (!(error instanceof LiveEditError && error.refused)) return;
    }
    waiting.shift();
    first.shown.putBack();
    keep();
  }
}

/**
 * Sends what waits, oldest first. Stops at the first one that can't go yet and tries again next
 * time; one the server refuses is dropped, as it never will take it.
 * Asked while sending, it goes once more after.
 */
export function sendWaiting(): Promise<void> {
  if (sending) {
    again = true;
    return sending;
  }
  sending = (async () => {
    do {
      again = false;
      await sendInOrder();
    } while (again);
  })().finally(() => {
    sending = null;
  });
  return sending;
}

/**
 * Saves entries now, or, without signal, keeps them on this phone to send later. Behind other
 * waiting saves it waits too, so they reach the server in the order they were made. Any other
 * failure (a wrong code) is thrown as by `saveEntries`.
 */
export async function saveOrWait(kind: LiveKind, entries: Entries): Promise<'saved' | 'waiting'> {
  if (!waiting.length) {
    try {
      await saveEntries(kind, entries as never);
      return 'saved';
    } catch (error) {
      if (errorReason(error) !== 'offline') throw error;
    }
  }
  hold({ kind, entries });
  keep();
  void sendWaiting();
  return 'waiting';
}

let started = false;

/** Shows what waited from before the app was closed, and sends it whenever there is signal. */
export function startOutbox(): void {
  if (started) return;
  started = true;
  const stored = loadJson<unknown>(STORAGE_KEY);
  if (Array.isArray(stored)) for (const save of stored.filter(isWaiting)) hold(save);
  const sendIfShown = () => {
    if (document.visibilityState === 'visible') void sendWaiting();
  };
  window.addEventListener('online', sendIfShown);
  document.addEventListener('visibilitychange', sendIfShown);
  void sendWaiting();
}

/** For tests: forget everything waiting, on screen and on this phone. */
export function resetOutbox(): void {
  for (const { shown } of waiting) shown.putBack();
  waiting = [];
  keep();
}
