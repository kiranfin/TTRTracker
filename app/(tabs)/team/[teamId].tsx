import { useMemo } from 'react';
import { ScrollView } from 'react-native';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { Banner } from '@/src/components/Banner';
import { Chip, ChipRow } from '@/src/components/Chip';
import { DataFreshness } from '@/src/components/DataFreshness';
import { Screen } from '@/src/components/Screen';
import { HeaderIconButton, ScreenHeader } from '@/src/components/ScreenHeader';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { StatStrip } from '@/src/components/StatStrip';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { openTeamClub, openTeamLeague, shareTeam } from '../../../src/features/team-details/actions';
import { BalancesTab, InfosTab, LineupTab, ScheduleTab, TeamHeader } from '../../../src/features/team-details/components';
import { useTeamDetails } from '../../../src/features/team-details/hooks/useTeamDetails';
import { styles } from '../../../src/features/team-details/styles';

export default function TeamDetailsScreen() {
    const { colors } = useTheme();
    const { t } = useI18n();
    const details = useTeamDetails();

    const {
        team,
        favorite,
        activeTab,
        setActiveTab,
        roundFilter,
        setRoundFilter,
        lineup,
        loading,
        roundLoading,
        error,
        warning,
        currentBalances,
    } = details;

    const tabOptions = useMemo(
        () => [
            { value: 'infos' as const, label: t('team.infosTab') },
            { value: 'lineup' as const, label: t('team.lineupTab') },
            { value: 'schedule' as const, label: t('team.scheduleTab') },
            { value: 'balances' as const, label: t('team.balancesTab') },
        ],
        [t],
    );

    const roundOptions = useMemo(
        () => [
            { value: 'gesamt' as const, label: t('team.totalRound') },
            { value: 'vr' as const, label: t('team.firstHalf') },
            { value: 'rr' as const, label: t('team.secondHalf') },
        ],
        [t],
    );

    const canOpenLeague = Boolean(team.association && team.groupId);
    const ready = !loading && !error;

    return (
        <Screen>
            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
                refreshControl={<AppRefreshControl refreshing={details.refreshing} onRefresh={details.onRefresh} />}
            >
                <ScreenHeader
                    variant="compact"
                    right={
                        <>
                            <HeaderIconButton icon="share-outline" accessibilityLabel={t('share.action')} onPress={() => shareTeam(team, t)} />
                            {favorite.canFavorite ? (
                                <HeaderIconButton
                                    icon={favorite.isFavorite ? 'star' : 'star-outline'}
                                    color={favorite.isFavorite ? colors.warning : undefined}
                                    accessibilityLabel={favorite.isFavorite ? t('team.removeFavorite') : t('team.addFavorite')}
                                    onPress={() => { favorite.toggle().catch(() => undefined); }}
                                />
                            ) : null}
                        </>
                    }
                />

                <TeamHeader
                    team={team}
                    clubOrganization={details.clubOrganization}
                    clubNumber={details.clubNumber}
                    clubLogoUrl={details.clubLogoUrl}
                    onOpenLeague={canOpenLeague ? () => openTeamLeague(team, t) : undefined}
                    onOpenClub={details.canOpenClub ? () => openTeamClub(details.clubOrganization, details.clubNumber, team.teamName) : undefined}
                />

                <StatStrip
                    items={[
                        { label: t('team.players'), value: String(lineup.length) },
                        { label: t('team.games'), value: String(details.scheduleSummary.played) },
                        { label: t('team.open'), value: String(details.scheduleSummary.open) },
                        { label: t('team.record'), value: `${details.balanceSummary.pointsWon}:${details.balanceSummary.pointsLost}` },
                    ]}
                />

                <SegmentedTabs value={activeTab} onChange={setActiveTab} options={tabOptions} />

                {activeTab === 'schedule' || activeTab === 'balances' ? (
                    <ChipRow>
                        {roundOptions.map((option) => (
                            <Chip
                                key={option.value}
                                label={option.label}
                                active={roundFilter === option.value}
                                onPress={() => setRoundFilter(option.value)}
                            />
                        ))}
                    </ChipRow>
                ) : null}

                {loading || (roundLoading && activeTab === 'balances' && currentBalances.length === 0) ? <SkeletonList count={3} /> : null}

                {error ? (
                    <Banner tone="error" title={error} action={{ label: t('common.retry'), onPress: () => { details.onRefresh().catch(() => undefined); } }} />
                ) : null}

                {warning && !error ? <Banner tone="warning" title={warning} /> : null}

                {ready ? <DataFreshness freshness={details.freshness} /> : null}

                {ready && activeTab === 'infos' ? <InfosTab team={team} info={details.teamInfo} summary={details.scheduleSummary} /> : null}

                {ready && activeTab === 'lineup' ? <LineupTab players={lineup} /> : null}

                {ready && activeTab === 'schedule' ? (
                    <ScheduleTab matches={details.filteredSchedule} team={team} summary={details.filteredScheduleSummary} />
                ) : null}

                {ready && activeTab === 'balances' ? (
                    <BalancesTab balances={currentBalances} summary={details.currentBalanceSummary} roundFilter={roundFilter} />
                ) : null}
            </ScrollView>
        </Screen>
    );
}
