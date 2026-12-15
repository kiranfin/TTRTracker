import { router } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { StarButton } from '@/src/components/StarButton';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { HeaderIconButton, ScreenHeader } from '@/src/components/ScreenHeader';
import { StatGrid } from '@/src/components/StatStrip';
import { MyttConnectNotice } from '@/src/features/mytt';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { parseDateValue } from '@/src/utils/dates';
import { HistorySection, PlayerHeader, PlayerTtrCard, TtrChartCard } from '../../../src/features/player-details/components';
import { usePlayerDetails } from '../../../src/features/player-details/hooks/usePlayerDetails';
import { styles } from '../../../src/features/player-details/styles';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { DataFreshness } from '@/src/components/DataFreshness';
import {
    formatSignedAverage,
    formatSignedNumber,
    isFiniteNumber,
} from '../../../src/features/player-details/utils';

export default function PlayerDetailsScreen() {
    const { colors } = useTheme();
    const { t, language } = useI18n();
    const details = usePlayerDetails();

    const {
        nuid,
        sharePlayer,
        refreshing,
        onRefresh,
        displayName,
        clubName,
        history,
        historyIsEstimated,
        estimatePending,
        loading,
        error,
        currentTtr,
        ttrSource,
        ranks,
        freshness,
        sharedBy,
        unavailableReason,
        qTtr,
        maxTtr,
        monthlyDelta,
        stats,
        hasMePlayer,
        isMeProfile,
        canClaimProfile,
        mePlayerLoading,
        isFavoritePlayer,
        effectiveClubKey,
        clubOrganization,
        clubNumber,
        comparePickerOpen,
        setComparePickerOpen,
        chartRange,
        setChartRange,
        chartEvents,
        toggleMeProfile,
        toggleFavoritePlayer,
        openCompare,
        compareWith,
        openClubDetails,
    } = details;

    const positive = (value?: number) => (isFiniteNumber(value) && value > 0 ? colors.positive : undefined);
    const negative = (value?: number) => (isFiniteNumber(value) && value < 0 ? colors.negative : undefined);

    const peakDate = parseDateValue(history?.maxTtrDate);
    const peakHelper = peakDate
        ? peakDate.toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { month: 'short', year: 'numeric' }).replace('.', '')
        : undefined;
    const lost = stats.ratedMatchCount - stats.matchesWon;
    const showHistory = !loading && !error && (!unavailableReason || historyIsEstimated);
    const figures = showHistory
        ? {
            qTtr: isFiniteNumber(qTtr) ? qTtr : undefined,
            maxTtr: isFiniteNumber(maxTtr) ? maxTtr : undefined,
            maxDateLabel: peakHelper,
            wins: stats.matchesWon,
            losses: lost,
            winRate: isFiniteNumber(stats.winRate) ? stats.winRate : undefined,
        }
        : null;

    return (
        <Screen>
            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
                refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                <ScreenHeader
                    right={
                        <>
                            <HeaderIconButton icon="share-outline" accessibilityLabel={t('share.action')} onPress={sharePlayer} />
                            <HeaderIconButton
                                icon="swap-horizontal"
                                accessibilityLabel={hasMePlayer && !isMeProfile ? t('player.compareWithMe') : t('player.compareAction')}
                                onPress={openCompare}
                            />
                            <StarButton
                                active={isFavoritePlayer}
                                accessibilityLabel={isFavoritePlayer ? t('favorites.removeFavorite') : t('player.addFavorite')}
                                onPress={() => { toggleFavoritePlayer().catch(() => undefined); }}
                            />
                        </>
                    }
                />

                <PlayerHeader
                    name={displayName}
                    clubName={clubName}
                    clubOrganization={clubOrganization}
                    clubNumber={clubNumber}
                    ranks={ranks}
                    onShowInRanking={() =>
                        router.push({
                            pathname: '/rankings',
                            // The own profile needs no player, the ranking knows it.
                            params: isMeProfile || !nuid
                                ? {}
                                : {
                                    nuid,
                                    name: displayName,
                                    organization: clubOrganization ?? '',
                                    clubNumber: clubNumber ?? '',
                                    clubName: clubName ?? '',
                                    gender: ranks?.gender ?? '',
                                },
                        })
                    }
                    loading={loading}
                    claimLoading={mePlayerLoading}
                    onOpenClub={effectiveClubKey ? openClubDetails : undefined}
                    onClaimProfile={canClaimProfile ? () => { toggleMeProfile().catch(() => undefined); } : undefined}
                />

                <PlayerTtrCard
                    ttr={currentTtr}
                    ttrDate={history?.ttrDate}
                    ttrSource={ttrSource}
                    monthlyDelta={monthlyDelta}
                    figures={figures}
                    loading={loading}
                    isMeProfile={isMeProfile}
                />
                {!loading ? <DataFreshness freshness={freshness} /> : null}

                {!loading && sharedBy ? (
                    <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>
                        {sharedBy.username ? t('player.sharedBy', { name: sharedBy.username }) : t('player.sharedByUnknown')}
                    </Text>
                ) : null}

                {loading ? <SkeletonList count={2} /> : null}
                {error ? <Banner tone="error" title={error} action={{ label: t('common.retry'), onPress: () => { onRefresh().catch(() => undefined); } }} /> : null}

                {!loading && unavailableReason ? (
                    <MyttConnectNotice
                        reason={unavailableReason}
                        message={unavailableReason === 'expired' ? t('player.officialExpired') : t('player.officialUnavailable')}
                    />
                ) : null}

                {showHistory ? (
                    <>
                        {historyIsEstimated ? (
                            <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{estimatePending ? `${t('player.estimatedHistory')} ${t('player.estimatedHistoryPending')}` : t('player.estimatedHistory')}</Text>
                        ) : null}

                        <TtrChartCard range={chartRange} onRangeChange={setChartRange} events={chartEvents} />

                        <StatGrid
                            items={[
                                {
                                    label: t('player.averagePerEntry'),
                                    value: formatSignedAverage(stats.averageDelta),
                                    color: positive(stats.averageDelta) ?? negative(stats.averageDelta),
                                },
                                { label: t('player.gamesPlayed'), value: String(stats.matchCount) },
                                {
                                    label: t('player.bestJump'),
                                    value: formatSignedNumber(stats.bestGain),
                                    color: positive(stats.bestGain),
                                },
                                {
                                    label: t('player.biggestLoss'),
                                    value: formatSignedNumber(stats.worstLoss),
                                    color: negative(stats.worstLoss),
                                },
                            ]}
                        />

                        <HistorySection details={details} />
                    </>
                ) : null}
            </ScrollView>

            <PlayerPickerSheet
                visible={comparePickerOpen}
                title={t('player.compareAction')}
                onClose={() => setComparePickerOpen(false)}
                onSelect={(selection) => compareWith(selection.nuid, selection.name)}
            />
        </Screen>
    );
}
