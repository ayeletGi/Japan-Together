import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** "✓ 3 done · show": opens and closes what is folded away (a category's done items, closed lists). */
export function FoldToggle({
  label,
  shown,
  describedBy,
  onToggle,
}: {
  label: string;
  shown: boolean;
  describedBy?: string;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const Chevron = shown ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      className="list-fold-toggle"
      aria-expanded={shown}
      aria-describedby={describedBy}
      onClick={onToggle}
    >
      <Check size={14} aria-hidden="true" />
      {label} · {shown ? t('lists.hideFolded') : t('lists.showFolded')}
      <Chevron size={14} aria-hidden="true" />
    </button>
  );
}
