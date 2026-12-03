import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AppRefreshControl } from '@/src/components/AppRefreshControl';
import { BottomSheet } from '@/src/components/BottomSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { Screen } from '@/src/components/Screen';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { formatSeasonLong, getCurrentSeason } from '@/src/utils/dates';
import { AssociationsSection, MyLeaguesSection, RankingsCard } from '../../src/features/leagues/components';
import { useLeagues } from '../../src/features/leagues/hooks/useLeagues';
import { useMyRanks } from '../../src/features/leagues/hooks/useMyRanks';
import { styles } from '../../src/features/leagues/styles';

// Aktuelle und vorige Saison, z. B. 26/27 und 25/26
function getSeasonOptions() {
  const current = getCurrentSeason();
  const [start] = current.split('/').map(Number);
  const previous = `${String(start - 1).padStart(2, '0')}/${String(start).padStart(2, '0')}`;

  return [current, previous];
}

export default function LeaguesScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const seasonOptions = getSeasonOptions();
  const [season, setSeason] = useState(seasonOptions[0]);
  const leagues = useLeagues(season);
  const myRanks = useMyRanks();
  const [seasonSheetOpen, setSeasonSheetOpen] = useState(false);

  // Ziehen: Ligen und eigene Plätze gemeinsam aktualisieren.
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
          <View style={styles.headerRow}>
            <Text style={[typography.titleLarge, { color: colors.text }]}>{t('leagues.pageTitle')}</Text>

            <Pressable
                accessibilityRole="button"
                onPress={() => setSeasonSheetOpen(true)}
                style={({ pressed }) => [
                  styles.seasonButton,
                  { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
                ]}
            >
              <Text style={[typography.metaStrong, styles.seasonText, { color: colors.text }]}>
                {t('leagues.seasonLabel', { season: formatSeasonLong(season) })}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.text} />
            </Pressable>
          </View>

          <RankingsCard ranks={myRanks.ranks} />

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
                    trailing={option === season ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : undefined}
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
