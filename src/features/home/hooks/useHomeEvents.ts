import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { eventsApi } from '@/src/api/events';
import { getUpcomingEvents } from '@/src/features/events/utils';
import type { useI18n } from '@/src/i18n/I18nProvider';
import { getEventsWidgetEnabled } from '@/src/storage/eventsWidget';
import type { EventSummary } from '@/src/types/events';
import { describeApiError } from '@/src/utils/apiErrors';
import type { LoaderKind } from './useLoaderSettlers';

type Translate = ReturnType<typeof useI18n>['t'];

const UPCOMING_EVENT_COUNT = 3;

/** The optional "upcoming events" card of the home screen. */
export function useHomeEvents(t: Translate, settle: (kind: LoaderKind) => void) {
  const [eventsWidgetEnabled, setEventsWidgetEnabled] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState<EventSummary[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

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

          setUpcomingEvents(getUpcomingEvents(events, UPCOMING_EVENT_COUNT));
        } catch (error) {
          if (!active) return;

          setUpcomingEvents([]);
          setEventsError(describeApiError(error, t, 'events.loadError'));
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
      // refreshKey is a re-run trigger (see useHomeMe).
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey, settle, t]),
  );

  return {
    eventsWidgetEnabled,
    upcomingEvents,
    eventsLoading,
    eventsError,
    refreshEvents: () => setRefreshKey((current) => current + 1),
  };
}
