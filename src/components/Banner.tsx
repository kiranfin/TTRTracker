import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space } from '../theme/spacing';
import { useTheme, type AppColors } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';

export type BannerTone = 'info' | 'warning' | 'error' | 'success';

type BannerProps = {
  tone?: BannerTone;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
};

const ICON_SIZE = 22;
const ACTION_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

const ICONS: Record<BannerTone, keyof typeof Ionicons.glyphMap> = {
  info: 'information-circle',
  warning: 'warning',
  error: 'alert-circle',
  success: 'checkmark-circle',
};

function getTonePalette(tone: BannerTone, colors: AppColors) {
  switch (tone) {
    case 'info':
      return { background: colors.accentSoft, accent: colors.accentInk };
    case 'warning':
      return { background: colors.warningSoft, accent: colors.warning };
    case 'error':
      return { background: colors.negativeSoft, accent: colors.negative };
    case 'success':
      return { background: colors.positiveSoft, accent: colors.positive };
  }
}

/**
 * Inline message about a state that lasts: expired login, stale data, a failed load.
 * Tinted fill with icon and title in the tone color, body in ink. The icon differs per tone, so color is not the only cue.
 */
export function Banner({ tone = 'info', title, message, action }: BannerProps) {
  const { colors } = useTheme();
  const palette = getTonePalette(tone, colors);

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: palette.background }]}
    >
      <Ionicons name={ICONS[tone]} size={ICON_SIZE} color={palette.accent} />

      <View style={styles.content}>
        <Text style={[typeStyles.bodyStrong, { color: palette.accent }]}>{title}</Text>

        {message ? <Text style={[typeStyles.bodySm, { color: colors.ink }]}>{message}</Text> : null}

        {action ? (
          <Pressable
            accessibilityRole="button"
            onPress={action.onPress}
            hitSlop={ACTION_HIT_SLOP}
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[typeStyles.label, font('700'), { color: palette.accent }]}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radius.md,
    paddingVertical: space[3] + 2,
    paddingHorizontal: space[4],
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
  },
  content: {
    flex: 1,
    gap: space.half,
  },
  action: {
    alignSelf: 'flex-start',
    marginTop: space[2],
  },
});
