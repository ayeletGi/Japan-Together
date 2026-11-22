import { LockKeyhole } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorReason, unlock } from '../../lib/liveEdit';
import './live-edit.css';

/** A labelled field of the live forms, with an optional hint under it. */
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="live-field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}

/** Asks for the personal code once per phone. */
export function UnlockForm({ onUnlocked }: { onUnlocked: () => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="live-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await unlock(code);
          onUnlocked();
        } catch (failure) {
          setError(t(`live.errors.${errorReason(failure)}`));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="live-intro">
        <LockKeyhole size={18} aria-hidden="true" />
        {t('live.locked')}
      </p>
      <Field label={t('live.code')} hint={t('live.codeHint')}>
        {(id) => (
          <input
            id={id}
            className="input live-code"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]*"
            maxLength={12}
            dir="ltr"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoFocus
            required
          />
        )}
      </Field>
      {error && (
        <p className="live-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
        {t('live.unlock')}
      </button>
    </form>
  );
}
