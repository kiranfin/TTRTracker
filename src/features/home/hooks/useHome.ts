import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { eventsApi } from '@/src/api/events';
import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useOnMyttConnected } from '@/src/features/mytt';
import { syncRemindersFromSchedule } from '@/src/features/notifications/checks/matches';
import { acknowledgeSeenTtr } from '@/src/features/notifications/foreground';
import { publishMe, publishNextMatch, publishNoClub, publishNoPlayer, publishPublicRating } from '@/src/features/widget/writers';
import { getMyttUnavailableReason, type MyttUnavailableReason } from '@/src/features/mytt/utils/errors';
import { getUpcomingEvents } from '@/src/features/events/utils';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useLiveMatches } from '@/src/hooks/useLiveMatches';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { publicRatingToHistory } from '../../player-details/estimate';
import { getEventsWidgetEnabled } from '@/src/storage/eventsWidget';
import { getMeClub } from '@/src/storage/meClub';
import type { MeClub } from '@/src/storage/meClub';
import { getMePlayerName, getMePlayerNuid, setMePlayerName, setMePlayerNuid } from '@/src/storage/mePlayer';
import { getSnapshot, HOME_FRESH_MS, toStaleResponse } from '@/src/storage/myttSnapshots';
import { shareSnapshotIfNeeded } from '../../mytt/utils/sharing';
import type { EventSummary } from '@/src/types/events';
import type { NormalizedPlayerTtrHistory, PlayerTtrHistoryResponse } from '@/src/types/tttracker';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { getFreshness, type Freshness } from '@/src/utils/staleness';
import type { HomeClubMatch, MyttExpiredShowing } from '../types';
import { compareMatchesNewestFirst, compareMatchesOldestFirst, formatPersonName, getCurrentBackendSeason, getDefaultSeasonDateRange, getFirstName, getPlayerHistoryData, getTtrDeltaSince, getTtrSeries, getWinRatePercent, isCompletedClubMatch, isUpcomingClubMatch, normalizeHomeClubSchedule, parseOptionalNumber } from '../utils';
import { useHomeGoal } from './useHomeGoal';
import { describeApiError } from '@/src/utils/apiErrors';

export function useHome() {
  const { t } = useI18n();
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
  const [meRefreshKey, setMeRefreshKey] = useState(0);
  const [eventsRefreshKey, setEventsRefreshKey] = useState(0);
  const settlers = useRef<Partial<Record<'me' | 'club' | 'events', () => void>>>({});
  // Last processed reloadKey: a change means "really reload" (try again, login).
  const handledReloadKey = useRef(reloadKey);

  const [meClub, setMeClub] = useState<MeClub | null>(null);
  // All meetings of the season. The last two results and the next two matches are only picked after the live
  // score so a running or just finished match is in the right place.
  const [clubMatches, setClubMatches] = useState<HomeClubMatch[]>([]);
  const [clubLoading, setClubLoading] = useState(false);
  const [clubError, setClubError] = useState<string | null>(null);
  // Is raised when the app has refreshed the club schedule in the background. Then it rereads quietly.
  const [clubRefreshTick, setClubRefreshTick] = useState(0);
  const clubSilentRef = useRef(false);

  const [eventsWidgetEnabled, setEventsWidgetEnabled] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState<EventSummary[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);

  // Reports that a loader is done in case the pull to refresh is waiting for it.
  const settle = useCallback((kind: 'me' | 'club' | 'events') => {
    settlers.current[kind]?.();
    settlers.current[kind] = undefined;
  }, []);

  useFocusEffect(
      useCallback(() => {
        let active = true;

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
            publishMe(normalizedHistory, getPlayerHistoryData(response), { source: 'history', asOf: freshness?.since }).catch(() => undefined);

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
          } finally {
            if (active) {
              setMeLoading(false);
            }

            settle('me');
          }
        }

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

        loadMe().catch(() => undefined);

        return () => {
          active = false;
        };
        // meRefreshKey is a re-run trigger: a new value creates a new callback, so the focus effect reloads.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [reloadKey, meRefreshKey, settle, t]),
  );

  useFocusEffect(
      useCallback(() => {
        let active = true;

        async function loadStoredClub() {
          try {
            const stored = await getMeClub();

            if (!active) return;

            setMeClub(stored);

            if (!stored) publishNoClub().catch(() => undefined);
          } catch {
            if (!active) return;

            setMeClub(null);
          }
        }

        loadStoredClub().catch(() => undefined);

        return () => {
          active = false;
        };
      }, []),
  );

  useFocusEffect(
      useCallback(() => {
        let active = true;

        async function loadEventsWidget() {
          try {
            const enabled = await getEventsWidgetEnabled();

            if (!active) return;

            setEventsWidgetEnabled(enabled);

            if (!enabled) {
              setUpcomingEvents([]);
              setEventsError(null);
              setEventsLoading(false);
              settle('events');
              return;
            }

            setEventsLoading(true);
            setEventsError(null);

            const events = await eventsApi.list();

            if (!active) return;

            setUpcomingEvents(getUpcomingEvents(events, 3));
          } catch (error) {
            if (!active) return;

            setUpcomingEvents([]);
            setEventsError(
                describeApiError(error, t, 'events.loadError'),
            );
          } finally {
            if (active) {
              setEventsLoading(false);
            }

            settle('events');
          }
        }

        loadEventsWidget().catch(() => undefined);

        return () => {
          active = false;
        };
        // eventsRefreshKey is a re-run trigger (see meRefreshKey above).
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [eventsRefreshKey, settle, t]),
  );

  const displayName = formatPersonName(meHistory?.personName) || meStoredName || t('home.profileFallback');
  const firstName = meHistory?.personName ? getFirstName(meHistory.personName) : '';

  // Remember the name so the settings can show it without a request of their own.
  useEffect(() => {
    if (meNuid && meHistory?.personName) {
      setMePlayerName(formatPersonName(meHistory.personName)).catch(() => undefined);
    }
  }, [meNuid, meHistory?.personName]);
  const clubName = meHistory?.clubName;

  const currentTtr =
      parseOptionalNumber(meHistory?.ttr) ??
      parseOptionalNumber(meApiHistoryData?.ttr);

  const qTtr =
      parseOptionalNumber(meHistory?.qttr) ??
      parseOptionalNumber(meApiHistoryData?.qttr);

  const maxTtr =
      parseOptionalNumber(meHistory?.maxTtr) ??
      parseOptionalNumber(meApiHistoryData?.maxTtr);

  const events = meHistory?.events;
  const goal = useHomeGoal(events, currentTtr);

  const recentEvents = useMemo(() => {
    return [...(events ?? [])].reverse().slice(0, 3);
  }, [events]);

  const ttrSeries = useMemo(() => getTtrSeries(events ?? []).slice(-30), [events]);
  const ttrDelta30 = useMemo(() => getTtrDeltaSince(events ?? [], 30), [events]);
  const winRate = useMemo(() => getWinRatePercent(events ?? []), [events]);

  useEffect(() => {
    let active = true;

    async function loadClubMatches() {
      if (!meClub?.organization || !meClub.clubNumber) {
        setClubMatches([]);
        setClubError(null);
        setClubLoading(false);
        settle('club');
        return;
      }

      const silent = clubSilentRef.current;
      clubSilentRef.current = false;

      if (!silent) {
        setClubLoading(true);
        setClubError(null);
        setClubMatches([]);
      }

      try {
        const season = meClub.season ?? getCurrentBackendSeason();
        const dateRange = getDefaultSeasonDateRange(season);

        const response = await ttApi.getClubSchedule(
            meClub.organization,
            meClub.clubNumber,
            season,
            dateRange.dateStart,
            dateRange.dateEnd,
            meClub.clubSlug ?? 'x',
            { maxAgeMs: HOME_FRESH_MS },
        );

        if (!active) return;

        const schedule = normalizeHomeClubSchedule(response);

        setClubMatches(schedule);

        // Reschedule reminders with the fresh schedule (reschedules move along that way).
        syncRemindersFromSchedule(schedule).catch(() => undefined);

        // The "Next match" widget gets the same schedule.
        publishNextMatch(schedule, meClub).catch(() => undefined);
      } catch (error) {
        if (!active) return;

        setClubMatches([]);
        setClubError(describeApiError(error, t, 'home.clubMatchesError'));
      } finally {
        if (active) {
          setClubLoading(false);
        }

        settle('club');
      }
    }

    loadClubMatches().catch(() => undefined);

    return () => {
      active = false;
    };
  }, [meClub, clubRefreshTick, settle, t]);

  // Running meetings with the score from the match report, the schedule does not know it.
  const liveClubMatches = useLiveMatches(clubMatches, { label: 'home' });

  const clubCompletedMatches = useMemo(
      () => liveClubMatches.filter(isCompletedClubMatch).sort(compareMatchesNewestFirst).slice(0, 2),
      [liveClubMatches],
  );

  const clubUpcomingMatches = useMemo(
      () => liveClubMatches.filter(isUpcomingClubMatch).sort(compareMatchesOldestFirst).slice(0, 2),
      [liveClubMatches],
  );

  useApiUpdates(
      meClub?.organization && meClub.clubNumber
          ? `/api/clubs/${encodeURIComponent(meClub.organization)}/${encodeURIComponent(meClub.clubNumber)}/schedule`
          : null,
      () => {
        clubSilentRef.current = true;
        setClubRefreshTick((tick) => tick + 1);
      },
  );

  // Waits until the loader is done (or gives up after 20 s) and fires the trigger.
  function waitFor(kind: 'me' | 'club' | 'events', trigger: () => void) {
    return new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 20000);

      settlers.current[kind] = () => {
        clearTimeout(timeout);
        resolve();
      };

      trigger();
    });
  }

  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    await invalidateApiCache('/api/events');

    if (meClub?.organization && meClub.clubNumber) {
      await invalidateApiCache(
          `/api/clubs/${encodeURIComponent(meClub.organization)}/${encodeURIComponent(meClub.clubNumber)}/schedule`,
      );
    }

    await Promise.all([
      waitFor('me', () => setMeRefreshKey((current) => current + 1)),
      waitFor('club', () => {
        clubSilentRef.current = true;
        setClubRefreshTick((tick) => tick + 1);
      }),
      waitFor('events', () => setEventsRefreshKey((current) => current + 1)),
    ]);
  });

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

  function openMeProfile() {
    if (!meNuid) {
      router.push('/settings');
      return;
    }

    router.push({
      pathname: '/(tabs)/player/[nuid]',
      params: {
        nuid: meNuid,
        title: displayName,
        clubName: clubName ?? meClub?.clubName ?? meClub?.title ?? '',
        // With a stored club the profile finds the public TTR even without myTischtennis.
        organization: meClub?.organization ?? '',
        clubNumber: meClub?.clubNumber ?? '',
      },
    });
  }

  function openAllEvents() {
    router.push('/events');
  }

  function openEvent(event: EventSummary) {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  }

  function openMyClub() {
    if (!meClub) {
      router.push('/search');
      return;
    }

    router.push({
      pathname: '/(tabs)/club/[clubKey]',
      params: {
        clubKey: `${meClub.organization}-${meClub.clubNumber}`,
        organization: meClub.organization,
        clubNumber: meClub.clubNumber,
        title: meClub.title ?? meClub.clubName ?? t('entities.club'),
        clubName: meClub.clubName ?? meClub.title ?? '',
        state: meClub.state ?? '',
        season: meClub.season ?? getCurrentBackendSeason(),
      },
    });
  }

  return {
    refreshing,
    onRefresh,
    meNuid,
    firstName,
    clubName,
    currentTtr,
    qTtr,
    maxTtr,
    recentEvents,
    ttrSeries,
    ttrDelta30,
    goal,
    winRate,
    meLoading,
    meError,
    meUnavailableReason,
    meExpiredShowing,
    meFreshness,
    meClub,
    clubCompletedMatches,
    clubUpcomingMatches,
    clubLoading,
    clubError,
    selectMePlayer,
    reloadMe,
    eventsWidgetEnabled,
    upcomingEvents,
    eventsLoading,
    eventsError,
    openMeProfile,
    openMyClub,
    openAllEvents,
    openEvent,
  };
}
