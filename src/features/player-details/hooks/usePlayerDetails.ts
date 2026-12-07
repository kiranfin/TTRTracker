import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Share } from 'react-native';

import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { hapticLight } from '@/src/utils/haptics';
import { useI18n } from '@/src/i18n/I18nProvider';
import { addFavorite, isFavorite, removeFavorite } from '@/src/storage/favorites';
import { getRankBadgesEnabled } from '@/src/storage/rankBadges';
import {
  clearMePlayerNuid,
  getMePlayerNuid,
  normalizeMePlayerNuid,
  setMePlayerName,
  setMePlayerNuid as saveMePlayerNuid,
} from '@/src/storage/mePlayer';
import type {
  NormalizedPlayerTtrHistory,
  NormalizedTtrHistoryEvent,
  PlayerRanks,
  PlayerRating,
  PlayerTtrEstimate,
  PlayerRatingSource,
} from '@/src/types/tttracker';
import { estimateToHistory, TTR_ESTIMATE_ENABLED } from '../estimate';
import { sharedFreshness, sharedToHistory } from '../shared';
import { useOnMyttConnected } from '@/src/features/mytt';
import { getMyttUnavailableReason, type MyttUnavailableReason } from '@/src/features/mytt/utils/errors';
import { normalizeClub, normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { describeApiError } from '@/src/utils/apiErrors';
import { getFreshness, type Freshness } from '@/src/utils/staleness';
import type { ChartRangeId, ClubRouteParams, LeagueOption, PlayerStats } from '../types';
import {
  CHART_RANGES,
  PAGE_SIZE,
  PLAYER_FAVORITE_TYPE,
  getEventTtr,
  getEventWinLoss,
  getPlayerHistoryData,
  getTtrDeltaSince,
  groupEventsByMonth,
  historyEventMatchesSearch,
  isFiniteNumber,
  normalizeClubLookupText,
  parseDateTimestamp,
  parseOptionalNumber,
  subtractMonths,
} from '../utils';
import { devOr } from '@/src/utils/errorText';
import { buildShareUrl, withShareLink } from '@/src/utils/shareLinks';

export function usePlayerDetails() {
  const params = useLocalSearchParams<Record<string, string>>();
  const { t } = useI18n();

  const [officialHistory, setOfficialHistory] = useState<NormalizedPlayerTtrHistory | null>(null);
  const [estimate, setEstimate] = useState<PlayerTtrEstimate | null>(null);
  const [apiHistoryData, setApiHistoryData] = useState<Record<string, unknown> | null>(null);
  const [resolvedClubRouteParams, setResolvedClubRouteParams] = useState<ClubRouteParams | null>(null);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [chartRange, setChartRange] = useState<ChartRangeId>('12m');
  const [selectedLeague, setSelectedLeague] = useState<string | null>(null);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [leagueSheetOpen, setLeagueSheetOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailableReason, setUnavailableReason] = useState<MyttUnavailableReason | null>(null);
  // Wird nach einem Login erhöht, damit der offizielle Verlauf neu geladen wird.
  const [reloadKey, setReloadKey] = useState(0);
  // Ziehen zum Aktualisieren: öffentlichen Wert neu holen, ohne den angezeigten vorher zu leeren.
  const [ratingReloadKey, setRatingReloadKey] = useState(0);
  const keepRatingOnReload = useRef(false);
  const [publicRating, setPublicRating] = useState<PlayerRating | null>(null);
  // Plätze aus derselben Antwort wie der öffentliche TTR, ohne eigenen Abruf.
  const [publicRanks, setPublicRanks] = useState<PlayerRanks | null>(null);
  const [rankBadgesEnabled, setRankBadgesEnabled] = useState(true);
  // Stand je Quelle, wenn sie aus einem älteren Stand kommt (sonst null).
  const [historyFreshness, setHistoryFreshness] = useState<Freshness | null>(null);
  // Von wem der angezeigte Verlauf geteilt wurde (Snapshot einer Freigabe), sonst null.
  const [sharedBy, setSharedBy] = useState<{ username: string | null } | null>(null);
  const [ratingFreshness, setRatingFreshness] = useState<Freshness | null>(null);
  const [estimateFreshness, setEstimateFreshness] = useState<Freshness | null>(null);

  const [storedMePlayerNuid, setStoredMePlayerNuid] = useState<string | null>(null);
  const [mePlayerLoading, setMePlayerLoading] = useState(false);
  // Verhindert, dass der "Bist du das?" Hinweis kurz aufblitzt, bevor der Speicher gelesen ist.
  const [mePlayerChecked, setMePlayerChecked] = useState(false);

  const [isFavoritePlayer, setIsFavoritePlayer] = useState(false);
  const [comparePickerOpen, setComparePickerOpen] = useState(false);

  const reloadAfterConnect = useCallback(() => {
    // Ein bewusstes Neuladen soll auch die zwischengespeicherten öffentlichen Werte neu holen.
    invalidateApiCache('/api/players').catch(() => undefined);
    setReloadKey((current) => current + 1);
  }, []);
  useOnMyttConnected(reloadAfterConnect);

  const nuid = params.nuid;
  const routeClubKey = params.clubKey?.trim() ?? '';
  const normalizedCurrentNuid = normalizeMePlayerNuid(nuid);
  const hasMePlayer = normalizeMePlayerNuid(storedMePlayerNuid).length > 0;
  const isMeProfile =
      normalizedCurrentNuid.length > 0 && normalizeMePlayerNuid(storedMePlayerNuid) === normalizedCurrentNuid;
  const canClaimProfile = mePlayerChecked && !hasMePlayer && normalizedCurrentNuid.length > 0;
  const title = params.title ?? params.name ?? t('player.defaultTitle');

  // Ohne offiziellen Verlauf zeigt das Profil den aus öffentlichen Spielberichten geschätzten.
  const estimatedHistory = useMemo(() => (estimate && estimate.events.length > 0 ? estimateToHistory(estimate) : null), [estimate]);
  const history = officialHistory ?? estimatedHistory;
  const historyIsEstimated = officialHistory === null && estimatedHistory !== null;
  const estimatePending = historyIsEstimated && (estimate?.coverage.pending ?? 0) > 0;

  const displayName = history?.personName ?? title;
  // Name für die Vereinssuche im Backend, nur wenn es ein echter Name und kein Platzhalter ist.
  const lookupName = officialHistory?.personName ?? params.title ?? params.name ?? undefined;
  const clubName = history?.clubName ?? params.clubName;

  const routeClubRouteParams: ClubRouteParams | null = routeClubKey
      ? {
        clubKey: routeClubKey,
        title: clubName ?? t('entities.club'),
        organization: params.organization ?? '',
        organizationName: params.organizationName ?? '',
        clubNumber: params.clubNumber ?? '',
        state: params.state ?? '',
        externalId: params.externalId ?? '',
      }
      : null;

  const clubRouteParams = routeClubRouteParams ?? resolvedClubRouteParams;
  const effectiveClubKey = clubRouteParams?.clubKey?.trim() ?? '';
  const clubOrganization = clubRouteParams?.organization || params.organization || undefined;
  const clubNumber = clubRouteParams?.clubNumber || params.clubNumber || undefined;

  // silent: Daten bleiben stehen und werden erst bei Ankunft der neuen ausgetauscht (Ziehen zum Aktualisieren)
  async function loadHistory(silent: boolean) {
    if (!nuid) {
      setLoading(false);
      setError(devOr(t, 'player.missingNuid', 'errors.notAvailable'));
      setApiHistoryData(null);
      return;
    }

    setError(null);

    if (!silent) {
      setLoading(true);
      setUnavailableReason(null);
      setVisibleCount(PAGE_SIZE);
      setExpandedEventId(null);
      setApiHistoryData(null);
      setOfficialHistory(null);
      setHistoryFreshness(null);
      setSharedBy(null);
    }

    try {
      const response = await ttApi.getPlayerTtrHistory(nuid);
      setUnavailableReason(null);
      setSharedBy(null);
      setApiHistoryData(getPlayerHistoryData(response));
      setOfficialHistory(normalizePlayerTtrHistory(response));
      setHistoryFreshness(getFreshness(response.meta));
    } catch (loadError) {
      const reason = getMyttUnavailableReason(loadError);

      if (reason) {
        // Ohne eigene Verbindung kann jemand den Stand mit dir teilen (Freigabe).
        const shared = await ttApi.getSharedPlayer(nuid).catch(() => null);
        const sharedHistory = shared ? sharedToHistory(shared) : null;

        if (shared && sharedHistory) {
          setUnavailableReason(null);
          setApiHistoryData(getPlayerHistoryData(sharedHistory));
          setOfficialHistory(normalizePlayerTtrHistory(sharedHistory));
          setHistoryFreshness(sharedFreshness(shared));
          setSharedBy(shared.data.owner);
        } else {
          setUnavailableReason(reason);
        }
      } else {
        setError(describeApiError(loadError, t, 'player.historyLoadError'));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory(false).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nuid, reloadKey]);

  // Ziehen zum Aktualisieren: nur die öffentlichen Pfade werden verworfen. Der persönliche Verlauf kommt vom Gerät
  // und behält seine eigene Frische (15 Minuten), damit ein Ziehen nicht zusätzliche myTT Anfragen auslöst.
  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    if (!nuid) return;

    const encoded = encodeURIComponent(nuid);
    await invalidateApiCache(`/api/players/${encoded}`);
    await invalidateApiCache(`/api/shared/players/${encoded}`);

    keepRatingOnReload.current = true;
    setRatingReloadKey((current) => current + 1);

    await loadHistory(true);
  });

  // Ohne Vereinsschlüssel in den Route-Parametern wird der Verein über den Namen gesucht.
  useEffect(() => {
    let active = true;

    async function resolveClubKeyFromClubName() {
      setResolvedClubRouteParams(null);

      if (routeClubKey) return;

      const searchName = clubName?.trim();

      if (!searchName) return;

      try {
        const rows = await ttApi.searchClubs(searchName);

        if (!active) return;

        const normalizedClubs = Array.isArray(rows) ? rows.map((row) => normalizeClub(row)) : [];
        const wantedName = normalizeClubLookupText(searchName);

        const exactMatch = normalizedClubs.find((club) => normalizeClubLookupText(club.name) === wantedName);

        const fuzzyMatch =
            exactMatch ??
            normalizedClubs.find((club) => {
              const candidateName = normalizeClubLookupText(club.name);

              return candidateName.includes(wantedName) || wantedName.includes(candidateName);
            });

        if (!fuzzyMatch) return;

        setResolvedClubRouteParams({
          clubKey: fuzzyMatch.id,
          title: fuzzyMatch.name,
          organization: fuzzyMatch.organization ?? '',
          organizationName: fuzzyMatch.organizationName ?? '',
          clubNumber: fuzzyMatch.clubNumber ?? '',
          state: fuzzyMatch.state ?? '',
          externalId: fuzzyMatch.externalId ?? '',
        });
      } catch {
        if (!active) return;

        setResolvedClubRouteParams(null);
      }
    }

    resolveClubKeyFromClubName().catch(() => undefined);

    return () => {
      active = false;
    };
  }, [routeClubKey, clubName]);

  // Die Einstellung kann in den Einstellungen wechseln, also bei jedem Anzeigen des Profils neu lesen.
  useFocusEffect(
      useCallback(() => {
        let active = true;

        getRankBadgesEnabled()
            .then((enabled) => {
              if (active) setRankBadgesEnabled(enabled);
            })
            .catch(() => undefined);

        return () => {
          active = false;
        };
      }, []),
  );

  // Öffentlicher Wert aus der Vereinsliste. Schlägt das fehl, bleibt einfach der Wert aus den Route-Parametern.
  useEffect(() => {
    let active = true;

    if (!keepRatingOnReload.current) {
      setPublicRating(null);
      setPublicRanks(null);
      setRatingFreshness(null);
    }

    keepRatingOnReload.current = false;

    if (!nuid || (!(clubOrganization && clubNumber) && !lookupName)) return;

    ttApi
        .getPlayerRating(nuid, { organization: clubOrganization, clubNumber, clubName, name: lookupName })
        .then((response) => {
          if (!active) return;

          setPublicRating(response.data.rating);
          setPublicRanks(response.data.ranks ?? null);
          setRatingFreshness(getFreshness(response.meta, response.data.rating?.asOf));
        })
        .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [nuid, clubOrganization, clubNumber, clubName, lookupName, ratingReloadKey]);

  // Ohne myTischtennis Verbindung wird der Verlauf aus öffentlichen Spielberichten geschätzt.
  // Vorerst aus: dann bleibt der öffentliche Wert (publicRating) aus dem Effekt darüber.
  useEffect(() => {
    let active = true;

    setEstimate(null);
    setEstimateFreshness(null);

    if (!TTR_ESTIMATE_ENABLED || !unavailableReason || !nuid || (!(clubOrganization && clubNumber) && !lookupName)) return;

    ttApi
        .getPlayerTtrEstimate(nuid, { organization: clubOrganization, clubNumber, clubName, name: lookupName })
        .then((response) => {
          if (!active) return;

          setEstimate(response.data);
          setEstimateFreshness(getFreshness(response.meta, response.data.publicRating?.asOf));
        })
        .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [nuid, clubOrganization, clubNumber, clubName, lookupName, unavailableReason]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setExpandedEventId(null);
  }, [selectedLeague, historySearchQuery]);

  useEffect(() => {
    let active = true;

    getMePlayerNuid()
        .then((stored) => {
          if (active) setStoredMePlayerNuid(stored);
        })
        .catch(() => {
          if (active) setStoredMePlayerNuid(null);
        })
        .finally(() => {
          if (active) setMePlayerChecked(true);
        });

    return () => {
      active = false;
    };
  }, [nuid]);

  useEffect(() => {
    let active = true;

    if (!normalizedCurrentNuid) {
      setIsFavoritePlayer(false);
      return;
    }

    isFavorite(PLAYER_FAVORITE_TYPE, normalizedCurrentNuid)
        .then((favorite) => {
          if (active) setIsFavoritePlayer(favorite);
        })
        .catch(() => {
          if (active) setIsFavoritePlayer(false);
        });

    return () => {
      active = false;
    };
  }, [normalizedCurrentNuid]);

  const officialTtr = parseOptionalNumber(officialHistory?.ttr) ?? parseOptionalNumber(apiHistoryData?.ttr);
  const fallbackRating = estimate?.rating ?? publicRating;
  const currentTtr = officialTtr ?? fallbackRating?.value ?? parseOptionalNumber(params.ttr);

  // Der Wert aus den Route-Parametern hat keine bekannte Quelle und bekommt deshalb kein Badge.
  const ttrSource: PlayerRatingSource | undefined =
      officialTtr !== undefined ? 'official' : fallbackRating ? fallbackRating.source : undefined;

  // Hinweis nur für die Quelle, deren Wert gerade angezeigt wird.
  const freshness: Freshness | null =
      officialTtr !== undefined
          ? historyFreshness
          : estimate?.rating
              ? estimateFreshness
              : publicRating
                  ? ratingFreshness
                  : null;

  const qTtr = parseOptionalNumber(history?.qttr) ?? parseOptionalNumber(apiHistoryData?.qttr);
  const maxTtr = parseOptionalNumber(history?.maxTtr) ?? parseOptionalNumber(apiHistoryData?.maxTtr);

  // Teilen als Text mit Link auf die Seite des Backends: "Max Mustermann (TTV X): TTR 1520, QTTR 1498"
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

  async function toggleMeProfile() {
    if (!nuid) return;

    setMePlayerLoading(true);

    try {
      if (isMeProfile) {
        await clearMePlayerNuid();
        setStoredMePlayerNuid(null);
        hapticLight();
        return;
      }

      const saved = await saveMePlayerNuid(normalizedCurrentNuid);
      await setMePlayerName(displayName);
      setStoredMePlayerNuid(saved);
      hapticLight();
    } catch {
      // Keine sichtbare Statusmeldung: Der Hinweis bleibt einfach im bisherigen Zustand.
    } finally {
      setMePlayerLoading(false);
    }
  }

  async function toggleFavoritePlayer() {
    if (!normalizedCurrentNuid) return;

    try {
      if (isFavoritePlayer) {
        await removeFavorite(PLAYER_FAVORITE_TYPE, normalizedCurrentNuid);
        setIsFavoritePlayer(false);
        hapticLight();
        return;
      }

      await addFavorite({
        type: PLAYER_FAVORITE_TYPE,
        id: normalizedCurrentNuid,
        title: displayName,
        name: displayName,
        label: displayName,
        subtitle: clubName ?? t('entities.clubUnknown'),
        description: clubName,
        clubName,
        nuid: normalizedCurrentNuid,
        ttr: currentTtr,
        qttr: qTtr,
        meta: currentTtr !== undefined ? `TTR ${currentTtr}` : undefined,
      } as Parameters<typeof addFavorite>[0]);

      setIsFavoritePlayer(true);
      hapticLight();
    } catch {
      // Keine sichtbare Statusmeldung: Der Stern bleibt einfach im bisherigen Zustand.
    }
  }

  function pushCompare(leftNuid: string, leftTitle: string) {
    router.push({
      pathname: '/player/player-compare',
      params: {
        leftNuid,
        rightNuid: normalizedCurrentNuid,
        leftTitle,
        rightTitle: displayName,
      },
    });
  }

  // Ohne "Ich" wird erst der Gegner gewählt, statt eine Fehlermeldung zu zeigen.
  function openCompare() {
    if (!normalizedCurrentNuid) {
      setError(devOr(t, 'player.missingNuid', 'errors.notAvailable'));
      return;
    }

    const meNuid = normalizeMePlayerNuid(storedMePlayerNuid);

    if (meNuid && meNuid !== normalizedCurrentNuid) {
      pushCompare(meNuid, t('player.meShort'));
      return;
    }

    setComparePickerOpen(true);
  }

  function compareWith(otherNuid: string, otherName?: string) {
    if (!otherNuid || otherNuid === normalizedCurrentNuid) return;

    pushCompare(otherNuid, otherName ?? '');
  }

  function openClubDetails() {
    if (!effectiveClubKey) {
      setError(t('player.missingClubKey'));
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

  const allEventsNewestFirst = useMemo(() => [...(history?.events ?? [])].reverse(), [history?.events]);

  // Reihenfolge nach letzter Teilnahme, damit die aktuelle Saison oben im Liga-Filter steht.
  const leagueOptions = useMemo<LeagueOption[]>(() => {
    const counts = new Map<string, number>();

    allEventsNewestFirst.forEach((event) => {
      if (event.leagueName) counts.set(event.leagueName, (counts.get(event.leagueName) ?? 0) + 1);
    });

    return [...counts].map(([name, count]) => ({ name, count }));
  }, [allEventsNewestFirst]);

  const filteredEventsNewestFirst = useMemo(() => {
    return allEventsNewestFirst.filter((event) => {
      const matchesLeague = !selectedLeague || event.leagueName === selectedLeague;
      const matchesSearch = historyEventMatchesSearch(event, historySearchQuery);

      return matchesLeague && matchesSearch;
    });
  }, [allEventsNewestFirst, selectedLeague, historySearchQuery]);

  const visibleEvents = useMemo(
      () => filteredEventsNewestFirst.slice(0, visibleCount),
      [filteredEventsNewestFirst, visibleCount],
  );

  const monthGroups = useMemo(() => groupEventsByMonth(visibleEvents), [visibleEvents]);
  const hasMoreEvents = visibleCount < filteredEventsNewestFirst.length;

  const allChartEvents = useMemo(
      () => (history?.events ?? []).filter((event) => getEventTtr(event) !== undefined),
      [history?.events],
  );

  const chartEvents = useMemo(() => {
    const selectedRange = CHART_RANGES.find((range) => range.id === chartRange);

    if (!selectedRange?.months) return allChartEvents;

    const latestTimestamp = allChartEvents.reduce((latest, event) => {
      const timestamp = parseDateTimestamp(event.date);
      if (timestamp === undefined) return latest;
      return Math.max(latest, timestamp);
    }, 0);

    if (!latestTimestamp) return allChartEvents;

    const cutoff = subtractMonths(new Date(latestTimestamp), selectedRange.months).getTime();

    return allChartEvents.filter((event) => {
      const timestamp = parseDateTimestamp(event.date);
      return timestamp !== undefined && timestamp >= cutoff;
    });
  }, [allChartEvents, chartRange]);

  const chartTopEvent = useMemo(() => {
    return chartEvents.reduce<NormalizedTtrHistoryEvent | null>((top, event) => {
      const eventTtr = getEventTtr(event);
      const topTtr = top ? getEventTtr(top) : undefined;

      if (eventTtr === undefined) return top;
      if (!top || topTtr === undefined || topTtr < eventTtr) return event;
      return top;
    }, null);
  }, [chartEvents]);

  const stats = useMemo<PlayerStats>(() => {
    const events = history?.events ?? [];

    const deltas = events.map((event) => event.delta).filter((value): value is number => isFiniteNumber(value));

    const winLoss = events.reduce(
        (sum, event) => {
          const eventWinLoss = getEventWinLoss(event);

          return { won: sum.won + eventWinLoss.won, lost: sum.lost + eventWinLoss.lost };
        },
        { won: 0, lost: 0 },
    );

    const ratedMatchCount = winLoss.won + winLoss.lost;

    const matchCount = events.reduce((sum, event) => {
      const eventWinLoss = getEventWinLoss(event);
      const ratioTotal = eventWinLoss.won + eventWinLoss.lost;
      const eventMatchCount = parseOptionalNumber(event.matchCount);

      if (eventMatchCount !== undefined) return sum + eventMatchCount;
      if (ratioTotal > 0) return sum + ratioTotal;

      return sum + event.matches.length;
    }, 0);

    const totalDelta = deltas.length > 0 ? deltas.reduce((sum, value) => sum + value, 0) : undefined;
    const averageDelta = totalDelta !== undefined && deltas.length > 0 ? totalDelta / deltas.length : undefined;

    return {
      eventCount: events.length,
      matchCount,
      matchesWon: winLoss.won,
      ratedMatchCount,
      winRate: ratedMatchCount > 0 ? (winLoss.won / ratedMatchCount) * 100 : undefined,
      averageDelta,
      bestGain: deltas.length > 0 ? Math.max(...deltas) : undefined,
      worstLoss: deltas.length > 0 ? Math.min(...deltas) : undefined,
    };
  }, [history?.events]);

  const monthlyDelta = useMemo(() => getTtrDeltaSince(history?.events ?? [], 30), [history?.events]);

  const toggleExpanded = useCallback((eventId: string) => {
    setExpandedEventId((current) => (current === eventId ? null : eventId));
  }, []);

  function loadMoreEvents() {
    setVisibleCount((current) => current + PAGE_SIZE);
  }

  function clearHistoryFilters() {
    setSelectedLeague(null);
    setHistorySearchQuery('');
  }

  return {
    nuid,
    sharePlayer,
    refreshing,
    onRefresh,
    displayName,
    clubName,
    // Nur mit eingeschaltetem Ranglisten-Badge (Einstellungen > Darstellung).
    ranks: rankBadgesEnabled ? publicRanks : null,
    history,
    historyIsEstimated,
    estimatePending,
    loading,
    error,
    officialUnavailable: unavailableReason !== null,
    unavailableReason,
    currentTtr,
    ttrSource,
    freshness,
    sharedBy,
    qTtr,
    maxTtr,
    monthlyDelta,
    stats,
    hasMePlayer,
    isMeProfile,
    canClaimProfile,
    mePlayerLoading,
    isFavoritePlayer,
    effectiveClubKey,
    clubOrganization,
    clubNumber,
    comparePickerOpen,
    setComparePickerOpen,
    chartRange,
    setChartRange,
    chartEvents,
    chartTopEvent,
    leagueOptions,
    selectedLeague,
    setSelectedLeague,
    historySearchQuery,
    setHistorySearchQuery,
    searchOpen,
    setSearchOpen,
    leagueSheetOpen,
    setLeagueSheetOpen,
    totalEventCount: allEventsNewestFirst.length,
    filteredEventCount: filteredEventsNewestFirst.length,
    monthGroups,
    hasMoreEvents,
    expandedEventId,
    toggleExpanded,
    loadMoreEvents,
    clearHistoryFilters,
    toggleMeProfile,
    toggleFavoritePlayer,
    openCompare,
    compareWith,
    openClubDetails,
  };
}
export type PlayerDetailsController = ReturnType<typeof usePlayerDetails>;
