import { useRef, useCallback } from "react";

/**
 * Returns a debounced version of the callback that delays invocation
 * until `delayMs` has elapsed since the last call. Handles cleanup
 * on unmount automatically.
 *
 * Use to prevent rapid-fire API calls from pull-to-refresh or button spam.
 */
export function useDebouncedCallback<T extends (...args: never[]) => void>(
  callback: T,
  delayMs: number,
): T {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const debounced = useCallback(
    ((...args: never[]) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        callbackRef.current(...args);
      }, delayMs);
    }) as T,
    [delayMs],
  );

  return debounced;
}

/**
 * Returns a throttled version of the callback — fires at most once per
 * `limitMs`. Useful for scroll-driven or rapid state changes.
 */
export function useThrottledCallback<T extends (...args: never[]) => void>(
  callback: T,
  limitMs: number,
): T {
  const lastRunRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const throttled = useCallback(
    ((...args: never[]) => {
      const now = Date.now();
      if (now - lastRunRef.current >= limitMs) {
        lastRunRef.current = now;
        callbackRef.current(...args);
      } else if (!timerRef.current) {
        timerRef.current = setTimeout(() => {
          lastRunRef.current = Date.now();
          timerRef.current = null;
          callbackRef.current(...args);
        }, limitMs - (now - lastRunRef.current));
      }
    }) as T,
    [limitMs],
  );

  return throttled;
}
