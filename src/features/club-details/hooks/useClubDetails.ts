import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { ClubTab } from '../types';
import { emptyToUndefined, getClubFavoriteIds, getInitialSeason, parseClubKey } from '../utils';
import { useClubMembership } from './useClubMembership';
import { useClubRoster } from './useClubRoster';
import { useClubSchedule } from './useClubSchedule';

/** Everything the club screen shows and does. The parts live in the hooks it composes. */
export function useClubDetails() {
  const params = useLocalSearchParams<Record<string, string>>();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<ClubTab>('teams');

  const parsedClubKey = useMemo(() => parseClubKey(params.clubKey), [params.clubKey]);

  const title = emptyToUndefined(params.title) ?? emptyToUndefined(params.clubName) ?? t('club.defaultTitle');
  const organization = emptyToUndefined(params.organization) ?? parsedClubKey.organization;
  const clubNumber = emptyToUndefined(params.clubNumber) ?? parsedClubKey.clubNumber;
  const clubNameForPlayers = emptyToUndefined(params.clubName) ?? emptyToUndefined(params.title);
  const clubFavoriteIds = useMemo(
    () => getClubFavoriteIds(organization, clubNumber, params.clubKey),
    [organization, clubNumber, params.clubKey],
  );

  const roster = useClubRoster({
    organization,
    clubNumber,
    clubNameForPlayers,
    clubSlug: params.clubSlug,
    initialSeason: getInitialSeason(params.season),
    t,
  });

  const scheduleSeason = useMemo(
    () => getInitialSeason(params.season ?? roster.teams[0]?.season),
    [params.season, roster.teams],
  );

  const schedule = useClubSchedule({
    organization,
    clubNumber,
    teams: roster.teams,
    teamsLoaded: roster.teamsLoaded,
    clubFailed: Boolean(roster.error),
    season: scheduleSeason,
    t,
  });

  const membership = useClubMembership({
    organization,
    clubNumber,
    clubFavoriteIds,
    title,
    clubName: clubNameForPlayers,
    state: params.state,
    organizationName: params.organizationName,
    clubSlug: params.clubSlug,
    season: scheduleSeason,
    t,
  });

  const { refreshing, onRefresh } = usePullToRefresh(roster.refreshRoster);

  return {
    params,
    refreshing,
    onRefresh,
    title,
    info: roster.info,
    summary: roster.summary,
    canClaimClub: membership.canClaimClub,
    organization,
    clubNumber,
    activeTab,
    setActiveTab,
    teams: roster.teams,
    players: roster.players,
    loading: roster.loading,
    error: roster.error,
    playersError: roster.playersError,
    playersFreshness: roster.playersFreshness,
    scheduleSeason,
    ...schedule,
    isMyClub: membership.isMyClub,
    meClubLoading: membership.meClubLoading,
    isFavoriteClub: membership.isFavoriteClub,
    favoriteClubLoading: membership.favoriteClubLoading,
    toggleMyClub: membership.toggleMyClub,
    toggleFavoriteClub: membership.toggleFavoriteClub,
  };
}

export type ClubDetailsController = ReturnType<typeof useClubDetails>;
