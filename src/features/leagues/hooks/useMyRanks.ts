import { useCallback, useEffect, useState } from 'react';
import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { getMePlayerLookup } from '@/src/features/rankings/me';
import type { MyRanks } from '@/src/features/rankings/types';
import { toMyRanks } from '@/src/features/rankings/utils';

// Die eigenen Plätze für die Karte "Ranglisten". Sie stecken in derselben Antwort wie der öffentliche TTR
// (Vereinsliste), kosten also keinen eigenen Abruf bei myTischtennis. Ohne Ich Profil gibt es keine Plätze.
export function useMyRanks() {
  const [ranks, setRanks] = useState<MyRanks | null>(null);
  const [nuid, setNuid] = useState<string | null>(null);
  const [hasMe, setHasMe] = useState<boolean | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const me = await getMePlayerLookup();

      setHasMe(me !== null);
      setNuid(me?.nuid ?? null);

      if (!me) {
        setRanks(null);
        return;
      }

      const response = await ttApi.getPlayerRating(me.nuid, me.lookup);

      setRanks(toMyRanks(response.data.ranks));
    } catch {
      // Die Karte bleibt dann bei Titel und Pfeil, die Rangliste selbst ist trotzdem erreichbar.
      setRanks(null);
    }
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const isRatingPath = useCallback((path: string) => /^\/api\/players\/[^/]+\/rating$/.test(path), []);

  useApiUpdates(isRatingPath, () => {
    load().catch(() => undefined);
  });

  const refresh = useCallback(async () => {
    if (nuid) await invalidateApiCache(`/api/players/${encodeURIComponent(nuid)}/rating`);

    await load();
  }, [load, nuid]);

  return { ranks, hasMe, refresh };
}
