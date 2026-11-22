import { removeJson } from './storage';

/** Saved values no feature reads any more (the hand-stamped book became automatic stamps). */
const RETIRED_KEYS = ['stampBook'] as const;

/** Clears retired values from this phone once at start-up, so they don't linger. */
export function forgetRetired() {
  for (const key of RETIRED_KEYS) removeJson(key);
}
