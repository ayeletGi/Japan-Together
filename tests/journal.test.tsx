// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entryProblem } from '../shared/liveSchema';
import { SheetContext, type SheetContent } from '../src/app/sheetContext';
import { ToastContext } from '../src/app/toastContext';
import { liveChanges, setLiveChanges, type JournalNote, type LiveChanges } from '../src/data/live';
import seed from '../src/data/live-seed.json';
import { getDay } from '../src/data/trip';
import { DayPlan } from '../src/features/itinerary/DayPlan';
import { JournalSheet } from '../src/features/itinerary/JournalSheet';
import { baseStops } from '../src/features/itinerary/stops';
import i18n from '../src/i18n';
import { journalEntry, stopNotes } from '../src/lib/journal';
import { resetOutbox, saveOrWait, sendWaiting, startOutbox } from '../src/lib/outbox';
import { loadJson, saveJson } from '../src/lib/storage';

const DAY = '2026-11-03';
const CODE = '246810';
const base = seed as unknown as LiveChanges;
const stops = () => baseStops(getDay(DAY)!);
const note = (who: 'ayelet' | 'flora', text: string, at: number): JournalNote => ({
  stop: stops()[0].id,
  date: DAY,
  who,
  text,
  mood: '',
  at,
});

/**
 * A tiny copy of worker/index.ts for journal notes: one code, a version, `refuse` for a 400 and
 * `broken` for a 500 (the table not there yet).
 */
function fakeServer() {
  const state: LiveChanges = structuredClone({ ...base, version: base.version + 100 });
  const control = { refuse: false, broken: false, gate: Promise.resolve() };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const path = new URL(input).pathname.replace(/^\/api/, '');
      const reply = (value: unknown, status = 200) =>
        new Response(JSON.stringify(value), { status });
      if (path === '/changes') return reply(state);
      const auth = (init.headers as Record<string, string>).Authorization;
      if (auth !== `Bearer ${CODE}`) return reply({ error: 'wrong code' }, 401);
      if (path === '/me') return reply({ who: 'ayelet' });
      if (control.refuse) return reply({ error: 'bad entry' }, 400);
      if (control.broken) return reply({ error: 'server error' }, 500);
      await control.gate;
      const { changes } = JSON.parse(String(init.body)) as {
        changes: { key: string; data: JournalNote | null }[];
      };
      for (const { key, data } of changes) {
        if (data) state.journal[key] = data;
        else delete state.journal[key];
      }
      state.version += 1;
      return reply({ version: state.version });
    }),
  );
  return { state, control };
}

const online = (value: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
const unlock = () => {
  saveJson('liveCode', CODE);
  saveJson('liveWho', 'ayelet');
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  resetOutbox();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setLiveChanges({ ...base, version: -1 });
});

describe('journal notes', () => {
  it('are keyed by stop and writer, trimmed, and nothing when empty', () => {
    const stop = { id: 'd3-05', date: DAY };
    expect(journalEntry(stop, 'flora', '  So good  ', '😋', 5)).toEqual([
      'd3-05:flora',
      { stop: 'd3-05', date: DAY, who: 'flora', text: 'So good', mood: '😋', at: 5 },
    ]);
    expect(journalEntry(stop, 'flora', '   ', '')).toBeNull();
    expect(journalEntry(stop, 'flora', 'x'.repeat(600), '')![1].text).toHaveLength(500);
  });

  it('list a stop’s notes, the first written first', () => {
    const journal = {
      [`${stops()[0].id}:flora`]: note('flora', 'second', 2),
      [`${stops()[0].id}:ayelet`]: note('ayelet', 'first', 1),
      'other:ayelet': { ...note('ayelet', 'elsewhere', 0), stop: 'other' },
    };
    expect(stopNotes(journal, stops()[0].id).map((each) => each.text)).toEqual(['first', 'second']);
  });

  it('must sit under their own stop and writer', () => {
    const data = note('flora', 'Lovely', 1);
    expect(entryProblem('journal', `${data.stop}:flora`, data)).toBeNull();
    expect(entryProblem('journal', `${data.stop}:ayelet`, data)).toMatch(/keyed/);
    expect(entryProblem('journal', `${data.stop}:flora`, { ...data, mood: '🙃' })).toBe('bad mood');
  });
});

describe('saving without signal', () => {
  it('keeps the note on this phone and sends it once back online', async () => {
    const { state } = fakeServer();
    unlock();
    online(false);
    const [key, data] = journalEntry(stops()[0], 'ayelet', 'On the bus', '')!;
    expect(await saveOrWait('journal', { [key]: data })).toBe('waiting');
    expect(liveChanges().journal[key]?.text).toBe('On the bus');
    expect(loadJson<unknown[]>('liveOutbox')).toHaveLength(1);

    online(true);
    await sendWaiting();
    expect(state.journal[key]?.text).toBe('On the bus');
    expect(loadJson<unknown[]>('liveOutbox')).toEqual([]);
    expect(liveChanges().journal[key]?.text).toBe('On the bus');
  });

  it('waits behind earlier notes, so they arrive in order', async () => {
    const { state } = fakeServer();
    unlock();
    online(false);
    const [key, first] = journalEntry(stops()[0], 'ayelet', 'First try', '')!;
    await saveOrWait('journal', { [key]: first });
    online(true);
    // Back online, but the earlier note hasn't gone yet: this one waits behind it.
    const pending = saveOrWait('journal', { [key]: { ...first, text: 'Second try' } });
    expect(await pending).toBe('waiting');
    await sendWaiting();
    expect(state.journal[key]?.text).toBe('Second try');
  });

  it('keeps a newer waiting note on top while an older one is being sent', async () => {
    const { state, control } = fakeServer();
    unlock();
    online(false);
    const [key, first] = journalEntry(stops()[0], 'ayelet', 'Older', '')!;
    await saveOrWait('journal', { [key]: first });
    await saveOrWait('journal', { [key]: null });
    await sendWaiting(); // let the tries made offline finish
    expect(liveChanges().journal[key]).toBeUndefined();

    let open = () => {};
    control.gate = new Promise((resolve) => (open = resolve));
    online(true);
    const sending = sendWaiting();
    // The older note is in flight; the removal made after it still shows.
    expect(liveChanges().journal[key]).toBeUndefined();
    open();
    await sending;
    expect(state.journal[key]).toBeUndefined();
    expect(liveChanges().journal[key]).toBeUndefined();
  });

  it('shows what waited from before, skipping what no longer reads as a save', () => {
    fakeServer();
    online(false);
    const [key, data] = journalEntry(stops()[0], 'flora', 'From yesterday', '')!;
    saveJson('liveOutbox', [
      { kind: 'journal', entries: null },
      { kind: 'nope', entries: {} },
      { kind: 'journal', entries: { [key]: { ...data, mood: '🙃' } } },
      { kind: 'journal', entries: { [key]: data } },
    ]);
    startOutbox();
    expect(liveChanges().journal[key]?.text).toBe('From yesterday');
  });

  it('keeps a note waiting for the code or the server, and drops one it refuses', async () => {
    const { state, control } = fakeServer();
    unlock();
    online(false);
    const [key, data] = journalEntry(stops()[0], 'ayelet', 'Refused', '')!;
    await saveOrWait('journal', { [key]: data });
    online(true);

    saveJson('liveCode', '000000');
    await sendWaiting();
    expect(loadJson<unknown[]>('liveOutbox')).toHaveLength(1);

    unlock();
    control.broken = true;
    await sendWaiting();
    expect(loadJson<unknown[]>('liveOutbox')).toHaveLength(1);

    control.broken = false;
    control.refuse = true;
    await sendWaiting();
    expect(loadJson<unknown[]>('liveOutbox')).toEqual([]);
    expect(state.journal[key]).toBeUndefined();
    expect(liveChanges().journal[key]).toBeUndefined();
  });
});

function renderWith(children: React.ReactNode) {
  const toasts: string[] = [];
  const opened: SheetContent[] = [];
  const api = { current: null, open: (content: SheetContent) => opened.push(content), close() {} };
  render(
    <SheetContext.Provider value={api}>
      <ToastContext.Provider value={(message) => toasts.push(message)}>
        {children}
      </ToastContext.Provider>
    </SheetContext.Provider>,
  );
  return { toasts, opened };
}

describe('the journal on the day’s plan', () => {
  it('asks "how was it?" only on stops the cat has reached, and shows our notes', () => {
    const [first, second] = stops();
    setLiveChanges({
      ...base,
      version: base.version + 1,
      journal: { [`${first.id}:flora`]: note('flora', 'Worth it', 1) },
    });
    const { opened } = renderWith(<DayPlan date={DAY} clock={{ kind: 'future' }} reached={1} />);
    const ask = (title: string) =>
      screen.queryByRole('button', { name: i18n.t('journal.askAbout', { title }) });
    expect(ask(first.title)).not.toBeNull();
    expect(ask(second.title)).toBeNull();
    // Folded by default: the line says who wrote, the note opens on a tap.
    const folded = screen.getByText(
      i18n.t('journal.notesBy', { names: i18n.t('journal.names.flora') }),
    );
    const details = folded.closest('details')!;
    expect(details.open).toBe(false);
    expect(details.textContent).toContain('Worth it');
    expect(screen.queryByRole('button', { name: /Worth it/ })).toBeNull();

    fireEvent.click(ask(first.title)!);
    expect(opened).toEqual([{ kind: 'journal', date: DAY, stopId: first.id }]);
  });

  it('names both of us with our moods when folded, and my own note opens to edit', () => {
    const [first] = stops();
    unlock();
    setLiveChanges({
      ...base,
      version: base.version + 1,
      journal: {
        [`${first.id}:ayelet`]: { ...note('ayelet', 'Mine', 1), mood: '😋' },
        [`${first.id}:flora`]: note('flora', 'Hers', 2),
      },
    });
    const { opened } = renderWith(<DayPlan date={DAY} clock={{ kind: 'future' }} reached={1} />);
    const names = `${i18n.t('journal.names.ayelet')} 😋 · ${i18n.t('journal.names.flora')}`;
    expect(screen.getByText(i18n.t('journal.notesBy', { names }))).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: i18n.t('journal.edit', { name: i18n.t('journal.names.ayelet') }),
      }),
    );
    expect(opened).toEqual([{ kind: 'journal', date: DAY, stopId: first.id }]);
  });

  it('says a removal made without signal waits, like a note', async () => {
    fakeServer();
    unlock();
    const stop = stops()[0];
    setLiveChanges({
      ...base,
      version: base.version + 1,
      journal: { [`${stop.id}:ayelet`]: note('ayelet', 'Old', 1) },
    });
    online(false);
    const { toasts } = renderWith(<JournalSheet date={DAY} stopId={stop.id} />);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('journal.remove') }));
    await waitFor(() => expect(toasts).toEqual([i18n.t('journal.waiting')]));
  });

  it('says there is no signal when the code’s owner is unknown, and asks again once there is', async () => {
    fakeServer();
    saveJson('liveCode', CODE);
    online(false);
    renderWith(<JournalSheet date={DAY} stopId={stops()[0].id} />);
    expect(await screen.findByText(i18n.t('live.errors.offline'))).toBeTruthy();

    online(true);
    fireEvent(window, new Event('online'));
    expect(await screen.findByLabelText(i18n.t('journal.text'))).toBeTruthy();
    expect(screen.queryByText(i18n.t('live.errors.offline'))).toBeNull();
  });

  it('says something went wrong, not "no signal", when the server fails to say whose the code is', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'server error' }), { status: 500 })),
    );
    saveJson('liveCode', CODE);
    renderWith(<JournalSheet date={DAY} stopId={stops()[0].id} />);
    expect(await screen.findByText(i18n.t('live.errors.failed'))).toBeTruthy();
    expect(screen.queryByText(i18n.t('live.errors.offline'))).toBeNull();
  });

  it('asks for the code again when the saved one is wrong, instead of saying there is no signal', async () => {
    fakeServer();
    saveJson('liveCode', '000000');
    renderWith(<JournalSheet date={DAY} stopId={stops()[0].id} />);
    expect(await screen.findByLabelText(i18n.t('live.code'))).toBeTruthy();
    expect(screen.queryByText(i18n.t('live.errors.offline'))).toBeNull();
    expect(loadJson('liveCode')).toBeUndefined();
  });

  it('saves my note from the sheet, and shows the error when saving fails', async () => {
    const { state, control } = fakeServer();
    unlock();
    online(true);
    const stop = stops()[0];
    const { toasts } = renderWith(<JournalSheet date={DAY} stopId={stop.id} />);
    fireEvent.click(screen.getByRole('button', { name: '😍' }));
    fireEvent.change(screen.getByLabelText(i18n.t('journal.text')), {
      target: { value: 'Tokyo at night!' },
    });

    control.refuse = true;
    fireEvent.click(screen.getByRole('button', { name: i18n.t('journal.save') }));
    await screen.findByRole('alert');
    expect(state.journal).toEqual({});

    control.refuse = false;
    fireEvent.click(screen.getByRole('button', { name: i18n.t('journal.save') }));
    await waitFor(() => expect(toasts).toEqual([i18n.t('journal.saved')]));
    expect(state.journal[`${stop.id}:ayelet`]).toMatchObject({
      text: 'Tokyo at night!',
      mood: '😍',
      who: 'ayelet',
    });
  });
});
