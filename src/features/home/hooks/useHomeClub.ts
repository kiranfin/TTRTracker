import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ttApi } from '@/src/api/tttracker';
import { syncRemindersFromSchedule } from '@/src/features/notifications/checks/matches';
import { publishNextMatch, publishNoClub } from '@/src/features/widget/writers';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useLiveMatches } from '@/src/hooks/useLiveMatches';
import type { useI18n } from '@/src/i18n/I18nProvider';
import { getMeClub, type MeClub } from '@/src/storage/meClub';
import { HOME_FRESH_MS } from '@/src/storage/myttSnapshots';
import { describeApiError } from '@/src/utils/apiErrors';
import { getCurrentBackendSeason, getDefaultSeasonDateRange } from '@/src/utils/dates';
import type { HomeClubMatch } from '../types';
import {
  compareMatchesNewestFirst,
  compareMatchesOldestFirst,
  isCompletedClubMatch,
  isUpcomingClubMatch,
  normalizeHomeClubSchedule,
} from '../utils';
import type { LoaderKind } from './useLoaderSettlers';

type Translate = ReturnType<typeof useI18n>['t'];

/** API path of the club schedule, also used to drop its cache entry on pull to refresh. */
export function clubSchedulePath(club: MeClub | null) {
  if (!club?.organization || !club.clubNumber) return null;

  return `/api/clubs/${encodeURIComponent(club.organization)}/${encodeURIComponent(club.clubNumber)}/schedule`;
}

/** The stored club of the home screen with its season schedule, split into last results and next matches. */
export function useHomeClub(t: Translate, settle: (kind: LoaderKind) => void) {
  const [meClub, setMeClub] = useState<MeClub | null>(null);
  // All meetings of the season. The last two results and the next two matches are only picked after the live
  // score so a running or just finished match is in the right place.
  const [clubMatches, setClubMatches] = useState<HomeClubMatch[]>([]);
  const [clubLoading, setClubLoading] = useState(false);
  const [clubError, setClubError] = useState<string | null>(null);
  // Is raised when the app has refreshed the club schedule in the background. Then it rereads quietly.
  const [clubRefreshTick, setClubRefreshTick] = useState(0);
  const clubSilentRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadStoredClub() {
        try {
          const stored = await getMeClub();

          if (!active) return;

          setMeClub(stored);

          if (!stored) publishNoClub().catch(() => undefined);
        } catch {
          if (!active) return;

          setMeClub(null);
        }
      }

      loadStoredClub().catch(() => undefined);

      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => {
    let active = true;

    async function loadClubMatches() {
      if (!meClub?.organization || !meClub.clubNumber) {
        setClubMatches([]);
        setClubError(null);
        setClubLoading(false);
        settle('club');
        return;
      }

      const silent = clubSilentRef.current;
      clubSilentRef.current = false;

      if (!silent) {
        setClubLoading(true);
        setClubError(null);
        setClubMatches([]);
      }

      try {
        const season = meClub.season ?? getCurrentBackendSeason();
        const dateRange = getDefaultSeasonDateRange(season);

        const response = await ttApi.getClubSchedule(
          meClub.organization,
          meClub.clubNumber,
          season,
          dateRange.dateStart,
          dateRange.dateEnd,
          meClub.clubSlug ?? 'x',
          { maxAgeMs: HOME_FRESH_MS },
        );

        if (!active) return;

        const schedule = normalizeHomeClubSchedule(response);

        setClubMatches(schedule);

        // Reschedule reminders with the fresh schedule (reschedules move along that way).
        syncRemindersFromSchedule(schedule).catch(() => undefined);

        // The "Next match" widget gets the same schedule.
        publishNextMatch(schedule, meClub).catch(() => undefined);
      } catch (error) {
        if (!active) return;

        setClubMatches([]);
        setClubError(describeApiError(error, t, 'home.clubMatchesError'));
      } finally {
        if (active) {
          setClubLoading(false);
        }

        settle('club');
      }
    }

    loadClubMatches().catch(() => undefined);

    return () => {
      active = false;
    };
  }, [meClub, clubRefreshTick, settle, t]);

  // Running meetings with the score from the match report, the schedule does not know it.
  const liveClubMatches = useLiveMatches(clubMatches, { label: 'home' });

  const clubCompletedMatches = useMemo(
    () => liveClubMatches.filter(isCompletedClubMatch).sort(compareMatchesNewestFirst).slice(0, 2),
    [liveClubMatches],
  );

  const clubUpcomingMatches = useMemo(
    () => liveClubMatches.filter(isUpcomingClubMatch).sort(compareMatchesOldestFirst).slice(0, 2),
    [liveClubMatches],
  );

  function reloadClubSilently() {
    clubSilentRef.current = true;
    setClubRefreshTick((tick) => tick + 1);
  }

  useApiUpdates(clubSchedulePath(meClub), reloadClubSilently);

  return {
    meClub,
    clubCompletedMatches,
    clubUpcomingMatches,
    clubLoading,
    clubError,
    reloadClubSilently,
  };
}
