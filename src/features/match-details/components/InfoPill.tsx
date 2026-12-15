import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { IconName } from '../types';
import { styles } from '../styles';

const ICON_SIZE = 18;
const CHEVRON_SIZE = 16;

/** Icon and text on a hairline chip (the venue). With `onPress` the whole chip is a button with a chevron. */
export function InfoPill({ icon, text, onPress }: { icon: IconName; text: string; onPress?: () => void }) {
  const { colors } = useTheme();

  const content = (
    <>
      <Ionicons name={icon} size={ICON_SIZE} color={colors.accentInk} />
      <Text style={[typeStyles.bodySm, styles.infoText, { color: colors.ink }]} numberOfLines={2}>
        {text}
      </Text>
      {onPress ? <Ionicons name="chevron-forward" size={CHEVRON_SIZE} color={colors.inkSubtle} /> : null}
    </>
  );

  const chip = { borderColor: colors.line, backgroundColor: colors.surface };

  if (!onPress) return <View style={[styles.infoPill, chip]}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onPress}
      style={({ pressed }) => [styles.infoPill, chip, { opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  );
}
