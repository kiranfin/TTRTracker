import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { buildSeason } from '@/src/features/widget/snapshot';
import { getTtrGoal } from '@/src/storage/ttrGoal';
import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { getTtrGoalProgress, type TtrGoalProgress } from '@/src/utils/ttrGoal';

export type HomeGoal = TtrGoalProgress & { goal: number };

/**
 * The TTR goal from the settings with the progress since the start of the season, or null without a goal or a TTR.
 * Reloads on focus, so a goal changed in the settings shows right away.
 */
export function useHomeGoal(events: NormalizedTtrHistoryEvent[] | undefined, ttr: number | undefined): HomeGoal | null {
  const [goal, setGoal] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      getTtrGoal()
        .then((stored) => {
          if (active) setGoal(stored);
        })
        .catch((error: unknown) => console.warn('TTR goal could not be loaded', error));

      return () => {
        active = false;
      };
    }, []),
  );

  return useMemo(() => {
    if (goal === null || ttr === undefined) return null;

    const start = buildSeason(events ?? [], ttr).startTtr ?? ttr;

    return { goal, ...getTtrGoalProgress(ttr, start, goal) };
  }, [events, goal, ttr]);
}
