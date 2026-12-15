import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { AndroRankingEntry, AndroRankingPageResponse } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import type { RankingFilter } from '../types';
import { entryPosition, filterKey, getRankingFreshness, toApiFilter } from '../utils';

const RANKING_PATH = '/api/rankings/andro';

export type RankedEntry = { rank: number; entry: AndroRankingEntry };

// The Andro ranking for the filter as a continuous list. Pages of 20 rows are added while scrolling, at most
// 15 (300 places). Pages 1 to 5 share one fetch (100 rows), the backend and the cache of the app catch the
// rest.
export function useAndroRanking(filter: RankingFilter, enabled = true) {
  const { t } = useI18n();

  const [pages, setPagesState] = useState<AndroRankingPageResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);

  // The loaded pages also as a ref so "load until a player" sees the current state.
  const pagesRef = useRef<AndroRankingPageResponse[]>([]);
  // Every new filter gets a new generation, responses for an old filter are dropped.
  const generation = useRef(0);
  const inflight = useRef<Promise<boolean> | null>(null);
  // As long as the first page for a new filter loads, the old pages are still there: append nothing.
  const resetting = useRef(false);

  const setPages = useCallback((next: AndroRankingPageResponse[]) => {
    pagesRef.current = next;
    setPagesState(next);
  }, []);

  const key = filterKey(filter);
  // The key replaces the filter object as a dependency so only real changes reload.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const apiFilter = useMemo(() => toApiFilter(filter), [key]);

  const loadFirst = useCallback(
      async (silent: boolean) => {
        const id = ++generation.current;

        inflight.current = null;
        resetting.current = true;
        if (!silent) setLoading(true);
        setError(null);
        setMoreError(null);
        setLoadingMore(false);

        try {
          const result = await ttApi.getAndroRanking(apiFilter, 1);

          if (id === generation.current) setPages([result]);
        } catch (loadError) {
          if (id !== generation.current) return;

          if (!silent) setPages([]);
          setError(describeApiError(loadError, t, 'rankings.loadError'));
        } finally {
          if (id === generation.current) {
            resetting.current = false;
            setLoading(false);
          }
        }
      },
      [apiFilter, setPages, t],
  );

  useEffect(() => {
    if (!enabled) return;

    loadFirst(false).catch(() => undefined);
  }, [enabled, loadFirst]);

  const totalPages = pages[0]?.data.pages ?? 0;
  const hasMore = pages.length > 0 && pages.length < totalPages;

  // Fetch the next page. true if one was added. If a fetch is already running, the call waits for it.
  const fetchNext = useCallback((): Promise<boolean> => {
    if (inflight.current) return inflight.current;
    if (resetting.current) return Promise.resolve(false);

    const current = pagesRef.current;
    const total = current[0]?.data.pages ?? 0;

    if (current.length === 0 || current.length >= total) return Promise.resolve(false);

    const id = generation.current;
    const nextPage = current.length + 1;

    setLoadingMore(true);
    setMoreError(null);

    const request = ttApi
        .getAndroRanking(apiFilter, nextPage)
        .then((result) => {
          if (id !== generation.current) return false;

          setPages([...pagesRef.current, result]);
          return true;
        })
        .catch((loadError) => {
          if (id === generation.current) setMoreError(describeApiError(loadError, t, 'rankings.loadError'));
          return false;
        })
        .finally(() => {
          if (id === generation.current) {
            inflight.current = null;
            setLoadingMore(false);
          }
        });

    inflight.current = request;

    return request;
  }, [apiFilter, setPages, t]);

  const loadMore = useCallback(() => {
    if (moreError) return;

    fetchNext().catch(() => undefined);
  }, [fetchNext, moreError]);

  const retryMore = useCallback(() => {
    setMoreError(null);
    fetchNext().catch(() => undefined);
  }, [fetchNext]);

  const entries = useMemo<RankedEntry[]>(
      () =>
          pages.flatMap((response) =>
              response.data.entries.map((entry, index) => ({
                rank: entryPosition(entry, response.data.page, response.data.pageSize, index),
                entry,
              })),
          ),
      [pages],
  );

  // Loads pages until a player is in the list. Returns their row, -1 if they are not in it.
  const loadUntil = useCallback(
      async (nuid: string) => {
        const find = () =>
            pagesRef.current
                .flatMap((response) => response.data.entries)
                .findIndex((entry) => entry.person_id === nuid);

        let index = find();

        while (index < 0 && (await fetchNext())) index = find();

        return index;
      },
      [fetchNext],
  );

  // Reread all loaded pages quietly (after a background update or an emptied cache).
  const rereadLoaded = useCallback(async () => {
    const count = Math.max(1, pagesRef.current.length);
    const id = generation.current;

    try {
      const results: AndroRankingPageResponse[] = [];

      for (let page = 1; page <= count; page += 1) {
        results.push(await ttApi.getAndroRanking(apiFilter, page));
      }

      if (id === generation.current) {
        setPages(results);
        setError(null);
      }
    } catch (loadError) {
      if (id === generation.current && pagesRef.current.length === 0) {
        setError(describeApiError(loadError, t, 'rankings.loadError'));
      }
    }
  }, [apiFilter, setPages, t]);

  const isRankingPath = useCallback((path: string) => path === RANKING_PATH, []);

  useApiUpdates(isRankingPath, () => {
    rereadLoaded().catch(() => undefined);
  });

  // For pull to refresh: empty the cache and reload quietly.
  const refresh = useCallback(async () => {
    await invalidateApiCache(RANKING_PATH);
    await rereadLoaded();
  }, [rereadLoaded]);

  return {
    entries,
    loaded: pages.length > 0,
    hasMore,
    freshness: getRankingFreshness(pages[0]?.meta),
    loading,
    loadingMore,
    error,
    moreError,
    loadMore,
    retryMore,
    loadUntil,
    reload: () => loadFirst(false),
    refresh,
  };
}
