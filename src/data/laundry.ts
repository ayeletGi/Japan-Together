import type { TripEvent } from './types';
import { formatDayDot, formatDayRange } from '../lib/dates';
import { addDays } from '../lib/time';
import { hotels, type HotelId } from './hotels';
import { TRIP } from './tripDates';

/**
 * Laundry, about once a week, added after the original plan (13.10.2026). Kept out of `trip-days.json` so the
 * source audit still holds; `trip.ts` merges these into their days.
 *
 * Evidence, checked 13.10.2026:
 * - CANDEO Kobe and CANDEO Osaka Namba: each hotel's FAQ says it has a coin laundry; no details.
 * - Oriental Hotel Tokyo Bay: laundry room beside the front desk, renewed in 2024, fully cashless
 *   (card or QR), wash+ machines with no detergent (Electrolux Professional case study).
 * - MYSTAYS Omori: a Jalan guest review says there is no coin laundry, so the second wash is at the
 *   public Mamma Ciao Omori Sanno laundromat (24 hours, ~100 m from the Omori Shell Mound garden,
 *   per tokubai.co.jp, checked 1.11.2026) on the morning of 15.11, before the suitcases are sent.
 * Mornings are the quiet time in hotel laundries; evenings 19:00–23:00 are the busy ones.
 * Drying is the slow part: hotel all-in-one washer-dryers often need 2–3 hours and can leave
 * clothes damp; separate coin dryers take 60–90 minutes a load (¥100 per 10–30 min). Public
 * laundromats with gas dryers (ガス乾燥機) take 30–40 minutes. The windows below allow for that.
 */

const event = (fields: Omit<TripEvent, 'source' | 'special' | 'priority'>): TripEvent => ({
  ...fields,
  source: 'plan',
  special: null,
  priority: false,
});

/** Each wash is on the morning we leave a hotel, so the clean clothes travel in the suitcases. */
export const KOBE_WASH = hotels.kobe.checkOut;
const OSAKA_BACKUP = hotels.osakaNamba.checkOut;
export const OMORI_WASH = hotels.omori.checkOut;

export const laundryEvents: TripEvent[] = [
  event({
    id: 'laundry-kobe',
    title: `🧺 כביסה 1/2 — חדר הכביסה של ${hotels.kobe.shortName}`,
    time: '07:00',
    end: '10:30',
    date: KOBE_WASH,
    city: 'קובה',
    status: 'planned',
    kind: 'activity',
    place: hotels.kobe.name,
    note: `כביסה שבועית ראשונה: הבגדים של ${formatDayRange(TRIP.start, addDays(KOBE_WASH, -1))}, כולל בגדי שבת. בבוקר חדרי הכביסה במלונות שקטים; בערב (19:00–23:00) יש תורים. לפי ה־FAQ של המלון יש כביסה במטבעות (コインランドリー) — מיקום, מחיר ושעות לשאול בדלפק בצ׳ק־אין ב־${formatDayDot(hotels.kobe.checkIn)}. להביא מטבעות 100 ין ולסיים לפני הצ׳ק־אאוט ב־11:00. הייבוש הוא החלק האיטי: במכונה משולבת (洗濯乾燥機) כביסה וייבוש לוקחים 2–3 שעות, ובמייבש נפרד כשעה–שעה וחצי, ולכן מתחילות ב־07:00. לשאול בצ׳ק־אין אם המכונות משולבות או שיש מייבש נפרד. טיפים: לא למלא יותר מ־70% מהתוף (בכביסה+ייבוש — חצי), סחיטה נוספת (脱水) לפני הייבוש, ולהוציא כותנה כבדה (ג׳ינס, קפוצ׳ונים, מגבות) לתלייה בחדר.`,
  }),
  event({
    id: 'laundry-osaka-backup',
    title: '🧺 כביסת גיבוי קטנה — רק אם חסרים בגדים',
    time: '07:00',
    end: '10:00',
    date: OSAKA_BACKUP,
    city: 'אוסקה',
    status: 'todo',
    kind: 'activity',
    place: hotels.osakaNamba.name,
    note: `לא חובה. הכביסה הבאה ב־${formatDayDot(OMORI_WASH)} בבוקר במכבסה ציבורית ליד המלון באומורי, ובמלון עצמו (${formatDayRange(hotels.omori.checkIn, hotels.omori.checkOut)}) אין חדר כביסה לפי ביקורת אורחים. אם חסרים בגדים — מכונה אחת של בגדים קלים בבוקר, ולסיים עד 10:00: הבגדים הנקיים נכנסים למזוודות שנשלחות לאומורי ב־10:30. מה שלא התייבש — בתיק הקטן, ולתלות בחדר באומורי. לפי ה־FAQ של המלון יש כביסה במטבעות.`,
  }),
  event({
    id: 'laundry-omori',
    title: `🧺 כביסה 2/2 — מכבסה ציבורית ליד ${hotels.omori.shortName}`,
    time: '07:00',
    end: '09:45',
    date: OMORI_WASH,
    city: 'טוקיו',
    status: 'planned',
    kind: 'activity',
    place: 'マンマチャオ 大森山王店',
    note: `כביסה שבועית שנייה: הבגדים של ${formatDayRange(KOBE_WASH, OMORI_WASH)}, לפני ששולחות את המזוודות. במלון אין חדר כביסה, אז הולכות למכבסה הציבורית Mamma Ciao (マンマチャオ 大森山王店), פתוחה 24 שעות, ליד גן Omori Shell Mound — כ־5–10 דקות הליכה מהמלון, לבדוק את הדרך ב־Google Maps. במכבסות ציבוריות יש מייבשי גז מהירים (30–40 דקות). להביא מטבעות 100 ין (בדרך כלל יש מכונת החלפה לשטרות ¥1,000). מסיימות עד 09:45, חוזרות לחדר, אורזות את הבגדים הנקיים במזוודות ושולחות אותן ב־10:30. בתיק הקטן נשארים רק בגדים ללילה ולדיסנילנד.`,
  }),
];

/** Day tags for the laundry days, shown after the original tags. */
export const laundryTags: Record<string, string> = {
  [KOBE_WASH]: '🧺 כביסה 1/2',
  [OMORI_WASH]: '🧺 כביסה 2/2',
};

export type LaundryPlan = 'planned' | 'backup' | 'optional' | 'none';

/** One stay's laundry: what the hotel has and whether a wash is planned there. Shown in Discover. */
export interface HotelLaundry {
  hotelId: HotelId;
  plan: LaundryPlan;
  where: string;
  pay: string;
  tip: string;
  /** Matching itinerary event, if a wash is on the timeline. */
  eventId?: string;
  /** Maps destination for a public coin laundry when the hotel has none. */
  fallbackQuery?: string;
}

/** In stay order. Facts as checked on 13.10.2026 (see the evidence note at the top). */
export const hotelLaundry: HotelLaundry[] = [
  {
    hotelId: 'shinagawa',
    plan: 'optional',
    where: 'Main Tower קומה 9 — 7 מכונות תוף ו־7 עליונות, כביסה וייבוש',
    pay: 'מטבעות',
    tip: `לא מתוכנן, רק אם צריך — הכביסה הראשונה ב־${formatDayDot(KOBE_WASH)} בקובה.`,
  },
  {
    hotelId: 'kobe',
    plan: 'planned',
    where: 'כביסה במטבעות במלון (コインランドリー) — מיקום לשאול בצ׳ק־אין',
    pay: 'מטבעות 100 ין · לבדוק אם יש אשראי',
    tip: 'מתחילות ב־07:00 כי הייבוש לוקח שעה עד שלוש. לשאול בצ׳ק־אין אם יש מייבש נפרד. לסיים לפני הצ׳ק־אאוט ב־11:00.',
    eventId: 'laundry-kobe',
  },
  {
    hotelId: 'osakaNamba',
    plan: 'backup',
    where: 'כביסה במטבעות במלון, לפי ה־FAQ',
    pay: 'מטבעות',
    tip: `רק אם חסרים בגדים — מכונה אחת של בגדים קלים בבוקר ${formatDayDot(OSAKA_BACKUP)}, לפני ששולחות את המזוודות לאומורי (באומורי אין חדר כביסה).`,
    eventId: 'laundry-osaka-backup',
  },
  {
    hotelId: 'omori',
    plan: 'planned',
    where: 'אין חדר כביסה במלון — מכבסה ציבורית Mamma Ciao, 24 שעות, כ־5–10 דקות הליכה',
    pay: 'מטבעות 100 ין',
    tip: `ב־${formatDayDot(OMORI_WASH)} ב־07:00, לפני הצ׳ק־אאוט: הבגדים הנקיים נכנסים למזוודות שנשלחות ב־10:30.`,
    eventId: 'laundry-omori',
    fallbackQuery: 'マンマチャオ 大森山王店',
  },
  {
    hotelId: 'orientalTokyoBay',
    plan: 'optional',
    where: 'ליד הדלפק, שופץ ב־2024 — המכונות מוסיפות חומר ניקוי לבד',
    pay: 'ללא מזומן — אשראי או QR',
    tip: `לא מתוכנן — הכביסה השנייה כבר נעשתה ב־${formatDayDot(OMORI_WASH)} באומורי. רק אם צריך משהו לפני הטיסה.`,
  },
];

/** What to pack for laundry; mirrors the `laundry_kit` checklist task. */
export const laundryKit = [
  'שקית כביסה מתקפלת',
  'שקית רשת לבגדים עדינים',
  'אטבים, קולבים וחבל קטן לייבוש בחדר',
  '¥2,000 במטבעות 100 ין לקובה — המייבש עלול לדרוש כמה סבבים',
  'בגדים מבד שמתייבש מהר — כותנה כבדה מתייבשת לאט',
];
