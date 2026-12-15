import { useCallback, useEffect, useMemo, useState } from 'react';

import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import type { ChartRangeId } from '../types';
import {
  PAGE_SIZE,
  buildLeagueOptions,
  filterHistoryEvents,
  findTopEvent,
  groupEventsByMonth,
  selectChartEvents,
} from '../utils';

/**
 * The visible parts of the history: league and search filter, paging, the expanded row and the chart range.
 * The list resets whenever the history starts loading (`loading`) or the filters change.
 */
export function usePlayerEventList(events: NormalizedTtrHistoryEvent[], loading: boolean) {
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [chartRange, setChartRange] = useState<ChartRangeId>('12m');
  const [selectedLeague, setSelectedLeague] = useState<string | null>(null);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [leagueSheetOpen, setLeagueSheetOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setExpandedEventId(null);
  }, [selectedLeague, historySearchQuery]);

  useEffect(() => {
    if (!loading) return;

    setVisibleCount(PAGE_SIZE);
    setExpandedEventId(null);
  }, [loading]);

  const allEventsNewestFirst = useMemo(() => [...events].reverse(), [events]);
  const leagueOptions = useMemo(() => buildLeagueOptions(allEventsNewestFirst), [allEventsNewestFirst]);

  const filteredEventsNewestFirst = useMemo(
    () => filterHistoryEvents(allEventsNewestFirst, selectedLeague, historySearchQuery),
    [allEventsNewestFirst, selectedLeague, historySearchQuery],
  );

  const visibleEvents = useMemo(
    () => filteredEventsNewestFirst.slice(0, visibleCount),
    [filteredEventsNewestFirst, visibleCount],
  );

  const monthGroups = useMemo(() => groupEventsByMonth(visibleEvents), [visibleEvents]);
  const chartEvents = useMemo(() => selectChartEvents(events, chartRange), [events, chartRange]);
  const chartTopEvent = useMemo(() => findTopEvent(chartEvents), [chartEvents]);

  const toggleExpanded = useCallback((eventId: string) => {
    setExpandedEventId((current) => (current === eventId ? null : eventId));
  }, []);

  function loadMoreEvents() {
    setVisibleCount((current) => current + PAGE_SIZE);
  }

  function clearHistoryFilters() {
    setSelectedLeague(null);
    setHistorySearchQuery('');
  }

  return {
    chartRange,
    setChartRange,
    chartEvents,
    chartTopEvent,
    leagueOptions,
    selectedLeague,
    setSelectedLeague,
    historySearchQuery,
    setHistorySearchQuery,
    searchOpen,
    setSearchOpen,
    leagueSheetOpen,
    setLeagueSheetOpen,
    totalEventCount: allEventsNewestFirst.length,
    filteredEventCount: filteredEventsNewestFirst.length,
    monthGroups,
    hasMoreEvents: visibleCount < filteredEventsNewestFirst.length,
    expandedEventId,
    toggleExpanded,
    loadMoreEvents,
    clearHistoryFilters,
  };
}
