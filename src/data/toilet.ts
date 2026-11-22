import type { Bilingual } from './types';

/** One button on the bidet-toilet panel, most used first. */
export interface ToiletPart {
  id: 'rear' | 'bidet' | 'stop' | 'strength' | 'dry' | 'flushBig' | 'flushSmall' | 'lid' | 'seat';
  /** The Japanese printed by the button, to match it to the real thing. */
  ja: string;
  label: Bilingual;
  hint: Bilingual;
}

export const toiletParts: ToiletPart[] = [
  {
    id: 'rear',
    ja: 'おしり',
    label: { he: 'שטיפה מאחור', en: 'Rear wash' },
    hint: { he: 'שטיפת הישבן', en: 'Washes your bottom' },
  },
  {
    id: 'bidet',
    ja: 'ビデ',
    label: { he: 'שטיפה מקדימה', en: 'Front wash' },
    hint: { he: 'בידה, לנשים', en: 'Bidet, for women' },
  },
  {
    id: 'stop',
    ja: '止',
    label: { he: 'עצירה', en: 'Stop' },
    hint: { he: 'עוצר את המים בסוף', en: 'Stops the water when done' },
  },
  {
    id: 'strength',
    ja: '水勢',
    label: { he: 'עוצמת הזרם', en: 'Spray strength' },
    hint: { he: '+ חזק · − חלש', en: '+ stronger · − weaker' },
  },
  {
    id: 'dry',
    ja: '乾燥',
    label: { he: 'ייבוש', en: 'Dryer' },
    hint: { he: 'אוויר חם אחרי השטיפה', en: 'Warm air after washing' },
  },
  {
    id: 'flushBig',
    ja: '大',
    label: { he: 'הדחה גדולה', en: 'Big flush' },
    hint: { he: 'הרבה מים', en: 'More water' },
  },
  {
    id: 'flushSmall',
    ja: '小',
    label: { he: 'הדחה קטנה', en: 'Small flush' },
    hint: { he: 'מעט מים', en: 'Less water' },
  },
  {
    id: 'lid',
    ja: '便ふた',
    label: { he: 'מכסה', en: 'Lid' },
    hint: { he: 'פותח וסוגר את המכסה', en: 'Opens and closes the lid' },
  },
  {
    id: 'seat',
    ja: '便座',
    label: { he: 'מושב', en: 'Seat' },
    hint: { he: 'מרים ומוריד את המושב', en: 'Lifts and lowers the seat' },
  },
];

export const toiletTips: Bilingual[] = [
  {
    he: 'המים יוצאים רק כשיושבים: יש חיישן במושב.',
    en: 'Water only runs while you sit: the seat has a sensor.',
  },
  {
    he: 'אין 大/小 בלוח? מדיחים בידית בצד המיכל או בכפתור על הקיר.',
    en: 'No 大/小 on the panel? Flush with the lever on the tank or a button on the wall.',
  },
  {
    he: 'נטרול ריחות (自動脱臭) עובד לבד. כדאי להתחיל עם זרם חלש.',
    en: 'The deodoriser (自動脱臭) works by itself. Start with a weak spray.',
  },
];
