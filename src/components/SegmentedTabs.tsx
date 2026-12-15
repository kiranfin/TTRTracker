import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '../theme/motion';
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
const SEGMENT_GAP = space.half;
const SEGMENT_HEIGHT = 34;
const SEGMENT_HEIGHT_COMPACT = 30;
const SEGMENT_RADIUS = radius.sm - 2;

/** Segmented control: sunken track, a raised surface slides to the selected segment. */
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
  const [trackWidth, setTrackWidth] = useState(0);
  const placed = useRef(false);
  const offset = useSharedValue(0);

  const count = options.length;
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const segmentWidth = trackWidth > 0 ? (trackWidth - TRACK_PADDING * 2 - SEGMENT_GAP * (count - 1)) / count : 0;
  const height = compact ? SEGMENT_HEIGHT_COMPACT : SEGMENT_HEIGHT;

  useEffect(() => {
    if (segmentWidth <= 0) return;

    const target = index * (segmentWidth + SEGMENT_GAP);

    // The first position is set without gliding in from the left edge.
    if (placed.current) {
      offset.value = withTiming(target, { duration: motion.duration.sheet, easing: motion.easing });
    } else {
      offset.value = target;
      placed.current = true;
    }
  }, [index, segmentWidth, offset]);

  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      style={[styles.wrap, { backgroundColor: colors.surfaceSunken }]}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            { width: segmentWidth, height, backgroundColor: colors.surface, shadowColor: colors.shadow },
            indicatorStyle,
          ]}
        />
      ) : null}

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
            style={({ pressed }) => [styles.tab, { height }, pressed && styles.pressed]}
          >
            <Text style={[typeStyles.label, { color: active ? colors.ink : colors.inkMuted }]} numberOfLines={1}>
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
    gap: SEGMENT_GAP,
  },
  indicator: {
    position: 'absolute',
    top: TRACK_PADDING,
    left: TRACK_PADDING,
    borderRadius: SEGMENT_RADIUS,
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  tab: {
    flex: 1,
    borderRadius: SEGMENT_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2] - 2,
  },
  pressed: {
    opacity: 0.78,
  },
});
