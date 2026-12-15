import { useCallback, useEffect, useRef, useState } from 'react';

// State for "pull to refresh". fn reloads and is done when the new data is there.
// The hook swallows errors, the screens show their own error states.
export function usePullToRefresh(fn: () => Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);
  const running = useRef(false);
  const latest = useRef(fn);

  useEffect(() => {
    latest.current = fn;
  });

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const onRefresh = useCallback(async () => {
    // A second pull while loading starts nothing new.
    if (running.current) return;

    running.current = true;
    setRefreshing(true);

    try {
      await latest.current();
    } catch {
      // Fehler zeigt der Screen selbst
    } finally {
      running.current = false;
      if (mounted.current) setRefreshing(false);
    }
  }, []);

  return { refreshing, onRefresh };
}
