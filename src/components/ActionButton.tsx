import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { radius, size, space } from '../theme/spacing';
import { font, typeStyles } from '../theme/typography';
import { AppIcon, type AppIconName } from './AppIcon';

type ActionButtonProps = {
  icon: AppIconName;
  label: string;
  onPress?: () => void;
  // primary: accent fill; secondary: surface card; active: highlighted (e.g. favorite is set)
  variant?: 'primary' | 'secondary' | 'active';
  // inline: icon next to the text, flatter (e.g. club: My club / Favorite)
  layout?: 'stacked' | 'inline';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const STACKED_HEIGHT = 68;
const DISABLED_OPACITY = 0.4;
const PRESSED_OPACITY = 0.86;

// Action bars: several of these next to each other with flex: 1.
export function ActionButton({
  icon,
  label,
  onPress,
  variant = 'secondary',
  layout = 'stacked',
  loading,
  disabled,
  style,
}: ActionButtonProps) {
  const { colors } = useTheme();
  const primary = variant === 'primary';
  const active = variant === 'active';

  const foreground = primary ? colors.onAccent : active ? colors.warning : colors.ink;
  const backgroundColor = primary ? colors.accent : active ? colors.warningSoft : colors.surface;
  const borderColor = primary ? colors.accent : active ? colors.warningSoft : colors.line;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(loading), selected: active }}
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        layout === 'inline' ? styles.inline : styles.stacked,
        { backgroundColor, borderColor, opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={foreground} />
      ) : (
        <AppIcon name={icon} size={layout === 'inline' ? 18 : size.icon} color={foreground} />
      )}

      <Text style={[styles.label, { color: foreground }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2],
  },
  stacked: {
    height: STACKED_HEIGHT,
    borderRadius: radius.md,
    gap: space[1] + 2,
  },
  inline: {
    height: size.touch,
    borderRadius: radius.sm,
    flexDirection: 'row',
    gap: space[2],
  },
  label: {
    ...typeStyles.bodySm,
    ...font('600'),
  },
});
