import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { setLiveActivity } from '@/src/api/debugStats';
import { getLiveResumeAt, getPauseUntilFromError, isBackendPaused, isLivePaused } from '@/src/api/livePause';
import { ttApi } from '@/src/api/tttracker';
import {
  applyOverlay,
  DEFAULT_LIVE_POLL_MS,
  deviceLivePollDelay,
  isSameOverlay,
  LIVE_REFETCH_AGE_MS,
  MAX_LIVE_POLL_MS,
  MIN_LIVE_POLL_MS,
  mayHaveLiveMatches,
  nextLivePollDelay,
  pickLiveCandidates,
  scoreToOverlay,
  type LiveMatchLike,
  type LiveOverlay,
} from '@/src/utils/liveMeetings';
import { useLivePolling } from './useLivePolling';

// Running meetings are asked by the phone directly at myTischtennis (like notification and match page), at the pace of deviceLivePollDelay. If that fails the score comes from the backend, then the next fetch follows the expiry of the backend cache (nextLivePollDelay): before that only the same score would come back.
// Polling more than this many meetings at the same time strains the myTischtennis quota too much.
const MAX_MEETINGS = 3;

function clampDelay(ms: number) {
  return Math.min(MAX_LIVE_POLL_MS, Math.max(MIN_LIVE_POLL_MS, ms));
}

type UseLiveMatchesOptions<T> = {
  // Only these meetings are polled live (e.g. those of the own club), the others keep the schedule state.
  isRelevant?: (match: T) => boolean;
  // Name of the list in the debug area ("home", "club", "league", "team")
  label?: string;
};

/**
 * Shows meetings that are running or about to start, with the score from the match report.
 * The schedule lags behind: it is only refreshed every few minutes and does not know the running intermediate score at all, a running match would still show the start time there.
 * Returns the list with status and result of the meetings the match report already knows.
 */
export function useLiveMatches<T extends LiveMatchLike>(matches: T[], options: UseLiveMatchesOptions<T> = {}): T[] {
  const [overlays, setOverlays] = useState<Record<string, LiveOverlay>>({});
  const isRelevantRef = useRef(options.isRelevant);
  const hasFilter = Boolean(options.isRelevant);
  const mounted = useRef(true);
  const pausedUntilRef = useRef(0);
  // Interval until the next fetch, the minimum over the meetings of the last pass.
  const nextDelayRef = useRef(DEFAULT_LIVE_POLL_MS);
  // Resets the timer as soon as a fetch has produced a new interval (comes from useLivePolling).
  const rescheduleRef = useRef(() => {});
  const [debugId] = useState(() => `${options.label ?? 'liste'}-${Math.random().toString(36).slice(2, 6)}`);

  useEffect(() => {
    isRelevantRef.current = options.isRelevant;
  });

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      setLiveActivity(debugId, 0);
    };
  }, [debugId]);

  // Schedule with the live score known so far. This list decides what is still polled: finished meetings drop
  // out, and a running one has a longer time window than one without a score.
  const applied = useMemo(
      () => (Object.keys(overlays).length === 0 ? matches : matches.map((match) => applyOverlay(match, match.id ? overlays[match.id] : undefined))),
      [matches, overlays],
  );

  const appliedRef = useRef(applied);

  useEffect(() => {
    appliedRef.current = applied;
  });

  const poll = useCallback(async () => {
    // If phone and backend both pause (429, verification), only old scores would come back. If only one
    // pauses, the other asks.
    if (isLivePaused(pausedUntilRef.current)) {
      nextDelayRef.current = clampDelay(getLiveResumeAt(pausedUntilRef.current) - Date.now() + 1000);
      rescheduleRef.current();

      return;
    }

    const filter = isRelevantRef.current;
    const pool = filter ? appliedRef.current.filter(filter) : appliedRef.current;
    const candidates = pickLiveCandidates(pool, Date.now(), MAX_MEETINGS);

    setLiveActivity(debugId, candidates.length);

    if (candidates.length === 0) {
      nextDelayRef.current = DEFAULT_LIVE_POLL_MS;
      rescheduleRef.current();

      return;
    }

    const delays: number[] = [];

    const results = await Promise.all(
        candidates.map(async (match) => {
          try {
            const device = await ttApi.getMeetingScoreFromDevice(match.id!).catch(() => null);

            if (device) {
              delays.push(deviceLivePollDelay(candidates.length, device.quotaRemaining));

              return [match.id!, scoreToOverlay(device.data)] as const;
            }

            // Only ask the backend if it is not pausing itself (otherwise a 429 would come right away again).
            if (isBackendPaused(pausedUntilRef.current)) {
              const resumeAt = getLiveResumeAt(pausedUntilRef.current);

              delays.push(resumeAt > 0 ? clampDelay(resumeAt - Date.now() + 1000) : DEFAULT_LIVE_POLL_MS);

              return null;
            }

            const response = await ttApi.getMeetingScore(match.id!, { maxAgeMs: LIVE_REFETCH_AGE_MS });

            delays.push(nextLivePollDelay(response.meta, Date.now()));

            return [match.id!, scoreToOverlay(response.data)] as const;
          } catch (error) {
            const pauseUntil = getPauseUntilFromError(error);

            // Only the backend pauses here, the phone tries itself again in the next pass.
            if (pauseUntil) pausedUntilRef.current = Math.max(pausedUntilRef.current, pauseUntil);

            const resumeAt = getLiveResumeAt(pausedUntilRef.current);

            delays.push(resumeAt > 0 ? clampDelay(resumeAt - Date.now() + 1000) : DEFAULT_LIVE_POLL_MS);

            // An error leaves the previous state in place, the next pass tries again.
            return null;
          }
        }),
    );

    nextDelayRef.current = delays.length > 0 ? Math.min(...delays) : DEFAULT_LIVE_POLL_MS;
    rescheduleRef.current();

    if (!mounted.current) return;

    setOverlays((previous) => {
      let next = previous;

      for (const result of results) {
        if (!result) continue;

        const [id, overlay] = result;

        if (isSameOverlay(previous[id], overlay ?? undefined)) continue;

        if (next === previous) next = { ...previous };

        if (overlay) {
          next[id] = overlay;
        } else {
          delete next[id];
        }
      }

      return next;
    });
  }, [debugId]);

  const mayBeLive = useMemo(() => {
    const pool = options.isRelevant ? applied.filter(options.isRelevant) : applied;

    return mayHaveLiveMatches(pool, Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applied, hasFilter]);

  // As soon as a list is there (or was reloaded), check once right away.
  useEffect(() => {
    if (mayBeLive) poll().catch(() => undefined);
  }, [matches, mayBeLive, poll]);

  useEffect(() => {
    if (!mayBeLive) setLiveActivity(debugId, 0);
  }, [mayBeLive, debugId]);


  const { reschedule } = useLivePolling(() => poll().catch(() => undefined), {
    enabled: mayBeLive,
    intervalMs: DEFAULT_LIVE_POLL_MS,
    getDelayMs: () => nextDelayRef.current,
  });

  useEffect(() => {
    rescheduleRef.current = reschedule;
  }, [reschedule]);

  return applied;
}
