import type { CostCategory } from '../../data/budget';

/** One soft colour per category, used only as a small dot and a bar segment. */
const categoryColors: Record<CostCategory, string> = {
  flight: 'var(--lav)',
  hotel: 'var(--pink)',
  train: 'var(--mint)',
  attraction: 'var(--sky-strong)',
  food: 'var(--coin)',
  shopping: 'var(--lav-ink)',
  treatment: 'var(--pink-deep)',
  guide: 'var(--muted)',
  other: 'var(--gray-ink)',
};

export const categoryColor = (category: CostCategory) => categoryColors[category];
