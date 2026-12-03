import { Text, View } from 'react-native';
import { HeaderIconButton } from '@/src/components/ScreenHeader';
import { useTheme } from '@/src/theme/ThemeProvider';
import { styles } from '../styles';

// Filter Button im Header. Die Zahl zeigt, wie viele Filter neben dem Geschlecht aktiv sind.
export function FilterButton({ count, accessibilityLabel, onPress }: { count: number; accessibilityLabel: string; onPress: () => void }) {
  const { colors } = useTheme();

  return (
      <View>
        <HeaderIconButton icon="options-outline" accessibilityLabel={accessibilityLabel} onPress={onPress} />
        {count > 0 ? (
            <View pointerEvents="none" style={[styles.filterBadge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.filterBadgeText, { color: colors.primaryForeground }]}>{count}</Text>
            </View>
        ) : null}
      </View>
  );
}
