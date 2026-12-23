import { useCallback, useEffect, useState } from 'react';

import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useOnMyttConnected } from '@/src/features/mytt';
import { getMyttUnavailableReason, type MyttUnavailableReason } from '@/src/features/mytt/utils/errors';
import type { useI18n } from '@/src/i18n/I18nProvider';
import type { NormalizedPlayerTtrHistory } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import { devOr } from '@/src/utils/errorText';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { getFreshness, type Freshness } from '@/src/utils/staleness';
import { getPlayerHistoryData } from '@/src/utils/ttrHistory';
import { sharedFreshness, sharedToHistory } from '../shared';

/**
 * The official TTR history of a player: own connection first, a snapshot someone shares with you as the
 * fallback. `loading` becomes true on every non-silent (re)load.
 */
export function usePlayerHistory(nuid: string | undefined, t: ReturnType<typeof useI18n>['t']) {
  const [officialHistory, setOfficialHistory] = useState<NormalizedPlayerTtrHistory | null>(null);
  const [apiHistoryData, setApiHistoryData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailableReason, setUnavailableReason] = useState<MyttUnavailableReason | null>(null);
  // State per source if it comes from an older state (otherwise null).
  const [historyFreshness, setHistoryFreshness] = useState<Freshness | null>(null);
  // By whom the displayed history was shared (snapshot of a grant), otherwise null.
  const [sharedBy, setSharedBy] = useState<{ username: string | null } | null>(null);
  // Is raised after a login so the official history is reloaded.
  const [reloadKey, setReloadKey] = useState(0);

  const reloadAfterConnect = useCallback(() => {
    // A deliberate reload should also fetch the cached public values anew.
    invalidateApiCache('/api/players').catch(() => undefined);
    setReloadKey((current) => current + 1);
  }, []);
  useOnMyttConnected(reloadAfterConnect);

  // silent: data stays and is only replaced when the new data arrives (pull to refresh)
  async function loadHistory(silent: boolean) {
    if (!nuid) {
      setLoading(false);
      setError(devOr(t, 'player.missingNuid', 'errors.notAvailable'));
      setApiHistoryData(null);
      return;
    }

    setError(null);

    if (!silent) {
      setLoading(true);
      setUnavailableReason(null);
      setApiHistoryData(null);
      setOfficialHistory(null);
      setHistoryFreshness(null);
      setSharedBy(null);
    }

    try {
      const response = await ttApi.getPlayerTtrHistory(nuid);
      setUnavailableReason(null);
      setSharedBy(null);
      setApiHistoryData(getPlayerHistoryData(response));
      setOfficialHistory(normalizePlayerTtrHistory(response));
      setHistoryFreshness(getFreshness(response.meta));
    } catch (loadError) {
      const reason = getMyttUnavailableReason(loadError);

      if (reason) {
        // Without an own connection someone can share the state with you (grant).
        const shared = await ttApi.getSharedPlayer(nuid).catch(() => null);
        const sharedHistory = shared ? sharedToHistory(shared) : null;

        if (shared && sharedHistory) {
          setUnavailableReason(null);
          setApiHistoryData(getPlayerHistoryData(sharedHistory));
          setOfficialHistory(normalizePlayerTtrHistory(sharedHistory));
          setHistoryFreshness(sharedFreshness(shared));
          setSharedBy(shared.data.owner);
        } else {
          setUnavailableReason(reason);
        }
      } else {
        setError(describeApiError(loadError, t, 'player.historyLoadError'));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory(false).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nuid, reloadKey]);

  return {
    officialHistory,
    apiHistoryData,
    loading,
    error,
    setError,
    unavailableReason,
    historyFreshness,
    sharedBy,
    loadHistory,
  };
}
