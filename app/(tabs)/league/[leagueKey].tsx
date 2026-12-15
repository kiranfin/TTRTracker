import { ScrollView, Text, View } from 'react-native';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { Banner } from '@/src/components/Banner';
import { DataFreshness } from '@/src/components/DataFreshness';
import { Screen } from '@/src/components/Screen';
import { HeaderIconButton, ScreenHeader } from '@/src/components/ScreenHeader';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, typeStyles } from '@/src/theme/typography';
import { formatSeasonLong } from '@/src/utils/dates';
import { formatDate } from '@/src/utils/normalizers';
import { LeagueMatchGroup, LeagueScheduleTab, LeagueStandings } from '../../../src/features/league-details/components';
import { useLeagueDetails } from '../../../src/features/league-details/hooks/useLeagueDetails';
import { styles } from '../../../src/features/league-details/styles';

const TITLE_SIZE = 28;
const TITLE_LINE_HEIGHT = 32;

export default function LeagueDetailsScreen() {
    const { colors } = useTheme();
    const { t } = useI18n();
    const details = useLeagueDetails();

    const {
        league,
        refreshing,
        onRefresh,
        activeTab,
        setActiveTab,
        tableRows,
        lastMatchday,
        scheduleStatsByTeam,
        loading,
        error,
        tableFreshness,
        scheduleFreshness,
        isFavoriteLeague,
        toggleFavoriteLeague,
        meClub,
    } = details;

    return (
        <Screen>
            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
                refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                <ScreenHeader
                    variant="compact"
                    right={
                        <HeaderIconButton
                            icon={isFavoriteLeague ? 'star' : 'star-outline'}
                            color={isFavoriteLeague ? colors.warning : undefined}
                            accessibilityLabel={isFavoriteLeague ? t('league.removeFavorite') : t('league.addFavorite')}
                            onPress={() => { toggleFavoriteLeague().catch(() => undefined); }}
                        />
                    }
                />

                <View style={styles.leagueHeadText}>
                    <Text
                        accessibilityRole="header"
                        style={[displayText(TITLE_SIZE, '700'), { lineHeight: TITLE_LINE_HEIGHT, color: colors.ink }]}
                        numberOfLines={2}
                    >
                        {league.title}
                    </Text>

                    <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]} numberOfLines={1}>
                        {[
                            t('leagues.seasonLabel', { season: formatSeasonLong(league.season) }),
                            league.association ?? t('league.associationUnknown'),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                </View>

                <SegmentedTabs
                    value={activeTab}
                    onChange={setActiveTab}
                    options={[
                        { value: 'table', label: t('league.table') },
                        { value: 'matches', label: t('league.schedule') },
                    ]}
                />

                {loading ? <SkeletonList count={3} /> : null}
                {error ? <Banner tone="error" title={error} action={{ label: t('common.retry'), onPress: () => { onRefresh().catch(() => undefined); } }} /> : null}
                {!loading && !error ? <DataFreshness freshness={activeTab === 'table' ? tableFreshness : scheduleFreshness} /> : null}

                {!loading && !error && activeTab === 'table' ? (
                    <>
                        <LeagueStandings rows={tableRows} league={league} scheduleStatsByTeam={scheduleStatsByTeam} meClub={meClub} />

                        {lastMatchday.length > 0 ? (
                            <View style={styles.stack}>
                                <SectionHeader title={t('league.lastMatchday')} meta={lastMatchday[0]?.date ? formatDate(lastMatchday[0].date) : undefined} />
                                <LeagueMatchGroup matches={lastMatchday} league={league} ownClubName={meClub?.clubName ?? meClub?.title} />
                            </View>
                        ) : null}
                    </>
                ) : null}

                {!loading && !error && activeTab === 'matches' ? <LeagueScheduleTab league={details} /> : null}
            </ScrollView>
        </Screen>
    );
}
