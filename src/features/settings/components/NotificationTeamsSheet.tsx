import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { ttApi } from '@/src/api/tttracker';
import { BottomSheet } from '@/src/components/BottomSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { ClubTeam } from '@/src/types/tttracker';
import { normalizeTeams } from '@/src/utils/normalizers';
import type { SettingsController } from '../hooks/useSettings';
import { styles } from '../styles';
import { MessageText } from './MessageText';

type SheetProps = {
  settings: SettingsController;
  visible: boolean;
  onClose: () => void;
};

// Mehrfachauswahl der Mannschaften des eigenen Vereins und der Favoriten Mannschaften, für die Spielerinnerung,
// Verlegungen und Endergebnisse gelten. Der Abgleich mit dem Spielplan läuft über die teamId.
export function NotificationTeamsSheet({ settings, visible, onClose }: SheetProps) {
  const { colors } = useTheme();
  const {
    t,
    savedMeClub,
    notificationSettings,
    handleToggleNotificationTeam,
    favoriteTeams,
    handleToggleNotificationFavoriteTeam,
  } = settings;
  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const organization = savedMeClub?.organization;
  const clubNumber = savedMeClub?.clubNumber;

  useEffect(() => {
    if (!visible || !organization || !clubNumber) return;

    let active = true;

    setLoading(true);
    setFailed(false);

    ttApi
        .getClubTeams(organization, clubNumber)
        .then((response) => {
          if (!active) return;

          const seen = new Set<string>();

          setTeams(
              normalizeTeams(response).filter((team) => {
                if (!team.teamId || seen.has(team.teamId)) return false;

                seen.add(team.teamId);
                return true;
              }),
          );
        })
        .catch(() => {
          if (!active) return;

          setTeams([]);
          setFailed(true);
        })
        .finally(() => {
          if (active) setLoading(false);
        });

    return () => {
      active = false;
    };
  }, [visible, organization, clubNumber]);

  return (
      <BottomSheet visible={visible} title={t('settings.notifTeamsSheetTitle')} onClose={onClose}>
        <View style={styles.sheetBody}>
          <Text style={[typography.meta, { color: colors.mutedText }]}>{t('settings.notifTeamsHint')}</Text>

          {organization && clubNumber ? (
              <>
                <Text style={[typography.metaStrong, { color: colors.text }]}>{t('settings.notifTeamsClubSection')}</Text>

                {loading ? (
                    <SkeletonList count={3} />
                ) : failed ? (
                    <MessageText message={t('settings.notifTeamsError')} tone="negative" />
                ) : teams.length === 0 ? (
                    <Text style={[typography.meta, { color: colors.mutedText }]}>{t('settings.notifTeamsEmpty')}</Text>
                ) : (
                    <ListGroup>
                      {teams.map((team) => {
                        const selected = notificationSettings.teamIds.includes(team.teamId as string);

                        return (
                            <ListRow
                                key={team.teamId}
                                title={team.teamName}
                                subtitle={team.leagueName}
                                chevron={false}
                                trailing={selected ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : undefined}
                                onPress={() => {
                                  handleToggleNotificationTeam(team.teamId as string).catch(() => undefined);
                                }}
                            />
                        );
                      })}
                    </ListGroup>
                )}
              </>
          ) : null}

          <Text style={[typography.metaStrong, { color: colors.text }]}>{t('settings.notifTeamsFavoritesSection')}</Text>

          {favoriteTeams.length === 0 ? (
              <Text style={[typography.meta, { color: colors.mutedText }]}>{t('settings.notifTeamsFavoritesEmpty')}</Text>
          ) : (
              <ListGroup>
                {favoriteTeams.map((item) => {
                  const teamId = item.params?.teamId || item.id;
                  const selected = notificationSettings.favoriteTeamIds.includes(teamId);

                  return (
                      <ListRow
                          key={teamId}
                          title={item.title}
                          subtitle={item.subtitle}
                          chevron={false}
                          trailing={selected ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : undefined}
                          onPress={() => {
                            handleToggleNotificationFavoriteTeam(teamId).catch(() => undefined);
                          }}
                      />
                  );
                })}
              </ListGroup>
          )}
        </View>
      </BottomSheet>
  );
}
