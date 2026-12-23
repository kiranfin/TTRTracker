import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { refreshWidgets } from '@/src/features/widget/refresh';
import { isWidgetPlaced } from '@/src/features/widget/snapshot';
import { getEventsWidgetEnabled, setEventsWidgetEnabled } from '@/src/storage/eventsWidget';
import { getMeBirthYear, setMeBirthYear } from '@/src/storage/mePlayer';
import { getRankBadgesEnabled, setRankBadgesEnabled } from '@/src/storage/rankBadges';
import { getTtrGoal, parseTtrGoal, setTtrGoal } from '@/src/storage/ttrGoal';

/** Switches and numbers that change what the app shows: events widget, rank badges, TTR goal, birth year. */
export function useDisplaySettings() {
  const [eventsWidgetEnabled, setEventsWidgetEnabledState] = useState(false);
  // Ranking badges on player profiles: on by default.
  const [rankBadgesEnabled, setRankBadgesEnabledState] = useState(true);
  // TTR goal for the widget, null without a goal
  const [ttrGoal, setTtrGoalState] = useState<number | null>(null);
  const [birthYear, setBirthYearState] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      Promise.all([getEventsWidgetEnabled(), getRankBadgesEnabled(), getTtrGoal(), getMeBirthYear()])
        .then(([storedEventsWidget, storedRankBadges, storedGoal, storedBirthYear]) => {
          if (!active) return;

          setEventsWidgetEnabledState(storedEventsWidget);
          setRankBadgesEnabledState(storedRankBadges);
          setTtrGoalState(storedGoal);
          setBirthYearState(storedBirthYear);
        })
        .catch(() => undefined);

      return () => {
        active = false;
      };
    }, []),
  );

  async function handleToggleEventsWidget(next: boolean) {
    setEventsWidgetEnabledState(next);

    try {
      await setEventsWidgetEnabled(next);
    } catch {
      setEventsWidgetEnabledState(!next);
    }
  }

  async function handleToggleRankBadges(next: boolean) {
    setRankBadgesEnabledState(next);

    try {
      await setRankBadgesEnabled(next);
    } catch {
      setRankBadgesEnabledState(!next);
    }
  }

  // Stores the TTR goal (null deletes it) and redraws the widgets. Returns false if it did not work.
  async function saveTtrGoal(goal: number | null) {
    const previous = ttrGoal;

    setTtrGoalState(goal);

    try {
      await setTtrGoal(goal);

      // The widget reads the goal itself when drawing, it only needs the nudge
      if (await isWidgetPlaced()) await refreshWidgets();

      return true;
    } catch {
      setTtrGoalState(previous);

      return false;
    }
  }

  /** From the text field: false on invalid input or an error. */
  async function handleSaveTtrGoal(input: string) {
    const goal = parseTtrGoal(input);

    return goal === null ? false : saveTtrGoal(goal);
  }

  function handleClearTtrGoal() {
    return saveTtrGoal(null);
  }

  // Birth year for the change factor in the TTR calculator (null deletes it). Returns false if it did not
  // work.
  async function handleSaveBirthYear(year: number | null) {
    try {
      await setMeBirthYear(year);
      setBirthYearState(year);

      return true;
    } catch {
      return false;
    }
  }

  return {
    eventsWidgetEnabled,
    handleToggleEventsWidget,
    rankBadgesEnabled,
    handleToggleRankBadges,
    ttrGoal,
    birthYear,
    handleSaveBirthYear,
    handleSaveTtrGoal,
    handleClearTtrGoal,
  };
}
