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

// "My placement": the section around the own place in the German ranking. It only follows the gender filter. The own place comes from the club list, which is usually already in the cache.
//
// With `focus` (profile of another player) the section applies to that player. `hasMe` still means the me-profile then, because the table recognizes the own row by it.
export function useAndroPlacement(gender: AndroGender, focus?: MePlayerLookup | null) {
  const { t } = useI18n();

  const [response, setResponse] = useState<AndroPlacementResponse | null>(null);
  const [meNuid, setMeNuid] = useState<string | null>(null);
  // undefined: not checked yet, false: no me-profile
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

  // For pull to refresh: empty the cache and reload quietly.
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
