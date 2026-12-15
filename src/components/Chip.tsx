import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';

import { radius, size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { font, tabularNums, typeStyles } from '../theme/typography';
import { hapticSelection } from '../utils/haptics';

type ChipProps = {
  label: string;
  active?: boolean;
  count?: number;
  onPress?: () => void;
};

const COUNT_OPACITY = 0.7;
const HIT_SLOP = (size.touch - size.controlSm) / 2;

/** Filter chip. Selected: accent soft fill with accent ink text, so filters do not compete with buttons. */
export function Chip({ label, active, count, onPress }: ChipProps) {
  const { colors } = useTheme();
  const textColor = active ? colors.accentInk : colors.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      onPress={
        onPress
          ? () => {
              hapticSelection();
              onPress();
            }
          : undefined
      }
      hitSlop={{ top: HIT_SLOP, bottom: HIT_SLOP }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.accentSoft : colors.surface,
          borderColor: active ? 'transparent' : colors.line,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <Text style={[typeStyles.label, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>

      {typeof count === 'number' ? (
        <Text style={[typeStyles.label, styles.count, { color: textColor }]}>{count}</Text>
      ) : null}
    </Pressable>
  );
}

type ChipRowProps = {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
};

/** Horizontally scrolling row of chips. */
export function ChipRow({ children, contentStyle }: ChipRowProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.row, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: size.controlSm,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: space[3] + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1] + 2,
  },
  count: {
    opacity: COUNT_OPACITY,
    ...font('500'),
    ...tabularNums,
  },
  row: {
    gap: space[2],
    alignItems: 'center',
    paddingVertical: space.half,
  },
});
