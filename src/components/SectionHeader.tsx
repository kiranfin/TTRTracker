import { Pressable, StyleSheet, Text, View } from 'react-native';

import { space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';

type SectionHeaderProps = {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
  // Text on the right without an action, e.g. "18.10.2026"
  meta?: string;
  // label: small uppercase group label directly above a list ("Spieler", "Vereine")
  variant?: 'section' | 'label';
};

const ACTION_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

/** Section title (h4) with an optional action link or meta text; `label` is the overline above a list group. */
export function SectionHeader({ title, actionLabel, onActionPress, meta, variant = 'section' }: SectionHeaderProps) {
  const { colors } = useTheme();
  const isLabel = variant === 'label';

  return (
    <View style={styles.row}>
      <Text
        accessibilityRole="header"
        style={[isLabel ? typeStyles.overline : typeStyles.h4, styles.title, { color: isLabel ? colors.inkMuted : colors.ink }]}
        numberOfLines={1}
      >
        {title}
      </Text>

      {actionLabel && onActionPress ? (
        <Pressable
          accessibilityRole="button"
          onPress={onActionPress}
          hitSlop={ACTION_HIT_SLOP}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={[typeStyles.label, { color: colors.accentInk }]}>{actionLabel}</Text>
        </Pressable>
      ) : meta ? (
        <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space[3],
    paddingHorizontal: space[1],
  },
  title: {
    flex: 1,
  },
});
