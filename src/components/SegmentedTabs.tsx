import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';
import { hapticSelection } from '../utils/haptics';
import type { AppIconName } from './AppIcon';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  // Not shown on purpose (text only, like the design); kept so existing callers still compile.
  icon?: AppIconName;
};

const TRACK_PADDING = 3;
const SEGMENT_HEIGHT = 34;
const SEGMENT_HEIGHT_COMPACT = 30;
const SEGMENT_RADIUS = radius.sm - 2;

/** Segmented control: sunken track, the selected segment is a raised surface. */
export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  compact,
}: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentOption<T>[];
  // Smaller variant, e.g. for the time range of a chart
  compact?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <View accessibilityRole="tablist" style={[styles.wrap, { backgroundColor: colors.surfaceSunken }]}>
      {options.map((option) => {
        const active = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) hapticSelection();
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.tab,
              { height: compact ? SEGMENT_HEIGHT_COMPACT : SEGMENT_HEIGHT },
              active && [styles.tabActive, { backgroundColor: colors.surface, shadowColor: colors.shadow }],
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[typeStyles.label, { color: active ? colors.ink : colors.inkMuted }]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    borderRadius: radius.sm,
    padding: TRACK_PADDING,
    gap: space.half,
  },
  tab: {
    flex: 1,
    borderRadius: SEGMENT_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2] - 2,
  },
  tabActive: {
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
