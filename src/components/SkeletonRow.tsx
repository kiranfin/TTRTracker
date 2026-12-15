import { type ReactNode, useEffect, useRef } from 'react';
import { Animated, DimensionValue, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { radius, size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { ListGroup } from './ListGroup';

const SHIMMER_LOW = 0.55;
const SHIMMER_MS = 700;
const LINE_HEIGHT = 12;

type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  // Round placeholder, e.g. for an avatar
  circle?: boolean;
  // Placeholder color; defaults to the sunken surface. On the scoreboard pass its line color.
  color?: string;
  style?: StyleProp<ViewStyle>;
};

// The breathing of every placeholder: full opacity and a bit lower, in a loop. Still when reduce motion is on.
function useShimmer() {
  const opacity = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }

    const shimmer = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: SHIMMER_LOW, duration: SHIMMER_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: SHIMMER_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );

    shimmer.start();

    return () => shimmer.stop();
  }, [opacity, reduceMotion]);

  return opacity;
}

/** Placeholder block that breathes while content loads. Build loading states from these in the content's shape. */
export function Skeleton({ width = '100%', height = LINE_HEIGHT, circle, color, style }: SkeletonProps) {
  const { colors } = useTheme();
  const opacity = useShimmer();

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: circle ? height : width,
          height,
          borderRadius: circle ? radius.full : radius.xs,
          backgroundColor: color ?? colors.surfaceSunken,
          opacity,
        },
        style,
      ]}
    />
  );
}

/** Lets any placeholder shape breathe like a `Skeleton`, e.g. a drawn line. Hidden from screen readers. */
export function SkeletonPulse({ children }: { children: ReactNode }) {
  const opacity = useShimmer();

  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity }}>
      {children}
    </Animated.View>
  );
}

/** Placeholder row for loading lists: optional avatar and two text lines. */
export function SkeletonRow({ avatar = true }: { avatar?: boolean }) {
  return (
    <View style={styles.row}>
      {avatar ? <Skeleton circle height={size.avatar} /> : null}

      <View style={styles.lines}>
        <Skeleton width="70%" />
        <Skeleton width="40%" />
      </View>
    </View>
  );
}

export function SkeletonList({ count = 4, avatar = true }: { count?: number; avatar?: boolean }) {
  return (
    <ListGroup>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonRow key={index} avatar={avatar} />
      ))}
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.row,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  lines: {
    flex: 1,
    gap: space[2],
  },
});
