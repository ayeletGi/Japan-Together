import { Lock, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/Card';
import { Pill } from '../../components/Pill';
import { Sheet, SheetHeader } from '../../components/Sheet';
import { useSave } from '../../hooks/useSave';
import { useContentProps } from '../../i18n';
import { formatDayDot } from '../../lib/dates';
import {
  CURRENCY_SYMBOL,
  formatOriginal,
  formatShekelsRounded,
  formatYen,
  rateDate,
} from '../../lib/money';
import {
  byNewest,
  loadPrivate,
  newPrivateKey,
  privateTotals,
  savePrivate,
  usePrivateItems,
  type PrivateItem,
} from '../../lib/privateItems';
import { DeleteButton, Field, Problem } from './CostSheets';
import {
  buildPrivate,
  emptyPrivateForm,
  privateFormFrom,
  type PrivateForm,
  type PrivateProblem,
} from './privateForm';
import { ReceiptLinks } from './ReceiptLinks';
import { usdRateToSave, useUsdRateOn } from '../yen/rate';

const CURRENCIES: PrivateItem['currency'][] = ['JPY', 'ILS', 'USD'];

/** Adding or editing one private purchase; its receipts open from the top. */
function PrivateSheetForm({
  entry,
  onDone,
  onLocked,
}: {
  entry?: [string, PrivateItem];
  onDone: () => void;
  onLocked: () => void;
}) {
  const { t } = useTranslation();
  const save = useSave(onLocked);
  const [key, before] = entry ?? [];
  const [form, setForm] = useState<PrivateForm>(() =>
    before ? privateFormFrom(before) : emptyPrivateForm(),
  );
  const usdRate = useUsdRateOn(form.date, form.currency === 'USD');
  const [problem, setProblem] = useState<PrivateProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (next: Partial<PrivateForm>) => {
    setProblem(null);
    setForm((now) => ({ ...now, ...next }));
  };
  const run = async (write: () => Promise<void>, done: string) => {
    setBusy(true);
    const ok = await save(write, done);
    setBusy(false);
    if (ok) onDone();
  };
  const input = (field: keyof PrivateForm, id: string, extra: object = {}) => (
    <input
      id={id}
      className="input"
      value={form[field]}
      onChange={(event) => set({ [field]: event.target.value })}
      {...extra}
    />
  );
  const number = { className: 'input num', inputMode: 'decimal', dir: 'ltr', placeholder: '0' };

  return (
    <form
      className="cost-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        const ilsPerUsd = await usdRateToSave(form, usdRate);
        const built = buildPrivate(form, before, Date.now(), ilsPerUsd);
        if ('problem' in built) {
          setBusy(false);
          return setProblem(built.problem);
        }
        void run(() => savePrivate(key ?? newPrivateKey(), built.item), t('budget.private.saved'));
      }}
    >
      {before && <ReceiptLinks receipts={before.receipts} />}
      <Field label={t('budget.form.what')}>
        {(id) => input('title', id, { maxLength: 300, 'data-autofocus': true })}
      </Field>
      <div className="cost-amount">
        <Field label={t('budget.form.amount')}>{(id) => input('amount', id, number)}</Field>
        <div className="chip-row cost-currency" role="group" aria-label={t('budget.form.currency')}>
          {CURRENCIES.map((each) => (
            <button
              type="button"
              key={each}
              className="chip"
              aria-pressed={form.currency === each}
              onClick={() => set({ currency: each })}
            >
              {CURRENCY_SYMBOL[each]}
            </button>
          ))}
        </div>
      </div>
      <div className="cost-row">
        <Field label={t('budget.form.date')}>{(id) => input('date', id, { type: 'date' })}</Field>
        <Field label={t('budget.private.refund')} hint={t('budget.private.refundHint')}>
          {(id) => input('taxRefund', id, number)}
        </Field>
      </div>
      <Field label={t('budget.form.note')}>
        {(id) => (
          <textarea
            id={id}
            className="input"
            rows={3}
            maxLength={5000}
            value={form.note}
            onChange={(event) => set({ note: event.target.value })}
          />
        )}
      </Field>
      <Field label={t('budget.form.receipts')}>
        {(id) => (
          <textarea
            id={id}
            className="input"
            dir="ltr"
            rows={2}
            value={form.receipts}
            placeholder={t('budget.form.receiptsPlaceholder')}
            onChange={(event) => set({ receipts: event.target.value })}
          />
        )}
      </Field>
      <Problem problem={problem} />
      <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
        {before ? t('budget.form.save') : t('budget.form.add')}
      </button>
      {key && (
        <DeleteButton
          onDelete={() => void run(() => savePrivate(key, null), t('budget.form.deleted'))}
        />
      )}
    </form>
  );
}

/**
 * The "mine" tab: this code's private purchases, which only this code can read (the server keeps
 * them per code). The whole in shekels by the reference rates, the totals by
 * currency, and the tax-free refunds still to collect at customs.
 */
export function PrivateBudget({ onLocked }: { onLocked: () => void }) {
  const { t } = useTranslation();
  const content = useContentProps();
  const { items, status } = usePrivateItems();
  const [sheet, setSheet] = useState<{ entry?: [string, PrivateItem] } | null>(null);
  useEffect(() => {
    void loadPrivate();
  }, []);
  const rows = byNewest(items);
  const totals = privateTotals(rows.map(([, item]) => item));
  const sums = CURRENCIES.filter((each) => totals.byCurrency[each] !== undefined).map((each) =>
    formatOriginal(totals.byCurrency[each]!, each),
  );
  const converted = totals.byCurrency.JPY !== undefined || totals.byCurrency.USD !== undefined;
  const close = () => setSheet(null);
  const sheetTitle = sheet?.entry ? t('budget.private.edit') : t('budget.private.add');

  return (
    <div className="private-budget">
      <Card className="private-total">
        <span className="muted">
          <Lock size={14} aria-hidden="true" /> {t('budget.private.onlyYou')}
        </span>
        <strong className="num">{formatShekelsRounded(totals.shekels)}</strong>
        {sums.length > 0 && (
          // bdi keeps "¥ + ₪" in order but lets the line sit on the page's own side.
          <span className="muted num">
            <bdi dir="ltr">{sums.join(' + ')}</bdi>
          </span>
        )}
        <span className="muted">
          {[
            // Only a total with yen or dollars in it is converted, so only then is it "roughly".
            converted && t('budget.private.converted', { date: rateDate }),
            totals.unconverted > 0 && t('budget.private.missingDollarRate'),
            t('budget.private.count', { count: rows.length }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {status === 'saved' && <small className="muted">{t('budget.private.savedCopy')}</small>}
        {status === 'failed' && <small className="muted">{t('budget.private.failed')}</small>}
      </Card>

      {totals.taxRefund > 0 && (
        <Card className="private-tax">
          <b>
            {t('budget.private.taxTitle', {
              amount: formatYen(totals.taxRefund),
              count: totals.taxCount,
            })}
          </b>
          <small className="muted">{t('budget.private.taxNote')}</small>
        </Card>
      )}

      {status === 'loading' && !rows.length ? (
        <p className="small-note">{t('budget.private.loading')}</p>
      ) : !rows.length ? (
        <p className="small-note">{t('budget.private.empty')}</p>
      ) : (
        <ul className="activity">
          {rows.map(([key, item]) => (
            <li key={key} className="activity-row">
              <button
                type="button"
                className="row-open activity-open"
                aria-label={t('budget.openOne', { title: item.title })}
                onClick={() => setSheet({ entry: [key, item] })}
              >
                <span className="activity-date num" dir="ltr">
                  {formatDayDot(item.date)}
                </span>
                <span className="activity-text">
                  <bdi {...content}>{item.title}</bdi>
                  {item.taxRefund ? <Pill tone="mint">{t('budget.private.taxFree')}</Pill> : null}
                </span>
                <span className="activity-amount num">
                  <bdi>{formatOriginal(item.amount, item.currency)}</bdi>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        className="fab"
        aria-label={t('budget.private.add')}
        onClick={() => setSheet({})}
      >
        <Plus size={30} strokeWidth={2.4} aria-hidden="true" />
      </button>

      {sheet &&
        createPortal(
          <Sheet label={sheetTitle} onClose={close}>
            <SheetHeader title={sheetTitle} onClose={close} />
            <div className="sheet-body">
              <PrivateSheetForm entry={sheet.entry} onDone={close} onLocked={onLocked} />
            </div>
          </Sheet>,
          document.body,
        )}
    </div>
  );
}
