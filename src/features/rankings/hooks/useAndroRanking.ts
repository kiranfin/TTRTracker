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

// Die Andro Rangliste zum Filter als durchgehende Liste. Seiten zu 20 Zeilen kommen beim Scrollen dazu,
// höchstens 15 (300 Plätze). Seiten 1 bis 5 teilen sich einen Abruf (100 Zeilen), das Backend und der
// Zwischenspeicher der App fangen den Rest ab.
export function useAndroRanking(filter: RankingFilter, enabled = true) {
  const { t } = useI18n();

  const [pages, setPagesState] = useState<AndroRankingPageResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);

  // Die geladenen Seiten auch als Ref, damit "bis zu einem Spieler nachladen" den aktuellen Stand sieht.
  const pagesRef = useRef<AndroRankingPageResponse[]>([]);
  // Jeder neue Filter bekommt eine neue Generation, Antworten zu einem alten Filter fallen weg.
  const generation = useRef(0);
  const inflight = useRef<Promise<boolean> | null>(null);
  // Solange die erste Seite zu einem neuen Filter lädt, stehen noch die alten Seiten da: nichts anhängen.
  const resetting = useRef(false);

  const setPages = useCallback((next: AndroRankingPageResponse[]) => {
    pagesRef.current = next;
    setPagesState(next);
  }, []);

  const key = filterKey(filter);
  // Der Schlüssel ersetzt das Filter Objekt als Abhängigkeit, damit nur echte Änderungen neu laden.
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

  // Die nächste Seite holen. true, wenn eine dazukam. Läuft schon ein Abruf, wartet der Aufruf auf diesen.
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

  // Lädt Seiten nach, bis ein Spieler in der Liste steht. Gibt seine Zeile zurück, -1 wenn er nicht drin ist.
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

  // Alle geladenen Seiten still neu lesen (nach einem Update im Hintergrund oder geleertem Zwischenspeicher).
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

  // Für das Ziehen zum Aktualisieren: Zwischenspeicher leeren und still neu laden.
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
