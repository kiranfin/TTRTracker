import { useCallback, useEffect, useState } from 'react';
import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { AndroGender, AndroPlacementResponse } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import { getMePlayerLookup } from '../me';
import { getRankingFreshness } from '../utils';

const PLACEMENT_PATH = '/api/rankings/andro/placement';

// "Meine Platzierung": der Ausschnitt um den eigenen Platz in der deutschen Rangliste. Er folgt nur dem
// Geschlechtsfilter. Der eigene Platz kommt aus der Vereinsliste, die meist schon im Cache liegt.
export function useAndroPlacement(gender: AndroGender) {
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

          if (!me) {
            setResponse(null);
            return;
          }

          setResponse(await ttApi.getAndroPlacement(me.nuid, me.lookup, gender));
        } catch (loadError) {
          if (!silent) setResponse(null);
          setError(describeApiError(loadError, t, 'rankings.placementLoadError'));
        } finally {
          setLoading(false);
        }
      },
      [gender, t],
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
