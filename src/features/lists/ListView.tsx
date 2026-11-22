import { Plus, Search, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { paths } from '../../app/router';
import { ProgressBar } from '../../components/ProgressBar';
import { SectionTitle } from '../../components/SectionTitle';
import type { Save } from '../../hooks/useSave';
import { saveListEntries } from '../../lib/liveEdit';
import { LIST_OWNERS, type ListOwner } from '../../../shared/liveSchema';
import { useCategoryName } from './useCategoryName';
import { FoldToggle } from './FoldToggle';
import { ItemRow, type Draft } from './ItemRow';
import { ListActions } from './ListActions';
import { GroupCats } from './ListGroups';
import { ListForm } from './ListForm';
import {
  closeList,
  FLIGHT_LIST,
  isGiftList,
  itemsInOrder,
  listProgress,
  listSections,
  removeList,
  renameList,
  searchItems,
  type Item,
  type List,
} from './lists';

export function ListView({
  list,
  lists,
  listName,
  fullName,
  locked,
  save,
  onLocked,
  onAdd,
  onMove,
}: {
  list: List;
  lists: List[];
  listName: (list: List) => string;
  /** The name with whose list it is, where lists are named side by side. */
  fullName: (list: List) => string;
  locked: boolean;
  save: Save;
  onLocked: () => void;
  /** Opens the add form with this category picked. */
  onAdd: (category: string) => void;
  /** Moves the list to another of us (renamed too, if `name` is given); says whether it saved. */
  onMove: (owner: ListOwner, name?: string) => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const name = listName(list);
  const categoryName = useCategoryName(list);
  // The title's ⋯ menu: edit opens its name and whose it is, move the other groups to move it to;
  // delete asks first.
  const [titleMode, setTitleMode] = useState<'view' | 'edit' | 'move' | 'confirm'>('view');
  const gifts = isGiftList(list.preset);
  const { done, total } = listProgress(list);
  const titleId = `list-${list.id}`;
  const sections = listSections(list);
  // An edit whose save failed, by item: its row may have gone and come back meanwhile (a move
  // shows the item in the other list until the server says no), so the typing is kept here.
  const [failed, setFailed] = useState<Record<string, Draft>>({});
  const keepFailed = (id: string, draft?: Draft) =>
    setFailed((all) => {
      const next = { ...all };
      if (draft) next[id] = draft;
      else delete next[id];
      return next;
    });
  // Each category shows what is left to do; its done items wait folded under its own
  // "✓ 3 done" toggle right below them. Holds the categories whose done items are open.
  const [openDone, setOpenDone] = useState<ReadonlySet<string>>(new Set());
  const toggleDone = (category: string) =>
    setOpenDone((open) => {
      const next = new Set(open);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  // A search shows every match, open or done, in one run with no category headings.
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  const found = searching ? searchItems(itemsInOrder(sections), query, categoryName) : [];
  const headingId = useId();
  const rows = (items: Item[]) => (
    <ul className="todo-list list-items">
      {items.map((item) => (
        <ItemRow
          key={item.id}
          list={list}
          lists={lists}
          listName={fullName}
          item={item}
          gifts={gifts}
          locked={locked}
          save={save}
          onLocked={onLocked}
          failed={failed[item.id]}
          onFailed={(draft) => keepFailed(item.id, draft)}
        />
      ))}
    </ul>
  );

  return (
    <section aria-labelledby={titleId}>
      {titleMode === 'edit' ? (
        <ListForm
          id={titleId}
          title={t('lists.editListTitle')}
          name={name}
          owner={list.owner}
          onCancel={() => setTitleMode('view')}
          onSave={async (newName, owner) => {
            // Saving failed: the form stays open with what was typed.
            const saved =
              owner !== list.owner
                ? await onMove(owner, newName.trim() === name ? undefined : newName)
                : newName.trim() === name ||
                  (await save(() => saveListEntries('lists', renameList(list.id, newName))));
            if (saved) setTitleMode('view');
          }}
        />
      ) : (
        <SectionTitle
          id={titleId}
          action={
            !locked && (
              <div className="list-title-actions">
                {titleMode === 'confirm' ? (
                  <>
                    <button
                      type="button"
                      className="btn btn--small btn--danger"
                      autoFocus
                      onClick={async () => {
                        if (await save(() => saveListEntries('lists', removeList(list.id))))
                          location.hash = paths.lists(FLIGHT_LIST);
                        else setTitleMode('view');
                      }}
                    >
                      {t('lists.confirmDeleteList', { name })}
                    </button>
                    <button
                      type="button"
                      className="round-button list-action list-title-action"
                      aria-label={t('lists.cancel')}
                      onClick={() => setTitleMode('view')}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <ListActions
                    name={name}
                    closed={!!list.closed}
                    canDelete={list.id !== FLIGHT_LIST}
                    onPick={(action) => {
                      if (action === 'edit') setTitleMode('edit');
                      else if (action === 'delete') setTitleMode('confirm');
                      else if (action === 'move')
                        setTitleMode(titleMode === 'move' ? 'view' : 'move');
                      else
                        void save(() => saveListEntries('lists', closeList(list.id, !list.closed)));
                    }}
                  />
                )}
              </div>
            )
          }
        >
          {name}{' '}
          {total > 0 && (
            <bdi className="num muted list-count">
              {done}/{total}
            </bdi>
          )}
        </SectionTitle>
      )}
      {titleMode === 'move' && !locked && (
        <div className="card list-move">
          <span className="muted list-move-label">{t('lists.moveList')}</span>
          {LIST_OWNERS.filter((owner) => owner !== list.owner).map((owner) => (
            <button
              type="button"
              key={owner}
              className={`list-group list-group--${owner} list-move-to`}
              aria-label={t('lists.moveListTo', { to: t(`lists.moveTo.${owner}`) })}
              onClick={async () => {
                if (await onMove(owner)) setTitleMode('view');
              }}
            >
              <span className="list-group-seal">
                <GroupCats owner={owner} />
              </span>
              <span className="list-group-name">{t(`lists.groups.${owner}`)}</span>
            </button>
          ))}
        </div>
      )}
      {total === 0 ? (
        <p className="muted">{t('lists.empty')}</p>
      ) : (
        <ProgressBar value={done} max={total} label={name} thin />
      )}

      {/* Kept while a search is typed, so deleting the last match never leaves it uncleared. */}
      {(total > 0 || searching) && (
        <div className="list-search" role="search">
          <Search size={16} aria-hidden="true" className="list-search-icon" />
          <input
            type="search"
            className="input list-search-input"
            value={query}
            placeholder={t('lists.searchPlaceholder')}
            aria-label={t('lists.search', { name })}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setQuery('');
            }}
          />
          {searching && (
            <button
              type="button"
              className="round-button list-action list-search-clear"
              aria-label={t('lists.clearSearch')}
              onClick={() => setQuery('')}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Always there, so a screen reader hears each new count as the typing changes it. */}
      <p className="muted list-search-count" aria-live="polite">
        {searching &&
          (found.length > 0
            ? t('lists.searchCount', { count: found.length })
            : t('lists.searchNone', { query: query.trim() }))}
      </p>
      {searching && found.length > 0 && rows(found)}

      {!searching &&
        sections.map((section, index) => {
          const progress = listProgress({ ...list, items: section.items });
          // A list with no categories at all needs no "Other" heading.
          const titled = section.category || sections.length > 1;
          const doneItems = section.items.filter((item) => item.done);
          const showDone = openDone.has(section.category);
          const heading = `${headingId}-${index}`;
          return (
            // Prefixed, so a category typed as "-" never shares a key with the uncategorised one.
            <div key={`category:${section.category}`}>
              {titled && (
                <div className="list-category-head">
                  <h3 id={heading} className="todo-group list-category">
                    {categoryName(section.category)}{' '}
                    <bdi className="num muted list-count">
                      {progress.done}/{progress.total}
                    </bdi>
                  </h3>
                  <button
                    type="button"
                    className="round-button list-action list-category-add"
                    aria-label={t('lists.addTo', { name: categoryName(section.category) })}
                    onClick={() => onAdd(section.category)}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>
              )}
              {rows(section.items.filter((item) => !item.done))}
              {doneItems.length > 0 && (
                <>
                  <FoldToggle
                    label={t('lists.doneCount', { count: doneItems.length })}
                    shown={showDone}
                    // Every category has one; its heading tells them apart.
                    describedBy={titled ? heading : undefined}
                    onToggle={() => toggleDone(section.category)}
                  />
                  {showDone && rows(doneItems)}
                </>
              )}
            </div>
          );
        })}
    </section>
  );
}
