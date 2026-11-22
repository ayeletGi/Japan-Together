import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { hotelList, hotels, nightDates } from '../src/data/hotels';
import { PREPAID_DAYS } from '../src/data/dailyBudget';
import { plannedExpenses } from '../src/data/budget';
import { estimatedLeaves } from '../src/data/departures';
import { laundryTags } from '../src/data/laundry';
import { luggageDays, luggageEvents } from '../src/data/luggage';
import { eventPresentation } from '../src/data/presentation';
import { EN_NAMES, HE_NAMES } from '../src/data/travellers';
import { en } from '../src/i18n/en';
import { calendarDays } from '../src/data/calendarDays';
import { checklistItems } from '../src/data/checklist';
import { saturdayNightDates } from '../src/data/gyms';
import { KOBE_WASH, OMORI_WASH } from '../src/data/laundry';
import { allEvents, days, getEvent, plannedDate, TRIP } from '../src/data/trip';
import i18n, { placeName } from '../src/i18n';
import { he } from '../src/i18n/he';
import { formatDayDot } from '../src/lib/dates';
import { filesIn } from './sourceFiles';

/**
 * The code we write, without its comments, by path (forward slashes). The original plan and the live
 * data are left out: they come from the private source and from D1, and are corrected there.
 */
const code = new Map(
  filesIn('src')
    .filter((path) => !/(trip-days|live-seed)\.json$/.test(path))
    .map((path) => [
      path.replace(/\\/g, '/'),
      readFileSync(path, 'utf8').replace(/^\s*(\/\*|\*|\/\/).*$/gm, ''),
    ]),
);
/** The files whose code contains any of these words. */
const filesWriting = (words: string[]): string[] =>
  [...code].filter(([, text]) => words.some((word) => text.includes(word))).map(([path]) => path);

describe('our names', () => {
  it('spells Ayelet with one yod', () => {
    expect(HE_NAMES.ayelet).toBe('אילת');
    expect(he.budget.ayelet).toBe(HE_NAMES.ayelet);
  });

  it('is never written out by hand in the code: everything reads HE_NAMES', () => {
    expect(filesWriting(['איילת', 'אילת', 'פלורה'])).toEqual(['src/data/travellers.ts']);
  });

  it('reads the English names from EN_NAMES too', () => {
    // A whole word, so keys like `giftsAyelet` don't count.
    const english = [...code].filter(([, text]) => /\b(Ayelet|Flora)\b/.test(text));
    expect(english.map(([path]) => path)).toEqual(['src/data/travellers.ts']);
    expect(en.budget.ayelet).toBe(EN_NAMES.ayelet);
  });
});

describe('hotel names and stay dates', () => {
  it('writes a hotel name only in hotels.ts; everything else reads it from there', () => {
    const names = hotelList.flatMap((hotel) => [hotel.name, hotel.shortName]);
    expect(filesWriting(names)).toEqual(['src/data/hotels.ts']);
  });

  it('puts each prepaid hotel on its nights and the flights on the first and last day', () => {
    expect(nightDates(hotels.shinagawa)).toEqual(['2026-11-03', '2026-11-04']);
    expect(PREPAID_DAYS.omori_hotel).toEqual(nightDates(hotels.omori));
    expect(PREPAID_DAYS.flight).toEqual([TRIP.start, TRIP.end]);
  });

  it("dates and counts each hotel's budget row from its check-in and check-out", () => {
    const row = (id: string) => plannedExpenses.find((expense) => expense.id === id);
    expect(row('flight')?.dateLabel).toBe('2.11 + 18.11');
    expect(row('shinagawa')).toMatchObject({
      dateLabel: '3.11–5.11',
      title: `${hotels.shinagawa.shortName} · שני לילות`,
    });
    expect(row('omori_hotel')?.dateLabel).toBe('11.11–15.11');
    expect(row('omori_hotel')?.title).toBe(`${hotels.omori.shortName} · ארבעה לילות`);
  });

  it('writes no date by hand in the hotel, luggage, laundry and card copy', () => {
    const files = ['hotels', 'luggage', 'laundry', 'presentation'].map(
      (name) => `src/data/${name}.ts`,
    );
    const handDates = files.filter((path) => /\b\d{1,2}\.1[01]\b/.test(code.get(path) ?? ''));
    expect(handDates).toEqual([]);
    expect([he.gyms.intro, he.laundry.intro, en.gyms.intro, en.laundry.intro].join()).not.toMatch(
      /\d/,
    );
  });

  it('counts the luggage and laundry days from the stays', () => {
    expect(luggageDays).toEqual({
      toKobe: '2026-11-04',
      suitcaseBy: '2026-11-06',
      omoriArrives: '2026-11-12',
      omoriLatest: '2026-11-13',
      orientalArrives: '2026-11-16',
    });
    expect(luggageEvents.find((event) => event.id === 'luggage-to-kobe')?.date).toBe('2026-11-04');
    expect(Object.keys(laundryTags)).toEqual([hotels.kobe.checkOut, hotels.omori.checkOut]);
    expect(estimatedLeaves.find((leave) => leave.eventId === 'd5-02')?.tip).toContain('ב־4.11,');
    expect(eventPresentation['luggage-kobe-osaka']?.description).toContain('עד 6.11.');
    expect(eventPresentation['luggage-to-oriental']?.description).toContain(
      `ל־${hotels.orientalTokyoBay.shortName} ב־16.11`,
    );
  });
});

describe('the checklist and the calendar follow the plan', () => {
  it('takes the dinner, teamLab and flight details from the plan, in both languages', () => {
    const text = (id: string) => checklistItems.find((item) => item.id === id)!;
    expect(text('airport').title).toEqual({
      he: 'להגיע לנתב״ג T3 עד 16:00',
      en: 'Be at Ben Gurion T3 by 16:00',
    });
    expect(text('airport').sub?.en).toBe('Three hours before the 19:00 take-off');
    const sushi = checklistItems.find((item) => item.title.en.startsWith('Book Vegan Sushi'))!;
    expect(sushi.title.he).toBe(
      `להזמין Vegan Sushi Tokyo ל־${formatDayDot(getEvent('d12-03')!.date)}`,
    );
  });

  it('keeps the checklist dates when a later change removed the dinner', async () => {
    vi.resetModules();
    const live = await import('../src/data/live');
    const now = live.liveChanges();
    live.setLiveChanges({
      ...now,
      version: now.version + 1,
      events: { ...now.events, 'd12-03': { removed: true } },
    });
    const fresh = await import('../src/data/checklist');
    const sushi = fresh.checklistItems.find((item) => item.id === 'sushi')!;
    expect(sushi.title.en).toBe(
      `Book Vegan Sushi Tokyo for ${formatDayDot(plannedDate('d12-03'))}`,
    );
    expect(sushi.title.en).not.toContain('NaN');
  });

  it('refuses an activity id the plan does not have', () => {
    expect(() => plannedDate('d99-99')).toThrow();
  });

  it('puts each calendar day in its hotel city, flights on the travel days, Kyoto as a day trip', () => {
    expect(calendarDays['2026-11-02'].city).toBe('flight');
    expect(calendarDays['2026-11-03'].city).toBe('tokyo');
    expect(calendarDays['2026-11-07'].city).toBe('kobe');
    expect(calendarDays['2026-11-09'].city).toBe('kyoto');
    expect(calendarDays['2026-11-10'].city).toBe('osaka');
    expect(calendarDays['2026-11-15'].city).toBe('disney');
    expect(calendarDays['2026-11-18'].city).toBe('flight');
  });
});

describe('dates in the copy', () => {
  it('fills the gym and laundry intros with the planned days, the same in Hebrew and English', () => {
    expect(he.gyms.intro).toContain('{{first}}');
    expect(en.gyms.intro).toContain('{{second}}');
    expect(saturdayNightDates).toEqual(['2026-11-07', '2026-11-14']);
    expect([KOBE_WASH, OMORI_WASH]).toEqual(['2026-11-08', '2026-11-15']);
    // The English once said the second wash was an evening one at the Disney hotel.
    expect(en.laundry.intro).toContain(
      'morning of {{second}} at a coin laundry near the Omori hotel',
    );
  });

  it('has no trip date typed into the copy', () => {
    const dated = /\b\d{1,2}\.1[01]\b|\b\d{1,2}(–\d{1,2})? (November|בנובמבר)/;
    const strings = (value: unknown): string[] =>
      typeof value === 'string' ? [value] : Object.values(value as object).flatMap(strings);
    expect([...strings(he), ...strings(en)].filter((text) => dated.test(text))).toEqual([]);
  });
});

describe('city names', () => {
  it('translates every city written in the plan, the live copy and the static data', () => {
    const cities = new Set([
      ...allEvents.map((event) => event.city),
      ...days.map((day) => day.city),
      ...hotelList.map((hotel) => hotel.city),
    ]);
    const english = (city: string) => placeName(city, i18n.getFixedT('en'));
    expect([...cities].filter((city) => /[א-ת]/.test(english(city)))).toEqual([]);
  });
});
