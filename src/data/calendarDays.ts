import type { Language } from '../i18n';
import type { CityId } from './cities';
import { hotelForNight } from './hotels';

export type CellIcon =
  'plane' | 'art' | 'train' | 'park' | 'moon' | 'kimono' | 'game' | 'shop' | 'castle';

type Text = Record<Language, string>;

/**
 * One calendar cell: the day's main thing (or `move` on a moving day, which then says where we're
 * going, from the city), at most two extra lines where the day really has more
 * (free hours for shopping, the spa), and the city it happens in. A cell whose city differs from
 * the city we sleep in is a day trip and says where ("בקיוטו"). The city is the hotel's for that
 * night (`flight` with none), so only a day trip names its own. Days that have passed say what we
 * really did, not the original plan.
 */
export interface CalendarDay {
  icon: CellIcon;
  city: CityId;
  main: Text | 'move';
  extra?: Text[];
}

const t = (he: string, en: string): Text => ({ he, en });

type Cell = Omit<CalendarDay, 'city'> & { city?: CityId };

const cells: Record<string, Cell> = {
  '2026-11-02': { icon: 'plane', main: t('טיסה', 'Flight') },
  '2026-11-03': { icon: 'plane', main: t('נחיתה', 'Landing') },
  '2026-11-04': {
    icon: 'art',
    main: t('teamLab', 'teamLab'),
    extra: [t('קניות בגינזה', 'Ginza shopping')],
  },
  '2026-11-05': {
    icon: 'train',
    main: 'move',
    extra: [t('קניות בנקאנו', 'Nakano shopping')],
  },
  '2026-11-06': {
    icon: 'shop',
    main: t('קניות וסידורים', 'Shopping & errands'),
    extra: [t('ערב שבת בחב״ד', 'Shabbat dinner at Chabad')],
  },
  '2026-11-07': {
    icon: 'moon',
    main: t('שבת בחב״ד', 'Shabbat at Chabad'),
    extra: [t('מזוודה מ־Don Quijote', 'A suitcase from Don Quijote')],
  },
  '2026-11-08': {
    icon: 'train',
    main: 'move',
    extra: [t('קניות בדוטונבורי', 'Dotonbori shopping')],
  },
  '2026-11-09': {
    icon: 'kimono',
    city: 'kyoto',
    main: t('קימונו', 'Kimono'),
    extra: [t('UZU Kyoto בערב', 'UZU Kyoto dinner')],
  },
  '2026-11-10': { icon: 'game', main: t('יוניברסל', 'Universal') },
  '2026-11-11': {
    icon: 'train',
    main: 'move',
    extra: [t('קניות אחרונות', 'Last shopping')],
  },
  '2026-11-12': {
    icon: 'shop',
    main: t('שיבויה', 'Shibuya'),
    extra: [t('קניות בהראג׳וקו', 'Harajuku shopping'), t('ספא ראש', 'Head spa')],
  },
  '2026-11-13': {
    icon: 'park',
    main: t('גן שינג׳וקו', 'Shinjuku garden'),
    extra: [t('קניות בנקאנו', 'Nakano shopping')],
  },
  '2026-11-14': { icon: 'moon', main: t('שבת', 'Shabbat') },
  '2026-11-15': {
    icon: 'train',
    main: 'move',
    extra: [t('קניות בשיבויה', 'Shibuya shopping')],
  },
  '2026-11-16': { icon: 'castle', main: t('Disneyland', 'Disneyland') },
  '2026-11-17': { icon: 'castle', main: t('DisneySea', 'DisneySea') },
  '2026-11-18': { icon: 'plane', main: t('טיסה הביתה', 'Flight home') },
};

export const calendarDays: Record<string, CalendarDay> = Object.fromEntries(
  Object.entries(cells).map(([date, cell]) => [
    date,
    { ...cell, city: cell.city ?? hotelForNight(date)?.area ?? 'flight' },
  ]),
);
