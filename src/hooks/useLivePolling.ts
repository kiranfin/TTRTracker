import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

type LivePollingOptions = {
  enabled: boolean;
  // Fester Abstand zwischen zwei Abrufen. Mit getDelayMs nur der Rückfall.
  intervalMs: number;
  // Abstand bis zum nächsten Abruf, nach jedem Abruf neu gefragt (z. B. nach dem Ablauf des Backend Caches).
  // Der Screen meldet über reschedule(), dass sich der Zeitpunkt geändert hat (z. B. nach dem ersten Abruf).
  getDelayMs?: () => number;
};

/**
 * Ruft `poll` alle `intervalMs`, solange `enabled` gilt, der Screen im Vordergrund ist und die App aktiv ist.
 * Kommt der Screen oder die App zurück in den Vordergrund, wird sofort einmal nachgeladen, weil dazwischen
 * nichts aktualisiert wurde. Der allererste Start löst kein zusätzliches Laden aus, das macht der Screen selbst.
 *
 * Mit `getDelayMs` läuft statt eines festen Intervalls eine Kette von Timern, deren Abstand sich jedes Mal neu
 * ergibt. `reschedule` setzt den laufenden Timer neu (mit dem aktuellen Abstand), z. B. nach einem Abruf des Screens.
 */
export function useLivePolling(poll: () => void | Promise<unknown>, { enabled, intervalMs, getDelayMs }: LivePollingOptions) {
  const pollRef = useRef(poll);
  const getDelayRef = useRef(getDelayMs);
  const [focused, setFocused] = useState(true);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const wasRunning = useRef(false);
  const hasRunBefore = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runningRef = useRef(false);

  useEffect(() => {
    pollRef.current = poll;
    getDelayRef.current = getDelayMs;
  });

  useFocusEffect(
      useCallback(() => {
        setFocused(true);

        return () => setFocused(false);
      }, []),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));

    return () => subscription.remove();
  }, []);

  const running = enabled && focused && appActive;

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const schedule = useCallback(() => {
    clearTimer();

    const getDelay = getDelayRef.current;

    if (!runningRef.current || !getDelay) return;

    timerRef.current = setTimeout(async () => {
      timerRef.current = null;

      try {
        await pollRef.current();
      } catch {
        // Ein Fehler beim Abruf beendet die Kette nicht.
      }

      schedule();
    }, getDelay());
  }, [clearTimer]);

  useEffect(() => {
    runningRef.current = running;

    if (!running) {
      wasRunning.current = false;
      clearTimer();
      return;
    }

    const resumed = !wasRunning.current && hasRunBefore.current;

    wasRunning.current = true;
    hasRunBefore.current = true;

    if (getDelayRef.current) {
      // Wieder im Vordergrund: sofort aktualisieren, danach läuft die Kette mit dem neuen Abstand weiter.
      if (resumed) {
        Promise.resolve(pollRef.current()).catch(() => undefined).finally(() => schedule());
      } else {
        schedule();
      }

      return clearTimer;
    }

    // Wieder im Vordergrund: sofort aktualisieren, nicht erst nach einem vollen Intervall.
    if (resumed) {
      pollRef.current();
    }

    const timer = setInterval(() => pollRef.current(), intervalMs);

    return () => clearInterval(timer);
  }, [running, intervalMs, schedule, clearTimer]);

  return { reschedule: schedule };
}
