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

// Laufende Begegnungen fragt das Handy direkt bei myTischtennis ab (wie Benachrichtigung und Spielseite), im Takt von
// deviceLivePollDelay. Klappt das nicht, kommt der Stand vom Backend, dann richtet sich der nächste Abruf nach dem
// Ablauf des Backend Caches (nextLivePollDelay): vorher käme nur derselbe Stand zurück.
// Mehr als so viele Begegnungen gleichzeitig abzufragen belastet das Kontingent von myTischtennis zu stark.
const MAX_MEETINGS = 3;

function clampDelay(ms: number) {
  return Math.min(MAX_LIVE_POLL_MS, Math.max(MIN_LIVE_POLL_MS, ms));
}

type UseLiveMatchesOptions<T> = {
  // Nur diese Begegnungen werden live abgefragt (z. B. die des eigenen Vereins), die anderen behalten den Spielplan Stand.
  isRelevant?: (match: T) => boolean;
  // Name der Liste im Debug Bereich ("home", "club", "league", "team")
  label?: string;
};

/**
 * Zeigt Begegnungen, die gerade laufen oder gleich beginnen, mit dem Stand aus dem Spielbericht.
 * Der Spielplan hinkt hinterher: er wird nur alle paar Minuten aktualisiert und kennt den laufenden
 * Zwischenstand gar nicht, ein laufendes Spiel stünde dort noch mit der Uhrzeit des Beginns.
 * Liefert die Liste mit Status und Ergebnis der Begegnungen, die der Spielbericht schon kennt.
 */
export function useLiveMatches<T extends LiveMatchLike>(matches: T[], options: UseLiveMatchesOptions<T> = {}): T[] {
  const [overlays, setOverlays] = useState<Record<string, LiveOverlay>>({});
  const isRelevantRef = useRef(options.isRelevant);
  const hasFilter = Boolean(options.isRelevant);
  const mounted = useRef(true);
  const pausedUntilRef = useRef(0);
  // Abstand bis zum nächsten Abruf, das Minimum über die Begegnungen des letzten Durchlaufs.
  const nextDelayRef = useRef(DEFAULT_LIVE_POLL_MS);
  // Setzt den Timer neu, sobald ein Abruf einen neuen Abstand ergeben hat (kommt von useLivePolling).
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

  // Spielplan mit dem bisher bekannten Live Stand. Auf dieser Liste wird entschieden, was noch abgefragt wird:
  // beendete Begegnungen fallen heraus, und eine laufende hat ein längeres Zeitfenster als eine ohne Stand.
  const applied = useMemo(
      () => (Object.keys(overlays).length === 0 ? matches : matches.map((match) => applyOverlay(match, match.id ? overlays[match.id] : undefined))),
      [matches, overlays],
  );

  const appliedRef = useRef(applied);

  useEffect(() => {
    appliedRef.current = applied;
  });

  const poll = useCallback(async () => {
    // Pausieren Handy und Backend (429, Verifizierung), kämen nur alte Stände zurück. Pausiert nur einer, fragt der andere.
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

            // Das Backend nur fragen, wenn es nicht selbst pausiert (sonst käme sofort wieder ein 429).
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

            // Nur das Backend pausiert hier, das Handy versucht es im nächsten Durchlauf wieder selbst.
            if (pauseUntil) pausedUntilRef.current = Math.max(pausedUntilRef.current, pauseUntil);

            const resumeAt = getLiveResumeAt(pausedUntilRef.current);

            delays.push(resumeAt > 0 ? clampDelay(resumeAt - Date.now() + 1000) : DEFAULT_LIVE_POLL_MS);

            // Ein Fehler lässt den bisherigen Stand stehen, der nächste Durchlauf versucht es erneut.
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

  // Sobald eine Liste da ist (oder neu geladen wurde), gleich einmal nachsehen.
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
