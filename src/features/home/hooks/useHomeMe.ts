import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useOnMyttConnected } from '@/src/features/mytt';
import { getMyttUnavailableReason, type MyttUnavailableReason } from '@/src/features/mytt/utils/errors';
import { acknowledgeSeenTtr } from '@/src/features/notifications/foreground';
import { publishMe, publishNoPlayer, publishPublicRating } from '@/src/features/widget/writers';
import type { useI18n } from '@/src/i18n/I18nProvider';
import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerName, getMePlayerNuid, setMePlayerName, setMePlayerNuid } from '@/src/storage/mePlayer';
import { getSnapshot, HOME_FRESH_MS, toStaleResponse } from '@/src/storage/myttSnapshots';
import type { NormalizedPlayerTtrHistory, PlayerTtrHistoryResponse } from '@/src/types/tttracker';
import { describeApiError } from '@/src/utils/apiErrors';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { getFreshness, type Freshness } from '@/src/utils/staleness';
import { getPlayerHistoryData } from '@/src/utils/ttrHistory';
import { publicRatingToHistory } from '../../player-details/estimate';
import { shareSnapshotIfNeeded } from '../../mytt/utils/sharing';
import type { MyttExpiredShowing } from '../types';
import { formatPersonName } from '../utils';
import type { LoaderKind } from './useLoaderSettlers';

type Translate = ReturnType<typeof useI18n>['t'];

/**
 * The own TTR history of the home screen: stored player, history from the device (or the last known and
 * public values as fallbacks) and the widget and notification side effects of a successful load.
 */
export function useHomeMe(t: Translate, settle: (kind: LoaderKind) => void) {
  const [meNuid, setMeNuid] = useState<string | null>(null);
  const [meHistory, setMeHistory] = useState<NormalizedPlayerTtrHistory | null>(null);
  const [meApiHistoryData, setMeApiHistoryData] = useState<Record<string, unknown> | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [meError, setMeError] = useState<string | null>(null);
  const [meStoredName, setMeStoredName] = useState<string | null>(null);
  const [meUnavailableReason, setMeUnavailableReason] = useState<MyttUnavailableReason | null>(null);
  // What the TTR card shows when the login has expired, so the warning fits exactly.
  const [meExpiredShowing, setMeExpiredShowing] = useState<MyttExpiredShowing>('nothing');
  // State of the displayed values if they come from an older state (otherwise null).
  const [meFreshness, setMeFreshness] = useState<Freshness | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Pull to refresh: reloads the data of the home screen without bypassing the freshness of the personal data
  // (from the device) like "Try again" does.
  const [refreshKey, setRefreshKey] = useState(0);
  // Last processed reloadKey: a change means "really reload" (try again, login).
  const handledReloadKey = useRef(reloadKey);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      // Last history stored on the device, marked as an old state (the card then shows "As of").
      async function loadLastKnownHistory(nuid: string | null) {
        if (!nuid) return false;

        try {
          const snapshot = await getSnapshot<PlayerTtrHistoryResponse>('history', nuid);

          if (!active || !snapshot) return false;

          const response = toStaleResponse(snapshot);
          const normalizedHistory = normalizePlayerTtrHistory(response);

          setMeApiHistoryData(getPlayerHistoryData(response));
          setMeHistory(normalizedHistory);
          setMeFreshness(getFreshness(response.meta));

          return true;
        } catch {
          return false;
        }
      }

      // Public TTR from the Andro ranking. The club comes from the stored me-club, the player usually has
      // the same one.
      async function loadPublicRatingFallback() {
        try {
          const [storedNuid, storedClub, storedName] = await Promise.all([
            getMePlayerNuid(),
            getMeClub(),
            getMePlayerName(),
          ]);

          if (!storedNuid || (!storedClub && !storedName)) return false;

          const response = await ttApi.getPlayerRating(
            storedNuid,
            {
              organization: storedClub?.organization,
              clubNumber: storedClub?.clubNumber,
              clubName: storedClub?.clubName ?? storedClub?.title,
              name: storedName ?? undefined,
            },
            { maxAgeMs: HOME_FRESH_MS },
          );

          if (!active || !response.data.rating) return false;

          const publicHistory = publicRatingToHistory(storedNuid, response.data.rating);
          const publicFreshness = getFreshness(response.meta, response.data.rating.asOf);

          setMeHistory(publicHistory);
          setMeFreshness(publicFreshness);
          publishPublicRating(publicHistory, publicFreshness?.since).catch(() => undefined);

          return true;
        } catch {
          // Without a public value only the hint remains.
          return false;
        }
      }

      async function showFallbackAfterError(error: unknown, storedNuid: string | null) {
        const reason = getMyttUnavailableReason(error);

        if (reason) {
          // Without a myTischtennis connection the home screen shows the public value and a hint. If the
          // login has only expired, the last stored state remains without a public value.
          setMeUnavailableReason(reason);

          if (await loadPublicRatingFallback()) {
            setMeExpiredShowing('public');
          } else if (reason === 'expired' && (await loadLastKnownHistory(storedNuid))) {
            setMeExpiredShowing('lastKnown');
          } else {
            setMeExpiredShowing('nothing');
          }

          return;
        }

        // myTischtennis throttles or hangs and there is no stored state (withMyttSession itself delivers
        // it as "stale"): at least the public value.
        if (await loadPublicRatingFallback()) return;

        if (!active) return;

        setMeError(describeApiError(error, t, 'home.quickStatsError'));
      }

      async function loadMe() {
        const forced = handledReloadKey.current !== reloadKey;
        handledReloadKey.current = reloadKey;

        setMeLoading(true);
        setMeError(null);
        setMeUnavailableReason(null);
        setMeFreshness(null);

        // Also needed in the catch, for the last stored state.
        let storedNuid: string | null = null;

        try {
          storedNuid = await getMePlayerNuid();

          if (!active) return;

          setMeNuid(storedNuid);
          setMeStoredName(await getMePlayerName());

          if (!storedNuid) {
            setMeHistory(null);
            setMeApiHistoryData(null);
            publishNoPlayer().catch(() => undefined);
            return;
          }

          // A history that is at most HOME_FRESH_MS old is shown without a request (tab switch). Otherwise
          // it is fetched anew, "Try again" and a new login always fetch anew. The check against the state
          // stored on the device is done by withMyttSession.
          const response = await ttApi.getPlayerTtrHistory(storedNuid, { maxAgeMs: forced ? 0 : HOME_FRESH_MS });

          if (!active) return;

          const freshness = getFreshness(response.meta);
          const normalizedHistory = normalizePlayerTtrHistory(response);

          setMeApiHistoryData(getPlayerHistoryData(response));
          setMeHistory(normalizedHistory);
          setMeFreshness(freshness);

          // The widgets show the same values (no own fetch).
          publishMe(normalizedHistory, getPlayerHistoryData(response), { source: 'history', asOf: freshness?.since }).catch(
            () => undefined,
          );

          // Seen points should no longer trigger a message. A stored state does not count for that.
          if (response.meta?.source !== 'stale') {
            acknowledgeSeenTtr(normalizedHistory.ttr).catch(() => undefined);
          }

          // The state is stored on the device on fetch (withMyttSession). If the user shares it, it now
          // goes to the server, at most once per hour.
          shareSnapshotIfNeeded({ nuid: storedNuid, history: response, t }).catch(() => undefined);
        } catch (error) {
          if (!active) return;

          setMeHistory(null);
          setMeApiHistoryData(null);

          await showFallbackAfterError(error, storedNuid);
        } finally {
          if (active) {
            setMeLoading(false);
          }

          settle('me');
        }
      }

      loadMe().catch(() => undefined);

      return () => {
        active = false;
      };
      // refreshKey is a re-run trigger: a new value creates a new callback, so the focus effect reloads.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reloadKey, refreshKey, settle, t]),
  );

  // Remember the name so the settings can show it without a request of their own.
  useEffect(() => {
    if (meNuid && meHistory?.personName) {
      setMePlayerName(formatPersonName(meHistory.personName)).catch(() => undefined);
    }
  }, [meNuid, meHistory?.personName]);

  function reloadMe() {
    // "Try again" should really reload, not show the cache.
    invalidateApiCache('/api/players').catch(() => undefined);
    setReloadKey((current) => current + 1);
  }

  useOnMyttConnected(reloadMe);

  async function selectMePlayer(nuid: string, name?: string) {
    await setMePlayerNuid(nuid);
    await setMePlayerName(name);
    reloadMe();
  }

  return {
    meNuid,
    meHistory,
    meApiHistoryData,
    meLoading,
    meError,
    meStoredName,
    meUnavailableReason,
    meExpiredShowing,
    meFreshness,
    reloadMe,
    refreshMe: () => setRefreshKey((current) => current + 1),
    selectMePlayer,
  };
}
