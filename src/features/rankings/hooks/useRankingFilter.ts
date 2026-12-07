import { useCallback, useEffect, useMemo, useState } from 'react';
import { ttApi } from '@/src/api/tttracker';
import { getMeClub } from '@/src/storage/meClub';
import { getRankingFilter, setRankingFilter } from '@/src/storage/rankingFilter';
import type { RankingAssociation, RankingFilter } from '../types';
import { DEFAULT_RANKING_FILTER } from '../utils';

// Der Filter der Rangliste: zuletzt gewählter Stand aus dem Speicher, dazu die Verbände für die Auswahl
// (aus der Ligenliste, Verbände ohne Andro Muster fehlen) und der Verband des gespeicherten Vereins.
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

    // Ohne die Liste (offline) bleibt die Auswahl leer, die Rangliste selbst geht trotzdem.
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

  // persist: false für eine Ansicht, die nicht zum Standard werden soll (Rangliste zu einem fremden Profil).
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
