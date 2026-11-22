import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { paths } from '../../app/router';
import { FoldToggle } from './FoldToggle';
import type { List } from './lists';

/**
 * A group's closed lists, folded under one "✓ 2 closed" toggle below its chips, like a
 * category's done items. Open while one of them is the list on show, until it is folded by hand.
 */
export function ClosedLists({
  lists,
  currentId,
  listName,
  onPick,
}: {
  lists: List[];
  currentId?: string;
  listName: (list: List) => string;
  onPick: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<boolean>();
  if (lists.length === 0) return null;
  const shown = open ?? lists.some((each) => each.id === currentId);
  return (
    <div className="list-closed">
      <FoldToggle
        label={t('lists.closedCount', { count: lists.length })}
        shown={shown}
        onToggle={() => setOpen(!shown)}
      />
      {shown && (
        <nav className="chip-row list-chips" aria-label={t('lists.closedLists')}>
          {lists.map((each) => (
            <a
              key={each.id}
              href={paths.lists(each.id)}
              className="chip list-chip"
              aria-current={each.id === currentId ? 'page' : undefined}
              onClick={onPick}
            >
              {listName(each)}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
