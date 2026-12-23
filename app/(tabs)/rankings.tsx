import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { DataFreshness } from '@/src/components/DataFreshness';
import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { openPlayerProfile } from '@/src/navigation/openPlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { AndroGender, AndroRankingEntry } from '@/src/types/tttracker';
import {
  ActiveFilterChips,
  PlacementCard,
  RankingFilterSheet,
  RankingListRow,
  RankingTableHeader,
} from '../../src/features/rankings/components';
import { useAndroPlacement } from '../../src/features/rankings/hooks/useAndroPlacement';
import { type RankedEntry, useAndroRanking } from '../../src/features/rankings/hooks/useAndroRanking';
import { useRankingFilter } from '../../src/features/rankings/hooks/useRankingFilter';
import { styles } from '../../src/features/rankings/styles';
import type { RankingFilter } from '../../src/features/rankings/types';
import { countActiveFilters, getRankColumnWidth, isDefaultFilter } from '../../src/features/rankings/utils';
import { Spinner } from '@/src/components/Spinner';

// The number of places myTischtennis shows per filter without a login.
const RANKING_LIMIT = 300;

// Index 0 is the ListHeaderComponent, index 1 the table header row.
const STICKY_HEADER = [1];

const LOADING_OPACITY = 0.55;

type ListItem = { kind: 'header' } | ({ kind: 'row' } & RankedEntry);

export default function RankingsScreen() {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const listRef = useRef<FlatList<ListItem>>(null);

  // Opened from another profile ("Show in ranking"): the placement then belongs to that player.
  const params = useLocalSearchParams<Record<string, string>>();
  const focus = useMemo(() => {
    const nuid = params.nuid?.trim();
    const hasClub = Boolean(params.organization?.trim() && params.clubNumber?.trim());
    const name = params.name?.trim();

    if (!nuid || (!hasClub && !name)) return null;

    return {
      nuid,
      lookup: {
        organization: params.organization?.trim() || undefined,
        clubNumber: params.clubNumber?.trim() || undefined,
        clubName: params.clubName?.trim() || undefined,
        name: name || undefined,
      },
    };
  }, [params.nuid, params.organization, params.clubNumber, params.clubName, params.name]);
  const focusName = params.name?.trim() || undefined;

  const { filter, setFilter, ready, associations, ownAssociation } = useRankingFilter();
  const [filterOpen, setFilterOpen] = useState(false);
  const [jumping, setJumping] = useState(false);

  const ranking = useAndroRanking(filter, ready);
  const placement = useAndroPlacement(filter.gender, focus);

  // The player's gender applies to this view without changing the saved filter.
  const appliedFocus = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || !focus || appliedFocus.current === focus.nuid) return;

    appliedFocus.current = focus.nuid;

    const gender = params.gender === 'w' ? 'female' : params.gender === 'm' ? 'male' : null;

    if (gender && gender !== filter.gender) setFilter({ ...filter, gender }, false);
  }, [ready, focus, params.gender, filter, setFilter]);

  const applyFilter = useCallback(
      (next: RankingFilter) => {
        setFilter(next);
        listRef.current?.scrollToOffset({ offset: 0, animated: false });
      },
      [setFilter],
  );

  const openEntry = useCallback((entry: AndroRankingEntry) => {
    if (!entry.person_id) return;

    openPlayerProfile({
      nuid: entry.person_id,
      name: entry.full_name ?? undefined,
      organization: entry.association ?? undefined,
      clubNumber: entry.club_nr ?? undefined,
      clubName: entry.club_name ?? undefined,
    });
  }, []);

  // List and placement together: clear both caches, then reload quietly.
  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    await Promise.all([ranking.refresh(), placement.refresh()]);
  });

  // Whose row is highlighted and where "Show in list" jumps to.
  const subjectNuid = focus?.nuid ?? placement.meNuid;
  const subjectIndex = subjectNuid ? ranking.entries.findIndex((item) => item.entry.person_id === subjectNuid) : -1;

  // The jump works only when the player is already loaded or must be in the list by their place
  // (default filter, within the first 300). Otherwise the link would lead nowhere and stays hidden.
  const placementRank = placement.data?.found && placement.data.in_filter ? placement.data.rank : null;
  const canShowInList =
      subjectIndex >= 0 ||
      (isDefaultFilter(filter) && ranking.hasMore && placementRank !== null && placementRank <= RANKING_LIMIT);

  const scrollToRow = useCallback((index: number) => {
    // Index 0 is the table header row. The row lands a bit below it, not at the very top.
    listRef.current?.scrollToIndex({ index: index + 1, viewPosition: 0.3, animated: true });
  }, []);

  const showInList = useCallback(async () => {
    if (!subjectNuid) return;

    setJumping(true);

    try {
      const index = await ranking.loadUntil(subjectNuid);

      // Wait briefly until the newly loaded rows are rendered.
      if (index >= 0) setTimeout(() => scrollToRow(index), 80);
    } finally {
      setJumping(false);
    }
  }, [ranking, scrollToRow, subjectNuid]);

  const genderOptions: { value: AndroGender; label: string }[] = [
    { value: 'all', label: t('rankings.genderAll') },
    { value: 'male', label: t('rankings.genderMale') },
    { value: 'female', label: t('rankings.genderFemale') },
  ];

  const showTable = ranking.entries.length > 0;

  // The header row is always the first element of the list, even without rows (then empty). That keeps the
  // stickyHeaderIndices fixed: if they change while loading, Android crashes with the new architecture (addViewAt).
  const items = useMemo<ListItem[]>(
      () => [{ kind: 'header' }, ...ranking.entries.map((item) => ({ kind: 'row' as const, ...item }))],
      [ranking.entries],
  );

  const lastIndex = items.length - 1;
  const rankWidth = useMemo(() => getRankColumnWidth(ranking.entries.map((item) => item.rank), language), [language, ranking.entries]);

  const renderItem = useCallback(
      ({ item, index }: { item: ListItem; index: number }) => {
        if (item.kind === 'header') return showTable ? <RankingTableHeader framed rankWidth={rankWidth} /> : <View />;

        return (
            <View style={{ opacity: ranking.loading ? LOADING_OPACITY : 1 }}>
              <RankingListRow
                  rank={item.rank}
                  entry={item.entry}
                  first={index === 1}
                  last={index === lastIndex}
                  highlighted={Boolean(subjectNuid) && item.entry.person_id === subjectNuid}
                  rankWidth={rankWidth}
                  onPress={item.entry.person_id ? () => openEntry(item.entry) : undefined}
              />
            </View>
        );
      },
      [lastIndex, openEntry, rankWidth, ranking.loading, showTable, subjectNuid],
  );

  const header = (
      <View style={styles.listHeader}>
        <ScreenHeader
            title={t('rankings.title')}
        />

        <SegmentedTabs value={filter.gender} onChange={(gender) => applyFilter({ ...filter, gender })} options={genderOptions} />

        <ActiveFilterChips
            filter={filter}
            associations={associations}
            count={countActiveFilters(filter)}
            onPress={() => setFilterOpen(true)}
            onChange={applyFilter}
        />

        <PlacementCard
            data={placement.data}
            hasMe={focus ? true : placement.hasMe}
            subjectName={focus ? focusName ?? '' : undefined}
            initiallyExpanded={Boolean(focus)}
            loading={placement.loading}
            error={placement.error}
            freshness={placement.freshness}
            gender={filter.gender}
            showInList={canShowInList ? { onPress: showInList, busy: jumping } : null}
            onRetry={placement.reload}
            onPressEntry={openEntry}
            onOpenSettings={() => router.push('/settings')}
            onShowAllGenders={() => applyFilter({ ...filter, gender: 'all' })}
        />

        {ranking.loading && !ranking.loaded ? <SkeletonList count={8} avatar={false} /> : null}

        {ranking.error && !ranking.loaded ? (
            <Banner tone="error" title={ranking.error} action={{ label: t('common.retry'), onPress: ranking.reload }} />
        ) : null}

        {!ranking.loading && !ranking.error && ranking.loaded && !showTable ? (
            <EmptyState icon="podium-outline" title={t('rankings.empty')} subtitle={t('rankings.emptySubtitle')} />
        ) : null}
      </View>
  );

  let footer = null;

  if (showTable) {
    footer = (
        <View style={styles.listFooter}>
          {ranking.loadingMore ? <Spinner size="large" /> : null}

          {ranking.moreError ? (
              <Banner tone="error" title={ranking.moreError} action={{ label: t('common.retry'), onPress: ranking.retryMore }} />
          ) : null}

          {!ranking.hasMore && ranking.entries.length >= RANKING_LIMIT ? (
              <Text style={[typeStyles.caption, { color: colors.inkMuted, textAlign: 'center' }]}>
                {t('rankings.limitNote', { count: RANKING_LIMIT })}
              </Text>
          ) : null}

          <DataFreshness freshness={ranking.freshness} />
        </View>
    );
  }

  return (
      <Screen>
        <FlatList
            ref={listRef}
            data={items}
            keyExtractor={(item, index) => (item.kind === 'header' ? 'header' : `${item.entry.person_id ?? 'row'}:${index}`)}
            renderItem={renderItem}
            ListHeaderComponent={header}
            ListFooterComponent={footer}
            stickyHeaderIndices={STICKY_HEADER}
            removeClippedSubviews={false}
            onEndReached={ranking.loadMore}
            onEndReachedThreshold={0.6}
            onScrollToIndexFailed={(info) => {
              // The row is not measured yet: scroll roughly, then exactly.
              listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
              setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0.3, animated: true }), 120);
            }}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />

        <RankingFilterSheet
            visible={filterOpen}
            filter={filter}
            associations={associations}
            ownAssociation={ownAssociation}
            onClose={() => setFilterOpen(false)}
            onApply={applyFilter}
        />
      </Screen>
  );
}
