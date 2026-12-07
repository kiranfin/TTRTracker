import { useCallback, useEffect, useRef, useState } from 'react';

// Zustand für "Ziehen zum Aktualisieren". fn lädt neu und ist fertig, wenn die neuen Daten da sind.
// Fehler schluckt der Hook, die Screens zeigen ihre eigenen Fehlerzustände.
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
    // Ein zweites Ziehen während des Ladens startet nichts Neues.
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
