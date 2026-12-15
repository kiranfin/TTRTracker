import { openMatch } from '@/src/features/match-details/navigation';
import { Text, View } from 'react-native';
import { Chip, ChipRow } from '@/src/components/Chip';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { MatchRow } from '@/src/components/MatchRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { clubForList } from '@/src/storage/clubLogos';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { ScheduleMatch } from '@/src/types/tttracker';
import type { LeagueDetailsController } from '../hooks/useLeagueDetails';
import type { LeagueInfo } from '../types';
import { formatDateLabel } from '../utils';
import { styles } from '../styles';

/** With the league context the match report can link the teams. */
export function openLeagueMatch(match: ScheduleMatch, league?: LeagueInfo) {
    if (!match.id || match.status === 'free') return undefined;

    return () => openMatch(match, league);
}

// Open matches carry their date in the date block, played ones in the meta line.
function getMatchMeta(match: ScheduleMatch, language: ReturnType<typeof useI18n>['language']) {
    const showDate = match.status !== 'scheduled' || !match.date;

    return [showDate ? formatDateLabel(match.date, language) : undefined, match.roundName].filter(Boolean).join(' · ');
}

/** Matches of one group (a day or a state) as rows of the match list. */
export function LeagueMatchGroup({
                                     matches,
                                     league,
                                     ownClubName,
                                 }: {
    matches: ScheduleMatch[];
    league: LeagueInfo;
    ownClubName?: string;
}) {
    const { language } = useI18n();

    return (
        <ListGroup>
            {matches.map((match, index) => (
                <MatchRow
                    key={`${match.id ?? 'no-id'}-${index}`}
                    homeTeam={match.homeTeam}
                    awayTeam={match.awayTeam}
                    homeScore={match.homeScore}
                    awayScore={match.awayScore}
                    homeClub={clubForList(league.association ?? match.association, match.homeClubId)}
                    awayClub={clubForList(league.association ?? match.association, match.awayClubId)}
                    status={match.status}
                    time={match.time}
                    date={match.date}
                    meta={getMatchMeta(match, language)}
                    highlightTeam={ownClubName && match.homeTeam.includes(ownClubName) ? match.homeTeam : ownClubName && match.awayTeam.includes(ownClubName) ? match.awayTeam : undefined}
                    onPress={openLeagueMatch(match, league)}
                />
            ))}
        </ListGroup>
    );
}

/** Schedule tab: filter chips for round and period, then open and completed matches. */
export function LeagueScheduleTab({ league }: { league: LeagueDetailsController }) {
    const { colors } = useTheme();
    const { t } = useI18n();

    const {
        periodFilter,
        setPeriodFilter,
        roundFilter,
        setRoundFilter,
        resetScheduleFilters,
        filteredMatches,
        matches,
        upcoming,
        completed,
        meClub,
    } = league;

    const ownClubName = meClub?.clubName ?? meClub?.title;

    return (
        <View style={styles.stack}>
            <ChipRow>
                <Chip
                    label={t('common.all')}
                    active={periodFilter === 'all' && roundFilter === 'all'}
                    onPress={resetScheduleFilters}
                />
                <Chip
                    label={t('league.firstHalf')}
                    active={roundFilter === 'vr'}
                    onPress={() => setRoundFilter(roundFilter === 'vr' ? 'all' : 'vr')}
                />
                <Chip
                    label={t('league.secondHalf')}
                    active={roundFilter === 'rr'}
                    onPress={() => setRoundFilter(roundFilter === 'rr' ? 'all' : 'rr')}
                />
                <Chip
                    label={t('league.last30Days')}
                    active={periodFilter === 'past30'}
                    onPress={() => setPeriodFilter(periodFilter === 'past30' ? 'all' : 'past30')}
                />
                <Chip
                    label={t('league.next30Days')}
                    active={periodFilter === 'next30'}
                    onPress={() => setPeriodFilter(periodFilter === 'next30' ? 'all' : 'next30')}
                />
            </ChipRow>

            <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>
                {t('league.visibleGames', { filtered: filteredMatches.length, total: matches.length })}
            </Text>

            {filteredMatches.length === 0 ? (
                <EmptyState icon="calendar-outline" title={t('league.noGamesForFilter')} />
            ) : null}

            {upcoming.length > 0 ? (
                <View style={styles.stack}>
                    <SectionHeader title={`${t('league.openGames')} (${upcoming.length})`} />
                    <LeagueMatchGroup matches={upcoming} league={league.league} ownClubName={ownClubName} />
                </View>
            ) : null}

            {completed.length > 0 ? (
                <View style={styles.stack}>
                    <SectionHeader title={`${t('league.completedGames')} (${completed.length})`} />
                    <LeagueMatchGroup matches={completed} league={league.league} ownClubName={ownClubName} />
                </View>
            ) : null}
        </View>
    );
}
