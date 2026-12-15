import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '../theme/motion';
import { useTheme } from '../theme/ThemeProvider';

const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 32;
const BORDER_WIDTH = 2;
const THUMB_OFF = 16;
const THUMB_ON = 24;
const CHECK_SIZE = 14;
// Free space around the thumb inside the border
const INSET_OFF = (TRACK_HEIGHT - THUMB_OFF) / 2 - BORDER_WIDTH;
const INSET_ON = (TRACK_HEIGHT - THUMB_ON) / 2 - BORDER_WIDTH;
const TRAVEL_ON = TRACK_WIDTH - BORDER_WIDTH * 2 - THUMB_ON - INSET_ON;

/**
 * The look of an on/off switch (Material 3): off an outlined track with a small thumb, on an accent track with a
 * large thumb and a check, so the state shows by shape too, not only by color. Purely visual: the row around it
 * handles the press and the accessibility role.
 */
export function SwitchControl({ value }: { value: boolean }) {
  const { colors } = useTheme();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, { duration: motion.duration.press, easing: motion.easing });
  }, [progress, value]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.surfaceSunken, colors.accent]),
    borderColor: interpolateColor(progress.value, [0, 1], [colors.inkSubtle, colors.accent]),
  }));

  const thumbStyle = useAnimatedStyle(() => {
    const size = interpolate(progress.value, [0, 1], [THUMB_OFF, THUMB_ON]);

    return {
      width: size,
      height: size,
      top: interpolate(progress.value, [0, 1], [INSET_OFF, INSET_ON]),
      left: interpolate(progress.value, [0, 1], [INSET_OFF, TRAVEL_ON]),
      backgroundColor: interpolateColor(progress.value, [0, 1], [colors.inkSubtle, colors.onAccent]),
    };
  });

  const checkStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <Animated.View style={[styles.track, trackStyle]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Animated.View style={[styles.thumb, thumbStyle]}>
        <Animated.View style={checkStyle}>
          <Ionicons name="checkmark" size={CHECK_SIZE} color={colors.accent} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    borderWidth: BORDER_WIDTH,
  },
  thumb: {
    position: 'absolute',
    borderRadius: THUMB_ON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
