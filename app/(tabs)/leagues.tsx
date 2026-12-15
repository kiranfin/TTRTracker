import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Chip } from '@/src/components/Chip';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { formatSeasonLong, getCurrentSeason } from '@/src/utils/dates';
import { AssociationsSection, MyLeaguesSection, RankingsCard } from '../../src/features/leagues/components';
import { useLeagues } from '../../src/features/leagues/hooks/useLeagues';
import { useMyRanks } from '../../src/features/leagues/hooks/useMyRanks';
import { styles } from '../../src/features/leagues/styles';

// Current and previous season, e.g. 26/27 and 25/26
function getSeasonOptions() {
  const current = getCurrentSeason();
  const [start] = current.split('/').map(Number);
  const previous = `${String(start - 1).padStart(2, '0')}/${String(start).padStart(2, '0')}`;

  return [current, previous];
}

const CHECK_SIZE = 20;

export default function LeaguesScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const seasonOptions = getSeasonOptions();
  const [season, setSeason] = useState(seasonOptions[0]);
  const leagues = useLeagues(season);
  const myRanks = useMyRanks();
  const [seasonSheetOpen, setSeasonSheetOpen] = useState(false);

  // Pull to refresh: leagues and own places together.
  const { refreshing, onRefresh } = usePullToRefresh(async () => {
    await Promise.all([leagues.onRefresh(), myRanks.refresh()]);
  });

  return (
      <Screen>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <ScreenHeader
              hideBack
              title={t('leagues.pageTitle')}
              right={<Chip label={t('leagues.seasonLabel', { season: formatSeasonLong(season) })} onPress={() => setSeasonSheetOpen(true)} />}
          />

          <RankingsCard ranks={myRanks.ranks} hasMe={myRanks.hasMe} />

          <MyLeaguesSection leagues={leagues.myLeagues} getStanding={leagues.getStanding} onOpen={leagues.openMyLeague} />

          <AssociationsSection
              associations={leagues.associations}
              ownOrganization={leagues.ownOrganization}
              loading={leagues.loading}
              error={leagues.error}
              onRetry={leagues.loadAssociations}
              onOpen={(association) => leagues.openAssociation(association, season)}
          />
        </ScrollView>

        <BottomSheet visible={seasonSheetOpen} title={t('leagues.season')} onClose={() => setSeasonSheetOpen(false)}>
          <ListGroup>
            {seasonOptions.map((option) => (
                <ListRow
                    key={option}
                    title={t('leagues.seasonLabel', { season: formatSeasonLong(option) })}
                    chevron={false}
                    trailing={option === season ? <Ionicons name="checkmark" size={CHECK_SIZE} color={colors.accentInk} /> : undefined}
                    onPress={() => {
                      setSeason(option);
                      setSeasonSheetOpen(false);
                    }}
                />
            ))}
          </ListGroup>
        </BottomSheet>
      </Screen>
  );
}
