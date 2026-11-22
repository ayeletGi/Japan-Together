import type { TripEvent } from './types';
import { formatDayDot, formatDayDotAfter } from '../lib/dates';
import { addDays } from '../lib/time';
import { hotels } from './hotels';
import { HE_NAMES } from './travellers';

/**
 * Luggage forwarding (takkyubin, 宅急便) on the hotel-change days, added after the original plan (15.10.2026).
 * Decided 15.10.2026: we send the suitcases ahead, except Kobe → Osaka (see below).
 * On the arrival day (3.11) they ride the Narita Express to Shinagawa with us: a Narita counter
 * right after landing and a meal at Tokyo Station on the way were too much (dropped 1.11.2026).
 * Kept out of `trip-days.json` so the source audit still holds; `trip.ts` merges these into their days.
 *
 * Evidence, checked 15.10.2026:
 * - No booking ahead: the hotel front desk fills in a Yamato waybill and takes payment (often cash).
 * - Hotel to hotel is next-day between Tokyo and Kansai (sometimes two days). Hand it in in the
 *   morning: ask each desk for its pickup cutoff, as a bag sent in the evening leaves a day later.
 * - Price for one ordinary check-in suitcase (160 size): about ¥2,500–3,600 Tokyo↔Osaka/Kobe,
 *   less within Kanto. Guides disagree; the desk quotes the real price.
 * - Tokaido Shinkansen: a bag whose three sides add up to over 160 cm needs a seat with an
 *   oversized-baggage area booked ahead, or there is a ¥1,000 fee on board. Sending it avoids that.
 * - Yamato's own FAQ asks for the bag to reach the next hotel at least one day before the stay, and only
 *   from a front desk that works with Yamato. Here it arrives on the check-in day itself, which usually
 *   works for an evening arrival but is not promised.
 * - Kobe → Osaka: the suitcases come with us on the Hanshin line (straight to Osaka-Namba in ~40 minutes),
 *   decided 4.11.2026. Flora's suitcase has a broken handle: if it stays broken, we buy a new one in Kobe.
 *   Next-day forwarding would only reach Osaka on 9.11, and Yamato's same-day list (16.10.2026 version, read on 4.11.2026)
 *   no longer has Kobe Flower Road: from Hyogo only the Kobe Airport counters (cutoff 11:30, delivery
 *   from 20:00, +¥1,100), so same-day is not worth it.
 * - Osaka → Omori: sent at the 11.11 check-out, not before USJ on 10.11 (decided 4.11.2026), so the
 *   suitcases stay with us for both Osaka nights and the backup wash can go in them. They reach Omori
 *   on 12.11, a day after check-in (two days at worst, still 13.11, before Shabbat).
 * - Receiving hotels' own rules, checked 2.11.2026: Candeo (Kobe and Osaka Namba FAQs) wants to be told
 *   ahead when luggage is sent before the check-in date; MYSTAYS wants name, reservation number and
 *   check-in date on the label, arriving on the check-in day; the Oriental wants reservation name and stay
 *   date, care of the front desk. None takes cash-on-delivery.
 */

const event = (
  fields: Omit<TripEvent, 'source' | 'special' | 'priority' | 'status' | 'kind'> & {
    kind?: string;
  },
): TripEvent => ({
  kind: 'hotel',
  ...fields,
  source: 'plan',
  special: null,
  priority: false,
  status: 'planned',
});

const { kobe, omori } = hotels;

/** The days the luggage notes and cards name, all counted from the hotel stays. */
export const luggageDays = {
  /** Sent the day before the Kobe check-in, so they wait there when we arrive. */
  toKobe: addDays(kobe.checkIn, -1),
  /** Last day to buy a new suitcase in Kobe: the next day is Shabbat, and we leave the day after. */
  suitcaseBy: addDays(kobe.checkOut, -2),
  /** Sent at the Osaka check-out: usually the day after the Omori check-in, at worst two. */
  omoriArrives: addDays(omori.checkIn, 1),
  omoriLatest: addDays(omori.checkIn, 2),
  /** Sent at the Omori check-out, they reach the Disney hotel the next day. */
  orientalArrives: addDays(omori.checkOut, 1),
};

const HOW =
  'אין צורך להזמין מראש: אומרים בדלפק ״takkyubin״ (宅急便), ממלאים טופס עם כתובת המלון הבא, שם ותאריך ההגעה, ומשלמות במקום (לרוב מזומן). לוודא שהדלפק עובד עם Yamato ולשאול עד איזו שעה הם אוספים היום.';

export const luggageEvents: TripEvent[] = [
  event({
    id: 'luggage-to-kobe',
    title: '🧳 לשלוח את המזוודות לקובה (Yamato)',
    time: '08:30',
    end: null,
    date: luggageDays.toKobe,
    city: 'טוקיו',
    place: hotels.shinagawa.name,
    note: `לפני שיוצאות לטיול של היום, להשאיר בדלפק את המזוודות הגדולות לשליחה אל ${hotels.kobe.name}. לפי השאלות הנפוצות הרשמיות של Candeo, מי ששולחת מזוודות לפני תאריך הצ׳ק־אין צריכה להודיע מראש, אחרת ייתכן שלא יקבלו אותן. הן נשלחות יום לפני הצ׳ק־אין, אז לשלוח להם מייל לפני ${formatDayDot(luggageDays.toKobe)}. הן מגיעות למחרת, ${formatDayDot(kobe.checkIn)}, ומחכות בקבלה כשתגיעו ב־20:30. ${HOW} כ־¥2,500–3,600 למזוודה רגילה. להשאיר תיק קטן עם בגדים ל־${formatDayDot(luggageDays.toKobe)} ול־${formatDayDot(kobe.checkIn)}. כך ב־${formatDayDot(kobe.checkIn)} נוסעות מ־Nakano ישר לתחנת Shinagawa, ובשינקנסן אין בעיית מזוודה גדולה (מעל 160 ס״מ סכום הצלעות צריך מושב עם מקום למטען שהוזמן מראש, אחרת קנס ¥1,000). Yamato ממליצים שהמזוודה תגיע יום לפני הלינה; כאן היא מגיעה ביום עצמו — בדרך כלל עד הערב, אבל בלי התחייבות, אז מה שחייבים ללילה נשאר בתיק הקטן.`,
  }),
  event({
    id: 'luggage-kobe-osaka',
    title: '🧳 מזוודות לאוסקה: איתנו ב־Hanshin',
    time: '12:05',
    end: null,
    date: kobe.checkOut,
    city: 'אוסקה',
    place: hotels.osakaNamba.name,
    note: `לוקחות את המזוודות ב־Hanshin ישר ל־Osaka-Namba (בלי החלפות; כ־40 דקות, הערכה שלא נבדקה), משאירות בדלפק לפני ארוחת הצהריים, ונכנסות לחדר ב־15:00. אם הידית של המזוודה של ${HE_NAMES.flora} עדיין שבורה — לקנות מזוודה חדשה בקובה עד ${formatDayDot(luggageDays.suitcaseBy)} (${formatDayDotAfter(kobe.checkOut, -1)} שבת, וב־${formatDayDot(kobe.checkOut)} יוצאות בצהריים). Yamato לא משתלם כאן: משלוח רגיל יגיע רק ב־${formatDayDotAfter(kobe.checkOut, 1)}, ומשלוח באותו יום יוצא מקובה רק מהדלפקים בשדה התעופה (עד 11:30), מגיע מ־20:00 ועולה ¥1,100 יותר.`,
  }),
  event({
    id: 'luggage-to-omori',
    title: '🧳 לשלוח את המזוודות לאומורי (Yamato)',
    time: '10:30',
    end: null,
    date: hotels.osakaNamba.checkOut,
    city: 'אוסקה',
    place: hotels.osakaNamba.name,
    note: `בצ׳ק־אאוט, לפני 11:00, להשאיר בדלפק את המזוודות הגדולות לשליחה אל ${hotels.omori.name}. לשאול יום קודם עד איזו שעה Yamato אוספים, ולמסור לפני כן — משלוח שיוצא רק בערב מגיע יום מאוחר יותר. הן מגיעות ב־${formatDayDot(luggageDays.omoriArrives)}, יום אחרי הצ׳ק־אין, ומחכות כשתחזרו משיבויה; לפעמים לוקח יומיים, ואז ב־${formatDayDot(luggageDays.omoriLatest)}, עדיין לפני שבת. לפי השאלות הנפוצות של MYSTAYS המשלוח צריך להגיע ביום הצ׳ק־אין, אז לשלוח להם מייל מראש ולוודא שיקבלו אותו יום אחרי — עדיין לא אושר. על הטופס: השם כמו בהזמנה, מספר ההזמנה ותאריך הצ׳ק־אין ${formatDayDot(omori.checkIn)}; לא בתשלום בקבלה, וחבילה גדולה מדי עלולה להידחות. ${HOW} כ־¥2,500–3,600 למזוודה רגילה. לשמור את הקבלה: יש עליה מספר מעקב. אם ב־${formatDayDot(luggageDays.omoriLatest)} בבוקר הן עוד לא הגיעו, לבקש מהקבלה להתקשר ל־Yamato. בתיק הקטן: בגדים ל־${formatDayDot(omori.checkIn)} ול־${formatDayDot(luggageDays.omoriArrives)}, ועדיף גם בגדי שבת.`,
  }),
  event({
    id: 'luggage-to-oriental',
    title: '🧳 לשלוח את המזוודות למלון בדיסני (Yamato)',
    time: '10:30',
    end: null,
    date: omori.checkOut,
    city: 'טוקיו',
    place: hotels.omori.name,
    note: `בצ׳ק־אאוט, לשלוח את המזוודות הגדולות אל ${hotels.orientalTokyoBay.name}. לפי השאלות הנפוצות של המלון כותבים על הטופס את שם ההזמנה ואת תאריך הלינה, לידי הדלפק (フロント気付), ומשלמות מראש — המלון לא מקבל משלוח בתשלום בקבלה. הן מגיעות למחרת, ${formatDayDot(luggageDays.orientalArrives)} — אחרי יום הפארק הן כבר במלון. ${HOW} בתוך אזור טוקיו זה זול יותר, בערך ¥2,000–3,200 למזוודה. הכביסה נעשית באותו בוקר, אז הבגדים הנקיים נוסעים במזוודות; בתיק הקטן רק בגדים ללילה ולדיסנילנד. כך לא חוזרות לאומורי — מהקניות בשיבויה נוסעות ישר לתחנת Tokyo ולמלון.`,
  }),
];
