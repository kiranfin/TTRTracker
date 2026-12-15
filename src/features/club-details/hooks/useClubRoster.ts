import { useEffect, useMemo, useState } from 'react';

import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import type { useI18n } from '@/src/i18n/I18nProvider';
import type { ClubTeam } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import { devOr } from '@/src/utils/errorText';
import { normalizeTeams } from '@/src/utils/normalizers';
import type { Freshness } from '@/src/utils/staleness';
import type { ClubApiWithOptionalEndpoints, ClubInfo, ClubPlayer } from '../types';
import { loadClubPlayers, normalizeClubInfo, summarizeClub } from '../utils';

type Args = {
  organization: string | undefined;
  clubNumber: string | undefined;
  clubNameForPlayers: string | undefined;
  clubSlug: string | undefined;
  initialSeason: string;
  t: ReturnType<typeof useI18n>['t'];
};

/** API path of one club, the prefix of all its cached responses. */
export function clubApiPath(organization: string | undefined, clubNumber: string | undefined) {
  if (!organization || !clubNumber) return null;

  return `/api/clubs/${encodeURIComponent(organization)}/${encodeURIComponent(clubNumber)}`;
}

/** Teams, players and the header info of a club, with the pull to refresh that reloads all three. */
export function useClubRoster({ organization, clubNumber, clubNameForPlayers, clubSlug, initialSeason, t }: Args) {
  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [players, setPlayers] = useState<ClubPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamsLoaded, setTeamsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playersError, setPlayersError] = useState<string | null>(null);
  // State of the ranking if it comes from an older state (otherwise null).
  const [playersFreshness, setPlayersFreshness] = useState<Freshness | null>(null);
  const [info, setInfo] = useState<ClubInfo | null>(null);

  // silent: data stays and is only replaced when the new data arrives (pull to refresh)
  async function loadClub(silent: boolean) {
    if (!organization || !clubNumber) {
      setLoading(false);
      setTeamsLoaded(false);
      setError(devOr(t, 'club.missingClubData', 'errors.notAvailable'));
      return;
    }

    if (!silent) {
      setLoading(true);
      setTeamsLoaded(false);
      setError(null);
      setPlayersError(null);
      setTeams([]);
      setPlayers([]);
      setPlayersFreshness(null);
    }

    try {
      const teamsResponse = await ttApi.getClubTeams(organization, clubNumber);

      setError(null);
      setTeams(normalizeTeams(teamsResponse));
      setTeamsLoaded(true);

      try {
        const playersResult = await loadClubPlayers(
          ttApi as ClubApiWithOptionalEndpoints,
          organization,
          clubNumber,
          clubNameForPlayers,
        );
        setPlayersError(null);
        setPlayers(playersResult.players);
        setPlayersFreshness(playersResult.freshness);
      } catch (playersLoadError) {
        if (!silent) setPlayers([]);
        setPlayersError(describeApiError(playersLoadError, t, 'club.playersLoadError'));
      }
    } catch (loadError) {
      // On a silent reload the old state stays visible
      if (!silent) {
        setError(describeApiError(loadError, t, 'club.clubDataLoadError'));
        setTeamsLoaded(false);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClub(false).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization, clubNumber, clubNameForPlayers]);

  // Club info runs alongside teams and players. If something is missing, the header just shows less.
  async function loadInfo(silent: boolean) {
    if (!silent) setInfo(null);
    if (!organization || !clubNumber) return;

    try {
      const response = await ttApi.getClubInfo(organization, clubNumber, initialSeason, clubSlug);
      setInfo(normalizeClubInfo(response));
    } catch {
      // Without info the header just shows less
    }
  }

  useEffect(() => {
    loadInfo(false).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization, clubNumber]);

  // If the app refreshed the players in the background, reread quietly (comes from the cache).
  const clubPath = clubApiPath(organization, clubNumber);

  useApiUpdates(clubPath ? `${clubPath}/players` : null, () => {
    if (!organization || !clubNumber) return;

    loadClubPlayers(ttApi as ClubApiWithOptionalEndpoints, organization, clubNumber, clubNameForPlayers)
      .then((result) => {
        setPlayers(result.players);
        setPlayersFreshness(result.freshness);
      })
      .catch(() => undefined);
  });

  // Pull to refresh: discard all paths of the club, reload teams, players and info quietly.
  // The schedule reloads by itself as soon as the teams are there again.
  async function refreshRoster() {
    if (!clubPath) return;

    await invalidateApiCache(clubPath);
    await Promise.all([loadClub(true), loadInfo(true)]);
  }

  const summary = useMemo(() => summarizeClub(teams, players), [teams, players]);

  return {
    teams,
    players,
    loading,
    teamsLoaded,
    error,
    playersError,
    playersFreshness,
    info,
    summary,
    refreshRoster,
  };
}
