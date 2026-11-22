import { Check } from 'lucide-react';

/** The small green ✓ on the corner of a day chip or a stop's stamp that is done. */
export function DoneTick() {
  return (
    <span className="done-tick" aria-hidden="true">
      <Check size={11} strokeWidth={3} />
    </span>
  );
}
