import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { motion } from '../theme/motion';

type EntranceProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const ENTERING = FadeIn.duration(motion.duration.entrance).easing(motion.easing);

/** Fades its content in over 400 ms when it mounts, e.g. a list that appears once its data has loaded. */
export function Entrance({ children, style }: EntranceProps) {
  return (
    <Animated.View entering={ENTERING} style={style}>
      {children}
    </Animated.View>
  );
}
