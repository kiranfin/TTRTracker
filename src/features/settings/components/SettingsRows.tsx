import { StyleSheet, Text, View } from 'react-native';
import type { AppIconName } from '@/src/components/AppIcon';
import { Avatar } from '@/src/components/Avatar';
import { Badge, type BadgeTone } from '@/src/components/Badge';
import { radius, space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';

// A long value (a club name) shortens instead of pushing the row title out
const VALUE_MAX_WIDTH = 160;
const DOT_SIZE = 20;

/** Neutral round icon in the leading slot of a settings row. */
export function RowIcon({ icon }: { icon: AppIconName }) {
  return <Avatar icon={icon} tone="neutral" />;
}

/** Muted value text in the trailing slot of a row ("1650", "Deutsch"). */
export function RowValue({ children }: { children: string }) {
  const { colors } = useTheme();

  return (
    <Text style={[typeStyles.bodySm, styles.value, { color: colors.inkMuted }]} numberOfLines={1}>
      {children}
    </Text>
  );
}

/** Status in the trailing slot: a badge, so the state never rests on color alone. */
export function StatusBadge({ label, tone }: { label: string; tone: BadgeTone }) {
  return <Badge tone={tone}>{label}</Badge>;
}

/** Accent dot with the name of the current accent, trailing slot of the accent row. */
export function AccentValue({ label }: { label: string }) {
  const { colors } = useTheme();

  return (
    <>
      <RowValue>{label}</RowValue>
      <View style={[styles.dot, { backgroundColor: colors.accent }]} />
    </>
  );
}

const styles = StyleSheet.create({
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radius.full,
  },
  value: {
    maxWidth: VALUE_MAX_WIDTH,
    flexShrink: 1,
    marginRight: space.half,
  },
});
