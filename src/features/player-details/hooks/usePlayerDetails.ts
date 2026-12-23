import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Share } from 'react-native';

import { invalidateApiCache } from '@/src/api/client';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { normalizeMePlayerNuid } from '@/src/storage/mePlayer';
import type { NormalizedTtrHistoryEvent, PlayerRatingSource } from '@/src/types/tttracker';
import { devOr } from '@/src/utils/errorText';
import { buildShareUrl, withShareLink } from '@/src/utils/shareLinks';
import type { Freshness } from '@/src/utils/staleness';
import { estimateToHistory } from '../estimate';
import type { ClubRouteParams } from '../types';
import { computePlayerStats, getTtrDeltaSince, parseOptionalNumber } from '../utils';
import { usePlayerEstimate, usePlayerRating } from './usePlayerRating';
import { usePlayerEventList } from './usePlayerEventList';
import { usePlayerHistory } from './usePlayerHistory';
import { usePlayerProfileState } from './usePlayerProfileState';
import { useResolvedClub } from './useResolvedClub';

const NO_EVENTS: NormalizedTtrHistoryEvent[] = [];

/** Everything the player profile screen shows and does. The parts live in the hooks it composes. */
export function usePlayerDetails() {
  const params = useLocalSearchParams<Record<string, string>>();
  const { t } = useI18n();
  const [comparePickerOpen, setComparePickerOpen] = useState(false);

  const nuid = params.nuid;
  const routeClubKey = params.clubKey?.trim() ?? '';
  const title = params.title ?? params.name ?? t('player.defaultTitle');

  const official = usePlayerHistory(nuid, t);
  const { officialHistory } = official;

  // Name for the club search in the backend, only if it is a real name and not a placeholder.
  const lookupName = officialHistory?.personName ?? params.title ?? params.name ?? undefined;
  // The estimate must not feed its own club name back into its query, so the lookup only uses the official one.
  const lookupClubName = officialHistory?.clubName ?? params.clubName;
  const resolvedClub = useResolvedClub(routeClubKey, lookupClubName);

  const routeClubRouteParams: ClubRouteParams | null = routeClubKey
    ? {
        clubKey: routeClubKey,
        title: lookupClubName ?? t('entities.club'),
        organization: params.organization ?? '',
        organizationName: params.organizationName ?? '',
        clubNumber: params.clubNumber ?? '',
        state: params.state ?? '',
        externalId: params.externalId ?? '',
      }
    : null;

  const clubRouteParams = routeClubRouteParams ?? resolvedClub;
  const effectiveClubKey = clubRouteParams?.clubKey?.trim() ?? '';
  const clubOrganization = clubRouteParams?.organization || params.organization || undefined;
  const clubNumber = clubRouteParams?.clubNumber || params.clubNumber || undefined;

  const lookup = { nuid, clubOrganization, clubNumber, clubName: lookupClubName, lookupName };
  const rating = usePlayerRating(lookup);
  const { estimate, estimateFreshness } = usePlayerEstimate(lookup, official.unavailableReason !== null);

  // Without the official history the profile shows the one estimated from public match reports.
  const estimatedHistory = useMemo(
    () => (estimate && estimate.events.length > 0 ? estimateToHistory(estimate) : null),
    [estimate],
  );
  const history = officialHistory ?? estimatedHistory;
  const historyIsEstimated = officialHistory === null && estimatedHistory !== null;
  const estimatePending = historyIsEstimated && (estimate?.coverage.pending ?? 0) > 0;
  const displayName = history?.personName ?? title;
  const clubName = history?.clubName ?? params.clubName;

  const officialTtr = parseOptionalNumber(officialHistory?.ttr) ?? parseOptionalNumber(official.apiHistoryData?.ttr);
  const fallbackRating = estimate?.rating ?? rating.publicRating;
  const currentTtr = officialTtr ?? fallbackRating?.value ?? parseOptionalNumber(params.ttr);
  const qTtr = parseOptionalNumber(history?.qttr) ?? parseOptionalNumber(official.apiHistoryData?.qttr);
  const maxTtr = parseOptionalNumber(history?.maxTtr) ?? parseOptionalNumber(official.apiHistoryData?.maxTtr);

  // The value from the route parameters has no known source and therefore gets no badge.
  const ttrSource: PlayerRatingSource | undefined =
    officialTtr !== undefined ? 'official' : fallbackRating ? fallbackRating.source : undefined;

  // Hint only for the source whose value is currently displayed.
  const freshness: Freshness | null =
    officialTtr !== undefined
      ? official.historyFreshness
      : estimate?.rating
        ? estimateFreshness
        : rating.publicRating
          ? rating.ratingFreshness
          : null;

  const events = history?.events ?? NO_EVENTS;
  const eventList = usePlayerEventList(events, official.loading);
  const stats = useMemo(() => computePlayerStats(events), [events]);
  const monthlyDelta = useMemo(() => getTtrDeltaSince(events, 30), [events]);

  const profile = usePlayerProfileState({ nuid, displayName, clubName, currentTtr, qTtr, t });

  // Pull to refresh: only the public paths are discarded. The personal history comes from the device and
  // keeps its own freshness (15 minutes) so a pull does not trigger additional myTT requests.
  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    if (!nuid) return;

    const encoded = encodeURIComponent(nuid);
    await invalidateApiCache(`/api/players/${encoded}`);
    await invalidateApiCache(`/api/shared/players/${encoded}`);

    rating.refresh();

    await official.loadHistory(true);
  });

  // Share as text with a link to the page of the backend: "Max Mustermann (TTV X): TTR 1520, QTTR 1498"
  function sharePlayer() {
    const who = clubName ? `${displayName} (${clubName})` : displayName;
    const ratings = [
      currentTtr !== undefined ? `TTR ${currentTtr}` : null,
      qTtr !== undefined ? `QTTR ${qTtr}` : null,
    ].filter(Boolean);

    const text = ratings.length > 0 ? t('share.player', { who, ratings: ratings.join(', ') }) : who;
    const url = nuid ? buildShareUrl('player', nuid, { n: displayName, c: clubName, r: currentTtr }) : null;

    Share.share({ message: withShareLink(text, url) }).catch(() => undefined);
  }

  function pushCompare(leftNuid: string, leftTitle: string) {
    router.push({
      pathname: '/player/player-compare',
      params: {
        leftNuid,
        rightNuid: profile.normalizedCurrentNuid,
        leftTitle,
        rightTitle: displayName,
      },
    });
  }

  // Without "me" the opponent is chosen first instead of showing an error message.
  function openCompare() {
    if (!profile.normalizedCurrentNuid) {
      official.setError(devOr(t, 'player.missingNuid', 'errors.notAvailable'));
      return;
    }

    const meNuid = normalizeMePlayerNuid(profile.storedMePlayerNuid);

    if (meNuid && meNuid !== profile.normalizedCurrentNuid) {
      pushCompare(meNuid, t('player.meShort'));
      return;
    }

    setComparePickerOpen(true);
  }

  function compareWith(otherNuid: string, otherName?: string) {
    if (!otherNuid || otherNuid === profile.normalizedCurrentNuid) return;

    pushCompare(otherNuid, otherName ?? '');
  }

  function openClubDetails() {
    if (!effectiveClubKey) {
      official.setError(t('player.missingClubKey'));
      return;
    }

    router.push({
      pathname: '/club/[clubKey]',
      params: {
        clubKey: effectiveClubKey,
        title: clubRouteParams?.title ?? clubName ?? t('entities.club'),
        organization: clubRouteParams?.organization ?? params.organization ?? '',
        organizationName: clubRouteParams?.organizationName ?? params.organizationName ?? '',
        clubNumber: clubRouteParams?.clubNumber ?? params.clubNumber ?? '',
        state: clubRouteParams?.state ?? params.state ?? '',
        externalId: clubRouteParams?.externalId ?? params.externalId ?? '',
      },
    });
  }

  return {
    nuid,
    sharePlayer,
    refreshing,
    onRefresh,
    displayName,
    clubName,
    ranks: rating.ranks,
    history,
    historyIsEstimated,
    estimatePending,
    loading: official.loading,
    error: official.error,
    officialUnavailable: official.unavailableReason !== null,
    unavailableReason: official.unavailableReason,
    currentTtr,
    ttrSource,
    freshness,
    sharedBy: official.sharedBy,
    qTtr,
    maxTtr,
    monthlyDelta,
    stats,
    hasMePlayer: profile.hasMePlayer,
    isMeProfile: profile.isMeProfile,
    canClaimProfile: profile.canClaimProfile,
    mePlayerLoading: profile.mePlayerLoading,
    isFavoritePlayer: profile.isFavoritePlayer,
    effectiveClubKey,
    clubOrganization,
    clubNumber,
    comparePickerOpen,
    setComparePickerOpen,
    ...eventList,
    toggleMeProfile: profile.toggleMeProfile,
    toggleFavoritePlayer: profile.toggleFavoritePlayer,
    openCompare,
    compareWith,
    openClubDetails,
  };
}
export type PlayerDetailsController = ReturnType<typeof usePlayerDetails>;
