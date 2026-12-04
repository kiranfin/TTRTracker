import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { ListRow } from '@/src/components/ListRow';
import { StarButton } from '@/src/components/StarButton';
import { useTeamFavorite } from '@/src/features/team-details/hooks/useTeamFavorite';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric, typography } from '@/src/theme/typography';
import { getCurrentSeason } from '@/src/utils/dates';
import type { ClubTeam } from '@/src/types/tttracker';
import { styles } from '../styles';

// Mannschaft mit Liga. Der Tabellenplatz erscheint nur, wenn ihn die Teamliste schon mitliefert.
export function ClubTeamRow({
  team,
  organization,
  clubNumber,
  logoUrl,
}: {
  team: ClubTeam;
  organization?: string;
  clubNumber?: string;
  logoUrl?: string;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const season = team.season || getCurrentSeason();
  const routeParams = {
    teamId: team.id ?? '',
    teamName: team.teamName,
    leagueTitle: team.leagueName ?? '',
    association: team.association ?? '',
    groupId: team.groupId ?? '',
    season,
    leagueSlug: team.leagueSlug ?? 'x',
    clubOrganization: organization ?? '',
    clubNumber: clubNumber ?? '',
    clubLogoUrl: logoUrl ?? '',
  };
  // Der Stern speichert genau die Parameter, mit denen die Zeile die Mannschaft öffnet.
  const { isFavorite, toggle, canFavorite } = useTeamFavorite(routeParams, { haptic: false });

  return (
      <ListRow
          title={team.teamName}
          subtitle={team.leagueName || undefined}
          trailing={
            <View style={styles.teamTrailing}>
              {team.tableRank ? (
                  <View style={styles.rankBlock}>
                    <Text style={[numeric.row, { color: colors.text }]}>{team.tableRank}.</Text>
                    {team.pointsWon && team.pointsLost ? (
                        <Text style={[typography.label, { color: colors.mutedText }]}>
                          {t('club.pointsValue', { won: team.pointsWon, lost: team.pointsLost })}
                        </Text>
                    ) : null}
                  </View>
              ) : null}

              {canFavorite ? (
                  <StarButton
                      active={isFavorite}
                      accessibilityLabel={isFavorite ? t('team.removeFavorite') : t('team.addFavorite')}
                      onPress={() => {
                        toggle().catch(() => undefined);
                      }}
                  />
              ) : null}
            </View>
          }
          onPress={
            team.id
                ? () =>
                    router.push({
                      pathname: '/team/[teamId]',
                      params: { ...routeParams, teamId: team.id! },
                    })
                : undefined
          }
      />
  );
}
