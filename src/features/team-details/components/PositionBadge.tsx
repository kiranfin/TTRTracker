import { Text, View } from 'react-native';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';

/** Square tile with the position of a player in the lineup or in the balances. */
export function PositionBadge({ label }: { label: string }) {
  const { colors } = useTheme();

  return (
      <View style={[styles.positionBadge, { backgroundColor: colors.surfaceSunken }]}>
        <Text style={[typeStyles.numRow, { color: colors.ink }]} numberOfLines={1}>{label}</Text>
      </View>
  );
}
