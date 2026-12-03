import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { hapticSelection } from '@/src/utils/haptics';
import { styles } from '../styles';

// "Zu mir springen": scrollt zur Sektion "Meine Platzierung", ohne die Tabelle zu verändern.
export function JumpToMeButton({ onPress, label }: { onPress: () => void; label?: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <Pressable
          accessibilityRole="button"
          onPress={() => {
            hapticSelection();
            onPress();
          }}
          style={({ pressed }) => [
            styles.jumpButton,
            { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder, opacity: pressed ? 0.7 : 1 },
          ]}
      >
        <Ionicons name="locate-outline" size={16} color={colors.primary} />
        <Text style={[typography.metaStrong, { color: colors.primary }]}>{label ?? t('rankings.jumpToMe')}</Text>
      </Pressable>
  );
}
