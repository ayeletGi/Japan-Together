import { useEffect, useRef, useState, type MouseEvent } from 'react';

/** How long the press ripple plays before the link opens. */
export const RIPPLE_MS = 280;

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Lets a tapped hash link show a press ripple before it opens: a plain tap marks the link as
 * pressed and follows it once the ripple has played (at once with reduced motion). Taps with a
 * modifier key keep the browser's own behaviour.
 */
export function usePressedLink() {
  const [pressed, setPressed] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    const href = event.currentTarget.getAttribute('href') ?? '';
    window.clearTimeout(timer.current);
    // Reduced motion turns the ripple's animation off, so it would only flash solid pink: open at once.
    if (reducedMotion()) {
      setPressed(null);
      window.location.hash = href;
      return;
    }
    setPressed(href);
    timer.current = window.setTimeout(() => {
      setPressed(null);
      window.location.hash = href;
    }, RIPPLE_MS);
  };

  return { pressed, onClick };
}
