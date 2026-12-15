import { useState } from 'react';
import { Text, View } from 'react-native';
import { openMatch } from '@/src/features/match-details/navigation';
import { Banner } from '@/src/components/Banner';
import { Chip, ChipRow } from '@/src/components/Chip';
import { DataFreshness } from '@/src/components/DataFreshness';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { MatchRow } from '@/src/components/MatchRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { clubForList } from '@/src/storage/clubLogos';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { ClubDetailsController } from '../hooks/useClubDetails';
import { styles } from '../styles';
import { SchedulePeriodSheet } from './SchedulePeriodSheet';
import { SkeletonList } from '@/src/components/SkeletonRow';

/** Schedule tab: period chips, then the matches grouped by day. */
export function ClubScheduleTab({ club }: { club: ClubDetailsController }) {
    const { colors } = useTheme();
    const { t } = useI18n();
    const [periodOpen, setPeriodOpen] = useState(false);

    const {
        scheduleFilter,
        selectScheduleFilter,
        scheduleGroups,
        scheduleLoading,
        scheduleError,
        scheduleFreshness,
        scheduleSeason,
        dateStartDraft,
        dateEndDraft,
        setDateStartDraft,
        setDateEndDraft,
        applyCustomPeriod,
        resetSchedulePeriod,
        organization,
        clubNumber,
    } = club;
    const ownClub = { organization, clubNumber };

    return (
        <View style={styles.stack}>
            <ChipRow>
                <Chip label={t('common.all')} active={scheduleFilter === 'all'} onPress={() => selectScheduleFilter('all')} />
                <Chip label={t('club.upcoming')} active={scheduleFilter === 'upcoming'} onPress={() => selectScheduleFilter('upcoming')} />
                <Chip label={t('club.past')} active={scheduleFilter === 'past'} onPress={() => selectScheduleFilter('past')} />
                <Chip label={t('club.period')} active={scheduleFilter === 'custom'} onPress={() => setPeriodOpen(true)} />
            </ChipRow>

            {scheduleError ? <Banner tone="error" title={scheduleError} /> : null}
            {!scheduleLoading && !scheduleError ? <DataFreshness freshness={scheduleFreshness} /> : null}
            {scheduleLoading ? <SkeletonList count={3} /> : null}

            {!scheduleLoading && !scheduleError && scheduleGroups.length === 0 ? (
                <EmptyState icon="calendar-outline" title={t('club.noMatches')} />
            ) : null}

            {scheduleGroups.map((group) => (
                <View key={group.dateKey} style={styles.dayGroup}>
                    <Text style={[typeStyles.overline, styles.dayLabel, { color: colors.inkMuted }]}>
                        {(group.dateKey === '9999-99-99' ? t('common.dateUnknown') : group.dateLabel)}
                    </Text>

                    <ListGroup>
                        {group.matches.map((match, index) => (
                            <MatchRow
                                key={`${group.dateKey}-${match.id ?? 'no-id'}-${index}`}
                                homeTeam={match.homeTeam}
                                awayTeam={match.awayTeam}
                                homeScore={match.homeScore}
                                awayScore={match.awayScore}
                                homeClub={clubForList(match.association, match.homeClubId, ownClub)}
                                awayClub={clubForList(match.association, match.awayClubId, ownClub)}
                                status={match.status}
                                time={match.time}
                                date={match.date}
                                meta={match.leagueName || undefined}
                                highlightTeam={match.clubTeamName}
                                onPress={
                                    match.id && match.status !== 'free'
                                        ? () => openMatch(match)
                                        : undefined
                                }
                            />
                        ))}
                    </ListGroup>
                </View>
            ))}

            <SchedulePeriodSheet
                visible={periodOpen}
                season={scheduleSeason}
                dateStart={dateStartDraft}
                dateEnd={dateEndDraft}
                loading={scheduleLoading}
                onChangeDateStart={setDateStartDraft}
                onChangeDateEnd={setDateEndDraft}
                onApply={applyCustomPeriod}
                onReset={resetSchedulePeriod}
                onClose={() => setPeriodOpen(false)}
            />
        </View>
    );
}
