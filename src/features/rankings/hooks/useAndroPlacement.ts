import { useCallback, useEffect, useState } from 'react';
import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { AndroGender, AndroPlacementResponse } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import { getMePlayerLookup, type MePlayerLookup } from '../me';
import { getRankingFreshness } from '../utils';

const PLACEMENT_PATH = '/api/rankings/andro/placement';

// "Meine Platzierung": der Ausschnitt um den eigenen Platz in der deutschen Rangliste. Er folgt nur dem
// Geschlechtsfilter. Der eigene Platz kommt aus der Vereinsliste, die meist schon im Cache liegt.
//
// Mit `focus` (Profil eines anderen Spielers) gilt der Ausschnitt diesem Spieler. `hasMe` meint dann trotzdem das
// Ich Profil, weil die Tabelle daran die eigene Zeile erkennt.
export function useAndroPlacement(gender: AndroGender, focus?: MePlayerLookup | null) {
  const { t } = useI18n();

  const [response, setResponse] = useState<AndroPlacementResponse | null>(null);
  const [meNuid, setMeNuid] = useState<string | null>(null);
  // undefined: noch nicht geprüft, false: kein Ich Profil
  const [hasMe, setHasMe] = useState<boolean | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
      async (silent: boolean) => {
        if (!silent) setLoading(true);
        setError(null);

        try {
          const me = await getMePlayerLookup();

          setHasMe(me !== null);
          setMeNuid(me?.nuid ?? null);

          const target = focus ?? me;

          if (!target) {
            setResponse(null);
            return;
          }

          setResponse(await ttApi.getAndroPlacement(target.nuid, target.lookup, gender));
        } catch (loadError) {
          if (!silent) setResponse(null);
          setError(describeApiError(loadError, t, 'rankings.placementLoadError'));
        } finally {
          setLoading(false);
        }
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [gender, t, focus?.nuid],
  );

  useEffect(() => {
    load(false).catch(() => undefined);
  }, [load]);

  const isPlacementPath = useCallback((path: string) => path === PLACEMENT_PATH, []);

  useApiUpdates(isPlacementPath, () => {
    load(true).catch(() => undefined);
  });

  // Für das Ziehen zum Aktualisieren: Zwischenspeicher leeren und still neu laden.
  const refresh = useCallback(async () => {
    await invalidateApiCache(PLACEMENT_PATH);
    await load(true);
  }, [load]);

  return {
    data: response?.data ?? null,
    freshness: getRankingFreshness(response?.meta),
    hasMe,
    meNuid,
    loading,
    error,
    reload: () => load(false),
    refresh,
  };
}
