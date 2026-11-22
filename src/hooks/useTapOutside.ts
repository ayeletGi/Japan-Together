import { useEffect, useRef, type RefObject } from 'react';

/** While `active`, calls `onOutside` on any tap that lands outside `ref` (to fold a menu away). */
export function useTapOutside(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onOutside: () => void,
) {
  // The latest callback, so callers can pass an inline one without re-adding the listener.
  const latest = useRef(onOutside);
  latest.current = onOutside;
  useEffect(() => {
    if (!active) return;
    const onDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) latest.current();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [ref, active]);
}
