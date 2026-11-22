import type { TRAVELLERS } from '../../shared/liveSchema';

type Names = Record<(typeof TRAVELLERS)[number], string>;

/** Our names in Hebrew, spelled in this one place (אילת with one yod); the copy and the data read them from here. */
export const HE_NAMES: Names = {
  ayelet: 'אילת',
  flora: 'פלורה',
};

/** The same names for the English copy. */
export const EN_NAMES: Names = {
  ayelet: 'Ayelet',
  flora: 'Flora',
};
