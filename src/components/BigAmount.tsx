import './BigAmount.css';

/** A money total in the display font, the main number of a card. */
export function BigAmount({ children }: { children: string }) {
  return <strong className="big-amount num">{children}</strong>;
}
