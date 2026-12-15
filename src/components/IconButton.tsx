import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { radius, size } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';

type IconButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  // Icon buttons have no text, so the label is required.
  accessibilityLabel: string;
  onPress?: () => void;
  // Selected state, e.g. a favorite that is set: icon in the accent color
  active?: boolean;
  // Filled circle instead of a bare icon
  tonal?: boolean;
  // Overrides the icon color, e.g. a warning colored star
  color?: string;
};

/** Round 44 px icon button. Pressed state is the sunken background. */
export function IconButton({ icon, accessibilityLabel, onPress, active, tonal, color }: IconButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed || tonal ? colors.surfaceSunken : 'transparent' },
      ]}
    >
      <Ionicons name={icon} size={size.icon} color={color ?? (active ? colors.accent : colors.ink)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
