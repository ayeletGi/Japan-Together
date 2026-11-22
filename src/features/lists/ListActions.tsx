import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Ellipsis,
  Pencil,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTapOutside } from '../../hooks/useTapOutside';

export type ListAction = 'edit' | 'move' | 'close' | 'delete';

/**
 * The list title's one ⋯ button, opening what can be done to the list: edit, move, close (or open
 * again) and delete. A tap outside or Escape folds it away.
 */
export function ListActions({
  name,
  closed,
  canDelete,
  onPick,
}: {
  name: string;
  closed: boolean;
  canDelete: boolean;
  onPick: (action: ListAction) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const menuId = useId();
  useTapOutside(box, open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);

  const items: { action: ListAction; label: string; Icon: LucideIcon }[] = [
    { action: 'edit', label: t('lists.editListTitle'), Icon: Pencil },
    { action: 'move', label: t('lists.moveList'), Icon: ArrowLeftRight },
    closed
      ? { action: 'close', label: t('lists.reopenList'), Icon: ArchiveRestore }
      : { action: 'close', label: t('lists.closeList'), Icon: Archive },
  ];
  if (canDelete) items.push({ action: 'delete', label: t('lists.deleteList'), Icon: Trash2 });

  return (
    <div className="list-actions" ref={box}>
      <button
        ref={button}
        type="button"
        className="round-button list-action list-title-action"
        aria-label={t('lists.listActions', { name })}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
      >
        <Ellipsis size={16} aria-hidden="true" />
      </button>
      {open && (
        <div id={menuId} className="card list-actions-menu">
          {items.map(({ action, label, Icon }) => (
            <button
              key={action}
              type="button"
              className="list-actions-item"
              onClick={() => {
                // Back on ⋯, so focus is not lost with the menu (edit and delete move it on).
                setOpen(false);
                button.current?.focus();
                onPick(action);
              }}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
