import { ReceiptText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from '../../components/ExternalLink';
import { driveFileUrl } from '../../lib/drive';

/** Links to a cost's receipt photos in the Drive receipts folder, or a note that there are none. */
export function ReceiptLinks({ receipts = [] }: { receipts?: string[] }) {
  const { t } = useTranslation();
  if (!receipts.length) return <p className="small-note">{t('budget.noReceipt')}</p>;
  return (
    <div className="expense-receipts">
      {receipts.map((id, i) => (
        <ExternalLink key={id} className="btn btn--small" href={driveFileUrl(id)}>
          <ReceiptText size={16} aria-hidden="true" />
          {receipts.length > 1 ? t('budget.receiptPart', { n: i + 1 }) : t('budget.receipt')}
        </ExternalLink>
      ))}
      <small className="muted">{t('budget.receiptsNote')}</small>
    </div>
  );
}
