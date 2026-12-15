import { Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { ListRow } from '@/src/components/ListRow';
import { StarButton } from '@/src/components/StarButton';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { NormalizedPlayer } from '@/src/types/tttracker';
import { styles } from '../styles';

type PlayerRowProps = {
  player: NormalizedPlayer;
  favorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
};

/** Search result for a player: initials avatar, name with club, the TTR and the favorite star. */
export function PlayerRow({ player, favorite, onPress, onToggleFavorite }: PlayerRowProps) {
  const { colors } = useTheme();

  return (
      <ListRow
          leading={<Avatar name={player.fullName} />}
          title={player.fullName}
          subtitle={player.clubName || undefined}
          chevron={false}
          onPress={onPress}
          trailing={
            <View style={styles.trailing}>
              {typeof player.ttr === 'number' ? (
                  <Text style={[typeStyles.numRow, { color: colors.ink }]}>{player.ttr}</Text>
              ) : null}
              <StarButton active={favorite} onPress={onToggleFavorite} />
            </View>
          }
      />
  );
}
