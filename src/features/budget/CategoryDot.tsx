import type { CostCategory } from '../../data/budget';
import { categoryColor } from './categoryColor';
import './category-dot.css';

/** The small coloured dot of a cost category, before a row's name. */
export function CategoryDot({ category }: { category: CostCategory }) {
  return <i className="category-dot" style={{ background: categoryColor(category) }} />;
}
