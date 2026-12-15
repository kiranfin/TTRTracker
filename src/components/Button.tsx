import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { usePressTransition } from '../hooks/usePressTransition';
import { radius, size, space } from '../theme/spacing';
import { useTheme, type AppColors } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';

type ButtonProps = {
  children: ReactNode;
  onPress?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: ButtonVariant;
  // sm: 36 px high, for buttons inside cards (the hit area stays 44 px)
  size?: 'md' | 'sm';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const PRESSED_SCALE = 0.98;
const PRESSED_OPACITY = 0.86;
const DISABLED_OPACITY = 0.4;
const ICON_SIZE = 18;
const SMALL_HIT_SLOP = (size.touch - size.controlSm) / 2;

function getButtonColors(variant: ButtonVariant, colors: AppColors) {
  switch (variant) {
    case 'primary':
      return { background: colors.accent, border: 'transparent', text: colors.onAccent };
    case 'secondary':
      return { background: colors.accentSoft, border: 'transparent', text: colors.accentInk };
    case 'outline':
      return { background: colors.surface, border: colors.lineStrong, text: colors.ink };
    case 'ghost':
      return { background: 'transparent', border: 'transparent', text: colors.accentInk };
    case 'destructive':
      return { background: colors.negative, border: 'transparent', text: colors.onNegative };
  }
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The one button of the design system. One primary button per screen. */
export function Button({
  children,
  onPress,
  icon,
  variant = 'primary',
  size: buttonSize = 'md',
  disabled,
  loading,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const palette = getButtonColors(variant, colors);
  const small = buttonSize === 'sm';
  const press = usePressTransition({
    pressedScale: PRESSED_SCALE,
    pressedOpacity: PRESSED_OPACITY,
    restOpacity: disabled ? DISABLED_OPACITY : 1,
  });

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      hitSlop={small ? { top: SMALL_HIT_SLOP, bottom: SMALL_HIT_SLOP } : undefined}
      style={[
        styles.button,
        small ? styles.small : styles.medium,
        { backgroundColor: palette.background, borderColor: palette.border },
        style,
        press.animatedStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} size="small" />
      ) : icon ? (
        <Ionicons name={icon} size={ICON_SIZE} color={palette.text} />
      ) : null}

      <Text style={[small ? styles.textSmall : typeStyles.label, { color: palette.text }]} numberOfLines={1}>
        {children}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: space[2],
  },
  medium: {
    height: size.touch,
    paddingHorizontal: space[4] + 2,
  },
  small: {
    height: size.controlSm,
    paddingHorizontal: space[3] + 2,
  },
  textSmall: {
    ...typeStyles.bodySm,
    ...font('600'),
  },
});
