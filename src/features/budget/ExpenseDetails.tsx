import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { JPY_RATE, type Expense } from '../../data/budget';
import { useContentProps } from '../../i18n';
import { formatOriginal, formatShekels, rateDate, sharesOf, toAgorot } from '../../lib/money';
import { ReceiptLinks } from './ReceiptLinks';

/** A cost's receipts (links to Drive), its billing, the split and the full note; edit from here. */
export function ExpenseDetails({ expense, onEdit }: { expense: Expense; onEdit: () => void }) {
  const { t } = useTranslation();
  const content = useContentProps();
  const value = toAgorot(expense);
  const shares = value === null ? null : sharesOf(expense, value);
  return (
    <div className="expense-details">
      <p className="expense-details-head">
        <span {...content}>{expense.title}</span>
        <b className="num">{value === null ? t('budget.unknown') : formatShekels(value)}</b>
      </p>
      <ReceiptLinks receipts={expense.receipts} />
      <ul className="expense-billing">
        <li>
          {t('budget.original')}{' '}
          <bdi>
            {formatOriginal(
              expense.original?.amount ?? expense.amount,
              expense.original?.currency ?? expense.currency,
            )}
          </bdi>
        </li>
        {expense.original && expense.currency === 'ILS' && <li>{t('budget.charged')}</li>}
        {expense.discount !== undefined && (
          <li>
            {t('budget.discount', { amount: formatShekels(Math.round(expense.discount * 100)) })}
          </li>
        )}
        {expense.currency === 'JPY' && typeof expense.shekels !== 'number' && (
          <li>{t('budget.converted', { rate: JPY_RATE.ilsPerJpy, date: rateDate })}</li>
        )}
        {shares && expense.owner === 'both' && (
          <li>
            {t('budget.splitBoth', {
              ayelet: formatShekels(shares.ayelet),
              flora: formatShekels(shares.flora),
            })}
          </li>
        )}
        {expense.note && <li {...content}>{expense.note}</li>}
      </ul>
      <button type="button" className="btn btn--wide" onClick={onEdit}>
        <Pencil size={16} aria-hidden="true" />
        {t('budget.edit')}
      </button>
    </div>
  );
}
