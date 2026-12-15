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
  // Was die TTR Karte bei abgelaufener Anmeldung zeigt, damit die Warnung genau dazu passt.
  const [meExpiredShowing, setMeExpiredShowing] = useState<MyttExpiredShowing>('nothing');
  // Stand der angezeigten Werte, wenn sie aus einem älteren Stand kommen (sonst null).
  const [meFreshness, setMeFreshness] = useState<Freshness | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Ziehen zum Aktualisieren: lädt die Daten der Startseite neu, ohne wie "Erneut versuchen" die Frische der
  // persönlichen Daten (vom Gerät) zu umgehen.
  const [meRefreshKey, setMeRefreshKey] = useState(0);
  const [eventsRefreshKey, setEventsRefreshKey] = useState(0);
  const settlers = useRef<Partial<Record<'me' | 'club' | 'events', () => void>>>({});
  // Zuletzt verarbeiteter reloadKey: eine Änderung heißt "wirklich neu laden" (Erneut versuchen, Login).
  const handledReloadKey = useRef(reloadKey);

  const [meClub, setMeClub] = useState<MeClub | null>(null);
  // Alle Begegnungen der Saison. Die zwei letzten Ergebnisse und die zwei nächsten Spiele werden erst nach dem
  // Live Stand ausgewählt, damit ein laufendes oder gerade beendetes Spiel an der richtigen Stelle steht.
  const [clubMatches, setClubMatches] = useState<HomeClubMatch[]>([]);
  const [clubLoading, setClubLoading] = useState(false);
  const [clubError, setClubError] = useState<string | null>(null);
  // Wird erhöht, wenn die App den Vereinsspielplan im Hintergrund aktualisiert hat. Dann wird still neu gelesen.
  const [clubRefreshTick, setClubRefreshTick] = useState(0);
  const clubSilentRef = useRef(false);

  const [eventsWidgetEnabled, setEventsWidgetEnabled] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState<EventSummary[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);

  // Meldet, dass ein Lader fertig ist, falls das Ziehen zum Aktualisieren darauf wartet.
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

          // Auch im catch gebraucht, für den letzten gespeicherten Stand.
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

            // Ein Verlauf, der höchstens HOME_FRESH_MS alt ist, wird ohne Anfrage gezeigt (Tab Wechsel). Sonst wird
            // neu geholt, "Erneut versuchen" und ein neuer Login holen immer neu. Die Prüfung gegen den auf dem
            // Gerät gespeicherten Stand macht withMyttSession.
            const response = await ttApi.getPlayerTtrHistory(storedNuid, { maxAgeMs: forced ? 0 : HOME_FRESH_MS });

            if (!active) return;

            const freshness = getFreshness(response.meta);

            const normalizedHistory = normalizePlayerTtrHistory(response);

            setMeApiHistoryData(getPlayerHistoryData(response));
            setMeHistory(normalizedHistory);
            setMeFreshness(freshness);

            // Die Widgets zeigen dieselben Werte (kein eigener Abruf).
            publishMe(normalizedHistory, getPlayerHistoryData(response), { source: 'history', asOf: freshness?.since }).catch(() => undefined);

            // Gesehene Punkte sollen keine Nachricht mehr auslösen. Ein gespeicherter Stand zählt dafür nicht.
            if (response.meta?.source !== 'stale') {
              acknowledgeSeenTtr(normalizedHistory.ttr).catch(() => undefined);
            }

            // Der Stand wird beim Abruf auf dem Gerät gespeichert (withMyttSession). Teilt der Nutzer ihn, geht er
            // jetzt, höchstens einmal pro Stunde, an den Server.
            shareSnapshotIfNeeded({ nuid: storedNuid, history: response, t }).catch(() => undefined);
          } catch (error) {
            if (!active) return;

            setMeHistory(null);
            setMeApiHistoryData(null);

            const reason = getMyttUnavailableReason(error);

            if (reason) {
              // Ohne myTischtennis Verbindung zeigt die Startseite den öffentlichen Wert und einen Hinweis. Ist die
              // Anmeldung nur abgelaufen, bleibt ohne öffentlichen Wert wenigstens der letzte gespeicherte Stand.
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

            // myTischtennis bremst oder hängt und es gibt keinen gespeicherten Stand (den liefert withMyttSession
            // selbst als "stale"): wenigstens der öffentliche Wert.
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

        // Letzter auf dem Gerät gespeicherter Verlauf, als alter Stand markiert (die Karte zeigt dann "Stand vom").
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

        // Öffentlicher TTR aus der Andro Rangliste. Der Verein kommt aus dem gespeicherten Ich-Verein, der Spieler hat meist denselben.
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
            // Ohne öffentlichen Wert bleibt nur der Hinweis.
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

  // Namen merken, damit die Einstellungen ihn ohne eigenen Request zeigen können.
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

        // Erinnerungen mit dem frischen Spielplan neu planen (Verlegungen wandern so mit).
        syncRemindersFromSchedule(schedule).catch(() => undefined);

        // Das Widget "Nächstes Spiel" bekommt denselben Spielplan.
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

  // Laufende Begegnungen mit dem Stand aus dem Spielbericht, der Spielplan kennt ihn nicht.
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

  // Wartet, bis der Lader fertig ist (oder nach 20 s aufgibt), den trigger anstößt.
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
    // "Erneut versuchen" soll wirklich neu laden, nicht den Zwischenspeicher zeigen.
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
        // Mit gespeichertem Verein findet das Profil den öffentlichen TTR auch ohne myTischtennis.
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
