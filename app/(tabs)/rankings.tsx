import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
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
import { typography } from '@/src/theme/typography';
import type { AndroGender, AndroRankingEntry } from '@/src/types/tttracker';
import {
  ActiveFilterChips,
  FilterButton,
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
import { countActiveFilters, isDefaultFilter } from '../../src/features/rankings/utils';

// So viele Plätze zeigt myTischtennis ohne Login pro Filter.
const RANKING_LIMIT = 300;

// Index 0 ist der ListHeaderComponent, Index 1 die Kopfzeile der Tabelle.
const STICKY_HEADER = [1];

type ListItem = { kind: 'header' } | ({ kind: 'row' } & RankedEntry);

export default function RankingsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const listRef = useRef<FlatList<ListItem>>(null);

  // Aus einem fremden Profil geöffnet ("In der Rangliste zeigen"): dann gilt die Platzierung diesem Spieler.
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

  // Das Geschlecht des Spielers gilt für diese Ansicht, ohne den gespeicherten Filter zu ändern.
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

  // Liste und Platzierung gemeinsam: beide Zwischenspeicher leeren, dann still neu laden.
  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    await Promise.all([ranking.refresh(), placement.refresh()]);
  });

  // Wessen Zeile hervorgehoben wird und zu wem "In der Liste zeigen" springt.
  const subjectNuid = focus?.nuid ?? placement.meNuid;
  const subjectIndex = subjectNuid ? ranking.entries.findIndex((item) => item.entry.person_id === subjectNuid) : -1;

  // Der Sprung geht nur, wenn der Spieler schon geladen ist oder nach seinem Platz in der Liste stehen muss
  // (Standardfilter, unter den 300 Plätzen). Sonst führt der Link ins Leere und bleibt weg.
  const placementRank = placement.data?.found && placement.data.in_filter ? placement.data.rank : null;
  const canShowInList =
      subjectIndex >= 0 ||
      (isDefaultFilter(filter) && ranking.hasMore && placementRank !== null && placementRank <= RANKING_LIMIT);

  const scrollToRow = useCallback((index: number) => {
    // Index 0 ist die Kopfzeile der Tabelle. Die Zeile landet etwas unter ihr, nicht ganz oben.
    listRef.current?.scrollToIndex({ index: index + 1, viewPosition: 0.3, animated: true });
  }, []);

  const showInList = useCallback(async () => {
    if (!subjectNuid) return;

    setJumping(true);

    try {
      const index = await ranking.loadUntil(subjectNuid);

      // Kurz warten, bis die nachgeladenen Zeilen gerendert sind.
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

  // Die Kopfzeile steht immer als erstes Element in der Liste, auch ohne Zeilen (dann leer). So bleiben die
  // stickyHeaderIndices fest: wechseln sie beim Laden, stürzt Android mit der neuen Architektur ab (addViewAt).
  const items = useMemo<ListItem[]>(
      () => [{ kind: 'header' }, ...ranking.entries.map((item) => ({ kind: 'row' as const, ...item }))],
      [ranking.entries],
  );

  const lastIndex = items.length - 1;

  const renderItem = useCallback(
      ({ item, index }: { item: ListItem; index: number }) => {
        if (item.kind === 'header') return showTable ? <RankingTableHeader framed /> : <View />;

        return (
            <View style={{ opacity: ranking.loading ? 0.55 : 1 }}>
              <RankingListRow
                  rank={item.rank}
                  entry={item.entry}
                  first={index === 1}
                  last={index === lastIndex}
                  highlighted={Boolean(subjectNuid) && item.entry.person_id === subjectNuid}
                  onPress={item.entry.person_id ? () => openEntry(item.entry) : undefined}
              />
            </View>
        );
      },
      [lastIndex, openEntry, ranking.loading, showTable, subjectNuid],
  );

  const header = (
      <View style={styles.listHeader}>
        <ScreenHeader
            title={t('rankings.title')}
            right={
              <FilterButton
                  count={countActiveFilters(filter)}
                  accessibilityLabel={t('rankings.filter')}
                  onPress={() => setFilterOpen(true)}
              />
            }
        />

        <SegmentedTabs value={filter.gender} onChange={(gender) => applyFilter({ ...filter, gender })} options={genderOptions} />

        <ActiveFilterChips
            filter={filter}
            associations={associations}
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
            <Card style={styles.messageCard}>
              <Text style={[typography.body, { color: colors.destructive }]}>{ranking.error}</Text>
              <Button variant="secondary" icon="refresh-outline" onPress={ranking.reload}>
                {t('common.retry')}
              </Button>
            </Card>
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
          {ranking.loadingMore ? <ActivityIndicator color={colors.primary} /> : null}

          {ranking.moreError ? (
              <>
                <Text style={[typography.meta, { color: colors.destructive, textAlign: 'center' }]}>{ranking.moreError}</Text>
                <Button variant="secondary" icon="refresh-outline" onPress={ranking.retryMore}>
                  {t('common.retry')}
                </Button>
              </>
          ) : null}

          {!ranking.hasMore && ranking.entries.length >= RANKING_LIMIT ? (
              <Text style={[typography.label, { color: colors.mutedText, textAlign: 'center' }]}>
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
              // Die Zeile ist noch nicht gemessen: grob hinscrollen, dann genau.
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
