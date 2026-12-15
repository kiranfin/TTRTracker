import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '../theme/motion';

type PressTransitionOptions = {
  // Scale while pressed
  pressedScale: number;
  // Opacity while pressed, relative to the resting opacity
  pressedOpacity: number;
  // Opacity at rest (disabled controls are dimmed)
  restOpacity?: number;
};

/** Eases a control into its pressed look in 150 ms instead of switching at once. Spread the result on an animated view. */
export function usePressTransition({ pressedScale, pressedOpacity, restOpacity = 1 }: PressTransitionOptions) {
  const progress = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: restOpacity * (1 - (1 - pressedOpacity) * progress.value),
    transform: [{ scale: 1 - (1 - pressedScale) * progress.value }],
  }));

  function animateTo(target: 0 | 1) {
    progress.value = withTiming(target, { duration: motion.duration.press, easing: motion.easing });
  }

  return {
    animatedStyle,
    onPressIn: () => animateTo(1),
    onPressOut: () => animateTo(0),
  };
}
