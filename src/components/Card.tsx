import type { ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { radius } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  pressable?: boolean;
  onPress?: () => void;
};

/** Content surface with a hairline border. Cards carry no shadow, only the scoreboard and the tab bar do. */
export function Card({ children, style, pressable, onPress }: CardProps) {
  const { colors, isDark } = useTheme();
  const base = { backgroundColor: colors.surface, borderColor: colors.line };

  if (pressable || onPress) {
    // A pressed card lifts one surface step in dark and sinks one in light.
    const pressedColor = isDark ? colors.surfaceRaised : colors.surfaceSunken;

    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, base, pressed && { backgroundColor: pressedColor }, style]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={[styles.card, base, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
