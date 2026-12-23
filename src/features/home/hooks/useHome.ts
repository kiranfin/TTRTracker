import { router } from 'expo-router';
import { useMemo } from 'react';

import { invalidateApiCache } from '@/src/api/client';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { EventSummary } from '@/src/types/events';
import { getCurrentBackendSeason } from '@/src/utils/dates';
import { formatPersonName, getFirstName, getTtrDeltaSince, getTtrSeries, getWinRatePercent, parseOptionalNumber } from '../utils';
import { useHomeClub, clubSchedulePath } from './useHomeClub';
import { useHomeEvents } from './useHomeEvents';
import { useHomeGoal } from './useHomeGoal';
import { useHomeMe } from './useHomeMe';
import { useLoaderSettlers } from './useLoaderSettlers';

/** Everything the home screen shows and does. The loaders live in the hooks it composes. */
export function useHome() {
  const { t } = useI18n();
  const { settle, waitFor } = useLoaderSettlers();

  const me = useHomeMe(t, settle);
  const club = useHomeClub(t, settle);
  const events = useHomeEvents(t, settle);
  const { meHistory, meApiHistoryData } = me;
  const { meClub } = club;

  const displayName = formatPersonName(meHistory?.personName) || me.meStoredName || t('home.profileFallback');
  const firstName = meHistory?.personName ? getFirstName(meHistory.personName) : '';
  const clubName = meHistory?.clubName;

  const currentTtr = parseOptionalNumber(meHistory?.ttr) ?? parseOptionalNumber(meApiHistoryData?.ttr);
  const qTtr = parseOptionalNumber(meHistory?.qttr) ?? parseOptionalNumber(meApiHistoryData?.qttr);
  const maxTtr = parseOptionalNumber(meHistory?.maxTtr) ?? parseOptionalNumber(meApiHistoryData?.maxTtr);

  const historyEvents = meHistory?.events;
  const goal = useHomeGoal(historyEvents, currentTtr);

  const recentEvents = useMemo(() => [...(historyEvents ?? [])].reverse().slice(0, 3), [historyEvents]);
  const ttrSeries = useMemo(() => getTtrSeries(historyEvents ?? []).slice(-30), [historyEvents]);
  const ttrDelta30 = useMemo(() => getTtrDeltaSince(historyEvents ?? [], 30), [historyEvents]);
  const winRate = useMemo(() => getWinRatePercent(historyEvents ?? []), [historyEvents]);

  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    await invalidateApiCache('/api/events');

    const schedulePath = clubSchedulePath(meClub);
    if (schedulePath) await invalidateApiCache(schedulePath);

    await Promise.all([
      waitFor('me', me.refreshMe),
      waitFor('club', club.reloadClubSilently),
      waitFor('events', events.refreshEvents),
    ]);
  });

  function openMeProfile() {
    if (!me.meNuid) {
      router.push('/settings');
      return;
    }

    router.push({
      pathname: '/(tabs)/player/[nuid]',
      params: {
        nuid: me.meNuid,
        title: displayName,
        clubName: clubName ?? meClub?.clubName ?? meClub?.title ?? '',
        // With a stored club the profile finds the public TTR even without myTischtennis.
        organization: meClub?.organization ?? '',
        clubNumber: meClub?.clubNumber ?? '',
      },
    });
  }

  function openAllEvents() {
    router.push('/events');
  }

  function openEvent(event: EventSummary) {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  }

  function openMyClub() {
    if (!meClub) {
      router.push('/search');
      return;
    }

    router.push({
      pathname: '/(tabs)/club/[clubKey]',
      params: {
        clubKey: `${meClub.organization}-${meClub.clubNumber}`,
        organization: meClub.organization,
        clubNumber: meClub.clubNumber,
        title: meClub.title ?? meClub.clubName ?? t('entities.club'),
        clubName: meClub.clubName ?? meClub.title ?? '',
        state: meClub.state ?? '',
        season: meClub.season ?? getCurrentBackendSeason(),
      },
    });
  }

  return {
    refreshing,
    onRefresh,
    meNuid: me.meNuid,
    firstName,
    clubName,
    currentTtr,
    qTtr,
    maxTtr,
    recentEvents,
    ttrSeries,
    ttrDelta30,
    goal,
    winRate,
    meLoading: me.meLoading,
    meError: me.meError,
    meUnavailableReason: me.meUnavailableReason,
    meExpiredShowing: me.meExpiredShowing,
    meFreshness: me.meFreshness,
    meClub,
    clubCompletedMatches: club.clubCompletedMatches,
    clubUpcomingMatches: club.clubUpcomingMatches,
    clubLoading: club.clubLoading,
    clubError: club.clubError,
    selectMePlayer: me.selectMePlayer,
    reloadMe: me.reloadMe,
    eventsWidgetEnabled: events.eventsWidgetEnabled,
    upcomingEvents: events.upcomingEvents,
    eventsLoading: events.eventsLoading,
    eventsError: events.eventsError,
    openMeProfile,
    openMyClub,
    openAllEvents,
    openEvent,
  };
}
