import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { getFavorites } from '@/src/storage/favorites';
import { getMeClub } from '@/src/storage/meClub';
import type { LeagueAssociation } from '@/src/types/tttracker';
import { getCurrentSeason } from '@/src/utils/dates';
import { normalizeTable, normalizeTeams } from '@/src/utils/normalizers';
import type { LeagueStanding, MyLeague } from '../types';
import { describeApiError } from '@/src/utils/apiErrors';

function leagueKey(league: Pick<MyLeague, 'association' | 'groupId'>) {
  return `${league.association}:${league.groupId}`;
}

// "26--27" and "26/27" count as the same season, an empty season as the current one.
function sameSeason(left: string, right: string) {
  const clean = (value: string) => (value || getCurrentSeason()).replace(/--/g, '/');
  return clean(left) === clean(right);
}

export function useLeagues(season: string) {
  const { t } = useI18n();

  const [associations, setAssociations] = useState<LeagueAssociation[]>([]);
  const [myLeagues, setMyLeagues] = useState<MyLeague[]>([]);
  const [standings, setStandings] = useState<Record<string, LeagueStanding>>({});
  const [ownOrganization, setOwnOrganization] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // silent: list stays until the new one is there (pull to refresh)
  const fetchAssociations = useCallback(async (silent: boolean) => {
    if (!silent) setLoading(true);
    setError(null);

    try {
      setAssociations(await ttApi.getLeagueAssociations());
    } catch (loadError) {
      if (!silent) setAssociations([]);
      setError(describeApiError(loadError, t, 'leagues.loadError'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Without parameters so the retry button does not pass an event as an argument.
  const loadAssociations = useCallback(() => fetchAssociations(false), [fetchAssociations]);

  useEffect(() => {
    loadAssociations().catch(() => undefined);
  }, [loadAssociations]);

  // "Your leagues": favorite leagues plus the leagues of the teams of the stored club.
  // The responses come from the cache of the app: for fresh entries no request goes out, for expired ones the last state is shown immediately and refreshed in the background.
  const loadMyLeagues = useCallback(async (isActive: () => boolean) => {
    const result = new Map<string, MyLeague>();

    try {
      const favorites = await getFavorites();

      for (const item of favorites) {
        if (item.type !== 'league') continue;

        const association = item.params?.association ?? '';
        const groupId = item.params?.groupId ?? item.id;

        if (!association || !groupId) continue;

        result.set(leagueKey({ association, groupId }), {
          id: item.id,
          title: item.params?.title ?? item.title,
          association,
          groupId,
          season: item.params?.season ?? '',
          leagueSlug: item.params?.leagueSlug,
          source: 'favorite',
        });
      }
    } catch {
      // Without favorites there are only the club leagues.
    }

    try {
      const club = await getMeClub();

      // The association of the stored club is first in the association list.
      setOwnOrganization(club?.organization ?? null);

      if (club) {
        const teams = normalizeTeams(await ttApi.getClubTeams(club.organization, club.clubNumber));

        for (const team of teams) {
          if (!team.association || !team.groupId) continue;

          const key = leagueKey({ association: team.association, groupId: team.groupId });
          if (result.has(key)) continue;

          result.set(key, {
            id: key,
            title: team.leagueName,
            association: team.association,
            groupId: team.groupId,
            season: team.season ?? '',
            leagueSlug: team.leagueSlug,
            source: 'club',
            teamName: team.teamName,
            teamId: team.teamId,
            tableRank: team.tableRank,
            pointsWon: team.pointsWon,
            pointsLost: team.pointsLost,
          });
        }
      }
    } catch {
      // Club leagues are a bonus, an error should not block the association list.
    }

    if (!isActive()) return;

    // The backend only delivers club teams for the current season, favorites carry their own.
    const leagues = [...result.values()].filter((league) => sameSeason(league.season, season));
    setMyLeagues(leagues);

    // Place and points of the club teams are already in the team list of the club, no table is loaded. For
    // favorites the team count only comes from a table that is already on the device.
    const next: Record<string, LeagueStanding> = {};

    await Promise.all(
        leagues.map(async (league) => {
          if (league.source === 'club') {
            next[leagueKey(league)] = {
              rank: league.tableRank,
              points: league.pointsWon && league.pointsLost ? `${league.pointsWon}:${league.pointsLost}` : undefined,
            };

            return;
          }

          try {
            const table = await ttApi.peekLeagueTable(
                league.association,
                league.season || getCurrentSeason(),
                league.groupId,
                league.leagueSlug ?? 'x',
                'gesamt',
            );

            if (table) {
              next[leagueKey(league)] = { size: normalizeTable(table).length };
            }
          } catch {
            // Without a stored table the row stays without a team count.
          }
        }),
    );

    if (isActive()) setStandings(next);
  }, [season]);

  useFocusEffect(
      useCallback(() => {
        let active = true;

        loadMyLeagues(() => active).catch(() => undefined);

        return () => {
          active = false;
        };
      }, [loadMyLeagues]),
  );

  // If tables or club teams were refreshed in the background, rebuild the list quietly.
  const isMyLeagueData = useCallback(
      (path: string) => /^\/api\/clubs\/[^/]+\/[^/]+\/teams$/.test(path) || /^\/api\/leagues\/[^/]+\/[^/]+\/[^/]+\/table$/.test(path),
      [],
  );

  useApiUpdates(isMyLeagueData, () => {
    loadMyLeagues(() => true).catch(() => undefined);
  });

  // Pull to refresh: discard associations and the teams of the own club, then rebuild quietly.
  // Tables only come from the device (peek) and are not requested here.
  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    await invalidateApiCache('/api/leagues/associations');

    const club = await getMeClub().catch(() => null);

    if (club) {
      await invalidateApiCache(`/api/clubs/${encodeURIComponent(club.organization)}/${encodeURIComponent(club.clubNumber)}/teams`);
    }

    await Promise.all([fetchAssociations(true), loadMyLeagues(() => true)]);
  });

  function openAssociation(association: LeagueAssociation, season?: string) {
    router.push({
      pathname: '/region/[region]',
      params: {
        region: association.association,
        title: association.name,
        shortName: association.shortName,
        season: season || getCurrentSeason(),
      },
    });
  }

  function openMyLeague(league: MyLeague) {
    router.push({
      pathname: '/league/[leagueKey]',
      params: {
        leagueKey: league.groupId,
        association: league.association,
        groupId: league.groupId,
        season: league.season || getCurrentSeason(),
        leagueSlug: league.leagueSlug ?? 'x',
        title: league.title,
      },
    });
  }

  function getStanding(league: MyLeague) {
    return standings[leagueKey(league)];
  }

  return { associations, ownOrganization, myLeagues, getStanding, loading, error, loadAssociations, refreshing, onRefresh, openAssociation, openMyLeague };
}
