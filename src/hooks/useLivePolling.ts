import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

type LivePollingOptions = {
  enabled: boolean;
  // Fixed interval between two fetches. With getDelayMs only the fallback.
  intervalMs: number;
  // Interval until the next fetch, asked again after every fetch (e.g. after the backend cache expires).
  // The screen reports through reschedule() that the time has changed (e.g. after the first fetch).
  getDelayMs?: () => number;
};

/**
 * Calls `poll` every `intervalMs` as long as `enabled` holds, the screen is in the foreground and the app is active.
 * When the screen or app returns to the foreground, it reloads once immediately because nothing was updated in between. The very first start triggers no extra load, the screen does that itself.
 *
 * With `getDelayMs` a chain of timers runs instead of a fixed interval, whose interval is computed anew each time. `reschedule` resets the running timer (with the current interval), e.g. after a fetch by the screen.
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
        // An error during a fetch does not end the chain.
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
      // Back in the foreground: update immediately, then the chain continues with the new interval.
      if (resumed) {
        Promise.resolve(pollRef.current()).catch(() => undefined).finally(() => schedule());
      } else {
        schedule();
      }

      return clearTimer;
    }

    // Back in the foreground: update immediately, not only after a full interval.
    if (resumed) {
      pollRef.current();
    }

    const timer = setInterval(() => pollRef.current(), intervalMs);

    return () => clearInterval(timer);
  }, [running, intervalMs, schedule, clearTimer]);

  return { reschedule: schedule };
}
