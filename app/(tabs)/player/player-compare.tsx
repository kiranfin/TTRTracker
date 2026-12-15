import { ScrollView } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { EmptyState } from '@/src/components/EmptyState';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { router } from 'expo-router';
import { HeaderIconButton, ScreenHeader } from '@/src/components/ScreenHeader';
import { MyttConnectNotice } from '@/src/features/mytt';
import { useI18n } from '@/src/i18n/I18nProvider';
import {
  HeadToHeadSection,
  MetricsTable,
  PlayersCard,
  RecentEventsSection,
  WinChanceCard,
} from '../../../src/features/player-compare/components';
import { usePlayerCompare } from '../../../src/features/player-compare/hooks/usePlayerCompare';
import { styles } from '../../../src/features/player-compare/styles';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { devOr } from '@/src/utils/errorText';

export default function PlayerCompareScreen() {
  const { t } = useI18n();

  const {
    leftNuid,
    rightNuid,
    comparison,
    leftStats,
    rightStats,
    loading,
    error,
    unavailableReason,
    pickerSide,
    setPickerSide,
    selectPlayer,
    swapSides,
    openPlayer,
  } = usePlayerCompare();

  return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ScreenHeader
              title={t('compare.title')}
              right={
                <>
                  {leftNuid || rightNuid ? (
                      <HeaderIconButton icon="swap-horizontal" accessibilityLabel={t('compare.swapSides')} onPress={swapSides} />
                  ) : null}
                  <HeaderIconButton
                    icon="calculator-outline"
                    accessibilityLabel={t('calculator.title')}
                    onPress={() =>
                        router.push({
                          pathname: '/player/ttr-calculator',
                          params: {
                            own: String(comparison?.left.ratings?.currentTtr ?? ''),
                            opponent: String(comparison?.right.ratings?.currentTtr ?? ''),
                          },
                        })
                    }
                />
                </>
              }
          />

          <PlayersCard
              left={comparison?.left}
              right={comparison?.right}
              onChangeLeft={() => setPickerSide('left')}
              onChangeRight={() => setPickerSide('right')}
              onOpenLeft={comparison ? () => openPlayer(comparison.left) : undefined}
              onOpenRight={comparison ? () => openPlayer(comparison.right) : undefined}
          />

          {loading ? <SkeletonList count={3} /> : null}
          {unavailableReason ? (
              <MyttConnectNotice
                  reason={unavailableReason}
                  message={unavailableReason === 'expired' ? t('compare.myttExpired') : t('compare.myttRequired')}
              />
          ) : null}
          {error ? <Banner tone="error" title={error} /> : null}

          {!loading && !error && comparison ? (
              <>
                <WinChanceCard comparison={comparison} />
                <HeadToHeadSection comparison={comparison} />
                <MetricsTable comparison={comparison} leftStats={leftStats} rightStats={rightStats} />
                <RecentEventsSection comparison={comparison} />
              </>
          ) : null}

          {!loading && !error && !unavailableReason && !comparison && (!leftNuid || !rightNuid) ? (
              <EmptyState icon="swap-horizontal-outline" title={devOr(t, 'compare.missingNuids', 'errors.notAvailable')} />
          ) : null}
        </ScrollView>

        <PlayerPickerSheet
            visible={pickerSide !== null}
            title={t('compare.changePlayer')}
            onClose={() => setPickerSide(null)}
            onSelect={(selection) => {
              if (pickerSide) selectPlayer(pickerSide, selection.nuid);
            }}
        />
      </Screen>
  );
}
