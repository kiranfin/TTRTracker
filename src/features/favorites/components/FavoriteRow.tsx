import { Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { ClubLogo } from '@/src/components/ClubLogo';
import { IconButton } from '@/src/components/IconButton';
import { ListRow } from '@/src/components/ListRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { FavoriteItem } from '@/src/storage/favorites';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';

type FavoriteRowProps = {
  item: FavoriteItem;
  editing: boolean;
  onPress: () => void;
  onRemove: () => void;
};

// New favorites store the TTR in the `ttr` field, older ones only as a string in params.
function getFavoriteTtr(item: FavoriteItem) {
  const value = typeof item.ttr === 'number' ? item.ttr : Number(item.params?.ttr);

  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** One saved favorite: player, club, team or league, with the TTR for players and a remove button while editing. */
export function FavoriteRow({ item, editing, onPress, onRemove }: FavoriteRowProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const ttr = item.type === 'player' ? getFavoriteTtr(item) : undefined;

  const subtitle =
      item.type === 'player'
          ? item.params?.clubName || item.subtitle || t('entities.clubUnknown')
          : item.type === 'club'
              ? [item.params?.organizationName, item.params?.organization].filter(Boolean).join(' · ') ||
              item.subtitle ||
              t('search.associationUnknown')
              : item.type === 'team'
                  ? item.subtitle || item.params?.leagueTitle || t('entities.team')
                  : [item.subtitle || t('entities.league'), item.params?.season ? t('favorites.seasonValue', { season: item.params.season }) : undefined]
                  .filter(Boolean)
                  .join(' · ');

  const leading =
      item.type === 'player' ? (
          <Avatar name={item.title} />
      ) : item.type === 'club' ? (
          <ClubLogo
              organization={item.params?.organization}
              clubNumber={item.params?.clubNumber}
          />
      ) : item.type === 'team' ? (
          <ClubLogo
              organization={item.params?.clubOrganization}
              clubNumber={item.params?.clubNumber}
              uri={item.params?.clubLogoUrl || undefined}
              fallback={<Avatar icon="team" shape="square" tone="neutral" />}
          />
      ) : (
          <Avatar icon="trophy-outline" shape="square" tone="neutral" />
      );

  return (
      <ListRow
          leading={leading}
          title={item.title}
          subtitle={subtitle}
          chevron={!editing}
          onPress={editing ? undefined : onPress}
          trailing={
            <View style={styles.trailing}>
              {typeof ttr === 'number' ? <Text style={[typeStyles.numRow, { color: colors.ink }]}>{ttr}</Text> : null}

              {editing ? (
                  <IconButton
                      icon="remove-circle"
                      color={colors.negative}
                      accessibilityLabel={`${t('favorites.removeFavorite')}: ${item.title}`}
                      onPress={onRemove}
                  />
              ) : null}
            </View>
          }
      />
  );
}
