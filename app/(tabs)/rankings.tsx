import { useCallback, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { DataFreshness } from '@/src/components/DataFreshness';
import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';
import { HeaderIconButton, ScreenHeader } from '@/src/components/ScreenHeader';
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
  JumpToMeButton,
  PlacementSection,
  RankingFilterSheet,
  RankingPager,
  RankingTable,
} from '../../src/features/rankings/components';
import { useAndroPlacement } from '../../src/features/rankings/hooks/useAndroPlacement';
import { useAndroRanking } from '../../src/features/rankings/hooks/useAndroRanking';
import { useRankingFilter } from '../../src/features/rankings/hooks/useRankingFilter';
import { styles } from '../../src/features/rankings/styles';
import type { RankingFilter } from '../../src/features/rankings/types';
import { hasNarrowingFilter } from '../../src/features/rankings/utils';

export default function RankingsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const scrollRef = useRef<ScrollView>(null);
  const placementY = useRef(0);

  const { filter, setFilter, ready, associations, ownAssociation } = useRankingFilter();
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);

  const ranking = useAndroRanking(filter, page, ready);
  const placement = useAndroPlacement(filter.gender);

  const data = ranking.data;
  const pages = data?.pages ?? 1;

  // Ein neuer Filter beginnt wieder auf Seite 1.
  const applyFilter = useCallback(
      (next: RankingFilter) => {
        setPage(1);
        setFilter(next);
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      },
      [setFilter],
  );

  const changePage = useCallback((next: number) => {
    setPage(next);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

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

  const genderOptions: { value: AndroGender; label: string }[] = [
    { value: 'all', label: t('rankings.genderAll') },
    { value: 'male', label: t('rankings.genderMale') },
    { value: 'female', label: t('rankings.genderFemale') },
  ];

  const showTable = Boolean(data) && data!.entries.length > 0;

  return (
      <Screen>
        <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <ScreenHeader
              title={t('rankings.title')}
              right={
                <HeaderIconButton
                    icon="options-outline"
                    accessibilityLabel={t('rankings.filter')}
                    onPress={() => setFilterOpen(true)}
                />
              }
          />

          <SegmentedTabs value={filter.gender} onChange={(gender) => applyFilter({ ...filter, gender })} options={genderOptions} />

          <ActiveFilterChips filter={filter} associations={associations} onPress={() => setFilterOpen(true)} />

          {placement.hasMe ? (
              <View style={styles.toolRow}>
                <JumpToMeButton onPress={() => scrollRef.current?.scrollTo({ y: Math.max(0, placementY.current - 8), animated: true })} />
              </View>
          ) : null}

          {ranking.loading && !data ? <SkeletonList count={8} avatar={false} /> : null}

          {ranking.error && !data ? (
              <Card style={styles.messageCard}>
                <Text style={[typography.body, { color: colors.destructive }]}>{ranking.error}</Text>
                <Button variant="secondary" icon="refresh-outline" onPress={ranking.reload}>
                  {t('common.retry')}
                </Button>
              </Card>
          ) : null}

          {!ranking.loading && !ranking.error && data && !showTable ? (
              <EmptyState icon="podium-outline" title={t('rankings.empty')} subtitle={t('rankings.emptySubtitle')} />
          ) : null}

          {showTable && data ? (
              <View style={styles.section}>
                <RankingTable
                    entries={data.entries}
                    page={data.page}
                    pageSize={data.pageSize}
                    ownNuid={placement.meNuid}
                    dimmed={ranking.loading}
                    onPressEntry={openEntry}
                />

                <RankingPager page={page} pages={pages} disabled={ranking.loading} onChange={changePage} />

                <Text style={[typography.label, { color: colors.mutedText, textAlign: 'center' }]}>
                  {t('rankings.limitNote', { count: 300 })}
                </Text>

                <DataFreshness freshness={ranking.freshness} />
              </View>
          ) : null}

          <View onLayout={(event) => { placementY.current = event.nativeEvent.layout.y; }}>
            <PlacementSection
                data={placement.data}
                hasMe={placement.hasMe}
                loading={placement.loading}
                error={placement.error}
                freshness={placement.freshness}
                narrowed={hasNarrowingFilter(filter)}
                onRetry={placement.reload}
                onPressEntry={openEntry}
            />
          </View>
        </ScrollView>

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
