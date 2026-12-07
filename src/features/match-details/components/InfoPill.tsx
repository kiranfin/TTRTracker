import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { IconName } from '../types';
import { styles } from '../styles';

export function InfoPill({ icon, text, onPress }: { icon: IconName; text: string; onPress?: () => void }) {
  const { colors } = useTheme();

  const content = (
      <>
        <Ionicons name={icon} size={15} color={colors.primary} />
        <Text style={[styles.infoText, { color: onPress ? colors.text : colors.mutedText }]} numberOfLines={2}>
          {text}
        </Text>
        {onPress ? <Ionicons name="chevron-forward" size={14} color={colors.mutedText} /> : null}
      </>
  );

  if (!onPress) return <View style={[styles.infoPill, { borderColor: colors.border }]}>{content}</View>;

  return (
      <Pressable
          accessibilityRole="button"
          accessibilityLabel={text}
          onPress={onPress}
          style={({ pressed }) => [styles.infoPill, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
      >
        {content}
      </Pressable>
  );
}
