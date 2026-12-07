import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useLiveMatches } from '@/src/hooks/useLiveMatches';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { addFavorite, favoriteKey, getFavorites, removeFavorite } from '@/src/storage/favorites';
import { getMeClub } from '@/src/storage/meClub';
import type { MeClub } from '@/src/storage/meClub';
import type { TableRow } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import { normalizeSchedule, normalizeTable } from '@/src/utils/normalizers';
import { getResponseFreshness, type Freshness } from '@/src/utils/staleness';
import type { DetailTab, EnrichedScheduleMatch, LeagueInfo, RoundFilter, SchedulePeriodFilter } from '../types';
import {
  LEAGUE_FAVORITE_TYPE,
  buildScheduleStats,
  enrichScheduleMatch,
  formatSeasonLabel,
  getLeagueFavoriteId,
  isSameLeagueFavorite,
  matchesPeriodFilter,
  matchesRoundFilter,
  parseMatchDate,
} from '../utils';
import { getCurrentSeason } from '@/src/utils/dates';
import { devOr } from '@/src/utils/errorText';

function normalizeName(value?: string | null) {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Spielt der gespeicherte Verein mit? Vereinsnummer, sonst der Vereinsname im Mannschaftsnamen (wie in der Tabelle).
function isMeClubMatch(match: EnrichedScheduleMatch, meClub: MeClub | null) {
  if (!meClub) return false;

  if (match.homeClubId === meClub.clubNumber || match.awayClubId === meClub.clubNumber) return true;

  const clubName = normalizeName(meClub.clubName ?? meClub.title);

  return clubName.length > 2 && (normalizeName(match.homeTeam).includes(clubName) || normalizeName(match.awayTeam).includes(clubName));
}

export function useLeagueDetails() {
  const params = useLocalSearchParams<Record<string, string>>();
  const { t } = useI18n();

  const [activeTab, setActiveTab] = useState<DetailTab>('table');
  const [tableRows, setTableRows] = useState<TableRow[]>([]);
  const [loadedMatches, setMatches] = useState<EnrichedScheduleMatch[]>([]);
  const [meClub, setMeClub] = useState<MeClub | null>(null);
  // Laufende Begegnungen mit dem Stand aus dem Spielbericht, der Spielplan kennt ihn nicht. Live abgefragt werden nur
  // Spiele des eigenen Vereins (jede Begegnung ist eine eigene Abfrage), ohne eigenen Verein gar keine.
  const isOwnClubMatch = useCallback((match: EnrichedScheduleMatch) => isMeClubMatch(match, meClub), [meClub]);
  const matches = useLiveMatches(loadedMatches, { isRelevant: isOwnClubMatch, label: 'league' });
  const [periodFilter, setPeriodFilter] = useState<SchedulePeriodFilter>('all');
  const [roundFilter, setRoundFilter] = useState<RoundFilter>('all');
  const [tableFreshness, setTableFreshness] = useState<Freshness | null>(null);
  const [scheduleFreshness, setScheduleFreshness] = useState<Freshness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFavoriteLeague, setIsFavoriteLeague] = useState(false);
  const [favoriteLeagueIds, setFavoriteLeagueIds] = useState<string[]>([]);
  const league = useMemo<LeagueInfo>(() => {
    const groupId = params.groupId ?? params.leagueKey;

    return {
      title: params.title ?? t('league.defaultTitle'),
      association: params.association,
      groupId,
      season: params.season || getCurrentSeason(),
      leagueSlug: params.leagueSlug ?? 'x',
      favoriteId: getLeagueFavoriteId({
        favoriteId: params.favoriteId ?? params.id ?? params.leagueId,
        association: params.association,
        groupId,
        season: params.season,
        leagueSlug: params.leagueSlug,
        title: params.title,
      }),
    };
  }, [
    params.association,
    params.favoriteId,
    params.groupId,
    params.id,
    params.leagueId,
    params.leagueKey,
    params.leagueSlug,
    params.season,
    params.title,
    t,
  ]);

  const loadFavoriteState = useCallback(async () => {
    const favorites = await getFavorites();
    const fallbackKey = favoriteKey(LEAGUE_FAVORITE_TYPE, league.favoriteId);

    const matchingFavoriteIds = favorites
        .filter((item) => {
          if (item.type !== LEAGUE_FAVORITE_TYPE) return false;
          if (favoriteKey(item.type, item.id) === fallbackKey) return true;
          return isSameLeagueFavorite(item, league);
        })
        .map((item) => item.id);

    setFavoriteLeagueIds([...new Set(matchingFavoriteIds)]);
    setIsFavoriteLeague(matchingFavoriteIds.length > 0);
  }, [league]);

  useFocusEffect(
      useCallback(() => {
        loadFavoriteState().catch(() => undefined);
        getMeClub().then(setMeClub).catch(() => undefined);
      }, [loadFavoriteState]),
  );

  async function toggleFavoriteLeague() {
    if (!league.favoriteId) return;

    try {
      if (isFavoriteLeague) {
        const idsToRemove = favoriteLeagueIds.length > 0 ? favoriteLeagueIds : [league.favoriteId];

        await Promise.all(idsToRemove.map((id) => removeFavorite(LEAGUE_FAVORITE_TYPE, id)));
        setFavoriteLeagueIds([]);
        setIsFavoriteLeague(false);
        return;
      }

      await addFavorite({
        id: league.favoriteId,
        type: LEAGUE_FAVORITE_TYPE,
        title: league.title,
        subtitle: `${league.association ?? t('league.associationUnknown')} • ${t('favorites.seasonValue', { season: formatSeasonLabel(league.season) })}`,
        params: {
          association: league.association ?? '',
          groupId: league.groupId ?? '',
          season: league.season,
          leagueSlug: league.leagueSlug ?? 'x',
          title: league.title,
          favoriteId: league.favoriteId,
        },
      });

      setFavoriteLeagueIds([league.favoriteId]);
      setIsFavoriteLeague(true);
    } catch {
      // Keine sichtbare Statusmeldung: Der Stern bleibt einfach im bisherigen Zustand.
    }
  }

  // Lädt Tabelle und Spielplan. Ohne Ladeanzeige, wenn die App sie im Hintergrund aktualisiert hat.
  const readLeague = useCallback(async () => {
    if (!league.association || !league.groupId) return;

    const [tableResponse, scheduleResponse] = await Promise.all([
      ttApi.getLeagueTable(league.association, league.season, league.groupId, league.leagueSlug, 'gesamt'),
      ttApi.getLeagueSchedule(league.association, league.season, league.groupId, league.leagueSlug),
    ]);

    setTableRows(normalizeTable(tableResponse));
    setMatches(normalizeSchedule(scheduleResponse).map(enrichScheduleMatch));
    setTableFreshness(getResponseFreshness(tableResponse));
    setScheduleFreshness(getResponseFreshness(scheduleResponse));
  }, [league.association, league.groupId, league.leagueSlug, league.season]);

  useEffect(() => {
    async function loadLeague() {
      if (!league.association || !league.groupId) {
        setLoading(false);
        setError(devOr(t, 'league.missingLeagueData', 'errors.notAvailable'));
        return;
      }

      setLoading(true);
      setError(null);

      try {
        await readLeague();
      } catch (loadError) {
        setError(describeApiError(loadError, t, 'league.loadError'));
      } finally {
        setLoading(false);
      }
    }

    loadLeague().catch(() => undefined);
  }, [league.association, league.groupId, readLeague, t]);

  // Ziehen zum Aktualisieren: Tabelle und Spielplan der Liga verwerfen und still neu lesen
  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    if (!league.association || !league.groupId) return;

    await invalidateApiCache(
        `/api/leagues/${encodeURIComponent(league.association)}/${encodeURIComponent(league.season)}/${encodeURIComponent(league.groupId)}`,
    );
    await readLeague();
  });

  useApiUpdates(
      league.association && league.groupId
          ? `/api/leagues/${encodeURIComponent(league.association)}/${encodeURIComponent(league.season)}/${encodeURIComponent(league.groupId)}`
          : null,
      () => {
        readLeague().catch(() => undefined);
      },
  );

  const filteredMatches = useMemo(
      () => matches.filter((match) => matchesPeriodFilter(match, periodFilter) && matchesRoundFilter(match, roundFilter)),
      [matches, periodFilter, roundFilter],
  );

  const upcoming = useMemo(() => filteredMatches.filter((match) => match.status !== 'completed'), [filteredMatches]);
  const completed = useMemo(() => filteredMatches.filter((match) => match.status === 'completed'), [filteredMatches]);

  const scheduleStatsByTeam = useMemo(() => buildScheduleStats(matches), [matches]);

  // Alle abgeschlossenen Begegnungen vom jüngsten Spieltag, aus dem schon geladenen Spielplan
  const lastMatchday = useMemo(() => {
    const done = matches.filter((match) => match.status === 'completed' && parseMatchDate(match.date));
    if (done.length === 0) return [];

    const latest = Math.max(...done.map((match) => parseMatchDate(match.date)!.getTime()));

    return done.filter((match) => parseMatchDate(match.date)!.getTime() === latest);
  }, [matches]);

  // Die kombinierte Chip-Zeile setzt Zeitraum und Halbserie gemeinsam zurück
  function resetScheduleFilters() {
    setPeriodFilter('all');
    setRoundFilter('all');
  }

  return {
    league,
    refreshing,
    onRefresh,
    activeTab,
    setActiveTab,
    tableRows,
    matches,
    filteredMatches,
    upcoming,
    completed,
    lastMatchday,
    scheduleStatsByTeam,
    periodFilter,
    setPeriodFilter,
    roundFilter,
    setRoundFilter,
    resetScheduleFilters,
    loading,
    error,
    tableFreshness,
    scheduleFreshness,
    isFavoriteLeague,
    toggleFavoriteLeague,
    meClub,
  };
}

export type LeagueDetailsController = ReturnType<typeof useLeagueDetails>;
