import { Pressable, Text, View } from 'react-native';
import { Button } from '@/src/components/Button';
import { Chip } from '@/src/components/Chip';
import { EmptyState } from '@/src/components/EmptyState';
import { IconButton } from '@/src/components/IconButton';
import { ListGroup } from '@/src/components/ListGroup';
import { SearchInput } from '@/src/components/SearchInput';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import type { PlayerDetailsController } from '../hooks/usePlayerDetails';
import { styles } from '../styles';
import { HistoryEventRow } from './HistoryEventRow';
import { LeagueFilterSheet } from './LeagueFilterSheet';

const RESET_HIT_SLOP = 8;

/** History grouped by month, league filter in a bottom sheet and a search behind the magnifier icon. */
export function HistorySection({ details }: { details: PlayerDetailsController }) {
    const { colors } = useTheme();
    const { t, language } = useI18n();

    const {
        leagueOptions,
        selectedLeague,
        setSelectedLeague,
        historySearchQuery,
        setHistorySearchQuery,
        searchOpen,
        setSearchOpen,
        leagueSheetOpen,
        setLeagueSheetOpen,
        totalEventCount,
        filteredEventCount,
        monthGroups,
        hasMoreEvents,
        expandedEventId,
        toggleExpanded,
        loadMoreEvents,
        clearHistoryFilters,
    } = details;

    const filtersActive = selectedLeague !== null || historySearchQuery.trim().length > 0;
    const locale = language === 'de' ? 'de-DE' : 'en-GB';

    return (
        <View style={styles.historySection}>
            <View style={styles.historyHeader}>
                <View style={styles.historyHeaderText}>
                    <SectionHeader title={t('player.allEntries')} />
                </View>

                {filtersActive ? (
                    <Pressable onPress={clearHistoryFilters} hitSlop={RESET_HIT_SLOP} style={styles.historyReset}>
                        <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]}>{t('common.reset')}</Text>
                    </Pressable>
                ) : null}

                <IconButton
                    icon="search-outline"
                    active={searchOpen}
                    accessibilityLabel={t('player.searchHistory')}
                    onPress={() => setSearchOpen(!searchOpen)}
                />
            </View>

            {searchOpen ? (
                <SearchInput
                    value={historySearchQuery}
                    onChangeText={setHistorySearchQuery}
                    placeholder={t('player.searchPlaceholder')}
                    autoFocus
                />
            ) : null}

            {leagueOptions.length > 1 ? (
                <View style={styles.leagueFilterRow}>
                    <Chip
                        label={selectedLeague ?? t('player.allLeagues')}
                        active={selectedLeague !== null}
                        onPress={() => setLeagueSheetOpen(true)}
                    />
                </View>
            ) : null}

            <LeagueFilterSheet
                visible={leagueSheetOpen}
                onClose={() => setLeagueSheetOpen(false)}
                options={leagueOptions}
                totalCount={totalEventCount}
                selected={selectedLeague}
                onSelect={setSelectedLeague}
            />

            {totalEventCount === 0 ? (
                <EmptyState icon="time-outline" title={t('player.noHistory')} />
            ) : filteredEventCount === 0 ? (
                <EmptyState icon="search-outline" title={t('player.noSearchResults')} />
            ) : (
                <>
                    {monthGroups.map((group) => (
                        <View key={group.key} style={styles.monthGroup}>
                            <SectionHeader
                                variant="label"
                                title={
                                    group.month
                                        ? group.month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
                                        : t('common.dateUnknown')
                                }
                            />

                            <ListGroup>
                                {group.events.map((event) => (
                                    <HistoryEventRow
                                        key={event.id}
                                        event={event}
                                        expanded={expandedEventId === event.id}
                                        onPress={() => toggleExpanded(event.id)}
                                    />
                                ))}
                            </ListGroup>
                        </View>
                    ))}

                    {hasMoreEvents ? (
                        <Button variant="outline" onPress={loadMoreEvents}>
                            {t('player.moreEvents')}
                        </Button>
                    ) : null}
                </>
            )}
        </View>
    );
}
