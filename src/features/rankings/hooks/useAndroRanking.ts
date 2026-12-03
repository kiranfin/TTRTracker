import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { AndroRankingPageResponse } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import type { RankingFilter } from '../types';
import { filterKey, getRankingFreshness, toApiFilter } from '../utils';

const RANKING_PATH = '/api/rankings/andro';

// Eine Seite der Andro Rangliste zum Filter. Die vorige Seite bleibt beim Blättern stehen, bis die neue da ist.
// Seiten 1 bis 5 teilen sich einen Abruf (100 Zeilen), das Backend und der Zwischenspeicher der App fangen den Rest ab.
export function useAndroRanking(filter: RankingFilter, page: number, enabled = true) {
  const { t } = useI18n();

  const [response, setResponse] = useState<AndroRankingPageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const key = filterKey(filter);
  // Der Schlüssel ersetzt das Filter Objekt als Abhängigkeit, damit nur echte Änderungen neu laden.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const apiFilter = useMemo(() => toApiFilter(filter), [key]);

  const load = useCallback(
      async (silent: boolean) => {
        const id = ++requestId.current;

        if (!silent) setLoading(true);
        setError(null);

        try {
          const result = await ttApi.getAndroRanking(apiFilter, page);

          if (id === requestId.current) setResponse(result);
        } catch (loadError) {
          if (id !== requestId.current) return;

          if (!silent) setResponse(null);
          setError(describeApiError(loadError, t, 'rankings.loadError'));
        } finally {
          if (id === requestId.current) setLoading(false);
        }
      },
      [apiFilter, page, t],
  );

  useEffect(() => {
    if (!enabled) return;

    load(false).catch(() => undefined);
  }, [enabled, load]);

  // Hat die App die Seite im Hintergrund aktualisiert, still neu lesen.
  const isRankingPath = useCallback((path: string) => path === RANKING_PATH, []);

  useApiUpdates(isRankingPath, () => {
    load(true).catch(() => undefined);
  });

  // Für das Ziehen zum Aktualisieren: Zwischenspeicher leeren und still neu laden.
  const refresh = useCallback(async () => {
    await invalidateApiCache(RANKING_PATH);
    await load(true);
  }, [load]);

  const data = response?.data ?? null;

  return {
    data,
    freshness: getRankingFreshness(response?.meta),
    loading,
    error,
    reload: () => load(false),
    refresh,
  };
}
