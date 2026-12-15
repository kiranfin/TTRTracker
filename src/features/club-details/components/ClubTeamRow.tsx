import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { ListRow } from '@/src/components/ListRow';
import { StarButton } from '@/src/components/StarButton';
import { useTeamFavorite } from '@/src/features/team-details/hooks/useTeamFavorite';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { getCurrentSeason } from '@/src/utils/dates';
import type { ClubTeam } from '@/src/types/tttracker';
import { styles } from '../styles';

/** Team with its league. The table place shows only when the team list already delivers it. */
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
  // The star stores exactly the params with which the row opens the team.
  const { isFavorite, toggle, canFavorite } = useTeamFavorite(routeParams, { haptic: false });

  return (
      <ListRow
          leading={<Avatar icon="team" tone="neutral" />}
          title={team.teamName}
          subtitle={team.leagueName || undefined}
          trailing={
            <View style={styles.teamTrailing}>
              {team.tableRank ? (
                  <View style={styles.rankBlock}>
                    <Text style={[typeStyles.numRow, { color: colors.ink }]}>{team.tableRank}.</Text>
                    {team.pointsWon && team.pointsLost ? (
                        <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>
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
