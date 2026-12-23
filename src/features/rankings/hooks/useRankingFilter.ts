import { useCallback, useEffect, useMemo, useState } from 'react';
import { ttApi } from '@/src/api/tttracker';
import { getMeClub } from '@/src/storage/meClub';
import { getRankingFilter, setRankingFilter } from '@/src/storage/rankingFilter';
import type { RankingAssociation, RankingFilter } from '../types';
import { DEFAULT_RANKING_FILTER } from '../utils';

// The ranking filter: last chosen state from storage, plus the associations for the choice (from the league
// list, associations without an Andro pattern are missing) and the association of the stored club.
export function useRankingFilter() {
  const [filter, setFilterState] = useState<RankingFilter>(DEFAULT_RANKING_FILTER);
  const [ready, setReady] = useState(false);
  const [associations, setAssociations] = useState<RankingAssociation[]>([]);
  const [ownAssociation, setOwnAssociation] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getRankingFilter()
        .then((stored) => {
          if (active) setFilterState(stored);
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setReady(true);
        });

    getMeClub()
        .then((club) => {
          if (active) setOwnAssociation(club?.organization ?? null);
        })
        .catch(() => undefined);

    // Without the list (offline) the choice stays empty, the ranking itself still works.
    ttApi
        .getLeagueAssociations()
        .then((list) => {
          if (!active) return;

          setAssociations(
              list
                  .filter((item) => typeof item.androPattern === 'string' && item.androPattern.length > 0)
                  .map((item) => ({
                    association: item.association,
                    name: item.name,
                    shortName: item.shortName,
                    pattern: item.androPattern as string,
                  })),
          );
        })
        .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  // persist: false for a view that should not become the default (ranking for a foreign profile).
  const setFilter = useCallback((next: RankingFilter, persist = true) => {
    setFilterState(next);
    if (persist) setRankingFilter(next).catch(() => undefined);
  }, []);

  const own = useMemo(
      () => associations.find((item) => item.association === ownAssociation) ?? null,
      [associations, ownAssociation],
  );

  return { filter, setFilter, ready, associations, ownAssociation: own };
}
