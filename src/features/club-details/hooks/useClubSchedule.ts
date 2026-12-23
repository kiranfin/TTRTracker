import { useEffect, useMemo, useState } from 'react';

import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useLiveMatches } from '@/src/hooks/useLiveMatches';
import type { useI18n } from '@/src/i18n/I18nProvider';
import type { ClubTeam } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import { getDefaultSeasonDateRange } from '@/src/utils/dates';
import type { Freshness } from '@/src/utils/staleness';
import type { ClubApiWithOptionalEndpoints, ClubScheduleMatch } from '../types';
import {
  filterScheduleMatches,
  findNextMatch,
  groupScheduleByDate,
  isValidDateInput,
  loadClubSchedule,
  type ScheduleFilter,
} from '../utils';
import { clubApiPath } from './useClubRoster';

type Args = {
  organization: string | undefined;
  clubNumber: string | undefined;
  teams: ClubTeam[];
  teamsLoaded: boolean;
  /** The club could not be loaded at all, so there is no schedule to load either. */
  clubFailed: boolean;
  season: string;
  t: ReturnType<typeof useI18n>['t'];
};

/**
 * The season schedule of a club: the loaded period, the filter chips and the custom date range.
 * It loads once the teams are there and reloads when the period changes.
 */
export function useClubSchedule({ organization, clubNumber, teams, teamsLoaded, clubFailed, season, t }: Args) {
  const initialRange = getDefaultSeasonDateRange(season);

  const [loadedMatches, setLoadedMatches] = useState<ClubScheduleMatch[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleFreshness, setScheduleFreshness] = useState<Freshness | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [dateStartDraft, setDateStartDraft] = useState(initialRange.dateStart);
  const [dateEndDraft, setDateEndDraft] = useState(initialRange.dateEnd);
  const [appliedDateStart, setAppliedDateStart] = useState(initialRange.dateStart);
  const [appliedDateEnd, setAppliedDateEnd] = useState(initialRange.dateEnd);
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('all');

  // Running meetings with the score from the match report, the schedule does not know it.
  const scheduleMatches = useLiveMatches(loadedMatches, { label: 'club' });

  function setPeriod(dateStart: string, dateEnd: string) {
    setDateStartDraft(dateStart);
    setDateEndDraft(dateEnd);
    setAppliedDateStart(dateStart);
    setAppliedDateEnd(dateEnd);
  }

  useEffect(() => {
    const defaultRange = getDefaultSeasonDateRange(season);

    setPeriod(defaultRange.dateStart, defaultRange.dateEnd);
  }, [season]);

  // A fresh (non silent) club load empties the teams, the old schedule must not stay on screen meanwhile.
  useEffect(() => {
    if (teamsLoaded) return;

    setLoadedMatches([]);
    setScheduleError(null);
  }, [teamsLoaded]);

  useEffect(() => {
    async function loadScheduleForFilter() {
      if (!organization || !clubNumber || !teamsLoaded || clubFailed) return;

      if (!isValidDateInput(appliedDateStart) || !isValidDateInput(appliedDateEnd)) {
        setLoadedMatches([]);
        setScheduleError(t('club.invalidDateRange'));
        return;
      }

      setScheduleLoading(true);
      setScheduleError(null);

      try {
        const result = await loadClubSchedule(ttApi as ClubApiWithOptionalEndpoints, organization, clubNumber, teams, {
          season,
          dateStart: appliedDateStart,
          dateEnd: appliedDateEnd,
        });

        setLoadedMatches(result.matches);
        setScheduleFreshness(result.freshness);
      } catch (loadError) {
        setLoadedMatches([]);
        setScheduleFreshness(null);
        setScheduleError(describeApiError(loadError, t, 'club.scheduleLoadError'));
      } finally {
        setScheduleLoading(false);
      }
    }

    loadScheduleForFilter().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization, clubNumber, teams, teamsLoaded, clubFailed, season, appliedDateStart, appliedDateEnd]);

  // If the app refreshed the schedule in the background, reread quietly (comes from the cache).
  const clubPath = clubApiPath(organization, clubNumber);

  useApiUpdates(clubPath ? `${clubPath}/schedule` : null, () => {
    if (
      !organization ||
      !clubNumber ||
      !teamsLoaded ||
      !isValidDateInput(appliedDateStart) ||
      !isValidDateInput(appliedDateEnd)
    ) {
      return;
    }

    loadClubSchedule(ttApi as ClubApiWithOptionalEndpoints, organization, clubNumber, teams, {
      season,
      dateStart: appliedDateStart,
      dateEnd: appliedDateEnd,
    })
      .then((result) => {
        setLoadedMatches(result.matches);
        setScheduleFreshness(result.freshness);
      })
      .catch(() => undefined);
  });

  const filteredMatches = useMemo(
    () => filterScheduleMatches(scheduleMatches, scheduleFilter),
    [scheduleFilter, scheduleMatches],
  );

  const scheduleGroups = useMemo(() => {
    const groups = groupScheduleByDate(filteredMatches);
    return scheduleFilter === 'past' ? [...groups].reverse() : groups;
  }, [filteredMatches, scheduleFilter]);

  const nextMatch = useMemo(() => findNextMatch(scheduleMatches), [scheduleMatches]);

  function applyCustomPeriod() {
    if (!isValidDateInput(dateStartDraft) || !isValidDateInput(dateEndDraft)) {
      setScheduleError(t('club.invalidDateRange'));
      return false;
    }

    setAppliedDateStart(dateStartDraft.trim());
    setAppliedDateEnd(dateEndDraft.trim());
    setScheduleFilter('custom');
    return true;
  }

  function resetSchedulePeriod() {
    const defaultRange = getDefaultSeasonDateRange(season);

    setPeriod(defaultRange.dateStart, defaultRange.dateEnd);
    setScheduleFilter('all');
  }

  // Upcoming/past/all need the full season. If a custom period was active before, it is reset.
  function selectScheduleFilter(filter: ScheduleFilter) {
    if (filter === 'custom') return;

    if (scheduleFilter === 'custom') {
      resetSchedulePeriod();
    }

    setScheduleFilter(filter);
  }

  return {
    scheduleMatches,
    filteredMatches,
    scheduleGroups,
    nextMatch,
    scheduleLoading,
    scheduleFreshness,
    scheduleError,
    scheduleFilter,
    selectScheduleFilter,
    dateStartDraft,
    dateEndDraft,
    setDateStartDraft,
    setDateEndDraft,
    applyCustomPeriod,
    resetSchedulePeriod,
  };
}
