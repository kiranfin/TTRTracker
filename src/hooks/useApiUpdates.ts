import { useEffect, useRef } from 'react';
import { subscribeApiUpdates } from '../api/responseCache';

/**
 * Calls `onUpdate` when the app has refreshed a backend path in the background (stale-while-revalidate).
 * `prefix` refers to the path without base URL, e.g. "/api/leagues/TTBW/26--27/12345", or is a function that checks the path. The function should be stable (useCallback), otherwise the hook resubscribes on every render.
 * `onUpdate` should reread the data quietly (without a loading indicator): the cache now has the fresh state, no new request goes out.
 */
export function useApiUpdates(
    prefix: string | ((path: string) => boolean) | null | undefined,
    onUpdate: () => void,
) {
  const callback = useRef(onUpdate);

  useEffect(() => {
    callback.current = onUpdate;
  });

  useEffect(() => {
    if (!prefix) return;

    return subscribeApiUpdates((event) => {
      if (typeof prefix === 'function' ? prefix(event.path) : event.path.startsWith(prefix)) {
        callback.current();
      }
    });
  }, [prefix]);
}
